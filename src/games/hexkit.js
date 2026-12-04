// Compatibility layer for the hexagon games ported from vrtest hex-wall.html
// (Hex Power, Hex Crush, Hex Match), so their game code can stay close to the
// original. vrtest built wall games lying flat in "wall units" (the play area
// was always 0.66 tall): x right, y out of the wall, z down the wall.
// legacyStage() makes a group in that frame inside a PlayWall game group:
// turned so old y points out of the wall and old z points down, and scaled so
// 0.66 units fill the wall's height. Everything else here (shapes, sounds,
// effects, fingertips) converts between the two frames.
import * as THREE from '@iwsdk/core';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTex, sfx } from './kit.js';

export { mergeGeometries };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const P = (u, v, h = 0) => new THREE.Vector3(u, h, -v);
export const clamp01 = x => Math.max(0, Math.min(1, x));
export const ease = x => { x = clamp01(x); return x * x * (3 - 2 * x); };
export const easeOutBack = x => { x = clamp01(x); const c = 1.7; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const PENTA = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98, 1760.0];
export const LEGACY_PH = .66;

// ---- shapes (the vrtest kit's) ----
function roundedRect(w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
function star(R, r, n = 5) {
  const s = new THREE.Shape();
  for (let i = 0; i < n * 2; i++) { const a = Math.PI / 2 + (i * Math.PI) / n, rad = i % 2 === 0 ? R : r; i === 0 ? s.moveTo(Math.cos(a) * rad, Math.sin(a) * rad) : s.lineTo(Math.cos(a) * rad, Math.sin(a) * rad); }
  s.closePath(); return s;
}
function extrudeUp(shape, h, bevel = .003, curveSegments = 16) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(.001, h - bevel * 2), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments });
  g.rotateX(-Math.PI / 2); g.translate(0, bevel, 0); g.computeVertexNormals();
  return g;
}
export const shapes = { roundedRect, star, extrudeUp };
export const hexShape = r => { const s = new THREE.Shape(); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); } s.closePath(); return s; };
export const flat = shape => { const g = new THREE.ShapeGeometry(shape); g.rotateX(-Math.PI / 2); return g; };

// vrtest sfx.custom(pos, dur, vol, (v, tone, noise) => ...) on the shared synth.
export function custom(pos, dur, vol, build) { build(null, (v, o) => sfx.tone(o), (v, o) => sfx.noise(o)); }

// The game's stage in the old frame. Returns helpers that need the scale.
export function legacyStage(group, fx, PW, PH) {
  const s = PH / LEGACY_PH;
  const stage = new THREE.Group();
  stage.rotation.x = Math.PI / 2;
  stage.scale.setScalar(s);
  group.add(stage);
  const PWu = PW / s;
  // old stage point -> PlayWall game-group point (metres)
  const out = (p, o = V()) => o.set(p.x * s, -p.z * s, p.y * s);
  // A rounded rectangle lying on the wall with UVs 0..1 (canvas top = top of the wall).
  function wallPlaneGeo(w, h, r = .03) {
    const g = new THREE.ShapeGeometry(roundedRect(w, h, r), 10);
    const uv = g.attributes.uv, pos = g.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / w + .5, pos.getY(i) / h + .5);
    g.rotateX(-Math.PI / 2);
    return g;
  }
  function makeBackdrop(draw, px = 1024) {
    const tex = canvasTex(px, Math.round((px * LEGACY_PH) / PWu), draw);
    const m = new THREE.Mesh(wallPlaneGeo(PWu, LEGACY_PH, .028), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    m.position.y = .0008;
    return m;
  }
  // vrtest kit.fx calls take positions in the old frame (from toWorld below).
  const lfx = {
    burst(p, o = {}) { fx.burst(out(p), { ...o, size: (o.size ?? .014) * s, speed: (o.speed ?? .35) * s }); },
    confetti(p, n) { fx.confetti(out(p), n); },
    ring(p, color, size = .1) { const q = out(p); fx.ripple(q.x, q.y, color, size * s); },
    spawn(o) { fx.spark({ ...o, pos: out(o.pos), vel: o.vel ? out(o.vel) : V(), size: (o.size ?? .01) * s }); },
  };
  // fingertips in the old frame: u, v on the wall, y = distance out (old units)
  const tips = touches => touches.map(t => ({ id: t.id, x: t.x / s, y: t.d / s, z: -t.y / s, u: t.x / s, v: t.y / s, speed: t.speed / s,
    inArea: Math.abs(t.x) < PW / 2 + .02 && Math.abs(t.y) < PH / 2 + .02 && t.d > -.08 && t.d < .25 }));
  return { stage, s, PWu, PHu: LEGACY_PH, toWorld: (p, o = V()) => o.copy(p), makeBackdrop, wallPlaneGeo, fx: lfx, tips };
}

// The shared vrtest "Hex Beats" colours and music used by Hex Crush and Hex Match.
export const VIBE = [
  { name: 'Red', hex: 0xff1744, emissive: 0xd50000, rim: 0xffcdd2, halo: 0xff5252, css: '#ff1744', cssLight: '#ff8a80', cssDark: '#7f0000' },
  { name: 'Orange', hex: 0xff9100, emissive: 0xff6d00, rim: 0xffe0b2, halo: 0xffab40, css: '#ff9100', cssLight: '#ffd180', cssDark: '#7a3d00' },
  { name: 'Yellow', hex: 0xffea00, emissive: 0xffd600, rim: 0xfffde7, halo: 0xffff00, css: '#ffea00', cssLight: '#ffff8d', cssDark: '#7a6f00' },
  { name: 'Green', hex: 0x00e676, emissive: 0x00c853, rim: 0xd0f8ce, halo: 0x69f0ae, css: '#00e676', cssLight: '#b9f6ca', cssDark: '#005005' },
  { name: 'Cyan', hex: 0x00e5ff, emissive: 0x00b8d4, rim: 0xe0f7fa, halo: 0x18ffff, css: '#00e5ff', cssLight: '#84ffff', cssDark: '#005662' },
  { name: 'Blue', hex: 0x2979ff, emissive: 0x2962ff, rim: 0xbbdefb, halo: 0x448aff, css: '#2979ff', cssLight: '#82b1ff', cssDark: '#0d2a7a' },
  { name: 'Purple', hex: 0xd500f9, emissive: 0xaa00ff, rim: 0xf3e5f5, halo: 0xea80fc, css: '#d500f9', cssLight: '#ea80fc', cssDark: '#4a0072' },
  { name: 'Pink', hex: 0xff4081, emissive: 0xf50057, rim: 0xffcce0, halo: 0xff80ab, css: '#ff4081', cssLight: '#ff80ab', cssDark: '#880e4f' },
];

// ---------------- the honeycomb pieces shared by the hex games ----------------
// (vrtest hex-wall.html "HEX WALL: shared pieces", bound to one game's stage.)
export const HEX_R = .05, HEX_HIT = HEX_R * 1.18, CORE_R = .13;
export const HEX_SCALE = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
const NOTES = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98, 1760.0, 2093.0];
export const noteAt = i => NOTES[Math.max(0, Math.min(NOTES.length - 1, i))];
const UPV = new THREE.Vector3(0, 1, 0);
const glowMat = (color, opacity = 1) => new THREE.MeshBasicMaterial({ map: glowTexture(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
let glowT = null;
function glowTexture() {
  if (glowT) return glowT;
  glowT = canvasTex(128, 128, g => { const gr = g.createRadialGradient(64, 64, 6, 64, 64, 63); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.35, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
  glowT.userData.shared = true; return glowT;
}
export { glowMat };

// sounds (unchanged recipes)
export function sndTile(step, sup) {
  const f = HEX_SCALE[((step % HEX_SCALE.length) + HEX_SCALE.length) % HEX_SCALE.length] * (step >= HEX_SCALE.length ? 2 : 1);
  sfx.tone({ type: 'triangle', f: f * 2.1, f2: f * .5, a: .007, d: .07, peak: .22 });
  (sup ? [1, 1.5, 2] : [1, 2]).forEach((m, i) => sfx.tone({ f: f * m, a: .015, d: .42, peak: i === 0 ? .17 : .065 }));
  sfx.noise({ type: 'bandpass', f: 480, f2: 1750, q: 3.8, a: .05, d: .25, peak: .085 });
}
export const sndDock = fill => { sfx.tone({ f: 130 + fill * 55, f2: 58, a: .012, d: .19, peak: .22 }); sfx.tone({ type: 'triangle', f: 280 + fill * 400, f2: (280 + fill * 400) * 1.38, a: .015, d: .22, peak: .15 }); };
export const sndFanfare = () => [261.63, 329.63, 392.0, 493.88, 587.33, 783.99, 1046.5].forEach((f, i) => sfx.tone({ type: i % 2 ? 'triangle' : 'sine', f, at: i * .05, a: .02, d: .88, peak: .125 }));
export const sndWrong = () => sfx.tone({ f: 155, f2: 115, a: .015, d: .14, peak: .07 });
export const sndFlip = (up = true) => { sfx.noise({ type: 'bandpass', f: up ? 1400 : 900, f2: up ? 2600 : 600, q: 1.5, a: .002, d: .08, peak: .12 }); sfx.tone({ type: 'sine', f: up ? 620 : 480, f2: up ? 880 : 360, a: .004, d: .1, peak: .07 }); };
export const sndBoom = () => { sfx.noise({ type: 'lowpass', f: 2200, f2: 140, q: .7, a: .002, d: .45, peak: .4 }); sfx.tone({ type: 'sine', f: 160, f2: 45, a: .003, d: .4, peak: .3 }); [1, 1.25, 1.5, 2].forEach((k, i) => sfx.tone({ f: 784 * k, at: .06 + i * .05, a: .005, d: .35, peak: .07 })); };
export const sndChord = (base = 523.25) => [0, 4, 7, 12].forEach((s, i) => sfx.tone({ type: 'triangle', f: base * Math.pow(2, s / 12), at: i * .07, a: .01, d: .45, peak: .11 }));
export const sndNote = (f, vol = 1) => { sfx.tone({ type: 'triangle', f, a: .006, d: .4, peak: .12 * vol }); sfx.tone({ type: 'sine', f: f * 2, a: .006, d: .22, peak: .04 * vol }); };

export function hexPieces(L) {
  const { makeBackdrop, fx, toWorld } = L;
  // The honeycomb: columns of flat-topped hexes, every other column half a step lower.
  function hexBoard(PW, PH, o = {}) {
    const r = o.r || HEX_R, hole = o.hole || 0, holeZ = o.holeZ || 0, top = o.top || 0;
    const dx = r * 1.56, dz = r * Math.sqrt(3) * .93;
    const halfW = PW / 2 - r * .95, zMin = -PH / 2 + r * .95 + top, zMax = PH / 2 - r * .95;
    const cols = Math.floor((halfW * 2) / dx) + 1, x0 = -((cols - 1) * dx) / 2;
    const tiles = [];
    for (let c = 0; c < cols; c++) {
      const x = x0 + c * dx, zOff = c % 2 ? dz / 2 : 0;
      for (let z = zMin + zOff; z <= zMax + 1e-6; z += dz) {
        if (hole && Math.hypot(x, z - holeZ) < hole) continue;
        tiles.push({ x, z, col: c, i: tiles.length, nb: [] });
      }
    }
    const lim = r * 1.9;
    for (const a of tiles) for (const b of tiles) if (a !== b && Math.abs(a.x - b.x) < lim && Math.hypot(a.x - b.x, a.z - b.z) < lim) a.nb.push(b);
    const byCol = [];
    for (const t of tiles) (byCol[t.col] ||= []).push(t);
    for (const list of byCol) if (list) { list.sort((a, b) => b.z - a.z); list.forEach((t, j) => (t.row = j)); }
    return { tiles, cols, byCol, dx, dz, r, zMin, zMax, x0 };
  }
  function tileUnder(tiles, w, reach = HEX_HIT) {
    if (w.y < -.02 || w.y > .075) return null;
    let best = null, bd = reach;
    for (const t of tiles) { const d = Math.hypot(w.x - t.x, w.z - t.z); if (d < bd) { bd = d; best = t; } }
    return best;
  }
  // onEnter(tile, w, fresh) once each time a fingertip arrives on a tile; fresh = start of a stroke.
  // Fingers already on the wall when the game starts are ignored until they lift.
  const touchingWall = w => w.inArea && w.y < .075;
  function hexTouch(onEnter) {
    const prev = new Map(), blocked = new Set();
    let first = true;
    return (tiles, active, list) => {
      const seen = new Set();
      for (const w of list) {
        seen.add(w.id);
        if (first && touchingWall(w)) blocked.add(w.id);
        if (blocked.has(w.id)) { if (touchingWall(w)) { prev.set(w.id, null); continue; } blocked.delete(w.id); }
        const cur = active && w.inArea ? tileUnder(tiles, w) : null;
        const p = prev.get(w.id) || null;
        if (cur && cur !== p) onEnter(cur, w, !p);
        prev.set(w.id, cur);
      }
      first = false;
      for (const id of [...prev.keys()]) if (!seen.has(id)) prev.delete(id);
      for (const id of [...blocked]) if (!seen.has(id)) blocked.delete(id);
    };
  }
  function mergeTinted(list, colors) {
    const out = mergeGeometries(list.map(g => g.index ? g.toNonIndexed() : g));
    const n = out.attributes.position.count, col = new Float32Array(n * 3), c = new THREE.Color();
    let o = 0;
    list.forEach((g, i) => { const cnt = g.index ? g.index.count : g.attributes.position.count; c.set(colors[i]); for (let k = 0; k < cnt; k++, o++) { col[o * 3] = c.r; col[o * 3 + 1] = c.g; col[o * 3 + 2] = c.b; } });
    out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return out;
  }
  function addSockets(group, tiles, tint = null, r = HEX_R) {
    const ringParts = [], innerParts = [], ringCols = [], innerCols = [];
    for (const t of tiles) {
      const ring = hexShape(r * .94); ring.holes.push(hexShape(r * .8));
      const rg = flat(ring); rg.translate(t.x, .0015, t.z); ringParts.push(rg);
      const ig = flat(hexShape(r * .8)); ig.translate(t.x, .001, t.z); innerParts.push(ig);
      const [rc, ic] = tint ? tint(t) : [0x2b5766, 0x10222a];
      ringCols.push(rc); innerCols.push(ic);
    }
    const po = { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 };
    const ring = new THREE.Mesh(mergeTinted(ringParts, ringCols), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, ...po }));
    const inner = new THREE.Mesh(mergeTinted(innerParts, innerCols), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .35, metalness: .2, ...po }));
    for (const g of ringParts.concat(innerParts)) g.dispose();
    group.add(inner, ring);
    return { ring, inner };
  }
  function circuitBackdrop(c1 = '#0f2530', c2 = '#060d12', line = 'rgba(64,196,255,0.12)', dot = 'rgba(64,196,255,0.22)') {
    return makeBackdrop((g, w, h) => {
      const gr = g.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, w * .62);
      gr.addColorStop(0, c1); gr.addColorStop(1, c2); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.strokeStyle = line; g.lineWidth = 3; g.lineCap = 'round';
      for (let i = 0; i < 60; i++) {
        let x = Math.random() * w, y = Math.random() * h;
        g.beginPath(); g.moveTo(x, y);
        for (let k = 0; k < 4; k++) { if (Math.random() < .5) x += (Math.random() < .5 ? -1 : 1) * (30 + Math.random() * 90); else y += (Math.random() < .5 ? -1 : 1) * (30 + Math.random() * 90); g.lineTo(x, y); }
        g.stroke(); g.fillStyle = dot; g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fill();
      }
    });
  }
  function neonBackdrop(c1, c2, grid = 'rgba(120,200,255,0.07)', step = 46) {
    return makeBackdrop((g, w, h) => {
      const gr = g.createRadialGradient(w / 2, h * .45, 20, w / 2, h / 2, w * .7);
      gr.addColorStop(0, c1); gr.addColorStop(1, c2); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.strokeStyle = grid; g.lineWidth = 2;
      for (let x = step / 2; x < w; x += step) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
      for (let y = step / 2; y < h; y += step) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    });
  }
  function neonFrame(group, PW, PH, color = 0x00e5ff) {
    const s = roundedRect(PW + .016, PH + .016, .04);
    s.holes.push(roundedRect(PW + .002, PH + .002, .032));
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .85, toneMapped: false });
    const m = new THREE.Mesh(flat(s), mat); m.position.y = .0025; group.add(m);
    return mat;
  }
  const hexRingGeo = new THREE.RingGeometry(.85, 1, 6).rotateX(-Math.PI / 2);
  function makeHexRipples(group) {
    const list = [];
    return {
      geo: hexRingGeo,
      add(x, z, color, scale = 1, y = .02, life = .44) {
        const m = new THREE.Mesh(hexRingGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
        m.position.set(x, y, z); m.renderOrder = 2; group.add(m);
        list.push({ m, t: 0, s: scale * HEX_R, life });
      },
      update(dt) {
        for (let i = list.length - 1; i >= 0; i--) {
          const r = list[i]; r.t += dt / r.life;
          if (r.t >= 1) { group.remove(r.m); r.m.material.dispose(); list.splice(i, 1); continue; }
          r.m.scale.setScalar(r.s * (1 + r.t * 1.3)); r.m.material.opacity = .9 * (1 - r.t);
        }
      },
    };
  }
  const geoCache = new Map();
  function hexTileGeos(r = HEX_R) {
    if (geoCache.has(r)) return geoCache.get(r);
    const body = extrudeUp(hexShape(r * .86), .016, .003);
    const rim = (() => { const s = hexShape(r * .86); s.holes.push(hexShape(r * .74)); const g = flat(s); g.translate(0, .0165, 0); return g; })();
    const sigil = (() => { const g = flat(star(r * .42, r * .18)); g.translate(0, .0168, 0); return g; })();
    const halo = new THREE.PlaneGeometry(r * 3.4, r * 3.4).rotateX(-Math.PI / 2);
    const G = { body, rim, sigil, halo };
    geoCache.set(r, G);
    return G;
  }
  function makeHexPiece(parent, r = HEX_R) {
    const G = hexTileGeos(r);
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 1.2, roughness: .15, metalness: .05 });
    const rimMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    const sigilMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    const haloMat = glowMat(0xffffff, .7);
    const halo = new THREE.Mesh(G.halo, haloMat); halo.position.y = .002;
    const body = new THREE.Mesh(G.body, mat), rim = new THREE.Mesh(G.rim, rimMat), sigil = new THREE.Mesh(G.sigil, sigilMat);
    sigil.visible = false;
    g.add(halo, body, rim, sigil); parent.add(g);
    const p = { g, mat, rimMat, sigil, sigilMat, haloMat, halo, body,
      paint(pal, o = {}) { mat.color.setHex(pal.hex); mat.emissive.setHex(pal.emissive); rimMat.color.setHex(o.rim ?? pal.rim); haloMat.color.setHex(pal.halo); sigil.visible = !!o.sigil; return p; } };
    return p;
  }
  function hexInstances(parent, n, r = HEX_R) {
    const G = hexTileGeos(r);
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: .95, roughness: .18, metalness: .05 });
    bodyMat.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance *= vColor.rgb;'); };
    const body = new THREE.InstancedMesh(G.body, bodyMat, n);
    const rim = new THREE.InstancedMesh(G.rim, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), n);
    const sigil = new THREE.InstancedMesh(G.sigil, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), n);
    const halo = new THREE.InstancedMesh(G.halo, glowMat(0xffffff, 1), n);
    const meshes = [halo, body, rim, sigil];
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), Pt = new THREE.Vector3(), C = new THREE.Color(), Z = new THREE.Matrix4().makeScale(0, 0, 0);
    for (const m of meshes) { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; for (let i = 0; i < n; i++) { m.setMatrixAt(i, Z); m.setColorAt(i, C.set(0xffffff)); } parent.add(m); }
    halo.renderOrder = 1;
    return {
      meshes,
      set(i, o) {
        Q.identity(); S.setScalar(o.s);
        M.compose(Pt.set(o.x, o.y, o.z), Q, S);
        body.setMatrixAt(i, M); rim.setMatrixAt(i, M);
        body.setColorAt(i, C.set(o.body)); rim.setColorAt(i, C.set(o.rim));
        M.compose(Pt.set(o.x, o.y * .25 + .002, o.z), Q, S); halo.setMatrixAt(i, M);
        halo.setColorAt(i, C.set(o.halo).multiplyScalar(o.glow));
        if (o.sigil) { Q.setFromAxisAngle(UPV, o.spin || 0); M.compose(Pt.set(o.x, o.y, o.z), Q, S); sigil.setMatrixAt(i, M); } else sigil.setMatrixAt(i, Z);
      },
      hide(i) { for (const m of meshes) m.setMatrixAt(i, Z); },
      commit() { for (const m of meshes) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } },
    };
  }
  const packetOrbGeo = new THREE.SphereGeometry(.011, 12, 8);
  function makePackets(group, onDock) {
    const list = [];
    function dispose(p) { group.remove(p.conduit, p.orb); p.conduit.geometry.dispose(); p.conduitMat.dispose(); p.orb.material.dispose(); }
    return {
      get count() { return list.length; },
      send(sx, sz, pal, units = 1, tx = 0, tz = 0, dur = .3, data = null) {
        const dx = sx - tx, dz = sz - tz, px = -dz * .18, pz = dx * .18;
        const at = (k, s) => V(tx + dx * k + px * s, .006, tz + dz * k + pz * s);
        const curve = new THREE.CatmullRomCurve3([V(sx, .006, sz), at(.72, .6), at(.55, 1), at(.25, .4), V(tx, .012, tz)]);
        const conduitMat = new THREE.MeshBasicMaterial({ color: pal.halo, transparent: true, opacity: .92, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
        const conduit = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, units > 1 ? .0045 : .003, 6, false), conduitMat);
        const orb = new THREE.Mesh(packetOrbGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
        orb.scale.setScalar(units > 1 ? 1.4 : 1);
        group.add(conduit, orb);
        list.push({ curve, conduit, conduitMat, orb, age: 0, dur, pal, units, data });
      },
      update(dt) {
        for (let i = list.length - 1; i >= 0; i--) {
          const p = list[i]; p.age += dt;
          const raw = Math.min(1, p.age / p.dur), k = raw < .5 ? 2 * raw * raw : 1 - Math.pow(-2 * raw + 2, 2) / 2;
          p.curve.getPoint(k, p.orb.position);
          p.conduitMat.opacity = (1 - raw) * .95;
          if (Math.random() < .5) fx.spawn({ pos: toWorld(p.orb.position, V()), tex: 'dot', color: p.pal.halo, life: .25, size: .012, grav: 0 });
          if (raw >= 1) { list.splice(i, 1); dispose(p); onDock(p); }
        }
      },
      clear() { for (const p of list.splice(0)) dispose(p); },
    };
  }
  // The reactor: hex core, liquid gauge, orbit rings and a halo. No numbers or text:
  // info() -> { fill 0..1, segs, done, pal }.
  function makeReactor(group, info, x = 0, z = 0, CR = CORE_R) {
    const reactor = new THREE.Group(); reactor.position.set(x, 0, z); group.add(reactor);
    const base = new THREE.Mesh(extrudeUp(hexShape(CR), .03, .005), new THREE.MeshStandardMaterial({ color: 0x0a161c, roughness: .2, metalness: .4 }));
    base.rotation.y = Math.PI / 6;
    const bandMat = new THREE.MeshBasicMaterial({ color: 0xd500f9, toneMapped: false });
    const band = new THREE.Mesh((() => { const s = hexShape(CR + .004); s.holes.push(hexShape(CR - .008)); const g = flat(s); g.rotateY(Math.PI / 6); return g; })(), bandMat);
    band.position.y = .0305;
    const cv = document.createElement('canvas'); cv.width = cv.height = 384;
    const gx = cv.getContext('2d');
    const gaugeTex = new THREE.CanvasTexture(cv); gaugeTex.colorSpace = THREE.SRGBColorSpace;
    const gauge = new THREE.Mesh(new THREE.CircleGeometry(CR * .84, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: gaugeTex, toneMapped: false }));
    gauge.position.y = .0312;
    const haloMat = glowMat(0xea80fc, .5);
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(CR * 4, CR * 4).rotateX(-Math.PI / 2), haloMat); halo.position.y = .003;
    const orbitMatA = new THREE.MeshBasicMaterial({ color: 0xea80fc, transparent: true, opacity: .85, toneMapped: false });
    const orbitMatB = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .6, toneMapped: false });
    const orbitA = new THREE.Mesh(new THREE.TorusGeometry(CR * .985, .0026, 8, 72), orbitMatA);
    const orbitB = new THREE.Mesh(new THREE.TorusGeometry(CR * .92, .002, 8, 72), orbitMatB);
    orbitA.position.y = orbitB.position.y = .04;
    reactor.add(halo, base, band, gauge, orbitA, orbitB);
    const bubbles = [...Array(14)].map(() => ({ x: 60 + Math.random() * 264, y: 384 * Math.random(), r: 3 + Math.random() * 6, s: 30 + Math.random() * 60 }));
    let shown = 0, flash = 0, gaugeT = 0, lastPal = null;
    function draw(t, dt, I) {
      const pal = I.pal, w = 384, h = 384, g = gx;
      g.fillStyle = '#060f14'; g.fillRect(0, 0, w, h);
      if (shown > .002) {
        const top = h - h * shown;
        const grad = g.createLinearGradient(0, top, 0, h);
        grad.addColorStop(0, pal.cssLight); grad.addColorStop(.25, pal.css); grad.addColorStop(1, pal.cssDark);
        g.fillStyle = grad; g.beginPath(); g.moveTo(0, h);
        for (let xx = 0; xx <= w; xx += 12) g.lineTo(xx, shown < .99 ? top + Math.sin(xx * .036 + t * 6.5) * 5 : top);
        g.lineTo(w, h); g.closePath(); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.38)';
        for (const b of bubbles) { b.y -= b.s * dt; if (b.y < top + 6) { b.y = h - 8; b.x = 60 + Math.random() * 264; } if (b.y > top + 6) { g.beginPath(); g.arc(b.x, b.y, b.r, 0, Math.PI * 2); g.fill(); } }
      }
      g.lineWidth = 14; g.lineCap = 'round';
      if (I.segs > 0 && I.segs <= 24) {
        const slice = (Math.PI * 2) / I.segs, gap = Math.min(.08, slice * .24);
        for (let s = 0; s < I.segs; s++) { g.strokeStyle = s < I.done ? '#ffffff' : 'rgba(255,255,255,0.2)'; g.beginPath(); g.arc(192, 192, 150, -Math.PI / 2 + s * slice + gap / 2, -Math.PI / 2 + (s + 1) * slice - gap / 2); g.stroke(); }
      }
      gaugeTex.needsUpdate = true;
    }
    return {
      group: reactor,
      pulse(k = 1.15) { flash = Math.max(flash, k); },
      reset() { shown = 0; },
      update(dt, t, boost = 0) {
        const I = info();
        if (I.pal !== lastPal) { lastPal = I.pal; bandMat.color.setHex(I.pal.hex); orbitMatA.color.setHex(I.pal.halo); haloMat.color.setHex(I.pal.halo); }
        shown += (I.fill - shown) * Math.min(1, dt * 10);
        flash = Math.max(0, flash - dt * 3.8);
        const spin = .8 + shown * 3.6 + boost;
        orbitA.rotation.x = Math.PI / 2 + Math.sin(t * 1.4) * .12; orbitA.rotation.z += dt * spin;
        orbitB.rotation.x = Math.PI / 2 + Math.cos(t * 1.7) * .14; orbitB.rotation.y += dt * spin * .75;
        haloMat.opacity = .35 + shown * .4 + flash * .3;
        gaugeT -= dt;
        if (gaugeT <= 0) { gaugeT = 1 / 20; draw(t, 1 / 20, I); }
      },
    };
  }
  // rainbow frame that pulses
  const rainbowFrame = (frameMat, t, beat = 0) => { frameMat.color.setHSL((t * .06) % 1, 1, .55); frameMat.opacity = .6 + beat * .35; };
  return { hexBoard, tileUnder, hexTouch, addSockets, circuitBackdrop, neonBackdrop, neonFrame, makeHexRipples, hexTileGeos, makeHexPiece, hexInstances, makePackets, makeReactor, rainbowFrame };
}
