// Fluffkins: round little space critters (ported from vrtest fluff-catch.html,
// model and animation unchanged). One model in six colours plus a rare golden
// one, styled like a soft vinyl toy. Geometry is shared by every game and
// preview (marked shared so the play system never frees it); materials belong
// to one kit, made by fluffkinKit() inside a game, and are freed with its group.
import * as THREE from '@iwsdk/core';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { textures } from './kit.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export const FLUFF_COLOURS = [
  { name: 'pink', base: '#ff5fa8', light: '#ffc2de', dark: '#c2286f', belly: '#fff0f5', iris: '#ff7ec0', bulb: 0xff9ecb, css: '#ff5fa8' },
  { name: 'green', base: '#25cf8c', light: '#b4f7d8', dark: '#0f8a5c', belly: '#effff7', iris: '#46f0ac', bulb: 0x7dffcf, css: '#22c98a' },
  { name: 'blue', base: '#3d95ff', light: '#c0deff', dark: '#1c58c4', belly: '#f0f7ff', iris: '#5ab4ff', bulb: 0x8fd0ff, css: '#3d95ff' },
  { name: 'yellow', base: '#ffc21a', light: '#fff0a8', dark: '#d18a00', belly: '#fffbea', iris: '#ffd23d', bulb: 0xffe066, css: '#ffc21a' },
  { name: 'purple', base: '#9466ff', light: '#ddd0ff', dark: '#5c34c9', belly: '#f6f2ff', iris: '#b08cff', bulb: 0xc5b0ff, css: '#9466ff' },
  { name: 'orange', base: '#ff7d26', light: '#ffd2ad', dark: '#cc4d00', belly: '#fff5ec', iris: '#ff9a4d', bulb: 0xffb27a, css: '#ff7d26' },
  // the rare golden one (not in the normal mix): glitters, is quick, and is worth a lot
  { name: 'golden', base: '#ffc93c', light: '#fff3b0', dark: '#c98a00', belly: '#fffbe6', iris: '#ffe27a', bulb: 0xfff3b0, css: '#ffb800', gold: true },
];
export const GOLD = 6;

// ---- geometry helpers: every part carries a "tone" (which paint it gets) ----
// tone 0 = body coat (shading, belly, spots), 0.5 = plain coat, 1 = cream / pink inside, 2 = darker (feet)
function toned(geo, tone, m) {
  const g = (geo.index ? geo.toNonIndexed() : geo.clone());
  if (m) g.applyMatrix4(m);
  g.setAttribute('aTone', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(tone), 1));
  return g;
}
function mergeAttrs(list, names) {
  let n = 0; for (const g of list) n += g.attributes.position.count;
  const out = new THREE.BufferGeometry();
  for (const k of names) {
    const sz = list[0].attributes[k].itemSize, arr = new Float32Array(n * sz);
    let o = 0; for (const g of list) { arr.set(g.attributes[k].array, o); o += g.attributes[k].array.length; }
    out.setAttribute(k, new THREE.BufferAttribute(arr, sz));
  }
  out.computeBoundingSphere();
  return out;
}
const mtx = (x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
const SPH = new THREE.SphereGeometry(1, 20, 14);
// a soft pear / mochi shape: a touch wider and flatter at the bottom
function bodyShape(ws, hs) {
  const g = new THREE.SphereGeometry(1, ws, hs);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const k = 1 + (y < 0 ? 0.08 * -y : -0.05 * y);
    p.setXYZ(i, p.getX(i) * k, y * (y < -0.6 ? 0.86 + (y + 0.6) * 0.1 : 0.94), p.getZ(i) * k);
  }
  g.computeVertexNormals();
  return g;
}
// z of the body surface at (x, y) on the front (unit body), so face parts sit right on it
function surfZ(x, y) { const k = 1 + (y < 0 ? 0.08 * -y : -0.05 * y); const yy = y / 0.94; return Math.sqrt(Math.max(0, 1 - (x / k) ** 2 - yy * yy)) * k; }

const NAMES = ['position', 'normal', 'aTone'];
const TAIL_M = mtx(0, -0.42, -0.95, 0.2, 0.2, 0.2);
// ears: a rounded leaf with a pink inside, built standing up from its pivot
const EAR_PARTS = (seg) => [toned(new THREE.SphereGeometry(1, seg, seg - 4), 0.5, mtx(0, 0.3, 0, 0.27, 0.4, 0.15)), toned(new THREE.SphereGeometry(1, seg, seg - 4), 1, mtx(0, 0.33, 0.085, 0.16, 0.27, 0.07))];
const EAR_PIVOT = (s) => ({ p: [s * 0.5, 0.72, -0.08], rz: -s * 0.5 });
// both ears (or both paws) in one mesh: each vertex knows its pivot and side, and the shader turns each side
function limbPair(build, pivotOf, baseRz) {
  const parts = [];
  for (const s of [-1, 1]) {
    const pv = pivotOf(s), m = mtx(pv[0], pv[1], pv[2], 1, 1, 1, 0, 0, baseRz(s));
    for (const g of build()) {
      g.applyMatrix4(m);
      const n = g.attributes.position.count;
      g.setAttribute('aPivot', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => pv[i % 3]), 3));
      g.setAttribute('aSide', new THREE.BufferAttribute(new Float32Array(n).fill(s), 1));
      parts.push(g);
    }
  }
  return mergeAttrs(parts, [...NAMES, 'aPivot', 'aSide']);
}
const ARM_PIVOT = (s) => [s * 0.88, 0.85, 0.22];
const GEO = {
  // body, tail and feet in one mesh (feet sit under the body; the body's centre is 0.93 up)
  body: mergeAttrs([toned(bodyShape(44, 32), 0), toned(SPH, 1, TAIL_M), ...[-1, 1].flatMap((s) => [toned(SPH, 2, mtx(s * 0.4, 0.1 - 0.93, 0.5, 0.25, 0.13, 0.31)), toned(SPH, 1, mtx(s * 0.4, 0.075 - 0.93, 0.79, 0.12, 0.05, 0.04))])], NAMES),
  // antenna: stalk (tone 3) and glowing bulb (tone 4) in one mesh
  ant: mergeAttrs([toned(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, 0, 0), V(0, 0.22, 0.02), V(0.06, 0.42, 0.08), V(0.02, 0.55, 0.14)]), 12, 0.03, 6, false), 3), toned(SPH, 4, mtx(0.02, 0.58, 0.15, 0.12, 0.12, 0.12))], NAMES),
  ears: limbPair(() => EAR_PARTS(16), (s) => EAR_PIVOT(s).p, (s) => EAR_PIVOT(s).rz),
  // little paws hanging from their shoulder pivots
  arms: limbPair(() => [toned(SPH, 0.5, mtx(0, -0.13, 0.02, 0.15, 0.2, 0.15)), toned(SPH, 1, mtx(0, -0.25, 0.08, 0.08, 0.06, 0.05))], ARM_PIVOT, () => 0),
  // the little ones in the jar: body, tail and ears in one mesh
  lite: (() => {
    const ears = [-1, 1].flatMap((s) => { const e = EAR_PIVOT(s); const m = mtx(e.p[0], e.p[1], e.p[2], 1, 1, 1, 0, 0, e.rz); return EAR_PARTS(10).map((g) => g.applyMatrix4(m)); });
    return mergeAttrs([toned(bodyShape(22, 16), 0), toned(new THREE.SphereGeometry(1, 8, 6), 1, TAIL_M), ...ears], NAMES);
  })(),
};

// ---- the coat: soft, velvety, a little glossy; works the same in any room lighting ----
const SPOT_DIRS = [[0.3, 0.72, -0.62, 0.16], [-0.42, 0.55, -0.72, 0.13], [0.0, 0.3, -0.95, 0.19], [0.66, 0.18, -0.73, 0.11], [-0.72, 0.05, -0.69, 0.15], [0.12, 0.93, -0.35, 0.1], [-0.26, 0.86, -0.43, 0.08]];
function plushMaterial(col, limb, FLUFF_TIME) {
  return new THREE.ShaderMaterial({
    defines: limb ? { LIMB: 1 } : {},
    uniforms: {
      uBase: { value: new THREE.Color(col.base) }, uLight: { value: new THREE.Color(col.light) }, uDark: { value: new THREE.Color(col.dark) },
      uBelly: { value: new THREE.Color(col.belly) }, uInner: { value: new THREE.Color(col.belly).lerp(new THREE.Color('#ff9ec6'), 0.45) },
      uSpots: { value: SPOT_DIRS.map((d) => new THREE.Vector4(...new THREE.Vector3(d[0], d[1], d[2]).normalize().toArray(), Math.cos(d[3]))) },
      uBulb: { value: new THREE.Color(col.bulb) }, uTime: FLUFF_TIME, uGold: { value: col.gold ? 1 : 0 }, uAng: { value: new THREE.Vector2() },
    },
    vertexShader: `
      attribute float aTone;
      #ifdef LIMB
      attribute vec3 aPivot; attribute float aSide; uniform vec2 uAng;
      #endif
      varying vec3 vN; varying vec3 vW; varying vec3 vP; varying float vTone;
      void main() {
        vec3 p = position, nn = normal;
        #ifdef LIMB
        // turn this ear / paw about its own pivot (left and right separately)
        float a = aSide < 0.0 ? uAng.x : uAng.y, ca = cos(a), sa = sin(a);
        mat2 R = mat2(ca, sa, -sa, ca);
        p.xy = aPivot.xy + R * (p.xy - aPivot.xy);
        nn.xy = R * nn.xy;
        #endif
        vP = p; vTone = aTone;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vW = wp.xyz;
        vN = normalize(mat3(modelMatrix) * nn);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform vec3 uBase, uLight, uDark, uBelly, uInner, uBulb; uniform vec4 uSpots[7]; uniform float uTime, uGold;
      float hash3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      varying vec3 vN; varying vec3 vW; varying vec3 vP; varying float vTone;
      void main() {
        // the glowing antenna bulb: unlit, softly pulsing
        if (vTone > 3.5) { gl_FragColor = vec4(uBulb * (1.15 + 0.35 * sin(uTime * 3.0)), 1.0); return; }
        vec3 c;
        if (vTone < 0.25) {
          // body: deeper colour underneath, lighter on top, a cream belly, soft spots on the back
          float h = clamp(vP.y * 0.5 + 0.5, 0.0, 1.0);
          c = mix(mix(uDark, uBase, smoothstep(0.0, 0.5, h)), uLight, smoothstep(0.55, 1.05, h) * 0.32);
          vec3 d = normalize(vP);
          float belly = smoothstep(0.8, 0.88, dot(d, normalize(vec3(0.0, -0.95, 1.0))));
          c = mix(c, uBelly, belly * 0.9);
          float spot = 0.0;
          for (int i = 0; i < 7; i++) spot = max(spot, smoothstep(uSpots[i].w, uSpots[i].w + 0.012, dot(d, uSpots[i].xyz)));
          c = mix(c, uLight, spot * 0.6);
          // blush on the cheeks
          float bl = max(smoothstep(0.975, 0.992, dot(d, normalize(vec3(0.62, -0.1, 0.78)))), smoothstep(0.975, 0.992, dot(d, normalize(vec3(-0.62, -0.1, 0.78)))));
          c = mix(c, vec3(1.0, 0.43, 0.62), bl * 0.45);
        } else if (vTone > 2.5) c = uDark * 0.8;
        else if (vTone < 0.75) c = mix(uBase, uLight, 0.12);
        else if (vTone < 1.5) c = uInner;
        else c = mix(uDark, uBase, 0.35);
        vec3 n = normalize(vN);
        vec3 v = normalize(cameraPosition - vW);
        vec3 L = normalize(vec3(0.35, 1.0, 0.45));
        float wrap = clamp((dot(n, L) + 0.5) / 1.5, 0.0, 1.0);
        float sky = 0.5 + 0.5 * n.y;
        vec3 lit = c * (0.5 + 0.62 * wrap) * mix(0.8, 1.06, sky);
        // velvet: the edges glow softly, like light caught in a fine coat
        float nv = max(dot(n, v), 0.0);
        lit += mix(uLight, vec3(1.0), 0.3) * pow(1.0 - nv, 2.6) * 0.5;
        // a soft toy-like shine
        vec3 hv = normalize(L + v);
        lit += vec3(1.0) * (pow(max(dot(n, hv), 0.0), 60.0) * 0.32 + pow(max(dot(n, hv), 0.0), 10.0) * 0.05);
        // gold: tiny twinkling glints all over
        if (uGold > 0.5) { float g = hash3(floor(vP * 34.0)); lit += vec3(1.0, 0.95, 0.75) * step(0.93, g) * pow(0.5 + 0.5 * sin(uTime * 7.0 + g * 60.0), 6.0) * 1.4; lit *= 1.08; }
        gl_FragColor = vec4(lit, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}
// ---- eyes: big, glossy, dark at the top, glowing in the creature's colour at the bottom ----
const EYE_SCALE = [0.29, 0.35, 0.19];
const EYE_POS = [-1, 1].map((s) => new THREE.Vector3(s * 0.36, 0.1, surfZ(0.36, 0.1) - 0.08));
function eyeMaterial(col) {
  return new THREE.ShaderMaterial({
    uniforms: { uIris: { value: new THREE.Color(col.iris) } },
    vertexShader: `
      attribute vec3 aLocal;
      varying vec3 vL; varying vec3 vN; varying vec3 vW;
      void main() {
        vL = aLocal;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz; vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform vec3 uIris;
      varying vec3 vL; varying vec3 vN; varying vec3 vW;
      void main() {
        vec3 c = vec3(0.065, 0.045, 0.13);
        float d = length(vL.xy);
        // the iris: a glowing crescent of colour in the lower half
        c = mix(c, uIris * 0.95, smoothstep(0.1, -0.78, vL.y) * smoothstep(0.98, 0.7, d) * 0.92);
        // a darker pupil in the middle and a soft dark rim
        c *= mix(0.55, 1.0, smoothstep(0.2, 0.48, d));
        c *= mix(1.0, 0.5, smoothstep(0.86, 0.99, d));
        // two sparkles, always in the same place on the eye
        c = mix(c, vec3(1.0), smoothstep(0.26, 0.22, length((vL.xy - vec2(-0.3, 0.38)) * vec2(1.0, 0.85))));
        c = mix(c, vec3(1.0), smoothstep(0.13, 0.1, length(vL.xy - vec2(0.33, -0.33))));
        vec3 n = normalize(vN), v = normalize(cameraPosition - vW), L = normalize(vec3(0.35, 1.0, 0.45));
        c += vec3(1.0) * pow(max(dot(reflect(-L, n), v), 0.0), 70.0) * 0.55;
        c += uIris * pow(1.0 - max(dot(n, v), 0.0), 3.0) * 0.25;
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}
const CAP = new THREE.SphereGeometry(1, 30, 20, 0, Math.PI * 2, 0, Math.PI * 0.62).rotateX(Math.PI / 2);
const eyeM = (s) => mtx(EYE_POS[(s + 1) / 2].x, 0, EYE_POS[(s + 1) / 2].z, 1, 1, 1, -0.08, s * 0.34, 0);
// both eyes in one mesh; aLocal keeps each vertex's spot on its own eye for the iris pattern
function eyesGeometry(extra = []) {
  const parts = [-1, 1].map((s) => {
    const g = CAP.toNonIndexed();
    g.setAttribute('aLocal', g.attributes.position.clone());
    g.scale(...EYE_SCALE); g.applyMatrix4(eyeM(s));
    return g;
  });
  return mergeAttrs([...parts, ...extra], ['position', 'normal', 'aLocal']);
}
const EYES_GEO = eyesGeometry();
const ARC = new THREE.TorusGeometry(1, 0.24, 8, 24, Math.PI);
// happy eyes ^ ^
const HAPPY_GEO = mergeGeometries([-1, 1].map((s) => ARC.clone().applyMatrix4(mtx(0, 0, 0.17, 0.17, 0.17, 0.17)).applyMatrix4(eyeM(s))));
// face parts are positioned in "head" space: unit body, centre of the body at the origin
const MOUTH_Y = -0.17;
const SMILE_GEO = mergeGeometries([-1, 1].map((s) => ARC.clone().applyMatrix4(mtx(s * 0.055, MOUTH_Y, surfZ(0.05, MOUTH_Y) + 0.004, 0.055, 0.055, 0.05, 0, 0, Math.PI))));
const OH_GEO = SPH.clone().applyMatrix4(mtx(0, MOUTH_Y - 0.03, surfZ(0, MOUTH_Y - 0.03) - 0.01, 0.06, 0.075, 0.03));
const OPEN_GEO = new THREE.CircleGeometry(1, 20, Math.PI, Math.PI).applyMatrix4(mtx(0, MOUTH_Y + 0.01, surfZ(0, MOUTH_Y) + 0.006, 0.11, 0.1, 1, -0.15));
const TONGUE_GEO = new THREE.CircleGeometry(1, 14).applyMatrix4(mtx(0, MOUTH_Y - 0.055, surfZ(0, MOUTH_Y - 0.05) + 0.009, 0.055, 0.035, 1, -0.2));
// the light version's face: eyes and smile in one mesh (the smile takes the dark top of the eye colour)
const LITE_FACE_GEO = (() => {
  const sm = SMILE_GEO.index ? SMILE_GEO.toNonIndexed() : SMILE_GEO.clone();
  sm.setAttribute('aLocal', new THREE.BufferAttribute(new Float32Array(sm.attributes.position.count * 3).fill(0).map((v, i) => (i % 3 === 1 ? 0.5 : 0)), 3));
  return eyesGeometry([sm]);
})();

for (const g of [...Object.values(GEO), EYES_GEO, HAPPY_GEO, SMILE_GEO, OH_GEO, OPEN_GEO, TONGUE_GEO, LITE_FACE_GEO]) g.userData.shared = true;

// Materials for one game (or one preview): made on first use, one per colour.
export function fluffkinKit() {
  const FLUFF_TIME = { value: 0 };
  const cache = new Map();
  const once = (key, make) => cache.get(key) ?? cache.set(key, make()).get(key);
  const mats = {
    plush: k => once('p' + k, () => plushMaterial(FLUFF_COLOURS[k], false, FLUFF_TIME)),
    plushLimb: k => once('l' + k, () => plushMaterial(FLUFF_COLOURS[k], true, FLUFF_TIME)),
    eyes: k => once('e' + k, () => eyeMaterial(FLUFF_COLOURS[k])),
    get ink() { return once('ink', () => new THREE.MeshBasicMaterial({ color: 0x2e1430, toneMapped: false })); },
    get tongue() { return once('tongue', () => new THREE.MeshBasicMaterial({ color: 0xff6f9a, toneMapped: false })); },
  };
  // each creature's limb angles are set just before its ears / paws are drawn (the material is shared)
  function limbMesh(geo, k, ang) { const m = new THREE.Mesh(geo, mats.plushLimb(k)); m.onBeforeRender = (r, sc, cam, g, mat) => { mat.uniforms.uAng.value.copy(ang); mat.uniformsNeedUpdate = true; }; return m; }

  // Make one Fluffkin. r = body radius in metres.
  function makeFluffkin(ci, r = 0.09, lite = false) {
    const k = ci % FLUFF_COLOURS.length, col = FLUFF_COLOURS[k], mat = mats.plush(k);
    const root = new THREE.Group(); // origin at the feet (bottom of the body)
    const body = new THREE.Group(); // squash & stretch around the bottom
    root.add(body);
    const skin = new THREE.Mesh(lite ? GEO.lite : GEO.body, mat);
    skin.scale.setScalar(r);
    skin.position.y = r * 0.93;
    body.add(skin);
    const head = new THREE.Group(); // the face turns a little towards what it looks at
    head.position.y = r * 0.93;
    head.scale.setScalar(r);
    body.add(head);
    // eyes (blink by squashing; ^ ^ when happy)
    const open = new THREE.Group();
    open.position.y = EYE_POS[0].y;
    open.add(new THREE.Mesh(lite ? LITE_FACE_GEO : EYES_GEO, mats.eyes(k)));
    const happy = new THREE.Mesh(HAPPY_GEO, mats.ink); happy.position.y = EYE_POS[0].y; happy.visible = false;
    head.add(open, happy);
    const eyes = [{ open, happy }];
    let smile = null, ohMouth = null, openMouth = null;
    if (!lite) {
      smile = new THREE.Mesh(SMILE_GEO, mats.ink);
      ohMouth = new THREE.Mesh(OH_GEO, mats.ink); ohMouth.visible = false;
      openMouth = new THREE.Group(); openMouth.add(new THREE.Mesh(OPEN_GEO, mats.ink), new THREE.Mesh(TONGUE_GEO, mats.tongue)); openMouth.visible = false;
      head.add(smile, ohMouth, openMouth);
    }
    // ears on springs, and little paws at the sides (each pair is one mesh)
    const ears = [], arms = [], earAng = new THREE.Vector2(), armAng = new THREE.Vector2();
    if (!lite) {
      head.add(limbMesh(GEO.ears, k, earAng));
      const am = limbMesh(GEO.arms, k, armAng); am.scale.setScalar(r); body.add(am);
      for (const s of [-1, 1]) { ears.push({ s, a: 0, v: 0 }); arms.push({ s, a: 0 }); }
    }
    // antenna with a glowing bulb, on a spring
    const ant = new THREE.Group();
    ant.position.set(0, 0.86, 0);
    const antMesh = new THREE.Mesh(GEO.ant, mat);
    const bulb = new THREE.Object3D(); bulb.position.set(0.02, 0.58, 0.15);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: textures().glow, color: col.bulb, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.scale.setScalar(0.55); halo.position.copy(bulb.position);
    halo.visible = !!col.gold && !lite; // only the golden one gets a glow round its bulb
    ant.add(antMesh, bulb, halo);
    head.add(ant);
    const feet = [];

    return {
      root, body, head, skin, eyes, ears, arms, earAng, armAng, ant, bulb, halo, feet, smile, ohMouth, openMouth, col, ci, r, lite,
      squash: 0, squashV: 0, antA: V(), antV: V(), blinkT: Math.random() * 2, blink: 0, mood: 'smile', t: Math.random() * 10, prevVel: V(),
    };
  }

  // spring-y animation; vel = current world velocity, lookAt = world point to face (optional)
  const _q = new THREE.Quaternion(), _v = V(), _w = V();
  function animateFluffkin(f, dt, vel, opts = {}) {
    f.t += dt;
    // squash & stretch from vertical speed, plus a spring for landings
    const acc = _v.copy(vel).sub(f.prevVel).divideScalar(Math.max(dt, 1e-3));
    f.prevVel.copy(vel);
    f.squashV += (-f.squash * 140 - f.squashV * 11) * dt;
    f.squash += f.squashV * dt;
    const stretch = THREE.MathUtils.clamp(Math.abs(vel.y) * 0.08, 0, 0.22) + f.squash;
    const breath = opts.still ? Math.sin(f.t * 2.4) * 0.025 : 0;
    f.body.scale.set(1 - stretch * 0.5 - breath * 0.5, 1 + stretch + breath, 1 - stretch * 0.5 - breath * 0.5);
    // ears and antenna wobble from acceleration
    f.root.getWorldQuaternion(_q).invert();
    _w.copy(acc).applyQuaternion(_q);
    for (const e of f.ears) {
      e.v += (-e.a * 90 - e.v * 7 + (-_w.x * e.s * 0.004 - _w.y * 0.006)) * dt;
      e.a = THREE.MathUtils.clamp(e.a + e.v * dt, -0.7, 0.7);
      const ang = e.a * e.s + (opts.wiggle ? Math.sin(f.t * 22) * 0.25 * e.s : 0);
      if (e.s < 0) f.earAng.x = ang; else f.earAng.y = ang;
    }
    // paws: hang down, fly up in the air, wave when happy or excited
    const happy = f.mood === 'happy';
    for (const a of f.arms) {
      let tgt = 0.15 + Math.sin(f.t * 2.4 + a.s) * 0.06;
      if (opts.air) tgt = 1.1;
      if (happy || opts.wiggle) tgt = 1.4 + Math.sin(f.t * 16 + a.s * 1.3) * 0.5;
      a.a += (tgt - a.a) * Math.min(1, dt * 14);
      if (a.s < 0) f.armAng.x = a.s * a.a; else f.armAng.y = a.s * a.a;
    }
    f.antV.x += (-f.antA.x * 60 - f.antV.x * 5 - _w.z * 0.01) * dt;
    f.antV.z += (-f.antA.z * 60 - f.antV.z * 5 + _w.x * 0.01) * dt;
    f.antA.addScaledVector(f.antV, dt);
    f.ant.rotation.set(f.antA.x + Math.sin(f.t * 1.7) * 0.06, 0, f.antA.z + Math.sin(f.t * 1.3) * 0.06);
    const pulse = 0.5 + 0.5 * Math.sin(f.t * 3);
    if (f.halo.visible) f.halo.material.opacity = 0.35 + pulse * 0.35 + (opts.glow || 0) * 0.3;
    // blinking, happy eyes, mouths
    f.blinkT -= dt;
    if (f.blinkT <= 0) { f.blinkT = 1.5 + Math.random() * 3; f.blink = 0.13; }
    f.blink = Math.max(0, f.blink - dt);
    for (const e of f.eyes) { e.open.visible = !happy; e.happy.visible = happy; e.open.scale.y = f.blink > 0 ? 0.12 : 1; }
    if (f.smile) { f.smile.visible = f.mood === 'smile'; f.ohMouth.visible = f.mood === 'oh'; f.openMouth.visible = happy; }
  }


  return { makeFluffkin, animateFluffkin, time: FLUFF_TIME };
}
