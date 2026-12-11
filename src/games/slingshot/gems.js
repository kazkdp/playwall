// Slingshot Smash gem stars: the targets (Kas 2026-12-10 21:51: "replace them with a very clear glowing
// gem star. When things fall you collect the stars and that's the game. Falls should destroy the stars").
// - createGemGeometry(): a 5-point star standing on two points, faceted front and back (raised centre),
//   origin at the bottom centre like the kit models, flat-shaded with alternating facet tones so it glints.
// - createGems(): each gem's visual rides its physics proxy through the fort-kit prop layer (one
//   InstancedMesh). It sways and bobs gently so it catches the light, and a soft additive halo (one
//   InstancedMesh) makes it read from across the room. The game collects a gem when it falls, tips over
//   or takes a real hit (game.js), with a sparkle burst and a chime.
import {
  BufferGeometry, Float32BufferAttribute, InstancedMesh, SphereGeometry, ShaderMaterial, AdditiveBlending,
  DynamicDrawUsage, Matrix4, Vector3, Quaternion,
} from '@iwsdk/core';
import { GEM, KIT } from './fort-config.js';

/** Star gem geometry, height h (model metres), bottom points at y = 0, facing +Z. Non-indexed, 20 tris. */
export function createGemGeometry(h = KIT.gem.size[1]) {
  const n = GEM.points;
  const R = h / (1 + Math.sin((3 * Math.PI) / 10)); // top point at h, the two feet at 0
  const r = R * (GEM.inner / GEM.outer);
  const cy = h - R;
  const D = h * GEM.depth * 0.5;
  const ring = [];
  for (let k = 0; k < n * 2; k++) {
    const a = Math.PI / 2 + (k * Math.PI) / n;
    const rr = k % 2 ? r : R;
    ring.push([Math.cos(a) * rr, cy + Math.sin(a) * rr, 0]);
  }
  const pos = []; const col = [];
  const front = [0, cy, D]; const back = [0, cy, -D];
  for (let k = 0; k < n * 2; k++) {
    const a = ring[k]; const b = ring[(k + 1) % (n * 2)];
    const tone = k % 2 ? 0.82 : 1.0; // alternating facets: light / shade, like a cut gem
    pos.push(...front, ...a, ...b);
    pos.push(...back, ...b, ...a);
    for (let v = 0; v < 3; v++) col.push(tone, tone, tone);
    for (let v = 0; v < 3; v++) col.push(tone * 0.9, tone * 0.9, tone * 0.9);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new Float32BufferAttribute(col, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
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

export function createGems({ layer, parent, applyStencil, renderOrder = 0, capacity = 12 }) {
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
