// Slingshot Smash sky-plinth shapes (pure geometry, no asset loading, so node:test can build them).
// plinth.js puts textures and materials on them.
import {
  BoxGeometry, BufferGeometry, Color, Float32BufferAttribute, Matrix4, Quaternion, Vector3,
} from '@iwsdk/core';
import { DECK } from './world-config.js';

const K = DECK.w / 1.5;
/** depth scale: the deck got deeper (0.95 m, Kas 2026-12-11) so front / middle / back rows fit */
const KZ = DECK.d / 0.7;

/** Plinth shape (metres). The slab is 1 cm wider than the deck collider on each side. */
export const PLINTH = Object.freeze({
  slab: Object.freeze({ w: DECK.w + 0.02, h: 0.11, d: DECK.d + 0.02 }),
  // rock rings under the slab: [y (below the deck top), x-scale, z-scale]; last = the tip
  // (authored for the 1.50 m deck, scaled with it)
  rings: Object.freeze([
    [-0.11, 0.74, 0.34], [-0.15, 0.66, 0.30], [-0.30, 0.60, 0.27],
    [-0.50, 0.44, 0.21], [-0.72, 0.26, 0.13], [-0.92, 0.10, 0.06], [-1.04, 0.0, 0.0],
  ].map(([y, sx, sz], i) => Object.freeze([i < 2 ? y : y * K, sx * K, sz * KZ]))),
  segments: 14,
  topTile: 0.55, rockTile: 0.45, woodTile: 0.40,
  core: Object.freeze({ x: 0.0, y: -0.33 * K, z: 0.27 * KZ, r: 0.055 * K }),
});

export const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

/** Stepped, tapering crag (non-indexed, faceted, cylindrical metric UVs + baked colour). */
export function createRockGeometry() {
  const { rings, segments: S, rockTile, core } = PLINTH;
  const grid = [];
  for (let r = 0; r < rings.length; r++) {
    const [y, sx, sz] = rings[r];
    const row = [];
    for (let k = 0; k <= S; k++) {
      const a = (k % S) / S * Math.PI * 2;
      const j = r === 0 ? 0.02 : 0.16; // the top ring hugs the slab; lower rings are craggy
      const n = 1 + (hash(r * 31 + (k % S) * 7) - 0.5) * 2 * j;
      const yj = r === 0 || r === rings.length - 1 ? 0 : (hash(r * 13 + (k % S) * 3) - 0.5) * 0.05;
      row.push([Math.cos(a) * sx * n + (r === rings.length - 1 ? 0.03 : 0), y + yj, Math.sin(a) * sz * n]);
    }
    grid.push(row);
  }
  const pos = []; const uv = []; const col = [];
  const _c = new Color();
  const warm = new Color(0xffb060);
  const push = (p, u, v) => {
    pos.push(p[0], p[1], p[2]);
    uv.push(u / rockTile, v / rockTile);
    // lighter under the deck, dusky towards the tip, warm round the amber core
    const t = Math.min(1, Math.max(0, -p[1] / 1.0));
    _c.setScalar(1.0 - 0.5 * t);
    const dc = Math.hypot(p[0] - core.x, p[1] - core.y, p[2] - core.z);
    _c.lerp(warm, Math.max(0, 1 - dc / 0.32) * 0.55);
    col.push(_c.r, _c.g, _c.b);
  };
  // u = arc length round the ring (perimeter of the top ring), v = height: textures never stretch
  const per = Math.PI * (rings[0][1] + rings[0][2]);
  for (let r = 0; r < rings.length - 1; r++) {
    for (let k = 0; k < S; k++) {
      const a = grid[r][k]; const b = grid[r][k + 1]; const c = grid[r + 1][k + 1]; const d = grid[r + 1][k];
      const u0 = (k / S) * per; const u1 = ((k + 1) / S) * per;
      // wound counter-clockwise seen from OUTSIDE (it was inside-out: you saw the far inner wall)
      push(a, u0, a[1]); push(c, u1, c[1]); push(d, u0, d[1]);
      push(a, u0, a[1]); push(b, u1, b[1]); push(c, u1, c[1]);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new Float32BufferAttribute(col, 3));
  g.computeVertexNormals(); // non-indexed: faceted, chunky
  return g;
}

/** A box with metric UVs (texture tile in metres, grain along the longest axis), no index. */
function metricBox(w, h, d, tile) {
  const g = new BoxGeometry(w, h, d).toNonIndexed();
  const p = g.attributes.position; const n = g.attributes.normal; const uv = g.attributes.uv;
  const L = w >= h && w >= d ? 0 : (h >= d ? 1 : 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)); const ay = Math.abs(n.getY(i));
    const c = [p.getX(i), p.getY(i), p.getZ(i)];
    const face = ax > 0.5 ? 0 : (ay > 0.5 ? 1 : 2);
    const others = [0, 1, 2].filter(k => k !== face);
    // v (the grain) along the long axis when it lies in this face
    const vAxis = others.includes(L) ? L : others[1];
    const uAxis = others.find(k => k !== vAxis);
    uv.setXY(i, c[uAxis] / tile, c[vAxis] / tile);
  }
  return g;
}

function mergeNonIndexed(parts) {
  let n = 0;
  for (const g of parts) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3); const nor = new Float32Array(n * 3); const uv = new Float32Array(n * 2);
  let o = 0;
  for (const g of parts) {
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    uv.set(g.attributes.uv.array, o * 2);
    o += g.attributes.position.count;
    g.dispose();
  }
  const m = new BufferGeometry();
  m.setAttribute('position', new Float32BufferAttribute(pos, 3));
  m.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  m.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  return m;
}

/** Dark walnut corbels: long rails under both deck edges, short outriggers, four struts into the rock. */
export function createTimberGeometry() {
  const { woodTile } = PLINTH;
  const parts = [];
  const _m = new Matrix4(); const _q = new Quaternion(); const _v = new Vector3(); const _s = new Vector3(1, 1, 1);
  const place = (g, x, y, z, q = null) => {
    _m.compose(_v.set(x, y, z), q ?? _q.identity(), _s);
    g.applyMatrix4(_m);
    parts.push(g);
  };
  const halfW = PLINTH.slab.w / 2; const halfD = PLINTH.slab.d / 2;
  // edge rails just under the slab, front and back
  for (const z of [-1, 1]) place(metricBox(PLINTH.slab.w - 0.14, 0.05, 0.05, woodTile), 0, -0.14, z * (halfD - 0.06));
  // outrigger beam ends poking out of both sides (carry the rails)
  for (const x of [-1, 1]) place(metricBox(0.06, 0.05, PLINTH.slab.d - 0.06, woodTile), x * (halfW - 0.1), -0.14, 0);
  // diagonal struts from the rock up to the rails
  const up = new Vector3(0, 1, 0);
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      const a = new Vector3(x * 0.30 * K, -0.44 * K, z * 0.13 * KZ);
      const b = new Vector3(x * (halfW - 0.2), -0.165, z * (halfD - 0.06));
      const dir = b.clone().sub(a);
      const len = dir.length();
      const q = new Quaternion().setFromUnitVectors(up, dir.normalize());
      const mid = a.add(b).multiplyScalar(0.5);
      place(metricBox(0.04, len, 0.04, woodTile), mid.x, mid.y, mid.z, q);
    }
  }
  return mergeNonIndexed(parts);
}

