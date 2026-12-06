// The contained storm (0.18, Kas 2026-12-06): "it should be a constant
// that trying to fight it ... the wall stays in place ... trying to contain,
// and through the pockets that are open is the worlds ... the room itself
// has particles and beams and space dust, things that are tiny and easy to
// produce but have a massive effect when you combine them". This is the
// wall's resting state, always on while the hub is open:
// - veins: energy straining through the glass itself, densest round the
//   portals and along the frame, flowing all the time; pressure waves run
//   across the glass in surges (one shader on one plane);
// - beams: soft shafts of light leaking out of every portal and the reactor
//   into the room, swelling in surges and when a world is about to break
//   out (all beams in one mesh);
// - the air: space dust drifting in the room in front of the wall, embers
//   spilling out of the portals' seams, sparks off the frame (one GPU
//   particle draw, nothing computed per particle on the CPU), and slow smoke
//   curling out of the bottoms of the portals (one more draw);
// - a strained hum under it all, swelling with the surges, with creaks.
// The play system drives it: update(dt, t, {surge 0..1, tense[i] 0..1,
// wave {x, y, t}, on 0..1}). Wall coordinates (z = 0 on the glass).
// Custom on purpose: the SDK has no particle or volumetric-light system.
import {
  Group, Mesh, Points, BufferGeometry, BufferAttribute, ShaderMaterial, PlaneGeometry, CylinderGeometry, Color, Vector4,
  AdditiveBlending, NormalBlending, DoubleSide, EqualStencilFunc,
} from '@iwsdk/core';
import { audioOut } from '../games/kit.js';
import { stencil, GLASS_REF, BEHIND } from './glass-wall.js';

const MAXC = 18; // cells (reactor + portals) the shaders know about
const NOISE = `
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 3; i++) { v += a * n(p); p = p * 2.07 + 5.3; a *= 0.5; } return v; }`;

// ---------- veins in the glass ----------
const veinVert = 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const veinFrag = `
precision mediump float;
uniform float uT, uSurge, uOn; uniform vec2 uSize; uniform vec4 uC[${MAXC}]; uniform int uN; uniform vec4 uWave;
varying vec2 vP;
${NOISE}
void main() {
  vec2 p = vP * 7.0;
  float t = uT * (0.06 + 0.1 * uSurge);
  vec2 w = vec2(fbm(p + vec2(t, -t)), fbm(p - vec2(t * 0.7, -t * 1.3)));
  float r = 1.0 - abs(2.0 * fbm(p + 2.2 * w) - 1.0);
  float vein = pow(r, 14.0) + 0.05 * pow(r, 4.0);
  // where the strain is: round every pocket (more when it is about to
  // break) and along the frame
  float m = 0.12;
  for (int i = 0; i < ${MAXC}; i++) { if (i >= uN) break; vec4 c = uC[i];
    float d = max(0.0, length(vP - c.xy) - c.z); m += exp(-d / (0.05 + 0.05 * c.w)) * (0.55 + 1.6 * c.w); }
  vec2 e = uSize * 0.5 - abs(vP);
  m += 0.8 * exp(-min(e.x, e.y) / 0.035);
  // a pressure wave running across the glass
  float wr = length(vP - uWave.xy), front = uWave.z * 0.9;
  float wave = uWave.w * exp(-pow((wr - front) / 0.045, 2.0)) * (1.0 - clamp(uWave.z / 1.4, 0.0, 1.0));
  // 0.19: the veins only show while the wall surges (no static lines)
  float k = vein * m * 0.9 * uSurge + wave * (0.15 + vein * 2.5);
  vec3 col = mix(vec3(0.3, 0.75, 1.0), vec3(0.75, 0.5, 1.0), w.x) + vec3(1.0, 0.6, 0.3) * uSurge * vein;
  // additive on passthrough: the alpha must stay as faint as the light, or
  // the room behind turns black (the compositor blends by alpha)
  gl_FragColor = vec4(col, clamp(k, 0.0, 1.0) * uOn);
}`;

// ---------- beams of light out of the pockets ----------
const beamVert = `
attribute float aI; attribute float aU; attribute vec3 aCol;
uniform float uI[${MAXC}];
varying float vA; varying vec3 vCol;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vec3 nv = normalize(normalMatrix * normal);
  float edge = 1.0 - abs(dot(nv, normalize(-mv.xyz)));   // brighter at the shaft's sides: it looks like a volume
  vA = uI[int(aI)] * pow(1.0 - aU, 1.7) * (0.25 + 0.75 * edge * edge);
  vCol = aCol;
  gl_Position = projectionMatrix * mv;
}`;
const beamFrag = 'precision mediump float; uniform float uOn; varying float vA; varying vec3 vCol; void main() { gl_FragColor = vec4(vCol, clamp(vA, 0.0, 1.0) * uOn); }';

// ---------- the air: dust, embers, sparks (and smoke) ----------
const airVert = `
attribute vec4 aS; attribute float aK;
uniform float uT, uSurge, uPx, uFloor; uniform vec2 uSize; uniform vec4 uC[${MAXC}]; uniform vec3 uCol[${MAXC}]; uniform int uN;
varying vec3 vCol; varying float vA;
void main() {
  vec3 p; float size, a; vec3 col;
  if (aK < 0.5) {            // space dust: drifts and twinkles in front of the wall
    float L = 14.0 + 8.0 * aS.w, age = fract(uT / L + aS.x * 7.0);
    p = vec3((aS.x - 0.5) * (uSize.x + 1.6) + 0.06 * sin(uT * 0.13 + aS.y * 9.0),
             (aS.y - 0.5) * (uSize.y + 1.0) + (age - 0.5) * 0.3,
             0.04 + aS.z * 1.5);
    p.y = max(p.y, uFloor + 0.05);
    a = sin(age * 3.1416) * (0.35 + 0.35 * sin(uT * (1.0 + aS.w * 3.0) + aS.x * 40.0)) * (0.7 + 0.6 * uSurge);
    size = 0.0035 + 0.004 * aS.w; col = mix(vec3(0.75, 0.9, 1.0), vec3(1.0, 0.85, 0.7), step(0.8, aS.z));
  } else if (aK < 1.5) {     // embers spilling from a pocket's seams into the room
    int i = int(mod(floor(aS.y * 97.0), float(uN)));
    vec4 c = uC[i];
    float L = 1.8 + 1.6 * aS.w, age = fract(uT / L + aS.x * 3.0), ang = aS.x * 6.2832 + floor(uT / L + aS.x * 3.0) * 2.4;
    vec2 dir = vec2(cos(ang), sin(ang));
    p = vec3(c.xy + dir * c.z * 0.98 + dir * age * (0.05 + 0.05 * aS.z), 0.004);
    p.y += age * age * 0.12 + 0.02 * sin(uT * 3.0 + aS.z * 20.0) * age;
    p.z += age * (0.12 + 0.4 * aS.z) * (0.6 + c.w + uSurge);
    a = pow(1.0 - age, 1.5) * (0.35 + 0.9 * c.w + 0.5 * uSurge);
    size = 0.004 + 0.005 * aS.w; col = mix(vec3(1.0, 0.62, 0.28), uCol[i], 0.45 * aS.z);
  } else {                   // sparks thrown off the frame
    float L = 2.5 + 2.0 * aS.w, age = fract(uT / L + aS.x * 5.0), s = fract(aS.x * 13.0 + floor(uT / L + aS.x * 5.0) * 0.37);
    vec2 hs = uSize * 0.5, q;
    float per = 2.0 * (uSize.x + uSize.y), d = s * per;
    if (d < uSize.x) q = vec2(-hs.x + d, hs.y);
    else if (d < uSize.x + uSize.y) q = vec2(hs.x, hs.y - (d - uSize.x));
    else if (d < 2.0 * uSize.x + uSize.y) q = vec2(hs.x - (d - uSize.x - uSize.y), -hs.y);
    else q = vec2(-hs.x, -hs.y + (d - 2.0 * uSize.x - uSize.y));
    vec2 out2 = normalize(q) * 0.06;
    p = vec3(q + out2 * age, 0.004 + age * (0.08 + 0.25 * aS.z));
    p.y += age * 0.05;
    a = pow(1.0 - age, 2.0) * (0.25 + 0.8 * uSurge);
    size = 0.003 + 0.003 * aS.w; col = mix(vec3(0.45, 0.85, 1.0), vec3(0.8, 0.55, 1.0), aS.z);
  }
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = clamp(size * uPx / -mv.z, 1.0, 64.0);
  vCol = col; vA = a;
  gl_Position = projectionMatrix * mv;
}`;
const airFrag = `
precision mediump float; uniform float uOn; varying vec3 vCol; varying float vA;
void main() { vec2 q = gl_PointCoord - 0.5; float d = dot(q, q) * 4.0; float k = exp(-d * 4.0) + 0.6 * exp(-d * 18.0);
  gl_FragColor = vec4(vCol, clamp(k * vA, 0.0, 1.0) * uOn); }`;
const smokeVert = `
attribute vec4 aS;
uniform float uT, uSurge, uPx; uniform vec4 uC[${MAXC}]; uniform int uN; uniform vec2 uSize;
varying float vA; varying float vR;
void main() {
  int i = int(mod(floor(aS.y * 53.0), float(uN)));
  vec4 c = uC[i];
  float L = 6.0 + 4.0 * aS.w, age = fract(uT / L + aS.x * 3.0);
  vec3 p = vec3(c.x + (aS.x - 0.5) * c.z * 1.4, c.y - c.z * 0.85, 0.01);
  p += vec3(0.05 * sin(uT * 0.4 + aS.z * 9.0) * age, age * 0.22, age * (0.15 + 0.3 * aS.z));
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float size = (0.05 + 0.12 * age) * (0.8 + 0.4 * aS.w);
  gl_PointSize = clamp(size * uPx / -mv.z, 2.0, 256.0);
  vA = sin(age * 3.1416) * (0.07 + 0.08 * c.w + 0.05 * uSurge); vR = aS.z;
  gl_Position = projectionMatrix * mv;
}`;
const smokeFrag = `
precision mediump float; varying float vA; varying float vR;
void main() { vec2 q = gl_PointCoord - 0.5; float d = dot(q, q) * 4.0; if (d > 1.0) discard;
  float k = (1.0 - d) * (1.0 - d); gl_FragColor = vec4(mix(vec3(0.42, 0.38, 0.52), vec3(0.55, 0.6, 0.68), vR), k * vA); }`;

// cells: [{x, y, r, color}] the reactor first, then the portals.
export function createStorm(parent, width, height, cells, floorY = -1.4) {
  const group = new Group(); parent.add(group);
  const N = Math.min(MAXC, cells.length);
  const C = Array.from({ length: MAXC }, (_, i) => cells[i] ? new Vector4(cells[i].x, cells[i].y, cells[i].r, 0) : new Vector4());
  const COL = Array.from({ length: MAXC }, (_, i) => new Color(cells[i]?.color ?? 0x4fc3ff));
  const on = { value: 1 }, T = { value: 0 }, surge = { value: 0 }, size = { value: [width, height] };

  // veins: on the glass, only on the glass (not in the openings)
  const veins = new Mesh(new PlaneGeometry(width, height), new ShaderMaterial({
    vertexShader: veinVert, fragmentShader: veinFrag, transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: { uT: T, uSurge: surge, uOn: on, uSize: size, uC: { value: C }, uN: { value: N }, uWave: { value: new Vector4(0, 0, 9, 0) } },
  }));
  veins.position.z = -.0002; veins.renderOrder = 3;
  stencil(veins, GLASS_REF, EqualStencilFunc, BEHIND);
  group.add(veins);

  // beams: an open cone per pocket, tilted a little away from the middle
  const pos = [], nor = [], aI = [], aU = [], aCol = [], idx = [];
  cells.slice(0, N).forEach((c, i) => {
    const len = .45 + .25 * Math.random() + (i === 0 ? .2 : 0);
    const cone = new CylinderGeometry(c.r * 1.55, c.r * .85, len, 14, 3, true).rotateX(Math.PI / 2).translate(0, 0, len / 2);
    const tx = c.x * .25 + (Math.random() - .5) * .1, ty = c.y * .25 + (Math.random() - .5) * .1;
    const P = cone.attributes.position, Nn = cone.attributes.normal, b = pos.length / 3, col = COL[i].clone().lerp(new Color(0xffffff), .45);
    for (let k = 0; k < P.count; k++) {
      const z = P.getZ(k), u = z / len;
      pos.push(c.x + P.getX(k) + tx * u * len, c.y + P.getY(k) + ty * u * len, z + .003);
      nor.push(Nn.getX(k), Nn.getY(k), Nn.getZ(k)); aI.push(i); aU.push(u); aCol.push(col.r, col.g, col.b);
    }
    for (let k = 0; k < cone.index.count; k++) idx.push(b + cone.index.getX(k));
    cone.dispose();
  });
  const bg = new BufferGeometry();
  bg.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); bg.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  bg.setAttribute('aI', new BufferAttribute(new Float32Array(aI), 1)); bg.setAttribute('aU', new BufferAttribute(new Float32Array(aU), 1));
  bg.setAttribute('aCol', new BufferAttribute(new Float32Array(aCol), 3)); bg.setIndex(idx);
  const beamI = new Array(MAXC).fill(0);
  const beams = new Mesh(bg, new ShaderMaterial({
    vertexShader: beamVert, fragmentShader: beamFrag, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
    uniforms: { uI: { value: beamI }, uOn: on },
  }));
  beams.renderOrder = 11; beams.frustumCulled = false; group.add(beams);

  // the air
  const AIR = [[260, 0], [150, 1], [70, 2]], total = AIR.reduce((a, [n]) => a + n, 0);
  const aS = new Float32Array(total * 4), aK = new Float32Array(total);
  let j = 0;
  for (const [n, k] of AIR) for (let q = 0; q < n; q++, j++) { aS.set([Math.random(), Math.random(), Math.random(), Math.random()], j * 4); aK[j] = k; }
  const ag = new BufferGeometry();
  ag.setAttribute('position', new BufferAttribute(new Float32Array(total * 3), 3)); ag.setAttribute('aS', new BufferAttribute(aS, 4)); ag.setAttribute('aK', new BufferAttribute(aK, 1));
  const shared = { uT: T, uSurge: surge, uOn: on, uSize: size, uC: { value: C }, uN: { value: N }, uCol: { value: COL }, uPx: { value: 900 }, uFloor: { value: floorY } };
  const air = new Points(ag, new ShaderMaterial({ vertexShader: airVert, fragmentShader: airFrag, transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: shared }));
  air.frustumCulled = false; air.renderOrder = 12; group.add(air);
  const SM = 40, sS = new Float32Array(SM * 4);
  for (let q = 0; q < SM; q++) sS.set([Math.random(), Math.random(), Math.random(), Math.random()], q * 4);
  const sg = new BufferGeometry();
  sg.setAttribute('position', new BufferAttribute(new Float32Array(SM * 3), 3)); sg.setAttribute('aS', new BufferAttribute(sS, 4));
  const smoke = new Points(sg, new ShaderMaterial({ vertexShader: smokeVert, fragmentShader: smokeFrag, transparent: true, depthWrite: false, blending: NormalBlending, uniforms: shared }));
  smoke.frustumCulled = false; smoke.renderOrder = 4; group.add(smoke);

  // the hum: two low detuned tones and a breath of filtered noise, swelling with the surges
  let hum = null;
  const startHum = () => {
    const A = audioOut(); if (!A) return null;
    const { ctx, master, noise } = A, out = ctx.createGain(); out.gain.value = 0; out.connect(master);
    const nodes = [];
    for (const [f, g] of [[55, .5], [55.7, .4], [82.4, .18]]) { const o = ctx.createOscillator(), gg = ctx.createGain(); o.type = 'sine'; o.frequency.value = f; gg.gain.value = g; o.connect(gg).connect(out); o.start(); nodes.push(o); }
    const src = ctx.createBufferSource(); src.buffer = noise; src.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 240; bp.Q.value = 1.4;
    const ng = ctx.createGain(); ng.gain.value = .5; src.connect(bp).connect(ng).connect(out); src.start(); nodes.push(src);
    return { ctx, out, bp, nodes };
  };

  return {
    group,
    // surge 0..1; tense[i]: cell i about to break out; wave {x, y, t, k}: a pressure wave across the glass; level: 0 off .. 1 on
    update(dt, t, { surge: s = 0, tense = [], wave = null, level = 1 } = {}) {
      T.value = t; surge.value = s; on.value = level;
      group.visible = level > .01;
      for (let i = 0; i < N; i++) {
        const k = tense[i] ?? 0; C[i].w = k;
        const flick = .85 + .15 * Math.sin(t * (7 + i * 1.3) + i) * Math.sin(t * 2.3 + i * 4);
        beamI[i] = (i === 0 ? .1 : .07) * (1 + 1.8 * s + 3.5 * k) * flick;
      }
      if (wave) veins.material.uniforms.uWave.value.set(wave.x, wave.y, wave.t, wave.k);
      // the hum follows the wall
      if (!hum && level > .01) hum = startHum();
      if (hum) {
        const now = hum.ctx.currentTime;
        hum.out.gain.setTargetAtTime(level * (.018 + .03 * s), now, .25);
        hum.bp.frequency.setTargetAtTime(220 + 260 * s, now, .3);
      }
    },
    silence() { if (hum) hum.out.gain.setTargetAtTime(0, hum.ctx.currentTime, .15); group.visible = false; },
    dispose() {
      if (hum) { hum.out.gain.setTargetAtTime(0, hum.ctx.currentTime, .1); const H = hum; setTimeout(() => { for (const n of H.nodes) { try { n.stop(); } catch { /* */ } n.disconnect(); } H.out.disconnect(); }, 600); hum = null; }
      group.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
      parent.remove(group);
    },
  };
}
