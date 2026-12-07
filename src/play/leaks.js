// Leaks (Kas, 2026-12-04): small things slip out of the games' worlds,
// through the glass, into the real room, every few seconds while you are at
// the wall (0.15: Kas found one every half minute far too rare; nobody
// watches an empty wall). Two kinds:
// - whizzers (paper planes, the little aeroplane, comets) shoot out of
//   their world, sweep past you and fly off behind you, fading away;
// - floaters (the hot-air balloon, butterflies, fireflies) drift about the
//   room for a few seconds and go home through their portal.
// Each is tinted in the colour of the world it came from. Touch one and it
// reacts. Several can be out at once (the play system decides how many).
// Everything here is in wall coordinates (metres, origin at the wall centre,
// z = 0 on the glass, +z out into the room). The play system decides when
// and from which portal (see PlaySystem.updateLeaks) and passes in the eye,
// the fingertips and the room box every frame.
// Custom on purpose: small procedural flying toys; the SDK has no such thing.
import { Group, Mesh, PlaneGeometry, MeshBasicMaterial, Color, Vector3, Matrix4, Quaternion, PositionalAudio, AdditiveBlending } from '@iwsdk/core';
import { disposeTree, sfx, clamp01, canvasTex } from '../games/kit.js';
import { MAKE, fireflies } from './escapee-art.js';

// What can come out of a game's world: its `leak` list (each game's
// index.js), one picked at random each time. Paper planes are Kas's
// favourite, so most worlds send them; a game with no list sends these.
const DEFAULT_LEAK = ['paper', 'paper', 'fireflies'];
export const leakFor = game => { const k = game?.leak ?? DEFAULT_LEAK; return k[Math.floor(Math.random() * k.length)]; };
export const WHIZ = new Set(['paper', 'plane', 'comet']);

const UP = new Vector3(0, 1, 0);
// A rift: a tear of light in thin air that something squeezes out of
// (0.18: creatures come from everywhere, even from beside and behind you).
let riftTex = null;
const rift = () => riftTex ?? (riftTex = (() => {
  const t = canvasTex(64, 256, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.save(); g.scale(1, h / w); g.fillStyle = gr; g.fillRect(0, 0, w, w); g.restore();
    g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.moveTo(w / 2, h * .04); g.quadraticCurveTo(w * .62, h / 2, w / 2, h * .96); g.quadraticCurveTo(w * .4, h / 2, w / 2, h * .04); g.fill();
  });
  t.userData.shared = true; return t;
})());

// ---------- sound ----------
// Each toy has its own quiet synthesised voice, played from where it is in
// the room through three's PositionalAudio on the SDK's AudioListener (the
// one the SDK puts on the player's head), so you hear the plane go past your
// ear. No audio files. Kept soft on purpose.
let noiseBuf = null;
function voice(kind, ctx) {
  const out = ctx.createGain(); out.gain.value = 0;
  const nodes = [], now = () => ctx.currentTime;
  const osc = (type, f) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.start(); nodes.push(o); return o; };
  const noise = () => {
    if (!noiseBuf) { noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const n = ctx.createBufferSource(); n.buffer = noiseBuf; n.loop = true; n.start(); nodes.push(n); return n;
  };
  const filter = (type, f, q = 1) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
  const lfo = (f, depth, param) => { const o = osc('sine', f), g = ctx.createGain(); g.gain.value = depth; o.connect(g).connect(param); };
  let level = .02, pulse = null;
  if (kind === 'plane') { const o = osc('sawtooth', 165); lfo(7, 5, o.frequency); o.connect(filter('lowpass', 850)).connect(out); level = .05; }
  else if (kind === 'comet') { noise().connect(filter('bandpass', 1900, 1.3)).connect(out); level = .045; }
  else if (kind === 'paper') { noise().connect(filter('lowpass', 650)).connect(out); level = .025; }
  else if (kind === 'hotair') { const g = ctx.createGain(); g.gain.value = 0; noise().connect(filter('bandpass', 380, .8)).connect(g).connect(out); level = 1; pulse = g; }
  else if (kind === 'butterflies') { const g = ctx.createGain(); g.gain.value = .5; noise().connect(filter('highpass', 3200)).connect(g).connect(out); lfo(22, .5, g.gain); level = .01; }
  else { const o = osc('sine', 1760), g = ctx.createGain(); g.gain.value = .5; o.connect(g).connect(out); lfo(3, .5, g.gain); level = .006; }
  out.gain.setTargetAtTime(pulse ? 1 : level, now(), .3);
  let burnT = 1;
  return {
    out,
    update(dt) {
      // The balloon's burner roars softly every few seconds.
      if (pulse) { burnT -= dt; if (burnT <= 0) { burnT = 2.5 + Math.random() * 2; const t = now(); pulse.gain.cancelScheduledValues(t); pulse.gain.setTargetAtTime(.06, t, .05); pulse.gain.setTargetAtTime(0, t + .6, .15); } }
    },
    fade() { out.gain.setTargetAtTime(0, now(), .12); },
    stop() { for (const n of nodes) { try { n.stop(); } catch { /* already stopped */ } n.disconnect(); } out.disconnect(); },
  };
}

// ---------- flying ----------
// Phases: out (through the glass), then for a whizzer: whiz (a smooth
// curve out past you to behind you, shrinking away at the end); for a
// floater: fly (wander the room), home (back to its portal), in (through
// the glass). getListener: returns the SDK's AudioListener (or null: no
// sound).
const bezier = (P, u, out) => {
  const v = 1 - u;
  return out.set(0, 0, 0).addScaledVector(P[0], v * v * v).addScaledVector(P[1], 3 * v * v * u).addScaledVector(P[2], 3 * v * u * u).addScaledVector(P[3], u * u * u);
};
// shadows (optional): {make()} returns a pair of SDK ContactShadow blobs for
// one toy, {floor, wall, set(which, size, opacity), dispose()} (play system).
export function createLeaks(parent, getListener = () => null, shadows = null) {
  const group = new Group(); parent.add(group);
  const out = [];
  const m4 = new Matrix4(), q = new Quaternion(), tmp = new Vector3(), dir = new Vector3(), b0 = new Vector3(), b1 = new Vector3(), eyeL = new Vector3(), round = new Vector3();
  let room = { floorY: -1.4, w: 1, h: 1 };
  const pickTarget = (box, prefer) => {
    const t = new Vector3(box.x0 + Math.random() * (box.x1 - box.x0), box.y0 + Math.random() * (box.y1 - box.y0), box.z0 + Math.random() * (box.z1 - box.z0));
    if (prefer === 'up') t.y = box.y0 + (box.y1 - box.y0) * (.55 + .45 * Math.random());
    return t;
  };
  // A whizzer's way: out from the glass, past you (beside your head or over
  // it, never at your face) and on behind you. Wall coordinates.
  // A stampede toy (burst) goes any side; a balloon in a stampede rises
  // away up over you instead.
  const plan = (L, eye) => {
    const e = eye ?? new Vector3(0, 0, 1.2);
    let side = Math.sign(L.pos.x - e.x) || (Math.random() < .5 ? -1 : 1);
    if (L.burst && Math.random() < .4) side = -side;
    const over = L.burst && L.upright ? true : Math.random() < (L.burst ? .45 : .35), ez = Math.max(.45, e.z);
    const P0 = L.pos.clone();
    const P1 = new Vector3(e.x + side * (.45 + .3 * Math.random()), (L.pos.y + e.y) / 2 + (Math.random() - .3) * .25, Math.min(.55, ez * .45));
    const P2 = over ? new Vector3(e.x + side * (.15 + .2 * Math.random()), e.y + .55 + .15 * Math.random(), ez - .05)
      : new Vector3(e.x + side * (.65 + .3 * Math.random()), e.y + (Math.random() - .4) * .35, ez - .1);
    const P3 = new Vector3(e.x + side * (.5 + .9 * Math.random()) * (over ? .6 : 1), e.y + (over ? .35 : (Math.random() - .3) * .5), ez + 1.3 + .6 * Math.random());
    if (L.burst && L.upright) { P2.y += .3; P3.y = e.y + .9 + .3 * Math.random(); }
    L.path = [P0, P1, P2, P3];
    let len = 0; bezier(L.path, 0, b0);
    for (let i = 1; i <= 20; i++) { bezier(L.path, i / 20, b1); len += b1.distanceTo(b0); b0.copy(b1); }
    L.dur = len / L.speed; L.u = 0;
  };
  // From a rift beside or behind you: a sweep round in front of you and
  // into a portal in the wall.
  const planToWall = (L, eye) => {
    const e = eye ?? new Vector3(0, 0, 1.2), P = L.portal, P0 = L.pos.clone();
    const P1 = new Vector3((P0.x + e.x) / 2 + (Math.random() - .5) * .3, e.y - .05 + (Math.random() - .5) * .2, Math.max(.35, Math.min(P0.z, e.z) - .3));
    const P3 = new Vector3(P.x, P.y, .02), P2 = new Vector3(P.x + (P1.x - P.x) * .35, P.y + .08, .3);
    L.path = [P0, P1, P2, P3];
    let len = 0; bezier(L.path, 0, b0);
    for (let i = 1; i <= 20; i++) { bezier(L.path, i / 20, b1); len += b1.distanceTo(b0); b0.copy(b1); }
    L.dur = len / L.speed; L.u = 0;
  };
  function remove(L) {
    if (L.voice) { L.voice.stop(); try { L.audio.panner.disconnect(); L.audio.gain.disconnect(); } catch { /* already gone */ } }
    L.shadow?.dispose();
    if (L.riftMesh) { group.remove(L.riftMesh); disposeTree(L.riftMesh); }
    group.remove(L.root); disposeTree(L.root);
    if (L.extra) { group.remove(L.extra); disposeTree(L.extra); }
    const i = out.indexOf(L); if (i >= 0) out.splice(i, 1);
  }
  const info = L => ({ kind: L.kind, phase: L.phase, position: L.pos.toArray(), portal: L.portal.i });
  return {
    group,
    get count() { return out.length; },
    get floaters() { return out.filter(L => !L.whiz).length; },
    get list() { return out.map(info); },
    // kind: see MAKE; portal {x, y, r, i}; color: the game's.
    // burst: a stampede toy (opening a game): it always whizzes out past
    // you, faster, quietly (one big rush is played for all of them).
    // from: a point in the room (wall coordinates) where a rift opens and it
    // comes out instead of out of the portal; toWall: a whizzer from there
    // flies past you and dives into the portal.
    spawn(kind, portal, color, { burst = false, from = null, toWall = false } = {}) {
      const k = (MAKE[kind] ?? fireflies)(color);
      if (burst) { k.speed = Math.max(.9, k.speed * 1.6); }
      const L = { ...k, kind: MAKE[kind] ? kind : 'fireflies', burst, whiz: burst || WHIZ.has(kind), portal, phase: 'out', t: 0, age: 0, pos: new Vector3(portal.x + (Math.random() - .5) * portal.r * .6, portal.y + (Math.random() - .5) * portal.r * .6, 0), vel: new Vector3(0, 0, .2), target: null, retarget: 0, roll: 0, flip: 0, perch: null, perchT: 0, cool: 0, prevDir: new Vector3(0, 0, 1), s: 1 };
      if (from) {
        L.pos.set(from.x, from.y, from.z); L.riftAt = L.pos.clone(); L.toWall = toWall; L.riftT = 0;
        L.riftMesh = new Mesh(new PlaneGeometry(.035, .2), new MeshBasicMaterial({ map: rift(), color: new Color(color).lerp(new Color(0xffffff), .35), transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false }));
        L.riftMesh.position.copy(L.pos); L.riftMesh.scale.set(.001, .5, 1); L.riftMesh.renderOrder = 12; group.add(L.riftMesh);
        sfx.noise({ type: 'bandpass', f: 900, f2: 3200, a: .15, d: .35, peak: .025, q: 3 });
      }
      // Some floaters never go home: they dissolve into thin air.
      L.dissolves = !L.whiz && Math.random() < (kind === 'hotair' ? .25 : .6);
      L.from = L.pos.clone();
      if (L.whiz && Math.random() < .3) L.flip = 1; // now and then one comes out rolling
      out.push(L);
      group.add(L.root); if (L.extra) group.add(L.extra);
      L.shadow = shadows?.make() ?? null;
      const listener = burst ? null : getListener();
      if (listener) {
        try {
          L.voice = voice(L.kind, listener.context);
          L.audio = new PositionalAudio(listener); L.audio.setRefDistance(.3); L.audio.setRolloffFactor(1.3);
          L.audio.setNodeSource(L.voice.out); L.root.add(L.audio);
        } catch { L.voice = null; }
      }
      L.root.position.copy(L.pos); L.root.scale.setScalar(.001);
      if (!burst) sfx.tone({ type: 'sine', f: 660 * (1 + .5 * Math.random()), f2: 1320, d: .14, peak: .018 });
      return L;
    },
    // A game is starting: floaters hurry home, whizzers shrink away.
    recall() {
      for (const L of out) {
        // (a whizzer still coming out through the glass has no path yet: it fades where it is)
        if (L.whiz) { if (L.phase !== 'gone') { if (!L.path) { L.path = [0, 1, 2, 3].map(() => L.pos.clone()); L.u = 0; L.dur = .3; } L.phase = 'fade'; L.t = 0; L.voice?.fade(); } }
        else if (L.phase === 'fly' || L.phase === 'out') { L.phase = 'home'; L.speed *= 2.5; L.turn *= 2; }
      }
    },
    // Returns a list of events: {type: 'home' (a floater went back through
    // the glass) | 'burst' (a touched comet popped) | 'vanish' (a whizzer
    // faded away), portal index, position}.
    // floorY: the floor's height and w, h: the wall's size (wall coordinates), for the shadows.
    update(dt, t, { eye, touches, box, floorY, w, h }) {
      if (floorY !== undefined) room = { floorY, w, h };
      const events = [];
      for (const L of [...out]) {
        const ev = this.step(L, dt, t, eye, touches, box);
        if (ev) events.push({ type: ev, i: L.portal.i, position: L.pos.toArray() });
        if (ev === 'home' || ev === 'vanish' || ev === 'burst' || ev === 'gone') remove(L);
      }
      return events;
    },
    step(L, dt, t, eye, touches, box) {
      L.t += dt; L.age += dt;
      let event = null;
      const P = L.portal;
      if (L.riftMesh) {
        // the tear opens, holds while it squeezes out, and seals
        L.riftT += dt;
        const o = clamp01(L.riftT / .25), c = clamp01((L.riftT - .85) / .3), wob = 1 + .15 * Math.sin(L.riftT * 30) * (1 - c);
        L.riftMesh.scale.set(Math.max(.001, o * (1 - c) * wob), .5 + .5 * o, 1);
        if (eye) { m4.lookAt(eye, L.riftMesh.position, UP); L.riftMesh.quaternion.setFromRotationMatrix(m4); }
        if (c >= 1) { group.remove(L.riftMesh); disposeTree(L.riftMesh); L.riftMesh = null; }
      }
      if (L.phase === 'out' && L.riftAt) {
        const k = clamp01(L.t / .55);
        L.pos.copy(L.riftAt); L.root.scale.setScalar(Math.max(.001, k * k));
        if (k >= 1) { L.t = 0; if (L.whiz) { L.phase = 'whiz'; (L.toWall ? planToWall : plan)(L, eye); } else { L.phase = 'fly'; L.target = pickTarget(box, L.prefer); } }
      } else if (L.phase === 'out') {
        const T = L.burst ? .18 : L.whiz ? .35 : .8, k = clamp01(L.t / T), z = L.whiz ? .15 : .2;
        L.pos.set(L.from.x, L.from.y, z * k * k * (3 - 2 * k));
        L.root.scale.setScalar(Math.max(.001, k));
        L.vel.set(0, .02, z / T);
        if (k >= 1) { L.t = 0; if (L.whiz) { L.phase = 'whiz'; plan(L, eye); } else { L.phase = 'fly'; L.target = pickTarget(box, L.prefer); } }
      } else if (L.phase === 'whiz' || L.phase === 'fade') {
        // Along the curve; shrinking away over the last fifth (or quickly
        // when a game starts).
        if (L.phase === 'whiz') L.u = Math.min(1, L.u + dt / L.dur);
        else L.u = Math.min(1, L.u + dt / Math.max(.3, L.dur));
        const prev = tmp.copy(L.pos);
        bezier(L.path, L.u, L.pos);
        if (L.glide) L.pos.y += Math.sin(L.age * 3.1) * .025;
        // Never through the face.
        if (eye) { b0.subVectors(L.pos, eye); if (b0.length() < .4) L.pos.copy(eye).add(b0.setLength(.4)); }
        if (dt > 0) L.vel.subVectors(L.pos, prev).divideScalar(dt);
        L.s = L.phase === 'fade' ? Math.max(0, 1 - L.t / .3) : 1 - Math.max(0, (L.u - .8) / .2);
        L.root.scale.setScalar(Math.max(.001, L.s));
        if (L.u > .8 && !L.faded) { L.faded = true; L.voice?.fade(); }
        if (L.s <= .001 || L.u >= 1) event = L.toWall && L.phase === 'whiz' ? 'home' : 'vanish';
        // Touch: a plane rolls, a comet pops.
        L.cool -= dt;
        for (const f of touches) {
          if (L.cool > 0 || L.phase !== 'whiz' || Math.hypot(f.x - L.pos.x, f.y - L.pos.y, f.z - L.pos.z) > .08) continue;
          L.cool = .8;
          if (L.kind === 'comet') { event = 'burst'; sfx.noise({ type: 'bandpass', f: 2400, f2: 600, d: .3, peak: .05, q: 2 }); }
          else if (L.flip <= 0) { L.flip = 1; sfx.tone({ type: 'triangle', f: 523, f2: 1046, d: .25, peak: .04 }); }
          break;
        }
      } else if (L.phase === 'dissolve') {
        // it comes apart into glitter and is gone (the play system adds the glitter)
        const k = clamp01(L.t / .6);
        L.root.scale.setScalar(Math.max(.001, 1 - k * k));
        L.pos.y += dt * .03; L.pos.addScaledVector(L.vel, dt * (1 - k));
        if (k >= 1) event = 'gone';
      } else if (L.phase === 'in') {
        const k = clamp01(L.t / .5);
        L.pos.set(P.x + (L.pos.x - P.x) * (1 - k), P.y + (L.pos.y - P.y) * (1 - k), .12 * (1 - k));
        L.root.scale.setScalar(Math.max(.001, 1 - k));
        if (k >= 1) event = 'home';
      } else {
        if (L.phase === 'fly') {
          L.retarget -= dt;
          if (L.retarget <= 0 || L.pos.distanceTo(L.target) < .08) { L.target = pickTarget(box, L.prefer); L.retarget = 2 + Math.random() * 3; }
          if (L.age > L.life) { if (L.dissolves) { L.phase = 'dissolve'; L.t = 0; event = 'dissolve'; L.voice?.fade(); } else L.phase = 'home'; }
        }
        if (L.phase === 'home') {
          L.target = new Vector3(P.x, P.y, .12);
          if (L.pos.distanceTo(L.target) < .05) { L.phase = 'in'; L.t = 0; L.voice?.fade(); sfx.tone({ type: 'sine', f: 990, f2: 660, d: .16, peak: .03 }); }
        }
        // Keep clear of the face.
        if (eye && L.pos.distanceTo(eye) < .45) { L.target = L.pos.clone().add(tmp.subVectors(L.pos, eye).setLength(.4)); L.target.z = Math.max(box.z0, L.target.z); }
        // A butterfly that was touched sits on the fingertip for a moment.
        if (L.perch) {
          const f = touches.find(f => f.id === L.perch);
          L.perchT -= dt;
          if (!f || L.perchT <= 0 || L.phase === 'home') { L.perch = null; L.cool = 2; L.target = pickTarget(box, L.prefer); L.vel.set(0, .08, .05); }
          else { L.pos.lerp(tmp.set(f.x, f.y + .015, f.z), Math.min(1, dt * 8)); L.vel.set(0, 0, .01); }
        } else {
          // Behind a free-standing wall (box.z0 < 0): go round the pane's
          // nearest side edge rather than through the glass.
          let aim = L.target;
          if (box.z0 < 0 && (L.target.z > 0) !== (L.pos.z > 0) && Math.abs(L.pos.x) < w / 2 + .3 && Math.abs(L.pos.y) < h / 2 + .3) {
            aim = round.set((L.pos.x < 0 ? -1 : 1) * (w / 2 + .4), L.pos.y, L.pos.z > 0 ? .15 : -.15);
          }
          const want = tmp.subVectors(aim, L.pos); const d = want.length();
          want.setLength(L.speed * Math.min(1, d / .1 + .3));
          L.vel.lerp(want, Math.min(1, dt * L.turn));
          L.pos.addScaledVector(L.vel, dt);
          L.pos.x = Math.min(box.x1, Math.max(box.x0, L.pos.x)); L.pos.y = Math.min(box.y1, Math.max(box.y0, L.pos.y)); L.pos.z = Math.min(box.z1 + .2, Math.max(Math.min(.02, box.z0), L.pos.z));
        }
        // Touch: each floater reacts its own way (then ignores touches for a moment).
        L.cool -= dt;
        for (const f of touches) {
          if (L.perch || L.cool > 0 || L.phase !== 'fly' || Math.hypot(f.x - L.pos.x, f.y - L.pos.y, f.z - L.pos.z) > .07) continue;
          L.cool = .8;
          if (L.kind === 'butterflies') { L.perch = f.id; L.perchT = 2.5; sfx.tone({ type: 'sine', f: 1318, d: .08, peak: .03 }); }
          else if (L.kind === 'hotair') { L.vel.add(tmp.subVectors(L.pos, f).setLength(.25)); sfx.tone({ type: 'sine', f: 330, f2: 440, d: .2, peak: .05 }); }
          else { L.vel.add(tmp.subVectors(L.pos, f).setLength(.15)); sfx.tone({ type: 'sine', f: 1568, d: .06, peak: .025 }); }
          break;
        }
      }
      // Pose: upright toys stay upright and turn to their heading; planes bank.
      L.root.position.copy(L.pos);
      if (L.vel.lengthSq() > 1e-6 && L.phase !== 'out') {
        dir.copy(L.vel).normalize();
        if (L.upright || L.flutter) { dir.y = 0; if (dir.lengthSq() < 1e-6) dir.set(0, 0, 1); dir.normalize(); }
        m4.lookAt(b1.set(0, 0, 0), dir.clone().negate(), UP); q.setFromRotationMatrix(m4);
        if (L.bank) {
          const yaw = L.prevDir.x * dir.z - L.prevDir.z * dir.x;
          // Bank into the turn; a touched plane does a barrel roll.
          L.roll += (Math.max(-1, Math.min(1, yaw / Math.max(dt, 1e-3) * .6)) - L.roll) * Math.min(1, dt * 3);
          const barrel = L.flip > 0 ? (1 - L.flip) * Math.PI * 2 : 0;
          if (L.flip > 0) L.flip = Math.max(0, L.flip - dt / .9);
          q.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), L.roll + barrel));
        }
        if (L.upright) q.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), Math.sin(L.age * 1.3) * .08));
        L.root.quaternion.slerp(q, Math.min(1, dt * (L.whiz ? 10 : 6)));
        L.prevDir.copy(dir);
      }
      let eyeLocal = null;
      if (eye && L.hero) { L.root.updateMatrix(); eyeLocal = eyeL.copy(eye).applyMatrix4(m4.copy(L.root.matrix).invert()); }
      L.animate?.(dt, t, L.pos, eyeLocal);
      L.voice?.update(dt);
      this.shade(L);
      return event;
    },
    // Soft SDK shadows: one on the floor straight below (bigger and fainter
    // the higher the toy), one on the glass, cast by a light up and to the
    // left in front of the wall, so it slides off the toy as it leaves the
    // glass. Glowing things (comets, fireflies) cast none.
    shade(L) {
      const S = L.shadow; if (!S) return;
      const sc = Math.min(1, L.root.scale.x), p = L.pos, size = (L.hero ? .085 : .065) * sc, dark = L.glowing ? 0 : sc;
      const hgt = Math.max(0, p.y - room.floorY);
      S.floor.position.set(p.x, room.floorY + .004, p.z);
      S.set('floor', size * (1 + hgt * .6), dark * .5 / (1 + hgt * 1.1));
      const z = Math.max(0, p.z), wx = p.x + .35 * z, wy = p.y - .6 * z;
      S.wall.position.set(wx, wy, .004);
      const on = Math.abs(wx) < room.w / 2 + .35 && Math.abs(wy) < room.h / 2 + .35;
      S.set('wall', size * (1 + z * 1.6), on ? dark * .42 * clamp01(1 - z / .9) : 0);
    },
    // Everything (or only those keep() says no to) goes at once.
    stop(keep = null) { for (const L of [...out]) if (!keep || !keep(L)) remove(L); },
    dispose() { this.stop(); parent.remove(group); },
  };
}
