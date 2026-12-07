// Potion Pour v3 — Optical Translucent Water/Elixir & Real IWSDK IBL PBR Glass.
// Strict 5-pass render order (NO transmission pass, locked 72-90 FPS on Quest 3):
//   1: Outer glass back inner wall (BackSide, depthWrite: false)
//   2: Liquid back wall (BackSide, transparent Beer-Lambert absorption + far-depth bubbles)
//   3: True 3D Meniscus water surface (DoubleSide, matched wave sign, capillary rim + wet spec)
//   4: Liquid front wall (FrontSide, transparent Beer-Lambert jewel body + near-depth bubbles + caustics)
//   5: Outer glass front wall (MeshPhysicalMaterial PBR clearcoat + IWSDK room IBL + 360° graduation rings)
import {
  LatheGeometry, BufferGeometry, Float32BufferAttribute, TorusGeometry,
  MeshPhysicalMaterial, Vector2, Vector3, Matrix4, ShaderMaterial, Color,
  DoubleSide, FrontSide, BackSide, NormalBlending, DynamicDrawUsage,
} from '@iwsdk/core';

// Heroic ~25 cm tall uniform cylindrical apothecary tube (exact 4.0 cm per unit!)
export const BOTTLE_BOTTOM_Y    = -0.114; // thick solid glass pedestal bottom
export const BOTTLE_LOCAL_LIP_Y =  0.136; // top of flared pouring lip
export const BOTTLE_LIP_RADIUS  =  0.025; // radius of flared pouring rim
export const BOTTLE_OUTER_R     =  0.034; // 6.8 cm outer tube diameter

// Uniform straight cylindrical chamber: 4 equal 4.0 cm segments (-0.090 .. +0.070)
export const LIQUID_MIN_Y       = -0.090;
export const LIQUID_MAX_Y       =  0.070;
export const LIQUID_NECK_MAX_Y  =  0.118; // liquid smoothly enters neck when tilted
export const LIQUID_RADIUS      =  0.0295;
export const LIQUID_CENTER_Y    = (LIQUID_MIN_Y + LIQUID_MAX_Y) * 0.5; // -0.010
export const LIQUID_HALF_H      = (LIQUID_MAX_Y - LIQUID_MIN_Y) * 0.5; //  0.080

export function createBottleGeometries() {
  // 1. Tall chunky blown-glass apothecary tube (~25 cm tall, heavy crystal foot, flared lip)
  const glassPts = [
    new Vector2(0.000, BOTTLE_BOTTOM_Y),
    new Vector2(0.025, BOTTLE_BOTTOM_Y),
    new Vector2(0.032, -0.110),
    new Vector2(0.0345, -0.098),
    new Vector2(BOTTLE_OUTER_R, -0.088),
    new Vector2(BOTTLE_OUTER_R,  0.070),
    new Vector2(0.032,  0.082),
    new Vector2(0.024,  0.093),
    new Vector2(0.0205, 0.100),
    new Vector2(0.0205, 0.122),
    new Vector2(0.0265, 0.131),
    new Vector2(0.0275, BOTTLE_LOCAL_LIP_Y),
    new Vector2(0.022,  BOTTLE_LOCAL_LIP_Y),
    new Vector2(0.0175, 0.125),
  ];
  const glassGeo = new LatheGeometry(glassPts, 32);
  glassGeo.computeVertexNormals();

  // 2. Uniform straight inner liquid cavity (tiny 3 mm bottom fillet so Unit 1 === Units 2/3/4!)
  const liqPts = [
    new Vector2(0.000, LIQUID_MIN_Y),
    new Vector2(0.025, LIQUID_MIN_Y),
    new Vector2(0.0285, -0.088),
    new Vector2(LIQUID_RADIUS, -0.086),
    new Vector2(LIQUID_RADIUS,  0.070),
    new Vector2(0.027,  0.080),
    new Vector2(0.0195, 0.091),
    new Vector2(0.0165, 0.099),
    new Vector2(0.0165, LIQUID_NECK_MAX_Y),
    new Vector2(0.000,  LIQUID_NECK_MAX_Y),
  ];
  const liquidGeo = new LatheGeometry(liqPts, 30);
  liquidGeo.computeVertexNormals();

  // 3. Polar grid disc for true 3D water meniscus surface
  const meniscusGeo = buildMeniscusDiscGeometry(0.13, 10, 36);

  // 4. Sculpted metallic brass collar ring around bottle neck
  const collarGeo = new TorusGeometry(0.0218, 0.0036, 12, 28);
  collarGeo.rotateX(Math.PI / 2);

  // 5. Chunky beveled cork stopper + wax top seal
  const corkPts = [
    new Vector2(0.000, -0.016),
    new Vector2(0.0145, -0.016),
    new Vector2(0.0175,  0.004),
    new Vector2(0.022,   0.010),
    new Vector2(0.0225,  0.020),
    new Vector2(0.0195,  0.024),
    new Vector2(0.000,   0.024),
  ];
  const corkGeo = new LatheGeometry(corkPts, 22);
  corkGeo.computeVertexNormals();

  return { glassGeo, liquidGeo, meniscusGeo, collarGeo, corkGeo };
}

function buildMeniscusDiscGeometry(maxRadius, rings, segs) {
  const positions = [0, 0, 0];
  const uvs = [0.5, 0.5];
  const indices = [];

  for (let r = 1; r <= rings; r++) {
    const frac = r / rings;
    const rad = maxRadius * Math.pow(frac, 1.15);
    for (let s = 0; s < segs; s++) {
      const a = (s / segs) * Math.PI * 2;
      const x = Math.cos(a) * rad;
      const z = Math.sin(a) * rad;
      positions.push(x, 0, z);
      uvs.push(0.5 + x / (2 * maxRadius), 0.5 + z / (2 * maxRadius));
    }
  }
  for (let s = 0; s < segs; s++) {
    const next = (s + 1) % segs;
    indices.push(0, 1 + next, 1 + s);
  }
  for (let r = 1; r < rings; r++) {
    const row0 = 1 + (r - 1) * segs;
    const row1 = 1 + r * segs;
    for (let s = 0; s < segs; s++) {
      const next = (s + 1) % segs;
      indices.push(row0 + s, row0 + next, row1 + next);
      indices.push(row0 + s, row1 + next, row1 + s);
    }
  }

  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Shared GLSL cavity profile & wave math (IDENTICAL across liquid walls and meniscus!)
const GLSL_CAVITY_FN = /* glsl */ `
float cavityRadius(float y) {
  if (y < -0.093 || y > 0.120) return -1.0;
  if (y < -0.088) {
    float k = clamp((y - (-0.090)) / 0.002, 0.0, 1.0);
    return mix(0.025, 0.0285, k);
  }
  if (y < -0.086) {
    float k = (y - (-0.088)) / 0.002;
    return mix(0.0285, 0.0295, k);
  }
  if (y <= 0.071) return 0.0295;
  if (y <= 0.080) {
    float k = (y - 0.071) / 0.009;
    return mix(0.0295, 0.027, k);
  }
  if (y <= 0.091) {
    float k = (y - 0.080) / 0.011;
    return mix(0.027, 0.0195, k);
  }
  if (y <= 0.099) {
    float k = (y - 0.091) / 0.008;
    return mix(0.0195, 0.0165, k);
  }
  return 0.0165;
}
`;

const GLSL_LIQUID_HELPERS = /* glsl */ `
float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.5);
  return fract(p.x * p.y);
}

// Matched wave displacement in plane coordinates (EXACT same sign on walls & meniscus!)
float surfaceWave(vec3 ortho, float time, float amp, float ripple) {
  float r = length(ortho);
  float w1 = sin(ortho.x * 82.0 + time * 6.8) * cos(ortho.z * 82.0 - time * 5.6);
  float w2 = sin((ortho.x + ortho.z) * 120.0 - time * 9.2) * 0.35;
  float imp = sin(r * 195.0 - ripple * 20.0) * (1.0 - ripple) * ripple * 0.0038;
  return (w1 + w2) * amp + imp;
}

vec3 sampleLayerColor(float tNorm, float bounds[5], vec3 cols[4]) {
  float soft = 0.008;
  vec3 c = cols[0];
  c = mix(c, cols[1], smoothstep(bounds[1] - soft, bounds[1] + soft, tNorm));
  c = mix(c, cols[2], smoothstep(bounds[2] - soft, bounds[2] + soft, tNorm));
  c = mix(c, cols[3], smoothstep(bounds[3] - soft, bounds[3] + soft, tNorm));
  return c;
}
`;

const LIQUID_VERT = /* glsl */ `
varying vec3 vLocalPos;
varying vec3 vWorldNormal;
varying vec3 vViewDir;

void main() {
  vLocalPos = position;
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  vViewDir = normalize(cameraPosition - worldPos.xyz);
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

// ---- Pass 2: Liquid Back Inner Wall (translucent optical depth + far-side stereo bubbles) ----
const LIQUID_BACK_FRAG = /* glsl */ `
uniform vec3 uLocalUp;
uniform vec3 uLiquidCenter;
uniform float uHMin;
uniform float uHMax;
uniform float uFill;
uniform float uTime;
uniform float uWaveAmp;
uniform float uRipple;
uniform float uLayerBounds[5];
uniform vec3 uColors[4];

varying vec3 vLocalPos;
varying vec3 vWorldNormal;
varying vec3 vViewDir;

${GLSL_LIQUID_HELPERS}

void main() {
  if (uFill <= 0.002) discard;

  vec3 rel = vLocalPos - uLiquidCenter;
  float h = dot(rel, uLocalUp);
  vec3 ortho = rel - uLocalUp * h;
  float wave = surfaceWave(ortho, uTime, uWaveAmp, uRipple);

  float span = max(0.001, uHMax - uHMin);
  float hCut = uHMin + uFill * span + wave;
  if (h > hCut) discard;

  float tNorm = clamp((h - uHMin) / span, 0.0, 1.0);
  vec3 baseCol = sampleLayerColor(tNorm, uLayerBounds, uColors);

  // Far-side internal caustic waves & submerged rising bubbles (stereo depth parallax!)
  float angle = atan(rel.z, rel.x);
  float caustic = 0.5 + 0.5 * sin(angle * 5.0 + tNorm * 14.0 - uTime * 2.1) * cos(angle * 3.0 - tNorm * 10.0 + uTime * 1.6);

  vec2 uvFar = vec2(angle * 4.5 + 2.1, tNorm * 15.0 - uTime * 0.52);
  vec2 cell = floor(uvFar);
  vec2 f = fract(uvFar) - 0.5;
  float hv = hash21(cell);
  float farBubble = step(0.80, hv) * smoothstep(0.24, 0.06, length(f)) * (0.5 + 0.5 * sin(uTime * 3.5 + hv * 15.0));

  // Rich Beer-Lambert deep back interior tint
  vec3 deepTint = baseCol * (0.58 + 0.24 * caustic) + baseCol * baseCol * 0.22;
  deepTint += mix(baseCol, vec3(1.0), 0.65) * farBubble * 0.55;

  gl_FragColor = vec4(deepTint, 0.52);
}
`;

// ---- Pass 4: Liquid Front Wall (Beer-Lambert translucent water/elixir — ZERO mercury look!) ----
const LIQUID_FRONT_FRAG = /* glsl */ `
uniform vec3 uLocalUp;
uniform vec3 uLiquidCenter;
uniform float uHMin;
uniform float uHMax;
uniform float uFill;
uniform float uTime;
uniform float uWaveAmp;
uniform float uRipple;
uniform float uLayerBounds[5];
uniform vec3 uColors[4];
uniform float uColorDiffs[3];

varying vec3 vLocalPos;
varying vec3 vWorldNormal;
varying vec3 vViewDir;

${GLSL_LIQUID_HELPERS}

void main() {
  if (uFill <= 0.002) discard;

  vec3 rel = vLocalPos - uLiquidCenter;
  float h = dot(rel, uLocalUp);
  vec3 ortho = rel - uLocalUp * h;
  float wave = surfaceWave(ortho, uTime, uWaveAmp, uRipple);

  float span = max(0.001, uHMax - uHMin);
  float hCut = uHMin + uFill * span + wave;
  if (h > hCut) discard;

  float tNorm = clamp((h - uHMin) / span, 0.0, 1.0);
  vec3 baseCol = sampleLayerColor(tNorm, uLayerBounds, uColors);

  // Subtle realistic optical meniscus seams between distinct stacked color layers
  float sep1 = exp(-pow((tNorm - uLayerBounds[1]) / 0.009, 2.0)) * uColorDiffs[0];
  float sep2 = exp(-pow((tNorm - uLayerBounds[2]) / 0.009, 2.0)) * uColorDiffs[1];
  float sep3 = exp(-pow((tNorm - uLayerBounds[3]) / 0.009, 2.0)) * uColorDiffs[2];
  float layerSeam = clamp(sep1 + sep2 + sep3, 0.0, 1.0);

  vec3 topCol = uColors[0];
  if (uFill > uLayerBounds[1] + 0.01) topCol = uColors[1];
  if (uFill > uLayerBounds[2] + 0.01) topCol = uColors[2];
  if (uFill > uLayerBounds[3] + 0.01) topCol = uColors[3];

  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(vViewDir);
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float edge = pow(1.0 - ndv, 1.8);

  // Beer-Lambert optical thickness: clear luminous stained-glass center, rich saturated edge
  // (NO metallic white/silver chrome Fresnel!)
  vec3 transCol = mix(baseCol * 1.15 + vec3(0.05), baseCol * 0.72 + baseCol * baseCol * 0.35, edge);

  // Subtle shimmering internal caustic light ribbons
  float angle = atan(rel.z, rel.x);
  float caustic = pow(0.5 + 0.5 * sin(angle * 4.0 - tNorm * 12.0 + uTime * 2.4), 3.0);
  transCol += baseCol * caustic * 0.24 * ndv;

  // Near-side rising glossy micro-bubbles (front parallax layer)
  vec2 uvNear = vec2(angle * 6.0, tNorm * 22.0 - uTime * 0.92);
  vec2 cell = floor(uvNear);
  vec2 f = fract(uvNear) - 0.5;
  float hv = hash21(cell);
  float dBub = length(f);
  float bubRing = step(0.84, hv) * smoothstep(0.22, 0.14, dBub) * smoothstep(0.05, 0.13, dBub);
  float bubSpec = step(0.84, hv) * smoothstep(0.09, 0.02, length(f - vec2(-0.06, 0.06)));
  transCol += mix(baseCol, vec3(1.0), 0.80) * (bubRing * 0.45 + bubSpec * 0.65);

  // Optical interface ring between layers (subtle dark refraction band + crisp light edge)
  transCol = mix(transCol, baseCol * 1.40 + vec3(0.20), layerSeam * 0.36);

  // Thin wet specular glint from overhead key light (pure water sheen)
  vec3 L1 = normalize(vec3(-0.32, 0.72, 0.65));
  vec3 H1 = normalize(L1 + V);
  float wetSpec = pow(max(dot(N, H1), 0.0), 96.0);
  transCol += vec3(1.0, 0.99, 0.96) * wetSpec * 0.45;

  // Wet capillary highlight right below the top meniscus line
  float distTop = max(0.0, hCut - h);
  float topRim = smoothstep(0.0045, 0.0, distTop);
  transCol = mix(transCol, topCol * 1.38 + vec3(0.28), topRim * 0.65);

  // True translucency: clearer through center (0.58), denser jewel rim (0.84), bright at meniscus
  float alpha = clamp(mix(0.58, 0.84, edge) + topRim * 0.15 + wetSpec * 0.25 + bubSpec * 0.2, 0.0, 0.94);
  gl_FragColor = vec4(transCol, alpha);
}
`;

export function createLiquidMaterials() {
  // Shared uniform objects so JS updates both back & front passes in one write!
  const shared = {
    uLocalUp: { value: new Vector3(0, 1, 0) },
    uLiquidCenter: { value: new Vector3(0, LIQUID_CENTER_Y, 0) },
    uHMin: { value: -LIQUID_HALF_H },
    uHMax: { value: LIQUID_HALF_H },
    uFill: { value: 0 },
    uTime: { value: 0 },
    uWaveAmp: { value: 0.001 },
    uRipple: { value: 0 },
    uLayerBounds: { value: [0, 0.25, 0.5, 0.75, 1.0] },
    uColors: { value: [new Color(0x00e5ff), new Color(0x00e5ff), new Color(0x00e5ff), new Color(0x00e5ff)] },
    uColorDiffs: { value: [0, 0, 0] },
  };

  const backMat = new ShaderMaterial({
    vertexShader: LIQUID_VERT,
    fragmentShader: LIQUID_BACK_FRAG,
    side: BackSide,
    depthWrite: false,
    transparent: true,
    uniforms: shared,
  });

  const frontMat = new ShaderMaterial({
    vertexShader: LIQUID_VERT,
    fragmentShader: LIQUID_FRONT_FRAG,
    side: FrontSide,
    // Writes depth so a real hand BEHIND the liquid stays hidden (hand-punch.js);
    // the empty part of the tube is discarded by the shader, so it writes nothing.
    depthWrite: true,
    transparent: true,
    uniforms: shared,
  });

  return { backMat, frontMat, uniforms: shared };
}

// ---- Pass 3: True 3D Refractive Water Meniscus Surface (welded exact wave sign!) ----
const MENISCUS_VERT = /* glsl */ `
uniform mat4 uMeniscusMatrix;
uniform float uTime;
uniform float uWaveAmp;
uniform float uRipple;

varying vec3 vBottlePos;
varying vec3 vWorldNormal;
varying vec3 vViewDir;
varying float vRadial;

void main() {
  vec3 pos = position;
  float r = length(pos.xz);
  vRadial = r;

  // EXACT same wave equation & sign as liquid walls so meniscus welds seamlessly!
  float w1 = sin(pos.x * 82.0 + uTime * 6.8) * cos(pos.z * 82.0 - uTime * 5.6);
  float w2 = sin((pos.x + pos.z) * 120.0 - uTime * 9.2) * 0.35;
  float imp = sin(r * 195.0 - uRipple * 20.0) * (1.0 - uRipple) * uRipple * 0.0038;
  pos.y += (w1 + w2) * uWaveAmp + imp;

  vBottlePos = (uMeniscusMatrix * vec4(pos, 1.0)).xyz;

  // Perturbed capillary wave normal for wet specular reflection
  float dWx = (cos(pos.x * 82.0 + uTime * 6.8) * cos(pos.z * 82.0 - uTime * 5.6) * 82.0) * uWaveAmp;
  float dWz = (-sin(pos.x * 82.0 + uTime * 6.8) * sin(pos.z * 82.0 - uTime * 5.6) * 82.0) * uWaveAmp;
  vec3 localN = normalize(vec3(-dWx * 0.5, 1.0, -dWz * 0.5));

  vec4 worldPos = modelMatrix * vec4(pos, 1.0);
  vWorldNormal = normalize(mat3(modelMatrix) * localN);
  vViewDir = normalize(cameraPosition - worldPos.xyz);
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const MENISCUS_FRAG = /* glsl */ `
uniform vec3 uTopColor;
uniform float uTime;
uniform float uRipple;

varying vec3 vBottlePos;
varying vec3 vWorldNormal;
varying vec3 vViewDir;
varying float vRadial;

${GLSL_CAVITY_FN}

void main() {
  float R = cavityRadius(vBottlePos.y);
  if (R <= 0.0) discard;

  float r = length(vBottlePos.xz);
  if (r > R + 0.0006) discard;

  float edgeDist = max(0.0, R - r);
  float capRim = smoothstep(0.005, 0.0, edgeDist);

  vec3 N = normalize(vWorldNormal);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(vViewDir);
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float fresnel = pow(1.0 - ndv, 2.2);

  // Crisp wet water specular reflections (overhead key + warm apothecary lantern)
  vec3 L1 = normalize(vec3(-0.30, 0.85, 0.55));
  vec3 H1 = normalize(L1 + V);
  float spec1 = pow(max(dot(N, H1), 0.0), 90.0);

  vec3 L2 = normalize(vec3(0.55, 0.65, 0.45));
  vec3 H2 = normalize(L2 + V);
  float spec2 = pow(max(dot(N, H2), 0.0), 42.0) * 0.45;

  // Expanding concentric pour-impact ripple ring
  float ringR = uRipple * 0.028;
  float ringPulse = smoothstep(0.0048, 0.0, abs(vRadial - ringR)) * (1.0 - uRipple) * step(0.005, uRipple);

  // Shimmering water caustic across the meniscus pool
  float caustic = 0.5 + 0.5 * sin(vBottlePos.x * 115.0 + uTime * 3.4) * cos(vBottlePos.z * 115.0 - uTime * 2.9);

  vec3 poolCol = uTopColor * (1.08 + 0.22 * caustic) + vec3(0.06);
  // Bright total-internal-reflection capillary ring where water meets glass
  poolCol = mix(poolCol, uTopColor * 1.42 + vec3(0.42), capRim * 0.78);
  poolCol += vec3(1.0, 0.99, 0.96) * (spec1 * 0.95 + ringPulse * 0.72);
  poolCol += vec3(1.0, 0.88, 0.66) * spec2;
  poolCol += vec3(0.85, 0.95, 1.0) * fresnel * 0.30;

  // Translucent glossy water top surface (clearer looking down, brighter at rim & grazing angle)
  float alpha = clamp(0.74 + capRim * 0.24 + fresnel * 0.20 + spec1 * 0.25 + ringPulse * 0.2, 0.0, 0.96);
  gl_FragColor = vec4(poolCol, alpha);
}
`;

export function createMeniscusMaterial() {
  return new ShaderMaterial({
    vertexShader: MENISCUS_VERT,
    fragmentShader: MENISCUS_FRAG,
    side: DoubleSide,
    depthWrite: false,
    transparent: true,
    uniforms: {
      uMeniscusMatrix: { value: new Matrix4() },
      uTopColor: { value: new Color(0x00e5ff) },
      uTime: { value: 0 },
      uWaveAmp: { value: 0.001 },
      uRipple: { value: 0 },
    },
  });
}

// ---- Pass 1: Subtle Back Inner Glass Wall (gives empty bottles solid blown-crystal presence) ----
const GLASS_BACK_VERT = /* glsl */ `
varying vec3 vLocalPos;
varying vec3 vWorldNormal;
varying vec3 vViewDir;

void main() {
  vLocalPos = position;
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  vViewDir = normalize(cameraPosition - worldPos.xyz);
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const GLASS_BACK_FRAG = /* glsl */ `
uniform vec3 uTint;
uniform float uFill;

varying vec3 vLocalPos;
varying vec3 vWorldNormal;
varying vec3 vViewDir;

void main() {
  vec3 N = normalize(-vWorldNormal);
  vec3 V = normalize(vViewDir);
  float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
  float rim = pow(1.0 - ndv, 2.3);
  float baseThick = smoothstep(-0.088, -0.108, vLocalPos.y);

  vec3 col = mix(vec3(0.18, 0.24, 0.38), uTint * 0.45 + vec3(0.52), rim * 0.65 + baseThick * 0.35);
  float emptyBoost = mix(1.0, 0.45, step(0.05, uFill));
  float alpha = clamp((0.10 + rim * 0.26 + baseThick * 0.24) * emptyBoost, 0.0, 0.48);
  gl_FragColor = vec4(col, alpha);
}
`;

export function createGlassBackMaterial() {
  return new ShaderMaterial({
    vertexShader: GLASS_BACK_VERT,
    fragmentShader: GLASS_BACK_FRAG,
    side: BackSide,
    depthWrite: false,
    transparent: true,
    uniforms: {
      uTint: { value: new Color(0x99dcff) },
      uFill: { value: 0 },
    },
  });
}

// ---- Pass 5: Real IWSDK IBL PBR Blown Laboratory Glass (MeshPhysicalMaterial, NO transmission!) ----
// Automatically reflects IWSDK's room HDR environment map + warm lanterns + potion PointLight,
// with 360° etched graduation rings at exact 25/50/75/100% heights for unmistakable level reading!
export function createGlassFrontMaterial() {
  const uniforms = {
    uTint: { value: new Color(0x99dcff) },
    uHover: { value: 0 },
    uTargetGlow: { value: 0 },
    uFill: { value: 0 },
  };

  const mat = new MeshPhysicalMaterial({
    color: 0xdff4ff,
    roughness: 0.035,
    metalness: 0.0,
    ior: 1.52,
    reflectivity: 1.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: 2.35,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    side: FrontSide,
    // NEVER set transmission > 0: avoids Quest 3 WebXR multiview freeze!
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTint = uniforms.uTint;
    shader.uniforms.uHover = uniforms.uHover;
    shader.uniforms.uTargetGlow = uniforms.uTargetGlow;
    shader.uniforms.uFill = uniforms.uFill;

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGlassLocal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlassLocal = position;');

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform vec3 uTint;
uniform float uHover;
uniform float uTargetGlow;
uniform float uFill;
varying vec3 vGlassLocal;`)
      .replace('#include <dithering_fragment>', `
{
  vec3 vN = normalize(normal);
  vec3 vV = normalize(vViewPosition);
  float f = pow(1.0 - clamp(abs(dot(vN, vV)), 0.0, 1.0), 2.4);

  // 360° wrap-around frosted glass graduation rings at exact 25 / 50 / 75 / 100% heights!
  // Slightly brighter on front arc, clearly visible from ANY stereo angle.
  float t1 = smoothstep(0.0014, 0.0003, abs(vGlassLocal.y - (-0.050)));
  float t2 = smoothstep(0.0016, 0.0003, abs(vGlassLocal.y - (-0.010)));
  float t3 = smoothstep(0.0014, 0.0003, abs(vGlassLocal.y - ( 0.030)));
  float t4 = smoothstep(0.0017, 0.0003, abs(vGlassLocal.y - ( 0.070)));
  float angleBoost = 0.45 + 0.55 * smoothstep(0.0, 0.028, vGlassLocal.z);
  float ticks = (t1 + t2 + t3 + t4) * angleBoost;

  // Thick solid crystal pedestal base & flared pouring rim catchlight
  float baseZone = smoothstep(-0.088, -0.106, vGlassLocal.y);
  float lipZone  = smoothstep(0.122, 0.135, vGlassLocal.y);

  // Interactive hover & valid pour target highlight
  float glow = max(uHover * 0.65, uTargetGlow);

  gl_FragColor.rgb += vec3(0.86, 0.94, 1.0) * (f * 0.42 + baseZone * 0.24 + lipZone * 0.22);
  gl_FragColor.rgb += vec3(1.0, 0.92, 0.72) * ticks * 0.42;
  gl_FragColor.rgb += mix(vec3(1.0, 0.92, 0.72), uTint, 0.55) * glow * (0.28 + 0.85 * f);
  gl_FragColor.a = clamp(gl_FragColor.a + f * 0.54 + baseZone * 0.28 + lipZone * 0.22 + ticks * 0.36 + glow * 0.28, 0.0, 0.94);
}
#include <dithering_fragment>`);
  };
  mat.customProgramCacheKey = () => 'potions-pbr-glass-v3';
  mat.userData.glassUniforms = uniforms;
  return mat;
}

// ---- Zero-Allocation Luminous Parabolic Pour Stream (silky liquid sheen, NormalBlending) ----
const STREAM_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vViewDir;

void main() {
  vUv = uv;
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vNormal = normalize(mat3(modelMatrix) * normal);
  vViewDir = normalize(cameraPosition - worldPos.xyz);
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const STREAM_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uTime;
uniform float uAlpha;

varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vViewDir;

void main() {
  float ndv = clamp(abs(dot(normalize(vNormal), normalize(vViewDir))), 0.0, 1.0);
  // Silky longitudinal liquid flow highlights along the stream
  float ribbon = pow(0.5 + 0.5 * sin(vUv.y * 12.566 + vUv.x * 6.0 - uTime * 15.0), 4.0);
  float shimmer = pow(0.5 + 0.5 * sin(vUv.x * 11.0 - uTime * 20.0), 6.0);

  vec3 core = uColor * (0.98 + 0.38 * ndv);
  vec3 rim = (uColor * 1.3 + vec3(0.25)) * pow(1.0 - ndv, 1.9);
  vec3 col = core + rim + vec3(1.0, 0.98, 0.92) * (ribbon * 0.28 + shimmer * 0.20);

  float endFade = smoothstep(0.0, 0.06, vUv.x) * smoothstep(1.0, 0.94, vUv.x);
  gl_FragColor = vec4(col, uAlpha * (0.86 + 0.12 * ndv) * (0.45 + 0.55 * endFade));
}
`;

export function createReusablePourStream() {
  const segU = 18;
  const segV = 10;
  const vertCount = (segU + 1) * (segV + 1);
  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices = [];

  for (let i = 0; i <= segU; i++) {
    const u = i / segU;
    for (let j = 0; j <= segV; j++) {
      const v = j / segV;
      const idx = i * (segV + 1) + j;
      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = v;
    }
  }
  for (let i = 0; i < segU; i++) {
    for (let j = 0; j < segV; j++) {
      const a = i * (segV + 1) + j;
      const b = (i + 1) * (segV + 1) + j;
      const c = (i + 1) * (segV + 1) + j + 1;
      const d = i * (segV + 1) + j + 1;
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new BufferGeometry();
  const posAttr = new Float32BufferAttribute(positions, 3);
  const normAttr = new Float32BufferAttribute(normals, 3);
  posAttr.setUsage(DynamicDrawUsage);
  normAttr.setUsage(DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('normal', normAttr);
  geo.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);

  // IMPORTANT: Float32BufferAttribute copies the input array in Three.js r185!
  const posArr = posAttr.array;
  const normArr = normAttr.array;

  const mat = new ShaderMaterial({
    vertexShader: STREAM_VERT,
    fragmentShader: STREAM_FRAG,
    side: DoubleSide,
    depthWrite: false,
    transparent: true,
    blending: NormalBlending,
    uniforms: {
      uColor: { value: new Color(0x00e5ff) },
      uTime: { value: 0 },
      uAlpha: { value: 0 },
    },
  });

  const p = new Vector3();
  const tang = new Vector3();
  const norm = new Vector3();
  const binorm = new Vector3();
  const refUp = new Vector3(0, 0, 1);

  function updateCurve(p0, p1, p2, rStart, rEnd) {
    for (let i = 0; i <= segU; i++) {
      const t = i / segU;
      const inv = 1 - t;
      p.set(
        inv * inv * p0.x + 2 * inv * t * p1.x + t * t * p2.x,
        inv * inv * p0.y + 2 * inv * t * p1.y + t * t * p2.y,
        inv * inv * p0.z + 2 * inv * t * p1.z + t * t * p2.z
      );
      tang.set(
        2 * inv * (p1.x - p0.x) + 2 * t * (p2.x - p1.x),
        2 * inv * (p1.y - p0.y) + 2 * t * (p2.y - p1.y),
        2 * inv * (p1.z - p0.z) + 2 * t * (p2.z - p1.z)
      );
      if (tang.lengthSq() < 1e-8) tang.set(0, -1, 0);
      else tang.normalize();

      if (Math.abs(tang.z) > 0.92) refUp.set(1, 0, 0);
      else refUp.set(0, 0, 1);
      norm.crossVectors(tang, refUp).normalize();
      binorm.crossVectors(tang, norm).normalize();

      const rad = rStart + (rEnd - rStart) * t;
      for (let j = 0; j <= segV; j++) {
        const ang = (j / segV) * Math.PI * 2;
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        const nx = norm.x * ca + binorm.x * sa;
        const ny = norm.y * ca + binorm.y * sa;
        const nz = norm.z * ca + binorm.z * sa;
        const idx = (i * (segV + 1) + j) * 3;
        posArr[idx]      = p.x + nx * rad;
        posArr[idx + 1]  = p.y + ny * rad;
        posArr[idx + 2]  = p.z + nz * rad;
        normArr[idx]     = nx;
        normArr[idx + 1] = ny;
        normArr[idx + 2] = nz;
      }
    }
    posAttr.needsUpdate = true;
    normAttr.needsUpdate = true;
    geo.computeBoundingSphere();
  }

  return { geo, mat, updateCurve };
}
