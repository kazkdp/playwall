// Sand Carve: the underground world behind the wall (Kas 2026-12-08: "use the depth trick ...
// it's an entire world behind the sand ... where the sand breaks and the wall starts, a fake
// rocky inner wall"). Built on the depth-window recipe (docs: /guides/DEPTH-WINDOW.md, the same
// trick as Flumpkin Catch's Soot World), copied into this folder because games never import each
// other's files.
//
// - The whole wall is a window. An invisible mask plane the size of the wall writes the game's own
//   stencil bit (0x80, write mask 0x80, so the hub's portal bit 0x01 is never touched), and every
//   material of this world draws only where that bit is set: nothing of it shows past the wall's
//   edges, and nothing at all from behind a free-standing wall.
// - Around the sand: a rough rock face a couple of centimetres behind the glass, with a rocky lip
//   that hides the sand's edges. The sand is a slab set into it.
// - Behind the sand: a short rock tunnel opens into a cavern about 1.9 m deep: rock walls, floor
//   and ceiling with stalactites, boulders, crystal clusters, hanging lanterns, a glowing pool and
//   drifting motes. Real depth, so both eyes get true parallax when you look through a channel.
// - Lighting is baked into vertex colours when the world is built (lanterns, crystals, fog with
//   depth); the only live light is the sockets' glow on the rock face (four pools in the shader).
// Draw calls: mask, rock (face + tunnel + cavern, one mesh), crystals + lanterns, lantern glows,
// pool, motes = 6. No textures beyond one small rock canvas. Nothing allocated per frame.
// The play system's unfold window (clipToWindow, core) overwrites game materials' stencil state
// while the game unfolds; while it does (material.userData.pwClip) this world leaves it alone
// and puts its own state back afterwards (applyStencil every frame, a few assignments).
import {
  Group, Mesh, Points, PlaneGeometry, BufferGeometry, Float32BufferAttribute, IcosahedronGeometry,
  InstancedMesh, Object3D, Color, Vector4,
  MeshBasicMaterial, ShaderMaterial, AdditiveBlending, FrontSide, BackSide, DoubleSide, RepeatWrapping, BoxGeometry,
  AlwaysStencilFunc, EqualStencilFunc, ReplaceStencilOp, KeepStencilOp,
} from '@iwsdk/core';
import { canvasTex, textures } from '../kit.js';
import { GeoBuilder, seeded } from './geo-builder.js';
import { WINDOW_Z, ROCK_Z, SAND_Z } from './layout.js';

export const WORLD_BIT = 0x80;
const MASK_ORDER = -60, WORLD_ORDER = -40, GLOW_ORDER = -30;
export const MAX_POOLS = 4;

// Draw a material only inside the window (where the mask wrote WORLD_BIT).
export function stencilIn(m) {
  m.stencilWrite = true; m.stencilRef = WORLD_BIT; m.stencilFunc = EqualStencilFunc;
  m.stencilFuncMask = WORLD_BIT; m.stencilWriteMask = 0;
  m.stencilFail = m.stencilZFail = m.stencilZPass = KeepStencilOp;
}
// ... and everywhere again (a gem pulled out of the wall into the room).
export function stencilOut(m) {
  m.stencilWrite = false; m.stencilFunc = AlwaysStencilFunc;
}

// value noise, smooth, 2D (build time only)
function makeNoise(seed) {
  const r = seeded(seed);
  const P = new Float32Array(256);
  for (let i = 0; i < 256; i++) P[i] = r();
  const h = (x, y) => P[((x * 73856093) ^ (y * 19349663)) & 255];
  const s = t => t * t * (3 - 2 * t);
  const n = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = s(x - xi), yf = s(y - yi);
    const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
    return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
  };
  return (x, y) => n(x, y) * 0.55 + n(x * 2.13 + 5.1, y * 2.13 - 1.7) * 0.3 + n(x * 4.7 - 3.3, y * 4.7 + 8.1) * 0.15 - 0.5;
}

function rockTexture() {
  const t = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#9a9a9a';
    g.fillRect(0, 0, w, h);
    const r = seeded(7);
    for (let i = 0; i < 110; i++) {           // soft lumps
      const x = r() * w, y = r() * h, s = 10 + r() * 34;
      const gr = g.createRadialGradient(x - s * .25, y - s * .3, 1, x, y, s);
      const v = r() < 0.5 ? 255 : 40;
      gr.addColorStop(0, `rgba(${v},${v},${v},${.10 + r() * .14})`);
      gr.addColorStop(1, `rgba(${v},${v},${v},0)`);
      for (const [ox, oy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) { g.fillStyle = gr; g.save(); g.translate(ox, oy); g.fillRect(x - s, y - s, s * 2, s * 2); g.restore(); }
    }
    g.strokeStyle = 'rgba(30,30,30,.30)'; g.lineWidth = 1.5;   // cracks
    for (let k = 0; k < 14; k++) {
      let x = r() * w, y = r() * h;
      g.beginPath(); g.moveTo(x, y);
      for (let s = 0; s < 6; s++) { x += (r() - .5) * 30; y += (r() - .5) * 30; g.lineTo(x, y); }
      g.stroke();
    }
    for (let i = 0; i < 420; i++) {           // grit and mineral specks
      const v = r();
      g.fillStyle = v < .12 ? 'rgba(255,240,200,.55)' : (v < .55 ? 'rgba(255,255,255,.18)' : 'rgba(0,0,0,.18)');
      g.fillRect(r() * w, r() * h, 1.5, 1.5);
    }
  });
  t.wrapS = t.wrapT = RepeatWrapping;
  return t;
}

// An indexed mesh builder with uvs: grids and small blobs (build time only).
class RockBuilder {
  constructor() { this.pos = []; this.uv = []; this.idx = []; this.tag = []; }
  get vertCount() { return this.pos.length / 3; }
  // a grid of (nu+1) x (nv+1) vertices from fn(i/nu, j/nv) -> [x, y, z]; keep(a, b) drops quads
  grid(nu, nv, fn, uvAxes, tag = 0, keep = null) {
    const base = this.vertCount;
    for (let j = 0; j <= nv; j++) {
      for (let i = 0; i <= nu; i++) {
        const p = fn(i / nu, j / nv, i, j);
        this.pos.push(p[0], p[1], p[2]);
        this.uv.push(p[uvAxes[0]] / 0.32, p[uvAxes[1]] / 0.32);
        this.tag.push(tag);
      }
    }
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        if (keep && !keep(i, j)) continue;
        const a = base + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
        this.idx.push(a, b, d, a, d, c);
      }
    }
  }
  // an indexed geometry (e.g. a displaced icosahedron), already in place
  add(geo, tag = 0) {
    const base = this.vertCount;
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      this.pos.push(p.getX(i), p.getY(i), p.getZ(i));
      this.uv.push((p.getX(i) + p.getZ(i)) / 0.32, p.getY(i) / 0.32);
      this.tag.push(tag);
    }
    if (geo.index) for (let i = 0; i < geo.index.count; i++) this.idx.push(base + geo.index.getX(i));
    else for (let i = 0; i < p.count; i++) this.idx.push(base + i);
  }
  build() {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.pos, 3));
    g.setAttribute('uv', new Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.idx);
    g.computeVertexNormals();
    return g;
  }
}

// Even steps from a to b (at least n segments, ~step metres each)
function steps(a, b, step) {
  const n = Math.max(1, Math.round((b - a) / step));
  return Array.from({ length: n + 1 }, (_, i) => a + (b - a) * (i / n));
}

// layout: from layout.js. parent: the game's wall group.
export function createDepthWorld({ parent, layout, PW, PH }) {
  const root = new Group();
  root.name = 'sandcarve-depth-world';
  parent.add(root);
  const disposables = [];
  const own = x => { disposables.push(x); return x; };
  const worldMats = [];
  const wmat = m => { worldMats.push(m); disposables.push(m); return m; };
  const noise = makeNoise(Math.round(PW * 997 + PH * 131));
  const rnd = seeded(Math.round(PW * 1000) + 29);

  const wx0 = -PW / 2 + 0.004, wx1 = PW / 2 - 0.004, wy0 = -PH / 2 + 0.004, wy1 = PH / 2 - 0.004;
  // the hole in the rock face: a little inside the sand, so the lip hides the sand's edges
  const INSET = 0.014;
  const hx0 = -layout.boardW / 2 + INSET, hx1 = layout.boardW / 2 - INSET;
  const hy0 = layout.sandBot + INSET, hy1 = layout.sandTop - INSET;
  const LIP_Z = SAND_Z + 0.007;      // the lip stands just proud of the sand
  const TUNNEL_Z = -0.13;            // the tunnel ends and the cavern begins
  const FLARE = 0.05;

  // ---- the mask: the whole wall writes WORLD_BIT (front side only) ----
  const maskMat = own(new MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false, side: FrontSide }));
  const mask = new Mesh(own(new PlaneGeometry(PW - 0.008, PH - 0.008)), maskMat);
  mask.position.set(0, 0, WINDOW_Z);
  mask.renderOrder = MASK_ORDER;
  root.add(mask);

  function applyStencil() {
    if (!maskMat.userData.pwClip) {
      maskMat.stencilWrite = true; maskMat.stencilRef = WORLD_BIT; maskMat.stencilFunc = AlwaysStencilFunc;
      maskMat.stencilWriteMask = WORLD_BIT; maskMat.stencilFuncMask = 0xff;
      maskMat.stencilFail = maskMat.stencilZFail = maskMat.stencilZPass = ReplaceStencilOp;
    }
    for (const m of worldMats) if (!m.userData.pwClip) stencilIn(m);
  }

  // ---- 1. Rock: face, lip, tunnel and cavern, one mesh ----
  const rb = new RockBuilder();
  // signed distance outside the hole rectangle (0 on its edge)
  const outside = (x, y) => {
    const dx = Math.max(hx0 - x, 0, x - hx1), dy = Math.max(hy0 - y, 0, y - hy1);
    return Math.hypot(dx, dy);
  };
  // the face: lip at the hole's edge, rough rock further out, flush at the wall's edges
  const faceZ = (x, y) => {
    const d = outside(x, y);
    // flat on top over the sand's edge (INSET + 6 mm), then a rounded fall back into the rock
    const lip = d < INSET + 0.006 ? 1 : Math.exp(-(d - INSET - 0.006) / 0.014);
    const edge = Math.min(1, Math.min(x - wx0, wx1 - x, y - wy0, wy1 - y) / 0.03);
    const n = noise(x * 7, y * 7) * 0.026 + noise(x * 21 + 3, y * 21) * 0.008;
    return ROCK_Z + (LIP_Z - ROCK_Z) * lip + n * (1 - lip * 0.85) * edge;
  };
  {
    // extra lines just outside the hole give the lip a rounded profile
    const RIM = [0.012, 0.022, 0.034];
    const axis = (a0, h0, h1, a1) => {
      const lo = [...steps(a0, h0 - RIM[2] - 0.01, 0.035), ...RIM.slice().reverse().map(r => h0 - r), h0];
      const hi = [h1, ...RIM.map(r => h1 + r), ...steps(h1 + RIM[2] + 0.01, a1, 0.035)];
      const all = [...lo, ...steps(h0, h1, 0.035).slice(1, -1), ...hi].map(v => Math.min(a1, Math.max(a0, v)));
      return all.filter((v, i) => i === 0 || v > all[i - 1] + 1e-4);
    };
    const xs = axis(wx0, hx0, hx1, wx1);
    const ys = axis(wy0, hy0, hy1, wy1);
    // pull the vertices next to the hole edge in a bit so the lip has a rounded profile
    const nu = xs.length - 1, nv = ys.length - 1;
    rb.grid(nu, nv, (_u, _v, i, j) => {
      const x = xs[i], y = ys[j];
      const jx = (i > 0 && i < nu) ? (rnd() - 0.5) * 0.008 : 0, jy = (j > 0 && j < nv) ? (rnd() - 0.5) * 0.008 : 0;
      const onEdge = (Math.abs(x - hx0) < 1e-6 || Math.abs(x - hx1) < 1e-6) && y >= hy0 - 1e-6 && y <= hy1 + 1e-6
        || (Math.abs(y - hy0) < 1e-6 || Math.abs(y - hy1) < 1e-6) && x >= hx0 - 1e-6 && x <= hx1 + 1e-6;
      const px = onEdge ? x : x + jx, py = onEdge ? y : y + jy;
      return [px, py, faceZ(px, py)];
    }, [0, 1], 1, (i, j) => {
      const cx = (xs[i] + xs[i + 1]) / 2, cy = (ys[j] + ys[j + 1]) / 2;
      return !(cx > hx0 && cx < hx1 && cy > hy0 && cy < hy1);
    });
  }
  // the tunnel: four rough walls from the lip back to the cavern, flaring out a little
  {
    const tz = steps(TUNNEL_Z, LIP_Z, 0.03).reverse();      // front to back
    const nd = tz.length - 1;
    const wall = (ax, ay, bx, by, ox, oy, uvA) => {
      const len = Math.hypot(bx - ax, by - ay);
      const nu = Math.max(2, Math.round(len / 0.04));
      rb.grid(nu, nd, (u, v) => {
        const z = tz[Math.round(v * nd)];
        const deep = (LIP_Z - z) / (LIP_Z - TUNNEL_Z);
        const k = deep * deep;
        const x = ax + (bx - ax) * u, y = ay + (by - ay) * u;
        const n = noise(x * 11 + z * 7, y * 11 - z * 5) * 0.02 * Math.min(1, deep * 3);
        return [x + ox * (FLARE * k + n), y + oy * (FLARE * k + n), z];
      }, uvA, 2);
    };
    // winding: each wall faces into the tunnel
    wall(hx0, hy1, hx1, hy1, 0, 1, [0, 2]);     // ceiling
    wall(hx1, hy0, hx0, hy0, 0, -1, [0, 2]);    // floor
    wall(hx0, hy0, hx0, hy1, -1, 0, [2, 1]);    // left
    wall(hx1, hy1, hx1, hy0, 1, 0, [2, 1]);     // right
  }
  // the cavern
  const CX0 = hx0 - 1.25, CX1 = hx1 + 1.25, BACK = -2.8;
  const floorY = hy0 - 0.38, ceilY = hy1 + 0.42;
  const groundH = (x, z) => floorY + Math.max(0, (-z - 0.4)) * 0.16 + noise(x * 2.2, z * 2.2) * 0.12 + 0.05;
  const ceilH = (x, z) => ceilY - Math.max(0, (-z - 0.6)) * 0.08 + noise(x * 2.6 + 9, z * 2.6) * 0.14;
  {
    const nx = 26, nz = 16;
    rb.grid(nx, nz, (u, v) => { const x = CX0 + (CX1 - CX0) * u, z = TUNNEL_Z - (BACK - TUNNEL_Z) * -v; return [x, groundH(x, z), z]; }, [0, 2], 3);
    rb.grid(nx, nz, (u, v) => { const x = CX1 - (CX1 - CX0) * u, z = TUNNEL_Z - (BACK - TUNNEL_Z) * -v; return [x, ceilH(x, z), z]; }, [0, 2], 4);
    const ny = 12;
    // no back wall: the cavern runs on into darkness (the black void below closes everything)
    rb.grid(nz, ny, (u, v) => {
      const z = BACK + (TUNNEL_Z - BACK) * u, y = floorY - 0.1 + (ceilY + 0.25 - floorY) * v;
      return [CX0 + noise(z * 3 + 4, y * 3) * 0.2, y, z];
    }, [2, 1], 6);
    rb.grid(nz, ny, (u, v) => {
      const z = TUNNEL_Z + (BACK - TUNNEL_Z) * u, y = floorY - 0.1 + (ceilY + 0.25 - floorY) * v;
      return [CX1 + noise(z * 3 - 4, y * 3) * 0.2, y, z];
    }, [2, 1], 6);
    // front wall of the cavern (the back of the rock face), seen when looking in at an angle
    rb.grid(nx, ny, (u, v) => {
      const x = CX1 - (CX1 - CX0) * u, y = floorY - 0.1 + (ceilY + 0.25 - floorY) * v;
      return [x, y, TUNNEL_Z - 0.005];
    }, [0, 1], 6, (i, j) => {
      const x = CX1 - (CX1 - CX0) * ((i + 0.5) / nx), y = floorY - 0.1 + (ceilY + 0.25 - floorY) * ((j + 0.5) / ny);
      return !(x > hx0 - FLARE - 0.06 && x < hx1 + FLARE + 0.06 && y > hy0 - FLARE - 0.06 && y < hy1 + FLARE + 0.06);
    });
  }
  // boulders on the cavern floor
  const ico = new IcosahedronGeometry(1, 1);
  const boulderSpots = [];
  for (let i = 0; i < 9; i++) {
    const x = CX0 + 0.2 + rnd() * (CX1 - CX0 - 0.4), z = -0.45 - rnd() * 1.25;
    const s = 0.08 + rnd() * 0.16;
    boulderSpots.push([x, z, s]);
    const g = ico.clone();
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const vx = p.getX(k), vy = p.getY(k), vz = p.getZ(k);
      const f = 1 + noise(vx * 2 + i, vy * 2 + vz) * 0.5;
      p.setXYZ(k, x + vx * s * f * 1.3, groundH(x, z) + vy * s * f * 0.8, z + vz * s * f);
    }
    rb.add(g, 7);
    g.dispose();
  }
  ico.dispose();
  const rockGeo = own(rb.build());

  // ---- 2. Crystals, stalactites and lanterns: one vertex-coloured mesh ----
  const gb = new GeoBuilder();
  const crystalSpots = [];
  const CRYSTAL_COLS = [0x7cf7ff, 0xb28dff, 0x8dffcf, 0x6fb8ff];
  for (let c = 0; c < 9; c++) {
    const onFloor = c < 6;
    const x = CX0 + 0.15 + rnd() * (CX1 - CX0 - 0.3), z = -0.3 - rnd() * 2.1;
    const y = onFloor ? groundH(x, z) - 0.01 : ceilH(x, z) + 0.02;
    const col = CRYSTAL_COLS[c % CRYSTAL_COLS.length];
    crystalSpots.push({ x, y, z, col });
    const n = 3 + Math.floor(rnd() * 3);
    for (let k = 0; k < n; k++) {
      const dx = (rnd() - 0.5) * 0.9, dz = (rnd() - 0.5) * 0.9;
      const s = 0.6 + rnd() * 0.8;
      gb.crystal(x + dx * 0.06, y, z + dz * 0.06, 0.016 * s, 0.11 * s, dx * 0.6, onFloor ? 1 : -1, dz * 0.6, col, 5);
    }
  }
  // crystals peeking out of the tunnel walls near the sand (the nearest parallax)
  for (let k = 0; k < 6; k++) {
    const side = k % 2 ? 1 : -1;
    const y = hy0 + (hy1 - hy0) * (0.2 + rnd() * 0.6);
    const x = side > 0 ? hx1 + 0.03 : hx0 - 0.03, z = -0.06 - rnd() * 0.05;
    gb.crystal(x, y, z, 0.009, 0.05, -side, (rnd() - 0.5) * 0.6, 0.15, CRYSTAL_COLS[k % 4], 5);
  }
  // stalactites
  for (let k = 0; k < 22; k++) {
    const x = CX0 + 0.1 + rnd() * (CX1 - CX0 - 0.2), z = -0.25 - rnd() * 1.55;
    gb.cone(x, ceilH(x, z) + 0.03, z, 0.02 + rnd() * 0.035, 0.08 + rnd() * 0.2, 0x6a5a52, 5, -1, 0.8, rnd() * 6);
  }
  // lanterns hanging from the ceiling on chains
  const lanterns = [];
  const lanternSpots = [[-0.45, -0.55], [0.5, -0.8], [-0.15, -1.35], [0.85, -1.45], [-0.95, -1.1], [0.3, -2.0], [-0.6, -2.4]];
  for (const [fx, z] of lanternSpots) {
    const x = fx * (hx1 - hx0) * 0.5 + (fx > 0 ? 0.1 : -0.1);
    const top = ceilH(x, z);
    const y = Math.max(hy0 + 0.1, Math.min(hy1 - 0.05, top - 0.18 - rnd() * 0.2));
    gb.box(x - 0.002, y + 0.04, z - 0.002, x + 0.002, top + 0.05, z + 0.002, 0x2a2420);         // chain
    gb.box(x - 0.022, y + 0.03, z - 0.022, x + 0.022, y + 0.04, z + 0.022, 0x3a2c22);          // cap
    gb.box(x - 0.02, y - 0.035, z - 0.02, x + 0.02, y - 0.028, z + 0.02, 0x3a2c22);           // base
    gb.box(x - 0.015, y - 0.028, z - 0.015, x + 0.015, y + 0.03, z + 0.015, 0xffcf7a, { shade: 1.25 }); // flame glass
    lanterns.push({ x, y, z, ph: rnd() * 6 });
  }
  // the glowing pool's stone rim
  const poolX = (hx0 + hx1) * 0.5 + 0.25, poolZ = -1.05, poolR = 0.32;
  const crysGeo = own(gb.build());

  // ---- 3. Baked light: lanterns, crystals, the pool, the sockets' wall, fog with depth ----
  const FOG = new Color(0x000000);   // the deep dark: everything fades to pure black
  const ROCK_FACE = new Color(0x8f7259);     // warm sandstone-brown rock face
  const ROCK_DEEP = new Color(0x7a6a72);     // cooler cavern rock
  const LANTERN = new Color(0xffb35c);
  const lights = [
    ...lanterns.map(l => ({ x: l.x, y: l.y, z: l.z, c: LANTERN, r: 0.55, k: 1.15 })),
    ...crystalSpots.map(s => ({ x: s.x, y: s.y + 0.06, z: s.z, c: new Color(s.col), r: 0.3, k: 0.7 })),
    { x: poolX, y: groundH(poolX, poolZ) + 0.05, z: poolZ, c: new Color(0x45e0d0), r: 0.5, k: 0.8 },
  ];
  const tmpC = new Color();
  // 0 near the wall, 1 (black) from about 2.1 m in
  function fogAt(z) { const k = Math.min(1, Math.max(0, (-z - 0.3) / 1.8)); return k * k * (3 - 2 * k); }
  function bake(geo, tags) {
    const p = geo.attributes.position, nrm = geo.attributes.normal;
    const col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const nx = nrm.getX(i), ny = nrm.getY(i), nz = nrm.getZ(i);
      const tag = tags ? tags[i] : 0;
      if (tag === 1) {
        // the rock face: soft light from the upper left and the room, darker in the lip's crease
        const d = outside(x, y);
        const crease = d < 0.03 ? 0.75 + 0.25 * (d / 0.03) : 1;
        const lam = 0.45 + 0.65 * Math.max(0, nx * -0.4 + ny * 0.5 + nz * 0.77);
        const n = 0.92 + noise(x * 23, y * 23) * 0.3;
        tmpC.copy(ROCK_FACE).multiplyScalar(lam * crease * n);
        // a little warm light spilling out of the cavern at the hole's edge
        tmpC.r += 0.06 * Math.exp(-d / 0.05); tmpC.g += 0.04 * Math.exp(-d / 0.05);
      } else {
        const base = tag === 2 ? ROCK_FACE.clone().lerp(ROCK_DEEP, 0.5) : ROCK_DEEP;
        let lr = 0.11, lg = 0.10, lb = 0.15;                 // cool ambient
        if (tag === 2) { const t = Math.min(1, (z - TUNNEL_Z) / (LIP_Z - TUNNEL_Z)); lr += 0.25 * t; lg += 0.22 * t; lb += 0.2 * t; }
        for (const L of lights) {
          const dx = L.x - x, dy = L.y - y, dz = L.z - z;
          const dd = Math.hypot(dx, dy, dz) || 1e-3;
          const lam = Math.max(0.15, (dx * nx + dy * ny + dz * nz) / dd);
          const f = L.k * lam / (1 + (dd / L.r) * (dd / L.r));
          lr += L.c.r * f; lg += L.c.g * f; lb += L.c.b * f;
        }
        tmpC.setRGB(base.r * lr * 1.6, base.g * lg * 1.6, base.b * lb * 1.6);
        tmpC.multiplyScalar(0.9 + noise(x * 13 + z * 7, y * 13) * 0.35);
      }
      // fog towards the deep dark
      tmpC.lerp(FOG, fogAt(z));
      col[i * 3] = tmpC.r; col[i * 3 + 1] = tmpC.g; col[i * 3 + 2] = tmpC.b;
    }
    geo.setAttribute('color', new Float32BufferAttribute(col, 3));
  }
  bake(rockGeo, rb.tag);
  // crystals keep their own glow; lanterns and stalactites get the fog
  {
    const p = crysGeo.attributes.position, c = crysGeo.attributes.color;
    for (let i = 0; i < p.count; i++) {
      const z = p.getZ(i);
      tmpC.setRGB(c.getX(i), c.getY(i), c.getZ(i)).lerp(FOG, fogAt(z) * 0.92);
      c.setXYZ(i, tmpC.r, tmpC.g, tmpC.b);
    }
  }

  // ---- 4. Materials ----
  const rockTex = own(rockTexture());
  const rockMat = wmat(new MeshBasicMaterial({ map: rockTex, vertexColors: true, toneMapped: false, side: DoubleSide }));
  // live light pools from the sockets on the rock face
  const poolU = { value: Array.from({ length: MAX_POOLS }, () => new Vector4(0, 0, 0, 0.1)) };
  const poolC = { value: Array.from({ length: MAX_POOLS }, () => new Color(0, 0, 0)) };
  rockMat.onBeforeCompile = sh => {
    sh.uniforms.uPool = poolU; sh.uniforms.uPoolC = poolC;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWallPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWallPos = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWallPos;\nuniform vec4 uPool[${MAX_POOLS}];\nuniform vec3 uPoolC[${MAX_POOLS}];`)
      .replace('#include <opaque_fragment>', `
        vec3 pool = vec3(0.0);
        if (vWallPos.z > -0.06) {
          for (int i = 0; i < ${MAX_POOLS}; i++) {
            vec2 d = vWallPos.xy - uPool[i].xy;
            pool += uPoolC[i] * uPool[i].z * exp(-dot(d, d) / (uPool[i].w * uPool[i].w));
          }
        }
        outgoingLight = outgoingLight * (1.0 + pool * 1.6) + pool * 0.22;
        #include <opaque_fragment>`);
  };
  rockMat.customProgramCacheKey = () => 'sandcarve-rock-pools';
  const rock = new Mesh(rockGeo, rockMat);
  rock.renderOrder = WORLD_ORDER;
  rock.frustumCulled = false;
  root.add(rock);

  const crysMat = wmat(new MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: DoubleSide }));
  const crystals = new Mesh(crysGeo, crysMat);
  crystals.renderOrder = WORLD_ORDER;
  crystals.frustumCulled = false;
  root.add(crystals);

  // ---- 5. Lantern and crystal glows (additive sprites, one draw) ----
  const glowGeo = own(new PlaneGeometry(1, 1));
  const glowMat = wmat(new MeshBasicMaterial({ map: textures().glow, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
  const glowSrc = [
    ...lanterns.map(l => ({ x: l.x, y: l.y, z: l.z + 0.025, s: 0.32, c: new Color(0xffa94d), ph: l.ph, fl: 1 })),
    ...crystalSpots.map((s, i) => ({ x: s.x, y: s.y + 0.05, z: s.z + 0.03, s: 0.22, c: new Color(s.col), ph: i * 1.7, fl: 0 })),
    { x: poolX, y: groundH(poolX, poolZ) + 0.06, z: poolZ + 0.1, s: 0.7, c: new Color(0x3fd6c6), ph: 0, fl: 0 },
  ];
  for (const g of glowSrc) g.c.multiplyScalar(1 - fogAt(g.z) * 0.9);   // far lights sink into the dark
  const glows = new InstancedMesh(glowGeo, glowMat, glowSrc.length);
  glows.renderOrder = GLOW_ORDER;
  glows.frustumCulled = false;
  root.add(glows);
  const dummy = new Object3D();
  const glowCol = new Color();

  // ---- 6. The glowing pool on the cavern floor (rippling light) ----
  const pondGeo = own(new PlaneGeometry(poolR * 2, poolR * 2 * 0.8, 1, 1));
  const pondMat = wmat(new ShaderMaterial({
    side: DoubleSide,
    uniforms: { uTime: { value: 0 }, uTint: { value: new Color(0x40e0d0) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime; uniform vec3 uTint; varying vec2 vUv;
      void main(){
        vec2 p = vUv * 2.0 - 1.0; float r = length(p);
        if (r > 1.0) discard;
        float w = sin(r * 22.0 - uTime * 2.2) * 0.5 + 0.5;
        float c = sin((p.x + p.y) * 9.0 + uTime * 1.3) * 0.5 + 0.5;
        float edge = smoothstep(1.0, 0.82, r);
        vec3 col = uTint * (0.18 + 0.22 * w * edge + 0.12 * c) + vec3(0.5, 0.9, 0.9) * pow(w, 8.0) * 0.18;
        gl_FragColor = vec4(col * edge, 1.0);
      }`,
    toneMapped: false,
  }));
  const pond = new Mesh(pondGeo, pondMat);
  pond.rotation.x = -Math.PI / 2;
  pond.position.set(poolX, groundH(poolX, poolZ) + 0.035, poolZ);
  pond.renderOrder = WORLD_ORDER;
  root.add(pond);

  // ---- 6b. The void: a black box round the whole cavern, so wherever you look past the rock at a
  // steep angle there is only darkness, never the room behind the wall ----
  const voidGeo = own(new BoxGeometry(CX1 - CX0 + 6, ceilY - floorY + 6, 8));
  const voidMat = wmat(new MeshBasicMaterial({ color: 0x000000, side: BackSide }));
  const voidBox = new Mesh(voidGeo, voidMat);
  voidBox.position.set((CX0 + CX1) / 2, (floorY + ceilY) / 2, TUNNEL_Z - 0.01 - 4);
  voidBox.renderOrder = WORLD_ORDER + 1;
  voidBox.frustumCulled = false;
  root.add(voidBox);

  // ---- 7. Drifting motes (dust and sparks catching the lantern light) ----
  const MOTES = 90;
  const mp = new Float32Array(MOTES * 3), ma = new Float32Array(MOTES * 4);
  for (let i = 0; i < MOTES; i++) {
    const near = i < 30;
    mp[i * 3] = near ? hx0 + rnd() * (hx1 - hx0) : CX0 + rnd() * (CX1 - CX0);
    mp[i * 3 + 1] = near ? hy0 + rnd() * (hy1 - hy0) : floorY + 0.1 + rnd() * (ceilY - floorY);
    mp[i * 3 + 2] = near ? -0.03 - rnd() * 0.25 : -0.3 - rnd() * 1.5;
    ma[i * 4] = rnd() * 6.28; ma[i * 4 + 1] = 0.4 + rnd() * 0.8; ma[i * 4 + 2] = rnd(); ma[i * 4 + 3] = (near ? 0.5 : 1) * (1 - fogAt(mp[i * 3 + 2]) * 0.85);
  }
  const moteGeo = own(new BufferGeometry());
  moteGeo.setAttribute('position', new Float32BufferAttribute(mp, 3));
  moteGeo.setAttribute('aSeed', new Float32BufferAttribute(ma, 4));
  const moteMat = wmat(new ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uScale: { value: 900 } },
    vertexShader: `uniform float uTime; uniform float uScale; attribute vec4 aSeed; varying float vA; varying float vWarm;
      void main(){
        vec3 p = position;
        float t = uTime * aSeed.y * 0.35 + aSeed.x;
        p += vec3(sin(t) * 0.03, sin(t * 0.7 + 1.3) * 0.04 + fract(uTime * 0.012 * aSeed.y + aSeed.z) * 0.08, cos(t * 0.8) * 0.03);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uScale * (0.0035 + 0.003 * aSeed.w) / max(0.05, -mv.z);
        vA = (0.45 + 0.55 * sin(uTime * 1.7 * aSeed.y + aSeed.x * 3.0)) * aSeed.w;
        vWarm = aSeed.z;
      }`,
    fragmentShader: `varying float vA; varying float vWarm;
      void main(){
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float k = smoothstep(0.5, 0.0, d);
        vec3 col = mix(vec3(0.55, 0.95, 1.0), vec3(1.0, 0.8, 0.45), step(0.45, vWarm));
        gl_FragColor = vec4(col * k * vA, k * vA);
      }`,
    transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false,
  }));
  const motes = new Points(moteGeo, moteMat);
  motes.renderOrder = GLOW_ORDER;
  motes.frustumCulled = false;
  root.add(motes);

  applyStencil();
  const crystalTint = new Color(1, 1, 1);
  const state = { level: 0, pools: 0, lanterns: lanterns.length, crystals: crystalSpots.length };

  const api = {
    root,
    triangles: rockGeo.index.count / 3 + crysGeo.attributes.position.count / 3 + 2 * glowSrc.length + 2 + MOTES + 12,
    draws: 7,
    get state() { return { ...state }; },
    // A new level: the crystals and the pool take on a little of the palette's accent.
    setLevel(levelIndex, accent) {
      state.level = levelIndex;
      crystalTint.setHex(accent).lerp(glowCol.setRGB(1, 1, 1), 0.7);
      crysMat.color.copy(crystalTint);
      pondMat.uniforms.uTint.value.setHex(0x40e0d0).lerp(glowCol.setHex(accent), 0.25);
    },
    // A socket's light on the rock face: (x, y) wall-local, colour, strength 0..~2, radius (m)
    setPool(i, x, y, hex, k, radius = 0.075) {
      if (i < 0 || i >= MAX_POOLS) return;
      poolU.value[i].set(x, y, k, radius);
      poolC.value[i].setHex(hex);
    },
    clearPools() { for (const p of poolU.value) p.z = 0; },
    update(dt, time) {
      applyStencil();
      pondMat.uniforms.uTime.value = time;
      moteMat.uniforms.uTime.value = time;
      for (let i = 0; i < glowSrc.length; i++) {
        const g = glowSrc[i];
        const fl = g.fl ? 0.82 + 0.12 * Math.sin(time * 9 + g.ph) + 0.06 * Math.sin(time * 23 + g.ph * 2) : 0.75 + 0.25 * Math.sin(time * 1.3 + g.ph);
        dummy.position.set(g.x, g.y, g.z);
        dummy.scale.setScalar(g.s * (0.92 + 0.08 * fl));
        dummy.updateMatrix();
        glows.setMatrixAt(i, dummy.matrix);
        glows.setColorAt(i, glowCol.copy(g.c).multiplyScalar(0.55 * fl));
      }
      glows.instanceMatrix.needsUpdate = true;
      if (glows.instanceColor) glows.instanceColor.needsUpdate = true;
    },
    dispose() {
      root.removeFromParent();
      glows.dispose();
      for (const d of disposables) d.dispose();
    },
  };
  api.update(0, 0);
  return api;
}
