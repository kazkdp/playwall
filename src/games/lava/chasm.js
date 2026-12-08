// Floor is Lava: the sunken volcanic pit under the real floor.
// How it works: an invisible mask shaped like the fissure, flat on the floor,
// sets this game's own stencil bit wherever it is seen; the pit walls (1.4 m of
// jagged obsidian) and the magma at the bottom only draw where that bit is
// set, so you look down through the carpet into the chasm. Furniture from the
// room scan is drawn first as invisible depth-only boxes, so the mask (and
// the pit) stop at a real sofa or table instead of painting over it.
// Stencil bit: 0x20. The brief suggested 0x02, but the wall's own masks use
// the low five bits (glass 1, reactor 2, portals 3..31, see
// src/play/glass-wall.js) and 64 for the unfold window; Sand Carve and
// Flumpkin use 0x80. 0x20 is free, and with write/func masks of 0x20 the pit
// never disturbs the wall's values.
import {
  Group, Mesh, InstancedMesh, BufferGeometry, BufferAttribute, Float32BufferAttribute, Shape, ShapeGeometry, PlaneGeometry,
  OctahedronGeometry, MeshBasicMaterial, ShaderMaterial, DoubleSide, AdditiveBlending, Matrix4, Color, Vector3, Quaternion,
  AlwaysStencilFunc, EqualStencilFunc, ReplaceStencilOp, KeepStencilOp,
} from '@iwsdk/core';
import { insidePoly } from './logic.js';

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

export const NOISE_GLSL = /* glsl */`
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 3; i++) { s += a * vnoise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
`;

const wallVert = /* glsl */`
varying vec3 vP;
void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const wallFrag = /* glsl */`
uniform float uT, uDepth, uHeat;
varying vec3 vP;
${NOISE_GLSL}
void main() {
  float h = clamp(-vP.y / uDepth, 0.0, 1.0);
  vec2 q = vec2((vP.x + vP.z) * 5.0, vP.y * 4.0);
  float n = fbm(q);
  float strata = 0.5 + 0.5 * sin(vP.y * 38.0 + n * 6.0);
  vec3 rock = vec3(0.045, 0.032, 0.04) * (0.55 + 0.9 * n) * (0.8 + 0.3 * strata);
  float vein = 1.0 - smoothstep(0.0, 0.035, abs(n - 0.52));
  float flick = 0.85 + 0.15 * sin(uT * 2.3 + vP.x * 4.0 + vP.z * 3.0);
  vec3 glow = vec3(1.0, 0.32, 0.05) * pow(h, 2.6) * 1.5 + vec3(1.0, 0.55, 0.12) * vein * (0.15 + 1.4 * pow(h, 1.4));
  gl_FragColor = vec4(rock + glow * flick * uHeat, 1.0);
}`;

const magmaVert = /* glsl */`
uniform float uT;
varying vec3 vP;
void main() {
  vec3 p = position;
  p.z += 0.025 * sin(p.x * 3.1 + uT * 0.9) * sin(p.y * 2.7 - uT * 0.7);
  vP = vec3(p.x, -p.z, p.y);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;
const magmaFrag = /* glsl */`
uniform float uT, uHeat;
varying vec3 vP;
${NOISE_GLSL}
void main() {
  vec2 p = vP.xz * 2.4;
  vec2 w = vec2(fbm(p + vec2(0.0, uT * 0.05)), fbm(p + vec2(5.2, 1.3) - uT * 0.04));
  float n = fbm(p + 2.2 * w + vec2(uT * 0.03, 0.0));
  float crust = smoothstep(0.44, 0.56, n);
  float edge = 1.0 - smoothstep(0.0, 0.05, abs(n - 0.47));
  float pulse = 0.85 + 0.15 * sin(uT * 1.7 + n * 9.0);
  vec3 hot = mix(vec3(1.0, 0.22, 0.02), vec3(1.0, 0.86, 0.35), smoothstep(0.42, 0.15, n)) * 1.6 * pulse;
  vec3 plate = vec3(0.07, 0.035, 0.03) * (0.7 + 0.6 * fbm(p * 3.0));
  vec3 col = mix(hot, plate, crust) + vec3(1.0, 0.5, 0.08) * edge * 0.9 * pulse;
  gl_FragColor = vec4(col * uHeat, 1.0);
}`;

const rimVert = /* glsl */`
attribute float aU;
varying float vU; varying vec3 vP;
void main() { vU = aU; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const rimFrag = /* glsl */`
uniform float uT, uHeat;
varying float vU; varying vec3 vP;
${NOISE_GLSL}
void main() {
  float n = vnoise(vP.xz * 22.0), n2 = vnoise(vP.xz * 7.0 + 3.0);
  // rock lip: dark basalt with glowing cracks, hot at the pit's edge
  float crack = 1.0 - smoothstep(0.0, 0.08, abs(n - 0.5));
  vec3 rock = vec3(0.07, 0.05, 0.05) * (0.6 + 0.8 * n2);
  vec3 hot = vec3(1.0, 0.42, 0.06) * (1.0 - smoothstep(0.0, 0.45, vU)) * 1.6;
  vec3 col = rock + hot + vec3(1.0, 0.55, 0.1) * crack * (1.0 - vU) * 1.2;
  float a = 1.0 - smoothstep(0.55 + 0.35 * n2, 1.0, vU);
  gl_FragColor = vec4(col * (0.85 + 0.15 * sin(uT * 2.0 + vP.x * 5.0)) * uHeat, a);
}`;

const outward = (poly, i) => {
  const a = poly[(i - 1 + poly.length) % poly.length], b = poly[(i + 1) % poly.length];
  // counter-clockwise outline (x, z): outward normal of the tangent
  const tx = b.x - a.x, tz = b.z - a.z, l = Math.hypot(tx, tz) || 1;
  return { x: tz / l, z: -tx / l };
};
function signedArea(poly) { let s = 0; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) s += (poly[j].x * poly[i].z - poly[i].x * poly[j].z); return s / 2; }

// parent: the floor group (y = 0 is the real floor, wall frame); poly: outline
// [{x,z}]; furniture: [{x0,x1,z0,z1,y1}] footprints with height.
export function createChasm({ parent, poly, furniture = [], depth = PIT_DEPTH }) {
  const group = new Group(); parent.add(group);
  const disposables = [];
  const keep = (...xs) => { disposables.push(...xs); return xs[0]; };
  // the outline turning the right way for the normals
  const P = signedArea(poly) < 0 ? poly.slice().reverse() : poly.slice();
  const N = P.length;
  const sign = signedArea(poly) < 0 ? -1 : 1;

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
  const uniforms = { uT: { value: 0 }, uDepth: { value: depth }, uHeat: { value: 1 } };
  const wallMat = keep(inPit(new ShaderMaterial({ vertexShader: wallVert, fragmentShader: wallFrag, uniforms, side: DoubleSide })));
  const walls = new Mesh(wallGeo, wallMat); walls.renderOrder = ORDER.pit; walls.frustumCulled = false; group.add(walls);

  // ---- magma at the bottom ----
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const p of P) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
  const mw = x1 - x0 + 0.6, md = z1 - z0 + 0.6;
  const magmaGeo = keep(new PlaneGeometry(mw, md, 36, 30));
  const magmaMat = keep(inPit(new ShaderMaterial({ vertexShader: magmaVert, fragmentShader: magmaFrag, uniforms })));
  const magma = new Mesh(magmaGeo, magmaMat);
  magma.rotation.x = -Math.PI / 2; magma.position.set((x0 + x1) / 2, -depth, (z0 + z1) / 2); magma.renderOrder = ORDER.pit; group.add(magma);

  // ---- the rocky glowing lip on the floor round the hole ----
  const rpos = [], ru = [], ridx = [];
  for (let i = 0; i <= N; i++) {
    const p = P[i % N], o = outward(P, i % N);
    const w = 0.07 + 0.06 * (0.5 + 0.5 * Math.sin(i * 1.3)) + 0.04 * ((i * 7919) % 13) / 13;
    rpos.push(p.x - o.x * 0.012, 0.004, p.z - o.z * 0.012, p.x + o.x * w, 0.004, p.z + o.z * w);
    ru.push(0, 1);
    if (i < N) { const a = i * 2; ridx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const rimGeo = keep(new BufferGeometry()); rimGeo.setAttribute('position', new Float32BufferAttribute(rpos, 3)); rimGeo.setAttribute('aU', new Float32BufferAttribute(ru, 1)); rimGeo.setIndex(ridx);
  const rimMat = keep(new ShaderMaterial({ vertexShader: rimVert, fragmentShader: rimFrag, uniforms, transparent: true, depthWrite: false, side: DoubleSide }));
  const rim = new Mesh(rimGeo, rimMat); rim.renderOrder = 2; group.add(rim);

  // ---- embers drifting up out of the chasm (one instanced pool) ----
  const EMBERS = 140;
  const emberGeo = keep(new OctahedronGeometry(1, 0));
  const emberMat = keep(new MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
  const embers = new InstancedMesh(emberGeo, emberMat, EMBERS); embers.frustumCulled = false; embers.renderOrder = 3;
  const E = new Float32Array(EMBERS * 6); // x, y, z, speed, size, phase
  const _c = new Color(), _m = new Matrix4(), _q = new Quaternion(), _s = new Vector3(), _p = new Vector3();
  const spawnEmber = (i, anyY) => {
    let x = 0, z = 0;
    for (let k = 0; k < 12; k++) { x = x0 + Math.random() * (x1 - x0); z = z0 + Math.random() * (z1 - z0); if (insidePoly(x, z, P)) break; }
    E[i * 6] = x; E[i * 6 + 1] = anyY ? Math.random() * 2.2 : -0.05; E[i * 6 + 2] = z;
    E[i * 6 + 3] = 0.12 + Math.random() * 0.22; E[i * 6 + 4] = 0.004 + Math.random() * 0.007; E[i * 6 + 5] = Math.random() * 6.28;
    embers.setColorAt(i, _c.setHSL(0.03 + Math.random() * 0.08, 1, 0.5 + Math.random() * 0.15));
  };
  for (let i = 0; i < EMBERS; i++) spawnEmber(i, true);
  group.add(embers);
  let heatK = 1;

  return {
    group, poly: P, sign,
    // heat: 1 normal; lower for a moment when the core is cooled (frost blast)
    setHeat(k) { heatK = k; },
    update(dt, t) {
      uniforms.uT.value = t;
      uniforms.uHeat.value += (heatK - uniforms.uHeat.value) * Math.min(1, dt * 3);
      let rc = false;
      for (let i = 0; i < EMBERS; i++) {
        const o = i * 6;
        E[o + 1] += E[o + 3] * dt;
        const y = E[o + 1];
        if (y > 2.4) { spawnEmber(i, false); rc = true; continue; }
        _p.set(E[o] + Math.sin(t * 0.8 + E[o + 5]) * 0.05 * y, y, E[o + 2] + Math.cos(t * 0.7 + E[o + 5]) * 0.05 * y);
        const life = Math.max(0, 1 - y / 2.4), tw = 0.7 + 0.3 * Math.sin(t * 9 + E[o + 5]);
        _s.setScalar(E[o + 4] * life * tw + 1e-4);
        embers.setMatrixAt(i, _m.compose(_p, _q, _s));
      }
      embers.instanceMatrix.needsUpdate = true;
      if (rc && embers.instanceColor) embers.instanceColor.needsUpdate = true;
    },
    dispose() {
      group.removeFromParent();
      embers.dispose();
      for (const d of disposables) d.dispose?.();
    },
  };
}
