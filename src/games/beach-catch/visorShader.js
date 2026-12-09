// Beach Catch: the companion's face. Eyes are never painted on the model's UVs: a smooth,
// slightly curved screen mesh (clean 0..1 UVs) is measured onto the head's blank black visor
// recess when the model loads, and a small fragment shader draws glowing turquoise SDF eyes on
// it. Gaze, blinking and five expressions are uniforms, so the eyes cost one draw call.
//   neutral   warm rounded ovals
//   happy     ^ ^ bright crescents
//   surprised O O wide rings
//   focused   determined ovals with a slanted lid
//   dizzy     little spirals
//   sad       droopy ovals (cry: plus streaming tears)
import { Mesh, BufferGeometry, Float32BufferAttribute, ShaderMaterial, Vector2, Vector4, Color } from '@iwsdk/core';

export const EXPRESSIONS = ['neutral', 'happy', 'surprised', 'focused', 'dizzy', 'sad', 'cry'];

const VERT = /* glsl */`
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// Expression weights: uExprA = (neutral, happy, surprised, focused), uExprB.x = dizzy.
// Each eye's shape is a weighted blend of five signed distances (no branches).
const FRAG = /* glsl */`
  varying vec2 vUv;
  uniform vec2 uGaze;     // -1..1 look direction on the screen
  uniform float uBlink;   // 0 open .. 1 shut
  uniform vec4 uExprA;
  uniform vec4 uExprB;
  uniform float uTime;
  uniform float uAspect;  // screen width / height
  uniform vec3 uCol;
  uniform vec3 uBg;
  uniform float uGlow;

  float sdEllipse(vec2 p, vec2 r) {
    float k = length(p / r);
    return (k - 1.0) * min(r.x, r.y);
  }
  float eyeD(vec2 p, float side) {
    // neutral: rounded oval, squashed by the blink
    vec2 pb = vec2(p.x, p.y / max(0.08, 1.0 - uBlink * 0.92));
    float dN = sdEllipse(pb, vec2(0.105, 0.15));
    // happy ^: a thick arc, top half of a ring
    vec2 ph = p + vec2(0.0, 0.07);
    float ring = abs(length(ph) - 0.11) - 0.032;
    float dH = max(ring, -ph.y + 0.015);
    // surprised O: a wide ring
    float dS = abs(length(p) - 0.12) - 0.03;
    // focused: oval with a slanted lid (inner corner lower)
    float lid = p.y - 0.06 + side * p.x * 0.55;
    float dF = max(sdEllipse(pb, vec2(0.11, 0.14)), lid);
    // dizzy: an Archimedes spiral
    float a = atan(p.y, p.x) + uTime * 7.0 * side;
    float r = length(p);
    float sp = abs(fract((r * 26.0 - a / 6.2831853) ) - 0.5) / 26.0 * 6.2831853 * 0.16;
    float dD = max(sp - 0.012, r - 0.14);
    // sad (and crying): droopy ovals, the lid slanting down to the outer corner
    float sl = p.y - 0.035 + side * p.x * 0.6;
    float dSd = max(sdEllipse(pb + vec2(0.0, 0.02), vec2(0.105, 0.12)), sl);
    return dN * uExprA.x + dH * uExprA.y + dS * uExprA.z + dF * uExprA.w + dD * uExprB.x + dSd * (uExprB.y + uExprB.z);
  }
  void main() {
    vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
    p -= uGaze * vec2(0.12 * uAspect, 0.12);
    float sep = 0.21 * uAspect * 0.5;
    float dl = eyeD(p - vec2(-sep, 0.02), -1.0);
    float dr = eyeD(p - vec2(sep, 0.02), 1.0);
    float d = min(dl, dr);
    float body = 1.0 - smoothstep(-0.004, 0.006, d);
    float halo = exp(-max(d, 0.0) * 38.0) * 0.45 * uGlow;
    // scanline shimmer, very soft
    float scan = 0.92 + 0.08 * sin(vUv.y * 140.0 + uTime * 3.0);
    vec3 col = uBg + uCol * (body * 1.25 * scan + halo);
    // crying: little drops streaming down under each eye
    if (uExprB.z > 0.01) {
      for (int i = 0; i < 2; i++) {
        float sx = i == 0 ? -sep : sep;
        vec2 q = p - vec2(sx + (i == 0 ? -0.05 : 0.05), -0.13);
        float yy = fract(q.y * 5.0 + uTime * 1.6);
        float drop = length(vec2(q.x * 2.2, (yy - 0.5) / 5.0)) - 0.035;
        float tear = (1.0 - smoothstep(-0.004, 0.006, drop)) * step(q.y, 0.03);
        col += vec3(0.35, 0.65, 1.0) * tear * uExprB.z * 1.2;
      }
    }
    col += vec3(1.0) * body * smoothstep(0.02, -0.03, d) * 0.25; // hot white core
    // gentle edge fade into the visor so the screen has no visible border
    vec2 e = smoothstep(vec2(0.0), vec2(0.08), vUv) * smoothstep(vec2(0.0), vec2(0.08), 1.0 - vUv);
    gl_FragColor = vec4(mix(uBg * 0.6, col, e.x * e.y), 1.0);
  }
`;

// head: the loaded head mesh (geometry in head-local metres); tex: its baseColor image, used to
// find the dark visor. Falls back to the measured visor of companion_head.glb.
export function createVisor(headMesh) {
  const pts = findVisorPoints(headMesh);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  // inset a little so the screen never pokes past the recess rim
  const ix = (x1 - x0) * 0.07, iy = (y1 - y0) * 0.08;
  x0 += ix; x1 -= ix; y0 += iy; y1 -= iy;
  const NX = 14, NY = 8;
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= NY; j++) {
    for (let i = 0; i <= NX; i++) {
      const u = i / NX, v = j / NY;
      const x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * v;
      // height of the recess here: inverse-distance blend of the measured visor points
      let wsum = 0, zsum = 0;
      for (const p of pts) {
        const d2 = (p[0] - x) ** 2 + (p[1] - y) ** 2 + 1e-5;
        const w = 1 / (d2 * d2);
        wsum += w; zsum += p[2] * w;
      }
      pos.push(x, y, zsum / wsum + 0.004);
      uv.push(u, v);
    }
  }
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const a = j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1;
    idx.push(a, b, d, a, d, c);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const mat = new ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG,
    uniforms: {
      uGaze: { value: new Vector2() }, uBlink: { value: 0 },
      uExprA: { value: new Vector4(1, 0, 0, 0) }, uExprB: { value: new Vector4(0, 0, 0, 0) },
      uTime: { value: 0 }, uAspect: { value: (x1 - x0) / Math.max(0.01, y1 - y0) },
      uCol: { value: new Color(0x3ff6ff) }, uBg: { value: new Color(0x070d1c) }, uGlow: { value: 1 },
    },
    depthWrite: true,
  });
  const mesh = new Mesh(geo, mat);
  mesh.renderOrder = 1;

  // state driven by the companion
  const weights = [1, 0, 0, 0, 0, 0, 0];
  const target = { expr: 'neutral', gx: 0, gy: 0 };
  let blinkT = 2 + Math.random() * 2, blinkK = 0, holdExpr = 0;
  return {
    mesh,
    set(expr, hold = 0) { target.expr = expr; holdExpr = hold; },
    get expr() { return target.expr; },
    gaze(gx, gy) { target.gx = Math.max(-1, Math.min(1, gx)); target.gy = Math.max(-1, Math.min(1, gy)); },
    update(dt, time) {
      const u = mat.uniforms;
      if (holdExpr > 0) { holdExpr -= dt; if (holdExpr <= 0) target.expr = 'neutral'; }
      const ti = EXPRESSIONS.indexOf(target.expr);
      const k = Math.min(1, dt * 12);
      for (let i = 0; i < 7; i++) weights[i] += ((i === ti ? 1 : 0) - weights[i]) * k;
      u.uExprA.value.set(weights[0], weights[1], weights[2], weights[3]);
      u.uExprB.value.set(weights[4], weights[5], weights[6], 0);
      u.uGaze.value.x += (target.gx - u.uGaze.value.x) * Math.min(1, dt * 14);
      u.uGaze.value.y += (target.gy - u.uGaze.value.y) * Math.min(1, dt * 14);
      // natural blinking: a quick close-open every 2-5 s, sometimes a double blink
      blinkT -= dt;
      if (blinkT <= 0) { blinkK = 0.16; blinkT = Math.random() < 0.18 ? 0.28 : 2 + Math.random() * 3.2; }
      if (blinkK > 0) { blinkK -= dt; u.uBlink.value = Math.sin(Math.max(0, blinkK) / 0.16 * Math.PI); } else u.uBlink.value = 0;
      // happy/surprised/dizzy eyes don't blink
      u.uBlink.value *= weights[0] + weights[3] + weights[5];
      u.uTime.value = time;
      u.uGlow.value = 0.85 + 0.15 * Math.sin(time * 2.3);
    },
    dispose() { geo.dispose(); mat.dispose(); },
  };
}

// The visor recess: vertices whose texture colour is dark and that face forward (+Z).
// Uses the texture's image when it can be read; otherwise the measured fallback.
const FALLBACK = [];
for (let j = 0; j <= 6; j++) for (let i = 0; i <= 8; i++) {
  const x = -0.172 + 0.344 * i / 8, y = -0.155 + 0.254 * j / 6;
  // the recess is a shallow dome: 0.176 at the centre, ~0.10 at the rim
  const r = Math.min(1, (x / 0.172) ** 2 * 0.75 + ((y + 0.028) / 0.127) ** 2 * 0.25);
  FALLBACK.push([x, y, 0.176 - 0.076 * r]);
}

function findVisorPoints(mesh) {
  try {
    const geo = mesh?.geometry, img = mesh?.material?.map?.image;
    const P = geo?.attributes?.position, N = geo?.attributes?.normal, UV = geo?.attributes?.uv;
    if (!P || !N || !UV || !img || typeof document === 'undefined') return FALLBACK;
    const W = 128, H = 128;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0, W, H);
    const data = g.getImageData(0, 0, W, H).data;
    const flipY = mesh.material.map.flipY;
    const out = [];
    for (let i = 0; i < P.count; i++) {
      if (N.getZ(i) < 0.3) continue;
      let u = UV.getX(i) % 1, v = UV.getY(i) % 1; if (u < 0) u += 1; if (v < 0) v += 1;
      const px = Math.min(W - 1, Math.floor(u * W)), py = Math.min(H - 1, Math.floor((flipY ? 1 - v : v) * H));
      const o = (py * W + px) * 4;
      if ((data[o] + data[o + 1] + data[o + 2]) / 3 < 50) out.push([P.getX(i), P.getY(i), P.getZ(i)]);
    }
    return out.length >= 12 ? out : FALLBACK;
  } catch { return FALLBACK; }
}
