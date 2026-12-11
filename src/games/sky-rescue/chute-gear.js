// Rescue gear for freed Flumpkins (Kas/Gemini brief 2026-12-11), all procedural and instanced:
// - ~80%: a quilted 8-gore parachute: puffed panels pinched at the seams, a scalloped hem and an apex
//   vent, alternating toybox panels (instance colour + cream), matte cloth with a warm backlit
//   underside, a springy pop-open, pendulum sway, hem flutter, and 6 real 3D shroud cords to its hands.
// - ~10%: a chunky striped toy umbrella with a curved wooden handle; it dangles by one stretched arm.
// - ~10%: a giant glowing dandelion puff that spins lazily while it holds the stem.
// One draw call per part (canopy, umbrella, handle shaft, hook, cords, dandelion); no per-frame allocation.
import {
  InstancedMesh, BufferGeometry, Float32BufferAttribute, CylinderGeometry, TorusGeometry,
  IcosahedronGeometry, MeshStandardMaterial, DoubleSide, Vector3, Quaternion, Euler, Matrix4, Color,
} from '@iwsdk/core';

const GORES = 8;
const SEG = 6;
const RINGS = 9;
const CORDS = 6;
const CREAM = [1.0, 0.94, 0.82];
const UMBRELLA_COLS = [0xff3b3b, 0x2f7dff, 0xffb020, 0x1fbf6a];

/** Unit canopy: hem around y = 0, apex vent at y ~ 0.53, radius ~ 0.55. aGore = alternating panel, aT = 0 apex..1 hem. */
function makeCanopyGeo() {
  const pos = [], gore = [], tt = [], idx = [];
  const R = 0.55, phi0 = 0.17, phi1 = Math.PI * 0.5;
  let base = 0;
  for (let g = 0; g < GORES; g++) {
    for (let j = 0; j <= RINGS; j++) {
      const t = j / RINGS;
      const phi = phi0 + (phi1 - phi0) * t;
      for (let u = 0; u <= SEG; u++) {
        const th = (g + u / SEG) * (Math.PI * 2 / GORES);
        const puff = Math.sin(Math.PI * u / SEG); // = |sin(4 theta)|: 0 at the seams, 1 mid-panel
        const rr = R * (0.93 + 0.11 * puff * Math.sin(phi));
        pos.push(rr * Math.sin(phi) * Math.cos(th), rr * Math.cos(phi) - 0.075 * puff * t * t * t, rr * Math.sin(phi) * Math.sin(th));
        gore.push(g % 2); tt.push(t);
      }
    }
    const W = SEG + 1;
    for (let j = 0; j < RINGS; j++) {
      for (let u = 0; u < SEG; u++) {
        const a = base + j * W + u, b = a + 1, c = a + W, d = c + 1;
        idx.push(a, b, c, b, d, c);
      }
    }
    base += W * (RINGS + 1);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('aGore', new Float32BufferAttribute(gore, 1));
  geo.setAttribute('aT', new Float32BufferAttribute(tt, 1));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function mergeInto(parts) {
  const pos = [], nor = [];
  for (const [g, m] of parts) {
    const ng = (g.index ? g.toNonIndexed() : g).applyMatrix4(m);
    pos.push(...ng.getAttribute('position').array);
    nor.push(...ng.getAttribute('normal').array);
    if (ng !== g) ng.dispose();
    g.dispose();
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  return geo;
}

/** Dandelion seed head on a stem: centre at 0, stem down to y = -0.75. */
function makeDandelionGeo() {
  const parts = [];
  const m = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0), d = new Vector3(), s = new Vector3();
  parts.push([new IcosahedronGeometry(0.07, 1), new Matrix4()]);
  const N = 46, golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const y = 1 - (i + 0.5) / N * 1.75; // skip the bottom where the stem is
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    d.set(Math.cos(i * golden) * r, y, Math.sin(i * golden) * r).normalize();
    q.setFromUnitVectors(up, d);
    parts.push([new CylinderGeometry(0.006, 0.006, 0.42, 3), m.clone().compose(d.clone().multiplyScalar(0.21), q, s.set(1, 1, 1))]);
    parts.push([new IcosahedronGeometry(0.07, 0), m.clone().compose(d.clone().multiplyScalar(0.44), q, s.set(1, 0.55, 1))]);
  }
  parts.push([new CylinderGeometry(0.014, 0.018, 0.75, 5), new Matrix4().makeTranslation(0, -0.375, 0)]);
  return mergeInto(parts);
}

const _pos = new Vector3();
const _p2 = new Vector3();
const _dir = new Vector3();
const _up = new Vector3(0, 1, 0);
const _quat = new Quaternion();
const _q2 = new Quaternion();
const _euler = new Euler();
const _scale = new Vector3();
const _m = new Matrix4();
const _m2 = new Matrix4();
const _col = new Color();
const _hide = new Matrix4().makeScale(0, 0, 0);
const _handL = new Vector3();
const _handR = new Vector3();
const _mid = new Vector3();

/** Springy pop-open: 0.05 -> 1.18 -> 1.0 as the chute's 0..1 opening progresses (0.22 s in targets.js). */
export function chutePop(c) {
  if (c <= 0) return 0.05;
  if (c < 0.6) { const k = c / 0.6; return 0.05 + 1.13 * (1 - (1 - k) * (1 - k)); }
  const k = Math.min(1, (c - 0.6) / 0.4);
  return 1.18 - 0.18 * k * k * (3 - 2 * k);
}

export function createChuteGear({ root, stencilIn, max }) {
  const geos = [], mats = [], meshes = [];
  const uTime = { value: 0 };

  const canopyGeo = makeCanopyGeo(); geos.push(canopyGeo);
  const clothMat = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.78, metalness: 0, side: DoubleSide });
  clothMat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uTime;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aGore;\nattribute float aT;\nvarying float vGore;\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vGore = aGore;
        float ph = 0.0;
        #ifdef USE_INSTANCING
          ph = instanceMatrix[3].x * 3.1 + instanceMatrix[3].z * 1.7;
        #endif
        float fl = sin(uTime * 9.0 + ph + position.x * 14.0 + position.z * 11.0) * 0.024 * aT * aT * aT;
        transformed += objectNormal * fl;
        transformed.y += fl * 0.6;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGore;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${CREAM.join(', ')}), vGore);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        // sky light through the fabric: the underside glows warm
        totalEmissiveRadiance += diffuseColor.rgb * (gl_FrontFacing ? 0.14 : 0.48) * vec3(1.0, 0.93, 0.8);`);
  };
  clothMat.customProgramCacheKey = () => 'sky-rescue-chute-cloth';
  mats.push(clothMat);

  const woodMat = new MeshStandardMaterial({ color: 0x9a5b2e, roughness: 0.6 }); mats.push(woodMat);
  const cordMat = new MeshStandardMaterial({ color: 0xfff3dc, roughness: 0.9, emissive: 0x332a1e }); mats.push(cordMat);
  const puffMat = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, emissive: 0xfff4dc, emissiveIntensity: 0.75 }); mats.push(puffMat);

  const shaftGeo = new CylinderGeometry(0.022, 0.022, 1.05, 6); geos.push(shaftGeo);
  const hookGeo = new TorusGeometry(0.085, 0.022, 6, 12, Math.PI); geos.push(hookGeo);
  const cordGeo = new CylinderGeometry(1, 1, 1, 3); geos.push(cordGeo);
  const dandGeo = makeDandelionGeo(); geos.push(dandGeo);

  function inst(geo, mat, n, colored) {
    const im = new InstancedMesh(geo, mat, n);
    im.frustumCulled = false;
    for (let i = 0; i < n; i++) { im.setMatrixAt(i, _hide); if (colored) im.setColorAt(i, _col.setHex(0xffffff)); }
    root.add(im); meshes.push(im);
    return im;
  }
  const canopies = inst(canopyGeo, clothMat, max, true);
  const umbrellas = inst(canopyGeo, clothMat, max, true);
  const shafts = inst(shaftGeo, woodMat, max, false);
  const hooks = inst(hookGeo, woodMat, max, false);
  const cords = inst(cordGeo, cordMat, max * CORDS, false);
  const dands = inst(dandGeo, puffMat, max, false);
  for (const m of mats) stencilIn(m);

  // umbrella parts in umbrella space (hem at 0, shaft down, J hook at the bottom)
  const SHAFT_L = new Matrix4().makeTranslation(0, -0.225, 0);
  const HOOK_L = new Matrix4().compose(new Vector3(0.085, -0.75, 0), new Quaternion().setFromEuler(new Euler(0, 0, Math.PI)), new Vector3(1, 1, 1));
  const HOOK_GRIP = new Vector3(0.085, -0.835, 0); // bottom of the J, where the hand holds on
  const UMB_SQUASH = new Vector3(1, 0.62, 1);

  let nC = 0, nU = 0, nD = 0, nCord = 0;

  function begin(time) { uTime.value = time; nC = nU = nD = nCord = 0; }

  function hand(f, s, x, y, z, out) {
    // a point in the Flumpkin's body frame -> the gear root's frame
    out.set(s * x, y, z);
    f.kitF.soot.bodyPivot.localToWorld(out);
    return root.worldToLocal(out);
  }

  /** Pose for the Flumpkin's arms while it rides this kind of gear. */
  const holdOpt = { at: new Vector3() };
  function armPose(f, opts) {
    if (f.chuteKind === 1) {
      // one arm stretched up to the hook (a body-frame point, so it stays within reach)
      holdOpt.at.set(0.07, 0.15, 0.02);
      f.kitF.soot.bodyPivot.localToWorld(holdOpt.at);
      opts.hold = holdOpt;
    } else {
      opts.cheer = true; // both arms up on the cords / stem
    }
  }

  function draw(f, time) {
    f.kitF.soot.bodyPivot.updateWorldMatrix(true, false);
    root.updateWorldMatrix(true, false);
    const r = f.radius;
    const pop = chutePop(f.chuteScale);
    const sway = Math.sin(time * 2.1 + f.phase) * 0.13;
    const swayX = Math.sin(time * 1.6 + f.phase * 1.7) * 0.06;
    if (f.chuteKind === 1 && nU < max) {
      // umbrella: its hook sits in the stretched hand
      hand(f, 1, 0.07, 0.15, 0.02, _handR);
      const U = r * 2.1 * pop;
      _euler.set(swayX, f.yaw, sway * 1.3 - 0.12);
      _quat.setFromEuler(_euler);
      _pos.copy(HOOK_GRIP).multiplyScalar(U).applyQuaternion(_quat);
      _pos.subVectors(_handR, _pos);
      _m.compose(_pos, _quat, _scale.setScalar(U));
      _m2.compose(_p2.set(0, 0, 0), _q2.identity(), UMB_SQUASH);
      umbrellas.setMatrixAt(nU, _m2.premultiply(_m));
      umbrellas.setColorAt(nU, _col.setHex(UMBRELLA_COLS[f.slotIndex % UMBRELLA_COLS.length]));
      shafts.setMatrixAt(nU, _m2.multiplyMatrices(_m, SHAFT_L));
      hooks.setMatrixAt(nU, _m2.multiplyMatrices(_m, HOOK_L));
      nU++;
      return;
    }
    hand(f, -1, 0.06, 0.2, 0.02, _handL);
    hand(f, 1, 0.06, 0.2, 0.02, _handR);
    _mid.addVectors(_handL, _handR).multiplyScalar(0.5);
    if (f.chuteKind === 2 && nD < max) {
      // dandelion: stem bottom between its hands, spinning lazily
      const D = r * 1.9 * pop;
      _q2.setFromEuler(_euler.set(swayX, 0, sway));
      _pos.set(0, 0.75 * D, 0).applyQuaternion(_q2).add(_mid);
      _quat.setFromEuler(_euler.set(0, time * 0.9 + f.phase, 0)).premultiply(_q2);
      dands.setMatrixAt(nD++, _m.compose(_pos, _quat, _scale.setScalar(D)));
      return;
    }
    if (nC >= max) return;
    // parachute: pendulum from the hands, canopy high above
    const S = r * 2.4 * pop;
    _euler.set(swayX, f.yaw, sway);
    _quat.setFromEuler(_euler);
    _pos.set(0, r * 1.9, 0).applyQuaternion(_quat).add(_mid);
    _m.compose(_pos, _quat, _scale.setScalar(S));
    canopies.setMatrixAt(nC, _m);
    canopies.setColorAt(nC, _col.setHex(f.colorHex));
    nC++;
    if (pop < 0.5) return;
    // shroud cords: hem points down to the hands
    for (let k = 0; k < CORDS && nCord < max * CORDS; k++) {
      const a = (k + 0.5) / CORDS * Math.PI * 2;
      _p2.set(Math.cos(a) * 0.5, -0.01, Math.sin(a) * 0.5).applyMatrix4(_m);
      const h = Math.cos(a) < 0 ? _handL : _handR;
      _dir.subVectors(_p2, h);
      const len = _dir.length();
      if (len < 1e-4) continue;
      _dir.multiplyScalar(1 / len);
      _q2.setFromUnitVectors(_up, _dir);
      _pos.addVectors(_p2, h).multiplyScalar(0.5);
      cords.setMatrixAt(nCord++, _m2.compose(_pos, _q2, _scale.set(0.0035, len, 0.0035)));
    }
  }

  function end() {
    for (let i = nC; i < max; i++) canopies.setMatrixAt(i, _hide);
    for (let i = nU; i < max; i++) { umbrellas.setMatrixAt(i, _hide); shafts.setMatrixAt(i, _hide); hooks.setMatrixAt(i, _hide); }
    for (let i = nD; i < max; i++) dands.setMatrixAt(i, _hide);
    for (let i = nCord; i < max * CORDS; i++) cords.setMatrixAt(i, _hide);
    for (const im of meshes) { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }
  }

  function reapplyStencils() { for (const m of mats) stencilIn(m); }

  function dispose() {
    for (const im of meshes) im.removeFromParent();
    for (const g of geos) g.dispose();
    for (const m of mats) m.dispose();
  }

  return { begin, armPose, draw, end, reapplyStencils, dispose };
}
