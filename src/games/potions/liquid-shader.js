// Potion Pour — Chunky LatheGeometry flasks, custom GLSL stacked slosh liquid
// shader (gravity-aligned, DoubleSide meniscus, micro-shimmer, ripple),
// Fresnel glass shader (no transmission pass), and pour-stream shader.
import {
  LatheGeometry, Vector2, Vector3, ShaderMaterial, Color,
  DoubleSide, FrontSide, AdditiveBlending, CylinderGeometry,
} from '@iwsdk/core';

export const BOTTLE_LOCAL_LIP_Y = 0.082;
export const BOTTLE_LIP_RADIUS = 0.022;
export const LIQUID_MIN_Y = -0.056;
export const LIQUID_MAX_Y = 0.044;
export const LIQUID_RADIUS = 0.039;
export const LIQUID_CENTER_Y = (LIQUID_MIN_Y + LIQUID_MAX_Y) * 0.5; // -0.006
export const LIQUID_HALF_H = (LIQUID_MAX_Y - LIQUID_MIN_Y) * 0.5;   // 0.050

// Build shared geometries once per game instance (disposed on exit).
export function createBottleGeometries() {
  // Outer chunky stylized apothecary flask (15 cm tall, thick bottom, flared lip)
  const glassPts = [
    new Vector2(0.000, -0.068),
    new Vector2(0.028, -0.068),
    new Vector2(0.039, -0.061),
    new Vector2(0.044, -0.042),
    new Vector2(0.045, -0.018),
    new Vector2(0.040,  0.006),
    new Vector2(0.027,  0.026),
    new Vector2(0.018,  0.040),
    new Vector2(0.017,  0.066),
    new Vector2(0.025,  0.078),
    new Vector2(0.025,  0.084),
    new Vector2(0.019,  0.084),
    new Vector2(0.014,  0.072),
  ];
  const glassGeo = new LatheGeometry(glassPts, 28);
  glassGeo.computeVertexNormals();

  // Inner liquid volume (inset 4-5mm inside glass, closed bottom & top cap)
  // Closed top cap is clipped by the shader's `discard` plane when fill < 1.0,
  // and visible when fill === 1.0 or tilted.
  const liqPts = [
    new Vector2(0.000, LIQUID_MIN_Y),
    new Vector2(0.025, LIQUID_MIN_Y),
    new Vector2(0.035, -0.050),
    new Vector2(LIQUID_RADIUS, -0.034),
    new Vector2(LIQUID_RADIUS, -0.016),
    new Vector2(0.034,  0.006),
    new Vector2(0.022,  0.024),
    new Vector2(0.014,  0.038),
    new Vector2(0.013,  LIQUID_MAX_Y),
    new Vector2(0.000,  LIQUID_MAX_Y),
  ];
  const liquidGeo = new LatheGeometry(liqPts, 26);
  liquidGeo.computeVertexNormals();

  // Chunky stylized cork stopper
  const corkGeo = new CylinderGeometry(0.0175, 0.0135, 0.028, 18);

  return { glassGeo, liquidGeo, corkGeo };
}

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
uniform float uFill;        // 0.0 .. 1.0
uniform float uTime;
uniform float uWaveAmp;     // slosh surface ripple amplitude
uniform float uRipple;      // 0.0 .. 1.0 expanding meniscus impact ripple
uniform float uLayerBounds[5]; // 0.0, 0.25, 0.50, 0.75, 1.0 (or animated transition)
uniform vec3 uColors[4];    // 4 layer colors

varying vec3 vLocalPos;
varying vec3 vWorldNormal;
varying vec3 vViewDir;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

void main() {
  if (uFill <= 0.002) discard;

  vec3 rel = vLocalPos - uLiquidCenter;
  // Project onto gravity + slosh-tilted axis (NOT static local Y!)
  float h = dot(rel, uLocalUp);

  // Subtle surface slosh ripple orthogonal to uLocalUp
  vec3 ortho = rel - uLocalUp * h;
  float radial = length(ortho);
  float wave = sin(ortho.x * 95.0 + uTime * 7.5) * cos(ortho.z * 95.0 - uTime * 6.2) * uWaveAmp;
  float impactWave = sin(radial * 180.0 - uRipple * 18.0) * (1.0 - uRipple) * uRipple * 0.004;

  float span = max(0.001, uHMax - uHMin);
  float tNorm = (h + wave + impactWave - uHMin) / span;

  if (tNorm > uFill) discard;

  // Determine which of the 4 stacked color layers this fragment belongs to.
  // Smooth 1.5mm blend between adjacent layers so bands look silky-rich.
  float bandSoft = 0.018;
  vec3 baseCol = uColors[0];
  float b1 = smoothstep(uLayerBounds[1] - bandSoft, uLayerBounds[1] + bandSoft, tNorm);
  float b2 = smoothstep(uLayerBounds[2] - bandSoft, uLayerBounds[2] + bandSoft, tNorm);
  float b3 = smoothstep(uLayerBounds[3] - bandSoft, uLayerBounds[3] + bandSoft, tNorm);
  baseCol = mix(baseCol, uColors[1], b1);
  baseCol = mix(baseCol, uColors[2], b2);
  baseCol = mix(baseCol, uColors[3], b3);

  // Top color for the meniscus
  vec3 topCol = uColors[0];
  if (uFill > uLayerBounds[1] + 0.01) topCol = uColors[1];
  if (uFill > uLayerBounds[2] + 0.01) topCol = uColors[2];
  if (uFill > uLayerBounds[3] + 0.01) topCol = uColors[3];

  vec3 V = normalize(vViewDir);
  vec3 N = normalize(vWorldNormal);

  if (!gl_FrontFacing) {
    // Inside back-face visible through the cut plane = bright glossy meniscus!
    float meniscusRim = smoothstep(uFill - 0.045, uFill, tNorm);
    float ringPulse = smoothstep(0.012, 0.0, abs(radial - uRipple * 0.032)) * (1.0 - uRipple) * step(0.001, uRipple);
    vec3 menCol = mix(topCol * 1.28 + vec3(0.10), vec3(1.0), 0.25 * meniscusRim + 0.55 * ringPulse);
    gl_FragColor = vec4(menCol, 1.0);
    return;
  }

  // Front-facing outer liquid wall: luminous core + soft cylindrical rim + rising micro-shimmer
  float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
  float rim = pow(1.0 - ndv, 2.2);

  // Faint rising micro-shimmer specks inside the potion
  float angle = atan(rel.z, rel.x);
  vec2 sparkUv = vec2(angle * 3.5, tNorm * 14.0 - uTime * 0.55);
  vec2 cell = floor(sparkUv);
  vec2 f = fract(sparkUv) - 0.5;
  float hval = hash21(cell);
  float speck = step(0.84, hval) * smoothstep(0.24, 0.02, length(f)) * (0.5 + 0.5 * sin(uTime * 5.0 + hval * 20.0));

  // Meniscus bright line right at the top edge
  float topEdge = smoothstep(uFill - 0.035, uFill, tNorm);

  vec3 col = baseCol * (0.86 + 0.22 * ndv);
  col += baseCol * rim * 0.45 + vec3(0.16) * rim;
  col += vec3(1.0) * speck * 0.35;
  col = mix(col, topCol * 1.35 + vec3(0.18), topEdge * 0.55);

  gl_FragColor = vec4(col, 1.0);
}
`;

export function createLiquidMaterial() {
  return new ShaderMaterial({
    vertexShader: LIQUID_VERT,
    fragmentShader: LIQUID_FRAG,
    side: DoubleSide,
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
    },
  });
}

const GLASS_VERT = /* glsl */ `
varying vec3 vWorldNormal;
varying vec3 vViewDir;

void main() {
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  vViewDir = normalize(cameraPosition - worldPos.xyz);
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const GLASS_FRAG = /* glsl */ `
uniform vec3 uTint;
uniform float uGlow;

varying vec3 vWorldNormal;
varying vec3 vViewDir;

void main() {
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(vViewDir);
  float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
  float fresnel = pow(1.0 - ndv, 2.6);

  // Crisp dual specular highlights (warm key from upper-front-left + cool rim)
  vec3 L1 = normalize(vec3(-0.45, 0.75, 0.65));
  vec3 H1 = normalize(L1 + V);
  float spec1 = pow(max(dot(N, H1), 0.0), 72.0);

  vec3 L2 = normalize(vec3(0.6, 0.35, -0.4));
  vec3 H2 = normalize(L2 + V);
  float spec2 = pow(max(dot(N, H2), 0.0), 40.0) * 0.45;

  vec3 edgeCol = mix(vec3(0.75, 0.88, 1.0), uTint, 0.38);
  vec3 col = edgeCol * (fresnel * 0.85 + 0.06) + vec3(1.0, 0.98, 0.95) * (spec1 * 0.95 + spec2);
  col += uTint * uGlow * (0.35 + 0.65 * fresnel);

  float alpha = clamp(0.08 + fresnel * 0.56 + spec1 * 0.85 + spec2 * 0.4 + uGlow * 0.25, 0.0, 0.92);
  gl_FragColor = vec4(col, alpha);
}
`;

export function createGlassMaterial() {
  return new ShaderMaterial({
    vertexShader: GLASS_VERT,
    fragmentShader: GLASS_FRAG,
    side: FrontSide,
    depthWrite: false,
    transparent: true,
    uniforms: {
      uTint: { value: new Color(0x88ccff) },
      uGlow: { value: 0 },
    },
  });
}

// Pour stream shader: glowing liquid core + scrolling bright highlight streaks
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
  // Scrolling bright highlight streaks down the tube's UVs (u = along curve)
  float streak1 = pow(0.5 + 0.5 * sin(vUv.x * 26.0 - uTime * 16.0), 4.0);
  float streak2 = pow(0.5 + 0.5 * sin(vUv.x * 42.0 - uTime * 24.0 + 1.7), 6.0);
  vec3 col = uColor * (0.95 + 0.35 * (1.0 - ndv)) + vec3(1.0) * (streak1 * 0.45 + streak2 * 0.35);
  // Taper alpha gently at ends
  float endFade = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
  gl_FragColor = vec4(col, uAlpha * (0.72 + 0.28 * ndv) * (0.5 + 0.5 * endFade));
}
`;

export function createStreamMaterial() {
  return new ShaderMaterial({
    vertexShader: STREAM_VERT,
    fragmentShader: STREAM_FRAG,
    side: DoubleSide,
    depthWrite: false,
    transparent: true,
    blending: AdditiveBlending,
    uniforms: {
      uColor: { value: new Color(0x00e5ff) },
      uTime: { value: 0 },
      uAlpha: { value: 0 },
    },
  });
}
