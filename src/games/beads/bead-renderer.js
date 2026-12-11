// Single-draw-call WebGL2 (GLSL3) GPU renderer for all 14,000 mixed-size crystal & chrome beads.
// - 1 InstancedBufferGeometry camera-facing billboard quad in unclipped room-space `free`.
// - Offloads sleeping wall-bead breathing directly to the vertex shader (zero CPU cost at rest).
// - Samples PlayWall's built-in IWSDK `room` IBLTexture (`world.scene.environment` PMREM CubeUV)
//   for authentic multi-directional room highlights on both crystal glass and mirror chrome beads.
// - Samples IWSDK `DepthSensingSystem` stereo depth texture array (`sampler2DArray` + `VIEW_ID`)
//   for pixel-perfect real-furniture occlusion EVERYWHERE EXCEPT inside tracked hand-exclusion
//   spheres — so beads roll behind real chair legs, plants, and sofas while still visually
//   burying and coating your real bare hands (NO DepthOccludable / NO hand cutout!).

import {
  InstancedBufferGeometry, BufferAttribute, InstancedBufferAttribute,
  ShaderMaterial, Mesh, Vector2, Vector3, Vector4, DynamicDrawUsage,
  GLSL3, DataTexture, DataArrayTexture, RedFormat, RGBAFormat, UnsignedByteType,
  CubeUVReflectionMapping,
} from '@iwsdk/core';
import { PALETTES } from './palettes.js';

const VERTEX_SHADER = /* glsl */ `
  in vec3 aPos;
  in vec4 aStatic; // x = radius, y = colorMix, z = metalMix (0 glass .. 1 chrome), w = depthAO (0..1)
  in vec3 aDyn;    // x = exciteShimmer (0..1), y = scaleAlpha (0..1), z = sleepPhase (0 awake, >0 GPU breath)

  uniform float uTime;

  out vec2 vUv;
  out float vColorMix;
  out float vMetal;
  out float vDepthAO;
  out float vExcite;
  out float vAlpha;
  out float vViewDepth;
  out vec3 vWorldPos;
  flat out vec3 vV2W0;
  flat out vec3 vV2W1;
  flat out vec3 vV2W2;

  void main() {
    vUv = position.xy;
    vColorMix = aStatic.y;
    vMetal = aStatic.z;
    vDepthAO = aStatic.w;
    vExcite = aDyn.x;
    vAlpha = aDyn.y;

    vec3 p = aPos;
    // Zero-CPU GPU breathing wave for sleeping wall beads (aDyn.z > 0 encodes deterministic phase)
    if (aDyn.z > 0.0) {
      float ph = aDyn.z;
      p.z += sin(uTime * 1.25 + ph + p.x * 3.1) * 0.0085;
      p.y += cos(uTime * 0.95 + ph * 1.3) * 0.0038;
    }

    vec4 worldPos = modelMatrix * vec4(p, 1.0);
    vWorldPos = worldPos.xyz;

    // View-to-world orthonormal rotation basis (transpose of upper 3x3 viewMatrix, stereo-accurate)
    vV2W0 = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vV2W1 = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    vV2W2 = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);

    vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
    vViewDepth = -mvPos.z;

    float rad = aStatic.x * aDyn.y;
    // Stereo-accurate camera-facing billboard expansion in view space
    mvPos.xy += position.xy * rad;
    gl_Position = projectionMatrix * mvPos;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  precision highp float;
  precision highp sampler2DArray;

  #ifndef VIEW_ID
  #define VIEW_ID 0
  #endif

  uniform vec3 uPalA0;
  uniform vec3 uPalA1;
  uniform vec3 uPalA2;
  uniform vec3 uPalA3;
  uniform vec3 uPalB0;
  uniform vec3 uPalB1;
  uniform vec3 uPalB2;
  uniform vec3 uPalB3;
  uniform vec3 uMetalA;
  uniform vec3 uMetalB;
  uniform float uPalMix;
  uniform float uIridescence;
  uniform float uCaustic;
  uniform float uTime;

  // Built-in IWSDK Room IBLTexture (PMREM CubeUV)
  uniform sampler2D uEnvMap;
  uniform float uHasEnvMap;
  uniform vec2 uEnvTexelSize;
  uniform float uEnvMaxMip;

  // Hand-safe IWSDK DepthSensingSystem real-room occlusion (skips around palm + fingertip capsules!)
  uniform sampler2DArray uXRDepthTextureArray;
  uniform float uDepthEnabled;
  uniform float uIsGPUDepth;
  uniform float uRawValueToMeters;
  uniform float uDepthNear;
  uniform vec2 uViewportSize;
  uniform vec4 uHand0Palm; // xyz = world palm, w = exclusion radius (0 if inactive)
  uniform vec4 uHand0Tips; // xyz = world 5-fingertip centroid, w = exclusion radius
  uniform vec4 uHand1Palm;
  uniform vec4 uHand1Tips;

  in vec2 vUv;
  in float vColorMix;
  in float vMetal;
  in float vDepthAO;
  in float vExcite;
  in float vAlpha;
  in float vViewDepth;
  in vec3 vWorldPos;
  flat in vec3 vV2W0;
  flat in vec3 vV2W1;
  flat in vec3 vV2W2;

  out vec4 fragColor;

  vec3 sampleRamp(vec3 c0, vec3 c1, vec3 c2, vec3 c3, float t) {
    float s = clamp(t, 0.0, 1.0) * 3.0;
    vec3 ab = mix(c0, c1, clamp(s, 0.0, 1.0));
    vec3 bc = mix(c1, c2, clamp(s - 1.0, 0.0, 1.0));
    vec3 cd = mix(c2, c3, clamp(s - 2.0, 0.0, 1.0));
    return s < 1.0 ? ab : (s < 2.0 ? bc : cd);
  }

  // Exact Three.js PMREM CubeUV face & UV sampler (1 single texture fetch per bead)
  float getCubeFace(vec3 dir) {
    vec3 a = abs(dir);
    if (a.x > a.z) {
      return a.x > a.y ? (dir.x > 0.0 ? 0.0 : 3.0) : (dir.y > 0.0 ? 1.0 : 4.0);
    }
    return a.z > a.y ? (dir.z > 0.0 ? 2.0 : 5.0) : (dir.y > 0.0 ? 1.0 : 4.0);
  }

  vec2 getCubeUV(vec3 dir, float face) {
    vec2 uv;
    if (face == 0.0) uv = vec2(dir.z, dir.y) / abs(dir.x);
    else if (face == 1.0) uv = vec2(-dir.x, -dir.z) / abs(dir.y);
    else if (face == 2.0) uv = vec2(-dir.x, dir.y) / abs(dir.z);
    else if (face == 3.0) uv = vec2(-dir.z, dir.y) / abs(dir.x);
    else if (face == 4.0) uv = vec2(-dir.x, dir.z) / abs(dir.y);
    else uv = vec2(dir.x, dir.y) / abs(dir.z);
    return 0.5 * (uv + 1.0);
  }

  vec3 sampleRoomCubeUV(sampler2D envMap, vec3 dir, float mipInt) {
    float face = getCubeFace(dir);
    float clampedMip = max(mipInt, 4.0);
    float filterInt = max(4.0 - mipInt, 0.0);
    float faceSize = exp2(clampedMip);
    vec2 uv = getCubeUV(dir, face) * (faceSize - 2.0) + 1.0;
    if (face > 2.0) {
      uv.y += faceSize;
      face -= 3.0;
    }
    uv.x += face * faceSize + filterInt * 48.0;
    uv.y += 4.0 * (exp2(uEnvMaxMip) - faceSize);
    uv *= uEnvTexelSize;
    return texture(envMap, uv).rgb;
  }

  float readXRDepthMeters(vec2 depthUV) {
    float raw = texture(uXRDepthTextureArray, vec3(depthUV.x, depthUV.y, float(VIEW_ID))).r;
    if (uIsGPUDepth > 0.5) {
      return uRawValueToMeters * uDepthNear / max(1e-5, 1.0 - raw);
    }
    return raw * uRawValueToMeters;
  }

  void main() {
    float r2 = dot(vUv, vUv);
    if (r2 > 1.0 || vAlpha < 0.02) discard;

    // ---- Hand-Safe Real-Room Depth Occlusion ----
    // Occludes beads cleanly behind real chair legs, plants, pillows & furniture while
    // EXEMPTING anatomical 2-sphere palm + fingertip envelopes so wide-splayed fingers still
    // disappear inside the bead cushion and stay coated in Magic Dip!
    if (uDepthEnabled > 0.5) {
      bool inHandZone = false;
      if (uHand0Palm.w > 0.0) {
        vec3 dp0 = vWorldPos - uHand0Palm.xyz;
        vec3 dt0 = vWorldPos - uHand0Tips.xyz;
        float r0sq = uHand0Palm.w * uHand0Palm.w;
        float rt0sq = uHand0Tips.w * uHand0Tips.w;
        if (dot(dp0, dp0) < r0sq || dot(dt0, dt0) < rt0sq) inHandZone = true;
      }
      if (!inHandZone && uHand1Palm.w > 0.0) {
        vec3 dp1 = vWorldPos - uHand1Palm.xyz;
        vec3 dt1 = vWorldPos - uHand1Tips.xyz;
        float r1sq = uHand1Palm.w * uHand1Palm.w;
        float rt1sq = uHand1Tips.w * uHand1Tips.w;
        if (dot(dp1, dp1) < r1sq || dot(dt1, dt1) < rt1sq) inHandZone = true;
      }
      if (!inHandZone) {
        vec2 screenUV = gl_FragCoord.xy / max(uViewportSize, vec2(1.0));
        vec2 depthUV = uIsGPUDepth > 0.5 ? screenUV : vec2(screenUV.x, 1.0 - screenUV.y);
        float realDepth = readXRDepthMeters(depthUV);
        if (realDepth > 0.08 && realDepth < 12.0 && vViewDepth > realDepth + 0.025) {
          discard;
        }
      }
    }

    // Analytical 3D hemisphere normal in view space
    float nz = sqrt(max(0.0, 1.0 - r2));
    vec3 N = vec3(vUv.x, vUv.y, nz);
    vec3 V = vec3(0.0, 0.0, 1.0);
    vec3 R = reflect(-V, N); // View-space reflection vector

    // World-space reflection vector for sampling IWSDK's built-in Room IBLTexture
    vec3 Rw = normalize(vV2W0 * R.x + vV2W1 * R.y + vV2W2 * R.z);

    // Smooth 0.6 s palette crossfade + touch-excitation hue shift wake
    float mixIdx = fract(vColorMix + vExcite * 0.22);
    vec3 colA = sampleRamp(uPalA0, uPalA1, uPalA2, uPalA3, mixIdx);
    vec3 colB = sampleRamp(uPalB0, uPalB1, uPalB2, uPalB3, mixIdx);
    vec3 baseCol = mix(colA, colB, uPalMix);
    vec3 metalTint = mix(uMetalA, uMetalB, uPalMix);

    // Volumetric 3D depth AO (deep back beads look rich & dark; protruding front beads shine)
    float depthShade = mix(0.56, 1.04, clamp(vDepthAO + vExcite * 0.35, 0.0, 1.0));

    // Studio key & cool room bounce lights
    vec3 L1 = normalize(vec3(0.36, 0.62, 0.70));
    vec3 L2 = normalize(vec3(-0.58, -0.34, 0.74));
    vec3 H1 = normalize(L1 + V);
    vec3 H2 = normalize(L2 + V);

    // Crisp rectangular studio window softbox reflections on the glass/chrome dome
    float win1 = smoothstep(0.76, 0.91, dot(R, normalize(vec3(0.34, 0.56, 0.75))))
               * smoothstep(0.20, 0.55, R.y);
    float win2 = smoothstep(0.84, 0.95, dot(R, normalize(vec3(-0.52, 0.32, 0.79))));
    float windowRefl = win1 * 0.92 + win2 * 0.45;

    float fres = pow(1.0 - nz, 2.35);

    // Sample PlayWall's built-in IWSDK Room IBLTexture (1 crisp lookup when available)
    vec3 roomIBL = vec3(0.0);
    if (uHasEnvMap > 0.5) {
      // Slightly sharper mip for mirror chrome, softly glossy mip for crystal glass
      float mipPick = mix(max(4.0, uEnvMaxMip - 1.0), uEnvMaxMip, vMetal);
      roomIBL = sampleRoomCubeUV(uEnvMap, Rw, mipPick);
    }

    // Prismatic opal / oil-slick Fresnel iridescence amplified by touch excitation
    float phase = vColorMix * 6.2831 + (1.0 - nz) * 3.8 + uTime * 0.5 + vExcite * 2.4;
    vec3 iridHue = 0.54 + 0.46 * cos(phase + vec3(0.0, 2.094, 4.188));

    // ---- Branch 1: Crystal Liquid-Glass Bead ----
    float diff1 = clamp((dot(N, L1) + 0.22) / 1.22, 0.0, 1.0);
    float diff2 = clamp((dot(N, L2) + 0.20) / 1.20, 0.0, 1.0);
    float hemi = 0.48 + 0.52 * N.y;

    // Inverted internal refraction caustic crescent pooling light inside the bottom-opposite rim!
    vec3 causticDir = normalize(vec3(-0.34, -0.62, 0.70));
    float causticArc = pow(max(dot(N, causticDir), 0.0), 3.6) * smoothstep(0.18, 0.85, r2);
    vec3 causticCol = (baseCol * 1.45 + vec3(0.24, 0.26, 0.30)) * causticArc * uCaustic;

    float specGlass = pow(max(dot(N, H1), 0.0), 96.0) * 0.95 + pow(max(dot(N, H2), 0.0), 28.0) * 0.22;
    vec3 glassIBL = roomIBL * (0.20 + fres * 0.58) * uHasEnvMap;
    vec3 glassCol = baseCol * (0.20 * hemi + 0.62 * diff1 + 0.18 * diff2) * depthShade
                  + causticCol * (0.85 + vExcite * 0.45)
                  + glassIBL
                  + vec3(1.0, 0.99, 0.97) * (specGlass * 0.65 + windowRefl * 0.52)
                  + iridHue * fres * (uIridescence + vExcite * 0.32);

    // ---- Branch 2: Polished Mirror-Chrome / Molten Metal Bead ----
    float envY = R.y;
    vec3 skyEnv = mix(vec3(0.18, 0.22, 0.28), vec3(0.95, 0.97, 1.0), smoothstep(0.02, 0.58, envY));
    vec3 groundEnv = mix(vec3(0.06, 0.07, 0.10), baseCol * 0.65, smoothstep(-0.85, -0.05, envY));
    vec3 synthEnv = mix(groundEnv, skyEnv, smoothstep(-0.08, 0.10, envY));
    // Blend real IWSDK Room IBL reflections seamlessly into mirror-chrome beads
    vec3 envRefl = mix(synthEnv, roomIBL * 1.22 + synthEnv * 0.24, uHasEnvMap * 0.72);
    vec3 chromeTint = mix(metalTint, baseCol * 1.15, 0.38);
    float specMetal = pow(max(dot(N, H1), 0.0), 120.0) * 1.1;
    vec3 metalCol = envRefl * chromeTint * depthShade * 1.12
                  + chromeTint * (windowRefl * 0.76 + specMetal * 0.72)
                  + iridHue * fres * (0.24 + vExcite * 0.36);

    // Blend bead personality (crystal glass vs mirror chrome) + touch wake luminescence
    vec3 col = mix(glassCol, metalCol, vMetal);
    col += (baseCol * 0.35 + iridHue * 0.25) * (0.045 + vExcite * 0.34);

    // Crisp anti-aliased sphere edge polish (no fuzzy halo artifacts over passthrough)
    float edgePolish = mix(0.70, 1.0, smoothstep(1.0, 0.82, r2));
    col *= edgePolish;

    // Rich ACES-like gentle shoulder so highlights sparkle crisply without ugly flat clipping
    col = (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14);
    col = clamp(col, 0.0, 1.0);

    fragColor = vec4(col, 1.0);
  }
`;

export function createBeadRenderer(sim, parent) {
  const count = sim.count;

  // Base unit billboard quad (-1..+1)
  const geo = new InstancedBufferGeometry();
  const quadVerts = new Float32Array([
    -1, -1, 0,
     1, -1, 0,
     1,  1, 0,
    -1,  1, 0,
  ]);
  const quadIdx = new Uint16Array([0, 1, 2, 0, 2, 3]);
  geo.setAttribute('position', new BufferAttribute(quadVerts, 3));
  geo.setIndex(new BufferAttribute(quadIdx, 1));
  geo.instanceCount = count;

  // Zero-copy InstancedBufferAttributes directly backed by sim's typed arrays
  const posAttr = new InstancedBufferAttribute(sim.pos, 3);
  posAttr.setUsage(DynamicDrawUsage);

  // Static per-bead traits uploaded once (saves GPU bandwidth on Quest 3 every frame!)
  const staticAttr = new InstancedBufferAttribute(sim.staticData, 4);

  const dynAttr = new InstancedBufferAttribute(sim.dynData, 3);
  dynAttr.setUsage(DynamicDrawUsage);

  geo.setAttribute('aPos', posAttr);
  geo.setAttribute('aStatic', staticAttr);
  geo.setAttribute('aDyn', dynAttr);

  // Safe 1x1 fallback textures so WebGL2 never warns about unbound sampler units
  const dummyEnv = new DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1, RGBAFormat, UnsignedByteType);
  dummyEnv.needsUpdate = true;

  const dummyDepth = new DataArrayTexture(new Uint8Array([0, 0]), 1, 1, 2);
  dummyDepth.format = RedFormat;
  dummyDepth.type = UnsignedByteType;
  dummyDepth.needsUpdate = true;

  const p0 = PALETTES[0];
  const uniforms = {
    uPalA0: { value: new Vector3(...p0.stops[0]) },
    uPalA1: { value: new Vector3(...p0.stops[1]) },
    uPalA2: { value: new Vector3(...p0.stops[2]) },
    uPalA3: { value: new Vector3(...p0.stops[3]) },
    uPalB0: { value: new Vector3(...p0.stops[0]) },
    uPalB1: { value: new Vector3(...p0.stops[1]) },
    uPalB2: { value: new Vector3(...p0.stops[2]) },
    uPalB3: { value: new Vector3(...p0.stops[3]) },
    uMetalA: { value: new Vector3(...p0.metalTint) },
    uMetalB: { value: new Vector3(...p0.metalTint) },
    uPalMix: { value: 1.0 },
    uIridescence: { value: p0.iridescence },
    uCaustic: { value: p0.caustic },
    uTime: { value: 0 },

    // Built-in IWSDK Room IBLTexture
    uEnvMap: { value: dummyEnv },
    uHasEnvMap: { value: 0.0 },
    uEnvTexelSize: { value: new Vector2(1 / 768, 1 / 1024) },
    uEnvMaxMip: { value: 8.0 },

    // Hand-safe IWSDK DepthSensingSystem real-room occlusion (2-sphere palm + fingertip capsule)
    uXRDepthTextureArray: { value: dummyDepth },
    uDepthEnabled: { value: 0.0 },
    uIsGPUDepth: { value: 0.0 },
    uRawValueToMeters: { value: 0.001 },
    uDepthNear: { value: 0.0 },
    uViewportSize: { value: new Vector2(1, 1) },
    uHand0Palm: { value: new Vector4(0, 0, 0, 0) },
    uHand0Tips: { value: new Vector4(0, 0, 0, 0) },
    uHand1Palm: { value: new Vector4(0, 0, 0, 0) },
    uHand1Tips: { value: new Vector4(0, 0, 0, 0) },
  };

  const mat = new ShaderMaterial({
    glslVersion: GLSL3,
    uniforms,
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    depthTest: true,
    depthWrite: true,
    transparent: false,
    toneMapped: false,
  });

  const mesh = new Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1; // Draws after invisible scanned XRMesh furniture occluders (renderOrder -2)
  parent.add(mesh);

  // Track bound Room IBLTexture without re-computing CubeUV texel math every frame
  let lastEnvTex = null;
  function syncEnvironment(scene) {
    const env = scene?.environment ?? null;
    if (env === lastEnvTex) return;
    lastEnvTex = env;
    if (env && env.mapping === CubeUVReflectionMapping && env.image?.height) {
      const imageHeight = env.image.height;
      const maxMip = Math.max(4, Math.log2(imageHeight) - 2);
      const texelHeight = 1.0 / imageHeight;
      const texelWidth = 1.0 / (3.0 * Math.max(Math.pow(2, maxMip), 7 * 16));
      uniforms.uEnvMap.value = env;
      uniforms.uEnvTexelSize.value.set(texelWidth, texelHeight);
      uniforms.uEnvMaxMip.value = maxMip;
      uniforms.uHasEnvMap.value = 1.0;
    } else {
      uniforms.uEnvMap.value = dummyEnv;
      uniforms.uHasEnvMap.value = 0.0;
    }
  }

  // Per-frame zero-allocation sync with IWSDK DepthSensingSystem + tracked hand exclusion spheres
  function updateDepthOcclusion(depthTex, isGPU, rawToMeters, depthNear, vpWidth, vpHeight, hand0, hand1) {
    if (depthTex && vpWidth > 0 && vpHeight > 0 && rawToMeters > 0) {
      uniforms.uXRDepthTextureArray.value = depthTex;
      uniforms.uDepthEnabled.value = 1.0;
      uniforms.uIsGPUDepth.value = isGPU ? 1.0 : 0.0;
      uniforms.uRawValueToMeters.value = rawToMeters;
      uniforms.uDepthNear.value = depthNear;
      uniforms.uViewportSize.value.set(vpWidth, vpHeight);
    } else {
      uniforms.uXRDepthTextureArray.value = dummyDepth;
      uniforms.uDepthEnabled.value = 0.0;
    }

    if (hand0 && hand0.active) {
      // Snug anatomical 2-sphere capsule: 11.8 cm palm + 11.8 cm 5-fingertip centroid (~21 cm reach!)
      uniforms.uHand0Palm.value.set(hand0.worldPalmX, hand0.worldPalmY, hand0.worldPalmZ, 0.118);
      uniforms.uHand0Tips.value.set(hand0.worldTipX, hand0.worldTipY, hand0.worldTipZ, 0.118);
    } else {
      uniforms.uHand0Palm.value.w = 0.0;
      uniforms.uHand0Tips.value.w = 0.0;
    }
    if (hand1 && hand1.active) {
      uniforms.uHand1Palm.value.set(hand1.worldPalmX, hand1.worldPalmY, hand1.worldPalmZ, 0.118);
      uniforms.uHand1Tips.value.set(hand1.worldTipX, hand1.worldTipY, hand1.worldTipZ, 0.118);
    } else {
      uniforms.uHand1Palm.value.w = 0.0;
      uniforms.uHand1Tips.value.w = 0.0;
    }
  }

  // Palette 0.6 s smooth crossfade state
  let currentPaletteIdx = 0;
  let palBlend = 1.0;
  let fromIrid = p0.iridescence;
  let toIrid = p0.iridescence;
  let fromCaustic = p0.caustic;
  let toCaustic = p0.caustic;

  function setPalette(idx) {
    const nextIdx = ((idx % PALETTES.length) + PALETTES.length) % PALETTES.length;
    if (nextIdx === currentPaletteIdx && palBlend >= 1.0) return;

    const k = palBlend * palBlend * (3 - 2 * palBlend);
    uniforms.uPalA0.value.lerp(uniforms.uPalB0.value, k);
    uniforms.uPalA1.value.lerp(uniforms.uPalB1.value, k);
    uniforms.uPalA2.value.lerp(uniforms.uPalB2.value, k);
    uniforms.uPalA3.value.lerp(uniforms.uPalB3.value, k);
    uniforms.uMetalA.value.lerp(uniforms.uMetalB.value, k);
    fromIrid = fromIrid + (toIrid - fromIrid) * k;
    fromCaustic = fromCaustic + (toCaustic - fromCaustic) * k;

    const target = PALETTES[nextIdx];
    uniforms.uPalB0.value.set(...target.stops[0]);
    uniforms.uPalB1.value.set(...target.stops[1]);
    uniforms.uPalB2.value.set(...target.stops[2]);
    uniforms.uPalB3.value.set(...target.stops[3]);
    uniforms.uMetalB.value.set(...target.metalTint);
    toIrid = target.iridescence;
    toCaustic = target.caustic;

    currentPaletteIdx = nextIdx;
    palBlend = 0.0;
    uniforms.uPalMix.value = 0.0;
  }

  function update(dt, time) {
    uniforms.uTime.value = time;
    if (palBlend < 1.0) {
      palBlend = Math.min(1.0, palBlend + dt / 0.6);
      const k = palBlend * palBlend * (3 - 2 * palBlend);
      uniforms.uPalMix.value = k;
      uniforms.uIridescence.value = fromIrid + (toIrid - fromIrid) * k;
      uniforms.uCaustic.value = fromCaustic + (toCaustic - fromCaustic) * k;
    }
    posAttr.needsUpdate = true;
    dynAttr.needsUpdate = true;
  }

  function dispose() {
    uniforms.uEnvMap.value = dummyEnv;
    uniforms.uXRDepthTextureArray.value = dummyDepth;
    mesh.removeFromParent();
    geo.dispose();
    mat.dispose();
    dummyEnv.dispose();
    dummyDepth.dispose();
  }

  return {
    mesh,
    setPalette,
    syncEnvironment,
    updateDepthOcclusion,
    get paletteIndex() { return currentPaletteIdx; },
    update,
    dispose,
  };
}
