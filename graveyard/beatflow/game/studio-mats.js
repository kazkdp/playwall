// Beat Flow's Clean Optical Liquid-Glass & Jewel Crystal Materials:
//   Designed for unmistakable silhouette clarity, rich dark-to-neon optical contrast,
//   and crisp studio specular highlights in both Desktop Preview and Quest 3 Mixed Reality.
//   Zero dull matte metal, zero chalky low-poly plastic, zero transmission pass overhead.
import {
  MeshPhysicalMaterial, ShaderMaterial, Color, FrontSide, DoubleSide,
} from '@iwsdk/core';
import { GLOW } from './clip.js';

export const CYAN_HEX = 0x00f0ff;
export const CYAN_SEC = 0x6280ff;
export const MAGENTA_HEX = 0xff2bd6;
export const MAGENTA_SEC = 0xff8fe6;
export const GOLD_HEX = 0xffd23f;
export const GOLD_SEC = 0xfff5b8;

export function createStudioMaterials(win, clip = m => win.windowClip(m)) {
  const hasWinU = !!(win && win.U && win.GLSL_FRAG_HEAD);

  return {
    maps: {},

    // 1. Solid Liquid-Glass Beat Orb / Cut-Crystal Jewel Shader (Opaque NormalBlending!):
    //    - Deep glossy obsidian-jewel interior so neon Cyan/Magenta/Gold pops with extreme richness
    //      (never washes out into pale pastel mint or invisible soap bubbles!).
    //    - Razor-sharp overhead & rim studio specular highlights + luminous neon Fresnel crown.
    //    - Built-in beat timing: internal heart smoothly charges up and flashes crisp white-gold on lock!
    createLiquidJewel(primaryHex = CYAN_HEX, secondaryHex = CYAN_SEC, opts = {}) {
      const doubleSide = opts.doubleSide ?? false;
      const isChime = opts.isChime ? 1.0 : 0.0;
      return new ShaderMaterial({
        transparent: false,
        depthWrite: true,
        side: doubleSide ? DoubleSide : FrontSide,
        toneMapped: false,
        uniforms: {
          ...(hasWinU ? win.U : {}),
          uColA: { value: new Color(primaryHex) },
          uColB: { value: new Color(secondaryHex) },
          uGold: { value: new Color(GOLD_HEX) },
          uTime: { value: 0 },
          uBeat: { value: 0 },
          uCharge: { value: 0 },
          uLock: { value: 0 },
          uHit: { value: 0 },
          uChime: { value: isChime },
          uAlpha: { value: 1 },
        },
        vertexShader: `
          ${hasWinU ? 'uniform mat4 uToWall;' : ''}
          varying vec3 vN;
          varying vec3 vV;
          varying vec3 vLocal;
          varying vec3 vW;
          void main() {
            vLocal = normalize(position);
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vN = normalize(normalMatrix * normal);
            vV = normalize(-mv.xyz);
            vec4 wp = modelMatrix * vec4(position, 1.0);
            ${hasWinU ? 'vW = (uToWall * wp).xyz;' : 'vW = wp.xyz;'}
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: `
          ${hasWinU ? win.GLSL_FRAG_HEAD : 'void windowDiscard(vec3 p) {}'}
          uniform vec3 uColA;
          uniform vec3 uColB;
          uniform vec3 uGold;
          uniform float uTime;
          uniform float uBeat;
          uniform float uCharge;
          uniform float uLock;
          uniform float uHit;
          uniform float uChime;
          uniform float uAlpha;
          varying vec3 vN;
          varying vec3 vV;
          varying vec3 vLocal;
          varying vec3 vW;
          void main() {
            windowDiscard(vW);
            vec3 N = normalize(vN);
            vec3 V = normalize(vV);
            float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
            float fres = pow(1.0 - ndv, 2.15);
            float rimRazor = pow(1.0 - ndv, 4.8);
            float lockK = max(uLock, uHit);

            // Deep glossy obsidian-tinted jewel core (dramatic rich contrast, never chalky!)
            vec3 deepBody = uColA * 0.14 + vec3(0.015, 0.018, 0.032);
            vec3 midTint = mix(uColA, uColB, 0.25 + 0.35 * (0.5 + 0.5 * vLocal.y));
            midTint = mix(midTint, uGold, smoothstep(0.25, 0.95, lockK) * 0.52);

            // Luminous internal heartbeat core that builds smoothly as the beat arrives
            float heart = pow(ndv, 2.2) * (0.34 + 0.42 * uCharge + 0.72 * lockK + 0.22 * uBeat);
            float shimmer = 0.5 + 0.5 * sin(vLocal.y * 8.0 - uTime * 3.2 + vLocal.x * 4.0);
            float chimeCrest = uChime * smoothstep(0.25, 0.92, vLocal.y) * 0.55;

            // Crisp dual-lobe studio softbox reflections (glassy luxury finish!)
            vec3 L1 = normalize(vec3(0.32, 0.84, 0.44));
            vec3 H1 = normalize(L1 + V);
            float specMain = pow(max(dot(N, H1), 0.0), 88.0);
            float specBroad = pow(max(dot(N, H1), 0.0), 14.0);

            vec3 L2 = normalize(vec3(-0.68, -0.18, 0.71));
            vec3 H2 = normalize(L2 + V);
            float specRim = pow(max(dot(N, H2), 0.0), 42.0);

            vec3 col = deepBody;
            col += midTint * (heart + fres * (1.28 + 0.32 * uCharge + 0.52 * lockK) + shimmer * 0.08);
            col += mix(uGold, vec3(1.0), 0.45) * chimeCrest;
            col += vec3(1.0, 0.98, 0.94) * (specMain * 1.15 + specBroad * 0.16);
            col += mix(midTint, vec3(1.0), 0.65) * (specRim * 0.52 + rimRazor * (0.58 + 0.55 * lockK));
            // Incandescent white-gold center spark right on the beat window
            col += vec3(1.0, 0.96, 0.84) * pow(ndv, 5.0) * (0.18 * uCharge + 0.68 * lockK);

            gl_FragColor = vec4(col * clamp(uAlpha, 0.0, 1.0), 1.0);
          }`,
      });
    },

    // 2. Transparent Optical Crystal Shell (strictly for hollow Song Select showcase orbs
    //    so sculpted 3D instrument emblems remain crystal-clear inside, plus split crystal halves)
    createPrismaticCrystal(primaryHex = CYAN_HEX, secondaryHex = CYAN_SEC, opts = {}) {
      const doubleSide = opts.doubleSide ?? false;
      return new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: doubleSide ? DoubleSide : FrontSide,
        toneMapped: false,
        ...GLOW,
        uniforms: {
          ...(hasWinU ? win.U : {}),
          uColA: { value: new Color(primaryHex) },
          uColB: { value: new Color(secondaryHex) },
          uGold: { value: new Color(GOLD_HEX) },
          uTime: { value: 0 },
          uBeat: { value: 0 },
          uCharge: { value: 0 },
          uLock: { value: 0 },
          uHit: { value: 0 },
          uHover: { value: 0 },
          uTap: { value: 0 },
          uAlpha: { value: 1 },
        },
        vertexShader: `
          ${hasWinU ? 'uniform mat4 uToWall;' : ''}
          varying vec3 vN;
          varying vec3 vV;
          varying vec3 vLocal;
          varying vec3 vW;
          void main() {
            vLocal = normalize(position);
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vN = normalize(normalMatrix * normal);
            vV = normalize(-mv.xyz);
            vec4 wp = modelMatrix * vec4(position, 1.0);
            ${hasWinU ? 'vW = (uToWall * wp).xyz;' : 'vW = wp.xyz;'}
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: `
          ${hasWinU ? win.GLSL_FRAG_HEAD : 'void windowDiscard(vec3 p) {}'}
          uniform vec3 uColA;
          uniform vec3 uColB;
          uniform vec3 uGold;
          uniform float uTime;
          uniform float uBeat;
          uniform float uCharge;
          uniform float uLock;
          uniform float uHit;
          uniform float uHover;
          uniform float uTap;
          uniform float uAlpha;
          varying vec3 vN;
          varying vec3 vV;
          varying vec3 vLocal;
          varying vec3 vW;
          void main() {
            windowDiscard(vW);
            vec3 N = normalize(vN);
            vec3 V = normalize(vV);
            float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
            float fres = pow(1.0 - ndv, 2.35);
            float rimRazor = pow(1.0 - ndv, 5.4);
            float lockK = max(uLock, uHit);

            vec3 L1 = normalize(vec3(0.32, 0.85, 0.44));
            vec3 H1 = normalize(L1 + V);
            float specKey = pow(max(dot(N, H1), 0.0), 82.0);
            vec3 L2 = normalize(vec3(-0.68, 0.20, 0.70));
            vec3 H2 = normalize(L2 + V);
            float specRim = pow(max(dot(N, H2), 0.0), 48.0);

            vec3 tint = mix(uColA, uColB, 0.28 + 0.35 * fres);
            tint = mix(tint, uGold, smoothstep(0.25, 0.95, lockK) * 0.62);

            float energy = 0.76 + 0.20 * uBeat + 0.42 * uHover + 0.48 * lockK + 0.55 * uTap;
            vec3 c = tint * (0.04 + 0.92 * fres) * energy;
            c += vec3(1.0, 0.98, 0.94) * (specKey * 0.95 + specRim * 0.42 + rimRazor * (0.45 + 0.55 * lockK + 0.42 * uHover));

            float a = clamp((0.10 + 0.84 * fres + specKey * 0.68) * uAlpha, 0.0, 1.0);
            gl_FragColor = vec4(c * uAlpha, a);
          }`,
      });
    },

    // 3. Sleek Dark Anodized Satin Trim PBR (for architectural Pose Gate pylons & Song Select emblems)
    createDarkAnodized(opts = {}) {
      const mat = new MeshPhysicalMaterial({
        color: opts.color ?? 0x161b2a,
        emissive: opts.emissive ?? 0x000000,
        emissiveIntensity: opts.emissiveIntensity ?? 0.35,
        metalness: opts.metalness ?? 0.78,
        roughness: opts.roughness ?? 0.24,
        clearcoat: 0.75,
        clearcoatRoughness: 0.12,
        envMapIntensity: 1.4,
        side: opts.side ?? FrontSide,
      });
      return clip(mat);
    },

    // 4. Glossy Vibrant Jewel PBR (for Song Select emblems, 3D Finish Stars & Pose Gate hand diamonds)
    createJewelPBR(hex = GOLD_HEX, opts = {}) {
      const base = new Color(hex).multiplyScalar(0.55);
      const mat = new MeshPhysicalMaterial({
        color: opts.color ?? base,
        emissive: opts.emissive ?? hex,
        emissiveIntensity: opts.emissiveIntensity ?? 0.52,
        metalness: opts.metalness ?? 0.35,
        roughness: opts.roughness ?? 0.12,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        iridescence: opts.iridescence ?? 0.65,
        iridescenceIOR: 1.42,
        envMapIntensity: 1.65,
        flatShading: opts.flatShading ?? false,
        side: opts.side ?? FrontSide,
      });
      return clip(mat);
    },

    dispose() {},
  };
}
