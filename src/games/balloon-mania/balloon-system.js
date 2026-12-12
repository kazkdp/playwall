// Balloon Mania — Single-draw-call studio-lit Pixar latex balloon renderer
// (sampling shared procedural studio-window envMap), supporting 4 branch-free
// archetypes in 1 draw call: Standard Latex, Metallic Striped Boom Balloon,
// Crystalline Slow-Mo Frost Balloon, and 5-Hit Golden Pinata Boss.
// Includes Open-Palm Boom Bowling auto-detonation, Slow-Mo timeScale separation,
// unified wall (z < 0) + floor-pit (y < floorY) emergence clipping, and zero-GC physics.
import {
  InstancedMesh, InstancedBufferAttribute, LatheGeometry, BufferGeometry,
  Float32BufferAttribute, ShaderMaterial, Vector2, Vector3, Quaternion, Matrix4,
  Color, DynamicDrawUsage, DoubleSide,
} from '@iwsdk/core';
import {
  MAX_BALLOONS, HEAD_BUBBLE_R, PALM_WAKE_R, POP_SHOCK_R, BOOM_SHOCK_R,
  PRE_POP_DUR, BOOM_FLASH_DUR, MICRO_FREEZE_DUR,
  PINATA_HITS, PINATA_HIT_CD, PINATA_CLIMAX_DUR,
  BOWLING_DUR, BOWLING_MIN_SPEED, BOWLING_MIN_NEIGHBORS,
  createSpatialHash, strikeZoneY, clamp,
} from './logic.js';

const KIND_ID = { normal: 0, boom: 1, frost: 2, pinata: 3 };

// ---- 1. Procedural Pear-Shaped Balloon Lathe (~396 triangles, silky-smooth at 35 cm on Quest 3) ----
function createBalloonGeometry() {
  const pts = [
    new Vector2(0.001, -1.18),  // bottom center of knot flare
    new Vector2(0.115, -1.16),  // flared rubber lip
    new Vector2(0.055, -1.07),  // tight tied neck pinch
    new Vector2(0.16,  -0.98),  // lower neck swell
    new Vector2(0.46,  -0.78),  // lower pear taper
    new Vector2(0.76,  -0.46),  // mid-lower curve
    new Vector2(0.95,  -0.10),  // plump lower equator
    new Vector2(1.00,   0.26),  // fullest Pixar crown belly
    new Vector2(0.86,   0.64),  // upper shoulder
    new Vector2(0.50,   0.92),  // top curve
    new Vector2(0.001,  1.04),  // smooth top apex
  ];
  const geo = new LatheGeometry(pts, 22);
  geo.computeVertexNormals();
  return geo;
}

// ---- 2. Procedural Swaying Balloon String Strip (12 tris, GPU vertex motion) ----
function createStringGeometry() {
  const segs = 6;
  const w = 0.0032;
  const len = 0.42;
  const pos = [];
  const uv = [];
  const idx = [];
  for (let i = 0; i <= segs; i++) {
    const v = i / segs;
    const y = -v * len;
    const hw = w * (1 - v * 0.35);
    pos.push(-hw, y, 0, hw, y, 0);
    uv.push(0, v, 1, v);
  }
  for (let i = 0; i < segs; i++) {
    const a = i * 2;
    idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
}

// ---- 3. Unified Studio-Lit Opaque Pixar Latex + 4-Archetype + Dual-Portal Clip Shader ----
const BALLOON_VERT = /* glsl */ `
  attribute vec4 aSquash; // xyz = squash normal (wall-local), w = squash/tension amount (0..1)
  attribute vec4 aMeta;   // x = kind (0=norm, 1=boom, 2=frost, 3=pinata), y = hitFlash, z = phase, w = charge/bowling (0..1)

  uniform float uTime;

  varying vec3 vColor;
  varying vec3 vNormalW;
  varying vec3 vWallPos;
  varying vec3 vLocalPos;
  varying vec4 vMeta;
  varying float vSquashAmt;

  void main() {
    vColor = instanceColor;
    vMeta = aMeta;
    vSquashAmt = aSquash.w;

    vec3 p = position;
    vec3 n = normal;

    // Kind masks (branch-free)
    float isBoom = 1.0 - step(0.5, abs(aMeta.x - 1.0));
    float isPinata = 1.0 - step(0.5, abs(aMeta.x - 3.0));

    // Straining pressure heartbeat on Boom Balloons & Golden Pinata Boss
    float pulseAmt = isBoom * (0.045 * sin(uTime * 11.0 + aMeta.z) + 0.024 * sin(uTime * 23.0 + aMeta.z))
                   + isPinata * (0.032 * sin(uTime * 8.5 + aMeta.z) * (1.0 + aMeta.w * 1.4));
    p *= (1.0 + pulseAmt);

    vec3 centerW = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
    vec3 worldOffset = mat3(instanceMatrix) * p;
    vec3 normalW = normalize(mat3(instanceMatrix) * n);

    // Volume-preserving rubber squash along aSquash.xyz
    float sq = clamp(aSquash.w, 0.0, 0.72);
    vec3 sqDir = aSquash.xyz;
    float sqLen = length(sqDir);
    vec3 axis = sqLen > 0.001 ? (sqDir / sqLen) : vec3(0.0, 1.0, 0.0);
    float along = dot(worldOffset, axis);
    vec3 perp = worldOffset - axis * along;
    float compress = 1.0 - sq * 0.52;
    float bulge = 1.0 + sq * 0.30;
    vec3 deformedOffset = axis * (along * compress) + perp * bulge;

    float nAlong = dot(normalW, axis);
    vec3 nPerp = normalW - axis * nAlong;
    vNormalW = normalize(axis * (nAlong / max(0.35, compress)) + nPerp / bulge);

    vLocalPos = p;
    vWallPos = centerW + deformedOffset;

    gl_Position = projectionMatrix * modelViewMatrix * vec4(vWallPos, 1.0);
  }
`;

const BALLOON_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uEyeW;
  uniform vec2 uWallHalf;
  uniform float uFloorY;
  uniform vec3 uPitPos;
  uniform float uPitR;
  uniform sampler2D uEnvMap;
  uniform float uHasEnv;

  varying vec3 vColor;
  varying vec3 vNormalW;
  varying vec3 vWallPos;
  varying vec3 vLocalPos;
  varying vec4 vMeta;
  varying float vSquashAmt;

  // Equirectangular studio reflection lookup
  vec3 sampleStudioEnv(vec3 dir) {
    vec3 d = normalize(dir);
    float u = atan(d.z, d.x) * 0.15915494 + 0.5;
    float v = asin(clamp(d.y, -1.0, 1.0)) * 0.31830989 + 0.5;
    return texture2D(uEnvMap, vec2(u, v)).rgb;
  }

  void main() {
    // 1. Unified wall-chamber emergence clip (z < 0 visible ONLY through wall aperture)
    if (vWallPos.z < 0.0) {
      if (uEyeW.z < 0.04) discard;
      vec3 d = vWallPos - uEyeW;
      float t = -uEyeW.z / min(-0.0001, d.z);
      vec2 hit = uEyeW.xy + d.xy * t;
      if (abs(hit.x) > uWallHalf.x || abs(hit.y) > uWallHalf.y) discard;
    }

    // 2. Unified subterranean floor-pit emergence clip (y < uFloorY visible ONLY inside pit opening)
    if (vWallPos.y < uFloorY) {
      if (uEyeW.y <= uFloorY + 0.02) discard;
      vec3 d = vWallPos - uEyeW;
      float t = (uFloorY - uEyeW.y) / min(-0.0001, d.y);
      vec2 hitXZ = uEyeW.xz + d.xz * t;
      vec2 rel = hitXZ - uPitPos.xz;
      if (dot(rel, rel) > uPitR * uPitR) discard;
    }

    vec3 N = normalize(vNormalW);
    vec3 V = normalize(uEyeW - vWallPos);
    vec3 R = reflect(-V, N);

    // Branch-free archetype masks from vMeta.x (0=normal, 1=boom, 2=frost, 3=pinata)
    float isBoom   = 1.0 - step(0.5, abs(vMeta.x - 1.0));
    float isFrost  = 1.0 - step(0.5, abs(vMeta.x - 2.0));
    float isPinata = 1.0 - step(0.5, abs(vMeta.x - 3.0));
    float charge   = vMeta.w; // Boom bowling glow OR Pinata hit escalation (0..1)

    // Studio 3-point key/fill/back lighting
    vec3 Lkey  = normalize(vec3(0.42, 0.78, 0.56));
    vec3 Lfill = normalize(vec3(-0.65, 0.25, 0.55));
    vec3 Lback = normalize(vec3(-0.20, -0.50, -0.84));

    float NdotL = dot(N, Lkey);
    float wrapDiff = clamp((NdotL + 0.48) / 1.48, 0.0, 1.0);
    float fillDiff = clamp(dot(N, Lfill) * 0.5 + 0.5, 0.0, 1.0);
    float NdotV = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = pow(1.0 - NdotV, 2.8);

    vec3 baseCol = vColor;
    float ang = atan(vLocalPos.z, vLocalPos.x);
    float metallic = 0.0;
    vec3 extraGlow = vec3(0.0);

    // Standard balloon finish variety (branch-free from vMeta.z seed):
    //   50% Classic Pixar Latex | 25% Pearlescent Rainbow Sheen | 25% Festive Polka-Dots!
    float isNormal = 1.0 - step(0.5, vMeta.x);
    float finishSeed = fract(vMeta.z * 3.173);
    float isPearl = isNormal * step(0.50, finishSeed) * (1.0 - step(0.75, finishSeed));
    float isPolka = isNormal * step(0.75, finishSeed);

    // Festive glossy cream-gold carnival polka-dots (aspect-corrected into true Pixar circles!)
    float rowF = (vLocalPos.y + 1.0) * 2.55;
    float rXZ = max(0.30, length(vLocalPos.xz));
    float dotU = fract((ang / 6.2831853 + 0.5) * 9.0 + floor(rowF) * 0.5) - 0.5;
    float dotV = fract(rowF) - 0.5;
    float dotDist = length(vec2(dotU * (rXZ * 1.78), dotV));
    float dotMask = (1.0 - smoothstep(0.21, 0.27, dotDist)) * isPolka * smoothstep(-0.70, -0.40, vLocalPos.y) * (1.0 - smoothstep(0.68, 0.90, vLocalPos.y));
    baseCol = mix(baseCol, vec3(1.0, 0.96, 0.88), dotMask * 0.90);
    metallic += dotMask * 0.26;

    // Pearlescent iridescent rainbow sheen shifting across view angle!
    vec3 pearlShift = 0.5 + 0.5 * cos(6.28318 * (NdotV * 0.85 + vec3(0.0, 0.33, 0.67) + vMeta.z * 0.2));
    baseCol = mix(baseCol, mix(baseCol, pearlShift, 0.42), isPearl * (0.35 + 0.65 * fresnel));
    metallic += isPearl * 0.38;

    // Archetype 1: Metallic pulsing barber-pole carnival stripes for Boom Balloons
    float boomSpiral = sin(ang * 5.0 + vLocalPos.y * 5.4 - uTime * 3.2 + vMeta.z);
    float boomStripe = smoothstep(0.08, 0.28, boomSpiral) * isBoom;
    float boomSeam = smoothstep(0.90, 1.0, abs(boomSpiral)) * isBoom * (0.55 + 0.45 * sin(uTime * 14.0 + vMeta.z));
    vec3 goldFoil = vec3(1.0, 0.84, 0.30);
    baseCol = mix(baseCol, goldFoil, boomStripe * 0.92);
    metallic += boomStripe * 0.85;
    extraGlow += vec3(1.0, 0.74, 0.24) * (boomSeam * 0.45 + isBoom * charge * (0.35 + 0.45 * fresnel));

    // Archetype 2: Crystalline glacier-cyan & silver swirled Slow-Mo Frost Balloon
    float frostSwirl = sin(ang * 4.0 - vLocalPos.y * 6.5 + uTime * 2.2 + vMeta.z);
    float frostVeins = smoothstep(0.45, 0.85, abs(frostSwirl)) * isFrost;
    float frostSparkle = pow(max(0.0, sin(ang * 12.0 + vLocalPos.y * 14.0 + uTime * 4.0)), 8.0) * isFrost;
    vec3 iceCore = mix(vec3(0.18, 0.82, 1.0), vec3(0.88, 0.98, 1.0), frostVeins * 0.78);
    baseCol = mix(baseCol, iceCore, isFrost);
    metallic += isFrost * 0.55;
    extraGlow += vec3(0.52, 0.94, 1.0) * (isFrost * fresnel * 0.65 + frostSparkle * 0.55);

    // Archetype 3: Faceted royal-gold & carnival-ruby harlequin Golden Pinata Boss
    float d1 = sin(ang * 6.0 + vLocalPos.y * 7.5 + uTime * 1.6);
    float d2 = sin(ang * 6.0 - vLocalPos.y * 7.5 - uTime * 1.6);
    float diamond = smoothstep(0.0, 0.22, d1 * d2) * isPinata;
    float lattice = (1.0 - smoothstep(0.0, 0.16, abs(d1 * d2))) * isPinata;
    vec3 pinataCol = mix(vec3(0.95, 0.16, 0.32), vec3(1.0, 0.83, 0.26), diamond);
    pinataCol = mix(pinataCol, vec3(1.0, 0.96, 0.76), lattice * 0.85);
    baseCol = mix(baseCol, pinataCol, isPinata);
    metallic += isPinata * mix(0.45, 0.92, diamond);
    // Pinata glows progressively hotter incandescent gold across its 5 hits!
    extraGlow += vec3(1.0, 0.88, 0.42) * isPinata * (lattice * 0.38 + charge * (0.45 + 0.55 * fresnel));

    // Deep rubber ambient-occlusion darkening in the tied neck pinch crease (y ~ -1.07)
    float knotDark = smoothstep(-0.88, -1.04, vLocalPos.y);
    float neckCrease = exp(-pow((vLocalPos.y + 1.07) * 18.0, 2.0));
    float neckAo = (1.0 - knotDark * 0.22) * (1.0 - neckCrease * 0.38);
    baseCol *= neckAo;

    // Stretched-latex rim translucency lift (Pixar Up look: rubber looks thinner & creamier near edges!)
    float stretchRim = pow(1.0 - NdotV, 1.75) * (1.0 - metallic * 0.75);
    vec3 latexBright = mix(baseCol * 1.28, vec3(1.0, 0.97, 0.92), 0.28);
    baseCol = mix(baseCol, latexBright, stretchRim * 0.24);

    // Fake backlit subsurface warmth on shadow hemisphere
    float backMask = pow(clamp(1.0 - NdotL, 0.0, 1.0), 1.8) * (0.34 + 0.45 * fresnel);
    float backRim = pow(clamp(dot(N, Lback) * 0.5 + 0.5, 0.0, 1.0), 2.0);
    vec3 sssTint = mix(baseCol * vec3(1.25, 1.05, 0.88), vec3(1.0, 0.86, 0.58), 0.30);
    vec3 sss = sssTint * (backMask * 0.32 + backRim * 0.14) * (1.0 - metallic * 0.65);

    // Curved Studio Softbox Window Reflection from shared equirectangular uEnvMap!
    vec3 envSample = uHasEnv > 0.5 ? sampleStudioEnv(R) : vec3(0.85);
    vec3 windowGlint = pow(max(envSample, vec3(0.0)), vec3(2.4));
    vec3 envTint = mix(vec3(1.0), baseCol * 1.15 + vec3(0.18), metallic);
    float coatRefl = mix(0.26 + 0.68 * fresnel, 0.82 + 0.18 * fresnel, metallic);
    vec3 studioReflection = envTint * (envSample * (0.16 + metallic * 0.48) + windowGlint * coatRefl * 0.90) * neckAo;

    // Dual-lobe wet-gloss & crisp clearcoat metallic foil specular highlights
    vec3 H1 = normalize(Lkey + V);
    vec3 H2 = normalize(Lfill + V);
    float specSharp = pow(clamp(dot(N, H1), 0.0, 1.0), mix(92.0, 44.0, metallic));
    float clearcoatGlint = pow(clamp(dot(N, H1), 0.0, 1.0), 190.0) * (0.45 + 0.65 * metallic)
                         + pow(clamp(dot(N, H2), 0.0, 1.0), 110.0) * (0.18 + 0.35 * metallic);
    float foilSparkle = pow(max(0.0, sin(ang * 22.0 + vLocalPos.y * 18.0 + dot(V, N) * 14.0)), 14.0) * metallic * (isBoom + isPinata);
    vec3 specCol = mix(vec3(1.0, 0.99, 0.97), vec3(1.0, 0.94, 0.70), metallic);
    vec3 specular = (specCol * specSharp * 0.50 + vec3(1.0, 0.99, 0.96) * clearcoatGlint * 0.55 + vec3(1.0, 0.94, 0.68) * foilSparkle * 0.42) * neckAo;

    // Passthrough-calibrated Fresnel rim + subtle constant lift
    vec3 rimCol = mix(mix(baseCol, vec3(1.0), 0.58), vec3(1.0, 0.88, 0.45), (isBoom + isPinata) * 0.7);
    rimCol = mix(rimCol, vec3(0.75, 0.97, 1.0), isFrost);
    vec3 rim = rimCol * fresnel * mix(0.20, 0.44, max(max(isBoom, isFrost), isPinata));

    vec3 lit = baseCol * (0.24 + wrapDiff * 0.62 + fillDiff * 0.12) * (1.0 - metallic * 0.35)
             + sss
             + studioReflection
             + specular
             + rim
             + baseCol * 0.035
             + extraGlow;

    // Pre-rupture rubber tension brighten + Boom/Pinata climax flash + multi-slice micro-freeze
    float flash = clamp(vMeta.y + vSquashAmt * 0.35, 0.0, 1.0);
    lit = mix(lit, vec3(1.0, 0.98, 0.92), flash * 0.80);

    gl_FragColor = vec4(lit, 1.0);
  }
`;

const STRING_VERT = /* glsl */ `
  attribute vec4 aStringData;
  uniform float uTime;
  varying vec3 vWallPos;
  varying float vT;

  void main() {
    vT = uv.y;
    vec3 p = position;
    float sway = (sin(uTime * 3.6 + aStringData.w + vT * 5.2) * 0.022 + sin(uTime * 6.3 + aStringData.w * 1.7 + vT * 8.0) * 0.008) * vT;
    float swayZ = cos(uTime * 2.9 + aStringData.w + vT * 4.5) * 0.016 * vT;
    p.x += sway - clamp(aStringData.x * 0.08, -0.14, 0.14) * vT * vT;
    p.z += swayZ - clamp(aStringData.z * 0.08, -0.14, 0.14) * vT * vT;

    vec4 wp = instanceMatrix * vec4(p, 1.0);
    vWallPos = wp.xyz;
    gl_Position = projectionMatrix * modelViewMatrix * wp;
  }
`;

const STRING_FRAG = /* glsl */ `
  uniform vec3 uEyeW;
  uniform vec2 uWallHalf;
  uniform float uFloorY;
  uniform vec3 uPitPos;
  uniform float uPitR;
  varying vec3 vWallPos;
  varying float vT;

  void main() {
    if (vWallPos.z < 0.0) {
      if (uEyeW.z < 0.04) discard;
      vec3 d = vWallPos - uEyeW;
      float t = -uEyeW.z / min(-0.0001, d.z);
      vec2 hit = uEyeW.xy + d.xy * t;
      if (abs(hit.x) > uWallHalf.x || abs(hit.y) > uWallHalf.y) discard;
    }
    if (vWallPos.y < uFloorY) {
      if (uEyeW.y <= uFloorY + 0.02) discard;
      vec3 d = vWallPos - uEyeW;
      float t = (uFloorY - uEyeW.y) / min(-0.0001, d.y);
      vec2 hitXZ = uEyeW.xz + d.xz * t;
      vec2 rel = hitXZ - uPitPos.xz;
      if (dot(rel, rel) > uPitR * uPitR) discard;
    }
    vec3 col = mix(vec3(0.99, 0.97, 0.92), vec3(0.76, 0.72, 0.66), vT);
    gl_FragColor = vec4(col, 1.0);
  }
`;

export function createBalloonSystem({ parent, PW, PH, envMap = null }) {
  const balloonGeo = createBalloonGeometry();
  const stringGeo = createStringGeometry();

  const squashArr = new Float32Array(MAX_BALLOONS * 4);
  const metaArr = new Float32Array(MAX_BALLOONS * 4);
  const stringArr = new Float32Array(MAX_BALLOONS * 4);

  const squashAttr = new InstancedBufferAttribute(squashArr, 4).setUsage(DynamicDrawUsage);
  const metaAttr = new InstancedBufferAttribute(metaArr, 4).setUsage(DynamicDrawUsage);
  const stringAttr = new InstancedBufferAttribute(stringArr, 4).setUsage(DynamicDrawUsage);

  balloonGeo.setAttribute('aSquash', squashAttr);
  balloonGeo.setAttribute('aMeta', metaAttr);
  stringGeo.setAttribute('aStringData', stringAttr);

  const sharedU = {
    uTime: { value: 0 },
    uEyeW: { value: new Vector3(0, 0.1, 1.35) },
    uWallHalf: { value: new Vector2(PW * 0.44, PH * 0.43) },
    uFloorY: { value: -1.35 },
    uPitPos: { value: new Vector3(0, -1.35, 1.15) },
    uPitR: { value: 0.42 },
    uEnvMap: { value: envMap },
    uHasEnv: { value: envMap ? 1.0 : 0.0 },
  };

  const balloonMat = new ShaderMaterial({
    uniforms: sharedU,
    vertexShader: BALLOON_VERT,
    fragmentShader: BALLOON_FRAG,
    transparent: false,
    depthWrite: true,
    depthTest: true,
  });

  const stringMat = new ShaderMaterial({
    uniforms: sharedU,
    vertexShader: STRING_VERT,
    fragmentShader: STRING_FRAG,
    side: DoubleSide,
    transparent: false,
    depthWrite: true,
    depthTest: true,
  });

  const mesh = new InstancedMesh(balloonGeo, balloonMat, MAX_BALLOONS);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.setColorAt(0, new Color(1, 1, 1));
  mesh.instanceColor.setUsage(DynamicDrawUsage);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  parent.add(mesh);

  const strings = new InstancedMesh(stringGeo, stringMat, MAX_BALLOONS);
  strings.instanceMatrix.setUsage(DynamicDrawUsage);
  strings.count = 0;
  strings.frustumCulled = false;
  strings.renderOrder = 1;
  parent.add(strings);

  const pool = [];
  for (let i = 0; i < MAX_BALLOONS; i++) {
    pool.push({
      id: i,
      active: false,
      kind: 'normal',     // 'normal' | 'boom' | 'frost' | 'pinata'
      boom: false,        // convenience flag for Boom Balloon
      hp: 1,
      maxHp: 1,
      hitCd: 0,           // multi-hit debounce for Pinata Boss
      bowlingT: 0,        // > 0 when flung by open palm for Boom Bowling cluster strike!
      state: 'active',    // 'active' | 'prePop' | 'boomFlash' | 'microFreeze' | 'pinataClimax'
      stateT: 0,
      chainDelay: 0,
      chainOriginX: 0, chainOriginY: 0, chainOriginZ: 0,
      px: 0, py: 0, pz: 0,
      vx: 0, vy: 0, vz: 0,
      baseRadius: 0.13,
      radius: 0.13,
      targetY: 0,
      buoyancy: 0.25,
      gravity: 0,
      pitBallistic: false,
      colorHex: 0xff4769,
      r: 1, g: 0.28, b: 0.41,
      phase: Math.random() * Math.PI * 2,
      tiltX: 0, tiltZ: 0,
      sqNx: 0, sqNy: 1, sqNz: 0, sqAmt: 0,
      flash: 0,
      age: 0,
      boopCd: 0,
      popCause: 'poke',
      popDirX: 0, popDirY: 1, popDirZ: 0,
      popHandSide: null,
      strokeIdx: 0,
    });
  }

  const spatialHash = createSpatialHash(MAX_BALLOONS, 0.35, 512);
  const _col = new Color();
  const _mat = new Matrix4();
  const _pos = new Vector3();
  const _quat = new Quaternion();
  const _scale = new Vector3();
  const _up = new Vector3(0, 1, 0);
  const _tiltVec = new Vector3();

  let activeCount = 0;

  function findFreeSlot() {
    for (let i = 0; i < MAX_BALLOONS; i++) {
      if (!pool[i].active) return pool[i];
    }
    return null;
  }

  function spawn({
    x, y, z,
    vx = 0, vy = 0, vz = 0,
    radius = 0.13,
    colorHex = 0xff4769,
    boom = false,
    kind = null,
    pitBallistic = false,
    gravity = 0,
    targetY = 0,
  }) {
    const b = findFreeSlot();
    if (!b) return null;
    const resolvedKind = kind || (boom ? 'boom' : 'normal');
    b.active = true;
    b.kind = resolvedKind;
    b.boom = resolvedKind === 'boom';
    b.hp = resolvedKind === 'pinata' ? PINATA_HITS : 1;
    b.maxHp = b.hp;
    b.hitCd = 0;
    b.bowlingT = 0;
    b.state = 'active';
    b.stateT = 0;
    b.chainDelay = 0;
    b.px = x; b.py = y; b.pz = z;
    b.vx = vx; b.vy = vy; b.vz = vz;
    b.baseRadius = radius;
    b.radius = radius;
    b.targetY = targetY;
    b.buoyancy = (resolvedKind === 'boom' || resolvedKind === 'pinata') ? 0.18 : 0.24 + Math.random() * 0.16;
    b.gravity = gravity;
    b.pitBallistic = pitBallistic;
    b.colorHex = colorHex;
    _col.setHex(colorHex);
    b.r = _col.r; b.g = _col.g; b.b = _col.b;
    b.phase = Math.random() * Math.PI * 2;
    b.tiltX = 0; b.tiltZ = 0;
    b.sqNx = 0; b.sqNy = 1; b.sqNz = 0;
    b.sqAmt = z < 0.05 ? 0.35 : 0;
    b.flash = 0;
    b.age = 0;
    b.boopCd = 0;
    b.popCause = 'poke';
    b.popHandSide = null;
    b.strokeIdx = 0;
    return b;
  }

  function radialImpulse(cx, cy, cz, radius, strength, squashBoost = 0.22) {
    const r2 = radius * radius;
    spatialHash.query(cx, cy, cz, radius, id => {
      const nb = pool[id];
      if (!nb.active || nb.state !== 'active') return;
      const dx = nb.px - cx;
      const dy = nb.py - cy;
      const dz = nb.pz - cz;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < 1e-6 || d2 > r2) return;
      const d = Math.sqrt(d2);
      const k = 1 - d / radius;
      const invD = 1 / d;
      const nx = dx * invD, ny = dy * invD, nz = dz * invD;
      const push = strength * k * k;
      nb.vx += nx * push;
      nb.vy += ny * push + 0.15 * k;
      nb.vz += nz * push;
      if (squashBoost > 0 && k > 0.25) {
        nb.sqNx = nx; nb.sqNy = ny; nb.sqNz = nz;
        nb.sqAmt = Math.min(0.45, nb.sqAmt + squashBoost * k);
      }
    });
  }

  function scheduleBoomCascade(cx, cy, cz, shockR = BOOM_SHOCK_R) {
    const r2 = shockR * shockR;
    spatialHash.query(cx, cy, cz, shockR, id => {
      const nb = pool[id];
      if (!nb.active || nb.state !== 'active' || nb.chainDelay > 0 || nb.kind === 'pinata') return;
      const dx = nb.px - cx;
      const dy = nb.py - cy;
      const dz = nb.pz - cz;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > r2) return;
      const d = Math.sqrt(d2);
      const frac = d / shockR;
      if (frac < 0.78) {
        nb.chainDelay = 0.032 + frac * 0.14;
        nb.chainOriginX = cx; nb.chainOriginY = cy; nb.chainOriginZ = cz;
        nb.flash = 0.85;
      } else {
        const invD = 1 / Math.max(0.01, d);
        nb.vx += dx * invD * 2.4;
        nb.vy += dy * invD * 2.0 + 0.6;
        nb.vz += dz * invD * 2.4;
      }
    });
  }

  // Handle a strike against the 5-hit Golden Pinata Boss
  function hitPinata(b, dirX, dirY, dirZ, cause, side, onPinataHit) {
    if (b.hitCd > 0) return 'cooldown';
    b.hitCd = PINATA_HIT_CD;
    b.hp = Math.max(0, b.hp - 1);
    const hitsDone = b.maxHp - b.hp;
    // Swell +5% bigger and bounce slightly away on each hit so player can rapid-slap!
    b.radius = b.baseRadius * (1 + hitsDone * 0.055);
    b.sqNx = dirX; b.sqNy = dirY; b.sqNz = dirZ;
    b.sqAmt = 0.52;
    b.flash = 1.0;
    b.vx += dirX * 0.45;
    b.vy += dirY * 0.30 + 0.18;
    b.vz += dirZ * 0.35;
    b.popCause = cause;
    b.popDirX = dirX; b.popDirY = dirY; b.popDirZ = dirZ;
    b.popHandSide = side;

    if (b.hp <= 0) {
      b.state = 'pinataClimax';
      b.stateT = PINATA_CLIMAX_DUR; // 65 ms dramatic climax freeze before mega detonation!
      b.flash = 1.0;
      onPinataHit?.(b, hitsDone, b.maxHp, true);
      return 'pinataClimax';
    }
    radialImpulse(b.px, b.py, b.pz, 0.72, 1.35, 0.22);
    onPinataHit?.(b, hitsDone, b.maxHp, false);
    return 'pinataHit';
  }

  function triggerPokePop(b, nx, ny, nz, side, onPinataHit) {
    if (!b.active || b.state !== 'active') return false;
    if (b.kind === 'pinata') {
      const r = hitPinata(b, nx, ny, nz, 'poke', side, onPinataHit);
      return r !== 'cooldown';
    }
    if (b.kind === 'boom') {
      b.state = 'boomFlash';
      b.stateT = BOOM_FLASH_DUR;
      b.flash = 1.0;
      b.sqNx = nx; b.sqNy = ny; b.sqNz = nz;
      b.sqAmt = 0.32;
      b.popCause = 'poke';
      b.popDirX = nx; b.popDirY = ny; b.popDirZ = nz;
      b.popHandSide = side;
      return true;
    }
    b.state = 'prePop';
    b.stateT = PRE_POP_DUR;
    b.sqNx = nx; b.sqNy = ny; b.sqNz = nz;
    b.sqAmt = 0.68;
    b.flash = 0.95;
    b.popCause = 'poke';
    b.popDirX = nx; b.popDirY = ny; b.popDirZ = nz;
    b.popHandSide = side;
    return true;
  }

  function triggerRibbonSlice(b, dirX, dirY, dirZ, side, microFreeze = false, onPinataHit = null) {
    if (!b.active || b.state !== 'active') return false;
    if (b.kind === 'pinata') {
      return hitPinata(b, dirX, dirY, dirZ, 'ribbon', side, onPinataHit);
    }
    b.popCause = 'ribbon';
    b.popDirX = dirX; b.popDirY = dirY; b.popDirZ = dirZ;
    b.popHandSide = side;
    if (b.kind === 'boom') {
      b.state = 'boomFlash';
      b.stateT = BOOM_FLASH_DUR;
      b.flash = 1.0;
      b.sqAmt = 0;
      return 'boomFlash';
    }
    if (microFreeze) {
      b.state = 'microFreeze';
      b.stateT = MICRO_FREEZE_DUR;
      b.flash = 1.0;
      b.sqAmt = 0;
      return 'microFreeze';
    }
    return 'instant';
  }

  function clearAll() {
    for (let i = 0; i < MAX_BALLOONS; i++) {
      pool[i].active = false;
    }
    activeCount = 0;
    mesh.count = 0;
    strings.count = 0;
  }

  function update({
    dt, simDt = dt, time, eye, baseEyeY, floorY, bounds, furniture, pitPos,
    gentleDraft = false,
    onRupture,
    onBowlingStrike,
    onShadow,
  }) {
    sharedU.uTime.value = time;
    sharedU.uEyeW.value.copy(eye);
    sharedU.uFloorY.value = floorY;
    sharedU.uPitPos.value.set(pitPos.x, pitPos.y, pitPos.z);

    const zone = strikeZoneY(floorY, baseEyeY);
    const desiredCenterX = clamp(eye.x, bounds.xMin + 0.55, bounds.xMax - 0.55);
    const desiredCenterZ = clamp(eye.z - 0.68, 0.42, Math.max(0.95, bounds.zMax - 0.55));

    spatialHash.clear();
    for (let i = 0; i < MAX_BALLOONS; i++) {
      const b = pool[i];
      if (!b.active) continue;
      spatialHash.insert(i, b.px, b.py, b.pz);
    }

    let count = 0;
    const matArr = mesh.instanceMatrix.array;
    const colArr = mesh.instanceColor.array;
    const strMatArr = strings.instanceMatrix.array;

    for (let i = 0; i < MAX_BALLOONS; i++) {
      const b = pool[i];
      if (!b.active) continue;
      // Pre-rupture/hit debounce/climax timers run at crisp realDt; flight/physics use simDt (Slow-Mo!)
      b.age += simDt;
      if (b.boopCd > 0) b.boopCd -= dt;
      if (b.hitCd > 0) b.hitCd -= dt;
      if (b.bowlingT > 0) b.bowlingT = Math.max(0, b.bowlingT - dt);

      if (b.state === 'active' && b.chainDelay > 0) {
        b.chainDelay -= dt;
        b.flash = Math.min(1, b.flash + dt * 5);
        if (b.chainDelay <= 0) {
          b.chainDelay = 0;
          const dx = b.px - b.chainOriginX;
          const dy = b.py - b.chainOriginY;
          const dz = b.pz - b.chainOriginZ;
          const l = Math.hypot(dx, dy, dz) || 1;
          b.popCause = 'chain';
          b.popDirX = dx / l; b.popDirY = dy / l; b.popDirZ = dz / l;
          if (b.kind === 'boom') {
            b.state = 'boomFlash';
            b.stateT = BOOM_FLASH_DUR * 0.75;
            b.flash = 1.0;
          } else {
            b.active = false;
            onRupture?.(b);
            continue;
          }
        }
      }

      if (
        b.state === 'prePop' ||
        b.state === 'boomFlash' ||
        b.state === 'microFreeze' ||
        b.state === 'pinataClimax'
      ) {
        b.stateT -= dt;
        if (b.state === 'boomFlash' || b.state === 'pinataClimax') {
          b.flash = 1.0;
          b.sqAmt = 0.28 + 0.16 * Math.sin(time * 95);
        }
        if (b.stateT <= 0) {
          b.active = false;
          if (b.kind === 'pinata') {
            radialImpulse(b.px, b.py, b.pz, BOOM_SHOCK_R * 1.35, 3.8, 0.40);
            scheduleBoomCascade(b.px, b.py, b.pz, BOOM_SHOCK_R * 1.28);
          } else if (b.kind === 'boom') {
            radialImpulse(b.px, b.py, b.pz, BOOM_SHOCK_R, 3.2, 0.35);
            scheduleBoomCascade(b.px, b.py, b.pz, BOOM_SHOCK_R);
          } else if (b.popCause === 'poke') {
            radialImpulse(b.px, b.py, b.pz, POP_SHOCK_R, 1.95, 0.26);
          }
          onRupture?.(b);
          continue;
        }
      } else {
        const r = b.radius;
        if (b.pitBallistic) {
          b.vy -= b.gravity * simDt;
          if (b.vy < 0.22 && b.py >= zone.low - 0.12) {
            b.pitBallistic = false;
            b.gravity = 0;
            b.targetY = clamp(b.py, zone.low, zone.high);
          }
        } else {
          const target = clamp(b.targetY || zone.mid, zone.low, zone.high);
          const dy = target - b.py;
          b.vy += (dy * 1.15 + Math.sin(time * 1.35 + b.phase) * 0.22) * simDt;

          const dxC = desiredCenterX - b.px;
          const dzC = desiredCenterZ - b.pz;
          const distXZ = Math.hypot(dxC, dzC);
          const pullK = b.kind === 'pinata' ? 0.85 : (gentleDraft ? 0.62 : (distXZ > 1.05 ? 0.34 : 0.08));
          b.vx += dxC * pullK * simDt + Math.cos(time * 0.9 + b.phase) * 0.16 * simDt;
          b.vz += dzC * pullK * simDt + Math.sin(time * 1.1 + b.phase * 1.3) * 0.14 * simDt;

          // Bowling Boom Balloons keep low drag while soaring toward a cluster!
          const dragRate = b.bowlingT > 0 ? 0.45 : ((b.kind === 'boom' || b.kind === 'pinata') ? 1.55 : 1.95);
          const drag = Math.exp(-dragRate * simDt);
          b.vx *= drag;
          b.vy *= drag;
          b.vz *= drag;
        }

        if (b.pz < 0.06 && !b.pitBallistic) {
          b.vz += 1.45 * simDt;
          if (b.pz > -0.14 && b.pz < 0.10) {
            b.sqNx = 0; b.sqNy = 1; b.sqNz = 0;
            b.sqAmt = Math.max(b.sqAmt, (b.boom || b.kind === 'pinata' ? 0.36 : 0.20) * (1 - Math.abs(b.pz) / 0.14));
          }
        }

        // Open-Palm Boom Bowling Strike check: fast-flung Boom slams into >= 2 clustered balloons -> DETONATE!
        if (b.kind === 'boom' && b.bowlingT > 0) {
          const spd = Math.hypot(b.vx, b.vy, b.vz);
          if (spd >= BOWLING_MIN_SPEED) {
            let nearbyCluster = 0;
            let touchedOne = false;
            const checkR = b.radius + 0.36;
            const checkR2 = checkR * checkR;
            spatialHash.query(b.px, b.py, b.pz, checkR, otherId => {
              if (otherId === i) return;
              const o = pool[otherId];
              if (!o.active || o.state !== 'active') return;
              const dx = b.px - o.px, dy = b.py - o.py, dz = b.pz - o.pz;
              const d2 = dx * dx + dy * dy + dz * dz;
              if (d2 < checkR2) {
                nearbyCluster++;
                const touchR = b.radius + o.radius + 0.03;
                if (d2 < touchR * touchR) touchedOne = true;
              }
            });
            if (touchedOne && nearbyCluster >= BOWLING_MIN_NEIGHBORS) {
              b.bowlingT = 0;
              b.state = 'boomFlash';
              b.stateT = BOOM_FLASH_DUR * 0.7;
              b.flash = 1.0;
              b.popCause = 'poke';
              onBowlingStrike?.(b);
            }
          }
        }

        // Soft-body balloon-to-balloon collisions via 3D spatial hash
        const queryR = r * 2.55;
        spatialHash.query(b.px, b.py, b.pz, queryR, otherId => {
          if (otherId <= i) return;
          const o = pool[otherId];
          if (!o.active || o.state !== 'active') return;
          const dx = b.px - o.px;
          const dy = b.py - o.py;
          const dz = b.pz - o.pz;
          const minDist = r + o.radius;
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 >= minDist * minDist || d2 < 1e-8) return;
          const d = Math.sqrt(d2);
          const overlap = minDist - d;
          const invD = 1 / d;
          const nx = dx * invD, ny = dy * invD, nz = dz * invD;
          const push = overlap * 5.2 * simDt;
          const bMass = (b.boom || b.kind === 'pinata') ? 1.9 : 1.0;
          const oMass = (o.boom || o.kind === 'pinata') ? 1.9 : 1.0;
          const sumM = bMass + oMass;
          const bShare = oMass / sumM;
          const oShare = bMass / sumM;
          b.vx += nx * push * bShare; b.vy += ny * push * bShare; b.vz += nz * push * bShare;
          o.vx -= nx * push * oShare; o.vy -= ny * push * oShare; o.vz -= nz * push * oShare;
          const sep = overlap * 0.22;
          b.px += nx * sep * bShare; b.py += ny * sep * bShare; b.pz += nz * sep * bShare;
          o.px -= nx * sep * oShare; o.py -= ny * sep * oShare; o.pz -= nz * sep * oShare;
          if (overlap > 0.015) {
            const sq = Math.min(0.28, overlap * 3.0);
            if (sq > b.sqAmt) { b.sqNx = nx; b.sqNy = ny; b.sqNz = nz; b.sqAmt = sq; }
            if (sq > o.sqAmt) { o.sqNx = -nx; o.sqNy = -ny; o.sqNz = -nz; o.sqAmt = sq; }
          }
        });

        // Personal-space head bubble repulsion (0.58 m)
        {
          const hdx = b.px - eye.x;
          const hdy = b.py - eye.y;
          const hdz = b.pz - eye.z;
          const hd2 = hdx * hdx + hdy * hdy + hdz * hdz;
          const minH = HEAD_BUBBLE_R + r * 0.65;
          if (hd2 < minH * minH && hd2 > 1e-6) {
            const hd = Math.sqrt(hd2);
            const pen = minH - hd;
            const invH = 1 / hd;
            const nx = hdx * invH, ny = hdy * invH, nz = hdz * invH;
            b.vx += nx * (1.8 + pen * 5.0) * simDt;
            b.vy += ny * (1.2 + pen * 3.5) * simDt;
            b.vz += nz * (1.8 + pen * 5.0) * simDt;
            b.px += nx * pen * 0.25;
            b.py += ny * pen * 0.18;
            b.pz += nz * pen * 0.25;
          }
        }

        // Integrate position using Slow-Mo scaled simDt
        b.px += b.vx * simDt;
        b.py += b.vy * simDt;
        b.pz += b.vz * simDt;

        // Gentle furniture AABB deflection
        for (let fi = 0; fi < furniture.length; fi++) {
          const f = furniture[fi];
          const cx = clamp(b.px, f.min[0], f.max[0]);
          const cy = clamp(b.py, f.min[1], f.max[1]);
          const cz = clamp(b.pz, f.min[2], f.max[2]);
          const dx = b.px - cx, dy = b.py - cy, dz = b.pz - cz;
          const d2 = dx * dx + dy * dy + dz * dz;
          const padR = r * 1.04;
          if (d2 < padR * padR) {
            if (d2 > 1e-6) {
              const d = Math.sqrt(d2);
              const invD = 1 / d;
              const nx = dx * invD, ny = dy * invD, nz = dz * invD;
              const pen = padR - d;
              b.px += nx * pen; b.py += ny * pen; b.pz += nz * pen;
              const vn = b.vx * nx + b.vy * ny + b.vz * nz;
              if (vn < 0) {
                b.vx -= 1.45 * vn * nx;
                b.vy -= 1.45 * vn * ny;
                b.vz -= 1.45 * vn * nz;
              }
            } else {
              b.py = f.max[1] + padR;
              b.vy = Math.abs(b.vy) * 0.55 + 0.15;
            }
          }
        }

        // Sealed Room Containment
        if (b.pz > 0.04) {
          if (b.px < bounds.xMin + r) { b.px = bounds.xMin + r; b.vx = Math.abs(b.vx) * 0.65 + 0.12; }
          if (b.px > bounds.xMax - r) { b.px = bounds.xMax - r; b.vx = -Math.abs(b.vx) * 0.65 - 0.12; }
          if (b.pz > bounds.zMax - r) { b.pz = bounds.zMax - r; b.vz = -Math.abs(b.vz) * 0.65 - 0.12; }
          if (b.pz < bounds.zMin + r && b.age > 0.75) { b.pz = bounds.zMin + r; b.vz = Math.abs(b.vz) * 0.65 + 0.10; }
        }
        if (!b.pitBallistic) {
          const minFloor = bounds.yMin + r * 1.25;
          const maxCeil = bounds.yMax - r * 1.1;
          if (b.py < minFloor) { b.py = minFloor; b.vy = Math.abs(b.vy) * 0.60 + 0.16; }
          if (b.py > maxCeil) { b.py = maxCeil; b.vy = -Math.abs(b.vy) * 0.55 - 0.12; }
        } else if (b.py > bounds.yMax - r) {
          b.py = bounds.yMax - r;
          b.vy = -Math.abs(b.vy) * 0.45;
          b.pitBallistic = false;
          b.gravity = 0;
        }

        b.sqAmt *= Math.exp(-11.0 * dt);
        b.flash *= Math.exp(-9.0 * dt);
      }

      const targetTiltX = clamp(-b.vz * 0.24, -0.35, 0.35) + Math.sin(time * 1.9 + b.phase) * 0.06;
      const targetTiltZ = clamp(b.vx * 0.24, -0.35, 0.35) + Math.cos(time * 1.6 + b.phase) * 0.06;
      const tiltK = Math.min(1, dt * 8);
      b.tiltX += (targetTiltX - b.tiltX) * tiltK;
      b.tiltZ += (targetTiltZ - b.tiltZ) * tiltK;

      _tiltVec.set(Math.sin(b.tiltZ), Math.cos(b.tiltX) * Math.cos(b.tiltZ), Math.sin(b.tiltX)).normalize();
      _quat.setFromUnitVectors(_up, _tiltVec);

      const rx = b.radius;
      _pos.set(b.px, b.py, b.pz);
      _scale.set(rx, rx * 1.04, rx);
      _mat.compose(_pos, _quat, _scale);
      _mat.toArray(matArr, count * 16);

      const c3 = count * 3;
      colArr[c3] = b.r; colArr[c3 + 1] = b.g; colArr[c3 + 2] = b.b;

      const c4 = count * 4;
      squashArr[c4] = b.sqNx;
      squashArr[c4 + 1] = b.sqNy;
      squashArr[c4 + 2] = b.sqNz;
      squashArr[c4 + 3] = b.sqAmt;

      let charge = 0;
      if (b.kind === 'pinata') {
        charge = (b.maxHp - b.hp) / Math.max(1, b.maxHp - 1);
      } else if (b.kind === 'boom' && b.bowlingT > 0) {
        charge = Math.min(1, b.bowlingT / 0.8);
      }
      metaArr[c4] = KIND_ID[b.kind] ?? 0;
      metaArr[c4 + 1] = b.flash;
      metaArr[c4 + 2] = b.phase;
      metaArr[c4 + 3] = charge;

      const knotY = b.py - b.radius * 1.15;
      _pos.set(b.px, knotY, b.pz);
      _quat.identity();
      _scale.setScalar((b.boom || b.kind === 'pinata') ? 1.28 : 0.92);
      _mat.compose(_pos, _quat, _scale);
      _mat.toArray(strMatArr, count * 16);

      stringArr[c4] = b.vx;
      stringArr[c4 + 1] = b.vy;
      stringArr[c4 + 2] = b.vz;
      stringArr[c4 + 3] = b.phase;

      if (b.py > floorY + 0.04 && b.pz > 0.02) {
        onShadow?.(b.px, b.py, b.pz, b.radius);
      }

      count++;
    }

    activeCount = count;
    mesh.count = count;
    strings.count = count;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
    squashAttr.needsUpdate = true;
    metaAttr.needsUpdate = true;
    strings.instanceMatrix.needsUpdate = true;
    stringAttr.needsUpdate = true;
  }

  return {
    pool,
    mesh,
    strings,
    spatialHash,
    warmMaterials: [balloonMat, stringMat],
    get activeCount() { return activeCount; },
    get balloonTris() { return (balloonGeo.index ? balloonGeo.index.count : balloonGeo.attributes.position.count) / 3; },
    setWallHalf(hw, hh) { sharedU.uWallHalf.value.set(hw, hh); },
    setPitRadius(r) { sharedU.uPitR.value = r; },
    spawn,
    radialImpulse,
    triggerPokePop,
    triggerRibbonSlice,
    scheduleBoomCascade,
    // Two-Hand Clap Smash: pops all balloons within 0.56 m, double-hits Pinata, blasts neighbors!
    clapSmash(cx, cy, cz, onRupture, onPinataHit) {
      const popR = 0.56;
      const popR2 = popR * popR;
      let popped = 0;
      spatialHash.query(cx, cy, cz, popR, id => {
        const b = pool[id];
        if (!b.active || b.state !== 'active') return;
        const dx = b.px - cx, dy = b.py - cy, dz = b.pz - cz;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > popR2) return;
        const l = Math.sqrt(d2) || 1;
        const nx = dx / l, ny = dy / l, nz = dz / l;
        if (b.kind === 'pinata') {
          // Double heavy clap impact on the Golden Pinata Boss!
          b.hitCd = 0;
          b.hp = Math.max(1, b.hp - 1);
          hitPinata(b, nx, ny, nz, 'poke', 'clap', onPinataHit);
          popped++;
        } else if (b.kind === 'boom') {
          b.state = 'boomFlash';
          b.stateT = BOOM_FLASH_DUR * 0.65;
          b.flash = 1.0;
          b.popCause = 'poke';
          b.popDirX = nx; b.popDirY = ny; b.popDirZ = nz;
          popped++;
        } else {
          b.active = false;
          b.popCause = 'poke';
          b.popDirX = nx; b.popDirY = ny; b.popDirZ = nz;
          onRupture?.(b);
          popped++;
        }
      });
      radialImpulse(cx, cy, cz, 0.98, 2.8, 0.34);
      return popped;
    },
    clearAll,
    update,
    // Slow open palm air wake (0.55 m radius): push, juggle, herd, AND bat/fling Boom Balloons!
    applyPalmWake(hx, hy, hz, vx, vy, vz, dt, onBoop, onBowlingLaunch) {
      const r2 = PALM_WAKE_R * PALM_WAKE_R;
      const handSpd = Math.hypot(vx, vy, vz);
      spatialHash.query(hx, hy, hz, PALM_WAKE_R, id => {
        const b = pool[id];
        if (!b.active || b.state !== 'active') return;
        const dx = b.px - hx;
        const dy = b.py - hy;
        const dz = b.pz - hz;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= r2 || d2 < 1e-6) return;
        const d = Math.sqrt(d2);
        const invD = 1 / d;
        const nx = dx * invD, ny = dy * invD, nz = dz * invD;
        const k = 1 - d / PALM_WAKE_R;
        const force = (1.6 + handSpd * 2.2) * k * k * dt;
        b.vx += (nx * 0.72 + vx * 0.45) * force;
        b.vy += (ny * 0.72 + vy * 0.45 + 0.12) * force;
        b.vz += (nz * 0.72 + vz * 0.45) * force;

        const touchD = b.radius + 0.088;
        if (d < touchD) {
          const pen = touchD - d;
          b.px += nx * pen * 0.62;
          b.py += ny * pen * 0.62;
          b.pz += nz * pen * 0.62;
          if (b.kind === 'boom' && handSpd >= 0.35) {
            // Open-Palm Boom Bowling: crisp boosted elastic fling into balloon clusters!
            const boost = 1.65;
            b.vx = nx * 1.15 + vx * boost;
            b.vy = ny * 0.75 + vy * boost + 0.22;
            b.vz = nz * 1.15 + vz * boost;
            const newlyArmed = b.bowlingT <= 0.15;
            b.bowlingT = BOWLING_DUR;
            b.sqNx = nx; b.sqNy = ny; b.sqNz = nz;
            b.sqAmt = 0.42;
            if (newlyArmed) onBowlingLaunch?.(b);
          } else {
            b.vx += nx * 0.42 + vx * 0.55;
            b.vy += ny * 0.42 + vy * 0.55 + 0.14;
            b.vz += nz * 0.42 + vz * 0.55;
            b.sqNx = nx; b.sqNy = ny; b.sqNz = nz;
            b.sqAmt = Math.max(b.sqAmt, 0.36);
            if (b.boopCd <= 0) {
              b.boopCd = 0.24;
              onBoop?.(b);
            }
          }
        }
      });
    },
    dispose() {
      mesh.removeFromParent();
      strings.removeFromParent();
      balloonGeo.dispose();
      stringGeo.dispose();
      balloonMat.dispose();
      stringMat.dispose();
    },
  };
}
