// Slingshot Smash targets: Soot-Imps (soot_imp.glb) with procedural visor eyes.
// The face is never painted on the model's UVs: a smooth curved screen is raycast onto the model's
// blank visor recess when it loads (Beach Catch's visor recipe), and a small fragment shader draws two
// glowing amber SDF eyes on it. One InstancedMesh for all visors; per-instance gaze, blink, lid and
// "wide" (panic) are instance attributes, so all imps cost one extra draw call.
//   idle    breathing squash-and-stretch, blinking, smug half-lidded looks around
//   aiming  the moment the band is pulled, every imp locks its eyes on the loaded shot (and turns a bit)
//   panic   a block above or beside it tilts / moves, or a shot flies close: O O eyes and trembling
//   pop     (game.js) a squeak and a burst of glowing star candy
import {
  BufferGeometry, Float32BufferAttribute, InstancedMesh, InstancedBufferAttribute, ShaderMaterial,
  Matrix4, Vector3, Quaternion, Color, DynamicDrawUsage,
} from '@iwsdk/core';
import { IMP_VISOR } from './fort-config.js';

const VERT = /* glsl */`
  attribute vec4 aEye;
  attribute float aLid;
  varying vec2 vUv;
  varying vec4 vEye;
  varying float vLid;
  void main() {
    vUv = uv;
    vEye = aEye;
    vLid = aLid;
    vec4 p = vec4(position, 1.0);
    #ifdef USE_INSTANCING
      p = instanceMatrix * p;
    #endif
    gl_Position = projectionMatrix * modelViewMatrix * p;
  }
`;

// vEye = (gaze x, gaze y, blink 0..1, wide 0..1); vLid = smug lid 0..1
const FRAG = /* glsl */`
  varying vec2 vUv;
  varying vec4 vEye;
  varying float vLid;
  uniform float uAspect;
  uniform vec3 uCol;
  uniform vec3 uBg;
  float sdE(vec2 p, vec2 r) { float k = length(p / r); return (k - 1.0) * min(r.x, r.y); }
  float eyeD(vec2 p, float side) {
    float wide = vEye.w;
    float open = max(0.08, 1.0 - vEye.z * 0.92);
    vec2 pb = vec2(p.x, p.y / open);
    float dOval = sdE(pb, vec2(0.1, 0.135) * (1.0 + wide * 0.25));
    // smug lid: the top of each eye is cut by a lid that slopes down towards the outer corner
    float lidY = mix(0.16, 0.0, vLid) - side * p.x * 0.35 * vLid;
    float dN = max(dOval, p.y - lidY);
    // panic: wide O rings with a tiny pupil
    float dO = min(abs(length(p) - 0.13) - 0.03, length(p) - 0.035);
    return mix(dN, dO, wide);
  }
  void main() {
    vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
    p -= vEye.xy * vec2(0.1 * uAspect, 0.12);
    float sep = 0.23 * uAspect * 0.5;
    float d = min(eyeD(p - vec2(-sep, 0.0), -1.0), eyeD(p - vec2(sep, 0.0), 1.0));
    float body = 1.0 - smoothstep(-0.004, 0.008, d);
    float halo = exp(-max(d, 0.0) * 34.0) * 0.5;
    vec3 col = uBg + uCol * (body * 1.3 + halo);
    col += vec3(1.0, 0.95, 0.8) * body * smoothstep(0.02, -0.035, d) * 0.35;
    vec2 e = smoothstep(vec2(0.0), vec2(0.1), vUv) * smoothstep(vec2(0.0), vec2(0.1), 1.0 - vUv);
    gl_FragColor = vec4(mix(uBg, col, e.x * e.y), 1.0);
  }
`;

const _m = new Matrix4();
const _inv = new Matrix4();
const _v = new Vector3();
const _q = new Quaternion();
const _s = new Vector3();
const _p = new Vector3();
const UP = new Vector3(0, 1, 0);

/**
 * kit: createFortKit() result; layer: kit.props.imp. applyStencil(mat) -> stencilled material.
 */
export function createImps({ kit, layer, parent, applyStencil, capacity = 8, renderOrder = 0 }) {
  const uniforms = {
    uAspect: { value: 2.0 },
    uCol: { value: new Color(0xffc94a) },
    uBg: { value: new Color(0x0b0f18) },
  };
  const room = new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms });
  const portal = applyStencil(new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms }));
  let geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(new Float32Array(9), 3));
  geo.setAttribute('uv', new Float32BufferAttribute(new Float32Array(6), 2));

  function makeMesh(mat) {
    const m = new InstancedMesh(geo, mat, capacity);
    m.instanceMatrix.setUsage(DynamicDrawUsage);
    m.count = 0;
    m.visible = false;
    m.frustumCulled = false;
    m.renderOrder = renderOrder + 1;
    const eye = new InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
    const lid = new InstancedBufferAttribute(new Float32Array(capacity), 1);
    eye.setUsage(DynamicDrawUsage); lid.setUsage(DynamicDrawUsage);
    m.userData.eye = eye; m.userData.lid = lid;
    parent.add(m);
    return m;
  }
  const meshes = [makeMesh(portal), makeMesh(room)];

  // each mesh gets its own geometry wrapper: shared screen vertices, its own per-instance eye state
  function attachAttrs() {
    for (const m of meshes) {
      const g = new BufferGeometry();
      g.setAttribute('position', geo.attributes.position);
      g.setAttribute('uv', geo.attributes.uv);
      if (geo.index) g.setIndex(geo.index);
      g.setAttribute('aEye', m.userData.eye);
      g.setAttribute('aLid', m.userData.lid);
      g.boundingSphere = geo.boundingSphere;
      const old = m.geometry;
      m.geometry = g;
      if (old && old !== geo) old.dispose();
    }
  }

  // The visor screen: a curved grid raycast onto the recess, inset so it never pokes past the rim.
  kit.onModel((kind) => {
    if (kind !== 'imp') return;
    const V = IMP_VISOR;
    const ix = (V.x1 - V.x0) * 0.06; const iy = (V.y1 - V.y0) * 0.08;
    const x0 = V.x0 + ix, x1 = V.x1 - ix, y0 = V.y0 + iy, y1 = V.y1 - iy;
    const NX = 12, NY = 7;
    const xs = []; const ys = [];
    for (let i = 0; i <= NX; i++) xs.push(x0 + (x1 - x0) * i / NX);
    for (let j = 0; j <= NY; j++) ys.push(y0 + (y1 - y0) * j / NY);
    const zs = kit.sampleSurface('imp', xs, ys) ?? [];
    let zFill = 0.09;
    for (const z of zs) if (z !== null) { zFill = z; break; }
    const pos = []; const uv = []; const idx = [];
    for (let j = 0; j <= NY; j++) {
      for (let i = 0; i <= NX; i++) {
        const z = zs[j * (NX + 1) + i];
        pos.push(xs[i], ys[j], (z ?? zFill) + 0.003);
        uv.push(i / NX, j / NY);
      }
    }
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const a = j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1;
      idx.push(a, b, d, a, d, c);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeBoundingSphere();
    const prev = geo;
    geo = g;
    attachAttrs();
    prev.dispose();
    uniforms.uAspect.value = (x1 - x0) / Math.max(0.01, y1 - y0);
  });
  attachAttrs();

  const imps = [];

  function add(handle, seed = Math.random()) {
    const imp = {
      handle, seed,
      extra: new Matrix4(),
      gx: 0, gy: 0, tgx: 0, tgy: 0,
      lid: 0.45, tlid: 0.45,
      wide: 0, panic: 0,
      blink: 0, blinkT: 1 + seed * 2.5, blinkK: 0,
      lookT: 0.5 + seed * 1.5,
      yaw: 0, tyaw: 0,
      phase: seed * 6.28,
      removed: false,
    };
    handle.extra = imp.extra;
    imps.push(imp);
    return imp;
  }

  function remove(imp) { imp.removed = true; }
  function clear() { imps.length = 0; for (const m of meshes) { m.count = 0; m.visible = false; } }

  /** Scare an imp for at least `t` seconds. */
  function scare(imp, t = 0.8) { if (!imp.removed) imp.panic = Math.max(imp.panic, t); }

  /**
   * aimAt: wall-local point the player is aiming with (the loaded shot in the pouch), or null.
   */
  function update(dt, time, aimAt = null) {
    for (let i = 0; i < imps.length; i++) {
      const imp = imps[i];
      if (imp.removed) continue;
      const k = Math.min(1, dt * 12);
      // --- gaze target ---
      if (imp.panic > 0) {
        imp.panic -= dt;
        imp.tlid = 0;
        // darting looks while panicking
        imp.lookT -= dt;
        if (imp.lookT <= 0) { imp.lookT = 0.12 + Math.random() * 0.15; imp.tgx = (Math.random() - 0.5) * 1.6; imp.tgy = Math.random() * 0.6; }
      } else if (aimAt) {
        // eyes lock onto the shot in the player's hand, the body turns a little towards it
        const p = imp.handle.proxy;
        _inv.compose(p.position, p.quaternion, _s.set(1, 1, 1)).invert();
        _v.copy(aimAt).applyMatrix4(_inv);
        const fz = Math.max(0.25, _v.z);
        imp.tgx = Math.max(-1, Math.min(1, (_v.x / fz) * 1.8));
        imp.tgy = Math.max(-1, Math.min(1, ((_v.y - 0.1) / fz) * 1.8));
        imp.tlid = 0.18;
        imp.tyaw = Math.max(-0.4, Math.min(0.4, Math.atan2(_v.x, _v.z) * 0.6));
      } else {
        imp.tlid = 0.45;
        imp.tyaw *= 0.98;
        imp.lookT -= dt;
        if (imp.lookT <= 0) {
          imp.lookT = 1.1 + Math.random() * 2.2;
          const r = Math.random();
          if (r < 0.3) { imp.tgx = 0; imp.tgy = 0; } else { imp.tgx = (Math.random() - 0.5) * 1.5; imp.tgy = (Math.random() - 0.35) * 0.7; }
          imp.tyaw = imp.tgx * 0.15;
        }
      }
      imp.gx += (imp.tgx - imp.gx) * Math.min(1, dt * (imp.panic > 0 ? 20 : 10));
      imp.gy += (imp.tgy - imp.gy) * Math.min(1, dt * (imp.panic > 0 ? 20 : 10));
      imp.lid += (imp.tlid - imp.lid) * k;
      imp.wide += ((imp.panic > 0 ? 1 : 0) - imp.wide) * Math.min(1, dt * 16);
      imp.yaw += (imp.tyaw - imp.yaw) * Math.min(1, dt * 5);
      // --- blinking (not while panicking) ---
      imp.blinkT -= dt;
      if (imp.blinkT <= 0) { imp.blinkK = 0.15; imp.blinkT = Math.random() < 0.2 ? 0.3 : 2 + Math.random() * 3; }
      if (imp.blinkK > 0) { imp.blinkK -= dt; imp.blink = Math.sin(Math.max(0, imp.blinkK) / 0.15 * Math.PI); } else imp.blink = 0;
      imp.blink *= 1 - imp.wide;
      // --- body: breathing squash-and-stretch about the feet, a turn towards the aim, trembling ---
      const br = Math.sin(time * 2.3 + imp.phase);
      const tremble = imp.wide;
      const jx = tremble * (Math.sin(time * 61 + imp.phase) * 0.004);
      const jz = tremble * (Math.cos(time * 53 + imp.phase) * 0.003);
      _q.setFromAxisAngle(UP, imp.yaw + tremble * Math.sin(time * 47) * 0.06);
      _s.set(1 - br * 0.018 + tremble * 0.02, 1 + br * 0.035 - tremble * 0.04, 1 - br * 0.018 + tremble * 0.02);
      imp.extra.compose(_p.set(jx, 0, jz), _q, _s);
    }
  }

  /** Copy the body instances' matrices (after the imp prop layer synced) and the eye state. */
  function sync() {
    const counts = [0, 0];
    for (let i = 0; i < imps.length; i++) {
      const imp = imps[i];
      const h = imp.handle;
      if (imp.removed || h.removed) continue;
      const which = h.inRoom ? 1 : 0;
      const m = meshes[which];
      const n = counts[which]++;
      if (n >= capacity) continue;
      layer.matrixOf(h, _m);
      m.setMatrixAt(n, _m);
      m.userData.eye.setXYZW(n, imp.gx, imp.gy, imp.blink, imp.wide);
      m.userData.lid.setX(n, imp.lid);
    }
    for (let w = 0; w < 2; w++) {
      const m = meshes[w];
      m.count = Math.min(capacity, counts[w]);
      m.visible = m.count > 0;
      if (m.count) {
        m.instanceMatrix.needsUpdate = true;
        m.userData.eye.needsUpdate = true;
        m.userData.lid.needsUpdate = true;
      }
    }
  }

  function dispose() {
    clear();
    for (const m of meshes) { m.removeFromParent(); m.geometry.dispose(); }
    geo.dispose();
    room.dispose(); portal.dispose();
  }

  return { imps, add, remove, scare, update, sync, clear, dispose, materials: [portal, room], meshes };
}
