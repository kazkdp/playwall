// Beat Smash (Kas, 2026-12-07): a bare-hand rhythm game. Glowing blocks fly
// out of portals on the wall, one per melody note, and the player punches or
// swipes them as they reach the glowing strike rings in front of them. Every
// smash plays its note. No menus, no text, no timers, no fail state: missed
// blocks drift on and melt into stardust while the song plays on softly.
//
// - Gloves: translucent energy gauntlets on the tracked hands (left cyan,
//   right magenta). Either hand smashes any block; the matching colour gives a
//   bigger burst, a chime and a pulse on the wall equaliser.
// - Lanes: four lanes in a gentle arc at chest height, eye - 0.17..0.26 m,
//   about an arm's reach in front of the player; they follow the player slowly
//   (layout.js). Blocks never come inside a 0.58 m bubble around the head.
// - Sparkle Streams: long notes are a glowing ribbon; hold a hand in it at the
//   strike ring for a shimmering chord and sparks raining to the real floor.
// - Jukebox: three orbs on the wall's left edge (star, sun, moon; the home
//   pull-ring has the right edge). Punch one to crossfade to its song.
// - Wall: a midnight-indigo backdrop with an audio-reactive equaliser
//   (AnalyserNode on the music) and pulsing lane guides.
//
// SDK use: hands come from the play system (SDK grip/fingertip spaces and the
// hand adapter's joints, hands[i].shape), the floor from space() (SDK room
// scan), sound on the wall's shared AudioContext. Custom on purpose, per the
// spec and Quest 3 guardrails: no physics engine (ballistic shards with a
// floor bounce), swept segment-sphere hits, InstancedMesh pools, no
// transmission, no DepthOccludable, no post-processing. No per-frame
// allocations in the game loop (scratch vectors, typed-array pools).
import {
  Group, Mesh, InstancedMesh, BoxGeometry, IcosahedronGeometry, TetrahedronGeometry, SphereGeometry,
  TorusGeometry, PlaneGeometry, ConeGeometry, CylinderGeometry, ExtrudeGeometry, Shape,
  MeshBasicMaterial, MeshStandardMaterial, AdditiveBlending, DynamicDrawUsage, DoubleSide,
  Matrix4, Vector3, Quaternion, Euler, Color,
} from '@iwsdk/core';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { backdrop, canvasTex, textures, disposeTree } from '../kit.js';
import { COMPILED, INTRO } from './songs.js';
import { strikePoint, portalPoint, pathPoint, segmentHitsSphere, orbPoints, clampEye, laneSide, HEAD_BUBBLE } from './layout.js';
import { createBeatAudio } from './audio.js';

const CYAN = 0x00f0ff, MAGENTA = 0xff2a85;
const LANE_COLOR = [CYAN, CYAN, MAGENTA, MAGENTA];
const CUBE = 0.15;           // block size (m)
const CUBE_R = 0.085;        // block hit radius
const GLOVE_R = 0.075;       // glove hit radius
const STREAM_R = 0.17;       // a hand this close to a stream's strike ring holds it
const DRIFT = 0.75;          // a missed block drifts on this long while it melts (s)
const LATE = 0.42;           // a block can still be smashed this long after its beat (s)
const POOL = 12;             // blocks per colour
const STREAMS = 3, BEADS = 26;
const SHARDS = 112, SPARKS = 320, TRAIL = 9;
const EQ = 24;               // equaliser bars (mirrored halves)
const GUIDES = 5;            // horizontal lane guides on the wall
const ORB_R = 0.065, ORB_HIT = 0.1;

// ---- small geometry helpers ----
// Rounded cube: a subdivided box whose corners are pushed onto spheres.
function roundedBox(size, radius, seg = 3) {
  const g = new BoxGeometry(1, 1, 1, seg, seg, seg);
  const p = g.attributes.position, n = g.attributes.normal;
  const inner = .5 - radius / size, v = new Vector3(), c = new Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    c.set(Math.max(-inner, Math.min(inner, v.x)), Math.max(-inner, Math.min(inner, v.y)), Math.max(-inner, Math.min(inner, v.z)));
    v.sub(c).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
    v.multiplyScalar(radius / size).add(c).multiplyScalar(size);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}
const starShape = (ro, ri) => { const s = new Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? ri : ro; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } return s; };
function moonShape(R) {
  // crescent: the big circle's left side, back along a smaller offset circle
  const s = new Shape(), a1 = 49.5 * Math.PI / 180, a2 = 71.8 * Math.PI / 180;
  s.absarc(0, 0, R, a1, Math.PI * 2 - a1, false);
  s.absarc(R * .4, 0, R * .8, -a2, a2, true);
  return s;
}
const extrude = (shape, d) => new ExtrudeGeometry(shape, { depth: d, bevelEnabled: true, bevelThickness: d * .35, bevelSize: d * .3, bevelSegments: 2, curveSegments: 10 }).center();
function sunGeometry(r) {
  const parts = [new IcosahedronGeometry(r * .62, 2)];
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, c = new ConeGeometry(r * .16, r * .42, 6);
    c.rotateZ(a - Math.PI / 2); c.translate(Math.cos(a) * r * .86, Math.sin(a) * r * .86, 0);
    parts.push(c);
  }
  return mergeGeometries(parts.map(g => g.toNonIndexed()));
}
// Energy gauntlet: a rounded shell over the palm and fingers, a thumb pad and a cuff.
function gloveGeometry() {
  const shell = new SphereGeometry(1, 20, 14); shell.scale(.056, .036, .088); shell.translate(0, .004, .045);
  const thumb = new SphereGeometry(1, 12, 8); thumb.scale(.022, .02, .04); thumb.rotateY(-.5); thumb.translate(.05, -.004, .02);
  const cuff = new CylinderGeometry(.04, .046, .045, 18, 1, true); cuff.rotateX(Math.PI / 2); cuff.translate(0, 0, -.045);
  return mergeGeometries([shell.toNonIndexed(), thumb.toNonIndexed(), cuff.toNonIndexed()]);
}
const additive = (color, opacity = 1, map = null) => new MeshBasicMaterial({ color, map, transparent: true, opacity, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
function instanced(geo, mat, n, parent, order = 0) {
  const m = new InstancedMesh(geo, mat, n);
  m.instanceMatrix.setUsage(DynamicDrawUsage); m.frustumCulled = false; m.renderOrder = order;
  const zero = new Matrix4().makeScale(0, 0, 0), white = new Color(1, 1, 1);
  for (let i = 0; i < n; i++) { m.setMatrixAt(i, zero); m.setColorAt(i, white); }
  parent.add(m); return m;
}

export default {
  create({ PW, PH, group, head = null, space = null, listener = null }) {
    const root = new Group(); group.add(root);
    const audio = createBeatAudio({ listener, parent: root });
    const ZERO = new Matrix4().makeScale(0, 0, 0);
    // scratch (no allocations per frame)
    const _m = new Matrix4(), _q = new Quaternion(), _e = new Euler(), _s = new Vector3(), _p = new Vector3(), _v = new Vector3(), _w = new Vector3();
    const _x = new Vector3(), _y = new Vector3(), _z = new Vector3(), _c = new Color(), _c2 = new Color(), _toWall = new Matrix4(), _head = new Vector3();
    const UP = new Vector3(0, 1, 0), FLAT = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);

    // ---------- the wall ----------
    const back = backdrop(PW, PH, (g, w, h) => {
      const gr = g.createRadialGradient(w / 2, h * .55, 10, w / 2, h / 2, w * .75);
      gr.addColorStop(0, '#1c1650'); gr.addColorStop(.55, '#0e0b33'); gr.addColorStop(1, '#05041a');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 140; i++) { const x = (i * 197.3) % w, y = (i * 113.7 + i * i * .37) % h, s = 1 + (i % 3); g.globalAlpha = .12 + (i % 5) * .07; g.fillStyle = i % 4 ? '#cfd8ff' : '#9ff4ff'; g.fillRect(x, y, s, s); }
      g.globalAlpha = 1;
      const v = g.createLinearGradient(0, h * .7, 0, h); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(30,10,80,.55)'); g.fillStyle = v; g.fillRect(0, h * .7, w, h * .3);
    }, 1024);
    root.add(back);
    const glowMat = additive(COMPILED[0].accent[0], .18, textures().glow);
    const glow = new Mesh(new PlaneGeometry(PW * 1.1, PH * 1.1), glowMat); glow.position.z = .002; glow.renderOrder = 1; root.add(glow);
    // equaliser: mirrored bars from the middle out along the bottom of the wall
    const barTex = canvasTex(32, 128, (g, w, h) => { const gr = g.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.7, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,.08)'); g.fillStyle = gr; g.fillRect(4, 0, w - 8, h); });
    const barGeo = new PlaneGeometry(1, 1); barGeo.translate(0, .5, 0);
    const eq = instanced(barGeo, additive(0xffffff, .85, barTex), EQ, root, 2);
    const eqLevel = new Float32Array(EQ / 2), spectrum = new Uint8Array(audio.bins ?? 256);
    const eqW = PW * .86, eqBase = -PH / 2 + .03, eqMax = PH * .5;
    // lane guides: soft horizontal lines that pulse across the wall
    const guides = instanced(new PlaneGeometry(1, 1), additive(0xffffff, .5, textures().glow), GUIDES, root, 2);

    // ---------- lanes: portals, path beams, strike rings ----------
    const eye = { x: 0, y: .15, z: 1.3 }, eyeRaw = { x: 0, y: 0, z: 0 }, anchor = { x: 0, y: .15, z: 1.3 };
    const strikes = [0, 1, 2, 3].map(() => ({ x: 0, y: 0, z: 0 })), portals = [0, 1, 2, 3].map(() => ({ x: 0, y: 0, z: 0 }));
    const portalOpen = new Float32Array(4), laneFlash = new Float32Array(4), laneStream = new Float32Array(4);
    const portalRing = instanced(new TorusGeometry(.075, .009, 6, 32), additive(0xffffff, .9), 8, root, 3);
    const portalDisc = instanced(new PlaneGeometry(.3, .3), additive(0xffffff, .7, textures().glow), 4, root, 3);
    const beam = instanced(new BoxGeometry(1, 1, 1), additive(0xffffff, .12), 4, root, 3);
    const strikeRing = instanced(new TorusGeometry(.085, .005, 6, 36), additive(0xffffff, .7), 4, root, 6);
    // soft glows in one draw call: 0-3 behind the strike rings, 4-7 light pools on
    // the real floor under them, 8.. a halo behind each block
    const G_FLOOR = 4, G_HALO = 8;
    const strikeGlow = instanced(new PlaneGeometry(.26, .26), additive(0xffffff, .28, textures().glow), G_HALO + POOL * 2, root, 6);
    // launch shockwaves share the portal rings' draw call (instances 4-7)
    const launchK = new Float32Array(4).fill(1);
    for (let i = 0; i < 4; i++) {
      _c.setHex(LANE_COLOR[i]); for (const m of [portalRing, portalDisc, beam, strikeRing, strikeGlow]) m.setColorAt(i, _c);
      portalRing.setColorAt(4 + i, _c); strikeGlow.setColorAt(G_FLOOR + i, _c);
    }
    for (let i = 0; i < POOL * 2; i++) { _c.setHex(i < POOL ? CYAN : MAGENTA); strikeGlow.setColorAt(G_HALO + i, _c); }
    // floor shadows under the blocks (soft dark discs; the SDK's ContactShadow
    // renders the scene again per shadow, too heavy for up to 24 moving blocks)
    const shadowMat = new MeshBasicMaterial({ color: 0x000000, map: textures().glow, transparent: true, opacity: .5, depthWrite: false });
    const shadows = instanced(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), shadowMat, POOL * 2, root, 1);

    // ---------- blocks ----------
    const shellGeo = roundedBox(CUBE, .035);
    const shellMat = [CYAN, MAGENTA].map(c => new MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: .6, roughness: .25, metalness: .1, transparent: true, opacity: .62, depthWrite: false }));
    const shells = shellMat.map(m => instanced(shellGeo, m, POOL, root, 4));
    const cores = instanced(new IcosahedronGeometry(CUBE * .26, 1), additive(0xffffff, 1), POOL * 2, root, 5);
    const cubes = [];
    for (let i = 0; i < POOL * 2; i++) cubes.push({ on: false, col: i < POOL ? 0 : 1, slot: i % POOL, lane: 0, midi: 60, T: 0, p0: new Vector3(), s: new Vector3(), dir: new Vector3(), speed: 0, pos: new Vector3(), ghost: false, fade: 0, seed: Math.random() * 6.28, dust: 0 });
    for (const c of cubes) { _c.setHex(c.col ? 0xffb3d6 : 0xb8fbff); cores.setColorAt(c.col * POOL + c.slot, _c); }

    // ---------- sparkle streams ----------
    const beads = instanced(new IcosahedronGeometry(1, 0), additive(0xffffff, .8), STREAMS * BEADS, root, 5);
    const streams = [];
    for (let i = 0; i < STREAMS; i++) streams.push({ on: false, lane: 0, midi: 60, T: 0, D: 1, p0: new Vector3(), s: new Vector3(), hold: 0, held: false, voice: null, ghost: false, rain: 0, minor: false, any: false });

    // ---------- shards and sparks (pooled, ballistic, bounce on the real floor) ----------
    const shardMesh = instanced(new TetrahedronGeometry(.028, 0), additive(0xffffff, 1), SHARDS, root, 7);
    const shard = new Float32Array(SHARDS * 12); // pos3 vel3 axis3 angle spin life
    const shardMax = new Float32Array(SHARDS); let shardNext = 0;
    const sparkMesh = instanced(new IcosahedronGeometry(1, 0), additive(0xffffff, 1), SPARKS, root, 7);
    const spark = new Float32Array(SPARKS * 9); // pos3 vel3 life max size
    const sparkGrav = new Float32Array(SPARKS); let sparkNext = 0, sparkAlive = 0;

    // ---------- gloves ----------
    const gloveGeo = gloveGeometry();
    const gloves = ['left', 'right'].map((side, i) => {
      const color = i ? MAGENTA : CYAN;
      // double-sided: the left glove is the right one mirrored (thumb on the other side)
      const mat = new MeshStandardMaterial({ color, emissive: color, emissiveIntensity: .9, roughness: .3, transparent: true, opacity: .4, depthWrite: false, side: DoubleSide });
      const mesh = new Mesh(gloveGeo, mat); mesh.matrixAutoUpdate = false; mesh.renderOrder = 8; mesh.visible = false; root.add(mesh);
      const aura = new Mesh(new TorusGeometry(.058, .006, 8, 40), additive(color, .8)); aura.matrixAutoUpdate = false; aura.renderOrder = 8; aura.visible = false; root.add(aura);
      return { side, color, mesh, aura, mat, on: false, cur: new Vector3(), prev: new Vector3(), vel: new Vector3(), speed: 0, f: new Vector3(0, 0, -1), hist: new Float32Array(TRAIL * 3), hn: 0, buzz: null, seen: false };
    });
    const trail = instanced(new IcosahedronGeometry(1, 0), additive(0xffffff, .6), TRAIL * 2, root, 7);
    for (let i = 0; i < TRAIL * 2; i++) { _c.setHex(i < TRAIL ? CYAN : MAGENTA); trail.setColorAt(i, _c); }

    // ---------- jukebox orbs ----------
    clampEye(readHead(), PW, eye); Object.assign(anchor, eye);
    const orbPos = orbPoints(PW, PH, eye.y);
    const orbGeos = [extrude(starShape(ORB_R, ORB_R * .45), ORB_R * .45), sunGeometry(ORB_R), extrude(moonShape(ORB_R), ORB_R * .45)];
    const orbs = COMPILED.map((song, i) => {
      const mat = new MeshStandardMaterial({ color: song.orbColor, emissive: song.orbColor, emissiveIntensity: .7, roughness: .35, metalness: .15 });
      const mesh = new Mesh(orbGeos[i], mat); mesh.position.set(orbPos[i].x, orbPos[i].y, orbPos[i].z); mesh.renderOrder = 4; root.add(mesh);
      return { mesh, mat, pos: new Vector3(orbPos[i].x, orbPos[i].y, orbPos[i].z), pulse: 0 };
    });
    const halo = instanced(new PlaneGeometry(.26, .26), additive(0xffffff, .55, textures().glow), 3, root, 3);
    orbs.forEach((o, i) => { _c.setHex(COMPILED[i].orbColor); halo.setColorAt(i, _c); });

    // ---------- state ----------
    const state = { song: 0, title: COMPILED[0].title, hits: 0, matched: 0, missed: 0, streamHeld: 0, songs: 0, floorY: -1.4 };
    let floorY = space?.()?.floorY ?? -1.4, floorT = 0;
    state.floorY = floorY;
    let S = COMPILED[0], t0 = 0, evI = 0, loopN = 0, beatPulse = 0, eqBoost = 0, orbCool = 0;
    const accent = [new Color(S.accent[0]), new Color(S.accent[1])], accentTo = [new Color(S.accent[0]), new Color(S.accent[1])];

    function readHead() {
      if (!head) return null;
      group.updateWorldMatrix(true, false);
      _toWall.copy(group.matrixWorld).invert();
      head.getWorldPosition(_head).applyMatrix4(_toWall);
      eyeRaw.x = _head.x; eyeRaw.y = _head.y; eyeRaw.z = _head.z;
      return eyeRaw;
    }

    function startSong(i, now) {
      // clear the lanes: blocks melt quietly, streams fade out
      for (const c of cubes) if (c.on && c.fade === 0) { c.fade = .001; c.ghost = true; }
      for (const st of streams) if (st.on) endStream(st);
      S = COMPILED[i]; state.song = i; state.title = S.title; state.songs++;
      accentTo[0].setHex(S.accent[0]); accentTo[1].setHex(S.accent[1]);
      t0 = now + .35; evI = 0; loopN = 0;
      audio.startSong(S, t0);
    }
    const eventTime = (i, loop) => t0 + (INTRO + loop * S.loop + S.events[i].beat) * S.spb;

    function spawnCube(e, T) {
      const col = e.lane < 2 ? 0 : 1;
      let c = null;
      for (let i = col * POOL; i < col * POOL + POOL; i++) if (!cubes[i].on) { c = cubes[i]; break; }
      if (!c) { audio.note(e.midi, T, .22, S.lead); return; } // pool full: the note still plays
      c.on = true; c.lane = e.lane; c.midi = e.midi; c.T = T; c.ghost = false; c.fade = 0; c.dust = 0;
      c.p0.set(portals[e.lane].x, portals[e.lane].y, portals[e.lane].z);
      c.s.set(strikes[e.lane].x, strikes[e.lane].y, strikes[e.lane].z);
      c.dir.subVectors(c.s, c.p0); c.speed = c.dir.length() / (S.travel * S.spb); c.dir.normalize();
      c.pos.copy(c.p0);
      launchK[e.lane] = 0; // shockwave ring out of the portal
    }
    function spawnStream(e, T) {
      const st = streams.find(s => !s.on); // at most one a frame, a few a song
      if (!st) { audio.note(e.midi, T, .22, S.lead); return; }
      st.on = true; st.lane = e.lane; st.midi = e.midi; st.T = T; st.D = e.beats * S.spb; st.hold = 0; st.held = false; st.ghost = false; st.rain = 0; st.any = false;
      const lb = Math.floor(e.beat) % S.loop; st.minor = /m(?!aj)/.test(S.chordAt[lb]);
      st.p0.set(portals[e.lane].x, portals[e.lane].y, portals[e.lane].z);
      st.s.set(strikes[e.lane].x, strikes[e.lane].y, strikes[e.lane].z);
    }
    function endStream(st) { audio.sustainStop(st.voice); st.voice = null; st.on = false; for (let b = 0; b < BEADS; b++) beads.setMatrixAt(streams.indexOf(st) * BEADS + b, ZERO); }

    // ---- particles ----
    function emitSpark(x, y, z, vx, vy, vz, color, life, size, grav) {
      const i = sparkNext; sparkNext = (sparkNext + 1) % SPARKS;
      const o = i * 9;
      spark[o] = x; spark[o + 1] = y; spark[o + 2] = z; spark[o + 3] = vx; spark[o + 4] = vy; spark[o + 5] = vz;
      spark[o + 6] = life; spark[o + 7] = life; spark[o + 8] = size; sparkGrav[i] = grav;
      _c.setHex(color); sparkMesh.setColorAt(i, _c); sparkMesh.instanceColor.needsUpdate = true;
      sparkAlive = SPARKS;
    }
    function burst(p, n, speed, colorA, colorB, size, life, grav = 1.2) {
      for (let k = 0; k < n; k++) {
        const a = Math.random() * 6.283, b = Math.acos(2 * Math.random() - 1), r = speed * (.45 + Math.random() * .55);
        emitSpark(p.x, p.y, p.z, Math.sin(b) * Math.cos(a) * r, Math.cos(b) * r + speed * .3, Math.sin(b) * Math.sin(a) * r,
          k % 3 ? colorA : colorB, life * (.7 + Math.random() * .6), size * (.6 + Math.random() * .7), grav);
      }
    }
    function shatter(p, hv, color, n) {
      for (let k = 0; k < n; k++) {
        const i = shardNext; shardNext = (shardNext + 1) % SHARDS; const o = i * 12;
        const a = k / n * 6.283 + Math.random() * .6, r = .9 + Math.random() * .8;
        shard[o] = p.x; shard[o + 1] = p.y; shard[o + 2] = p.z;
        shard[o + 3] = Math.cos(a) * r + hv.x * .35; shard[o + 4] = Math.sin(a) * r * .8 + .9 + hv.y * .2; shard[o + 5] = (Math.random() - .3) * .9 + hv.z * .35;
        _v.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize();
        shard[o + 6] = _v.x; shard[o + 7] = _v.y; shard[o + 8] = _v.z; shard[o + 9] = 0; shard[o + 10] = 6 + Math.random() * 10;
        shard[o + 11] = shardMax[i] = 1.5 + Math.random() * .6;
        _c.setHex(color); shardMesh.setColorAt(i, _c);
      }
      shardMesh.instanceColor.needsUpdate = true;
    }

    // ---- smashing ----
    function smash(c, g, now) {
      const matched = laneSide(c.lane) === g.side;
      const color = LANE_COLOR[c.lane];
      audio.note(c.midi, now, 1, S.lead, c.pos); // heard from where it was smashed
      state.hits++;
      if (matched) {
        state.matched++; audio.chime(c.midi, now, c.pos); eqBoost = 1; laneFlash[c.lane] = 1;
        burst(c.pos, 34, 1.5, color, 0xffffff, .012, .9, 1.1);
        burst(c.pos, 10, .7, 0xfff3a0, color, .008, .6, .4);
        shatter(c.pos, g.vel, color, 8);
      } else {
        laneFlash[c.lane] = .55; eqBoost = Math.max(eqBoost, .35);
        burst(c.pos, 14, 1, color, 0xffffff, .01, .7, 1.1);
        shatter(c.pos, g.vel, color, 6);
      }
      g.buzz?.(matched ? .7 : .45, matched ? 45 : 30);
      release(c);
    }
    function release(c) {
      c.on = false;
      const k = c.col * POOL + c.slot;
      shells[c.col].setMatrixAt(c.slot, ZERO); cores.setMatrixAt(k, ZERO); strikeGlow.setMatrixAt(G_HALO + k, ZERO); shadows.setMatrixAt(k, ZERO);
    }

    // ---- the frame ----
    startSong(0, audio.tick(0));
    if (typeof window !== 'undefined') window.__beatsmash = {
      state, song: i => startSong(i, audio.now()),
      // dev probe: smash the next block in flight with the hand of that side
      smashNext(side = 'left') { const c = cubes.filter(k => k.on && !k.fade).sort((a, b) => a.T - b.T)[0]; if (c) smash(c, gloves[side === 'right' ? 1 : 0], audio.now()); return !!c; },
      holdStream() { const st = streams.find(s => s.on); if (st) { st.forceHold = true; } return !!st; },
      cubes: () => cubes.filter(c => c.on).length,
      audio: () => ({ running: audio.running(), spatial: audio.spatial() }),
      streams: () => streams.filter(s => s.on).length,
    };

    function update(dt, _t, _touches, hands) {
      dt = Math.min(dt, .05);
      const now = audio.tick(dt);
      audio.update();
      floorT -= dt;
      if (floorT <= 0) { floorT = 2; const f = space?.()?.floorY; if (Number.isFinite(f)) floorY = state.floorY = f; }

      // the player: lanes follow the head slowly
      clampEye(readHead(), PW, eye);
      const k = Math.min(1, dt / 1.4);
      anchor.x += (eye.x - anchor.x) * k; anchor.y += (eye.y - anchor.y) * k; anchor.z += (eye.z - anchor.z) * k;
      for (let i = 0; i < 4; i++) { strikePoint(anchor, i, strikes[i]); portalPoint(anchor, i, PW, PH, portals[i]); }
      const headOk = eyeRaw && head;

      // beat
      const beatF = (now - t0) / S.spb;
      beatPulse = beatF >= 0 ? Math.exp(-(beatF - Math.floor(beatF)) * 5) : 0;
      eqBoost = Math.max(0, eqBoost - dt * 1.6);
      for (let i = 0; i < 2; i++) accent[i].lerp(accentTo[i], Math.min(1, dt * 2));

      // melody events: launch blocks `travel` beats ahead; background notes play softly
      for (let guard = 0; guard < 64; guard++) {
        const e = S.events[evI], T = eventTime(evI, loopN);
        const lead = e.kind === 'ghost' ? .15 : S.travel * S.spb;
        if (now < T - lead) break;
        if (now < T + .2) {
          if (e.kind === 'cube') spawnCube(e, T);
          else if (e.kind === 'stream') spawnStream(e, T);
          else audio.note(e.midi, T, .2, S.lead);
        }
        if (++evI >= S.events.length) { evI = 0; loopN++; }
      }
      // portals open just before a block leaves them
      for (let i = 0; i < 4; i++) portalOpen[i] = Math.max(0, portalOpen[i] - dt * 2.5);
      for (let j = 0, i = evI, l = loopN; j < 6; j++) {
        const e = S.events[i];
        if (e.kind !== 'ghost') { const launch = eventTime(i, l) - S.travel * S.spb - now; if (launch < .4) portalOpen[e.lane] = Math.max(portalOpen[e.lane], 1 - Math.max(0, launch) / .4); else break; }
        if (++i >= S.events.length) { i = 0; l++; }
      }

      // gloves from the hands
      for (const g of gloves) g.seen = false;
      for (const h of hands) {
        const g = h.id === 'right' ? gloves[1] : h.id === 'left' ? gloves[0] : null;
        if (!g) continue;
        g.seen = true; g.buzz = h.buzz;
        const sh = h.shape;
        if (sh) {
          _p.set(sh.palm.x, sh.palm.y, sh.palm.z);
          _z.set(sh.palm.x - sh.wrist.x, sh.palm.y - sh.wrist.y, sh.palm.z - sh.wrist.z);
          if (_z.lengthSq() < 1e-6) _z.set(0, 0, -1); _z.normalize();
          _y.set(-sh.normal.x, -sh.normal.y, -sh.normal.z); // back of the hand
        } else {
          _p.set(h.x, h.y, h.z);
          if (h.dir) _z.set(h.dir.x, h.dir.y, h.dir.z).normalize(); else _z.set(0, 0, -1);
          _y.copy(UP);
        }
        _y.addScaledVector(_z, -_y.dot(_z)); if (_y.lengthSq() < 1e-6) _y.set(0, 1, 0); _y.normalize();
        _x.crossVectors(_y, _z);
        if (g.side === 'left') _x.negate(); // mirror: the thumb is on the other side
        g.f.copy(_z);
        _m.makeBasis(_x, _y, _z).setPosition(_p);
        g.mesh.matrix.copy(_m); g.mesh.visible = true;
        // hit centre: the middle of the fingers' shell
        _w.copy(_p).addScaledVector(_z, .04);
        if (!g.on) { g.prev.copy(_w); g.cur.copy(_w); g.on = true; g.hn = 0; }
        g.prev.copy(g.cur); g.cur.copy(_w);
        g.vel.subVectors(g.cur, g.prev).divideScalar(Math.max(dt, 1e-3));
        g.speed += (g.vel.length() - g.speed) * Math.min(1, dt * 12);
        // aura ring around the wrist, brighter when moving fast
        const fast = Math.min(1, Math.max(0, (g.speed - .6) / 1.4));
        _s.setScalar(1 + .12 * beatPulse + .35 * fast);
        _p.addScaledVector(_z, -.05);
        _m.makeBasis(_x, _y, _z).scale(_s).setPosition(_p);
        g.aura.matrix.copy(_m); g.aura.visible = true; g.aura.material.opacity = .35 + .4 * beatPulse + .3 * fast;
        g.mat.emissiveIntensity = .7 + .5 * fast + .3 * beatPulse;
        // trail history
        const o = (g.hn % TRAIL) * 3; g.hist[o] = g.cur.x; g.hist[o + 1] = g.cur.y; g.hist[o + 2] = g.cur.z; g.hn++;
      }
      for (const g of gloves) if (!g.seen && g.on) { g.on = false; g.mesh.visible = false; g.aura.visible = false; g.speed = 0; }
      for (let gi = 0; gi < 2; gi++) {
        const g = gloves[gi], fast = g.on ? Math.min(1, Math.max(0, (g.speed - 1) / 1.2)) : 0;
        for (let j = 0; j < TRAIL; j++) {
          if (fast <= 0 || j >= g.hn) { trail.setMatrixAt(gi * TRAIL + j, ZERO); continue; }
          const o = ((g.hn - 1 - j + TRAIL * 8) % TRAIL) * 3, s = .028 * fast * (1 - j / TRAIL);
          _m.makeScale(s, s, s).setPosition(g.hist[o], g.hist[o + 1], g.hist[o + 2]);
          trail.setMatrixAt(gi * TRAIL + j, _m);
        }
      }
      trail.instanceMatrix.needsUpdate = true;

      // blocks
      const travel = S.travel * S.spb;
      for (const c of cubes) {
        if (!c.on) continue;
        const u = 1 - (c.T - now) / travel;
        let scale = 1, alpha = 1;
        if (u < 1) {
          pathPoint(c.p0, c.s, u, c.pos);
          scale = Math.min(1, .25 + u * 3);
        } else {
          // past its beat: drifts on, slowing, and melts into stardust before the head bubble
          const tau = now - c.T, d = c.speed * tau * (1 - .5 * Math.min(1, tau / DRIFT));
          c.pos.copy(c.s).addScaledVector(c.dir, d);
          const gone = tau > LATE || (headOk && c.pos.distanceTo(_head) < HEAD_BUBBLE);
          if (gone && !c.fade) { c.fade = .001; state.missed++; } // no buzzer: it just melts
        }
        if (c.fade > 0) {
          c.fade += dt / .45; alpha = Math.max(0, 1 - c.fade); scale *= .4 + .6 * alpha;
          c.dust -= dt;
          if (c.dust <= 0) { c.dust = .04; emitSpark(c.pos.x + (Math.random() - .5) * CUBE, c.pos.y + (Math.random() - .5) * CUBE, c.pos.z, (Math.random() - .5) * .1, .05 + Math.random() * .08, (Math.random() - .5) * .1, Math.random() < .5 ? 0xfff1c4 : LANE_COLOR[c.lane], .9, .006, -.05); }
          if (c.fade >= 1) { release(c); continue; }
        }
        // background note for a block nobody smashed
        if (!c.ghost && c.T - now < .12) { c.ghost = true; audio.note(c.midi, c.T, .22, S.lead); }
        // hands
        if (!c.fade && u > .45) {
          for (const g of gloves) {
            if (!g.on) continue;
            if (segmentHitsSphere(g.prev.x, g.prev.y, g.prev.z, g.cur.x, g.cur.y, g.cur.z, c.pos.x, c.pos.y, c.pos.z, CUBE_R + GLOVE_R)) { smash(c, g, now); break; }
          }
          if (!c.on) continue;
        }
        _e.set(c.seed + now * .9, c.seed * 2 + now * 1.3, 0); _q.setFromEuler(_e);
        _s.setScalar(scale * (1 + .06 * beatPulse));
        _m.compose(c.pos, _q, _s); shells[c.col].setMatrixAt(c.slot, _m);
        const cs = scale * (.8 + .5 * beatPulse) * alpha;
        _s.setScalar(Math.max(.001, cs)); _m.compose(c.pos, _q, _s); cores.setMatrixAt(c.col * POOL + c.slot, _m);
        // halo behind the block and its shadow on the real floor
        _q.identity(); _s.setScalar(Math.max(.001, scale * alpha * (.85 + .3 * beatPulse)));
        _m.compose(_p.set(c.pos.x, c.pos.y, c.pos.z - .03), _q, _s); strikeGlow.setMatrixAt(G_HALO + c.col * POOL + c.slot, _m);
        const hgt = Math.max(0, c.pos.y - floorY), sh = .22 * scale * alpha * Math.max(.35, 1.1 - hgt * .4);
        _m.makeScale(sh, 1, sh).setPosition(c.pos.x, floorY + .004, c.pos.z); shadows.setMatrixAt(c.col * POOL + c.slot, _m);
      }
      shadows.instanceMatrix.needsUpdate = true;
      for (const m of shells) { m.instanceMatrix.needsUpdate = true; m.material.emissiveIntensity = .5 + .7 * beatPulse; }
      cores.instanceMatrix.needsUpdate = true;

      // sparkle streams
      for (let si = 0; si < STREAMS; si++) {
        const st = streams[si];
        if (!st.on) continue;
        const end = st.T + st.D;
        if (now > end + .3) { endStream(st); continue; }
        // held? a glove at the stream's strike ring while it flows
        let holder = null;
        if (now > st.T - .2 && now < end) {
          for (const g of gloves) if (g.on && g.cur.distanceTo(st.s) < STREAM_R) { holder = g; break; }
          if (st.forceHold) holder = gloves[st.lane < 2 ? 0 : 1];
        }
        st.held = !!holder;
        st.hold += ((holder ? 1 : 0) - st.hold) * Math.min(1, dt * 8);
        if (holder && !st.voice) st.voice = audio.sustain(st.midi, st.minor);
        if (holder && !st.any) { st.any = true; state.streamHeld++; }
        audio.sustainSet(st.voice, st.hold * (now < end ? 1 : 0));
        if (!st.ghost && now > st.T - .1) { st.ghost = true; if (!holder) audio.note(st.midi, st.T, .3, S.lead); }
        if (now >= st.T && now < end) laneStream[st.lane] = Math.max(laneStream[st.lane], .5 + .5 * st.hold);
        // sparks rain from the hand to the real floor
        if (holder) {
          st.rain += dt * 55;
          const col = LANE_COLOR[st.lane], match = laneSide(st.lane) === holder.side;
          while (st.rain >= 1) {
            st.rain--;
            emitSpark(holder.cur.x + (Math.random() - .5) * .08, holder.cur.y - .02, holder.cur.z + (Math.random() - .5) * .08,
              (Math.random() - .5) * .5, -.2 - Math.random() * .4, (Math.random() - .5) * .5, Math.random() < (match ? .45 : .25) ? 0xfff3a0 : col, 1.8, .007, 2.2);
          }
          if (Math.random() < dt * 6) holder.buzz?.(.2, 20);
        }
        // the ribbon: points that reach the ring between T and T + D
        const travelS = S.travel * S.spb;
        for (let b = 0; b < BEADS; b++) {
          const tau = st.T + st.D * b / (BEADS - 1), u = 1 - (tau - now) / travelS;
          const idx = si * BEADS + b;
          if (u < 0 || u > 1 || now > end + .25) { beads.setMatrixAt(idx, ZERO); continue; }
          pathPoint(st.p0, st.s, u, _p);
          _p.x += Math.sin(now * 5 + b * .7) * .012; _p.y += Math.cos(now * 4 + b * .9) * .012;
          const r = (b === 0 ? .034 : .022) * Math.min(1, u * 4) * (1 + .25 * beatPulse + .3 * st.hold);
          _m.makeScale(r, r, r).setPosition(_p); beads.setMatrixAt(idx, _m);
          _c.setHex(LANE_COLOR[st.lane]).lerp(_c2.setHex(0xffffff), .25 + .4 * st.hold * (b % 3 === 0 ? 1 : 0)); beads.setColorAt(idx, _c);
        }
      }
      beads.instanceMatrix.needsUpdate = true; beads.instanceColor.needsUpdate = true;

      // jukebox orbs
      orbCool -= dt;
      for (let i = 0; i < orbs.length; i++) {
        const o = orbs[i], active = i === state.song;
        o.pulse = Math.max(0, o.pulse - dt * 2);
        if (orbCool <= 0) {
          for (const g of gloves) {
            if (!g.on || !segmentHitsSphere(g.prev.x, g.prev.y, g.prev.z, g.cur.x, g.cur.y, g.cur.z, o.pos.x, o.pos.y, o.pos.z, ORB_HIT)) continue;
            orbCool = 1.2; o.pulse = 1; g.buzz?.(.6, 60);
            burst(o.pos, 26, 1.1, COMPILED[i].orbColor, 0xffffff, .01, .8, .8);
            if (!active) startSong(i, now);
            break;
          }
        }
        const s = (active ? 1.12 : .82) * (1 + .3 * o.pulse + (active ? .06 * beatPulse : 0));
        o.mesh.scale.setScalar(s);
        o.mesh.rotation.set(Math.sin(now * .8 + i) * .25, now * (active ? .9 : .3) + i, 0);
        o.mesh.position.y = o.pos.y + Math.sin(now * 1.3 + i * 2) * .008;
        o.mat.emissiveIntensity = (active ? .9 : .35) + .8 * o.pulse;
        _s.setScalar((active ? 1 : .6) * (1 + .5 * o.pulse + (active ? .15 * beatPulse : 0)));
        _m.compose(_v.set(o.pos.x, o.mesh.position.y, o.pos.z - .03), _q.identity(), _s); halo.setMatrixAt(i, _m);
      }
      halo.instanceMatrix.needsUpdate = true;

      // lanes: portals, beams, strike rings
      for (let i = 0; i < 4; i++) {
        laneFlash[i] = Math.max(0, laneFlash[i] - dt * 2.5);
        const P = portals[i], St = strikes[i], open = portalOpen[i];
        _s.setScalar(.55 + .45 * open + .08 * beatPulse); _q.identity();
        _m.compose(_v.set(P.x, P.y, P.z), _q, _s); portalRing.setMatrixAt(i, _m);
        // launch shockwave: a ring that leaps out of the portal and fades
        launchK[i] = Math.min(1, launchK[i] + dt * 2.6);
        const lk = launchK[i];
        _s.setScalar(lk < 1 ? .7 + 1.8 * lk : 0); _m.compose(_v.set(P.x, P.y, P.z + .05 * lk), _q, _s); portalRing.setMatrixAt(4 + i, _m);
        _c.setHex(LANE_COLOR[i]).multiplyScalar(1 - lk); portalRing.setColorAt(4 + i, _c);
        _s.setScalar(.4 + .8 * open + .1 * beatPulse); _m.compose(_v.set(P.x, P.y, P.z - .005), _q, _s); portalDisc.setMatrixAt(i, _m);
        // beam: a faint line from the portal to the strike ring
        _v.set(P.x, P.y, P.z); _w.set(St.x, St.y, St.z);
        const len = _v.distanceTo(_w);
        _m.lookAt(_v, _w, UP); _m.scale(_s.set(.006 + .004 * laneStream[i], .006 + .004 * laneStream[i], len));
        _p.addVectors(_v, _w).multiplyScalar(.5); _m.setPosition(_p); beam.setMatrixAt(i, _m);
        const ring = 1 + .1 * beatPulse + .35 * laneFlash[i] + .2 * laneStream[i];
        _s.setScalar(ring); _m.compose(_w, _q, _s); strikeRing.setMatrixAt(i, _m);
        _s.setScalar(.7 + .8 * laneFlash[i] + .5 * laneStream[i] + .1 * beatPulse); _m.compose(_w, _q, _s); strikeGlow.setMatrixAt(i, _m);
        // a pool of the lane's light on the real floor under its ring
        _s.setScalar(1.7 + .9 * laneFlash[i] + .6 * laneStream[i] + .25 * beatPulse);
        _m.compose(_p.set(St.x, floorY + .006, St.z), FLAT, _s); strikeGlow.setMatrixAt(G_FLOOR + i, _m);
        laneStream[i] = Math.max(0, laneStream[i] - dt * 3);
      }
      for (const m of [portalRing, portalDisc, beam, strikeRing, strikeGlow]) m.instanceMatrix.needsUpdate = true;
      portalRing.instanceColor.needsUpdate = true;
      strikeRing.material.opacity = .55 + .3 * beatPulse;

      // wall: equaliser, guides, accent glow
      const have = audio.levels(spectrum);
      const nb = spectrum.length;
      for (let j = 0; j < EQ / 2; j++) {
        let v;
        if (have) {
          const f = j / (EQ / 2 - 1), b0 = Math.max(1, Math.round(1 + f * f * nb * .45)), b1 = Math.min(nb - 1, b0 + 1 + Math.round(f * 4));
          let sum = 0; for (let b = b0; b <= b1; b++) sum += spectrum[b];
          v = sum / ((b1 - b0 + 1) * 255);
        } else v = beatPulse * (.8 - j * .03) + .1 * Math.sin(now * 3 + j);
        v = Math.max(0, v) * (1 + eqBoost * .6);
        eqLevel[j] += (v - eqLevel[j]) * Math.min(1, dt * (v > eqLevel[j] ? 22 : 7));
      }
      const bw = eqW / EQ;
      for (let i = 0; i < EQ; i++) {
        const j = i < EQ / 2 ? EQ / 2 - 1 - i : i - EQ / 2, lv = eqLevel[j];
        const hgt = .02 + Math.pow(lv, 1.4) * eqMax;
        _m.makeScale(bw * .62, hgt, 1).setPosition(-eqW / 2 + bw * (i + .5), eqBase, .004);
        eq.setMatrixAt(i, _m);
        _c.copy(accent[0]).lerp(accent[1], j / (EQ / 2 - 1)).multiplyScalar(.45 + .55 * Math.min(1, lv * 1.3) + .5 * eqBoost);
        eq.setColorAt(i, _c);
      }
      eq.instanceMatrix.needsUpdate = true; eq.instanceColor.needsUpdate = true;
      for (let i = 0; i < GUIDES; i++) {
        const y = -PH / 2 + PH * (i + 1) / (GUIDES + 1), wave = Math.exp(-Math.pow(((beatF * .5 + i * .2) % 1) - .5, 2) * 30);
        _m.makeScale(PW * .94, .006 + .006 * wave, 1).setPosition(0, y, .003); guides.setMatrixAt(i, _m);
        _c.copy(accent[i % 2]).multiplyScalar(.12 + .35 * wave + .15 * eqBoost); guides.setColorAt(i, _c);
      }
      guides.instanceMatrix.needsUpdate = true; guides.instanceColor.needsUpdate = true;
      glowMat.color.copy(accent[0]); glowMat.opacity = .12 + .1 * beatPulse + .25 * eqBoost;

      // shards
      let any = false;
      for (let i = 0; i < SHARDS; i++) {
        const o = i * 12; if (shard[o + 11] <= 0) continue;
        any = true; shard[o + 11] -= dt;
        if (shard[o + 11] <= 0) { shardMesh.setMatrixAt(i, ZERO); continue; }
        shard[o + 4] -= 3.2 * dt;
        for (let a = 0; a < 3; a++) { shard[o + 3 + a] *= Math.exp(-.6 * dt); shard[o + a] += shard[o + 3 + a] * dt; }
        if (shard[o + 1] < floorY + .015 && shard[o + 4] < 0) { shard[o + 1] = floorY + .015; shard[o + 4] *= -.42; shard[o + 3] *= .7; shard[o + 5] *= .7; shard[o + 10] *= .6; }
        shard[o + 9] += shard[o + 10] * dt;
        _q.setFromAxisAngle(_v.set(shard[o + 6], shard[o + 7], shard[o + 8]), shard[o + 9]);
        const life = shard[o + 11] / shardMax[i];
        _s.setScalar(Math.min(1, life * 2.5));
        _m.compose(_p.set(shard[o], shard[o + 1], shard[o + 2]), _q, _s); shardMesh.setMatrixAt(i, _m);
      }
      if (any) shardMesh.instanceMatrix.needsUpdate = true;
      // sparks
      if (sparkAlive) {
        let alive = 0;
        for (let i = 0; i < SPARKS; i++) {
          const o = i * 9; if (spark[o + 6] <= 0) continue;
          spark[o + 6] -= dt;
          if (spark[o + 6] <= 0) { sparkMesh.setMatrixAt(i, ZERO); continue; }
          alive++;
          spark[o + 4] -= sparkGrav[i] * dt;
          const drag = Math.exp(-1.4 * dt);
          spark[o + 3] *= drag; spark[o + 5] *= drag; if (sparkGrav[i] < .5) spark[o + 4] *= drag;
          spark[o] += spark[o + 3] * dt; spark[o + 1] += spark[o + 4] * dt; spark[o + 2] += spark[o + 5] * dt;
          if (spark[o + 1] < floorY + .006 && spark[o + 4] < 0) { spark[o + 1] = floorY + .006; spark[o + 4] *= -.35; spark[o + 3] *= .6; spark[o + 5] *= .6; }
          const life = spark[o + 6] / spark[o + 7], s = spark[o + 8] * (.3 + .7 * life);
          _m.makeScale(s, s, s).setPosition(spark[o], spark[o + 1], spark[o + 2]); sparkMesh.setMatrixAt(i, _m);
        }
        sparkMesh.instanceMatrix.needsUpdate = true;
        if (!alive) sparkAlive = 0;
      }
    }

    return {
      state, update,
      dispose() {
        audio.dispose();
        for (const st of streams) st.voice = null;
        for (const m of [eq, guides, portalRing, portalDisc, beam, strikeRing, strikeGlow, shadows, ...shells, cores, beads, shardMesh, sparkMesh, trail, halo]) m.dispose();
        disposeTree(root); group.remove(root);
        if (typeof window !== 'undefined' && window.__beatsmash?.state === state) delete window.__beatsmash;
      },
    };
  },
};
