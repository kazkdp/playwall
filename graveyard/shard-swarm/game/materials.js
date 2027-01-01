// Crystal Rush Studio-Grade Procedural Materials, Shaders & Geometries (Quest 3 / IWSDK 1.2.0):
// - True 45-degree chamfered glass geometry (real specular bevel lips on panes & cube targets!)
// - Impact-Point 2D Voronoi Fracture Normal Perturbation Shader (cracks originate at exact hitU/hitV
//   and tilt per-shard surface normals so studio skylight reflections physically shatter!)
// - Dark-Chrome Kinetic Sphere with 4 Flush-Inlaid Neon Bands (single draw call, zero protrusion)
// - Tapered Kinetic Light Ribbon Trail shader with wall-crossing fragment clip
// - Zero-draw-call analytical dynamic point-light reflections for gallery walls, piers & floor
// Quest 3 Guardrails enforced: transmission: 0 everywhere, no Bloom/ShadowCatcher/Havok.
import {
  AlwaysStencilFunc,
  EqualStencilFunc,
  KeepStencilOp,
  ReplaceStencilOp,
  AdditiveBlending,
  BackSide,
  DoubleSide,
  BufferGeometry,
  Float32BufferAttribute,
  BoxGeometry,
  CylinderGeometry,
  PlaneGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  MeshPhysicalMaterial,
  ShaderMaterial,
  PMREMGenerator,
  Scene,
  Color,
  Vector2,
  Matrix4,
  Quaternion,
  Euler,
  Vector3,
} from '@iwsdk/core';

// Self-owned portal stencil bit 0x80 (128). Disjoint from PlayWall's 0x1f low bits & WINDOW_REF (64).
export const CRYSTAL_PORTAL_REF = 0x80;

export function enforcePortalMaskMaterial(mat, depthTest = false) {
  mat.colorWrite = false;
  mat.depthWrite = false;
  mat.depthTest = depthTest;
  mat.stencilWrite = true;
  mat.stencilRef = CRYSTAL_PORTAL_REF;
  mat.stencilWriteMask = CRYSTAL_PORTAL_REF;
  mat.stencilFuncMask = CRYSTAL_PORTAL_REF;
  mat.stencilFunc = AlwaysStencilFunc;
  mat.stencilFail = ReplaceStencilOp;
  mat.stencilZFail = ReplaceStencilOp;
  mat.stencilZPass = ReplaceStencilOp;
  return mat;
}

export function applyPortalStencil(mat) {
  mat.stencilWrite = true;
  mat.stencilRef = CRYSTAL_PORTAL_REF;
  mat.stencilWriteMask = 0x00;
  mat.stencilFuncMask = CRYSTAL_PORTAL_REF;
  mat.stencilFunc = EqualStencilFunc;
  mat.stencilFail = KeepStencilOp;
  mat.stencilZFail = KeepStencilOp;
  mat.stencilZPass = KeepStencilOp;
  return mat;
}

/**
 * Lightweight procedural gallery-skylight PMREM reflection map (zero external assets).
 * Renders a dark obsidian chamber with sharp overhead gallery light slits and studio softboxes
 * so beveled glass lips, cracked Voronoi facets, and dark-chrome banded balls gleam realistically.
 */
export function createStudioEnvMap(renderer) {
  if (!renderer) return { texture: null, dispose() {} };
  try {
    const pmrem = new PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();

    const studio = new Scene();
    const disposables = [];
    const addPanel = (w, h, d, x, y, z, hex, side = DoubleSide) => {
      const g = new BoxGeometry(w, h, d);
      const m = new MeshBasicMaterial({ color: hex, side });
      const mesh = new Mesh(g, m);
      mesh.position.set(x, y, z);
      studio.add(mesh);
      disposables.push(g, m);
    };

    // Deep obsidian studio chamber
    addPanel(14, 14, 14, 0, 0, 0, 0x05080f, BackSide);
    // Razor-sharp overhead architectural skylight slits (key specular wrap on 45° bevels)
    addPanel(9.5, 0.18, 0.85, 0, 5.6, -2.6, 0xfafdff);
    addPanel(9.5, 0.18, 0.85, 0, 5.6, 1.9, 0xd8f1ff);
    // Crisp side gallery cove strips
    addPanel(0.22, 5.2, 4.8, -5.8, 0.4, 0, 0x8ef5ff);
    addPanel(0.22, 5.2, 4.8, 5.8, 0.4, 0, 0xffa6d8);
    // Bright camera-side catch-lights for dark-chrome spheres & tumbling glass splinters
    addPanel(4.6, 1.8, 0.25, 0.9, 2.5, 5.8, 0xfff8eb);
    addPanel(2.4, 3.6, 0.25, -3.2, 1.2, 5.4, 0xcceeff);
    // Subtle dark slate floor bounce
    addPanel(6.5, 0.2, 6.5, 0, -5.6, 0, 0x132030);

    const rt = pmrem.fromScene(studio, 0.03);
    pmrem.dispose();
    for (const d of disposables) d.dispose();

    return {
      texture: rt.texture,
      dispose() {
        rt.dispose();
      },
    };
  } catch {
    return { texture: null, dispose() {} };
  }
}

/**
 * Injects 4 zero-draw-call analytical dynamic point lights (balls + shatter flashes)
 * into a MeshStandardMaterial (used on the static stepped gallery monolith piers).
 */
export function injectDynamicGalleryLights(mat, uDynPos, uDynCol, key = 'bays') {
  mat.customProgramCacheKey = () => `cr_dyn_lights_${key}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uDynPos = uDynPos;
    shader.uniforms.uDynCol = uDynCol;

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCrLocalPos;\nvarying vec3 vCrLocalNorm;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vCrLocalPos = position;
        vCrLocalNorm = normal;
        `,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec4 uDynPos[4];
        uniform vec3 uDynCol[4];
        varying vec3 vCrLocalPos;
        varying vec3 vCrLocalNorm;
        `,
      )
      .replace(
        '#include <dithering_fragment>',
        `
        vec3 crDynAdd = vec3(0.0);
        vec3 crLN = normalize(vCrLocalNorm);
        for (int i = 0; i < 4; i++) {
          float inten = uDynPos[i].w;
          if (inten > 0.005) {
            vec3 toL = uDynPos[i].xyz - vCrLocalPos;
            float d2 = dot(toL, toL) + 0.22;
            vec3 lDir = toL * inversesqrt(d2);
            float ndl = max(0.18, dot(crLN, lDir));
            float att = inten / (1.0 + d2 * 0.42);
            crDynAdd += uDynCol[i] * (att * ndl * 0.85);
          }
        }
        gl_FragColor.rgb += crDynAdd;
        #include <dithering_fragment>
        `,
      );
  };
  return mat;
}

/**
 * Studio Edge-Lit Architectural Plate Glass (MeshPhysicalMaterial, transmission: 0):
 * - Clean transparent center + bright 45° beveled rim edge-lighting
 * - Impact-Point 2D Voronoi Fracture Normal Perturbation (`aCrack = vec4(hitU, hitV, crackLevel, seed)`):
 *   when cracked, Voronoi cells radiate strictly from `(hitU, hitV)` and tilt each cracked shard's
 *   surface normal so skylight reflections & clearcoat glints physically split across fractured facets!
 * - Also supports `cubeShellMode` (self-contained chamfered glass cubes) & `glintMode` (tumbling splinters)
 */
export function createFakeCrystalGlassMaterial({
  envMap = null,
  accentColor = new Color(0x00f0ff),
  opacity = 0.17,
  wallCrossing = false,
  wallHalfSize = null,
  stenciled = true,
  useCrackAttr = false,
  cubeShellMode = false,
  glintMode = false,
  key = 'glass',
} = {}) {
  const mat = new MeshPhysicalMaterial({
    color: cubeShellMode ? 0xf0fbff : 0xe4f7ff,
    roughness: 0.028,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.022,
    ior: 1.52,
    reflectivity: 1.0,
    transmission: 0, // HARD RULE: never real glass transmission
    transparent: true,
    opacity,
    envMap,
    envMapIntensity: glintMode ? 2.45 : cubeShellMode ? 2.15 : 2.0,
    depthWrite: false,
    fog: false,
    side: DoubleSide,
  });

  const uAccent = { value: accentColor.clone() };
  const uTime = { value: 0 };
  const uWallHalf = { value: wallHalfSize ? wallHalfSize.clone() : new Vector2(1.0, 0.65) };

  mat.userData.uAccent = uAccent;
  mat.userData.uTime = uTime;
  mat.userData.uWallHalfSize = uWallHalf;

  mat.customProgramCacheKey = () =>
    `cr_voronoi_glass_${key}_${wallCrossing ? 'clip' : 'tunnel'}_${useCrackAttr ? 'vcrk' : 'nocrk'}_${cubeShellMode ? 'cube' : glintMode ? 'gl' : 'pl'}`;

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uAccent = uAccent;
    shader.uniforms.uTime = uTime;
    if (wallCrossing) {
      shader.uniforms.uWallHalfSize = uWallHalf;
    }

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vCrObjPos;
        varying vec3 vCrObjNorm;
        varying vec3 vCrViewDir;
        ${useCrackAttr ? 'attribute vec4 aCrack;\nvarying vec4 vCrCrack;' : ''}
        ${wallCrossing ? 'varying vec3 vCrWallPos;' : ''}
        `,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vCrObjPos = position;
        vCrObjNorm = normal;
        ${useCrackAttr ? 'vCrCrack = aCrack;' : ''}
        ${wallCrossing ? `
        vec4 crLp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          crLp = instanceMatrix * crLp;
        #endif
        vCrWallPos = crLp.xyz;
        ` : ''}
        `,
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vCrViewDir = normalize(-mvPosition.xyz);
        `,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uAccent;
        uniform float uTime;
        varying vec3 vCrObjPos;
        varying vec3 vCrObjNorm;
        varying vec3 vCrViewDir;
        ${useCrackAttr ? `
        varying vec4 vCrCrack;
        vec2 crHash22(vec2 p, float seed) {
          vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973) + seed * 0.37);
          p3 += dot(p3, p3.yzx + 33.33);
          return fract((p3.xx + p3.yz) * p3.zy);
        }
        ` : ''}
        ${wallCrossing ? 'uniform vec2 uWallHalfSize;\nvarying vec3 vCrWallPos;' : ''}
        `,
      )
      .replace(
        '#include <clipping_planes_fragment>',
        `${wallCrossing ? `
        if (vCrWallPos.z < 0.0 && (abs(vCrWallPos.x) > uWallHalfSize.x || abs(vCrWallPos.y) > uWallHalfSize.y)) {
          discard;
        }
        ` : ''}
        #include <clipping_planes_fragment>`,
      )
      .replace(
        '#include <dithering_fragment>',
        `
        vec3 crN = normalize(normal);
        vec3 crV = normalize(vCrViewDir);
        vec3 crLightDirA = normalize(vec3(0.32, 0.72, 0.62));
        vec3 crLightDirB = normalize(vec3(-0.55, 0.42, 0.72));

        ${useCrackAttr ? `
        float crCrackMask = 0.0;
        float crFacetSpecBoost = 0.0;
        float crImpactGlow = 0.0;
        if (vCrCrack.z > 0.01) {
          // Real impact-centered radial-warped 2D Voronoi cellular fracture field!
          vec2 hitUV = vCrCrack.xy;
          float cLvl = vCrCrack.z;
          float cSeed = vCrCrack.w;
          vec2 delta = vCrObjPos.xy - hitUV;
          float dist = length(delta);
          float ang = atan(delta.y, delta.x);

          // Log-radial warp: tight shattered cells right at impact, widening into jagged stress fissures
          vec2 vorP = vec2(ang * 2.55, log(dist + 0.045) * 3.15);
          vec2 nCell = floor(vorP);
          vec2 fCell = fract(vorP);

          float f1 = 8.0;
          float f2 = 8.0;
          vec2 bestCell = vec2(0.0);

          for (int j = -1; j <= 1; j++) {
            for (int i = -1; i <= 1; i++) {
              vec2 g = vec2(float(i), float(j));
              vec2 cellKey = vec2(mod(nCell.x + g.x, 16.0), nCell.y + g.y);
              vec2 rnd = crHash22(cellKey, cSeed);
              vec2 pt = g + 0.14 + 0.72 * rnd - fCell;
              float d = dot(pt, pt);
              if (d < f1) {
                f2 = f1;
                f1 = d;
                bestCell = rnd;
              } else if (d < f2) {
                f2 = d;
              }
            }
          }

          float edge = sqrt(f2) - sqrt(f1);
          float radialFalloff = smoothstep(0.68, 0.04, dist);
          float seamWidth = mix(0.042, 0.105, smoothstep(0.45, 0.02, dist)) * cLvl;
          float crackSeam = smoothstep(seamWidth, seamWidth * 0.18, edge) * radialFalloff;

          // Subtle micro-shatter stress ring right around the strike crater
          float crater = smoothstep(0.075, 0.0, dist) * 0.85 * cLvl;
          crCrackMask = clamp(crackSeam * 1.15 + crater, 0.0, 1.0);
          crImpactGlow = crater;

          // Perturb fragment normal per Voronoi shard cell so studio reflections physically split!
          vec2 tilt = (bestCell - 0.5) * 0.48 * radialFalloff * cLvl;
          crN = normalize(crN + vec3(tilt.x, tilt.y, 0.0));
          float tiltedSpec = pow(max(0.0, dot(reflect(-crV, crN), crLightDirA)), 18.0) +
                             pow(max(0.0, dot(reflect(-crV, crN), crLightDirB)), 22.0) * 0.8;
          crFacetSpecBoost = tiltedSpec * radialFalloff * cLvl;
        }
        ` : ''}

        float crNdotV = abs(dot(crN, crV));
        float crFresnel = pow(1.0 - clamp(crNdotV, 0.0, 1.0), 2.8);
        float crSheen = pow(max(0.0, dot(reflect(-crV, crN), crLightDirA)), ${glintMode ? '13.0' : '24.0'});

        ${glintMode ? `
        // Razor-sharp tumbling glass splinter edge & specular flash
        vec3 crTint = mix(uAccent, vec3(1.0, 0.99, 0.96), 0.56);
        float crGlint = crSheen * 1.55 + crFresnel * 0.95;
        gl_FragColor.rgb += crTint * crGlint;
        gl_FragColor.a = clamp(gl_FragColor.a + crFresnel * 0.50 + crSheen * 0.44, 0.0, 0.96);
        ` : cubeShellMode ? `
        // Self-contained Chamfered Glass Cube outer shell:
        // Detects the 45-degree physical bevel facets (where multiple normal components are non-zero!)
        vec3 crAbsN = abs(normalize(vCrObjNorm));
        float crBevelFace = smoothstep(0.86, 0.55, max(crAbsN.x, max(crAbsN.y, crAbsN.z)));
        vec3 crBevelCol = mix(uAccent, vec3(1.0, 0.98, 0.92), 0.45);
        gl_FragColor.rgb += crBevelCol * (crBevelFace * 0.92 + crFresnel * 0.65) + vec3(0.98, 0.99, 1.0) * crSheen * 0.72;
        gl_FragColor.a = clamp(gl_FragColor.a + crBevelFace * 0.48 + crFresnel * 0.36 + crSheen * 0.25, 0.0, 0.92);
        ` : `
        // Edge-lit 45-degree beveled architectural plate glass
        vec3 crAbsN = abs(normalize(vCrObjNorm));
        float crBevelFace = smoothstep(0.88, 0.58, max(crAbsN.x, max(crAbsN.y, crAbsN.z)));
        float crAx = abs(vCrObjPos.x);
        float crAy = abs(vCrObjPos.y);
        float crRim = smoothstep(0.445, 0.498, max(crAx, crAy));
        float crCutEdge = 1.0 - smoothstep(0.45, 0.72, crAbsN.z);
        float crEdge = clamp(crBevelFace * 1.05 + crRim * 0.72 + crCutEdge * 0.78, 0.0, 1.35);

        vec3 crEdgeCol = mix(uAccent, vec3(1.0, 0.98, 0.93), 0.42);
        gl_FragColor.rgb += crEdgeCol * (crEdge * 0.85 + crFresnel * 0.52) + vec3(0.96, 0.99, 1.0) * crSheen * 0.58;
        gl_FragColor.a = clamp(gl_FragColor.a + crEdge * 0.54 + crFresnel * 0.34 + crSheen * 0.22, 0.0, 0.92);

        ${useCrackAttr ? `
        if (crCrackMask > 0.005 || crFacetSpecBoost > 0.005) {
          vec3 crCrackCol = mix(vec3(1.0, 0.99, 0.95), uAccent, 0.22);
          gl_FragColor.rgb += crCrackCol * (crCrackMask * 1.35 + crFacetSpecBoost * 0.95) + vec3(1.0, 0.98, 0.92) * crImpactGlow * 0.55;
          gl_FragColor.a = clamp(gl_FragColor.a + crCrackMask * 0.62 + crFacetSpecBoost * 0.32, 0.0, 0.97);
        }
        ` : ''}
        `}
        #include <dithering_fragment>
        `,
      );
  };

  if (stenciled && !wallCrossing) {
    applyPortalStencil(mat);
  }
  return mat;
}

/**
 * Dark-Chrome Kinetic Sphere with 4 Flush-Inlaid Glowing Neon Bands (1 draw call!).
 * All 4 bands sit flush inside the dark metallic ball's surface with subtle machined dark borders,
 * zero exterior protrusion, crisp PMREM studio reflections, and wall-crossing fragment clip!
 */
export function createBandedChromeOrbMaterial({
  envMap = null,
  wallHalfSize = null,
} = {}) {
  const mat = new MeshStandardMaterial({
    color: 0x1a212d,
    metalness: 0.92,
    roughness: 0.14,
    envMap,
    envMapIntensity: 1.95,
    fog: false,
  });

  const uWallHalf = { value: wallHalfSize ? wallHalfSize.clone() : new Vector2(1.0, 0.65) };
  mat.userData.uWallHalfSize = uWallHalf;
  mat.customProgramCacheKey = () => 'cr_banded_chrome_orb';

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWallHalfSize = uWallHalf;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vCrObjPos;
        varying vec3 vCrWallPos;
        varying vec3 vCrBandColor;
        `,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vCrObjPos = position;
        vec4 crLp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          crLp = instanceMatrix * crLp;
        #endif
        vCrWallPos = crLp.xyz;
        #ifdef USE_INSTANCING_COLOR
          vCrBandColor = instanceColor;
        #else
          vCrBandColor = vec3(0.0, 0.94, 1.0);
        #endif
        `,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec2 uWallHalfSize;
        varying vec3 vCrObjPos;
        varying vec3 vCrWallPos;
        varying vec3 vCrBandColor;
        `,
      )
      .replace(
        '#include <clipping_planes_fragment>',
        `if (vCrWallPos.z < 0.0 && (abs(vCrWallPos.x) > uWallHalfSize.x || abs(vCrWallPos.y) > uWallHalfSize.y)) {
          discard;
        }
        #include <clipping_planes_fragment>`,
      )
      // Neutralize default instanceColor tinting of dark chrome albedo so chrome stays sleek dark steel
      // while the 4 recessed inlay bands carry the vibrant neon color!
      .replace(
        '#include <color_fragment>',
        `diffuseColor.rgb *= vec3(1.0);`,
      )
      .replace(
        '#include <dithering_fragment>',
        `
        vec3 p = normalize(vCrObjPos);
        // 4 crisp flush-inlaid neon rings recessed inside the chrome ball:
        // 1. Equatorial band   2. Meridian X   3. Meridian Z   4. Diagonal gyro ring
        float d1 = abs(p.y);
        float d2 = abs(p.x);
        float d3 = abs(p.z);
        float d4 = abs(dot(p, normalize(vec3(0.57735, 0.57735, 0.57735))));
        float dMin = min(min(d1, d2), min(d3, d4));

        // Dark machined recessed groove border framing each glowing inlay
        float groove = smoothstep(0.095, 0.068, dMin);
        float neonCore = smoothstep(0.056, 0.022, dMin);
        float hotLine = smoothstep(0.026, 0.0, dMin);

        vec3 chromeCol = gl_FragColor.rgb * (1.0 - groove * 0.55);
        vec3 bandCol = mix(vCrBandColor * 1.45, vec3(1.0, 0.98, 0.92), hotLine * 0.72);
        gl_FragColor.rgb = mix(chromeCol, bandCol, neonCore);
        // Subtle neon light spill onto the machined bevel edges right next to the inlay
        gl_FragColor.rgb += vCrBandColor * (groove * (1.0 - neonCore) * 0.35);
        #include <dithering_fragment>
        `,
      );
  };

  return mat;
}

/**
 * Tapered Kinetic Light Ribbon Trail Material (InstancedMesh in `free` with wall-crossing clip).
 * Stretches cleanly behind every flying ball with a sleek tapered core-to-neon streak!
 */
export function createKineticRibbonMaterial(wallHalfSize) {
  const uWallHalf = { value: wallHalfSize.clone() };
  const mat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
    toneMapped: false,
    uniforms: {
      uWallHalfSize: uWallHalf,
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vInstColor;
      varying vec3 vWallPos;

      void main() {
        vUv = uv;
        #ifdef USE_INSTANCING_COLOR
          vInstColor = instanceColor;
        #else
          vInstColor = vec3(0.0, 0.94, 1.0);
        #endif

        vec4 lp = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          lp = instanceMatrix * lp;
        #endif
        vWallPos = lp.xyz;
        gl_Position = projectionMatrix * modelViewMatrix * lp;
      }
    `,
    fragmentShader: `
      uniform vec2 uWallHalfSize;
      varying vec2 vUv;
      varying vec3 vInstColor;
      varying vec3 vWallPos;

      void main() {
        if (vWallPos.z < 0.0 && (abs(vWallPos.x) > uWallHalfSize.x || abs(vWallPos.y) > uWallHalfSize.y)) {
          discard;
        }
        // vUv.y = 1.0 at the ball head, tapering smoothly to 0.0 at the tail tip!
        float along = clamp(vUv.y, 0.0, 1.0);
        float halfW = max(0.01, pow(along, 0.72));
        float across = abs(vUv.x * 2.0 - 1.0) / halfW;
        if (across > 1.0) discard;

        float core = exp(-across * across * 6.5);
        float sheath = pow(1.0 - across, 2.2) * 0.55;
        float headFade = smoothstep(1.0, 0.88, along);
        float tailFade = pow(along, 1.65);
        float intensity = (core * 0.95 + sheath) * tailFade * headFade;

        vec3 col = mix(vInstColor, vec3(1.0, 0.98, 0.92), core * along * 0.75);
        float alpha = clamp(intensity * 0.78, 0.0, 0.88);
        gl_FragColor = vec4(col * intensity * 1.15, alpha);
      }
    `,
  });
  mat.userData.uWallHalfSize = uWallHalf;
  return mat;
}

/**
 * Analytical Bloom Internal Core Material for Chamfered Glass Cubes (near-white core + neon rim).
 */
export function createHotCoreMaterial({
  wallCrossing = false,
  wallHalfSize = null,
  stenciled = true,
  rimBoost = 0.72,
  key = 'core',
} = {}) {
  const mat = new MeshBasicMaterial({
    color: 0xffffff,
    toneMapped: false,
    fog: false,
  });

  const uWallHalf = { value: wallHalfSize ? wallHalfSize.clone() : new Vector2(1.0, 0.65) };
  mat.userData.uWallHalfSize = uWallHalf;
  mat.customProgramCacheKey = () => `cr_hot_core_${key}_${wallCrossing ? 'clip' : 'tunnel'}`;

  mat.onBeforeCompile = (shader) => {
    if (wallCrossing) {
      shader.uniforms.uWallHalfSize = uWallHalf;
    }

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vCrNormalV;
        varying vec3 vCrViewDir;
        ${wallCrossing ? 'varying vec3 vCrWallPos;' : ''}
        `,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        ${wallCrossing ? `
        vec4 crLp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          crLp = instanceMatrix * crLp;
        #endif
        vCrWallPos = crLp.xyz;
        ` : ''}
        `,
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vec3 crObjN = normal;
        #ifdef USE_INSTANCING
          crObjN = mat3(instanceMatrix) * crObjN;
        #endif
        vCrNormalV = normalize(normalMatrix * crObjN);
        vCrViewDir = normalize(-mvPosition.xyz);
        `,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vCrNormalV;
        varying vec3 vCrViewDir;
        ${wallCrossing ? 'uniform vec2 uWallHalfSize;\nvarying vec3 vCrWallPos;' : ''}
        `,
      )
      .replace(
        '#include <clipping_planes_fragment>',
        `${wallCrossing ? `
        if (vCrWallPos.z < 0.0 && (abs(vCrWallPos.x) > uWallHalfSize.x || abs(vCrWallPos.y) > uWallHalfSize.y)) {
          discard;
        }
        ` : ''}
        #include <clipping_planes_fragment>`,
      )
      .replace(
        '#include <opaque_fragment>',
        `
        vec3 crN = normalize(vCrNormalV);
        vec3 crV = normalize(vCrViewDir);
        float crNdotV = clamp(abs(dot(crN, crV)), 0.0, 1.0);
        float crCoreFactor = pow(crNdotV, 0.72);
        vec3 crHotWhite = vec3(1.0, 0.98, 0.92);
        outgoingLight = mix(outgoingLight * 1.25, crHotWhite, crCoreFactor * ${rimBoost.toFixed(2)});
        #include <opaque_fragment>
        `,
      );
  };

  if (stenciled && !wallCrossing) {
    applyPortalStencil(mat);
  }
  return mat;
}

/**
 * Mathematical Additive Glow Halo / Refractive Shockwave Ring (InstancedMesh billboard quad).
 */
export function createAnalyticalGlowMaterial({
  wallCrossing = false,
  wallHalfSize = null,
  stenciled = true,
  ringMode = false,
} = {}) {
  const uWallHalf = { value: wallHalfSize ? wallHalfSize.clone() : new Vector2(1.0, 0.65) };

  const mat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
    toneMapped: false,
    uniforms: {
      uWallHalfSize: uWallHalf,
      uRingMode: { value: ringMode ? 1.0 : 0.0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vInstColor;
      ${wallCrossing ? 'varying vec3 vWallPos;' : ''}

      void main() {
        vUv = uv;
        #ifdef USE_INSTANCING_COLOR
          vInstColor = instanceColor;
        #else
          vInstColor = vec3(0.0, 0.94, 1.0);
        #endif

        vec4 lp = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          lp = instanceMatrix * lp;
        #endif
        ${wallCrossing ? 'vWallPos = lp.xyz;' : ''}

        gl_Position = projectionMatrix * modelViewMatrix * lp;
      }
    `,
    fragmentShader: `
      uniform vec2 uWallHalfSize;
      uniform float uRingMode;
      varying vec2 vUv;
      varying vec3 vInstColor;
      ${wallCrossing ? 'varying vec3 vWallPos;' : ''}

      void main() {
        ${wallCrossing ? `
        if (vWallPos.z < 0.0 && (abs(vWallPos.x) > uWallHalfSize.x || abs(vWallPos.y) > uWallHalfSize.y)) {
          discard;
        }
        ` : ''}

        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;

        float intensity = 0.0;
        vec3 col = vInstColor;

        if (uRingMode > 0.5) {
          float band = exp(-pow((r - 0.80) * 12.5, 2.0));
          float inner = exp(-pow((r - 0.64) * 5.5, 2.0)) * 0.26;
          intensity = (band + inner) * smoothstep(1.0, 0.90, r);
          col = mix(vInstColor, vec3(1.0, 0.98, 0.92), band * 0.72);
        } else {
          // Soft contained light bleed radiating gently out from inside chamfered glass cubes
          float core = exp(-r * r * 7.5);
          float aura = pow(1.0 - r, 2.8) * 0.42;
          intensity = core * 0.52 + aura;
          col = mix(vInstColor, vec3(1.0, 0.98, 0.92), core * 0.62);
        }

        float alpha = clamp(intensity * 0.54, 0.0, 0.78);
        gl_FragColor = vec4(col * intensity * 0.85, alpha);
      }
    `,
  });

  mat.userData.uWallHalfSize = uWallHalf;
  if (stenciled && !wallCrossing) {
    applyPortalStencil(mat);
  }
  return mat;
}

/**
 * True 45-Degree Chamfered Unit Cube Geometry ([-0.5, +0.5]^3, 44 triangles, crisp flat normals!).
 * Used for both beveled architectural glass panes and self-contained Chamfered Glass Cube targets.
 */
export function buildChamferedBoxGeometry(chamfer = 0.12) {
  const c = Math.max(0.02, Math.min(0.24, chamfer));
  const h = 0.5;
  const a = h - c;
  const verts = [];

  const pushTri = (p1, p2, p3) => {
    verts.push(p1[0], p1[1], p1[2], p2[0], p2[1], p2[2], p3[0], p3[1], p3[2]);
  };
  const pushQuad = (p1, p2, p3, p4) => {
    pushTri(p1, p2, p3);
    pushTri(p1, p3, p4);
  };

  // 6 inset main faces
  pushQuad([-a, -a, h], [a, -a, h], [a, a, h], [-a, a, h]);         // +Z
  pushQuad([a, -a, -h], [-a, -a, -h], [-a, a, -h], [a, a, -h]);     // -Z
  pushQuad([h, -a, a], [h, -a, -a], [h, a, -a], [h, a, a]);         // +X
  pushQuad([-h, -a, -a], [-h, -a, a], [-h, a, a], [-h, a, -a]);     // -X
  pushQuad([-a, h, a], [a, h, a], [a, h, -a], [-a, h, -a]);         // +Y
  pushQuad([-a, -h, -a], [a, -h, -a], [a, -h, a], [-a, -h, a]);     // -Y

  // 12 crisp 45-degree edge bevel strips
  // Front (+Z) 4 bevels
  pushQuad([-a, a, h], [a, a, h], [a, h, a], [-a, h, a]);           // +Z/+Y
  pushQuad([a, -a, h], [-a, -a, h], [-a, -h, a], [a, -h, a]);       // +Z/-Y
  pushQuad([a, -a, h], [h, -a, a], [h, a, a], [a, a, h]);           // +Z/+X
  pushQuad([-h, -a, a], [-a, -a, h], [-a, a, h], [-h, a, a]);       // +Z/-X

  // Back (-Z) 4 bevels
  pushQuad([a, a, -h], [-a, a, -h], [-a, h, -a], [a, h, -a]);       // -Z/+Y
  pushQuad([-a, -a, -h], [a, -a, -h], [a, -h, -a], [-a, -h, -a]);   // -Z/-Y
  pushQuad([h, -a, -a], [a, -a, -h], [a, a, -h], [h, a, -a]);       // -Z/+X
  pushQuad([-a, -a, -h], [-h, -a, -a], [-h, a, -a], [-a, a, -h]);   // -Z/-X

  // Side (+/-X & +/-Y) 4 bevels
  pushQuad([h, a, a], [h, a, -a], [a, h, -a], [a, h, a]);           // +X/+Y
  pushQuad([a, -h, a], [a, -h, -a], [h, -a, -a], [h, -a, a]);       // +X/-Y
  pushQuad([-a, h, a], [-a, h, -a], [-h, a, -a], [-h, a, a]);       // -X/+Y
  pushQuad([-h, -a, a], [-h, -a, -a], [-a, -h, -a], [-a, -h, a]);   // -X/-Y

  // 8 corner bevel triangles (outward winding verified per octant)
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const px = [sx * h, sy * a, sz * a];
        const py = [sx * a, sy * h, sz * a];
        const pz = [sx * a, sy * a, sz * h];
        if (sx * sy * sz > 0) pushTri(px, py, pz);
        else pushTri(px, pz, py);
      }
    }
  }

  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(new Float32Array(verts), 3));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/**
 * Lightweight zero-dependency non-indexed BufferGeometry merger.
 */
function mergeBasicGeometries(geos) {
  const normalized = geos.map((raw) => {
    const g = raw.index ? raw.toNonIndexed() : raw.clone();
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) {
      const n = g.attributes.position.count;
      g.setAttribute('uv', new Float32BufferAttribute(new Float32Array(n * 2), 2));
    }
    if (!g.attributes.color) {
      const n = g.attributes.position.count;
      const c = new Float32Array(n * 3);
      c.fill(1.0);
      g.setAttribute('color', new Float32BufferAttribute(c, 3));
    }
    return g;
  });

  let totalVerts = 0;
  for (const g of normalized) totalVerts += g.attributes.position.count;

  const pos = new Float32Array(totalVerts * 3);
  const norm = new Float32Array(totalVerts * 3);
  const uv = new Float32Array(totalVerts * 2);
  const col = new Float32Array(totalVerts * 3);

  let off = 0;
  for (const g of normalized) {
    const n = g.attributes.position.count;
    pos.set(g.attributes.position.array, off * 3);
    norm.set(g.attributes.normal.array, off * 3);
    uv.set(g.attributes.uv.array, off * 2);
    col.set(g.attributes.color.array, off * 3);
    off += n;
  }

  for (const g of geos) g.dispose();
  for (const g of normalized) g.dispose();

  const merged = new BufferGeometry();
  merged.setAttribute('position', new Float32BufferAttribute(pos, 3));
  merged.setAttribute('normal', new Float32BufferAttribute(norm, 3));
  merged.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  merged.setAttribute('color', new Float32BufferAttribute(col, 3));
  merged.computeBoundingSphere();
  return merged;
}

function paintGeo(geo, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const c = new Color(hex);
  const count = g.attributes.position.count;
  const arr = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new Float32BufferAttribute(arr, 3));
  if (g !== geo) geo.dispose();
  return g;
}

function transformGeo(geo, x, y, z, rx = 0, ry = 0, rz = 0) {
  const m = new Matrix4().compose(
    new Vector3(x, y, z),
    new Quaternion().setFromEuler(new Euler(rx, ry, rz)),
    new Vector3(1, 1, 1),
  );
  geo.applyMatrix4(m);
  return geo;
}

/**
 * Static Minimalist Gallery Stepped Architectural Bays (1 merged draw call, completely stationary!).
 */
export function buildStaticGalleryBaysGeometry(PW, PH) {
  const hw = PW * 0.56;
  const hh = PH * 0.55;
  const pierW = Math.max(0.11, PW * 0.08);
  const soffitH = Math.max(0.10, PH * 0.085);
  const depth = 0.52;
  const bayZs = [-2.4, -6.4, -10.8, -15.6];
  const parts = [];

  for (let i = 0; i < bayZs.length; i++) {
    const z = bayZs[i];
    const shade = i === 0 ? 0x1b2330 : i === 1 ? 0x161d28 : i === 2 ? 0x121822 : 0x0e131c;
    const innerShade = i === 0 ? 0x121822 : 0x0c1018;

    parts.push(paintGeo(transformGeo(new BoxGeometry(pierW, hh * 2.1, depth), -hw - pierW * 0.35, 0, z), shade));
    parts.push(paintGeo(transformGeo(new BoxGeometry(pierW, hh * 2.1, depth), hw + pierW * 0.35, 0, z), shade));
    parts.push(paintGeo(transformGeo(new BoxGeometry(hw * 2.25, soffitH, depth * 1.15), 0, hh + soffitH * 0.32, z), shade));
    parts.push(paintGeo(transformGeo(new BoxGeometry(pierW * 1.35, 0.055, depth * 1.15), -hw + pierW * 0.15, -hh + 0.01, z), innerShade));
    parts.push(paintGeo(transformGeo(new BoxGeometry(pierW * 1.35, 0.055, depth * 1.15), hw - pierW * 0.15, -hh + 0.01, z), innerShade));
  }

  return mergeBasicGeometries(parts);
}

/**
 * Primary Beveled Angular Glass Chunk / Shard (12 triangles, crisp flat normals).
 */
export function buildAngularShardGeometry() {
  const g = new BufferGeometry();
  const v = new Float32Array([
    0.0, 0.095, 0.009, -0.036, -0.012, 0.011, 0.042, 0.008, 0.003,
    0.0, 0.095, 0.009, 0.042, 0.008, 0.003, 0.004, -0.018, -0.015,
    0.0, 0.095, 0.009, 0.004, -0.018, -0.015, -0.036, -0.012, 0.011,
    0.006, -0.090, -0.004, 0.042, 0.008, 0.003, -0.036, -0.012, 0.011,
    0.006, -0.090, -0.004, 0.004, -0.018, -0.015, 0.042, 0.008, 0.003,
    0.006, -0.090, -0.004, -0.036, -0.012, 0.011, 0.004, -0.018, -0.015,
  ]);
  g.setAttribute('position', new Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return g;
}

/**
 * Fine Glinting Glass Micro-Splinter Geometry (8 triangles, razor-thin elongated crystal sliver).
 */
export function buildMicroSplinterGeometry() {
  const g = new BufferGeometry();
  const v = new Float32Array([
    0.0, 0.068, 0.004, -0.014, -0.006, 0.006, 0.016, 0.004, -0.005,
    0.0, 0.068, 0.004, 0.016, 0.004, -0.005, 0.0, -0.058, -0.003,
    0.0, 0.068, 0.004, 0.0, -0.058, -0.003, -0.014, -0.006, 0.006,
    -0.014, -0.006, 0.006, 0.0, -0.058, -0.003, 0.016, 0.004, -0.005,
  ]);
  g.setAttribute('position', new Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return g;
}

/**
 * Circular Luminous Gallery Pier Switch Disc Geometry (oriented toward +Z).
 */
export function buildSwitchDiscGeometry() {
  const raw = new CylinderGeometry(0.5, 0.5, 0.28, 16);
  raw.rotateX(Math.PI * 0.5);
  const g = raw.index ? raw.toNonIndexed() : raw;
  if (g !== raw) raw.dispose();
  g.computeVertexNormals();
  return g;
}

/**
 * Crossed X-ribbon geometry (2 perpendicular tapered planes along local -Y..0)
 * so kinetic shot trails stay equally visible from both front and steep 3/4 / side AR camera angles!
 */
export function buildKineticRibbonGeometry() {
  const p1 = new PlaneGeometry(1, 1);
  p1.translate(0, -0.5, 0); // y = 0 at ball head (uv.y = 1), y = -1 at tail tip (uv.y = 0)
  const p2 = new PlaneGeometry(1, 1);
  p2.rotateY(Math.PI * 0.5);
  p2.translate(0, -0.5, 0);
  return mergeBasicGeometries([p1, p2]);
}

/**
 * Flowing Optical Resonance Beam Filament Material (1 InstancedMesh draw call inside gallery, stencil 0x80).
 * Replaces physical hanging chains with pure luminous harmonic light pulses traveling between
 * Pier Switches -> Blast Doors, Keystone Master Cubes -> Echo Cubes, and Domino Trigger Cubes!
 */
export function createOpticalBeamMaterial() {
  const uTime = { value: 0 };
  const mat = applyPortalStencil(new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
    toneMapped: false,
    uniforms: {
      uTime,
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vInstColor;
      void main() {
        vUv = uv;
        #ifdef USE_INSTANCING_COLOR
          vInstColor = instanceColor;
        #else
          vInstColor = vec3(0.0, 0.94, 1.0);
        #endif
        vec4 lp = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          lp = instanceMatrix * lp;
        #endif
        gl_Position = projectionMatrix * modelViewMatrix * lp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vInstColor;
      void main() {
        float across = abs(vUv.x * 2.0 - 1.0);
        float core = exp(-across * across * 14.0);
        float sheath = pow(max(0.0, 1.0 - across), 2.5) * 0.42;

        // Traveling directional optical pulse along the filament (0 -> 1)
        float wave = 0.55 + 0.45 * sin(vUv.y * 12.566 - uTime * 7.5);
        float endFade = smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.92, vUv.y);
        float intensity = (core * 1.1 + sheath) * wave * endFade;

        vec3 col = mix(vInstColor, vec3(1.0, 0.98, 0.92), core * 0.72);
        float alpha = clamp(intensity * 0.78, 0.0, 0.92);
        gl_FragColor = vec4(col * intensity * 1.1, alpha);
      }
    `,
  }));
  mat.userData.uTime = uTime;
  return mat;
}

/**
 * Unit quad geometry for additive analytical glow halos, optical filaments & impact rings.
 */
export function buildQuadGeometry() {
  return new PlaneGeometry(1, 1);
}

