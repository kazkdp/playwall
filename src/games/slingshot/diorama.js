// Slingshot Smash portal stage: the game's own stencil window, the deep night world behind it
// (sky-world.js) and the procedural floating plinth the fortress stands on (plinth.js).
// - Owns an isolated portal stencil mask (SLINGSHOT_PORTAL_REF = 160; bitmask-safe >= 65,
//   disjoint from PlayWall's 0x01 window mask and WINDOW_REF = 64) mounted on freeGroup so
//   PlayWall's post-unfold clip release never leaks the world into MR passthrough.
// - No ground, piers or backstop: shots and debris tumble off every edge into the misty void.
import {
  AlwaysStencilFunc,
  EqualStencilFunc,
  KeepStencilOp,
  ReplaceStencilOp,
  AlwaysDepth,
  CanvasTexture,
  DirectionalLight,
  HemisphereLight,
  GLSL3,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  ShaderMaterial,
} from '@iwsdk/core';
import { createSkyWorld } from './sky-world.js';
import { createPlinth } from './plinth.js';
import { frameWorld, DECK } from './world-config.js';

export const SLINGSHOT_PORTAL_REF = 160;

export function applyPortalStencil(mat, useStencil = true) {
  if (!useStencil) return mat;
  mat.stencilWrite = true;
  mat.stencilRef = SLINGSHOT_PORTAL_REF;
  mat.stencilWriteMask = 0xff;
  mat.stencilFuncMask = 0xff;
  mat.stencilFunc = EqualStencilFunc;
  mat.stencilFail = KeepStencilOp;
  mat.stencilZFail = KeepStencilOp;
  mat.stencilZPass = KeepStencilOp;
  return mat;
}

export function createSoftShadowTexture() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.clearRect(0, 0, 256, 128);
  const g = ctx.createRadialGradient(128, 64, 18, 128, 64, 118);
  g.addColorStop(0.0, 'rgba(24, 30, 18, 0.42)');
  g.addColorStop(0.62, 'rgba(24, 30, 18, 0.20)');
  g.addColorStop(1.0, 'rgba(24, 30, 18, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 128);
  const tex = new CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export function createFortressDiorama({ PW, PH, wallGroup, freeGroup, framing = null, renderer = null, useStencil = true, useDepthWindow = false }) {
  const root = new Group();
  (freeGroup ?? wallGroup).add(root);

  // Heights come from the player (world-config.js frameWorld): deck just under the sling, floating in mid-air.
  const frame = framing ?? frameWorld({ PW, PH });
  const deckY = frame.deckY;
  const fortressZ = -1.65;
  const ownedGeos = [];
  const ownedMats = [];
  const ownedTexs = [];
  const regG = g => { ownedGeos.push(g); return g; };
  const regM = m => { ownedMats.push(m); return m; };
  const regT = t => { if (t) ownedTexs.push(t); return t; };
  const clipMat = m => applyPortalStencil(m, useStencil);

  // ---- 1. Moonlight key + night-sky fill (colours per world) ----
  const sunKey = new DirectionalLight(0xe8ecff, 1.45);
  sunKey.position.set(1.6, 2.6, 1.4);
  root.add(sunKey);
  const skyHemi = new HemisphereLight(0x8a9ad8, 0x3a3a52, 0.95);
  root.add(skyHemi);

  // ---- 2. Self-Owned Portal Window Mask (Stencil + Desktop Preview Depth-Window) ----
  if (useStencil) {
    const maskMat = regM(new MeshBasicMaterial({
      colorWrite: false,
      depthWrite: false,
      depthTest: false,
      stencilWrite: true,
      stencilRef: SLINGSHOT_PORTAL_REF,
      stencilWriteMask: 0xff,
      stencilFuncMask: 0xff,
      stencilFunc: AlwaysStencilFunc,
      stencilFail: ReplaceStencilOp,
      stencilZFail: ReplaceStencilOp,
      stencilZPass: ReplaceStencilOp,
    }));
    const maskMesh = new Mesh(regG(new PlaneGeometry(PW, PH)), maskMat);
    maskMesh.position.z = 0.002;
    maskMesh.renderOrder = -20;
    root.add(maskMesh);
  }
  if (useDepthWindow) {
    const depthWinMat = regM(new ShaderMaterial({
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
    const depthWin = new Mesh(regG(new PlaneGeometry(PW, PH)), depthWinMat);
    depthWin.position.z = -0.012;
    depthWin.renderOrder = 1;
    root.add(depthWin);

    const surroundMat = regM(new MeshBasicMaterial({
      colorWrite: false,
      depthWrite: true,
      depthTest: true,
    }));
    const pad = 14.0;
    const mkBlocker = (w, h, x, y) => {
      const m = new Mesh(regG(new PlaneGeometry(w, h)), surroundMat);
      m.position.set(x, y, -0.010);
      m.renderOrder = 1;
      root.add(m);
    };
    mkBlocker(pad, PH + pad * 2, -(PW * 0.5 + pad * 0.5), 0);
    mkBlocker(pad, PH + pad * 2, +(PW * 0.5 + pad * 0.5), 0);
    mkBlocker(PW, pad, 0, +(PH * 0.5 + pad * 0.5));
    mkBlocker(PW, pad, 0, -(PH * 0.5 + pad * 0.5));
  }

  // ---- 3. Deep night world ----
  const worldDiorama = createSkyWorld({ PW, PH, parent: root, deckY, framing: frame, clipMat, renderer, useDepthWindow });

  // ---- 4. Floating sky-plinth under the deck ----
  const plinth = createPlinth({ parent: root, deckY, fortressZ, clipMat, renderOrder: useDepthWindow ? 5 : -9 });
  worldDiorama.onEnvironment(t => plinth.setEnvironment(t));

  const shadowTex = regT(createSoftShadowTexture());
  const shadowMat = clipMat(regM(new MeshBasicMaterial({
    color: 0xffffff,
    map: shadowTex,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
  })));
  const fortressShadow = new Mesh(regG(new PlaneGeometry(DECK.w + 0.06, DECK.d + 0.04)), shadowMat);
  fortressShadow.rotation.x = -Math.PI * 0.5;
  fortressShadow.position.set(0, deckY + 0.002, fortressZ);
  fortressShadow.renderOrder = useDepthWindow ? 5 : -8;
  root.add(fortressShadow);

  const framingTriCount = worldDiorama.triCount + plinth.triCount;

  function applyWorldLook(def) {
    sunKey.color.setHex(def.keyColor);
    sunKey.intensity = def.keyIntensity;
    skyHemi.color.setHex(def.hemiSky);
    skyHemi.groundColor.setHex(def.hemiGround);
    skyHemi.intensity = def.hemiIntensity;
  }
  worldDiorama.onWorldChange(applyWorldLook);

  let shakeTrauma = 0;

  function update(dt, time) {
    worldDiorama.update(dt, time);
    plinth.update(dt, time);
    if (shakeTrauma > 0) {
      shakeTrauma = Math.max(0, shakeTrauma - dt * 3.2);
      const mag = shakeTrauma * shakeTrauma * 0.016;
      root.position.set(Math.sin(time * 57) * mag, Math.cos(time * 63) * mag, 0);
    } else if (root.position.x !== 0 || root.position.y !== 0) {
      root.position.set(0, 0, 0);
    }
  }

  function dispose() {
    plinth.dispose();
    worldDiorama.dispose();
    root.removeFromParent();
    for (const g of ownedGeos) g.dispose();
    for (const m of ownedMats) m.dispose();
    for (const t of ownedTexs) t.dispose();
  }

  return {
    root,
    deckY,
    fortressZ,
    framingTriCount,
    voidY: frame.voidY,
    framing: frame,
    plinth,
    get ready() { return plinth.ready; },
    get materials() { return [...worldDiorama.materials, ...plinth.materials]; },
    worldDiorama,
    get activeWorldId() { return worldDiorama.activeWorldId; },
    get activeTheme() { return worldDiorama.activeTheme; },
    get worldIds() { return worldDiorama.worldIds; },
    setWorld: (id) => worldDiorama.setWorld(id),
    triggerBounceFlash: (x, y, z, c, i) => worldDiorama.triggerBounceFlash(x, y, z, c, i),
    triggerImpactGust: (s) => worldDiorama.triggerImpactGust(s),
    addShake(amount) { shakeTrauma = Math.min(1, shakeTrauma + amount); },
    update,
    dispose,
  };
}
