// Terrarium Drop: the fruit look. Every fruit is one instance of a single
// InstancedMesh sphere, painted from one canvas atlas: 9 tiers plus the
// rainbow trophy melon, each in two moods (happy in the bowl, surprised while
// held or falling). A per-instance `aCell` attribute picks the atlas cell, so
// all the fruit in the room cost one draw call. Leaves and stems are a second
// InstancedMesh. Procedural canvas art only: no image files, no GLBs.
import {
  InstancedMesh, SphereGeometry, ConeGeometry, CylinderGeometry, MeshStandardMaterial,
  InstancedBufferAttribute, CanvasTexture, SRGBColorSpace, LinearFilter, DynamicDrawUsage,
  BufferGeometry, Float32BufferAttribute, Color, Matrix4,
} from '@iwsdk/core';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const COLS = 4, ROWS = 8, CW = 256, CH = 128;
export const TROPHY = 9;                       // atlas tier of the rainbow trophy melon
export const cellOf = (tier, mood) => tier * 2 + (mood ? 1 : 0);

// Main colour of each tier (for juice, sparkles and the wall's merge wheel).
export const FRUIT_COLORS = [0x3d4fd6, 0xe0203c, 0x8a5a33, 0xffe03a, 0xff8a1c, 0xff9a8a, 0xff2d95, 0x6b4226, 0x1f9d4c, 0xffffff];
// Bright inside colour (what bursts out on a merge).
export const PULP_COLORS = [0x7f8cff, 0xff4d6a, 0x7dff3a, 0xfff6a0, 0xffb347, 0xffd27a, 0xffffff, 0xfff8e8, 0xff3b5c, 0xffffff];
// Which tiers wear a stem/leaf on top, and how it sits.
export const LEAF = [null, 'stem', null, 'nub', 'leaf', 'leaf', null, null, 'curl', 'curl'];

// ---------- painting ----------
const css = h => '#' + h.toString(16).padStart(6, '0');
function lcg(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// A face on the front of the sphere: u = .25 faces +z (the player).
function face(g, w, h, mood, opts = {}) {
  const cx = w * 0.25, cy = h * 0.5 + (opts.dy ?? 0) * h, s = (opts.s ?? 1) * h / 128;
  const eyeDx = 13 * s, eyeY = cy - 4 * s;
  // cheeks
  g.fillStyle = opts.blush ?? 'rgba(255,120,150,0.55)';
  for (const sx of [-1, 1]) { g.beginPath(); g.ellipse(cx + sx * 21 * s, cy + 7 * s, 6 * s, 3.6 * s, 0, 0, Math.PI * 2); g.fill(); }
  // eyes
  const er = mood ? 6.2 * s : 5 * s;
  for (const sx of [-1, 1]) {
    g.fillStyle = opts.eye ?? '#1a1020';
    g.beginPath(); g.ellipse(cx + sx * eyeDx, eyeY, er * 0.8, er, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath(); g.arc(cx + sx * eyeDx - er * 0.3, eyeY - er * 0.4, er * 0.36, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(cx + sx * eyeDx + er * 0.25, eyeY + er * 0.35, er * 0.16, 0, Math.PI * 2); g.fill();
  }
  g.strokeStyle = opts.eye ?? '#1a1020'; g.lineCap = 'round'; g.lineWidth = 2.2 * s;
  if (mood) {
    // surprised: raised brows and a little round "o"
    for (const sx of [-1, 1]) { g.beginPath(); g.arc(cx + sx * eyeDx, eyeY - 6 * s, 5 * s, Math.PI * 1.2, Math.PI * 1.8); g.stroke(); }
    g.fillStyle = '#5a1020';
    g.beginPath(); g.ellipse(cx, cy + 9 * s, 3.4 * s, 4.2 * s, 0, 0, Math.PI * 2); g.fill();
  } else {
    // happy: a tiny smile
    g.beginPath(); g.arc(cx, cy + 4 * s, 6 * s, Math.PI * 0.2, Math.PI * 0.8); g.stroke();
  }
}

function vgrad(g, w, h, stops) {
  const gr = g.createLinearGradient(0, 0, 0, h);
  stops.forEach(([o, c]) => gr.addColorStop(o, c));
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
}
function speckle(g, w, h, n, color, size, rnd, y0 = 0, y1 = 1) {
  g.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const x = rnd() * w, y = (y0 + rnd() * (y1 - y0)) * h, r = size * (0.6 + rnd() * 0.8);
    g.beginPath(); g.ellipse(x, y, r * 1.6, r, 0, 0, Math.PI * 2); g.fill();
  }
}
// A soft highlight band (fakes a glossy top-left light in the texture).
function gloss(g, w, h, a = 0.25) {
  const gr = g.createRadialGradient(w * 0.2, h * 0.28, 2, w * 0.2, h * 0.28, h * 0.4);
  gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
}

const PAINT = [
  // 0 blueberry: deep indigo with a little star crown on top
  (g, w, h, rnd) => {
    vgrad(g, w, h, [[0, '#2a2f8f'], [0.5, '#3d4fd6'], [1, '#1d2266']]);
    speckle(g, w, h, 40, 'rgba(180,190,255,0.18)', 3, rnd);
    g.fillStyle = '#1a1850'; g.fillRect(0, 0, w, h * 0.07);
    gloss(g, w, h, 0.3);
  },
  // 1 cherry: glossy ruby red
  (g, w, h) => {
    vgrad(g, w, h, [[0, '#7a0518'], [0.35, '#e0203c'], [1, '#8f0a20']]);
    gloss(g, w, h, 0.45);
  },
  // 2 kiwi: fuzzy brown with a bright green slice cap on top
  (g, w, h, rnd) => {
    vgrad(g, w, h, [[0, '#7a4e2a'], [1, '#5e3b1f']]);
    speckle(g, w, h, 900, 'rgba(60,35,15,0.5)', 1.1, rnd);
    speckle(g, w, h, 500, 'rgba(190,140,90,0.35)', 1.0, rnd);
    vgrad2(g, w, h * 0.22, [[0, '#f7ffe0'], [0.18, '#c9ff5a'], [1, '#5fd12a']]);
    g.fillStyle = '#1b1208';
    for (let i = 0; i < 18; i++) { const x = (i + 0.5) / 18 * w; g.beginPath(); g.ellipse(x, h * 0.1, 2.4, 1.3, 0, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#5fd12a'; g.fillRect(0, h * 0.2, w, h * 0.03);
  },
  // 3 lemon: sunny yellow, dimpled
  (g, w, h, rnd) => {
    vgrad(g, w, h, [[0, '#ffd21a'], [0.5, '#ffe94a'], [1, '#f2c200']]);
    speckle(g, w, h, 260, 'rgba(230,170,0,0.35)', 1.2, rnd);
    gloss(g, w, h, 0.35);
  },
  // 4 orange: dimpled vibrant orange
  (g, w, h, rnd) => {
    vgrad(g, w, h, [[0, '#ff7a00'], [0.5, '#ff9a1f'], [1, '#e86a00']]);
    speckle(g, w, h, 420, 'rgba(200,80,0,0.35)', 1.3, rnd);
    speckle(g, w, h, 160, 'rgba(255,200,120,0.3)', 1.0, rnd);
    gloss(g, w, h, 0.3);
  },
  // 5 peach: sunset pink to gold, with a soft crease
  (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, '#ff6f91'); gr.addColorStop(0.45, '#ffa07a'); gr.addColorStop(1, '#ffd166');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(200,60,80,0.35)'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(w * 0.75, 0); g.bezierCurveTo(w * 0.72, h * 0.4, w * 0.78, h * 0.6, w * 0.75, h); g.stroke();
    gloss(g, w, h, 0.28);
  },
  // 6 dragonfruit: hot pink with green-tipped scales
  (g, w, h, rnd) => {
    vgrad(g, w, h, [[0, '#ff4fb0'], [0.5, '#ff2d95'], [1, '#d81b7a']]);
    for (let row = 0; row < 4; row++) {
      for (let i = 0; i < 9; i++) {
        const x = (i + (row % 2) * 0.5) / 9 * w, y = h * (0.12 + row * 0.24);
        if (Math.abs(x - w * 0.25) < w * 0.09 && row > 0 && row < 3) continue; // keep the face clear
        g.fillStyle = '#ff7cc8';
        g.beginPath(); g.moveTo(x - 9, y + 9); g.quadraticCurveTo(x, y - 14, x + 9, y + 9); g.fill();
        g.fillStyle = '#5be35b';
        g.beginPath(); g.moveTo(x - 3, y - 2); g.quadraticCurveTo(x + 1, y - 15 - rnd() * 4, x + 4, y - 2); g.fill();
      }
    }
    gloss(g, w, h, 0.25);
  },
  // 7 coconut: rich fibrous brown with tropical cream markings
  (g, w, h, rnd) => {
    vgrad(g, w, h, [[0, '#4a2c16'], [0.5, '#6b4226'], [1, '#3e2412']]);
    g.strokeStyle = 'rgba(30,16,6,0.45)'; g.lineWidth = 1.2;
    for (let i = 0; i < 220; i++) { const x = rnd() * w, y = rnd() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 6 + rnd() * 10, y + (rnd() - 0.5) * 4); g.stroke(); }
    g.fillStyle = '#fff3d6';
    for (const [x, y, rx, ry] of [[0.62, 0.3, 14, 7], [0.85, 0.65, 18, 8], [0.48, 0.78, 10, 5], [0.05, 0.4, 12, 6]]) { g.beginPath(); g.ellipse(x * w, y * h, rx, ry, 0.3, 0, Math.PI * 2); g.fill(); }
    // the three "eyes" of a coconut at the top
    g.fillStyle = '#2a170a';
    for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse((0.15 + i * 0.33) * w, h * 0.05, 6, 3, 0, 0, Math.PI * 2); g.fill(); }
  },
  // 8 watermelon: deep striped emerald
  (g, w, h) => {
    vgrad(g, w, h, [[0, '#0f6b2f'], [0.5, '#1f9d4c'], [1, '#0d5a27']]);
    g.fillStyle = '#0a4a20';
    for (let i = 0; i < 12; i++) {
      const x0 = (i + 0.5) / 12 * w;
      if (Math.abs(x0 - w * 0.25) < w * 0.05) continue;
      g.beginPath();
      for (let y = 0; y <= h; y += 4) { const x = x0 + Math.sin(y * 0.18 + i) * 3; y === 0 ? g.moveTo(x - 5, y) : g.lineTo(x - 5, y); }
      for (let y = h; y >= 0; y -= 4) { const x = x0 + Math.sin(y * 0.18 + i) * 3; g.lineTo(x + 5, y); }
      g.fill();
    }
    gloss(g, w, h, 0.25);
  },
  // 9 the rainbow trophy melon
  (g, w, h) => {
    const cols = ['#ff6b6b', '#ffa94d', '#ffd43b', '#69db7c', '#4dabf7', '#9775fa', '#f783ac'];
    for (let i = 0; i < 14; i++) { g.fillStyle = cols[i % cols.length]; g.fillRect(i / 14 * w, 0, w / 14 + 1, h); }
    g.fillStyle = 'rgba(255,255,255,0.25)';
    for (let i = 0; i < 14; i++) g.fillRect((i + 0.42) / 14 * w, 0, 3, h);
    gloss(g, w, h, 0.4);
  },
];
function vgrad2(g, w, h, stops) {
  const gr = g.createLinearGradient(0, 0, 0, h);
  stops.forEach(([o, c]) => gr.addColorStop(o, c));
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
}
const FACE_OPTS = [
  { s: 0.9, eye: '#0b0b25' }, { s: 0.9 }, { s: 1, dy: 0.04 }, { s: 1 }, { s: 1 },
  { s: 1, blush: 'rgba(255,80,120,0.55)' }, { s: 1, eye: '#2a0018' }, { s: 1, blush: 'rgba(255,170,120,0.5)' }, { s: 1 }, { s: 1 },
];

// Paint the atlas (1024 x 1024: 4 x 8 cells of 256 x 128 equirect).
export function paintAtlas(canvas) {
  canvas.width = COLS * CW; canvas.height = ROWS * CH;
  const g = canvas.getContext('2d');
  g.fillStyle = '#888'; g.fillRect(0, 0, canvas.width, canvas.height);
  for (let tier = 0; tier <= TROPHY; tier++) {
    for (let mood = 0; mood < 2; mood++) {
      const c = cellOf(tier, mood), x = (c % COLS) * CW, y = Math.floor(c / COLS) * CH;
      g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, CW, CH); g.clip();
      PAINT[tier](g, CW, CH, lcg(tier * 7 + 3));
      face(g, CW, CH, mood, FACE_OPTS[tier]);
      g.restore();
    }
  }
  return canvas;
}

// The shared fruit material: a MeshStandardMaterial whose map lookups go to
// the instance's atlas cell, with a little self-glow so the colours stay
// bright in passthrough. `flash` (instance colour above 1) is used for pops.
export function fruitMaterial(tex) {
  const mat = new MeshStandardMaterial({ map: tex, roughness: 0.42, metalness: 0.0 });
  mat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aCell;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>
#ifdef USE_MAP
  vMapUv = aCell + vec2(0.002, 0.002) + vMapUv * vec2(${(1 / COLS).toFixed(5)} - 0.004, ${(1 / ROWS).toFixed(5)} - 0.004);
#endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * 0.22;');
  };
  mat.customProgramCacheKey = () => 'drop-fruit-atlas';
  return mat;
}

// The fruit InstancedMesh (max instances) and its leaf/stem InstancedMesh.
export function createFruitMeshes(max = 72) {
  const canvas = document.createElement('canvas');
  paintAtlas(canvas);
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace; tex.generateMipmaps = false; tex.minFilter = LinearFilter; tex.magFilter = LinearFilter;
  const geo = new SphereGeometry(1, 18, 13);
  const cells = new Float32Array(max * 2);
  geo.setAttribute('aCell', new InstancedBufferAttribute(cells, 2).setUsage(DynamicDrawUsage));
  const mat = fruitMaterial(tex);
  const mesh = new InstancedMesh(geo, mat, max);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.frustumCulled = false; mesh.count = 0;
  const white = new Color(1, 1, 1);
  for (let i = 0; i < max; i++) mesh.setColorAt(i, white);
  mesh.instanceColor.setUsage(DynamicDrawUsage);

  // leaf + stem: one small merged shape, coloured green/brown by vertex colour
  const stem = new CylinderGeometry(0.06, 0.08, 0.5, 5, 1); stem.translate(0, 0.25, 0);
  const leaf = new ConeGeometry(0.18, 0.55, 4, 1); leaf.rotateZ(-1.15); leaf.scale(1, 0.35, 1); leaf.translate(0.24, 0.32, 0);
  const paint = (gq, c) => { const n = gq.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } gq.setAttribute('color', new Float32BufferAttribute(a, 3)); return gq; };
  const lg = mergeGeometries([paint(stem.toNonIndexed(), new Color(0x6b4a1e)), paint(leaf.toNonIndexed(), new Color(0x3fcf4a))]);
  stem.dispose(); leaf.dispose();
  const leafMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.6, emissive: 0x1a5a10, emissiveIntensity: 0.4 });
  const leaves = new InstancedMesh(lg, leafMat, max);
  leaves.instanceMatrix.setUsage(DynamicDrawUsage);
  leaves.frustumCulled = false; leaves.count = 0;

  return {
    mesh, leaves, cells, tex,
    dispose() { geo.dispose(); mat.dispose(); tex.dispose(); lg.dispose(); leafMat.dispose(); mesh.dispose(); leaves.dispose(); },
  };
}

// The Rainbow Star wildcard: a puffy five-pointed star with rainbow vertex colours.
export function starGeometry(r = 1, depth = 0.45) {
  const pos = [], col = [], c = new Color(), cols = [0xff6b6b, 0xffa94d, 0xffd43b, 0x69db7c, 0x4dabf7, 0x9775fa, 0xf783ac, 0xff6b6b, 0xffa94d, 0xffd43b];
  const pts = [];
  for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.48 : r; pts.push([Math.cos(a) * rr, Math.sin(a) * rr]); }
  const push = (p, ci) => { pos.push(...p); c.setHex(cols[ci % cols.length]); col.push(c.r, c.g, c.b); };
  for (let i = 0; i < 10; i++) {
    const a = pts[i], b = pts[(i + 1) % 10];
    for (const s of [1, -1]) {
      const tip = [0, 0, s * depth * r];
      if (s > 0) { push(tip, 2); push([a[0], a[1], 0], i); push([b[0], b[1], 0], i + 1); }
      else { push(tip, 5); push([b[0], b[1], 0], i + 1); push([a[0], a[1], 0], i); }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

// A small canvas drawing of a fruit for the wall (merge wheel, next preview).
export function drawFruitIcon(g, x, y, r, tier, glow = 1) {
  const col = css(FRUIT_COLORS[tier]);
  g.save();
  if (glow > 0) { g.shadowColor = col; g.shadowBlur = r * 0.8 * glow; }
  const gr = g.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.25, col); gr.addColorStop(1, shade(FRUIT_COLORS[tier], 0.55));
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  g.shadowBlur = 0;
  if (tier === 8) { g.strokeStyle = 'rgba(8,60,25,0.8)'; g.lineWidth = r * 0.12; for (const k of [-0.5, 0, 0.5]) { g.beginPath(); g.ellipse(x + k * r, y, r * 0.12, r * 0.95, 0, 0, Math.PI * 2); g.stroke(); } }
  // tiny face
  g.fillStyle = '#1a1020';
  for (const sx of [-1, 1]) { g.beginPath(); g.arc(x + sx * r * 0.28, y - r * 0.05, r * 0.11, 0, Math.PI * 2); g.fill(); }
  g.strokeStyle = '#1a1020'; g.lineWidth = Math.max(1, r * 0.07); g.lineCap = 'round';
  g.beginPath(); g.arc(x, y + r * 0.08, r * 0.2, Math.PI * 0.2, Math.PI * 0.8); g.stroke();
  if (LEAF[tier]) { g.fillStyle = '#3fcf4a'; g.beginPath(); g.ellipse(x + r * 0.25, y - r * 1.02, r * 0.28, r * 0.12, -0.5, 0, Math.PI * 2); g.fill(); }
  g.restore();
}
function shade(hex, k) { const c = new Color(hex).multiplyScalar(k); return '#' + c.getHexString(); }

// Scratch for leaf placement.
export const _leafM = new Matrix4();
