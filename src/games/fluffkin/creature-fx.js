// Soot-Ember (flame) Flumpkin: light leaking out of the vent slits and a
// licking flame on its crest. Measured from flame_body.glb (tools: see
// DEVELOPMENT.md): each slit = [x, y, z (centre, model metres), nx, ny, nz
// (outwards), ax, ay, az (the slit's long axis), length, width].
//
// Two meshes per creature, both in the model's own metres (the caller scales
// them like the body): one merged mesh of soft beams, one for every slit, and
// a flame tongue on the crest that always turns to face you. Their geometry is
// shared by every creature; each creature has its own material clone (same
// shader program) for its colour, its strength and its beam length.
import * as THREE from '@iwsdk/core';

export const FLAME_SLITS = [
  [-0.0266, 0.0451, 0.0429, -0.4928, -0.4068, 0.7692, -0.6295, 0.7769, 0.0075, 0.0259, 0.0228],
  [-0.0264, 0.0455, -0.0438, -0.4855, -0.387, -0.7839, -0.6033, 0.7973, -0.0199, 0.0264, 0.0232],
  [0.027, 0.0469, 0.0436, 0.5114, -0.4007, 0.7602, -0.6687, -0.7412, 0.0591, 0.0267, 0.0228],
  [0.0387, 0.1029, 0.0171, 0.8169, 0.4697, 0.3348, -0.336, 0.8593, -0.3857, 0.0361, 0.0126],
  [-0.0085, 0.1355, -0.0154, -0.6265, 0.5974, -0.5006, -0.4068, -0.7985, -0.4438, 0.051, 0.0122],
  [-0.0418, 0.1022, -0.0153, -0.883, 0.3547, -0.3073, 0.1506, 0.8344, 0.5302, 0.035, 0.011],
  [0.0264, 0.046, -0.0436, 0.4643, -0.3508, -0.8133, -0.6312, -0.7752, -0.026, 0.0262, 0.0229],
  [-0.0076, 0.1377, 0.014, -0.6759, 0.5709, 0.4662, -0.4094, -0.8168, 0.4065, 0.047, 0.0115],
  [0.0464, 0.0462, 0.0218, 0.9278, -0.3331, 0.1679, -0.2599, -0.9001, -0.3498, 0.029, 0.0102],
  [0.0004, 0.0369, -0.0449, 0.0173, -0.5276, -0.8493, 0.0105, -0.8493, 0.5278, 0.0359, 0.0093],
  [-0.0423, 0.1015, 0.0147, -0.8167, 0.4099, 0.4062, 0.1625, 0.8388, -0.5197, 0.034, 0.0112],
  [-0.0462, 0.044, 0.0212, -0.902, -0.384, 0.1973, -0.2804, 0.8685, 0.4087, 0.0287, 0.0094],
  [-0.0451, 0.0409, -0.021, -0.9034, -0.3889, -0.1808, -0.3133, 0.8863, -0.3412, 0.0251, 0.0087],
  [0.0003, 0.0389, 0.0463, -0.0315, -0.5614, 0.827, -0.0174, 0.8276, 0.5611, 0.0328, 0.0089],
  [0.009, 0.1504, 0.0083, 0.7875, 0.2641, 0.5569, -0.0289, -0.8867, 0.4614, 0.0222, 0.0084],
  [0.0055, 0.1221, 0.0271, 0.3645, 0.58, 0.7285, 0.1103, 0.75, -0.6522, 0.0356, 0.0116],
  [0.0384, 0.1033, -0.0177, 0.8711, 0.4489, -0.1992, -0.3577, 0.8579, 0.3689, 0.0362, 0.0117],
  [0.0461, 0.0451, -0.0219, 0.9448, -0.3226, -0.0581, -0.2735, -0.8736, 0.4026, 0.0288, 0.0093],
  [0.0095, 0.1504, -0.0081, 0.6024, 0.3314, -0.7262, -0.0191, -0.9035, -0.4282, 0.0231, 0.0093],
  [0.0071, 0.1296, -0.0215, 0.2436, 0.4517, -0.8583, 0.5139, 0.6903, 0.5092, 0.0175, 0.012],
  [0.0046, 0.1167, -0.0308, 0.157, 0.7027, -0.694, 0.6941, -0.5784, -0.4286, 0.0125, 0.0114]
];
export const FLAME_CREST = { x: 0, y: .15, z: 0, h: .09, w: .06 };
// the eye sockets: no eyeballs, the fire inside pours out of them too (Kas, 18:54)
export const FLAME_EYES = [-1, 1].map(s => [s * .0245, .082, .04, s * .28, 0, .96, 0, 1, 0, .02, .02]);


const RINGS = 4, SEG = 10, BEAM_LEN = .038;
function beamsGeo(slits) {
  const base = [], dir = [], off = [], tt = [], seed = [], idx = [];
  const n = new THREE.Vector3(), ax = new THREE.Vector3(), bx = new THREE.Vector3();
  slits.forEach((s, k) => {
    n.set(s[3], s[4], s[5]).normalize(); ax.set(s[6], s[7], s[8]).normalize(); bx.crossVectors(n, ax).normalize();
    const major = s[9] * .42, minor = Math.min(.006, Math.max(.0025, s[10] * .3));
    const v0 = base.length / 3;
    for (let r = 0; r <= RINGS; r++) for (let i = 0; i < SEG; i++) {
      const a = i / SEG * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a);
      base.push(s[0] - n.x * .002, s[1] - n.y * .002, s[2] - n.z * .002);
      dir.push(n.x, n.y, n.z);
      off.push(ax.x * major * c + bx.x * minor * sn, ax.y * major * c + bx.y * minor * sn, ax.z * major * c + bx.z * minor * sn);
      tt.push(r / RINGS); seed.push(k * .37);
    }
    for (let r = 0; r < RINGS; r++) for (let i = 0; i < SEG; i++) {
      const a = v0 + r * SEG + i, b = v0 + r * SEG + (i + 1) % SEG, c = a + SEG, d = b + SEG;
      idx.push(a, c, b, b, c, d);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(base, 3));
  g.setAttribute('aDir', new THREE.Float32BufferAttribute(dir, 3));
  g.setAttribute('aOff', new THREE.Float32BufferAttribute(off, 3));
  g.setAttribute('aT', new THREE.Float32BufferAttribute(tt, 1));
  g.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 1));
  g.setIndex(idx);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .09, 0), .16);
  g.userData.shared = true;
  return g;
}
function crestGeo() {
  // a quad, 6 rows high so the tongue can sway
  const pos = [], t = [], s = [], idx = [];
  for (let r = 0; r <= 6; r++) for (const x of [-1, 1]) { pos.push(0, 0, 0); t.push(r / 6); s.push(x); }
  for (let r = 0; r < 6; r++) { const a = r * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aT', new THREE.Float32BufferAttribute(t, 1));
  g.setAttribute('aS', new THREE.Float32BufferAttribute(s, 1));
  g.setIndex(idx);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .17, 0), .1);
  g.userData.shared = true;
  return g;
}

const beamMat = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
  uniforms: { uCol: { value: new THREE.Color() }, uK: { value: 1 }, uLen: { value: 1 }, uTime: { value: 0 } },
  vertexShader: `attribute vec3 aDir; attribute vec3 aOff; attribute float aT; attribute float aSeed;
    uniform float uLen, uTime; varying float vT; varying float vF; varying float vSeed;
    void main() {
      float flick = 1.0 + 0.18 * sin(uTime * 11.0 + aSeed * 9.0) + 0.1 * sin(uTime * 23.0 + aSeed * 4.0);
      vec3 p = position + aOff * (1.0 + aT * 1.3) + aDir * aT * ${BEAM_LEN} * uLen * flick;
      vec4 w = modelMatrix * vec4(p, 1.0);
      vec3 nrm = normalize(mat3(modelMatrix) * aOff);
      vF = abs(dot(nrm, normalize(cameraPosition - w.xyz)));
      vT = aT; vSeed = aSeed;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: `uniform vec3 uCol; uniform float uK, uTime; varying float vT; varying float vF; varying float vSeed;
    void main() {
      float a = pow(vF, 1.8) * pow(1.0 - vT, 2.0) * smoothstep(0.0, 0.15, vT);
      a *= 0.75 + 0.25 * sin(vT * 14.0 - uTime * 9.0 + vSeed * 6.0);
      vec3 c = mix(vec3(1.0), uCol, clamp(0.25 + vT * 1.2, 0.0, 1.0));
      // additive, with alpha = brightness so dark parts stay see-through over passthrough
      float k = clamp(a * uK, 0.0, 1.0); gl_FragColor = vec4(c, k);
    }`,
});
const crestMat = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
  uniforms: { uCol: { value: new THREE.Color() }, uK: { value: 1 }, uLen: { value: 1 }, uTime: { value: 0 }, uTip: { value: new THREE.Vector3(FLAME_CREST.x, FLAME_CREST.y, FLAME_CREST.z) }, uSize: { value: new THREE.Vector2(FLAME_CREST.w, FLAME_CREST.h) } },
  vertexShader: `attribute float aT; attribute float aS; uniform vec3 uTip; uniform vec2 uSize; uniform float uLen, uTime;
    varying vec2 vP;
    void main() {
      vec3 wc = (modelMatrix * vec4(uTip, 1.0)).xyz;
      vec3 up4 = (modelMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz; float sc = length(up4); vec3 up = up4 / sc;
      vec3 v = normalize(cameraPosition - wc); vec3 right = cross(up, v); right = length(right) < 1e-4 ? vec3(1.0, 0.0, 0.0) : normalize(right);
      float h = uSize.y * (0.8 + 0.3 * uLen);
      float sway = 0.18 * aT * aT * sin(uTime * 5.0 + aT * 3.0);
      vec3 p = wc + right * (aS * uSize.x * 0.5 + sway * uSize.x) * sc + up * (aT - 0.12) * h * sc;
      vP = vec2(aS, aT);
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
    }`,
  fragmentShader: `uniform vec3 uCol; uniform float uK, uTime; varying vec2 vP;
    void main() {
      float t = vP.y;
      float x = vP.x + 0.22 * t * sin(t * 7.0 - uTime * 8.0) + 0.08 * t * sin(t * 17.0 - uTime * 13.0);
      float w = max(0.002, 0.85 * pow(1.0 - t, 1.1) * (0.85 + 0.15 * sin(uTime * 9.0 + t * 5.0)));
      float a = (1.0 - smoothstep(w * 0.25, w, abs(x))) * smoothstep(0.0, 0.12, t) * (1.0 - smoothstep(0.8, 1.0, t));
      // a second, thinner tongue licking up beside the first
      float x2 = vP.x - 0.35 + 0.3 * t * sin(t * 6.0 - uTime * 10.0 + 1.7);
      float w2 = max(0.002, 0.35 * pow(max(0.0, 1.0 - t * 1.4), 1.2));
      a = max(a, 0.7 * (1.0 - smoothstep(w2 * 0.2, w2, abs(x2))) * smoothstep(0.05, 0.2, t) * step(t, 0.7));
      vec3 c = mix(vec3(1.0, 0.97, 0.9), uCol, clamp(t * 1.6 + abs(x) * 0.5, 0.0, 1.0));
      float k = clamp(a * uK * 0.9, 0.0, 1.0); gl_FragColor = vec4(c, k);
    }`,
});

// The shared geometry and the two base materials (made on first use).
let SHARED = null;
export function leakFx() {
  SHARED ??= { beams: beamsGeo([...FLAME_SLITS, ...FLAME_EYES]), crest: crestGeo(), beamMat: beamMat(), crestMat: crestMat() };
  return SHARED;
}
// One creature's leaks: { meshes, set(colourHex, strength, length, time) }
export function makeLeaks() {
  const S = leakFx();
  const bm = S.beamMat.clone(), cm = S.crestMat.clone();
  const beams = new THREE.Mesh(S.beams, bm); beams.renderOrder = 3;
  const crest = new THREE.Mesh(S.crest, cm); crest.renderOrder = 3; crest.frustumCulled = false;
  return {
    meshes: [beams, crest],
    set(col, k, len, t) {
      for (const m of [bm, cm]) { m.uniforms.uCol.value.set(col); m.uniforms.uK.value = k; m.uniforms.uLen.value = len; m.uniforms.uTime.value = t; }
    },
    dispose() { bm.dispose(); cm.dispose(); },
  };
}

// ---- the whole creature as living fire (Kas, 19:34: "think of Calcifer") ----
// Soft body: the body's own material bends and breathes in its vertex shader
// (jelly lean into its motion, a slow wobble), and the fire inside shows at its
// edges (a flickering rim glow in its colour). Patched onto the creature's own
// material clone; every clone shares one program (customProgramCacheKey).
const SOFT_VERT = `
  float hY = clamp(position.y / uSoft.w, 0.0, 1.0);
  transformed.xz += uLean * hY * hY;
  transformed += objectNormal * uSoft.x * (sin(uSoft.y * 3.1 + position.y * 70.0) * 0.6 + sin(uSoft.y * 4.7 + position.x * 60.0 + position.z * 50.0) * 0.4);`;
export function softBody(mat, height) {
  const U = { uSoft: { value: new THREE.Vector4(.0012, 0, 0, height) }, uLean: { value: new THREE.Vector2() }, uRimCol: { value: new THREE.Color() }, uRim: { value: 1 } };
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 uSoft; uniform vec2 uLean;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>' + SOFT_VERT);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uRimCol; uniform float uRim;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float rimF = 1.0 - abs(dot(normal, normalize(vViewPosition)));
        totalEmissiveRadiance += uRimCol * (pow(rimF, 1.5) * uRim + 0.05 * uRim);`);
  };
  mat.customProgramCacheKey = () => 'flumpkin-soft';
  mat.needsUpdate = true;
  return U;
}

// Fire shell: a second, slightly bigger copy of the body (its middle LOD) drawn
// as additive flame: bright at the silhouette, licking upwards, flickering,
// thin over the face so the eyes stay clear. It wobbles and leans with the body.
export function makeFireShell(geo, height) {
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    uniforms: { uCol: { value: new THREE.Color() }, uK: { value: 1 }, uTime: { value: 0 }, uSoft: { value: new THREE.Vector4(.0012, 0, 0, height) }, uLean: { value: new THREE.Vector2() } },
    vertexShader: `uniform float uTime; uniform vec4 uSoft; uniform vec2 uLean; varying vec3 vN; varying vec3 vW; varying vec3 vL;
      void main() {
        vec3 transformed = position, objectNormal = normal;
        float hY = clamp(position.y / uSoft.w, 0.0, 1.0);
        // pushed out along its normal, more towards the top, flickering: the flames' outer edge
        float flick = 0.5 + 0.5 * sin(uTime * 9.0 + position.y * 90.0 + position.x * 40.0) * sin(uTime * 6.3 + position.z * 70.0);
        transformed += normal * (0.0035 + 0.006 * hY * flick);
        transformed.y += 0.012 * hY * hY * flick;
        transformed.xz += uLean * hY * hY;
        vL = position;
        vN = normalize(mat3(modelMatrix) * normal);
        vec4 w = modelMatrix * vec4(transformed, 1.0); vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `uniform vec3 uCol; uniform float uK, uTime; uniform vec4 uSoft; varying vec3 vN; varying vec3 vW; varying vec3 vL;
      void main() {
        float rim = 1.0 - abs(dot(normalize(vN), normalize(cameraPosition - vW)));
        float hY = clamp(vL.y / uSoft.w, 0.0, 1.0);
        // flames: bands scrolling upwards, broken up so they lick
        float ang = atan(vL.z, vL.x);
        float f1 = 0.5 + 0.5 * sin(vL.y * 160.0 - uTime * 7.0 + sin(ang * 5.0 + uTime * 2.0) * 2.0);
        float f2 = 0.5 + 0.5 * sin(vL.y * 95.0 - uTime * 4.6 + ang * 7.0);
        float flame = mix(f1, f2, 0.5);
        float a = (pow(rim, 1.4) * (0.55 + 0.7 * flame) + 0.10 * flame * hY) * (0.6 + 0.6 * hY);
        vec3 c = mix(vec3(1.0, 0.95, 0.8), uCol, clamp(rim * 1.3 + hY * 0.3, 0.0, 1.0));
        gl_FragColor = vec4(c, clamp(a * uK, 0.0, 1.0));
      }`,
  });
  const mesh = new THREE.Mesh(geo, m); mesh.renderOrder = 3;
  return {
    mesh, U: m.uniforms,
    set(col, k, t, lean) { m.uniforms.uCol.value.set(col); m.uniforms.uK.value = k; m.uniforms.uTime.value = t; m.uniforms.uSoft.value.y = t; m.uniforms.uLean.value.copy(lean); },
    dispose() { m.dispose(); },
  };
}

// Calcifer eyes: big, white-hot, glowing, with a thin rim of its colour.
export function eyeWhiteMaterial(col) {
  return new THREE.ShaderMaterial({
    toneMapped: false,
    uniforms: { uCol: { value: new THREE.Color(col) }, uK: { value: 1 }, uTime: { value: 0 } },
    vertexShader: `varying vec3 vN; varying vec3 vW; void main() { vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec3 uCol; uniform float uK; varying vec3 vN; varying vec3 vW;
      void main() {
        float f = abs(dot(normalize(vN), normalize(cameraPosition - vW)));
        vec3 c = mix(uCol, vec3(1.0, 0.99, 0.95), smoothstep(0.15, 0.55, f));
        gl_FragColor = vec4(min(c * uK, vec3(1.0)), 1.0);
      }`,
  });
}
