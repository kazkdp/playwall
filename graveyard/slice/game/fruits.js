// Fruit Slice: the fruits. Every fruit is two pre-cut halves (a dome of rind
// with a flat cap of flesh), held together while it flies; slicing turns the
// seam to the swipe and lets the halves fly apart. No mesh cutting.
// All halves of every fruit are drawn by two InstancedMeshes (round fruits and
// the tapered strawberry) from one 2048x1024 canvas atlas: each 512x256 tile
// holds a fruit's rind (left square, longitude across, seam at the bottom,
// pole at the top) and its cut face (right square, a disc). A per-instance
// tile offset is added to the map UVs in the shader. A third InstancedMesh
// draws leaf crowns and stems. So the whole fruit bowl is 3 draw calls.
// Half-local frame: the cut is the plane y = 0, the dome bulges to +y, the cap
// faces -y. The second half of a fruit is the same mesh turned over (x by pi).
import {
  BufferGeometry, Float32BufferAttribute, InstancedMesh, InstancedBufferAttribute,
  MeshStandardMaterial, Matrix4, Quaternion, Vector3, Color, DynamicDrawUsage,
  ConeGeometry, CylinderGeometry, DoubleSide, NoColorSpace,
} from '@iwsdk/core';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTex } from '../kit.js';

// r: radius (m); s: shape scale [x, y, z] in half space (x and z lie in the
// cut, y is across it); pulp: juice colour; leaf: crown/stem (null = none).
export const FRUITS = [
  { id: 'watermelon', mass: 2.2, seed: 0x1a0d10, seeds: 10, crunch: 'thunk', r: 0.125, s: [1.12, 1, 1], pulp: 0xff2448, rind: 0x2f8a32, leaf: null },
  { id: 'orange', mass: 1, seed: 0xfff1c0, seeds: 4, crunch: 'spray', r: 0.1, s: [1, 1, 1], pulp: 0xffa21a, rind: 0xff8a00, leaf: { color: 0x3fae3a, size: 0.45 } },
  { id: 'kiwi', mass: 0.7, seed: 0x140c06, seeds: 8, crunch: 'squish', r: 0.092, s: [1.2, 0.95, 0.95], pulp: 0x8cff3a, rind: 0x8a5a2b, leaf: null },
  { id: 'dragonfruit', mass: 1.2, seed: 0x111111, seeds: 10, crunch: 'squish', r: 0.108, s: [1.22, 0.96, 0.96], pulp: 0xfff4f4, rind: 0xff2d8f, leaf: null },
  { id: 'lemon', mass: 0.8, seed: 0xfff7c8, seeds: 4, crunch: 'spray', r: 0.095, s: [1.28, 0.92, 0.92], pulp: 0xfff04a, rind: 0xffe21a, leaf: { color: 0x58b83a, size: 0.35 } },
  { id: 'strawberry', mass: 0.5, seed: 0xffe14a, seeds: 6, crunch: 'squish', r: 0.1, s: [1, 1, 1.12], pulp: 0xff2a4a, rind: 0xff1e3c, leaf: { color: 0x2fbf3a, size: 1 }, berry: true },
  { id: 'coconut', mass: 1.8, seed: 0xffffff, seeds: 6, crunch: 'crack', r: 0.11, s: [1, 1, 1], pulp: 0xf4fbff, rind: 0x5a3a1e, leaf: null },
  { id: 'plum', mass: 0.7, seed: 0x8a2a5a, seeds: 1, crunch: 'squish', r: 0.095, s: [1, 1, 1], pulp: 0xff2fb0, rind: 0x3b1f7a, leaf: { color: 0x4aa83a, size: 0.4 } },
  { id: 'peach', mass: 1, seed: 0x7a3a1a, seeds: 1, crunch: 'squish', r: 0.105, s: [1, 0.98, 1], pulp: 0xffae2e, rind: 0xff6a3a, leaf: { color: 0x4cbf44, size: 0.5 } },
  { id: 'frost', mass: 0.6, seed: 0xe8fbff, seeds: 6, crunch: 'ice', r: 0.092, s: [1, 1, 1], pulp: 0xbff4ff, rind: 0x8fe8ff, leaf: { color: 0xc8f8ff, size: 0.55 }, special: 'frost' },
];
export const FRUIT_INDEX = Object.fromEntries(FRUITS.map((f, i) => [f.id, i]));
export const NORMAL_FRUITS = FRUITS.filter(f => !f.special).map(f => FRUIT_INDEX[f.id]);

const COLS = 4, ROWS = 4, TILE_W = 512, TILE_H = 256;

// ---------- the atlas ----------
function dots(g, n, x0, y0, w, h, r0, r1, color, seed = 1) {
  g.fillStyle = color;
  let s = seed * 9301;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n; i++) { g.beginPath(); g.arc(x0 + rnd() * w, y0 + rnd() * h, r0 + rnd() * (r1 - r0), 0, 7); g.fill(); }
}
function disc(g, cx, cy, r, fill) { g.fillStyle = fill; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); }
function radial(g, cx, cy, r, stops) {
  const gr = g.createRadialGradient(cx, cy, 0, cx, cy, r);
  for (const [k, c] of stops) gr.addColorStop(k, c);
  return gr;
}

// rind(g, x, y, s): a square of side s, top = pole, bottom = the cut's edge.
// flesh(g, cx, cy, R): the cut face, a disc of radius R (R includes the rind ring).
const ART = {
  watermelon: {
    rind(g, x, y, s) {
      g.fillStyle = '#1f6b2a'; g.fillRect(x, y, s, s);
      g.fillStyle = '#6cc24a';
      for (let i = 0; i < 9; i++) {
        const cx = x + (i + 0.5) * s / 9;
        g.beginPath(); g.moveTo(cx - 6, y + s);
        for (let k = 0; k <= 12; k++) g.lineTo(cx + Math.sin(k * 1.7 + i) * 5 - 6 + (k % 2) * 3, y + s - k * s / 12);
        for (let k = 12; k >= 0; k--) g.lineTo(cx + Math.sin(k * 1.7 + i) * 5 + 6 - (k % 2) * 3, y + s - k * s / 12);
        g.fill();
      }
    },
    flesh(g, cx, cy, R) {
      disc(g, cx, cy, R, '#1f6b2a'); disc(g, cx, cy, R * 0.92, '#c9f2a4'); disc(g, cx, cy, R * 0.86, radial(g, cx, cy, R * 0.86, [[0, '#ff6a7d'], [0.6, '#ff2448'], [1, '#e8173c']]));
      g.fillStyle = '#1a0d10';
      for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 9 + ring * 4; i++) {
        const a = i / (9 + ring * 4) * Math.PI * 2 + ring * 0.3, rr = R * (0.36 + ring * 0.22);
        g.save(); g.translate(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); g.rotate(a);
        g.beginPath(); g.ellipse(0, 0, 7, 4, 0, 0, 7); g.fill(); g.restore();
      }
    },
  },
  orange: {
    rind(g, x, y, s) { g.fillStyle = '#ff8a00'; g.fillRect(x, y, s, s); dots(g, 260, x, y, s, s, 1.5, 3.5, 'rgba(200,90,0,.45)', 2); dots(g, 140, x, y, s, s, 1, 2.5, 'rgba(255,200,90,.55)', 3); },
    flesh(g, cx, cy, R) {
      disc(g, cx, cy, R, '#ff8a00'); disc(g, cx, cy, R * 0.9, '#fff3dc');
      for (let i = 0; i < 10; i++) {
        const a0 = i / 10 * Math.PI * 2 + 0.03, a1 = (i + 1) / 10 * Math.PI * 2 - 0.03;
        g.fillStyle = radial(g, cx, cy, R * 0.84, [[0, '#ffd27a'], [1, '#ff9d1a']]);
        g.beginPath(); g.moveTo(cx + Math.cos((a0 + a1) / 2) * R * 0.1, cy + Math.sin((a0 + a1) / 2) * R * 0.1); g.arc(cx, cy, R * 0.82, a0, a1); g.closePath(); g.fill();
      }
      disc(g, cx, cy, R * 0.09, '#fff3dc');
    },
  },
  kiwi: {
    rind(g, x, y, s) {
      g.fillStyle = '#8a5a2b'; g.fillRect(x, y, s, s);
      g.strokeStyle = 'rgba(60,35,15,.5)'; g.lineWidth = 1;
      for (let i = 0; i < 700; i++) { const px = x + ((i * 97) % s), py = y + ((i * 53) % s); g.beginPath(); g.moveTo(px, py); g.lineTo(px + 2, py + 3); g.stroke(); }
      dots(g, 160, x, y, s, s, 0.8, 1.8, 'rgba(190,140,80,.5)', 4);
    },
    flesh(g, cx, cy, R) {
      disc(g, cx, cy, R, '#6b4220'); disc(g, cx, cy, R * 0.94, radial(g, cx, cy, R * 0.94, [[0, '#d8ff9a'], [0.35, '#9dff3a'], [1, '#5fe01a']]));
      g.strokeStyle = 'rgba(255,255,240,.55)'; g.lineWidth = 2;
      for (let i = 0; i < 36; i++) { const a = i / 36 * Math.PI * 2; g.beginPath(); g.moveTo(cx + Math.cos(a) * R * 0.22, cy + Math.sin(a) * R * 0.22); g.lineTo(cx + Math.cos(a) * R * 0.7, cy + Math.sin(a) * R * 0.7); g.stroke(); }
      g.fillStyle = '#140c06';
      for (let i = 0; i < 30; i++) { const a = i / 30 * Math.PI * 2 + (i % 2) * 0.08, rr = R * (0.32 + (i % 3) * 0.04); g.beginPath(); g.ellipse(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 4, 2.4, a, 0, 7); g.fill(); }
      disc(g, cx, cy, R * 0.2, '#fbfff0');
    },
  },
  dragonfruit: {
    rind(g, x, y, s) {
      g.fillStyle = '#ff2d8f'; g.fillRect(x, y, s, s);
      for (let row = 0; row < 4; row++) for (let i = 0; i < 6; i++) {
        const px = x + (i + (row % 2) * 0.5) * s / 6, py = y + s - (row + 0.6) * s / 4.2;
        g.fillStyle = '#ff6fb5'; g.beginPath(); g.moveTo(px - 16, py + 18); g.quadraticCurveTo(px, py - 30, px + 16, py + 18); g.fill();
        g.fillStyle = '#7bd94a'; g.beginPath(); g.moveTo(px - 5, py - 6); g.quadraticCurveTo(px, py - 26, px + 5, py - 6); g.fill();
      }
    },
    flesh(g, cx, cy, R) { disc(g, cx, cy, R, '#ff2d8f'); disc(g, cx, cy, R * 0.9, radial(g, cx, cy, R * 0.9, [[0, '#ffffff'], [1, '#fff0f4']])); dots(g, 220, cx - R * 0.6, cy - R * 0.6, R * 1.2, R * 1.2, 1.2, 2.6, '#111', 5); },
  },
  lemon: {
    rind(g, x, y, s) { g.fillStyle = '#ffe21a'; g.fillRect(x, y, s, s); dots(g, 220, x, y, s, s, 1.2, 3, 'rgba(230,170,0,.35)', 6); dots(g, 120, x, y, s, s, 1, 2, 'rgba(255,250,190,.6)', 7); },
    flesh(g, cx, cy, R) {
      disc(g, cx, cy, R, '#ffd400'); disc(g, cx, cy, R * 0.9, '#fffbe6');
      for (let i = 0; i < 9; i++) {
        const a0 = i / 9 * Math.PI * 2 + 0.04, a1 = (i + 1) / 9 * Math.PI * 2 - 0.04;
        g.fillStyle = radial(g, cx, cy, R * 0.84, [[0, '#fffbc2'], [1, '#fff04a']]);
        g.beginPath(); g.moveTo(cx + Math.cos((a0 + a1) / 2) * R * 0.1, cy + Math.sin((a0 + a1) / 2) * R * 0.1); g.arc(cx, cy, R * 0.82, a0, a1); g.closePath(); g.fill();
      }
    },
  },
  strawberry: {
    rind(g, x, y, s) {
      g.fillStyle = '#ff1e3c'; g.fillRect(x, y, s, s);
      g.fillStyle = '#ffe14a';
      for (let row = 0; row < 9; row++) for (let i = 0; i < 9; i++) { const px = x + (i + (row % 2) * 0.5) * s / 9, py = y + (row + 0.5) * s / 9; g.beginPath(); g.ellipse(px, py, 2.6, 4, 0, 0, 7); g.fill(); }
    },
    flesh(g, cx, cy, R) {
      disc(g, cx, cy, R, '#e8102e'); disc(g, cx, cy, R * 0.9, radial(g, cx, cy, R * 0.9, [[0, '#fff2f2'], [0.4, '#ff9aa8'], [1, '#ff2a4a']]));
      g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 2;
      for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * R * 0.75, cy + Math.sin(a) * R * 0.75); g.stroke(); }
    },
  },
  coconut: {
    rind(g, x, y, s) {
      g.fillStyle = '#5a3a1e'; g.fillRect(x, y, s, s);
      g.strokeStyle = 'rgba(150,100,55,.55)'; g.lineWidth = 1.4;
      for (let i = 0; i < 260; i++) { const px = x + ((i * 89) % s), py = y + ((i * 37) % s); g.beginPath(); g.moveTo(px, py); g.lineTo(px + 7, py + (i % 3) - 1); g.stroke(); }
    },
    flesh(g, cx, cy, R) { disc(g, cx, cy, R, '#4a2e15'); disc(g, cx, cy, R * 0.9, '#ffffff'); disc(g, cx, cy, R * 0.62, radial(g, cx, cy, R * 0.62, [[0, '#ffffff'], [1, '#e6f2ff']])); g.strokeStyle = 'rgba(200,220,240,.8)'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, R * 0.62, 0, 7); g.stroke(); },
  },
  plum: {
    rind(g, x, y, s) { const gr = g.createLinearGradient(x, y, x, y + s); gr.addColorStop(0, '#5a2fa8'); gr.addColorStop(1, '#2e1466'); g.fillStyle = gr; g.fillRect(x, y, s, s); dots(g, 90, x, y, s, s, 3, 9, 'rgba(190,170,255,.12)', 8); },
    flesh(g, cx, cy, R) { disc(g, cx, cy, R, '#3b1f7a'); disc(g, cx, cy, R * 0.92, radial(g, cx, cy, R * 0.92, [[0, '#ffd0f0'], [0.3, '#ff5cc8'], [1, '#e0108f']])); },
  },
  peach: {
    rind(g, x, y, s) { const gr = g.createLinearGradient(x, y, x + s, y + s); gr.addColorStop(0, '#ff3d3d'); gr.addColorStop(0.55, '#ff8a3a'); gr.addColorStop(1, '#ffc23d'); g.fillStyle = gr; g.fillRect(x, y, s, s); dots(g, 300, x, y, s, s, 0.6, 1.4, 'rgba(255,230,200,.35)', 9); },
    flesh(g, cx, cy, R) {
      disc(g, cx, cy, R, '#ff5a3a'); disc(g, cx, cy, R * 0.93, radial(g, cx, cy, R * 0.93, [[0, '#ff7a2a'], [0.35, '#ffb02e'], [1, '#ffd25a']]));
      g.fillStyle = '#7a3a1a'; g.beginPath(); g.ellipse(cx, cy, R * 0.26, R * 0.34, 0, 0, 7); g.fill();
      g.strokeStyle = '#4a200c'; g.lineWidth = 2; for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(cx - R * 0.2, cy + i * R * 0.08); g.quadraticCurveTo(cx, cy + i * R * 0.08 + 6, cx + R * 0.2, cy + i * R * 0.08); g.stroke(); }
    },
  },
  frost: {
    rind(g, x, y, s) { const gr = g.createLinearGradient(x, y, x, y + s); gr.addColorStop(0, '#e8fdff'); gr.addColorStop(1, '#5ed2ff'); g.fillStyle = gr; g.fillRect(x, y, s, s); dots(g, 120, x, y, s, s, 1.5, 4, 'rgba(255,255,255,.85)', 10); },
    flesh(g, cx, cy, R) {
      disc(g, cx, cy, R, '#5ed2ff'); disc(g, cx, cy, R * 0.9, radial(g, cx, cy, R * 0.9, [[0, '#ffffff'], [1, '#b8f0ff']]));
      g.strokeStyle = '#7fdcff'; g.lineWidth = 4;
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * R * 0.7, cy + Math.sin(a) * R * 0.7); g.stroke(); for (const k of [0.35, 0.55]) { const bx = cx + Math.cos(a) * R * k, by = cy + Math.sin(a) * R * k; for (const d of [-0.6, 0.6]) { g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + Math.cos(a + d) * R * 0.14, by + Math.sin(a + d) * R * 0.14); g.stroke(); } } }
    },
  },
};

// Tile offset (atlas UV of a tile's corner) for fruit i; the shader does uv * (1/COLS, 1/ROWS) + offset.
export function tileOffset(i) {
  const col = i % COLS, row = Math.floor(i / COLS);
  return [col / COLS, (ROWS - 1 - row) / ROWS];
}
function makeAtlas() {
  return canvasTex(TILE_W * COLS, TILE_H * ROWS, g => {
    FRUITS.forEach((f, i) => {
      const x = (i % COLS) * TILE_W, y = Math.floor(i / COLS) * TILE_H, s = TILE_H;
      g.save(); g.beginPath(); g.rect(x, y, s, s); g.clip(); ART[f.id].rind(g, x, y, s); g.restore();
      // flesh square: fill the rind colour behind the disc so mip edges blend nicely
      g.fillStyle = '#' + f.rind.toString(16).padStart(6, '0'); g.fillRect(x + s, y, s, s);
      ART[f.id].flesh(g, x + s * 1.5, y + s / 2, s * 0.47);
    });
  });
}

// ---------- surface maps: bumps, gloss, glow ----------
// Heights (grey, 128 = flat) for each tile at half the atlas size: the rind
// gets its dimples, fuzz, fibres or scales; the cut face its membranes and
// seeds. Turned into a normal map below. Rind roughness is per fruit (waxy
// citrus, fuzzy kiwi, dry coconut); the cut flesh is wet and glossy.
const BUMP = {
  watermelon(g, x, y, s) { for (let i = 0; i < 9; i++) { g.fillStyle = 'rgb(160,160,160)'; g.fillRect(x + (i + 0.5) * s / 9 - 4, y, 8, s); } dots(g, 120, x, y, s, s, 0.6, 1.6, 'rgb(110,110,110)', 21); },
  orange(g, x, y, s) { dots(g, 700, x, y, s, s, 0.8, 1.8, 'rgb(70,70,70)', 22); },
  kiwi(g, x, y, s) { for (let i = 0; i < 2600; i++) { const v = 90 + ((i * 7919) % 90); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x + ((i * 97) % s), y + ((i * 53) % s), 1, 2); } },
  dragonfruit(g, x, y, s) { for (let row = 0; row < 4; row++) for (let i = 0; i < 6; i++) { const px = x + (i + (row % 2) * 0.5) * s / 6, py = y + s - (row + 0.6) * s / 4.2; const gr = g.createRadialGradient(px, py, 1, px, py, 14); gr.addColorStop(0, 'rgb(230,230,230)'); gr.addColorStop(1, 'rgb(128,128,128)'); g.fillStyle = gr; g.beginPath(); g.ellipse(px, py, 9, 14, 0, 0, 7); g.fill(); } },
  lemon(g, x, y, s) { dots(g, 600, x, y, s, s, 0.6, 1.4, 'rgb(85,85,85)', 23); },
  strawberry(g, x, y, s) { for (let row = 0; row < 9; row++) for (let i = 0; i < 9; i++) { const px = x + (i + (row % 2) * 0.5) * s / 9, py = y + (row + 0.5) * s / 9; g.fillStyle = 'rgb(60,60,60)'; g.beginPath(); g.ellipse(px, py, 3, 4, 0, 0, 7); g.fill(); g.fillStyle = 'rgb(200,200,200)'; g.beginPath(); g.ellipse(px, py, 1.3, 2, 0, 0, 7); g.fill(); } },
  coconut(g, x, y, s) { g.lineWidth = 1.2; for (let i = 0; i < 420; i++) { const v = 60 + ((i * 31) % 160); g.strokeStyle = `rgb(${v},${v},${v})`; const px = x + ((i * 89) % s), py = y + ((i * 37) % s); g.beginPath(); g.moveTo(px, py); g.lineTo(px + 9, py + (i % 3) - 1); g.stroke(); } },
  plum(g, x, y, s) { dots(g, 40, x, y, s, s, 6, 14, 'rgba(140,140,140,.4)', 24); },
  peach(g, x, y, s) { dots(g, 900, x, y, s, s, 0.4, 0.9, 'rgb(150,150,150)', 25); g.strokeStyle = 'rgb(90,90,90)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + s * 0.5, y); g.lineTo(x + s * 0.5, y + s); g.stroke(); },
  frost(g, x, y, s) { for (let i = 0; i < 60; i++) { const v = 80 + ((i * 53) % 150); g.fillStyle = `rgb(${v},${v},${v})`; const px = x + ((i * 61) % s), py = y + ((i * 29) % s); g.beginPath(); g.moveTo(px, py - 7); g.lineTo(px + 6, py); g.lineTo(px, py + 7); g.lineTo(px - 6, py); g.fill(); } },
};
const ROUGH = { watermelon: 0.32, orange: 0.5, kiwi: 0.95, dragonfruit: 0.4, lemon: 0.45, strawberry: 0.3, coconut: 0.95, plum: 0.25, peach: 0.8, frost: 0.15 };
function fleshBump(g, f, cx, cy, R) {
  // the cut face: rind ring raised, membranes and seeds raised a little, wet flesh smooth
  disc(g, cx, cy, R, 'rgb(170,170,170)'); disc(g, cx, cy, R * 0.9, 'rgb(128,128,128)');
  if (f.id === 'orange' || f.id === 'lemon') { g.strokeStyle = 'rgb(175,175,175)'; g.lineWidth = 2; for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * R * 0.85, cy + Math.sin(a) * R * 0.85); g.stroke(); } }
  dots(g, 160, cx - R * 0.8, cy - R * 0.8, R * 1.6, R * 1.6, 0.6, 1.5, 'rgba(150,150,150,.8)', 31);
  if (f.seeds > 1) dots(g, f.seeds * 3, cx - R * 0.5, cy - R * 0.5, R, R, 1.5, 3, 'rgb(200,200,200)', 32);
}
function makeMaps(atlas) {
  const W = TILE_W * COLS / 2, H = TILE_H * ROWS / 2, s = TILE_H / 2;
  const heights = document.createElement('canvas'); heights.width = W; heights.height = H;
  const g = heights.getContext('2d');
  g.fillStyle = 'rgb(128,128,128)'; g.fillRect(0, 0, W, H);
  const rough = canvasTex(W, H, (r) => { r.fillStyle = 'rgb(255,128,0)'; r.fillRect(0, 0, W, H); });
  const rg = rough.image.getContext('2d');
  FRUITS.forEach((f, i) => {
    const x = (i % COLS) * TILE_W / 2, y = Math.floor(i / COLS) * TILE_H / 2;
    g.save(); g.beginPath(); g.rect(x, y, s, s); g.clip(); BUMP[f.id](g, x, y, s); g.restore();
    fleshBump(g, f, x + s * 1.5, y + s / 2, s * 0.47);
    const rv = Math.round(ROUGH[f.id] * 255);
    rg.fillStyle = `rgb(255,${rv},0)`; rg.fillRect(x, y, s, s);
    rg.fillStyle = 'rgb(255,40,0)'; rg.fillRect(x + s, y, s, s);
    rg.fillStyle = `rgb(255,${rv},0)`; rg.beginPath(); rg.arc(x + s * 1.5, y + s / 2, s * 0.47, 0, 7); rg.arc(x + s * 1.5, y + s / 2, s * 0.43, 0, 7, true); rg.fill();
  });
  // heights -> normals (Sobel), strength k
  const src = g.getImageData(0, 0, W, H).data, k = 2.2;
  const normal = canvasTex(W, H, () => {});
  const ng = normal.image.getContext('2d'), out = ng.createImageData(W, H), o = out.data;
  const h = (x, y) => src[((Math.min(H - 1, Math.max(0, y)) * W) + Math.min(W - 1, Math.max(0, x))) * 4] / 255;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = (h(x + 1, y - 1) + 2 * h(x + 1, y) + h(x + 1, y + 1)) - (h(x - 1, y - 1) + 2 * h(x - 1, y) + h(x - 1, y + 1));
    const dy = (h(x - 1, y + 1) + 2 * h(x, y + 1) + h(x + 1, y + 1)) - (h(x - 1, y - 1) + 2 * h(x, y - 1) + h(x + 1, y - 1));
    let nx = -dx * k, ny = dy * k, nz = 1; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    const j = (y * W + x) * 4; o[j] = (nx * 0.5 + 0.5) * 255; o[j + 1] = (ny * 0.5 + 0.5) * 255; o[j + 2] = (nz * 0.5 + 0.5) * 255; o[j + 3] = 255;
  }
  ng.putImageData(out, 0, 0);
  // glow: the cut face glows, the rind only a little
  const emissive = canvasTex(W, H, (e) => {
    e.drawImage(atlas.image, 0, 0, W, H);
    e.fillStyle = 'rgba(0,0,0,.72)';
    FRUITS.forEach((f, i) => { const x = (i % COLS) * TILE_W / 2, y = Math.floor(i / COLS) * TILE_H / 2; e.fillRect(x, y, s, s); });
  });
  for (const t of [normal, rough]) { t.colorSpace = NoColorSpace; t.needsUpdate = true; }
  return { normal, rough, emissive };
}

// ---------- the half geometry ----------
const SEG_U = 28, SEG_V = 10, BULGE = 0.07;
// A unit half: dome (rind UVs in the tile's left half) + cap disc (flesh UVs, right half).
function halfGeometry(berry) {
  const pos = [], nor = [], uv = [], idx = [];
  for (let j = 0; j <= SEG_V; j++) {
    const phi = j / SEG_V * Math.PI / 2;
    for (let i = 0; i <= SEG_U; i++) {
      const th = i / SEG_U * Math.PI * 2, c = Math.cos(phi);
      const x = c * Math.cos(th), y = Math.sin(phi), z = c * Math.sin(th);
      pos.push(x, y, z); nor.push(x, y, z);
      uv.push(0.004 + i / SEG_U * 0.492, 0.01 + j / SEG_V * 0.98);
    }
  }
  for (let j = 0; j < SEG_V; j++) for (let i = 0; i < SEG_U; i++) {
    const a = j * (SEG_U + 1) + i, b = a + SEG_U + 1;
    idx.push(a, b, a + 1, a + 1, b, b + 1); // outward-facing
  }
  // the cut face: concentric rings; the rind lip stays flush at the edge and the
  // flesh inside bulges out a little (juicy, solid, not a flat lid)
  const c0 = pos.length / 3, RINGS = [1, 0.92, 0.8, 0.6, 0.35, 0.12];
  pos.push(0, -BULGE, 0); nor.push(0, -1, 0); uv.push(0.75, 0.5);
  for (const rho of RINGS) for (let i = 0; i <= SEG_U; i++) {
    const th = i / SEG_U * Math.PI * 2, y = rho >= 0.92 ? 0 : -BULGE * (1 - (rho / 0.92) ** 2);
    pos.push(Math.cos(th) * rho, y, Math.sin(th) * rho); nor.push(0, -1, 0);
    uv.push(0.75 + Math.cos(th) * 0.235 * rho, 0.5 + Math.sin(th) * 0.47 * rho);
  }
  const ring = k => c0 + 1 + k * (SEG_U + 1);
  for (let k = 0; k < RINGS.length - 1; k++) for (let i = 0; i < SEG_U; i++) {
    const a = ring(k) + i, b = ring(k + 1) + i;
    idx.push(a, a + 1, b, a + 1, b + 1, b); // faces -y
  }
  const last = ring(RINGS.length - 1);
  for (let i = 0; i < SEG_U; i++) idx.push(c0, last + i, last + i + 1);
  if (berry) {
    // a strawberry: long along z, wide at the crown (z = -1), coming to a point (z = +1)
    for (let k = 0; k < pos.length; k += 3) {
      const z = pos[k + 2], f = z < -0.3 ? 1 - 0.25 * ((-0.3 - z) / 0.7) ** 2 : 1 - 0.72 * ((z + 0.3) / 1.3) ** 1.4;
      pos[k] *= f; pos[k + 1] *= f;
    }
  }
  const geo = new BufferGeometry();
  geo.setIndex(idx);
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geo.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  geo.computeVertexNormals();
  if (!berry) { // the round dome keeps its exact sphere normals (no seam)
    const n = geo.attributes.normal;
    for (let i = 0; i < c0; i++) n.setXYZ(i, pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
  }
  return geo;
}
// A leaf crown (5 sepals and a stem), pointing along +y from its base.
function leafGeometry() {
  const parts = [];
  for (let i = 0; i < 5; i++) {
    const g = new ConeGeometry(0.16, 0.62, 4, 1); g.translate(0, 0.31, 0); g.scale(1, 1, 0.25);
    g.rotateZ(-1.25); g.rotateY(i / 5 * Math.PI * 2); parts.push(g.toNonIndexed());
  }
  const stem = new CylinderGeometry(0.035, 0.05, 0.32, 6); stem.translate(0, 0.16, 0); parts.push(stem.toNonIndexed());
  for (const p of parts) p.deleteAttribute('uv');
  return mergeGeometries(parts);
}

// The fruit bowl's meshes. render(list) packs every visible half and leaf into
// the instance buffers each frame.
export function createFruitMeshes(parent, cap = 40) {
  const atlas = makeAtlas(), maps = makeMaps(atlas);
  const mkMat = () => {
    const m = new MeshStandardMaterial({ map: atlas, emissiveMap: maps.emissive, emissive: 0xffffff, emissiveIntensity: 0.6, normalMap: maps.normal, roughnessMap: maps.rough, roughness: 1, metalness: 0 });
    m.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 aTile;')
        .replace('#include <uv_vertex>', `#include <uv_vertex>
#ifdef USE_MAP
vMapUv = vMapUv * vec2(${(1 / COLS).toFixed(4)}, ${(1 / ROWS).toFixed(4)}) + aTile;
#endif
#ifdef USE_EMISSIVEMAP
vEmissiveMapUv = vEmissiveMapUv * vec2(${(1 / COLS).toFixed(4)}, ${(1 / ROWS).toFixed(4)}) + aTile;
#endif
#ifdef USE_NORMALMAP
vNormalMapUv = vNormalMapUv * vec2(${(1 / COLS).toFixed(4)}, ${(1 / ROWS).toFixed(4)}) + aTile;
#endif
#ifdef USE_ROUGHNESSMAP
vRoughnessMapUv = vRoughnessMapUv * vec2(${(1 / COLS).toFixed(4)}, ${(1 / ROWS).toFixed(4)}) + aTile;
#endif`);
      // a soft rim light, so the fruit reads against any real room in passthrough
      sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
float pwRim = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
totalEmissiveRadiance += (diffuseColor.rgb * 0.6 + 0.4) * pow(pwRim, 2.5) * 0.5;`);
    };
    m.customProgramCacheKey = () => 'slice-fruit-atlas-rim-maps';
    return m;
  };
  const mkMesh = (geo, mat) => {
    const mesh = new InstancedMesh(geo, mat, cap);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    const tile = new InstancedBufferAttribute(new Float32Array(cap * 2), 2); tile.setUsage(DynamicDrawUsage);
    geo.setAttribute('aTile', tile);
    mesh.setColorAt(0, new Color(1, 1, 1)); mesh.instanceColor.setUsage(DynamicDrawUsage);
    mesh.count = 0; mesh.frustumCulled = false; parent.add(mesh);
    return mesh;
  };
  const roundGeo = halfGeometry(false), berryGeo = halfGeometry(true);
  const mat = mkMat();
  const round = mkMesh(roundGeo, mat), berry = mkMesh(berryGeo, mat);
  const leafGeo = leafGeometry();
  const leafMat = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, side: DoubleSide, emissive: 0x1a3a10 });
  const leaves = new InstancedMesh(leafGeo, leafMat, cap);
  leaves.instanceMatrix.setUsage(DynamicDrawUsage);
  leaves.setColorAt(0, new Color(1, 1, 1)); leaves.instanceColor.setUsage(DynamicDrawUsage);
  leaves.count = 0; leaves.frustumCulled = false; parent.add(leaves);
  const tiles = FRUITS.map((_, i) => tileOffset(i));

  const _m = new Matrix4(), _l = new Matrix4(), _s = new Vector3(), _c = new Color(), _q = new Quaternion();
  const FLIP = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI);
  const leafLocal = FRUITS.map(f => {
    if (!f.leaf) return null;
    const m = new Matrix4();
    if (f.berry) m.compose(new Vector3(0, 0, -1.02), new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2), new Vector3(1, 1, 1).multiplyScalar(f.leaf.size * 0.55));
    else m.compose(new Vector3(0.97, 0, 0), new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), -Math.PI / 2), new Vector3(1, 1, 1).multiplyScalar(f.leaf.size * 0.4));
    return m;
  });
  const leafColor = FRUITS.map(f => new Color(f.leaf?.color ?? 0xffffff));

  function put(mesh, n, pos, quat, type, scale, flip, flash) {
    const f = FRUITS[type];
    _s.set(f.s[0], f.s[1], f.s[2]).multiplyScalar(f.r * scale);
    if (flip) _q.copy(quat).multiply(FLIP); else _q.copy(quat);
    _m.compose(pos, _q, _s);
    mesh.setMatrixAt(n, _m);
    const t = tiles[type]; mesh.geometry.attributes.aTile.setXY(n, t[0], t[1]);
    _c.setScalar(1 + flash); mesh.setColorAt(n, _c);
    return _m;
  }
  let nr = 0, nb = 0, nl = 0;
  const api = {
    round, berry, leaves, atlas,
    begin() { nr = 0; nb = 0; nl = 0; },
    // one half: pos (Vector3), quat (Quaternion), type index, scale, flip (the
    // second half), flash (0 = normal, >0 brighter), leaf (draw its crown/stem)
    half(pos, quat, type, scale, flip, flash = 0, leaf = false) {
      const f = FRUITS[type], mesh = f.berry ? berry : round;
      const n = f.berry ? nb : nr;
      if (n >= cap || scale <= 0.001) return;
      const m = put(mesh, n, pos, quat, type, scale, flip, flash);
      if (f.berry) nb++; else nr++;
      if (leaf && leafLocal[type] && nl < cap) {
        _l.multiplyMatrices(m, leafLocal[type]); leaves.setMatrixAt(nl, _l);
        leaves.setColorAt(nl, leafColor[type]); nl++;
      }
    },
    end() {
      for (const m of [round, berry]) {
        m.count = m === round ? nr : nb;
        m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; m.geometry.attributes.aTile.needsUpdate = true;
      }
      leaves.count = nl; leaves.instanceMatrix.needsUpdate = true; leaves.instanceColor.needsUpdate = true;
    },
    // the whole fruit's bounding radius at scale s (for slicing)
    radius(type, s = 1) { const f = FRUITS[type]; return f.r * s * Math.max(...f.s); },
    dispose() {
      for (const m of [round, berry, leaves]) { m.removeFromParent(); m.dispose?.(); }
      roundGeo.dispose(); berryGeo.dispose(); leafGeo.dispose(); mat.dispose(); leafMat.dispose(); atlas.dispose(); maps.normal.dispose(); maps.rough.dispose(); maps.emissive.dispose();
    },
  };
  return api;
}

// The Giant Rainbow Melon's skin: rainbow stripes and glowing cracks (0-3).
export function drawRainbowMelon(g, w, h, cracks) {
  const cols = ['#ff4d6d', '#ff9f1c', '#ffe14d', '#5ee05a', '#3fb6ff', '#8f6bff', '#ff6bd6'];
  for (let i = 0; i < 14; i++) { g.fillStyle = cols[i % cols.length]; g.fillRect(i * w / 14, 0, w / 14 + 1, h); }
  g.fillStyle = 'rgba(255,255,255,.18)'; for (let i = 0; i < 14; i++) g.fillRect(i * w / 14 + w / 56, 0, w / 90, h);
  g.lineCap = 'round'; g.lineJoin = 'round';
  let s = 77;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let c = 0; c < cracks; c++) {
    for (let k = 0; k < 3; k++) {
      let x = rnd() * w, y = rnd() * h;
      const pts = [[x, y]];
      for (let i = 0; i < 7; i++) { x += (rnd() - 0.5) * 70; y += (rnd() - 0.3) * 40; pts.push([x, y]); }
      for (const [lw, col] of [[14, 'rgba(255,255,255,.35)'], [5, '#ffffff']]) {
        g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); pts.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py))); g.stroke();
      }
    }
  }
}
