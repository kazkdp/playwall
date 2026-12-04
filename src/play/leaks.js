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
import {
  Group, Mesh, Points, Sprite, SpriteMaterial, BufferGeometry, BufferAttribute, PointsMaterial,
  BoxGeometry, CylinderGeometry, SphereGeometry, LatheGeometry, PlaneGeometry, CapsuleGeometry,
  MeshStandardMaterial, MeshBasicMaterial, Color, Vector2, Vector3, Matrix4, Quaternion, DoubleSide, AdditiveBlending,
  PositionalAudio,
} from '@iwsdk/core';
import { canvasTex, textures, disposeTree, sfx, clamp01 } from '../games/kit.js';

// What can come out of which game's world (one picked at random each time).
// Paper planes are Kas's favourite, so most worlds send them.
const LEAK_OF = { wipe: ['plane', 'paper'], throw: ['paper'], balloons: ['hotair', 'paper'], splat: ['butterflies', 'paper'], meteors: ['comet', 'comet', 'paper'] };
export const leakFor = id => { const k = LEAK_OF[id] ?? ['paper', 'paper', 'fireflies']; return k[Math.floor(Math.random() * k.length)]; };
export const WHIZ = new Set(['paper', 'plane', 'comet']);

const UP = new Vector3(0, 1, 0);
const toy = (color, rough = .55) => new MeshStandardMaterial({ color, roughness: rough, metalness: 0 });
const glowSprite = (color, size, opacity = 1) => {
  const s = new Sprite(new SpriteMaterial({ map: textures().glow, color, transparent: true, opacity, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
  s.scale.setScalar(size);
  return s;
};

// ---------- the toys (forward is +z, up is +y) ----------
function aeroplane(color) {
  const root = new Group(), body = toy(new Color(color).lerp(new Color(0xff7a59), .25)), wing = toy(0xfff1e0);
  const fus = new Mesh(new CylinderGeometry(.0075, .005, .07, 12).rotateX(Math.PI / 2), body);
  const nose = new Mesh(new SphereGeometry(.0075, 12, 8), body); nose.position.z = .035;
  const wings = new Mesh(new BoxGeometry(.095, .003, .02), wing); wings.position.set(0, .002, .006);
  const tail = new Mesh(new BoxGeometry(.036, .002, .012), wing); tail.position.z = -.03;
  const fin = new Mesh(new BoxGeometry(.002, .016, .012), body); fin.position.set(0, .008, -.031);
  const prop = new Mesh(new BoxGeometry(.034, .004, .002), toy(0x5b4a3f)); prop.position.z = .043;
  root.add(fus, nose, wings, tail, fin, prop);
  return { root, speed: .75, turn: 1.6, life: 12, bank: true, animate(dt) { prop.rotation.z += dt * 60; } };
}

function paperPlane(color) {
  const g = new BufferGeometry();
  const P = [[0, 0, .05], [-.032, .004, -.032], [0, 0, -.032], [.032, .004, -.032], [0, -.013, -.032]];
  const tri = [[0, 2, 1], [0, 3, 2], [0, 4, 2]], pos = [];
  for (const t of tri) for (const i of t) pos.push(...P[i]);
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.computeVertexNormals();
  const root = new Group(); root.add(new Mesh(g, new MeshStandardMaterial({ color: new Color(0xfdfbf6).lerp(new Color(color), .55), roughness: .8, side: DoubleSide, flatShading: true })));
  return { root, speed: .95, turn: 1.3, life: 9, bank: true, glide: true };
}

function hotAirBalloon() {
  const root = new Group();
  const prof = [];
  for (let i = 0; i <= 16; i++) { const a = i / 16; const y = -.04 + a * .095; const r = Math.sin(Math.PI * Math.pow(a, .8)) * .036 * (a < .2 ? .55 + a * 2.2 : 1); prof.push(new Vector2(Math.max(.004, r), y)); }
  const stripes = canvasTex(256, 64, (g, w, h) => { const c = ['#ff6b6b', '#ffd166', '#4ecdc4', '#ff9f68', '#a78bfa', '#ffd166', '#ff6b6b', '#4ecdc4']; c.forEach((col, i) => { g.fillStyle = col; g.fillRect(i * w / c.length, 0, w / c.length + 1, h); }); });
  const env = new Mesh(new LatheGeometry(prof, 32), new MeshStandardMaterial({ map: stripes, roughness: .6 }));
  const basket = new Mesh(new BoxGeometry(.016, .012, .016), toy(0x9c6b3f, .9)); basket.position.y = -.072;
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const rope = new Mesh(new CylinderGeometry(.0006, .0006, .03, 4), toy(0x6b5440)); rope.position.set(x * .0075, -.055, z * .0075); root.add(rope);
  }
  const flame = glowSprite(0xffb45c, .02, .8); flame.position.y = -.058;
  root.add(env, basket, flame);
  return { root, speed: .07, turn: .5, life: 15, upright: true, prefer: 'up', animate(dt, t) { flame.material.opacity = .5 + .4 * Math.abs(Math.sin(t * 9) * Math.sin(t * 3.7)); } };
}

function butterflies() {
  const root = new Group(), flies = [];
  const wingTex = col => canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = col; g.beginPath(); g.ellipse(w * .45, h * .34, w * .42, h * .3, -.35, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(w * .38, h * .74, w * .28, h * .2, .45, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(w * .6, h * .3, w * .07, 0, 7); g.fill();
    g.strokeStyle = 'rgba(40,30,30,.55)'; g.lineWidth = 5; g.beginPath(); g.ellipse(w * .45, h * .34, w * .4, h * .28, -.35, 0, Math.PI * 2); g.stroke();
  });
  for (const [col, dx] of [['#ff9f43', -.03], ['#54a0ff', .03]]) {
    const f = new Group(); f.position.x = dx;
    const tex = wingTex(col);
    const mat = new MeshStandardMaterial({ map: tex, transparent: true, alphaTest: .5, side: DoubleSide, roughness: .7 });
    const body = new Mesh(new CapsuleGeometry(.0016, .016, 4, 8).rotateX(Math.PI / 2), toy(0x2d2424));
    const L = new Group(), R = new Group();
    const wl = new Mesh(new PlaneGeometry(.026, .026).rotateX(-Math.PI / 2), mat); wl.position.x = -.013; L.add(wl);
    const wr = new Mesh(new PlaneGeometry(.026, .026).rotateX(-Math.PI / 2).scale(-1, 1, 1), mat); wr.position.x = .013; R.add(wr);
    f.add(body, L, R); root.add(f); flies.push({ f, L, R, ph: Math.random() * 6 });
  }
  return {
    root, speed: .14, turn: 2.2, life: 13, flutter: true,
    animate(dt, t) {
      for (const b of flies) {
        const a = Math.sin(t * 22 + b.ph) * .9;
        b.L.rotation.z = a; b.R.rotation.z = -a;
        b.f.position.y = Math.sin(t * 3 + b.ph) * .012; b.f.position.z = Math.cos(t * 2.3 + b.ph) * .015;
      }
    },
  };
}

function comet(color) {
  const root = new Group(), tint = new Color(color).lerp(new Color(0xff9f43), .35);
  const head = new Mesh(new SphereGeometry(.009, 16, 12), new MeshBasicMaterial({ color: new Color(0xffe2b0).lerp(tint, .25), toneMapped: false }));
  const halo = glowSprite(tint, .07, .9);
  root.add(head, halo);
  // The trail lives in wall space, not on the comet.
  const N = 28, tp = new Float32Array(N * 3), tc = new Float32Array(N * 4), c = tint.clone().lerp(new Color(0xffffff), .2);
  for (let i = 0; i < N; i++) tc.set([c.r, c.g, c.b, (1 - i / N) * .8], i * 4);
  const tg = new BufferGeometry(); tg.setAttribute('position', new BufferAttribute(tp, 3)); tg.setAttribute('color', new BufferAttribute(tc, 4));
  const trail = new Points(tg, new PointsMaterial({ size: .018, map: textures().glow, vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false }));
  trail.frustumCulled = false;
  let filled = false;
  return {
    root, extra: trail, speed: 1.4, turn: 2.4, life: 6, bank: false,
    animate(dt, t, pos) {
      if (!filled) { for (let i = 0; i < N; i++) tp.set([pos.x, pos.y, pos.z], i * 3); filled = true; }
      tp.copyWithin(3, 0, (N - 1) * 3); tp.set([pos.x, pos.y, pos.z], 0);
      tg.attributes.position.needsUpdate = true;
      halo.material.opacity = .7 + .3 * Math.sin(t * 13);
    },
  };
}

function fireflies(color) {
  const root = new Group(), bugs = [];
  for (let i = 0; i < 3; i++) {
    const g = new Group();
    g.add(new Mesh(new SphereGeometry(.004, 10, 8), new MeshBasicMaterial({ color: new Color(color).lerp(new Color(0xffffff), .6), toneMapped: false })), glowSprite(color, .05, .9));
    root.add(g); bugs.push({ g, ph: i * 2.1, r: .03 + i * .012 });
  }
  return {
    root, speed: .1, turn: 1.4, life: 11,
    animate(dt, t) {
      for (const b of bugs) {
        b.g.position.set(Math.cos(t * 1.3 + b.ph) * b.r, Math.sin(t * 1.9 + b.ph * 1.7) * b.r * .8, Math.sin(t * 1.1 + b.ph) * b.r);
        b.g.children[1].material.opacity = .45 + .45 * Math.abs(Math.sin(t * 2.5 + b.ph));
      }
    },
  };
}

const MAKE = { plane: aeroplane, paper: paperPlane, hotair: hotAirBalloon, butterflies, comet, fireflies };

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
export function createLeaks(parent, getListener = () => null) {
  const group = new Group(); parent.add(group);
  const out = [];
  const m4 = new Matrix4(), q = new Quaternion(), tmp = new Vector3(), dir = new Vector3(), b0 = new Vector3(), b1 = new Vector3();
  const pickTarget = (box, prefer) => {
    const t = new Vector3(box.x0 + Math.random() * (box.x1 - box.x0), box.y0 + Math.random() * (box.y1 - box.y0), box.z0 + Math.random() * (box.z1 - box.z0));
    if (prefer === 'up') t.y = box.y0 + (box.y1 - box.y0) * (.55 + .45 * Math.random());
    return t;
  };
  // A whizzer's way: out from the glass, past you (beside your head or over
  // it, never at your face) and on behind you. Wall coordinates.
  const plan = (L, eye) => {
    const e = eye ?? new Vector3(0, 0, 1.2), side = Math.sign(L.pos.x - e.x) || (Math.random() < .5 ? -1 : 1);
    const over = Math.random() < .35, ez = Math.max(.45, e.z);
    const P0 = L.pos.clone();
    const P1 = new Vector3(e.x + side * (.45 + .3 * Math.random()), (L.pos.y + e.y) / 2 + (Math.random() - .3) * .25, Math.min(.55, ez * .45));
    const P2 = over ? new Vector3(e.x + side * (.15 + .2 * Math.random()), e.y + .55 + .15 * Math.random(), ez - .05)
      : new Vector3(e.x + side * (.65 + .3 * Math.random()), e.y + (Math.random() - .4) * .35, ez - .1);
    const P3 = new Vector3(e.x + side * (.5 + .9 * Math.random()) * (over ? .6 : 1), e.y + (over ? .35 : (Math.random() - .3) * .5), ez + 1.3 + .6 * Math.random());
    L.path = [P0, P1, P2, P3];
    let len = 0; bezier(L.path, 0, b0);
    for (let i = 1; i <= 20; i++) { bezier(L.path, i / 20, b1); len += b1.distanceTo(b0); b0.copy(b1); }
    L.dur = len / L.speed; L.u = 0;
  };
  function remove(L) {
    if (L.voice) { L.voice.stop(); try { L.audio.panner.disconnect(); L.audio.gain.disconnect(); } catch { /* already gone */ } }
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
    spawn(kind, portal, color) {
      const k = (MAKE[kind] ?? fireflies)(color);
      const L = { ...k, kind: MAKE[kind] ? kind : 'fireflies', whiz: WHIZ.has(kind), portal, phase: 'out', t: 0, age: 0, pos: new Vector3(portal.x + (Math.random() - .5) * portal.r * .6, portal.y + (Math.random() - .5) * portal.r * .6, 0), vel: new Vector3(0, 0, .2), target: null, retarget: 0, roll: 0, flip: 0, perch: null, perchT: 0, cool: 0, prevDir: new Vector3(0, 0, 1), s: 1 };
      L.from = L.pos.clone();
      if (L.whiz && Math.random() < .3) L.flip = 1; // now and then one comes out rolling
      out.push(L);
      group.add(L.root); if (L.extra) group.add(L.extra);
      const listener = getListener();
      if (listener) {
        try {
          L.voice = voice(L.kind, listener.context);
          L.audio = new PositionalAudio(listener); L.audio.setRefDistance(.3); L.audio.setRolloffFactor(1.3);
          L.audio.setNodeSource(L.voice.out); L.root.add(L.audio);
        } catch { L.voice = null; }
      }
      L.root.position.copy(L.pos); L.root.scale.setScalar(.001);
      sfx.tone({ type: 'sine', f: 660 * (1 + .5 * Math.random()), f2: 1320, d: .14, peak: .018 });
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
    update(dt, t, { eye, touches, box }) {
      const events = [];
      for (const L of [...out]) {
        const ev = this.step(L, dt, t, eye, touches, box);
        if (ev) events.push({ type: ev, i: L.portal.i, position: L.pos.toArray() });
        if (ev === 'home' || ev === 'vanish' || ev === 'burst') remove(L);
      }
      return events;
    },
    step(L, dt, t, eye, touches, box) {
      L.t += dt; L.age += dt;
      let event = null;
      const P = L.portal;
      if (L.phase === 'out') {
        const T = L.whiz ? .35 : .8, k = clamp01(L.t / T), z = L.whiz ? .15 : .2;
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
        if (L.s <= .001 || L.u >= 1) event = 'vanish';
        // Touch: a plane rolls, a comet pops.
        L.cool -= dt;
        for (const f of touches) {
          if (L.cool > 0 || L.phase !== 'whiz' || Math.hypot(f.x - L.pos.x, f.y - L.pos.y, f.z - L.pos.z) > .08) continue;
          L.cool = .8;
          if (L.kind === 'comet') { event = 'burst'; sfx.noise({ type: 'bandpass', f: 2400, f2: 600, d: .3, peak: .05, q: 2 }); }
          else if (L.flip <= 0) { L.flip = 1; sfx.tone({ type: 'triangle', f: 523, f2: 1046, d: .25, peak: .04 }); }
          break;
        }
      } else if (L.phase === 'in') {
        const k = clamp01(L.t / .5);
        L.pos.set(P.x + (L.pos.x - P.x) * (1 - k), P.y + (L.pos.y - P.y) * (1 - k), .12 * (1 - k));
        L.root.scale.setScalar(Math.max(.001, 1 - k));
        if (k >= 1) event = 'home';
      } else {
        if (L.phase === 'fly') {
          L.retarget -= dt;
          if (L.retarget <= 0 || L.pos.distanceTo(L.target) < .08) { L.target = pickTarget(box, L.prefer); L.retarget = 2 + Math.random() * 3; }
          if (L.age > L.life) { L.phase = 'home'; }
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
          const want = tmp.subVectors(L.target, L.pos); const d = want.length();
          want.setLength(L.speed * Math.min(1, d / .1 + .3));
          L.vel.lerp(want, Math.min(1, dt * L.turn));
          L.pos.addScaledVector(L.vel, dt);
          L.pos.x = Math.min(box.x1, Math.max(box.x0, L.pos.x)); L.pos.y = Math.min(box.y1, Math.max(box.y0, L.pos.y)); L.pos.z = Math.min(box.z1 + .2, Math.max(.02, L.pos.z));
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
      L.animate?.(dt, t, L.pos);
      L.voice?.update(dt);
      return event;
    },
    stop() { for (const L of [...out]) remove(L); },
    dispose() { this.stop(); parent.remove(group); },
  };
}
