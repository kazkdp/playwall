// Slingshot Smash gem stars: the targets (Kas 2026-12-10 21:51: "replace them with a very clear glowing
// gem star. When things fall you collect the stars and that's the game. Falls should destroy the stars").
// - createGemGeometry(): a star-cut crystal standing on two of its points (table, crown, girdle,
//   pavilion facets), origin at the bottom centre like the kit models; createCrystalMaterial(): its
//   self-lit jewel shader (amber heart, shifting gold facets, glints, twinkles).
// - createGems(): each gem's visual rides its physics proxy through the fort-kit prop layer (one
//   InstancedMesh). It sways and bobs gently so it catches the light, and a soft additive halo (one
//   InstancedMesh) makes it read from across the room. The game collects a gem when it falls, tips over
//   or takes a real hit (game.js), with a sparkle burst and a chime.
import {
  BufferGeometry, Float32BufferAttribute, InstancedMesh, SphereGeometry, ShaderMaterial, AdditiveBlending,
  DynamicDrawUsage, Matrix4, Vector3, Quaternion,
} from '@iwsdk/core';
import { GEM, KIT } from './fort-config.js';

/**
 * Star-cut crystal (Kas 2026-12-11: "like a gem that's high quality and glowing, that you almost want to
 * grab"): a 5-point star cut like a jewel, height h (model metres), bottom points at y = 0, facing +Z.
 * Front: a flat star TABLE, a CROWN band of facets down to the girdle; a thin GIRDLE edge; behind, a
 * PAVILION of facets meeting in a point (the culet). Non-indexed with flat normals (every facet catches
 * the light on its own) and a per-facet random `facet` value the crystal shader uses for its sparkle. 60 tris.
 */
export function createGemGeometry(h = KIT.gem.size[1]) {
  const n = GEM.points;
  const R = h / (1 + Math.sin((3 * Math.PI) / 10)); // top point at h, the two feet at 0
  const r = R * (GEM.inner / GEM.outer);
  const cy = h - R;
  const D = h * GEM.depth * 0.5;
  const gz = D * 0.22;       // girdle half-thickness
  const table = 0.4;         // table star size (of the outline)
  const star = (scale, z) => {
    const out = [];
    for (let k = 0; k < n * 2; k++) {
      const a = Math.PI / 2 + (k * Math.PI) / n;
      const rr = (k % 2 ? r : R) * scale;
      out.push([Math.cos(a) * rr, cy + Math.sin(a) * rr, z]);
    }
    return out;
  };
  const T = star(table, D);
  const GF = star(1, gz);
  const GB = star(1, -gz);
  const top = [0, cy, D];
  const culet = [0, cy, -D * 1.25];
  const pos = []; const facet = [];
  let seed = 11;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const tri = (a, b, c, f = rnd()) => {
    // keep every face pointing out of the gem
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const mx = (a[0] + b[0] + c[0]) / 3, my = (a[1] + b[1] + c[1]) / 3 - cy, mz = (a[2] + b[2] + c[2]) / 3;
    if (nx * mx + ny * my + nz * mz < 0) pos.push(...a, ...c, ...b); else pos.push(...a, ...b, ...c);
    facet.push(f, f, f);
  };
  const m = n * 2;
  const tableF = rnd();
  for (let k = 0; k < m; k++) {
    const k1 = (k + 1) % m;
    tri(top, T[k], T[k1], tableF);                        // table
    const fc = rnd();
    tri(T[k], GF[k], GF[k1], fc); tri(T[k], GF[k1], T[k1], fc); // crown
    const fg = rnd();
    tri(GF[k], GB[k], GB[k1], fg); tri(GF[k], GB[k1], GF[k1], fg); // girdle
    tri(GB[k], culet, GB[k1]);                            // pavilion
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('facet', new Float32BufferAttribute(facet, 1));
  geo.setAttribute('uv', new Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

const CRYSTAL_VERT = /* glsl */`
  attribute float facet;
  varying vec3 vN;
  varying vec3 vV;
  varying float vFacet;
  varying vec3 vTint;
  void main() {
    vec4 p = vec4(position, 1.0);
    vec3 n = normal;
    #ifdef USE_INSTANCING
      p = instanceMatrix * p;
      n = mat3(instanceMatrix) * n;
    #endif
    vTint = vec3(1.0);
    #ifdef USE_INSTANCING_COLOR
      vTint = instanceColor;
    #endif
    vec4 mv = modelViewMatrix * p;
    vN = normalize(normalMatrix * n);
    vV = normalize(-mv.xyz);
    vFacet = facet;
    gl_Position = projectionMatrix * mv;
  }
`;
// A self-lit crystal: a deep amber heart, gold facets that shift light / dark as the gem turns (fake
// refraction), a white key glint, a bright gold rim and facets that twinkle now and then.
const CRYSTAL_FRAG = /* glsl */`
  uniform float uTime;
  varying vec3 vN;
  varying vec3 vV;
  varying float vFacet;
  varying vec3 vTint;
  void main() {
    vec3 N = normalize(vN);
    if (!gl_FrontFacing) N = -N;
    vec3 V = normalize(vV);
    float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
    float fres = pow(1.0 - ndv, 2.2);
    // facet mosaic: each facet bends the light differently, and it moves as the gem sways
    float mosaic = 0.5 + 0.5 * sin(dot(N, vec3(5.3, 7.1, 3.7)) + vFacet * 6.2831 + uTime * 0.35);
    vec3 deep = vec3(0.95, 0.42, 0.05);
    vec3 gold = vec3(1.0, 0.80, 0.26);
    vec3 pale = vec3(1.0, 0.97, 0.78);
    vec3 col = mix(deep, gold, smoothstep(0.15, 0.95, mosaic));
    // inner glow from the heart of the gem (brightest face-on)
    col += vec3(1.0, 0.62, 0.18) * pow(ndv, 3.0) * 0.45;
    // key glint (upper left, in view space) and a softer fill from the right
    vec3 L1 = normalize(vec3(-0.45, 0.75, 0.55));
    vec3 L2 = normalize(vec3(0.7, 0.2, 0.6));
    vec3 Rf = reflect(-V, N);
    col += pale * pow(max(dot(Rf, L1), 0.0), 48.0) * 1.6;
    col += pale * pow(max(dot(Rf, L2), 0.0), 20.0) * 0.35;
    // bright gold rim
    col += gold * fres * 0.9;
    // a facet twinkles now and then
    float tw = pow(max(0.0, sin(uTime * 2.3 + vFacet * 53.0)), 40.0);
    col += pale * tw * 1.4;
    col *= vTint;
    gl_FragColor = vec4(col, 1.0);
  }
`;

/** the crystal material for the gem prop layer (instanced; instance colour = the shade / excite tint) */
export function createCrystalMaterial() {
  return new ShaderMaterial({
    vertexShader: CRYSTAL_VERT, fragmentShader: CRYSTAL_FRAG,
    uniforms: { uTime: { value: 0 } },
  });
}

const HALO_VERT = /* glsl */`
  varying float vF;
  void main() {
    vec4 p = vec4(position, 1.0);
    vec3 n = normal;
    #ifdef USE_INSTANCING
      p = instanceMatrix * p;
      n = mat3(instanceMatrix) * n;
    #endif
    vec4 mv = modelViewMatrix * p;
    vF = abs(dot(normalize(normalMatrix * n), normalize(-mv.xyz)));
    gl_Position = projectionMatrix * mv;
  }
`;
const HALO_FRAG = /* glsl */`
  uniform float uPulse;
  varying float vF;
  void main() {
    float a = pow(vF, 2.6) * 0.5 * uPulse;
    gl_FragColor = vec4(vec3(1.0, 0.82, 0.32) * a, a);
  }
`;

const _m = new Matrix4();
const _q = new Quaternion();
const _p = new Vector3();
const _s = new Vector3();
const _y = new Vector3(0, 1, 0);
const _z = new Vector3(0, 0, 1);
const _q2 = new Quaternion();

export function createGems({ layer, parent, applyStencil, renderOrder = 0, capacity = 12, crystal = null }) {
  const gems = [];
  const haloGeo = new SphereGeometry(1, 14, 10);
  const haloMat = applyStencil(new ShaderMaterial({
    vertexShader: HALO_VERT, fragmentShader: HALO_FRAG, uniforms: { uPulse: { value: 1 } },
    transparent: true, depthWrite: false, blending: AdditiveBlending,
  }));
  const halos = new InstancedMesh(haloGeo, haloMat, capacity);
  halos.instanceMatrix.setUsage(DynamicDrawUsage);
  halos.count = 0;
  halos.frustumCulled = false;
  halos.renderOrder = renderOrder + 2;
  parent.add(halos);
  const height = KIT.gem.size[1] * KIT.gem.s;

  /** handle: the gem's prop-layer handle (its proxy is the physics body's visual). phase 0..1 */
  function add(handle, phase = 0) {
    handle.extra = new Matrix4();
    const g = { handle, phase: phase * 6.28, removed: false, excite: 0 };
    gems.push(g);
    return g;
  }

  function remove(g) {
    if (!g || g.removed) return;
    g.removed = true;
    g.handle.removed = true;
  }

  /** the gem's support is moving: it trembles and glows brighter for a moment ("about to fall") */
  function excite(g, k) {
    if (g && !g.removed) g.excite = Math.min(1, Math.max(g.excite, k));
  }

  function update(dt, time) {
    let n = 0;
    for (let i = 0; i < gems.length; i++) {
      const g = gems[i];
      if (g.removed) continue;
      g.excite = Math.max(0, g.excite - dt * 1.6);
      const e = g.excite;
      // a slow sway round the upright axis (glints) and a tiny bob, both visual only; excited: a quick
      // nervous tremble and a hop
      const sway = Math.sin(time * 1.25 + g.phase) * 0.55;
      _q.setFromAxisAngle(_y, sway);
      if (e > 0.01) {
        _q2.setFromAxisAngle(_z, Math.sin(time * 38 + g.phase) * 0.16 * e);
        _q.multiply(_q2);
      }
      _p.set(0, Math.sin(time * 2.1 + g.phase) * 0.004 + Math.abs(Math.sin(time * 19)) * 0.008 * e, 0);
      g.handle.extra.compose(_p, _q, _s.set(1, 1, 1));
      g.handle.shade = 1 + 0.6 * e;
      if (n < capacity) {
        const pr = g.handle.proxy;
        _p.set(0, 0, 0).applyQuaternion(pr.quaternion).add(pr.position);
        _m.compose(_p, pr.quaternion, _s.setScalar(height * 0.62 * (1 + 0.55 * e)));
        halos.setMatrixAt(n++, _m);
      }
    }
    halos.count = n;
    halos.visible = n > 0;
    if (n) halos.instanceMatrix.needsUpdate = true;
    haloMat.uniforms.uPulse.value = 0.85 + 0.15 * Math.sin(time * 3.2);
    if (crystal) crystal.uniforms.uTime.value = time;
  }

  function clear() {
    gems.length = 0;
    halos.count = 0;
    halos.visible = false;
  }

  function dispose() {
    clear();
    halos.removeFromParent();
    haloGeo.dispose();
    haloMat.dispose();
  }

  return { gems, add, remove, excite, update, clear, dispose, materials: [haloMat] };
}
