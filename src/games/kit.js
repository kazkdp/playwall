// Shared pieces for games that play on the wall surface. Ported from the
// vrtest Play Lab kit, keeping only what wall games need; input, grabbing and
// XR now come from IWSDK. Coordinates are wall-local metres: x across, y up,
// z out of the wall towards the player, origin at the centre of the wall face.
import {
  Mesh, PlaneGeometry, MeshBasicMaterial, CanvasTexture, SRGBColorSpace, AdditiveBlending,
  Group, Vector3, Color, Shape, ShapeGeometry,
} from '@iwsdk/core';
export { oneWorld } from '../testing.js'; // Sporeway's ?worlds=1 speed test

export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const clamp01 = x => Math.max(0, Math.min(1, x));
export const ease = x => { x = clamp01(x); return x * x * (3 - 2 * x); };
export const easeOutBack = x => { x = clamp01(x); const c = 1.7; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
export const PENTA = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98, 1760.0];
export const RAINBOW = [0xff6b6b, 0xffa94d, 0xffd43b, 0x69db7c, 0x4dabf7, 0x9775fa, 0xf783ac];

// Flat-top hexagon with rounded corners, as a Shape or a hole Path.
export function roundHex(target, r, cr = r * .18) {
  const v = [];
  for (let k = 0; k < 6; k++) v.push([Math.cos(k * Math.PI / 3) * r, Math.sin(k * Math.PI / 3) * r]);
  const t = Math.min(.45, cr / r);
  for (let k = 0; k < 6; k++) {
    const [px, py] = v[(k + 5) % 6], [x, y] = v[k], [nx, ny] = v[(k + 1) % 6];
    const ax = x + (px - x) * t, ay = y + (py - y) * t, bx = x + (nx - x) * t, by = y + (ny - y) * t;
    k ? target.lineTo(ax, ay) : target.moveTo(ax, ay);
    target.quadraticCurveTo(x, y, bx, by);
  }
  target.closePath();
  return target;
}
// A flat rounded hex of radius r whose texture covers it edge to edge.
export function hexPlate(r, material) {
  const geo = new ShapeGeometry(roundHex(new Shape(), r), 4), uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / (2 * r) + .5, uv.getY(i) / (2 * r) + .5);
  return new Mesh(geo, material);
}

export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// ---- sound: tiny synthesiser, no audio files or network ----
let ctx = null, noiseBuf = null, master = null, gameOut = null;
function audio() {
  if (ctx) return ctx;
  try {
    ctx = new AudioContext();
    master = ctx.createGain(); master.gain.value = .55; master.connect(ctx.destination);
    gameOut = ctx.createGain(); gameOut.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  } catch { ctx = null; }
  return ctx;
}
// For a game's own long-running sounds: the shared audio context, the gain to
// connect to and a second of white noise, or null without audio. `master` is
// the running game's channel: the wall fades it out as the game goes home, so
// a loop a game forgot to stop is never heard on the wall.
export function audioOut() { const c = audio(); return c ? { ctx: c, master: gameOut, noise: noiseBuf } : null; }
// The wall opens the game channel for each game and closes it in `fade` s.
export function gameSound(on, fade = 0) {
  if (!ctx) return;
  const g = gameOut.gain, t = ctx.currentTime;
  g.cancelScheduledValues(t);
  if (!fade) { g.setValueAtTime(on ? 1 : 0, t); return; }
  g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(on ? 1 : 0, t + fade);
}
function envelope(g, t, o) {
  const a = o.a ?? .005, d = o.d ?? .2, peak = o.peak ?? .2;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  return t + a + d + .02;
}
export const sfx = {
  tone(o) {
    const c = audio(); if (!c) return;
    const t = c.currentTime + (o.at ?? 0), osc = c.createOscillator(), g = c.createGain();
    osc.type = o.type ?? 'sine'; osc.frequency.setValueAtTime(o.f ?? 440, t);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t + (o.a ?? .005) + (o.d ?? .2));
    osc.connect(g).connect(master); osc.start(t); osc.stop(envelope(g, t, o));
  },
  noise(o) {
    const c = audio(); if (!c) return;
    const t = c.currentTime + (o.at ?? 0), src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = noiseBuf; f.type = o.type ?? 'bandpass'; f.Q.value = o.q ?? 1; f.frequency.setValueAtTime(o.f ?? 1500, t);
    if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + (o.a ?? .005) + (o.d ?? .2));
    src.connect(f).connect(g).connect(master); src.start(t); src.stop(envelope(g, t, o));
  },
  success() { [0, 2, 4, 5].forEach((i, k) => sfx.tone({ type: 'triangle', f: PENTA[i], at: k * .09, d: .3, peak: .12 })); },
};

// ---- shared textures ----
let shared = null;
export function textures() {
  if (shared) return shared;
  const mark = t => { t.userData.shared = true; return t; };
  shared = {
    glow: mark(canvasTex(128, 128, g => { const gr = g.createRadialGradient(64, 64, 6, 64, 64, 63); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.35, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); })),
    ring: mark(canvasTex(128, 128, g => { g.strokeStyle = '#fff'; g.lineWidth = 9; g.beginPath(); g.arc(64, 64, 52, 0, Math.PI * 2); g.stroke(); })),
    dot: mark(canvasTex(64, 64, g => { g.fillStyle = '#fff'; g.beginPath(); g.arc(32, 32, 28, 0, Math.PI * 2); g.fill(); })),
    square: mark(canvasTex(32, 32, g => { g.fillStyle = '#fff'; g.fillRect(3, 3, 26, 26); })),
    star: mark(canvasTex(64, 64, g => { g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 12 : 30; g.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); } g.fill(); })),
  };
  return shared;
}
export const addMat = (color, opacity = 1, map = textures().glow) => new MeshBasicMaterial({ map, color, transparent: true, opacity, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
export const glowPlane = (size, color, opacity = .6) => new Mesh(new PlaneGeometry(size, size), addMat(color, opacity));

// Dark arcade backdrop: soft glow in two colours and a faint grid.
export function neonBackdrop(PW, PH, c1, c2, grid = 'rgba(120,200,255,0.07)', step = 46) {
  return backdrop(PW, PH, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h * .45, 20, w / 2, h / 2, w * .7);
    gr.addColorStop(0, c1); gr.addColorStop(1, c2); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = grid; g.lineWidth = 2;
    for (let x = step / 2; x < w; x += step) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let y = step / 2; y < h; y += step) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  });
}
// Flat picture lying on the wall, drawn with canvas (canvas top = up).
export function cutout(w, h, draw, px = 256) {
  const tex = canvasTex(px, Math.max(16, Math.round(px * h / w)), draw);
  return new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
}

// Picture covering the whole play area (canvas top = top of the wall).
export function backdrop(PW, PH, draw, px = 2048) {
  const tex = canvasTex(px, Math.round(px * PH / PW), draw);
  const m = new Mesh(new PlaneGeometry(PW, PH), new MeshBasicMaterial({ map: tex, toneMapped: false }));
  m.position.z = .001;
  return m;
}

// Free everything a game built, except shared textures.
export function disposeTree(obj) {
  obj.traverse(o => {
    if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
    for (const m of [].concat(o.material || [])) { if (m.map && !m.map.userData.shared) m.map.dispose(); m.dispose(); }
  });
}

// Free a whole game when it ends: disposeTree, plus every other picture its
// materials use (normal maps, shader uniforms) and instanced meshes' own
// buffers. Only for the end of a game: pieces freed during play may share
// those with pieces still in use. Pictures drawn by a render target belong to
// that target and are left to the game.
export function disposeGame(obj) {
  const free = tx => { if (tx?.isTexture && !tx.isRenderTargetTexture && !tx.userData.shared) tx.dispose(); };
  obj.traverse(o => {
    if (o.isInstancedMesh) o.dispose();
    for (const m of [].concat(o.material || [])) {
      for (const v of Object.values(m)) free(v);
      for (const u of Object.values(m.uniforms ?? {})) for (const v of [].concat(u?.value ?? [])) free(v);
    }
  });
  disposeTree(obj);
}

// ---- effects: particles and ripples living inside one game's group ----
export function createFx(parent) {
  const geo = new PlaneGeometry(1, 1);
  const parts = [], ripples = [];
  const group = new Group(); parent.add(group);
  const tmp = new Vector3();
  function spawn(o) {
    const m = new Mesh(geo, new MeshBasicMaterial({ map: textures()[o.tex || 'dot'], color: new Color(o.color ?? 0xffffff), transparent: true, depthWrite: false, toneMapped: false }));
    m.position.copy(o.pos); m.renderOrder = 5; group.add(m);
    parts.push({ m, vel: o.vel.clone(), life: o.life, t: 0, grav: o.grav ?? .6, drag: o.drag ?? 2, size: o.size, spin: o.spin ?? 0 });
  }
  const fx = {
    // One particle: {pos, vel, tex, color, life, size, grav, drag, spin}.
    spark(o) { spawn({ vel: new Vector3(), life: .5, size: .01, ...o }); },
    burst(pos, o = {}) {
      const n = o.n ?? 12, sp = o.speed ?? .35, cols = o.colors || [o.color ?? 0xffffff];
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, r = sp * (.4 + Math.random() * .6);
        tmp.set(Math.cos(a) * r, Math.sin(a) * r + (o.up ?? 0) * sp, Math.random() * r * .6);
        spawn({ pos, vel: tmp, tex: o.tex, color: cols[i % cols.length], life: (o.life ?? .7) * (.75 + Math.random() * .5), grav: o.grav, drag: o.drag, size: (o.size ?? .014) * (.7 + Math.random() * .6), spin: o.spin });
      }
    },
    confetti(pos, n = 36) {
      fx.burst(pos, { n, colors: RAINBOW, tex: 'square', speed: .9, up: .9, grav: 1.6, drag: 1.2, life: 1.8, size: .016, spin: 6 });
      fx.burst(pos, { n: Math.round(n / 2), colors: RAINBOW, tex: 'star', speed: .7, up: .8, grav: 1.4, drag: 1.2, life: 1.6, size: .015, spin: 4 });
    },
    ripple(x, y, color = 0xffffff, size = .1) {
      const m = new Mesh(geo, addMat(color, .9, textures().ring));
      m.position.set(x, y, .004); m.renderOrder = 4; group.add(m);
      ripples.push({ m, t: 0, size });
    },
    update(dt) {
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i]; p.t += dt;
        if (p.t >= p.life) { group.remove(p.m); p.m.material.dispose(); parts.splice(i, 1); continue; }
        p.vel.multiplyScalar(Math.exp(-p.drag * dt)); p.vel.y -= p.grav * dt;
        p.m.position.addScaledVector(p.vel, dt); p.m.rotation.z += p.spin * dt;
        const k = p.t / p.life; p.m.scale.setScalar(p.size * (1 - .6 * k)); p.m.material.opacity = 1 - k * k;
      }
      for (let i = ripples.length - 1; i >= 0; i--) {
        const r = ripples[i]; r.t += dt / .5;
        if (r.t >= 1) { group.remove(r.m); r.m.material.dispose(); ripples.splice(i, 1); continue; }
        r.m.scale.setScalar(r.size * (.3 + r.t * 1.2)); r.m.material.opacity = .9 * (1 - r.t);
      }
    },
  };
  return fx;
}

// Fires once when a fingertip arrives on something (key), not every frame it stays.
export function tracker() {
  const seen = new Map(); let frame = 0;
  const fn = (touch, key) => {
    const e = seen.get(touch.id), fresh = !e || e.f < frame - 1 || e.k !== key;
    seen.set(touch.id, { k: key, f: frame }); return key != null && fresh;
  };
  fn.tick = () => { frame++; };
  return fn;
}
export const nearWall = (t, reach = .06) => t.inArea && t.d < reach;

// ---------- Spill-Out and Vacuum Collapse (0.19, Kas's hub redesign) ----------
// A game opens out of the portal it was started from: its pieces arc out of
// that hex (origin, the game group's coordinates; create() gets it as
// `origin`) to where they belong, one after another. Going home the play
// system sucks every piece back into it (animateVacuumOut).
// Both set obj.userData.spilling while they move an object: a game that
// poses the object itself each frame should leave it alone until it is
// false. The play system runs every job (tickSpills) each frame.
const spills = new Set();
const backOut = x => { x = clamp01(x); const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
function job(objects, origin, { dur, stagger, onLand, onDone }, out) {
  const o = new Vector3(origin.x, origin.y, origin.z ?? 0);
  const items = objects.filter(Boolean).map(obj => ({ obj, to: obj.position.clone(), s: obj.scale.clone(), d: obj.position.distanceTo(o), done: false }));
  items.sort((a, b) => a.d - b.d);  // the nearest go first, both ways
  // a big game (many pieces) still takes no longer than about maxSpan
  const step = Math.min(stagger, (out ? .18 : .4) / Math.max(1, items.length - 1));
  items.forEach((it, i) => { it.at = i * step; it.i = objects.indexOf(it.obj); it.obj.userData.spilling = true; });
  return { o, items, t: 0, dur, onLand, onDone };
}
// objects: Object3Ds already at their final place and scale. opts: dur
// (each piece's flight, s), stagger (s between pieces), arc (m out of the
// wall at the top of the flight), onLand(obj, i).
export function animateSpillIn(objects, origin, { dur = .5, stagger = .022, arc = .12, onLand = null, onDone = null } = {}) {
  const J = job(objects, origin, { dur, stagger, onLand, onDone }, false);
  J.arc = arc;
  J.pose = (it, u) => {
    const e = 1 - Math.pow(1 - u, 3), sc = Math.max(.001, .1 + .9 * backOut(u));
    it.obj.position.lerpVectors(J.o, it.to, e); it.obj.position.z += 4 * J.arc * u * (1 - u);
    it.obj.scale.set(it.s.x * sc, it.s.y * sc, it.s.z * sc);
  };
  for (const it of J.items) J.pose(it, 0);
  spills.add(J);
  return J;
}
// Every piece is pulled into origin, the furthest last, accelerating and
// shrinking to nothing (they stay hidden; the game is about to end).
export function animateVacuumOut(objects, origin, { dur = .32, stagger = .012, onDone = null } = {}) {
  const J = job(objects, origin, { dur, stagger, onLand: null, onDone }, true);
  J.pose = (it, u) => {
    const e = u * u * u, sc = Math.max(.001, 1 - e);
    it.obj.position.lerpVectors(it.to, J.o, e); it.obj.position.z += .05 * Math.sin(Math.PI * u);
    it.obj.scale.set(it.s.x * sc, it.s.y * sc, it.s.z * sc);
    if (u >= 1) it.obj.visible = false;
  };
  spills.add(J);
  return J;
}
// Run every job by dt; the play system calls this each frame.
export function tickSpills(dt) {
  for (const J of spills) {
    J.t += dt; let left = 0;
    for (const it of J.items) {
      if (it.done) continue;
      const u = clamp01((J.t - it.at) / J.dur);
      if (!it.obj.parent) { it.done = true; continue; }    // the game threw it away
      J.pose(it, u);
      if (u >= 1) { it.done = true; it.obj.userData.spilling = false; J.onLand?.(it.obj, it.i); } else left++;
    }
    if (!left) { spills.delete(J); J.onDone?.(); }
  }
}
// Drop every job (pieces stay where they are).
export function clearSpills() { for (const J of spills) for (const it of J.items) it.obj.userData.spilling = false; spills.clear(); }
