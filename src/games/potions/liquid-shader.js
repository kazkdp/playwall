// Potion Pour — Tall heroic ~25 cm apothecary test-tube flasks, true 3D
// plane-clipped Meniscus Disc + volumetric stacked slosh liquid shader,
// two-pass crystal Fresnel glass (BackSide + FrontSide, NO transmission pass),
// and zero-allocation parabolic pour stream.
import {
  LatheGeometry, BufferGeometry, Float32BufferAttribute, CylinderGeometry,
  TorusGeometry, Vector2, Vector3, Matrix4, ShaderMaterial, Color,
  DoubleSide, FrontSide, BackSide, NormalBlending, DynamicDrawUsage,
} from '@iwsdk/core';

// Heroic ~25 cm tall cylindrical potion phial dimensions (metres, origin at belly center)
export const BOTTLE_BOTTOM_Y    = -0.116; // thick solid glass pedestal bottom
export const BOTTLE_LOCAL_LIP_Y =  0.134; // top of flared pouring lip
export const BOTTLE_LIP_RADIUS  =  0.025; // radius of flared pouring rim
export const BOTTLE_OUTER_R     =  0.034; // 6.8 cm outer tube diameter

export const LIQUID_MIN_Y       = -0.094; // inner floor (2.2 cm thick glass base below)
export const LIQUID_MAX_Y       =  0.066; // 16.0 cm upright liquid column (4.0 cm per unit!)
export const LIQUID_NECK_MAX_Y  =  0.116; // liquid can surge into shoulder/neck when tilted
export const LIQUID_RADIUS      =  0.0295;
export const LIQUID_CENTER_Y    = (LIQUID_MIN_Y + LIQUID_MAX_Y) * 0.5; // -0.014
export const LIQUID_HALF_H      = (LIQUID_MAX_Y - LIQUID_MIN_Y) * 0.5; //  0.080

// Build shared geometries once per game instance (disposed on exit).
export function createBottleGeometries() {
  // 1. Tall chunky blown-glass apothecary tube (~25 cm tall, heavy foot, flared lip)
  const glassPts = [
    new Vector2(0.000, BOTTLE_BOTTOM_Y),
    new Vector2(0.024, BOTTLE_BOTTOM_Y),
    new Vector2(0.031, -0.112),
    new Vector2(0.0345, -0.100),
    new Vector2(BOTTLE_OUTER_R, -0.086),
    new Vector2(BOTTLE_OUTER_R,  0.066),
    new Vector2(0.032,  0.078),
    new Vector2(0.024,  0.090),
    new Vector2(0.0205, 0.098),
    new Vector2(0.0205, 0.120),
    new Vector2(0.0265, 0.129),
    new Vector2(0.0275, BOTTLE_LOCAL_LIP_Y),
    new Vector2(0.022,  BOTTLE_LOCAL_LIP_Y),
    new Vector2(0.0175, 0.123),
  ];
  const glassGeo = new LatheGeometry(glassPts, 32);
  glassGeo.computeVertexNormals();

  // 2. Inner liquid cavity wall (inset 4.5 mm inside glass; extends smoothly into neck for tilting)
  const liqPts = [
    new Vector2(0.000, LIQUID_MIN_Y),
    new Vector2(0.020, LIQUID_MIN_Y),
    new Vector2(0.0275, -0.088),
    new Vector2(LIQUID_RADIUS, -0.080),
    new Vector2(LIQUID_RADIUS,  0.064),
    new Vector2(0.027,  0.075),
    new Vector2(0.0195, 0.088),
    new Vector2(0.0165, 0.096),
    new Vector2(0.0165, LIQUID_NECK_MAX_Y),
    new Vector2(0.000,  LIQUID_NECK_MAX_Y),
  ];
  const liquidGeo = new LatheGeometry(liqPts, 30);
  liquidGeo.computeVertexNormals();

  // 3. Polar grid disc for the true 3D plane-clipped meniscus top surface (normal = +Y)
  const meniscusGeo = buildMeniscusDiscGeometry(0.125, 8, 36);

  // 4. Sculpted metallic brass collar ring around bottle neck
  const collarGeo = new TorusGeometry(0.0218, 0.0036, 12, 28);
  collarGeo.rotateX(Math.PI / 2);

  // 5. Chunky beveled cork stopper + decorative wax top cap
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
    // Concentrate rings near center/radius for smooth ripples
    const rad = maxRadius * Math.pow(frac, 1.15);
    for (let s = 0; s < segs; s++) {
      const a = (s / segs) * Math.PI * 2;
      const x = Math.cos(a) * rad;
      const z = Math.sin(a) * rad;
      positions.push(x, 0, z);
      uvs.push(0.5 + (x / (2 * maxRadius)), 0.5 + (z / (2 * maxRadius)));
    }
  }

  // Center fan
  for (let s = 0; s < segs; s++) {
    const next = (s + 1) % segs;
    indices.push(0, 1 + next, 1 + s);
  }
  // Outer rings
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

// Shared GLSL cavity radius profile matching `liqPts` above (used by meniscus shader)
const GLSL_CAVITY_FN = /* glsl */ `
float cavityRadius(float y) {
  if (y < -0.0945 || y > 0.1165) return -1.0;
  if (y < -0.088) {
    float k = clamp((y - (-0.094)) / 0.006, 0.0, 1.0);
    return mix(0.020, 0.0275, sqrt(k));
  }
  if (y < -0.080) {
    float k = (y - (-0.088)) / 0.008;
    return mix(0.0275, 0.0295, k);
  }
  if (y <= 0.064) return 0.0295;
  if (y <= 0.075) {
    float k = (y - 0.064) / 0.011;
    return mix(0.0295, 0.027, k);
  }
  if (y <= 0.088) {
    float k = (y - 0.075) / 0.013;
    return mix(0.027, 0.0195, k);
  }
  if (y <= 0.096) {
    float k = (y - 0.088) / 0.008;
    return mix(0.0195, 0.0165, k);
  }
  return 0.0165;
}
`;

// ---- 1. Outer Liquid Column Shader (FrontSide, volumetric jewel glow + layer sheen) ----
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

const LIQUID_FRAG = /* glsl */ `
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
uniform float uColorDiffs[3]; // 1.0 if adjacent layers differ in color, else 0.0

varying vec3 vLocalPos;
varying vec3 vWorldNormal;
varying vec3 vViewDir;

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.5);
  return fract(p.x * p.y);
}

void main() {
  if (uFill <= 0.002) discard;

  vec3 rel = vLocalPos - uLiquidCenter;
  float h = dot(rel, uLocalUp);
  vec3 ortho = rel - uLocalUp * h;
  float radial = length(ortho);

  float wave = sin(ortho.x * 85.0 + uTime * 7.2) * cos(ortho.z * 85.0 - uTime * 5.8) * uWaveAmp;
  float impactWave = sin(radial * 190.0 - uRipple * 18.0) * (1.0 - uRipple) * uRipple * 0.0035;

  float span = max(0.001, uHMax - uHMin);
  float tNorm = (h + wave + impactWave - uHMin) / span;

  if (tNorm > uFill) discard;

  // Evaluate 4 stacked color layers along the gravity+slosh axis
  float bandSoft = 0.010;
  vec3 baseCol = uColors[0];
  float b1 = smoothstep(uLayerBounds[1] - bandSoft, uLayerBounds[1] + bandSoft, tNorm);
  float b2 = smoothstep(uLayerBounds[2] - bandSoft, uLayerBounds[2] + bandSoft, tNorm);
  float b3 = smoothstep(uLayerBounds[3] - bandSoft, uLayerBounds[3] + bandSoft, tNorm);
  baseCol = mix(baseCol, uColors[1], b1);
  baseCol = mix(baseCol, uColors[2], b2);
  baseCol = mix(baseCol, uColors[3], b3);

  // Subtle bright refractive interface highlight between distinct color bands
  float sep1 = exp(-pow((tNorm - uLayerBounds[1]) / 0.014, 2.0)) * uColorDiffs[0];
  float sep2 = exp(-pow((tNorm - uLayerBounds[2]) / 0.014, 2.0)) * uColorDiffs[1];
  float sep3 = exp(-pow((tNorm - uLayerBounds[3]) / 0.014, 2.0)) * uColorDiffs[2];
  float bandGlow = clamp(sep1 + sep2 + sep3, 0.0, 1.0);

  vec3 topCol = uColors[0];
  if (uFill > uLayerBounds[1] + 0.01) topCol = uColors[1];
  if (uFill > uLayerBounds[2] + 0.01) topCol = uColors[2];
  if (uFill > uLayerBounds[3] + 0.01) topCol = uColors[3];

  vec3 V = normalize(vViewDir);
  vec3 N = normalize(vWorldNormal);
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float fresnel = pow(1.0 - ndv, 2.3);

  // Volumetric jewel depth: rich saturated deep center, glowing internal caustic core,
  // slightly darker refraction crease near edges + luminous rim scattering.
  vec3 deepCol = baseCol * baseCol * 0.85 + baseCol * 0.35;
  vec3 coreGlow = baseCol * 1.25 + vec3(0.10);
  float coreFactor = pow(ndv, 1.35);
  vec3 col = mix(deepCol, coreGlow, coreFactor);

  // Subtle vertical luminance gradient per band so each block feels plush and 3D
  float inBand = fract(tNorm * 4.0);
  col *= 0.90 + 0.16 * smoothstep(0.0, 0.85, inBand);

  // Warm key specular sheen through the liquid
  vec3 L1 = normalize(vec3(-0.35, 0.72, 0.65));
  float wrapDiff = clamp(dot(N, L1) * 0.5 + 0.5, 0.0, 1.0);
  col *= 0.82 + 0.32 * wrapDiff;

  // Backlit luminous rim + refractive density lines between bands
  col += (baseCol * 0.65 + vec3(0.18)) * fresnel * 0.72;
  col += (baseCol * 0.5 + vec3(0.42)) * bandGlow * 0.42;

  // Rising glowing micro-bubbles inside the potion
  float angle = atan(rel.z, rel.x);
  vec2 uvB1 = vec2(angle * 3.8, tNorm * 16.0 - uTime * 0.65);
  vec2 cell1 = floor(uvB1);
  vec2 f1 = fract(uvB1) - 0.5;
  float h1 = hash21(cell1);
  float bubble1 = step(0.80, h1) * smoothstep(0.24, 0.05, length(f1)) * (0.55 + 0.45 * sin(uTime * 4.2 + h1 * 18.0));

  vec2 uvB2 = vec2(angle * 6.5 + 1.3, tNorm * 26.0 - uTime * 1.05);
  vec2 cell2 = floor(uvB2);
  vec2 f2 = fract(uvB2) - 0.5;
  float h2 = hash21(cell2);
  float bubble2 = step(0.86, h2) * smoothstep(0.20, 0.02, length(f2));

  col += mix(baseCol, vec3(1.0), 0.72) * (bubble1 * 0.45 + bubble2 * 0.32);

  // Bright capillary meniscus edge right under the cut line
  float topEdge = smoothstep(uFill - 0.028, uFill, tNorm);
  col = mix(col, topCol * 1.42 + vec3(0.24), topEdge * 0.68);

  gl_FragColor = vec4(col, 1.0);
}
`;

export function createLiquidMaterial() {
  return new ShaderMaterial({
    vertexShader: LIQUID_VERT,
    fragmentShader: LIQUID_FRAG,
    side: FrontSide, // FrontSide ONLY — true 3D Meniscus Disc renders the solid top surface!
    depthWrite: true,
    transparent: false,
    uniforms: {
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
    },
  });
}

// ---- 2. True 3D Plane-Clipped Meniscus Top Surface Shader ----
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

  // Real animated slosh waves + expanding pour impact ripple on the meniscus surface
  float wave = sin(pos.x * 85.0 + uTime * 7.2) * cos(pos.z * 85.0 - uTime * 5.8) * uWaveAmp;
  float impact = sin(r * 190.0 - uRipple * 18.0) * (1.0 - uRipple) * uRipple * 0.0035;
  pos.y += wave + impact;

  // Bottle-local coordinates for exact cavity-profile clipping
  vBottlePos = (uMeniscusMatrix * vec4(pos, 1.0)).xyz;

  // Approximate perturbed normal in disc local space
  float dWx = cos(pos.x * 85.0 + uTime * 7.2) * cos(pos.z * 85.0 - uTime * 5.8) * uWaveAmp * 40.0;
  float dWz = -sin(pos.x * 85.0 + uTime * 7.2) * sin(pos.z * 85.0 - uTime * 5.8) * uWaveAmp * 40.0;
  vec3 localN = normalize(vec3(-dWx, 1.0, -dWz));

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
  if (r > R + 0.0005) discard;

  float edgeDist = max(0.0, R - r);
  float capRim = smoothstep(0.0055, 0.0, edgeDist);

  vec3 N = normalize(vWorldNormal);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(vViewDir);
  float ndv = clamp(dot(N, V), 0.0, 1.0);

  // Glossy liquid surface specular highlights
  vec3 L1 = normalize(vec3(-0.35, 0.85, 0.55));
  vec3 H1 = normalize(L1 + V);
  float spec = pow(max(dot(N, H1), 0.0), 48.0);

  // Expanding concentric pour-impact ripple ring
  float ringR = uRipple * 0.028;
  float ringPulse = smoothstep(0.0055, 0.0, abs(vRadial - ringR)) * (1.0 - uRipple) * step(0.005, uRipple);

  // Subtle caustic swirl on top surface
  float caustic = 0.5 + 0.5 * sin(vBottlePos.x * 110.0 + uTime * 3.1) * cos(vBottlePos.z * 110.0 - uTime * 2.7);

  vec3 poolCol = uTopColor * (1.12 + 0.18 * caustic) + vec3(0.08);
  poolCol = mix(poolCol, uTopColor * 1.45 + vec3(0.35), capRim * 0.72);
  poolCol += vec3(1.0, 0.98, 0.94) * (spec * 0.75 + ringPulse * 0.65);
  poolCol += uTopColor * pow(1.0 - ndv, 2.0) * 0.25;

  gl_FragColor = vec4(poolCol, 1.0);
}
`;

export function createMeniscusMaterial() {
  return new ShaderMaterial({
    vertexShader: MENISCUS_VERT,
    fragmentShader: MENISCUS_FRAG,
    side: DoubleSide,
    depthWrite: true,
    transparent: false,
    uniforms: {
      uMeniscusMatrix: { value: new Matrix4() },
      uTopColor: { value: new Color(0x00e5ff) },
      uTime: { value: 0 },
      uWaveAmp: { value: 0.001 },
      uRipple: { value: 0 },
    },
  });
}

// ---- 3. Two-Pass Blown Crystal Glass Shaders (BackSide + FrontSide, NO transmission pass) ----
const GLASS_VERT = /* glsl */ `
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

// Back inner wall: gives empty bottles real solid smoked-crystal body & depth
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
  float rim = pow(1.0 - ndv, 2.2);

  // Subtle dark crystal interior shadow + cool inner rim
  float baseThick = smoothstep(-0.086, -0.108, vLocalPos.y);
  vec3 col = mix(vec3(0.14, 0.19, 0.34), uTint * 0.75 + vec3(0.25), rim * 0.65 + baseThick * 0.35);
  float emptyBoost = mix(1.0, 0.55, step(0.05, uFill));
  float alpha = clamp((0.14 + rim * 0.28 + baseThick * 0.25) * emptyBoost, 0.0, 0.55);
  gl_FragColor = vec4(col, alpha);
}
`;

// Front outer crystal wall: studio softbox streak, warm lantern reflection, etched ticks, thick base
const GLASS_FRONT_FRAG = /* glsl */ `
uniform vec3 uTint;
uniform float uHover;
uniform float uTargetGlow;

varying vec3 vLocalPos;
varying vec3 vWorldNormal;
varying vec3 vViewDir;

void main() {
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(vViewDir);
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float fresnel = pow(1.0 - ndv, 2.5);

  // Crisp studio softbox highlight streak (tall vertical highlight along left-front)
  vec3 L1 = normalize(vec3(-0.52, 0.45, 0.72));
  vec3 H1 = normalize(L1 + V);
  float specSharp = pow(max(dot(N, H1), 0.0), 110.0);
  float specBroad = pow(max(dot(N, H1), 0.0), 26.0) * 0.26;

  // Warm lantern rim reflection on right-front
  vec3 L2 = normalize(vec3(0.68, 0.30, 0.52));
  vec3 H2 = normalize(L2 + V);
  float specWarm = pow(max(dot(N, H2), 0.0), 56.0) * 0.58;

  // Thick solid glass pedestal foot refraction shimmer
  float baseZone = smoothstep(-0.086, -0.104, vLocalPos.y);
  float lipZone = smoothstep(0.118, 0.132, vLocalPos.y);

  // Delicate etched alchemist measurement ticks on the front face at 25/50/75/100%
  float frontMask = smoothstep(0.015, 0.029, vLocalPos.z) * smoothstep(0.014, 0.005, abs(vLocalPos.x));
  float tick1 = smoothstep(0.0014, 0.0003, abs(vLocalPos.y - (-0.054))); // 25%
  float tick2 = smoothstep(0.0016, 0.0003, abs(vLocalPos.y - (-0.014))); // 50%
  float tick3 = smoothstep(0.0014, 0.0003, abs(vLocalPos.y - ( 0.026))); // 75%
  float tick4 = smoothstep(0.0016, 0.0003, abs(vLocalPos.y - ( 0.066))); // 100%
  float ticks = (tick1 + tick2 + tick3 + tick4) * frontMask * 0.42;

  vec3 glassTint = mix(vec3(0.76, 0.90, 1.0), uTint, 0.32);
  vec3 col = glassTint * (fresnel * 0.88 + baseZone * 0.34 + lipZone * 0.30 + 0.05);
  col += vec3(1.0, 0.99, 0.97) * (specSharp * 1.15 + specBroad);
  col += vec3(1.0, 0.85, 0.58) * specWarm;
  col += vec3(0.95, 0.86, 0.65) * ticks;

  // Interactive hover / valid-target glow
  float glow = max(uHover * 0.55, uTargetGlow);
  col += mix(vec3(1.0, 0.92, 0.72), uTint, 0.6) * glow * (0.28 + 0.85 * fresnel);

  float alpha = clamp(
    0.10 + fresnel * 0.62 + specSharp * 0.92 + specBroad * 0.35 + specWarm * 0.45
    + baseZone * 0.32 + lipZone * 0.25 + ticks * 0.6 + glow * 0.25,
    0.0,
    0.94
  );
  gl_FragColor = vec4(col, alpha);
}
`;

export function createGlassBackMaterial() {
  return new ShaderMaterial({
    vertexShader: GLASS_VERT,
    fragmentShader: GLASS_BACK_FRAG,
    side: BackSide,
    depthWrite: false,
    transparent: true,
    uniforms: {
      uTint: { value: new Color(0x88ccff) },
      uFill: { value: 0 },
    },
  });
}

export function createGlassFrontMaterial() {
  return new ShaderMaterial({
    vertexShader: GLASS_VERT,
    fragmentShader: GLASS_FRONT_FRAG,
    side: FrontSide,
    depthWrite: false,
    transparent: true,
    uniforms: {
      uTint: { value: new Color(0x88ccff) },
      uHover: { value: 0 },
      uTargetGlow: { value: 0 },
    },
  });
}

// ---- 4. Zero-Allocation Luminous Parabolic Pour Stream (NormalBlending — bold in bright AR!) ----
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
  gl_FragColor = vec4(col, uAlpha * (0.88 + 0.12 * ndv) * (0.45 + 0.55 * endFade));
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
  // Always mutate posAttr.array and normAttr.array directly.
  const posArr = posAttr.array;
  const normArr = normAttr.array;

  const mat = new ShaderMaterial({
    vertexShader: STREAM_VERT,
    fragmentShader: STREAM_FRAG,
    side: DoubleSide,
    depthWrite: false,
    transparent: true,
    blending: NormalBlending, // Solid luminous elixir stream even in bright daylight AR!
    uniforms: {
      uColor: { value: new Color(0x00e5ff) },
      uTime: { value: 0 },
      uAlpha: { value: 0 },
    },
  });

  // Scratch vectors for zero-allocation update
  const p = new Vector3();
  const tang = new Vector3();
  const norm = new Vector3();
  const binorm = new Vector3();
  const refUp = new Vector3(0, 0, 1);

  function updateCurve(p0, p1, p2, rStart, rEnd) {
    for (let i = 0; i <= segU; i++) {
      const t = i / segU;
      const inv = 1 - t;
      // Quadratic Bezier point
      p.set(
        inv * inv * p0.x + 2 * inv * t * p1.x + t * t * p2.x,
        inv * inv * p0.y + 2 * inv * t * p1.y + t * t * p2.y,
        inv * inv * p0.z + 2 * inv * t * p1.z + t * t * p2.z
      );
      // Derivative tangent
      tang.set(
        2 * inv * (p1.x - p0.x) + 2 * t * (p2.x - p1.x),
        2 * inv * (p1.y - p0.y) + 2 * t * (p2.y - p1.y),
        2 * inv * (p1.z - p0.z) + 2 * t * (p2.z - p1.z)
      );
      if (tang.lengthSq() < 1e-8) tang.set(0, -1, 0);
      else tang.normalize();

      // Orthonormal cross-section frame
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
