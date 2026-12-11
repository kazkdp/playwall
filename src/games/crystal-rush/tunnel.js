// Static Dark Minimalist Gallery Chamber (self-owned 0x80 portal stencil) +
// Real-Time Analytical Dynamic Light Reflections (balls & shatter flashes on walls, piers & floor!) +
// Frameless PlayWall Portal with Sleek Top Score, Distance, Best & Crystal Energy HUD.
import {
  Group,
  Mesh,
  PlaneGeometry,
  BoxGeometry,
  BackSide,
  AlwaysDepth,
  GLSL3,
  MeshBasicMaterial,
  MeshStandardMaterial,
  ShaderMaterial,
  CanvasTexture,
  SRGBColorSpace,
  DirectionalLight,
  HemisphereLight,
  Color,
  Vector3,
  Vector4,
} from '@iwsdk/core';
import {
  CRYSTAL_PORTAL_REF,
  applyPortalStencil,
  enforcePortalMaskMaterial,
  injectDynamicGalleryLights,
  buildStaticGalleryBaysGeometry,
} from './materials.js';
import { ZONES, MAX_ENERGY } from './zones.js';

const CHAMBER_DEPTH = 19.8; // deep recessed architectural gallery (safely inside camera far=30)

const _colA = new Color();
const _colB = new Color();
const _colTop = new Color();
const _colBot = new Color();

export function createTunnelStage({ PW, PH, group, free, envMap = null, useDepthWindow = false }) {
  const tunnelRoot = new Group();
  group.add(tunnelRoot);

  const orderMask = useDepthWindow ? 1 : -60;
  const orderDepthWin = useDepthWindow ? 2 : -59;
  const orderVoid = useDepthWindow ? 3 : -40;
  const orderShell = useDepthWindow ? 3 : -34;
  const orderBays = useDepthWindow ? 4 : -25;

  // ---- 1. Self-Owned Portal Stencil Mask (bit 0x80 / 128) ----
  const maskGeo = new PlaneGeometry(PW, PH);
  const maskMat = enforcePortalMaskMaterial(new MeshBasicMaterial(), useDepthWindow);
  const portalMask = new Mesh(maskGeo, maskMat);
  portalMask.position.z = useDepthWindow ? -0.006 : 0.002;
  portalMask.renderOrder = orderMask;
  portalMask.userData.isCrystalPortalMask = true;
  tunnelRoot.add(portalMask);

  // Optional Desktop Preview Stencil-Guarded Depth-Window Punch
  let depthWin = null;
  let depthWinGeo = null;
  let depthWinMat = null;
  if (useDepthWindow) {
    depthWinGeo = new PlaneGeometry(PW, PH);
    depthWinMat = applyPortalStencil(new ShaderMaterial({
      glslVersion: GLSL3,
      colorWrite: false,
      depthWrite: true,
      depthTest: true,
      depthFunc: AlwaysDepth,
      vertexShader: `
        void main() {
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        out vec4 outColor;
        void main() {
          gl_FragDepth = 0.99999;
          outColor = vec4(0.0);
        }
      `,
    }));
    depthWin = new Mesh(depthWinGeo, depthWinMat);
    depthWin.position.z = -0.005;
    depthWin.renderOrder = orderDepthWin;
    depthWin.userData.isCrystalDepthWin = true;
    tunnelRoot.add(depthWin);
  }

  // ---- 2. Calm Gallery Lighting for Clearcoat Plate Glass & Brushed Slate ----
  const hemi = new HemisphereLight(0x9ae8ff, 0x090e16, 0.92);
  tunnelRoot.add(hemi);
  const keyLight = new DirectionalLight(0xf7fbff, 1.55);
  keyLight.position.set(1.0, 2.4, 2.6);
  tunnelRoot.add(keyLight);

  // ---- 3. Zero-Draw-Call Dynamic Gallery Light Uniforms (Slots 0-1: active balls, Slots 2-3: shatter flashes) ----
  const dynPosArr = [
    new Vector4(0, 0, -5, 0),
    new Vector4(0, 0, -5, 0),
    new Vector4(0, 0, -5, 0),
    new Vector4(0, 0, -5, 0),
  ];
  const dynColArr = [
    new Color(ZONES[0].accent),
    new Color(ZONES[0].accent),
    new Color(ZONES[0].accent),
    new Color(ZONES[0].accent),
  ];
  const uDynPos = { value: dynPosArr };
  const uDynCol = { value: dynColArr };
  let flashCursor = 0;

  function triggerLightFlash(x, y, z, colorHex, intensity = 1.65) {
    const slot = 2 + (flashCursor & 1);
    flashCursor++;
    dynPosArr[slot].set(x, y, z, intensity);
    dynColArr[slot].setHex(colorHex);
  }

  // ---- 4. Recessed Soft Cove-Lit Horizon Backdrop (1 draw call) ----
  const uVoidTop = { value: new Color(ZONES[0].voidTop) };
  const uVoidBot = { value: new Color(ZONES[0].voidBot) };
  const uAccent = { value: new Color(ZONES[0].accent) };
  const uBeat = { value: 0 };
  const uSlowMo = { value: 0 };
  const uZoneWash = { value: 0 };
  let zoneWashProgress = -1; // sweeps 0..1 from horizon to window when entering a new zone!

  function triggerZoneWash() {
    zoneWashProgress = 0.0;
    uZoneWash.value = 1.0;
  }

  const voidGeo = new PlaneGeometry(PW * 2.6, PH * 2.6);
  const voidMat = applyPortalStencil(new ShaderMaterial({
    depthWrite: true,
    toneMapped: false,
    uniforms: {
      uTop: uVoidTop,
      uBot: uVoidBot,
      uAccent,
      uBeat,
      uSlowMo,
      uZoneWash,
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uBot;
      uniform vec3 uAccent;
      uniform float uBeat;
      uniform float uSlowMo;
      uniform float uZoneWash;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        vec2 q = abs(p) * vec2(1.05, 1.15);
        float boxDist = length(max(q - vec2(0.32, 0.28), 0.0));
        float softWash = exp(-boxDist * 3.1) * (0.34 + uBeat * 0.07 + uZoneWash * 0.45);
        vec3 base = mix(uBot, uTop, smoothstep(-0.85, 0.9, p.y));
        vec3 goldTint = vec3(1.0, 0.78, 0.28) * uSlowMo * 0.22;
        vec3 col = base + uAccent * softWash + goldTint * exp(-boxDist * 2.4);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  }));
  const voidMesh = new Mesh(voidGeo, voidMat);
  voidMesh.position.set(0, 0, -CHAMBER_DEPTH + 0.12);
  voidMesh.renderOrder = orderVoid;
  tunnelRoot.add(voidMesh);

  // ---- 5. Static Dark Minimalist Gallery Shell with Cove Wash + Real-Time Ball & Shatter Reflections (1 draw call) ----
  const shellW = PW * 1.16;
  const shellH = PH * 1.14;
  const shellGeo = new BoxGeometry(shellW, shellH, CHAMBER_DEPTH);
  const shellCenterZ = -CHAMBER_DEPTH * 0.5 - 0.008;
  const uWashPos = { value: -1.0 };
  const shellMat = applyPortalStencil(new ShaderMaterial({
    side: BackSide,
    depthWrite: true,
    toneMapped: false,
    uniforms: {
      uTop: uVoidTop,
      uBot: uVoidBot,
      uAccent,
      uBeat,
      uSlowMo,
      uZoneWash,
      uWashPos,
      uHalfSize: { value: new Vector3(shellW * 0.5, shellH * 0.5, CHAMBER_DEPTH * 0.5) },
      uCenterZ: { value: shellCenterZ },
      uDynPos,
      uDynCol,
    },
    vertexShader: `
      varying vec3 vLocal;
      varying vec3 vWallPos;
      varying vec3 vNorm;
      uniform float uCenterZ;
      void main() {
        vLocal = position;
        vWallPos = vec3(position.x, position.y, position.z + uCenterZ);
        vNorm = normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uBot;
      uniform vec3 uAccent;
      uniform float uBeat;
      uniform float uSlowMo;
      uniform float uZoneWash;
      uniform float uWashPos;
      uniform vec3 uHalfSize;
      uniform vec4 uDynPos[4];
      uniform vec3 uDynCol[4];
      varying vec3 vLocal;
      varying vec3 vWallPos;
      varying vec3 vNorm;
      void main() {
        float hw = uHalfSize.x;
        float hh = uHalfSize.y;
        float hl = uHalfSize.z;
        float zDist = hl - vLocal.z;
        float depthNorm = clamp(zDist / (hl * 2.0), 0.0, 1.0);

        bool isFloor = vNorm.y < -0.5;
        bool isCeil = vNorm.y > 0.5;
        bool isSide = abs(vNorm.x) > 0.5;

        // Inward-facing surface normal for BackSide box interior
        vec3 inN = -normalize(vNorm);

        float nx = abs(vLocal.x) / hw;
        float ny = abs(vLocal.y) / hh;
        float coveEdge = smoothstep(0.68, 1.0, max(nx, ny));
        float breath = 1.0 + uBeat * 0.14;

        float bayGlow =
          exp(-pow((zDist - 2.6) * 0.85, 2.0)) * 0.55 +
          exp(-pow((zDist - 6.6) * 0.72, 2.0)) * 0.45 +
          exp(-pow((zDist - 11.0) * 0.65, 2.0)) * 0.35 +
          exp(-pow((zDist - 15.8) * 0.60, 2.0)) * 0.30;

        vec3 galleryStone = mix(uBot * 1.35 + vec3(0.025, 0.032, 0.044), uTop * 0.88, depthNorm);
        vec3 warmAccent = mix(uAccent, vec3(1.0, 0.78, 0.28), uSlowMo * 0.55);

        vec3 col = galleryStone;

        if (isFloor) {
          float centerRunway = exp(-pow(nx * 1.9, 2.0));
          float horizonSheen = pow(depthNorm, 1.35) * (0.20 + centerRunway * 0.24);
          float seamX = smoothstep(0.016, 0.0, abs(abs(nx) - 0.52)) * 0.08;
          col = galleryStone * 0.82 + warmAccent * (horizonSheen * breath + coveEdge * 0.11 + seamX);
        } else if (isCeil) {
          col = galleryStone * 0.90 + warmAccent * (coveEdge * 0.18 * breath + bayGlow * 0.09);
        } else if (isSide) {
          float topBotCove = smoothstep(0.62, 1.0, ny);
          col = galleryStone + warmAccent * (topBotCove * 0.16 * breath + bayGlow * 0.11 * (1.0 - depthNorm * 0.45));
        }

        // Luminous horizon-to-window architectural wash on Giant Crystal Gate breakthrough
        if (uZoneWash > 0.01) {
          float waveBand = exp(-pow((depthNorm - uWashPos) * 5.8, 2.0)) * uZoneWash;
          col += warmAccent * waveBand * (isFloor ? 0.55 : 0.42);
        }

        // Real-time analytical reflections from flying player balls (0-1) & shatter flashes (2-3)!
        vec3 approxView = normalize(vec3(0.0, 0.08, 1.8) - vWallPos);
        vec3 dynLight = vec3(0.0);
        for (int i = 0; i < 4; i++) {
          float inten = uDynPos[i].w;
          if (inten > 0.005) {
            vec3 toL = uDynPos[i].xyz - vWallPos;
            float d2 = dot(toL, toL) + 0.18;
            vec3 lDir = toL * inversesqrt(d2);
            float ndl = max(0.0, dot(inN, lDir));
            float att = inten / (1.0 + d2 * 0.36);

            // Glossy obsidian floor mirror streak + satin wall bounce!
            float spec = 0.0;
            if (isFloor) {
              vec3 halfV = normalize(lDir + approxView);
              spec = pow(max(0.0, dot(inN, halfV)), 26.0) * 1.45;
            } else {
              vec3 halfV = normalize(lDir + approxView);
              spec = pow(max(0.0, dot(inN, halfV)), 14.0) * 0.35;
            }
            dynLight += uDynCol[i] * att * (ndl * 0.65 + spec);
          }
        }
        col += dynLight;

        col = mix(col, uTop * 0.75 + warmAccent * 0.12 + dynLight * 0.35, depthNorm * depthNorm * 0.68);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  }));
  const shellMesh = new Mesh(shellGeo, shellMat);
  shellMesh.position.set(0, 0, shellCenterZ);
  shellMesh.renderOrder = orderShell;
  tunnelRoot.add(shellMesh);

  // ---- 6. Static Stepped Architectural Monolith Bays with Real-Time Light Bounce (1 draw call) ----
  const baysGeo = buildStaticGalleryBaysGeometry(PW, PH);
  const baysMat = injectDynamicGalleryLights(
    applyPortalStencil(new MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.72,
      metalness: 0.28,
      envMap,
      envMapIntensity: 0.72,
      fog: false,
    })),
    uDynPos,
    uDynCol,
    'bays',
  );
  const baysMesh = new Mesh(baysGeo, baysMat);
  baysMesh.renderOrder = orderBays;
  tunnelRoot.add(baysMesh);

  // ---- 7. Minimal Frameless Top HUD (Essentials Only, Zero Wordy Prompts, 1 draw call) ----
  const hudCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  let hudCtx = null;
  let hudTex = null;
  if (hudCanvas) {
    hudCanvas.width = 640;
    hudCanvas.height = 78;
    hudCtx = hudCanvas.getContext('2d');
    hudTex = new CanvasTexture(hudCanvas);
    hudTex.colorSpace = SRGBColorSpace;
  }
  const hudW = Math.min(0.74, PW * 0.70);
  const hudH = hudW * (78 / 640);
  const hudGeo = new PlaneGeometry(hudW, hudH);
  const hudMat = new MeshBasicMaterial({
    map: hudTex,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    fog: false,
  });
  const hudMesh = new Mesh(hudGeo, hudMat);
  // Flush along top edge of the frameless PlayWall window (zero double-frame, clear center sightline)
  hudMesh.position.set(0, PH * 0.5 - hudH * 0.5 - 0.012, 0.018);
  hudMesh.renderOrder = 18;
  free.add(hudMesh);

  let lastHudKey = '';

  function drawStar(ctx, cx, cy, outerR, innerR) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI * 0.5 + (i * Math.PI) / 5;
      const r = i % 2 === 0 ? outerR : innerR;
      const sx = cx + Math.cos(a) * r;
      const sy = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.closePath();
    ctx.fill();
  }

  function updateHud({
    phase = 'ready',
    score = 0,
    distMeters = 0,
    bestMeters = 0,
    energy = MAX_ENERGY,
    orbCount = 1,
    accentHex = ZONES[0].accent,
    recordFlash = 0,
    damageFlash = 0,
    refillFlash = 0,
    isNewRecord = false,
  }) {
    const s = Math.max(0, Math.floor(score));
    const d = Math.max(0, Math.floor(distMeters));
    const b = Math.max(d, Math.floor(bestMeters));
    const ePct = Math.max(0, Math.min(100, Math.round((energy / MAX_ENERGY) * 100)));
    const goldOn = recordFlash > 0.02 || (phase === 'gameover' && isNewRecord);
    const dmgOn = damageFlash > 0.02 ? 1 : 0;
    const refOn = refillFlash > 0.02 ? 1 : 0;
    const key = `${phase}|${s}|${d}|${b}|${ePct}|${orbCount}|${accentHex}|${goldOn ? 1 : 0}|${dmgOn}|${refOn}`;
    if (key === lastHudKey) return;
    lastHudKey = key;
    if (!hudCtx || !hudTex) return;

    const w = hudCanvas.width;
    const h = hudCanvas.height;
    hudCtx.clearRect(0, 0, w, h);

    const accentCss = '#' + (accentHex & 0xffffff).toString(16).padStart(6, '0');

    // Sleek dark frosted glass top bar
    hudCtx.fillStyle = goldOn
      ? 'rgba(28, 21, 9, 0.90)'
      : dmgOn
        ? 'rgba(34, 18, 14, 0.88)'
        : 'rgba(10, 15, 23, 0.84)';
    hudCtx.fillRect(4, 4, w - 8, h - 8);

    // Crisp top hairline accent (gold on new record, warm amber on hit, zone neon normally)
    hudCtx.fillStyle = goldOn ? '#ffd84d' : dmgOn ? '#ff9f43' : accentCss;
    hudCtx.fillRect(4, 4, w - 8, 3.5);

    if (goldOn) {
      hudCtx.strokeStyle = '#ffd84d';
      hudCtx.lineWidth = 2;
      hudCtx.strokeRect(5, 5, w - 10, h - 10);
    }

    hudCtx.textBaseline = 'middle';

    if (phase === 'ready') {
      // Ultra-clean READY bar: Title · Best Record · Full Crystal Energy (zero instruction text!)
      hudCtx.textAlign = 'left';
      hudCtx.fillStyle = '#f8fbff';
      hudCtx.font = '700 26px ui-monospace, SFMono-Regular, Menlo, monospace';
      hudCtx.fillText('CRYSTAL RUSH', 22, h * 0.52);

      hudCtx.fillStyle = '#ffb800';
      drawStar(hudCtx, 294, h * 0.50, 10, 4.5);
      hudCtx.fillStyle = 'rgba(222, 238, 252, 0.90)';
      hudCtx.font = '600 22px ui-monospace, SFMono-Regular, Menlo, monospace';
      hudCtx.fillText(`${b}m`, 312, h * 0.52);

      const barX = 466, barY = 27, barW = 152, barH = 22;
      hudCtx.fillStyle = 'rgba(148, 174, 198, 0.18)';
      hudCtx.fillRect(barX, barY, barW, barH);
      hudCtx.fillStyle = accentCss;
      hudCtx.fillRect(barX + 2, barY + 2, barW - 4, barH - 4);
      hudCtx.strokeStyle = 'rgba(220, 242, 255, 0.32)';
      hudCtx.lineWidth = 1.5;
      hudCtx.strokeRect(barX, barY, barW, barH);
    } else if (phase === 'gameover') {
      // Clean minimal RUN COMPLETE / NEW RECORD summary (zero instruction text!)
      hudCtx.textAlign = 'left';
      hudCtx.fillStyle = goldOn ? '#ffe46b' : '#f8fbff';
      hudCtx.font = '700 26px ui-monospace, SFMono-Regular, Menlo, monospace';
      hudCtx.fillText(goldOn ? 'NEW RECORD!' : 'RUN COMPLETE', 22, h * 0.52);

      hudCtx.textAlign = 'right';
      hudCtx.fillStyle = '#f8fbff';
      hudCtx.font = '700 22px ui-monospace, SFMono-Regular, Menlo, monospace';
      hudCtx.fillText(`${s.toLocaleString()}   ·   ${d}m   ·   ★ ${b}m`, w - 22, h * 0.52);
    } else {
      // ACTIVE PLAYING HUD: Score (left) · Distance + Star Best (center) · Energy & Pips (right)
      hudCtx.textAlign = 'left';
      hudCtx.fillStyle = 'rgba(180, 206, 228, 0.68)';
      hudCtx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
      hudCtx.fillText('SCORE', 22, 20);
      hudCtx.fillStyle = '#f8fbff';
      hudCtx.font = '700 28px ui-monospace, SFMono-Regular, Menlo, monospace';
      hudCtx.fillText(s.toLocaleString(), 22, 49);

      hudCtx.fillStyle = 'rgba(180, 206, 228, 0.68)';
      hudCtx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
      hudCtx.fillText('DISTANCE', 206, 20);
      hudCtx.fillStyle = goldOn ? '#fff7d6' : '#f8fbff';
      hudCtx.font = '700 28px ui-monospace, SFMono-Regular, Menlo, monospace';
      hudCtx.fillText(`${d}m`, 206, 49);

      hudCtx.fillStyle = goldOn ? '#ffe46b' : '#ffb800';
      drawStar(hudCtx, 326, 47, goldOn ? 11.5 : 9.0, goldOn ? 5.2 : 4.1);
      hudCtx.fillStyle = goldOn ? '#ffe680' : 'rgba(218, 234, 248, 0.86)';
      hudCtx.font = '600 21px ui-monospace, SFMono-Regular, Menlo, monospace';
      hudCtx.fillText(`${b}m`, 343, 49);

      // Right: Glowing Crystal Energy Bar + slim 5-pip multi-orb indicator directly underneath
      const barX = 452, barY = 23, barW = 166, barH = 22;
      hudCtx.fillStyle = 'rgba(148, 174, 198, 0.20)';
      hudCtx.fillRect(barX, barY, barW, barH);

      const fillW = Math.max(0, Math.round(((barW - 4) * ePct) / 100));
      const energyColor = refOn
        ? '#9effe8'
        : ePct <= 28
          ? '#ff9f43'
          : ePct <= 55
            ? '#ffd028'
            : accentCss;
      hudCtx.fillStyle = energyColor;
      if (fillW > 0) hudCtx.fillRect(barX + 2, barY + 2, fillW, barH - 4);

      hudCtx.strokeStyle = refOn ? '#ffffff' : 'rgba(220, 242, 255, 0.35)';
      hudCtx.lineWidth = 1.5;
      hudCtx.strokeRect(barX, barY, barW, barH);

      const pipW = 29;
      const pipH = 5;
      const pipGap = 5;
      const pipY = barY + barH + 8;
      for (let i = 0; i < 5; i++) {
        const lit = i < orbCount;
        hudCtx.fillStyle = lit
          ? (orbCount >= 5 || goldOn ? '#ffe380' : accentCss)
          : 'rgba(148, 174, 198, 0.18)';
        hudCtx.fillRect(barX + i * (pipW + pipGap), pipY, pipW, pipH);
      }
    }

    hudTex.needsUpdate = true;
  }

  updateHud({ phase: 'ready', score: 0, distMeters: 0, bestMeters: 0, energy: MAX_ENERGY, orbCount: 1, accentHex: ZONES[0].accent });

  // ---- 7b. Tiny Animated Open-Palm Shoot Gesture Graphic (Shown Briefly After Start, Zero Words!) ----
  const hintCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  let hintCtx = null;
  let hintTex = null;
  if (hintCanvas) {
    hintCanvas.width = 224;
    hintCanvas.height = 96;
    hintCtx = hintCanvas.getContext('2d');
    hintTex = new CanvasTexture(hintCanvas);
    hintTex.colorSpace = SRGBColorSpace;
  }
  const hintW = Math.min(0.24, PW * 0.24);
  const hintH = hintW * (96 / 224);
  const hintGeo = new PlaneGeometry(hintW, hintH);
  const hintMat = new MeshBasicMaterial({
    map: hintTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    toneMapped: false,
    fog: false,
  });
  const hintMesh = new Mesh(hintGeo, hintMat);
  hintMesh.position.set(0, -PH * 0.34, 0.032);
  hintMesh.renderOrder = 19;
  hintMesh.visible = false;
  free.add(hintMesh);

  let lastHintKey = '';

  function drawOpenHandIcon(ctx, cx, cy, openAmt, strokeCol) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 3.2;

    // Rounded palm silhouette
    ctx.fillStyle = 'rgba(220, 248, 255, 0.14)';
    ctx.beginPath();
    ctx.roundRect(-14, -4, 28, 26, 9);
    ctx.fill();
    ctx.stroke();

    // 4 fingers smoothly unfurling / pushing forward
    const fSpread = 0.65 + openAmt * 0.35;
    const fLen = 11 + openAmt * 7;
    const fxs = [-11, -3.7, 3.7, 11];
    const fls = [0.84, 1.0, 0.96, 0.78];
    for (let i = 0; i < 4; i++) {
      const fx = fxs[i];
      const angle = (i - 1.5) * 0.11 * fSpread;
      const tipX = fx + Math.sin(angle) * fLen * fls[i];
      const tipY = -5 - Math.cos(angle) * fLen * fls[i];
      ctx.beginPath();
      ctx.moveTo(fx, -4);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();
    }

    // Thumb angled gently outward
    ctx.beginPath();
    ctx.moveTo(-14, 10);
    ctx.lineTo(-22 - openAmt * 3, 1 - openAmt * 3);
    ctx.stroke();

    ctx.restore();
  }

  function updateShootHint(alpha, timeSec, accentHex) {
    if (alpha <= 0.01) {
      hintMesh.visible = false;
      hintMat.opacity = 0;
      return;
    }
    hintMesh.visible = true;
    hintMat.opacity = Math.min(1, alpha);

    // 16-step smooth loop (~1.35s cycle: ready hand -> open palm push forward -> orb launches!)
    const step = Math.floor((timeSec * 12) % 16);
    const key = `${step}|${accentHex}`;
    if (key === lastHintKey) return;
    lastHintKey = key;
    if (!hintCtx || !hintTex) return;

    const w = hintCanvas.width;
    const h = hintCanvas.height;
    hintCtx.clearRect(0, 0, w, h);

    const accentCss = '#' + (accentHex & 0xffffff).toString(16).padStart(6, '0');
    const p = step / 16; // 0..1 loop
    // Forward push curve: eases out smoothly then resets gently
    const push = p < 0.55 ? Math.sin((p / 0.55) * Math.PI * 0.5) : Math.max(0, 1 - (p - 0.55) / 0.45);
    const openAmt = 0.25 + push * 0.75;

    // Tiny sleek translucent pill container
    hintCtx.fillStyle = 'rgba(10, 16, 25, 0.76)';
    hintCtx.beginPath();
    hintCtx.roundRect(4, 4, w - 8, h - 8, 22);
    hintCtx.fill();
    hintCtx.strokeStyle = 'rgba(160, 232, 255, 0.34)';
    hintCtx.lineWidth = 2;
    hintCtx.stroke();

    // Left: Open-hand silhouette gliding smoothly forward on push
    const handX = 48 + push * 18;
    const handY = 54;
    drawOpenHandIcon(hintCtx, handX, handY, openAmt, '#f2fbff');

    // Subtle palm energy pulse ring right as palm pushes forward
    if (push > 0.35) {
      const ringR = 8 + (push - 0.35) * 26;
      hintCtx.strokeStyle = accentCss;
      hintCtx.globalAlpha = Math.max(0, 1 - (push - 0.35) * 1.45);
      hintCtx.lineWidth = 2.5;
      hintCtx.beginPath();
      hintCtx.arc(handX + 18, handY - 4, ringR, -Math.PI * 0.42, Math.PI * 0.42);
      hintCtx.stroke();
      hintCtx.globalAlpha = 1;
    }

    // Center: Two sleek pulsing forward chevrons (zero text!)
    for (let i = 0; i < 2; i++) {
      const cx = 104 + i * 16;
      const cy = 48;
      const lit = ((step + i * 3) % 16) < 9;
      hintCtx.strokeStyle = lit ? accentCss : 'rgba(180, 220, 240, 0.28)';
      hintCtx.lineWidth = 3.2;
      hintCtx.lineCap = 'round';
      hintCtx.lineJoin = 'round';
      hintCtx.beginPath();
      hintCtx.moveTo(cx - 5, cy - 10);
      hintCtx.lineTo(cx + 5, cy);
      hintCtx.lineTo(cx - 5, cy + 10);
      hintCtx.stroke();
    }

    // Right: Launching dark-chrome ringed orb with tiny kinetic streak
    const orbTravel = p < 0.25 ? 0 : Math.min(1, (p - 0.25) / 0.55);
    const orbAlpha = orbTravel > 0.02 ? (orbTravel < 0.85 ? 1 : (1 - orbTravel) / 0.15) : 0.25;
    const orbX = 148 + orbTravel * 42;
    const orbY = 48;

    hintCtx.save();
    hintCtx.globalAlpha = Math.max(0, Math.min(1, orbAlpha));
    // Kinetic streak tail behind orb
    if (orbTravel > 0.05) {
      const grad = hintCtx.createLinearGradient(orbX - 28, orbY, orbX, orbY);
      grad.addColorStop(0, 'rgba(0, 240, 255, 0)');
      grad.addColorStop(1, accentCss);
      hintCtx.strokeStyle = grad;
      hintCtx.lineWidth = 5;
      hintCtx.lineCap = 'round';
      hintCtx.beginPath();
      hintCtx.moveTo(Math.max(134, orbX - 26), orbY);
      hintCtx.lineTo(orbX - 8, orbY);
      hintCtx.stroke();
    }
    // Orb body + glowing neon inlay ring
    hintCtx.fillStyle = '#182433';
    hintCtx.beginPath();
    hintCtx.arc(orbX, orbY, 12, 0, Math.PI * 2);
    hintCtx.fill();
    hintCtx.strokeStyle = accentCss;
    hintCtx.lineWidth = 3;
    hintCtx.stroke();
    hintCtx.fillStyle = '#fff9ec';
    hintCtx.beginPath();
    hintCtx.arc(orbX - 3, orbY - 3, 3.2, 0, Math.PI * 2);
    hintCtx.fill();
    hintCtx.restore();

    hintTex.needsUpdate = true;
  }

  // ---- Zero-Allocation Cached Quest 3 Portal Stencil Guard ----
  // Caches gallery & mask materials once after mount; respects PlayWall's hex unfold (pwClip === true)
  // and immediately restores 0x80 portal stencil masking the instant PlayWall enters playing mode!
  const cachedMaskMats = [];
  const cachedGalleryMats = [];
  let stencilCollected = false;

  function syncPortalStencil(root = group) {
    cachedMaskMats.length = 0;
    cachedGalleryMats.length = 0;
    stencilCollected = true;
    root.traverse((o) => {
      if (!o.material) return;
      const isMask = !!o.userData?.isCrystalPortalMask;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (let i = 0; i < mats.length; i++) {
        const m = mats[i];
        if (!m) continue;
        if (isMask) {
          cachedMaskMats.push(m);
          if (!m.userData.pwClip) enforcePortalMaskMaterial(m, useDepthWindow);
        } else {
          cachedGalleryMats.push(m);
          if (!m.userData.pwClip) applyPortalStencil(m);
        }
      }
    });
  }

  function ensurePortalStencil() {
    if (!stencilCollected) syncPortalStencil(group);
    let hostUnfolding = false;
    for (let i = 0; i < cachedGalleryMats.length; i++) {
      if (cachedGalleryMats[i].userData.pwClip === true) {
        hostUnfolding = true;
        break;
      }
    }
    if (hostUnfolding) {
      portalMask.visible = false;
      if (depthWin) depthWin.visible = false;
      return;
    }
    portalMask.visible = true;
    if (depthWin) depthWin.visible = true;
    for (let i = 0; i < cachedMaskMats.length; i++) {
      const m = cachedMaskMats[i];
      if (!m.stencilWrite || m.stencilRef !== CRYSTAL_PORTAL_REF) {
        enforcePortalMaskMaterial(m, useDepthWindow);
      }
    }
    for (let i = 0; i < cachedGalleryMats.length; i++) {
      const m = cachedGalleryMats[i];
      if (!m.stencilWrite || m.stencilRef !== CRYSTAL_PORTAL_REF) {
        applyPortalStencil(m);
      }
    }
  }

  const liveAccent = new Color(ZONES[0].accent);
  const liveSecondary = new Color(ZONES[0].secondary);

  function update(dt, timeSec, {
    phase = 'playing',
    zoneIndex = 0,
    beatPulse = 0,
    slowMoMix = 0,
    score = 0,
    distMeters = 0,
    bestMeters = 0,
    energy = MAX_ENERGY,
    orbCount = 1,
    recordFlash = 0,
    damageFlash = 0,
    refillFlash = 0,
    isNewRecord = false,
    shootHintAlpha = 0,
    orbs = null,
  }) {
    // O(1) zero-GC stencil guard: seamlessly restores 0x80 clipping after PlayWall's unfold animation!
    ensurePortalStencil();

    const zDef = ZONES[zoneIndex % ZONES.length];
    const lerpK = 1 - Math.exp(-2.4 * dt);

    _colA.setHex(zDef.accent);
    liveAccent.lerp(_colA, lerpK);
    _colB.setHex(zDef.secondary);
    liveSecondary.lerp(_colB, lerpK);
    _colTop.setHex(zDef.voidTop);
    uVoidTop.value.lerp(_colTop, lerpK);
    _colBot.setHex(zDef.voidBot);
    uVoidBot.value.lerp(_colBot, lerpK);

    uAccent.value.copy(liveAccent);
    uBeat.value = beatPulse;
    uSlowMo.value = slowMoMix;

    if (zoneWashProgress >= 0) {
      zoneWashProgress += dt * 0.78;
      if (zoneWashProgress >= 1.15) {
        zoneWashProgress = -1;
        uZoneWash.value = 0;
        uWashPos.value = -1;
      } else {
        uWashPos.value = 1.0 - zoneWashProgress;
        uZoneWash.value = Math.max(0, 1.0 - zoneWashProgress * 0.88);
      }
    }

    hemi.color.copy(liveSecondary);
    hemi.groundColor.copy(uVoidBot.value);

    // Update slots 0 & 1 from up to 2 leading active flying balls (zero allocations!)
    let b0 = null;
    let b1 = null;
    if (orbs) {
      for (let i = 0; i < orbs.length; i++) {
        const o = orbs[i];
        if (!o.active || o.z < -19.5 || o.z > 0.6) continue;
        if (!b0 || o.age < b0.age) {
          b1 = b0;
          b0 = o;
        } else if (!b1 || o.age < b1.age) {
          b1 = o;
        }
      }
    }
    if (b0) {
      dynPosArr[0].set(b0.x, b0.y, b0.z, b0.mega ? 1.85 : 1.15);
      dynColArr[0].setHex(b0.colorHex);
    } else {
      dynPosArr[0].w *= Math.exp(-12.0 * dt);
    }
    if (b1) {
      dynPosArr[1].set(b1.x, b1.y, b1.z, b1.mega ? 1.55 : 0.92);
      dynColArr[1].setHex(b1.colorHex);
    } else {
      dynPosArr[1].w *= Math.exp(-12.0 * dt);
    }

    // Smoothly decay shatter light flash slots 2 & 3
    const flashDecay = Math.exp(-6.5 * dt);
    dynPosArr[2].w *= flashDecay;
    dynPosArr[3].w *= flashDecay;

    updateHud({
      phase,
      score,
      distMeters,
      bestMeters,
      energy,
      orbCount,
      accentHex: zDef.accent,
      recordFlash,
      damageFlash,
      refillFlash,
      isNewRecord,
    });
    updateShootHint(shootHintAlpha, timeSec || 0, zDef.accent);
  }

  function dispose() {
    tunnelRoot.removeFromParent();
    hudMesh.removeFromParent();
    hintMesh.removeFromParent();

    maskGeo.dispose();
    maskMat.dispose();
    if (depthWin) {
      depthWin.removeFromParent();
      depthWinGeo.dispose();
      depthWinMat.dispose();
    }
    voidGeo.dispose();
    voidMat.dispose();
    shellGeo.dispose();
    shellMat.dispose();
    baysGeo.dispose();
    baysMat.dispose();
    hudGeo.dispose();
    hudMat.dispose();
    if (hudTex) hudTex.dispose();
    hintGeo.dispose();
    hintMat.dispose();
    if (hintTex) hintTex.dispose();
  }

  return {
    tunnelRoot,
    liveAccent,
    liveSecondary,
    syncPortalStencil,
    triggerLightFlash,
    triggerZoneWash,
    update,
    dispose,
  };
}
