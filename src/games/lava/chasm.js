// Floor is Lava: the sunken pit under the real floor, one for all five worlds.
// How it works: an invisible mask shaped like the fissure, flat on the floor,
// sets this game's own stencil bit wherever it is seen; the pit walls and the
// world's floor at the bottom only draw where that bit is set, so you look
// down through the carpet into the chasm. Furniture from the room scan is
// drawn first as invisible depth-only boxes, so the mask (and the pit) stop at
// a real sofa or table instead of painting over it.
// Stencil bit: 0x20. The brief suggested 0x02, but the wall's own masks use
// the low five bits (glass 1, reactor 2, portals 3..31, see
// src/play/glass-wall.js) and 64 for the unfold window; the wall window of
// this game uses 0x80 (wall.js). 0x20 is free, and with write/func masks of
// 0x20 the pit never disturbs the wall's values.
// Worlds: every world's pit-floor material, life (mantas, planets) and colours
// are built here at the start; setWorld() only flips visibility and uniform
// colours, so a world shift costs well under a millisecond. 'void' worlds
// (space) hide the pit walls and the rocky lip and show a sleek bevel instead.
import {
  Group, Mesh, InstancedMesh, BufferGeometry, BufferAttribute, Float32BufferAttribute, Shape, ShapeGeometry, PlaneGeometry,
  OctahedronGeometry, SphereGeometry, MeshBasicMaterial, ShaderMaterial, DoubleSide, AdditiveBlending, Matrix4, Color, Vector3, Quaternion,
  AlwaysStencilFunc, EqualStencilFunc, ReplaceStencilOp, KeepStencilOp,
} from '@iwsdk/core';
import { insidePoly } from './logic.js';
import { NOISE } from './worlds/common.js';

export const LAVA_BIT = 0x20;
export const PIT_DEPTH = 1.4;
// draw order (opaque list): furniture depth, then the mask, then the pit
export const ORDER = { furniture: -48, mask: -46, pit: -44 };

// make a material draw only inside the pit
export function inPit(m) {
  m.stencilWrite = true; m.stencilRef = LAVA_BIT; m.stencilFunc = EqualStencilFunc;
  m.stencilFuncMask = LAVA_BIT; m.stencilWriteMask = 0;
  m.stencilFail = m.stencilZFail = m.stencilZPass = KeepStencilOp;
  return m;
}

// pit walls: rock strata (cavern) or knobbly coral (reef), veins and a glow
// from below in the world's colours. One shader; the style is a uniform mix.
const wallVert = /* glsl */`
varying vec3 vP;
void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const wallFrag = /* glsl */`
uniform float uT, uDepth, uHeat, uReef;
uniform vec3 uRock, uVein, uUnder;
varying vec3 vP;
${NOISE}
void main() {
  float h = clamp(-vP.y / uDepth, 0.0, 1.0);
  vec2 q = vec2((vP.x + vP.z) * 5.0, vP.y * 4.0);
  float n = fbm(q);
  float strata = mix(0.5 + 0.5 * sin(vP.y * 38.0 + n * 6.0), 1.0 - cells(q * 1.6), uReef);
  vec3 rock = uRock * (0.55 + 0.9 * n) * (0.75 + 0.45 * strata) + uRock * 0.4;
  float vein = 1.0 - smoothstep(0.0, 0.035, abs(n - 0.52));
  float flick = 0.85 + 0.15 * sin(uT * 2.3 + vP.x * 4.0 + vP.z * 3.0);
  vec3 glow = uUnder * pow(h, 2.6) * 1.4 + uVein * vein * (0.15 + 1.3 * pow(h, 1.4));
  gl_FragColor = vec4(rock + glow * flick * uHeat, 1.0);
}`;

// the lip on the real floor round the hole: rocky and lumpy, or a sleek bevel
const lipVert = /* glsl */`
attribute float aU;
varying float vU; varying vec3 vP;
void main() { vU = aU; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const lipFrag = /* glsl */`
uniform float uT, uHeat, uSleek;
uniform vec3 uLip, uLipGlow;
varying float vU; varying vec3 vP;
${NOISE}
void main() {
  float n = vnoise(vP.xz * 22.0), n2 = vnoise(vP.xz * 7.0 + 3.0);
  float crack = (1.0 - smoothstep(0.0, 0.08, abs(n - 0.5))) * (1.0 - uSleek);
  vec3 rock = uLip * mix(0.6 + 0.8 * n2, 1.0, uSleek) * (0.7 + 0.5 * smoothstep(0.0, 0.5, vU));
  float edge = 1.0 - smoothstep(0.0, mix(0.45, 0.12, uSleek), vU);
  vec3 col = rock + uLipGlow * edge * mix(1.4, 1.1, uSleek) + uLipGlow * crack * (1.0 - vU) * 1.1;
  float a = 1.0 - smoothstep(mix(0.55 + 0.35 * n2, 0.8, uSleek), 1.0, vU);
  gl_FragColor = vec4(col * (0.85 + 0.15 * sin(uT * 2.0 + vP.x * 5.0)) * uHeat, a);
}`;

const outward = (poly, i) => {
  const a = poly[(i - 1 + poly.length) % poly.length], b = poly[(i + 1) % poly.length];
  // counter-clockwise outline (x, z): outward normal of the tangent
  const tx = b.x - a.x, tz = b.z - a.z, l = Math.hypot(tx, tz) || 1;
  return { x: tz / l, z: -tx / l };
};
function signedArea(poly) { let s = 0; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) s += (poly[j].x * poly[i].z - poly[i].x * poly[j].z); return s / 2; }

// A strip round the outline. rows: [[outward offset, height], ...] from the
// pit's edge outwards; jag adds a lumpy height per point (rocky lips).
function lipGeometry(P, rows, jag) {
  const N = P.length, pos = [], u = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const p = P[i % N], o = outward(P, i % N);
    const lump = 0.5 + 0.5 * Math.sin(i * 1.3) * Math.sin(i * 0.37 + 1.1), wid = 1 + 0.6 * lump * jag;
    rows.forEach(([off, y], r) => {
      const w = off > 0 ? off * wid : off;
      const yy = y * (1 + jag * (lump - 0.3) * (r === 1 || r === 2 ? 1.6 : 0));
      pos.push(p.x + o.x * w, yy, p.z + o.z * w); u.push(r / (rows.length - 1));
    });
  }
  const R = rows.length;
  for (let i = 0; i < N; i++) for (let r = 0; r < R - 1; r++) {
    const a = i * R + r, b = a + 1, c = a + R, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('aU', new Float32BufferAttribute(u, 1)); g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// parent: the floor group (y = 0 is the real floor, wall frame); poly: outline
// [{x,z}]; furniture: [{x0,x1,z0,z1,y1}] footprints with height; worlds: the
// world plug-ins (worlds/index.js).
export function createChasm({ parent, poly, furniture = [], worlds, depth = PIT_DEPTH }) {
  const group = new Group(); parent.add(group);
  const disposables = [];
  const keep = (...xs) => { disposables.push(...xs); return xs[0]; };
  // the outline turning the right way for the normals
  const P = signedArea(poly) < 0 ? poly.slice().reverse() : poly.slice();
  const N = P.length;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const p of P) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
  const box = { x0, x1, z0, z1 };

  // ---- furniture: depth only, drawn first ----
  if (furniture.length) {
    const pos = [], idx = [];
    for (const f of furniture) {
      const b = pos.length / 3, y1 = f.y1 ?? 0.8;
      for (const [x, y, z] of [[f.x0, 0, f.z0], [f.x1, 0, f.z0], [f.x1, 0, f.z1], [f.x0, 0, f.z1], [f.x0, y1, f.z0], [f.x1, y1, f.z0], [f.x1, y1, f.z1], [f.x0, y1, f.z1]]) pos.push(x, y, z);
      for (const q of [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]) idx.push(b + q[0], b + q[1], b + q[2], b + q[0], b + q[2], b + q[3]);
    }
    const g = keep(new BufferGeometry()); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const m = keep(new MeshBasicMaterial({ colorWrite: false, depthWrite: true, side: DoubleSide }));
    const mesh = new Mesh(g, m); mesh.renderOrder = ORDER.furniture; group.add(mesh);
  }

  // ---- the mask: the fissure's shape on the floor ----
  const shape = new Shape(P.map(p => ({ x: p.x, y: -p.z })));
  const maskGeo = keep(new ShapeGeometry(shape)); maskGeo.rotateX(-Math.PI / 2);
  const maskMat = keep(new MeshBasicMaterial({
    colorWrite: false, depthWrite: false, depthTest: true, side: DoubleSide,
    stencilWrite: true, stencilRef: LAVA_BIT, stencilWriteMask: LAVA_BIT, stencilFuncMask: LAVA_BIT, stencilFunc: AlwaysStencilFunc,
    stencilFail: KeepStencilOp, stencilZFail: KeepStencilOp, stencilZPass: ReplaceStencilOp,
  }));
  const mask = new Mesh(maskGeo, maskMat); mask.position.y = 0.002; mask.renderOrder = ORDER.mask; group.add(mask);

  // ---- shared uniforms (every world's floor reads uT and uHeat) ----
  const uniforms = {
    uT: { value: 0 }, uDepth: { value: depth }, uHeat: { value: 1 }, uReef: { value: 0 }, uSleek: { value: 0 },
    uRock: { value: new Color() }, uVein: { value: new Color() }, uUnder: { value: new Color() },
    uLip: { value: new Color() }, uLipGlow: { value: new Color() },
  };

  // ---- pit walls: rings going down, jagged, widening a little ----
  const rings = [0, 0.06, 0.18, 0.38, 0.62, 0.9, 1.18, depth + 0.08];
  const wpos = new Float32Array((N + 1) * rings.length * 3);
  for (let r = 0; r < rings.length; r++) for (let i = 0; i <= N; i++) {
    const p = P[i % N], o = outward(P, i % N);
    const jit = r === 0 ? 0 : (Math.sin(i * 1.7 + r * 2.3) * 0.5 + Math.sin(i * 0.43 + r) * 0.5) * 0.07 + 0.05 * r / rings.length;
    const k = ((r * (N + 1)) + i) * 3;
    wpos[k] = p.x + o.x * jit; wpos[k + 1] = -rings[r] + (r && r < rings.length - 1 ? Math.sin(i * 2.1 + r) * 0.03 : 0); wpos[k + 2] = p.z + o.z * jit;
  }
  const widx = [];
  for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < N; i++) {
    const a = r * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1;
    widx.push(a, c, b, b, c, d);
  }
  const wallGeo = keep(new BufferGeometry()); wallGeo.setAttribute('position', new BufferAttribute(wpos, 3)); wallGeo.setIndex(widx);
  const wallMat = keep(inPit(new ShaderMaterial({ vertexShader: wallVert, fragmentShader: wallFrag, uniforms, side: DoubleSide })));
  const walls = new Mesh(wallGeo, wallMat); walls.renderOrder = ORDER.pit; walls.frustumCulled = false; group.add(walls);

  // ---- the world's floor at the bottom: one plane, one material per world ----
  const fw = x1 - x0 + 0.8, fd = z1 - z0 + 0.8;
  const floorGeo = keep(new PlaneGeometry(fw, fd, 1, 1)); floorGeo.rotateX(-Math.PI / 2);
  const floors = worlds.map(w => {
    const m = keep(inPit(w.createPitMaterial(uniforms)));
    const mesh = new Mesh(floorGeo, m);
    mesh.position.set((x0 + x1) / 2, -depth, (z0 + z1) / 2); mesh.renderOrder = ORDER.pit; mesh.frustumCulled = false; mesh.visible = false;
    group.add(mesh);
    return mesh;
  });

  // ---- the lip on the floor round the hole (rocky, or a sleek bevel) ----
  const lipMat = keep(new ShaderMaterial({ vertexShader: lipVert, fragmentShader: lipFrag, uniforms, transparent: true, depthWrite: false, side: DoubleSide }));
  const rocky = new Mesh(keep(lipGeometry(P, [[-0.012, 0.004], [0.03, 0.02], [0.08, 0.016], [0.15, 0.002]], 1)), lipMat);
  const bevel = new Mesh(keep(lipGeometry(P, [[-0.006, 0.012], [0.012, 0.01], [0.05, 0.002]], 0)), lipMat);
  rocky.renderOrder = bevel.renderOrder = 2;
  group.add(rocky, bevel);

  // ---- life under the floor (mantas, planets): built now, shown per world ----
  const lives = worlds.map(w => {
    const L = w.ambientConfig.createLife?.(group, inPit, box) ?? null;
    if (L) L.object.visible = false;
    return L;
  });

  // ---- rising particles (embers, bubbles, stardust, spores, snow) ----
  const RISE = 140;
  const riseGeo = keep(new OctahedronGeometry(1, 0));
  const riseMat = keep(new MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
  const rise = new InstancedMesh(riseGeo, riseMat, RISE); rise.frustumCulled = false; rise.renderOrder = 3;
  const E = new Float32Array(RISE * 6); // x, y, z, speed, size, phase
  const _c = new Color(), _c2 = new Color(), _m = new Matrix4(), _q = new Quaternion(), _s = new Vector3(), _p = new Vector3();
  let cfg = worlds[0].ambientConfig;
  const randIn = (r) => r[0] + Math.random() * (r[1] - r[0]);
  const spawnRise = (i, anyY) => {
    let x = 0, z = 0;
    for (let k = 0; k < 12; k++) { x = x0 + Math.random() * (x1 - x0); z = z0 + Math.random() * (z1 - z0); if (insidePoly(x, z, P)) break; }
    const R = cfg.rise;
    E[i * 6] = x; E[i * 6 + 1] = anyY ? Math.random() * R.top : -0.05; E[i * 6 + 2] = z;
    E[i * 6 + 3] = randIn(R.speed); E[i * 6 + 4] = randIn(R.size); E[i * 6 + 5] = Math.random() * 6.28;
    rise.setColorAt(i, _c.set(R.color).lerp(_c2.set(R.color2), Math.random()));
  };
  group.add(rise);

  // ---- soft wisps (heat haze, mist, nebula puffs) ----
  const WISPS = 24;
  const wispGeo = keep(new SphereGeometry(1, 10, 8));
  // soft puffs: bright in the middle, fading to nothing at the edge
  const wispMat = keep(new ShaderMaterial({
    transparent: true, blending: AdditiveBlending, depthWrite: false,
    uniforms: { uColor: { value: new Color() }, uOpacity: { value: 0.06 } },
    vertexShader: `varying float vF; varying vec3 vC;
      void main() {
        vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        vec3 n = normalize(normalMatrix * mat3(instanceMatrix) * normal);
        vF = pow(abs(dot(n, normalize(-mv.xyz))), 2.5);
        vC = vec3(1.0);
        #ifdef USE_INSTANCING_COLOR
        vC = instanceColor;
        #endif
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform vec3 uColor; uniform float uOpacity; varying float vF; varying vec3 vC;
      void main() { gl_FragColor = vec4(uColor * vC * vF * uOpacity * 2.0, 1.0); }`,
  }));
  const wisps = new InstancedMesh(wispGeo, wispMat, WISPS); wisps.frustumCulled = false; wisps.renderOrder = 3;
  const Wd = new Float32Array(WISPS * 6);
  const spawnWisp = (i, anyY) => {
    const W = cfg.wisp;
    let x = 0, z = 0;
    for (let k = 0; k < 12; k++) { x = x0 + Math.random() * (x1 - x0); z = z0 + Math.random() * (z1 - z0); if (insidePoly(x, z, P)) break; }
    Wd[i * 6] = x; Wd[i * 6 + 1] = anyY ? Math.random() * 1.2 : -0.1; Wd[i * 6 + 2] = z;
    Wd[i * 6 + 3] = randIn(W.speed); Wd[i * 6 + 4] = randIn(W.size); Wd[i * 6 + 5] = Math.random() * 6.28;
  };
  for (let i = 0; i < WISPS; i++) wisps.setColorAt(i, _c.set(0xffffff));
  group.add(wisps);

  let heatK = 1, cur = -1, warm = 3;

  function setWorld(i) {
    cur = i;
    const w = worlds[i], pal = w.palette, sleek = w.pitWallStyle === 'void';
    // open space has no walls: its floor reaches far past the hole's edges
    floors.forEach((f, k) => { f.visible = k === i; const sc = worlds[k].pitWallStyle === 'void' ? 8 : 1; f.scale.set(sc, 1, sc); });
    walls.visible = !sleek; rocky.visible = !sleek; bevel.visible = sleek;
    uniforms.uReef.value = w.pitWallStyle === 'reef' ? 1 : 0; uniforms.uSleek.value = sleek ? 1 : 0;
    uniforms.uRock.value.set(pal.wallRock); uniforms.uVein.value.set(pal.wallVein); uniforms.uUnder.value.set(pal.pitUnderlight);
    uniforms.uLip.value.set(pal.lip); uniforms.uLipGlow.value.set(pal.lipGlow);
    lives.forEach((L, k) => { if (L) L.object.visible = k === i; });
    cfg = w.ambientConfig;
    for (let k = 0; k < RISE; k++) spawnRise(k, true);
    for (let k = 0; k < WISPS; k++) spawnWisp(k, true);
    wispMat.uniforms.uColor.value.set(cfg.wisp.color); wispMat.uniforms.uOpacity.value = cfg.wisp.opacity;
    if (rise.instanceColor) rise.instanceColor.needsUpdate = true;
  }
  setWorld(0);

  return {
    group, poly: P, box,
    setWorld,
    get world() { return cur; },
    // heat: 1 normal; lower for a moment when the core is cooled
    setHeat(k) { heatK = k; },
    update(dt, t) {
      uniforms.uT.value = t;
      uniforms.uHeat.value += (heatK - uniforms.uHeat.value) * Math.min(1, dt * 3);
      // warm-up: the first frames draw every world's floor (tiny) so all
      // their shaders compile now, not at the first world shift
      if (warm > 0) {
        warm--;
        floors.forEach((f, k) => { if (k !== cur) { f.visible = warm > 0; f.scale.setScalar(1e-4); } });
        lives.forEach((L, k) => { if (L && k !== cur) L.object.visible = warm > 0; });
      }
      const L = lives[cur]; if (L && L.object.visible) L.update(dt, t);
      const R = cfg.rise, sw = R.swirl ?? 0.05;
      let rc = false;
      for (let i = 0; i < RISE; i++) {
        const o = i * 6;
        E[o + 1] += E[o + 3] * dt;
        const y = E[o + 1];
        if (y > R.top) { spawnRise(i, false); rc = true; continue; }
        _p.set(E[o] + Math.sin(t * 0.8 + E[o + 5]) * sw * y, y, E[o + 2] + Math.cos(t * 0.7 + E[o + 5]) * sw * y);
        const life = Math.max(0, 1 - y / R.top), tw = 0.7 + 0.3 * Math.sin(t * 9 + E[o + 5]);
        _s.setScalar(E[o + 4] * life * tw + 1e-4);
        rise.setMatrixAt(i, _m.compose(_p, _q, _s));
      }
      rise.instanceMatrix.needsUpdate = true;
      if (rc && rise.instanceColor) rise.instanceColor.needsUpdate = true;
      for (let i = 0; i < WISPS; i++) {
        const o = i * 6;
        Wd[o + 1] += Wd[o + 3] * dt;
        const y = Wd[o + 1];
        if (y > 1.3) { spawnWisp(i, false); continue; }
        const k = Math.sin(Math.min(1, (y + 0.1) / 1.4) * Math.PI);
        _p.set(Wd[o] + Math.sin(t * 0.3 + Wd[o + 5]) * 0.15, y, Wd[o + 2] + Math.cos(t * 0.25 + Wd[o + 5]) * 0.15);
        _s.set(Wd[o + 4] * (0.6 + 0.6 * k), Wd[o + 4] * (0.4 + 0.4 * k), Wd[o + 4] * (0.6 + 0.6 * k));
        wisps.setMatrixAt(i, _m.compose(_p, _q, _s));
        wisps.setColorAt(i, _c.setScalar(k));
      }
      wisps.instanceMatrix.needsUpdate = true; if (wisps.instanceColor) wisps.instanceColor.needsUpdate = true;
    },
    dispose() {
      group.removeFromParent();
      for (const L of lives) L?.dispose();
      rise.dispose(); wisps.dispose();
      for (const d of disposables) d.dispose?.();
    },
  };
}
