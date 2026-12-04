// Flumpkins, the mochi version (0.14, Kas 2026-12-04): a squat, flat-bottomed
// gumdrop of soft gummy vinyl with big 3D eyes that follow you, long bendy
// soot-sprite arms with mitten hands (all the emotion is in the arms), tiny
// stubby feet, and eyebrows. Everything is built and animated in code: no
// model files, no bones.
//
// Per creature there are four draw calls: the body (with feet), both eyes
// (one mesh; pupils, catchlights and eyelids are drawn by its shader, so the
// eyeballs keep real depth in stereo), the "ink" (both arms, both hands and
// both brows in one small mesh whose vertices are rewritten every frame from
// curves), and one mouth. The little ones in the jar are body + eyes only.
//
// Units: a Flumpkin is built at body radius 1 and scaled to r. The root's
// origin is on the ground between the feet; the body's middle is at cy * r.
import * as THREE from '@iwsdk/core';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export const FLUFF_COLOURS = [
  { name: 'pink', base: '#ff6fae', light: '#ffc6e0', dark: '#c4306f', belly: '#fff0f6', iris: '#ff4f9a', bulb: 0xff9ecb, css: '#ff5fa8' },
  { name: 'green', base: '#3fd69a', light: '#b8f7dc', dark: '#118a5e', belly: '#effff7', iris: '#13b878', bulb: 0x7dffcf, css: '#22c98a' },
  { name: 'blue', base: '#4f9dff', light: '#c4e0ff', dark: '#1f59c2', belly: '#f0f7ff', iris: '#2f7cf0', bulb: 0x8fd0ff, css: '#3d95ff' },
  { name: 'yellow', base: '#ffcb2e', light: '#fff1ad', dark: '#cf8a00', belly: '#fffbea', iris: '#e59a00', bulb: 0xffe066, css: '#ffc21a' },
  { name: 'purple', base: '#9d74ff', light: '#ddd2ff', dark: '#5a34c4', belly: '#f6f2ff', iris: '#7b4cf0', bulb: 0xc5b0ff, css: '#9466ff' },
  { name: 'orange', base: '#ff8a3a', light: '#ffd3b0', dark: '#c94f00', belly: '#fff5ec', iris: '#f06a10', bulb: 0xffb27a, css: '#ff7d26' },
  // the rare golden one (not in the normal mix): glitters and is quick
  { name: 'golden', base: '#ffcd45', light: '#fff3b8', dark: '#c48600', belly: '#fffbe6', iris: '#d99000', bulb: 0xfff3b0, css: '#ffb800', gold: true },
];
export const GOLD = 6;

// Each colour has its own shape and temper, so the six read as six characters:
// w/h stretch the body; eye = eye size; arm = arm length; bounce = how lively.
const BUILD = [
  { w: 1.0, h: 1.0, eye: 1.0, arm: 1.0, bounce: 1.0 },   // pink: the classic
  { w: 1.08, h: .9, eye: .94, arm: .95, bounce: .85 },   // green: wide and easygoing
  { w: .94, h: 1.12, eye: 1.08, arm: 1.08, bounce: 1.1 }, // blue: tall, big-eyed, curious
  { w: 1.04, h: .96, eye: 1.0, arm: 1.12, bounce: 1.25 }, // yellow: bouncy, long arms
  { w: .96, h: 1.05, eye: 1.12, arm: 1.0, bounce: .9 },   // purple: shy, biggest eyes
  { w: 1.1, h: .92, eye: .95, arm: 1.05, bounce: 1.15 },  // orange: chunky and cheeky
  { w: 1.0, h: 1.02, eye: 1.05, arm: 1.05, bounce: 1.3 }, // golden
];

// ---- the body: a gumdrop, flat underneath with a soft rounded edge, a fuller
// tummy in front and a flatter back, so it reads as a creature, not a ball ----
const H = 1.52;            // body height (unit body)
export const BODY_CY = .72; // the middle of the body, for hits and bubbles
const PROFILE = (() => {
  const pts = [[0, 0], [.5, 0], [.66, .006], [.77, .022], [.86, .055], [.93, .11], [.975, .19], [.996, .3]];
  for (let i = 0; i <= 16; i++) {
    const t = (i / 16) * Math.PI / 2;
    pts.push([i === 16 ? 0 : Math.pow(Math.cos(t), .85), .42 + 1.1 * Math.sin(t)]);
  }
  return pts;
})();
// radius of the round profile at height y (unit body)
function radiusAt(y) {
  for (let i = 1; i < PROFILE.length; i++) {
    const [x0, y0] = PROFILE[i - 1], [x1, y1] = PROFILE[i];
    if (y <= y1) return y1 === y0 ? x1 : x0 + (x1 - x0) * clamp((y - y0) / (y1 - y0), 0, 1);
  }
  return 0;
}
// front a little fuller (tummy and cheeks), back a little flatter
const frontK = y => 1 + .08 * Math.exp(-(((y - .5) / .42) ** 2));
const BACK_K = .92;
// z of the front surface at (x, y), so face parts sit right on it
const surfZ = (x, y) => Math.sqrt(Math.max(0, radiusAt(y) ** 2 - x * x)) * frontK(y);

function toned(geo, tone, m) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (m) g.applyMatrix4(m);
  g.setAttribute('aTone', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(tone), 1));
  return g;
}
function merge(list, names) {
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
const mtx = (x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(sx, sy, sz));
function bodyGeo(seg) {
  const g = new THREE.LatheGeometry(PROFILE.map(([x, y]) => new THREE.Vector2(x, y)), seg);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const z = p.getZ(i); p.setZ(i, z * (z > 0 ? frontK(p.getY(i)) : BACK_K)); }
  g.computeVertexNormals();
  return g;
}
// tiny stubby feet peeking out in front (dark, like the arms)
const FEET = [-1, 1].map(s => toned(new THREE.SphereGeometry(1, 12, 8), 3, mtx(s * .36, .05, .76, .17, .085, .24, 0, s * .2, 0)));
// a little curl of a tuft on top, and a round tail at the back
const TUFT = toned(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, 1.42, .02), V(0, 1.6, .02), V(.02, 1.72, .1), V(.0, 1.7, .2), V(-.02, 1.62, .2)]), 14, .045, 7, false), .5);
const TUFT_END = toned(new THREE.SphereGeometry(1, 8, 6), .5, mtx(-.02, 1.62, .2, .045, .045, .045));
const TAIL = toned(new THREE.SphereGeometry(1, 12, 9), .5, mtx(0, .32, -.9, .17, .16, .15));
// ears: soft rounded leaves with a pink inside, standing up from a pivot in the top of the head
const EAR_PIVOT = s => [s * .44, 1.22, -.04];
function earParts(seg) {
  return [toned(new THREE.SphereGeometry(1, seg, seg - 3), .5, mtx(0, .25, 0, .19, .3, .11)), toned(new THREE.SphereGeometry(1, seg, seg - 3), 1, mtx(0, .27, .07, .11, .2, .05))];
}
// both ears in one mesh: each vertex knows its pivot and side; the shader turns each ear
const EARS_GEO = (() => {
  const parts = [];
  for (const s of [-1, 1]) {
    const pv = EAR_PIVOT(s), m = mtx(pv[0], pv[1], pv[2], 1, 1, 1, -.15, 0, -s * .38);
    for (const g of earParts(14)) {
      g.applyMatrix4(m);
      const n = g.attributes.position.count;
      g.setAttribute('aPivot', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => pv[i % 3]), 3));
      g.setAttribute('aSide', new THREE.BufferAttribute(new Float32Array(n).fill(s), 1));
      parts.push(g);
    }
  }
  return merge(parts, ['position', 'normal', 'aTone', 'aPivot', 'aSide']);
})();
const LITE_EARS = [-1, 1].flatMap(s => { const pv = EAR_PIVOT(s), m = mtx(pv[0], pv[1], pv[2], 1, 1, 1, -.15, 0, -s * .38); return earParts(8).map(g => g.applyMatrix4(m)); });
const BODY_GEO = merge([toned(bodyGeo(48), 0), ...FEET, TUFT, TUFT_END, TAIL], ['position', 'normal', 'aTone']);
const LITE_GEO = merge([toned(bodyGeo(20), 0), ...LITE_EARS], ['position', 'normal', 'aTone']);

// ---- eyes: set into the face, only a little proud of it, mostly dark ----
const EYE_R = .27, EYE_Y = .68, EYE_X = .36;
const EYE_SCALE = [1, 1.08, .72];
const eyeCentre = (s, size) => V(s * EYE_X, EYE_Y, surfZ(EYE_X, EYE_Y) - EYE_R * size * EYE_SCALE[2] * .5);
function eyesGeo(size, seg) {
  const parts = [-1, 1].map(s => {
    const g = new THREE.SphereGeometry(1, seg, Math.round(seg * .7)).toNonIndexed();
    g.setAttribute('aLocal', g.attributes.position.clone());
    g.setAttribute('aSide', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(s), 1));
    g.applyMatrix4(mtx(...eyeCentre(s, size).toArray(), EYE_R * size * EYE_SCALE[0], EYE_R * size * EYE_SCALE[1], EYE_R * size * EYE_SCALE[2]));
    return g;
  });
  return merge(parts, ['position', 'normal', 'aLocal', 'aSide']);
}
const EYE_GEOS = new Map();
const eyeGeoFor = (size, lite) => { const key = size + (lite ? 'l' : ''); if (!EYE_GEOS.has(key)) { const g = eyesGeo(size, lite ? 14 : 30); g.userData.shared = true; EYE_GEOS.set(key, g); } return EYE_GEOS.get(key); };

// ---- mouths (one visible at a time) ----
const MOUTH_Y = .34;
const ARC = new THREE.TorusGeometry(1, .26, 8, 20, Math.PI);
const SMILE_GEO = ARC.clone().applyMatrix4(mtx(0, MOUTH_Y + .02, surfZ(0, MOUTH_Y) + .004, .075, .06, .05, 0, 0, Math.PI));
const OH_GEO = new THREE.SphereGeometry(1, 14, 10).applyMatrix4(mtx(0, MOUTH_Y - .01, surfZ(0, MOUTH_Y) - .02, .06, .075, .04));
const GRIN_GEO = new THREE.CircleGeometry(1, 20, Math.PI, Math.PI).applyMatrix4(mtx(0, MOUTH_Y + .035, surfZ(0, MOUTH_Y) + .006, .12, .11, 1, -.2));
const TONGUE_GEO = new THREE.SphereGeometry(1, 12, 8).applyMatrix4(mtx(.015, MOUTH_Y - .045, surfZ(0, MOUTH_Y - .04) + .01, .055, .05, .03, -.3));
for (const g of [BODY_GEO, LITE_GEO, EARS_GEO, SMILE_GEO, OH_GEO, GRIN_GEO, TONGUE_GEO]) g.userData.shared = true;

// ---- the coat: soft gummy vinyl, matte, with light glowing through the edges ----
function skinMaterial(col, T, ears) {
  return new THREE.ShaderMaterial({
    defines: ears ? { EARS: 1 } : {},
    uniforms: { uEar: { value: new THREE.Vector4() },
      uBase: { value: new THREE.Color(col.base) }, uLight: { value: new THREE.Color(col.light) }, uDark: { value: new THREE.Color(col.dark) },
      uBelly: { value: new THREE.Color(col.belly) }, uTime: T, uGold: { value: col.gold ? 1 : 0 }, uH: { value: H },
    },
    vertexShader: `
      attribute float aTone;
      #ifdef EARS
      attribute vec3 aPivot; attribute float aSide; uniform vec4 uEar; // x/y: left/right flop, z/w: left/right fold back
      #endif
      varying vec3 vN; varying vec3 vW; varying vec3 vP; varying float vTone;
      void main() {
        vec3 p = position, nn = normal;
        #ifdef EARS
        float a = aSide < 0.0 ? uEar.x : uEar.y, b = aSide < 0.0 ? uEar.z : uEar.w;
        vec3 q = p - aPivot;
        float cb = cos(b), sb = sin(b); q.yz = mat2(cb, sb, -sb, cb) * q.yz; nn.yz = mat2(cb, sb, -sb, cb) * nn.yz;
        float ca = cos(a), sa = sin(a); q.xy = mat2(ca, sa, -sa, ca) * q.xy; nn.xy = mat2(ca, sa, -sa, ca) * nn.xy;
        p = aPivot + q;
        #endif
        vP = p; vTone = aTone;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vW = wp.xyz; vN = normalize(mat3(modelMatrix) * nn);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform vec3 uBase, uLight, uDark, uBelly; uniform float uTime, uGold, uH;
      varying vec3 vN; varying vec3 vW; varying vec3 vP; varying float vTone;
      float hash3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      void main() {
        vec3 n = normalize(vN), v = normalize(cameraPosition - vW), L = normalize(vec3(0.35, 1.0, 0.45));
        if (vTone > 2.5) {
          // feet: the same soft charcoal as the arms
          float w = clamp((dot(n, L) + 0.6) / 1.6, 0.0, 1.0);
          gl_FragColor = vec4(vec3(0.045, 0.035, 0.055) * (0.7 + 0.6 * w) + pow(1.0 - max(dot(n, v), 0.0), 3.0) * 0.06, 1.0);
          #include <colorspace_fragment>
          return;
        }
        float h = clamp(vP.y / uH, 0.0, 1.0);
        vec3 c = mix(mix(uDark, uBase, smoothstep(0.0, 0.42, h)), uLight, smoothstep(0.6, 1.05, h) * 0.38);
        if (vTone > 0.75) c = mix(uBelly, vec3(1.0, 0.62, 0.74), 0.55);          // inside of the ears
        else if (vTone > 0.25) c = mix(uBase, uLight, 0.18);                       // ears, tuft, tail
        // a soft cream tummy low on the front
        vec3 d = normalize(vP - vec3(0.0, 0.6, 0.0));
        if (vTone < 0.25) c = mix(c, uBelly, smoothstep(0.62, 0.84, dot(d, normalize(vec3(0.0, -0.5, 1.0)))) * 0.6);
        // rosy cheeks under the eyes
        float bl = max(smoothstep(0.975, 0.992, dot(d, normalize(vec3(0.66, -0.2, 0.72)))), smoothstep(0.975, 0.992, dot(d, normalize(vec3(-0.66, -0.2, 0.72)))));
        c = mix(c, mix(uLight, vec3(1.0, 0.55, 0.66), 0.65), bl * 0.45 * step(vTone, 0.25));
        // wrapped light with coloured (not grey) shade, like light inside a gummy
        float wrap = clamp((dot(n, L) + 0.55) / 1.55, 0.0, 1.0);
        vec3 shade = mix(uDark * 0.75, c, 0.35);
        vec3 lit = mix(shade, c * 1.08, wrap) * mix(0.86, 1.04, 0.5 + 0.5 * n.y);
        // sits on the ground: a little darker right at the bottom
        lit *= mix(0.62, 1.0, smoothstep(0.0, 0.22, vP.y));
        // light glowing through the thin edges, and through from behind
        float nv = max(dot(n, v), 0.0);
        lit += mix(uLight, vec3(1.0), 0.25) * pow(1.0 - nv, 2.4) * 0.42;
        lit += uLight * pow(max(dot(-v, L), 0.0), 3.0) * pow(1.0 - nv, 1.5) * 0.35;
        // a broad, soft matte sheen (no plastic glare)
        vec3 hv = normalize(L + v);
        lit += vec3(1.0) * (pow(max(dot(n, hv), 0.0), 18.0) * 0.12 + pow(max(dot(n, hv), 0.0), 90.0) * 0.12);
        if (uGold > 0.5) { float g = hash3(floor(vP * 34.0)); lit += vec3(1.0, 0.95, 0.75) * step(0.93, g) * pow(0.5 + 0.5 * sin(uTime * 7.0 + g * 60.0), 6.0) * 1.4; lit *= 1.06; }
        gl_FragColor = vec4(lit, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// The eyes: white eyeballs, a big iris and pupil that turn to look at things,
// catchlights that stay put, and skin-coloured lids (blink, squint, ^ ^ happy,
// wink) drawn on the same eyeball so they never come apart from it.
function eyeMaterial(col) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uIris: { value: new THREE.Color(col.iris) }, uSkin: { value: new THREE.Color(col.base) }, uSkinL: { value: new THREE.Color(col.light) },
      uLookL: { value: V(0, 0, 1) }, uLookR: { value: V(0, 0, 1) }, uLidL: { value: new THREE.Vector2(.15, 0) }, uLidR: { value: new THREE.Vector2(.15, 0) }, uPupil: { value: 1 },
    },
    vertexShader: `
      attribute vec3 aLocal; attribute float aSide;
      varying vec3 vL; varying vec3 vN; varying vec3 vW; varying float vSide;
      void main() {
        vL = aLocal; vSide = aSide;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz; vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform vec3 uIris, uSkin, uSkinL, uLookL, uLookR; uniform vec2 uLidL, uLidR; uniform float uPupil;
      varying vec3 vL; varying vec3 vN; varying vec3 vW; varying float vSide;
      void main() {
        vec3 p = normalize(vL);
        vec3 look = vSide < 0.0 ? uLookL : uLookR;
        vec2 lid = vSide < 0.0 ? uLidL : uLidR;   // x: upper lid 0 open .. 1 shut; y: lower lid 0 .. 1 (^ ^)
        vec3 n = normalize(vN), v = normalize(cameraPosition - vW), L = normalize(vec3(0.35, 1.0, 0.45));
        float x2 = p.x * p.x;
        float topEdge = mix(1.02, -0.12, lid.x) - 0.2 * x2;
        float botEdge = mix(-1.05, -0.05, lid.y) + lid.y * 0.42 * (1.0 - x2);
        if (p.y > topEdge || p.y < botEdge) {
          // eyelid: soft skin, with a dark lash line along the upper lid's edge
          float w = clamp((dot(n, L) + 0.55) / 1.55, 0.0, 1.0);
          vec3 c = mix(uSkin * 0.7, mix(uSkin, uSkinL, 0.25), w);
          c += uSkinL * pow(1.0 - max(dot(n, v), 0.0), 2.4) * 0.35;
          if (p.y > topEdge && p.y - topEdge < 0.09 && lid.x < 0.97) c = mix(c, vec3(0.12, 0.08, 0.16), 0.85);
          if (p.y < botEdge && botEdge - p.y < 0.07 && lid.y > 0.3) c = mix(c, vec3(0.12, 0.08, 0.16), 0.7);
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
          return;
        }
        // eyeball, iris and pupil
        float a = dot(p, look);
        vec3 c = mix(vec3(0.86, 0.88, 0.95), vec3(0.99, 0.99, 1.0), smoothstep(-0.2, 0.9, p.z));
        // a big dark eye: the iris fills most of it, only a sliver of white at the edge
        float iris = smoothstep(0.42, 0.45, a);
        vec3 ic = mix(uIris * 0.35, mix(uIris, vec3(1.0), 0.12), smoothstep(0.5, 0.95, a) * smoothstep(0.35, -0.55, p.y - look.y));
        ic = mix(vec3(0.07, 0.04, 0.1), ic, smoothstep(0.44, 0.52, a));
        c = mix(c, ic, iris);
        c = mix(c, vec3(0.03, 0.02, 0.05), smoothstep(0.72 + 0.12 * (1.0 - uPupil), 0.74 + 0.12 * (1.0 - uPupil), a));
        // a soft shadow from the upper lid onto the eyeball
        c *= mix(0.72, 1.0, smoothstep(0.0, 0.22, topEdge - p.y));
        // catchlights: fixed on the eye, wherever it looks
        float s1 = smoothstep(0.972, 0.982, dot(p, normalize(vec3(-0.3, 0.4, 0.87))));
        float s2 = smoothstep(0.993, 0.996, dot(p, normalize(vec3(0.3, -0.25, 0.92))));
        c = mix(c, vec3(1.0), max(s1, s2 * 0.9));
        c += vec3(1.0) * pow(max(dot(reflect(-L, n), v), 0.0), 80.0) * 0.35;
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// ---- the "ink": arms, hands and brows, rebuilt every frame from curves ----
const ARM_SEG = 12, RAD = 7, HAND_W = 10, HAND_H = 7, BROW_SEG = 7;
const ARM_V = (ARM_SEG + 1) * RAD, HAND_V = (HAND_H + 1) * (HAND_W + 1), BROW_V = (BROW_SEG + 1) * RAD;
const INK_V = 2 * (ARM_V + HAND_V + BROW_V);
const INK_INDEX = (() => {
  const idx = [];
  const tube = (base, segs) => { for (let i = 0; i < segs; i++) for (let j = 0; j < RAD - 1; j++) { const a = base + i * RAD + j, b = a + RAD; idx.push(a, b, a + 1, b, b + 1, a + 1); } };
  const sphere = base => { for (let i = 0; i < HAND_H; i++) for (let j = 0; j < HAND_W; j++) { const a = base + i * (HAND_W + 1) + j, b = a + HAND_W + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); } };
  for (let s = 0; s < 2; s++) { const o = s * (ARM_V + HAND_V + BROW_V); tube(o, ARM_SEG); sphere(o + ARM_V); tube(o + ARM_V + HAND_V, BROW_SEG); }
  return idx;
})();
// a unit sphere for the mitten hands (row by row)
const HAND_UNIT = (() => { const a = []; for (let i = 0; i <= HAND_H; i++) { const th = (i / HAND_H) * Math.PI; for (let j = 0; j <= HAND_W; j++) { const ph = (j / HAND_W) * Math.PI * 2; a.push([Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)]); } } return a; })();
function inkGeometry() {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(INK_V * 3), 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(INK_V * 3), 3).setUsage(THREE.DynamicDrawUsage));
  g.setIndex(INK_INDEX);
  g.boundingSphere = new THREE.Sphere(V(0, .7, 0), 2.4);
  return g;
}
const _t = V(), _n = V(), _b = V(), _p = V(), _ref = V(), _q0 = V(), _q1 = V();
// write a tube along a quadratic curve a -> c -> b, radius radius(u)
function writeTube(pos, nor, base, segs, a, c, b, radius) {
  let k = base * 3;
  _ref.set(0, 0, 1);
  for (let i = 0; i <= segs; i++) {
    const u = i / segs, iu = 1 - u;
    _p.set(iu * iu * a.x + 2 * iu * u * c.x + u * u * b.x, iu * iu * a.y + 2 * iu * u * c.y + u * u * b.y, iu * iu * a.z + 2 * iu * u * c.z + u * u * b.z);
    _q0.subVectors(c, a).multiplyScalar(2 * iu); _q1.subVectors(b, c).multiplyScalar(2 * u);
    _t.addVectors(_q0, _q1); if (_t.lengthSq() < 1e-10) _t.set(0, 1, 0); _t.normalize();
    _n.crossVectors(_t, _ref); if (_n.lengthSq() < 1e-4) { _ref.set(1, 0, 0); _n.crossVectors(_t, _ref); } _n.normalize();
    _b.crossVectors(_t, _n);
    const r = radius(u);
    for (let j = 0; j < RAD; j++) {
      const th = (j / (RAD - 1)) * Math.PI * 2, cs = Math.cos(th), sn = Math.sin(th);
      const nx = _n.x * cs + _b.x * sn, ny = _n.y * cs + _b.y * sn, nz = _n.z * cs + _b.z * sn;
      pos[k] = _p.x + nx * r; pos[k + 1] = _p.y + ny * r; pos[k + 2] = _p.z + nz * r;
      nor[k] = nx; nor[k + 1] = ny; nor[k + 2] = nz; k += 3;
    }
  }
}
function writeHand(pos, nor, base, at, sx, sy, sz) {
  let k = base * 3;
  for (const [x, y, z] of HAND_UNIT) {
    pos[k] = at.x + x * sx; pos[k + 1] = at.y + y * sy; pos[k + 2] = at.z + z * sz;
    const l = Math.hypot(x / sx, y / sy, z / sz) || 1;
    nor[k] = x / sx / l; nor[k + 1] = y / sy / l; nor[k + 2] = z / sz / l; k += 3;
  }
}

// Materials for one game (or one preview): made on first use, one per colour.
export function fluffkinKit() {
  const T = { value: 0 };
  const cache = new Map();
  const once = (key, make) => cache.get(key) ?? cache.set(key, make()).get(key);
  const mats = {
    skin: k => once('s' + k, () => skinMaterial(FLUFF_COLOURS[k], T)),
    ears: k => once('r' + k, () => skinMaterial(FLUFF_COLOURS[k], T, true)),
    eyes: k => once('e' + k, () => eyeMaterial(FLUFF_COLOURS[k])),
    // soot-black, unlit, so the arms stay black over any passthrough room
    get ink() { return once('ink', () => new THREE.MeshBasicMaterial({ color: 0x050407, toneMapped: false })); },
    get mouth() { return once('mouth', () => new THREE.MeshBasicMaterial({ color: 0x2e1430, toneMapped: false })); },
    get tongue() { return once('tongue', () => new THREE.MeshStandardMaterial({ color: 0xff6f9a, roughness: .5 })); },
  };

  // Make one Flumpkin. r = body radius in metres; lite = the little ones in the jar;
  // limb > 1 gives a small Flumpkin bigger hands and longer arms than its body
  // alone would (so small ones still wave and grab with big mitts).
  function makeFluffkin(ci, r = .09, lite = false, limb = 1) {
    const k = ci % FLUFF_COLOURS.length, col = FLUFF_COLOURS[k], B = BUILD[k];
    const root = new THREE.Group();          // origin on the ground
    const body = new THREE.Group();          // squash & stretch around the bottom
    root.add(body);
    const unit = new THREE.Group();          // the unit-sized creature
    unit.scale.set(r * B.w, r * B.h, r * B.w * .86); // a little shallower front to back than wide
    body.add(unit);
    unit.add(new THREE.Mesh(lite ? LITE_GEO : BODY_GEO, mats.skin(k)));
    const eye = {
      look: [V(0, 0, 1), V(0, 0, 1)], lid: [new THREE.Vector2(.15, 0), new THREE.Vector2(.15, 0)], pupil: 1,
      centres: [eyeCentre(-1, B.eye), eyeCentre(1, B.eye)],
    };
    const eyeMesh = new THREE.Mesh(eyeGeoFor(B.eye, lite), mats.eyes(k));
    eyeMesh.onBeforeRender = (rr, sc, cam, g, mat) => {
      const u = mat.uniforms; u.uLookL.value.copy(eye.look[0]); u.uLookR.value.copy(eye.look[1]);
      u.uLidL.value.copy(eye.lid[0]); u.uLidR.value.copy(eye.lid[1]); u.uPupil.value = eye.pupil; mat.uniformsNeedUpdate = true;
    };
    unit.add(eyeMesh);
    const f = {
      root, body, unit, col, ci, k, r, lite, B, eye, limb, cy: BODY_CY * r * B.h,
      squash: 0, squashV: 0, blinkT: Math.random() * 2, blink: 0, mood: 'smile', t: Math.random() * 10, prevVel: V(),
      look: V(0, 0, 1), lookJit: V(), jitT: 0,
      hands: [V(-1.2, .1, .3), V(1.2, .1, .3)], handV: [V(), V()], brow: [{ y: 0, tilt: 0 }, { y: 0, tilt: 0 }],
      ears: [{ a: 0, v: 0, b: 0 }, { a: 0, v: 0, b: 0 }], earU: new THREE.Vector4(),
      dispose() {},
    };
    if (lite) return f;
    // ears on springs (both in one mesh; each creature sets its own angles just before drawing)
    const earMesh = new THREE.Mesh(EARS_GEO, mats.ears(k));
    earMesh.onBeforeRender = (rr, sc, cam, g, mat) => { mat.uniforms.uEar.value.copy(f.earU); mat.uniformsNeedUpdate = true; };
    unit.add(earMesh);
    // one mouth at a time
    f.mouths = { smile: new THREE.Mesh(SMILE_GEO, mats.mouth), oh: new THREE.Mesh(OH_GEO, mats.mouth), grin: new THREE.Group() };
    f.mouths.grin.add(new THREE.Mesh(GRIN_GEO, mats.mouth));
    f.tongue = new THREE.Mesh(TONGUE_GEO, mats.tongue); f.mouths.grin.add(f.tongue);
    for (const m of Object.values(f.mouths)) { m.visible = false; unit.add(m); }
    f.mouths.smile.visible = true;
    // arms, hands and brows
    f.inkGeo = inkGeometry();
    const ink = new THREE.Mesh(f.inkGeo, mats.ink); ink.frustumCulled = false;
    unit.add(ink);
    f.dispose = () => f.inkGeo.dispose();
    return f;
  }

  // ---- poses: where each mitten wants to be (unit body space, s = -1 left, +1 right) ----
  const SH = s => V(s * .9, .55, .06);  // shoulder, just inside the body
  function handTarget(f, s, o, out) {
    const t = f.t, m = f.mood;
    if (o.flail) return out.set(s * (1.35 + .3 * Math.sin(t * 17 + s * 2)), 1.0 + .45 * Math.sin(t * 13 + s * 1.7), .3 + .25 * Math.cos(t * 15 + s));
    // climbing: the hands take turns reaching up and pulling
    if (o.climb) { const ph = t * 7 + (s > 0 ? Math.PI : 0); return out.set(s * (1.15 + .15 * Math.cos(ph)), 1.15 + .55 * Math.sin(ph), -.14); }
    if (o.cling) return out.set(s * 1.45, 1.2 + .06 * Math.sin(t * 3 + s), -.12);
    if (m === 'oh') return out.set(s * .55, .74, 1.02);                                        // hands to cheeks
    if (m === 'cheeky') return out.set(s * (.95 + .1 * Math.sin(t * 19 + s)), 1.25, .55);      // nyah-nyah by the face
    if (m === 'happy' || o.wiggle) return out.set(s * (1.55 + .08 * Math.sin(t * 9)), 1.5 + .16 * Math.sin(t * 12 + s * 1.4), .35);  // cheering
    if (o.air) return out.set(s * 1.65, 1.0 + .12 * Math.sin(t * 15 + s), .05);
    if (o.wave && s === o.wave) return out.set(s * (1.4 + .28 * Math.sin(t * 9)), 1.55, .5);  // waving hello
    if (o.beg) return out.set(s * .75, 1.45 + .05 * Math.sin(t * 7 + s), 1.0);                 // arms out to you: pick me up!
    // resting: hanging loose, swaying a little
    return out.set(s * 1.16, .12 + .04 * Math.sin(t * 2.1 + s), .3 + .05 * Math.sin(t * 1.7 + s * 2));
  }
  const holdL = V(), gripL = V(), _a = V(), _h = V(), _c = V(), _d = V(), _m = V(), _acc = V(), _inv = new THREE.Matrix4(), _lt = V(), _q = new THREE.Quaternion();
  const ARM_R = u => .052 - .016 * u;
  function poseInk(f) {
    const pos = f.inkGeo.attributes.position.array, nor = f.inkGeo.attributes.normal.array;
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1, o = i * (ARM_V + HAND_V + BROW_V);
      const S = SH(s), L = 1.5 * f.B.arm * Math.pow(f.limb, .85);
      _h.copy(f.hands[i]);
      _d.subVectors(_h, S); let d = _d.length();
      if (d > L * .98) { _d.multiplyScalar(L * .98 / d); _h.copy(S).add(_d); d = L * .98; }
      // the elbow bows outwards and a little down, so the arm keeps its length
      const sag = Math.sqrt(Math.max(0, (L / 2) ** 2 - (d / 2) ** 2)) * 1.25;
      _m.addVectors(S, _h).multiplyScalar(.5);
      _a.set(s, -.55, -.15); _d.normalize(); _a.addScaledVector(_d, -_a.dot(_d)).normalize();
      _c.copy(_m).addScaledVector(_a, sag * 2);
      const ak = Math.pow(f.limb, .6), hk = f.limb;
      writeTube(pos, nor, o, ARM_SEG, S, _c, _h, u => ARM_R(u) * ak);
      // mitten: a little flattened ball at the end of the arm
      writeHand(pos, nor, o + ARM_V, _h, .12 * hk, .135 * hk, .1 * hk);
      // brow above the eye: y raises it, tilt lifts the inner end
      const br = f.brow[i], e = f.eye.centres[i], top = e.y + EYE_R * f.B.eye * EYE_SCALE[1];
      const y0 = top + .085 + br.y, x0 = s * .17, x1 = s * .47;
      const z = x => surfZ(Math.abs(x), y0) + .03;
      _a.set(x0, y0 + br.tilt * .12, z(x0)); _h.set(x1, y0 - br.tilt * .04, z(x1));
      _c.set((x0 + x1) / 2, y0 + .06 + br.tilt * .03, z((x0 + x1) / 2) + .04);
      writeTube(pos, nor, o + ARM_V + HAND_V, BROW_SEG, _a, _c, _h, u => .034 * Math.pow(Math.sin(Math.PI * clamp(u, .04, .96)), .5));
    }
    f.inkGeo.attributes.position.needsUpdate = true; f.inkGeo.attributes.normal.needsUpdate = true;
  }

  // Animate one Flumpkin. vel = its velocity (any space with y up); opts:
  // still, air, wiggle, flail, cling, climb, wave (-1 / 1: which hand), beg, lookAt (world point),
  // hold ({ at: world point }: the hand on that side holds on there),
  // grip ({ at: world point }: both mittens hold on there, side by side).
  function animateFluffkin(f, dt, vel, opts = {}) {
    f.t += dt;
    // squash & stretch: one main spring (stretch when rising or falling, squash on landing)
    const acc = _acc.copy(vel).sub(f.prevVel).divideScalar(Math.max(dt, 1e-3));
    f.prevVel.copy(vel);
    f.squashV += (-f.squash * 140 - f.squashV * 10) * dt;
    f.squash += f.squashV * dt;
    const stretch = clamp(Math.abs(vel.y) * .07 * f.B.bounce, 0, .2) + f.squash;
    const breath = opts.still ? Math.sin(f.t * 2.4) * .02 : 0;
    const sy = 1 + stretch + breath, sxz = 1 / Math.sqrt(Math.max(.4, sy)); // keeps its volume
    f.body.scale.set(sxz, sy, sxz);
    // a little lean into its own motion
    f.body.rotation.x = clamp(-acc.z * .004, -.12, .12) * (f.lite ? 0 : 1);

    // ---- eyes: look at things, with small darts; blink; moods ----
    const eye = f.eye;
    if (opts.lookAt) {
      f.unit.updateWorldMatrix(true, false);
      _lt.copy(opts.lookAt).applyMatrix4(_inv.copy(f.unit.matrixWorld).invert());
    } else _lt.set(0, BODY_CY, 5);
    f.jitT -= dt;
    if (f.jitT <= 0) { f.jitT = .6 + Math.random() * 1.8; f.lookJit.set((Math.random() - .5) * .14, (Math.random() - .5) * .1, 0); }
    for (let i = 0; i < 2; i++) {
      _d.subVectors(_lt, eye.centres[i]).normalize().add(f.lookJit);
      if (_d.z < .8) { _d.z = .8; } // eyes only glance: no bulging look
      _d.normalize();
      eye.look[i].lerp(_d, Math.min(1, dt * 16)).normalize();
    }
    const m = f.mood;
    f.blinkT -= dt;
    if (f.blinkT <= 0) { f.blinkT = 1.6 + Math.random() * 3.2; f.blink = .14; }
    f.blink = Math.max(0, f.blink - dt);
    let top = .06, bot = 0, top2 = null;
    if (m === 'happy') { top = 0; bot = 1; }
    else if (m === 'oh') { top = -.05; eye.pupil = .3; }
    else if (m === 'cheeky') { top = .1; top2 = 1; bot = .2; }
    else if (opts.sleepy) top = .5;
    if (m !== 'oh') eye.pupil += (1 - eye.pupil) * Math.min(1, dt * 6);
    if (f.blink > 0) top = 1;
    for (let i = 0; i < 2; i++) {
      const tt = i === 1 && top2 != null && f.blink <= 0 ? top2 : top;
      eye.lid[i].x += (tt - eye.lid[i].x) * Math.min(1, dt * (f.blink > 0 ? 40 : 14));
      eye.lid[i].y += (bot - eye.lid[i].y) * Math.min(1, dt * 12);
    }
    if (f.lite) return;
    for (const [k, mesh] of Object.entries(f.mouths)) mesh.visible = k === (m === 'oh' ? 'oh' : m === 'happy' || m === 'cheeky' ? 'grin' : 'smile');
    f.tongue.visible = m === 'cheeky';

    // ---- brows ----
    for (let i = 0; i < 2; i++) {
      let y = 0, tilt = 0;
      if (m === 'oh') { y = .07; tilt = .5; }
      else if (m === 'happy') { y = .05; tilt = .15; }
      else if (m === 'cheeky') { y = i === 1 ? -.03 : .06; tilt = i === 1 ? -.4 : .2; }
      else if (opts.lookAt && Math.abs(_lt.x) > 1.5) { y = i === (_lt.x > 0 ? 1 : 0) ? .05 : 0; } // curious: one brow up
      const b = f.brow[i];
      b.y += (y - b.y) * Math.min(1, dt * 12); b.tilt += (tilt - b.tilt) * Math.min(1, dt * 12);
    }

    // ---- arms: each mitten springs towards its pose, and lags behind sudden moves ----
    f.root.getWorldQuaternion(_q).invert();
    _acc.applyQuaternion(_q).divideScalar(f.r);
    if (opts.hold) { f.unit.updateWorldMatrix(true, false); holdL.copy(opts.hold.at).applyMatrix4(_inv.copy(f.unit.matrixWorld).invert()); }
    // gripping something with both mittens (Tug-o-War's rope): both hands go to that world point
    if (opts.grip) { f.unit.updateWorldMatrix(true, false); gripL.copy(opts.grip.at).applyMatrix4(_inv.copy(f.unit.matrixWorld).invert()); }
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1;
      handTarget(f, s, opts, _a);
      // holding a friend's hand: this mitten goes to a point in the world
      if (opts.grip) _a.set(gripL.x + s * .2, gripL.y, gripL.z);
      else if (opts.hold && Math.sign(holdL.x) === s) _a.copy(holdL);
      else if (f.limb !== 1) { _m.set(s * .9, .55, .06); _a.sub(_m).multiplyScalar(Math.pow(f.limb, .85)).add(_m); }
      _d.copy(_acc).multiplyScalar(-.0025); if (_d.lengthSq() > .09) _d.setLength(.3);
      _a.add(_d);
      const h = f.hands[i], hv = f.handV[i];
      hv.addScaledVector(_d.subVectors(_a, h), 170 * dt).multiplyScalar(Math.max(0, 1 - 14 * dt));
      h.addScaledVector(hv, dt);
    }
    // ---- ears: springy; perk up when startled, flop out when happy, blown back in the air ----
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1, e = f.ears[i];
      let tgt = Math.sin(f.t * 1.3 + s) * .04;
      if (m === 'oh') tgt = s * .32;
      else if (m === 'happy') tgt = -s * .2 + Math.sin(f.t * 18 + s) * .18;
      else if (m === 'cheeky') tgt = Math.sin(f.t * 14 + s * 2) * .25;
      else if (opts.sleepy) tgt = -s * .45;
      e.v += (-(e.a - tgt) * 110 - e.v * 8 - (_acc.x * s * .0006 + _acc.y * .0009) * f.r * 10) * dt;
      e.a = clamp(e.a + e.v * dt, -.9, .9);
      e.b += ((opts.air || opts.flail ? .45 : 0) - e.b) * Math.min(1, dt * 8);
    }
    f.earU.set(f.ears[0].a, f.ears[1].a, f.ears[0].b, f.ears[1].b);
    poseInk(f);
  }

  return { makeFluffkin, animateFluffkin, time: T };
}
