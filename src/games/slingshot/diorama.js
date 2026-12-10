// Slingshot Smash portal stage: the game's own stencil window, the painted meadow world behind it
// (world-diorama.js) and the natural stone arch the fortress stands on.
// - Owns an isolated portal stencil mask (SLINGSHOT_PORTAL_REF = 160; bitmask-safe >= 65,
//   disjoint from PlayWall's 0x01 window mask and WINDOW_REF = 64) mounted on freeGroup so
//   PlayWall's post-unfold clip release never leaks the world into MR passthrough.
// - The arch (assets/natural_stone_arch.glb, main-thread GLTFLoader) is fitted so its flat top is exactly
//   the 1.50 m x 0.70 m physics deck, flush with deckY, and its feet stand on a grassy knoll that reaches down to the real room floor.
//   No side piers or backstop: shots and debris tumble off every edge onto the meadow.
import {
  AlwaysStencilFunc,
  EqualStencilFunc,
  KeepStencilOp,
  ReplaceStencilOp,
  AlwaysDepth,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  TextureLoader,
  Group,
  Mesh,
  PlaneGeometry,
  MeshBasicMaterial,
  ShaderMaterial,
  CanvasTexture,
  DirectionalLight,
  HemisphereLight,
  PointLight,
  GLSL3,
  Matrix4,
  Euler,
  Quaternion,
  Vector3,
} from '@iwsdk/core';
import { bakeEdgeAO, createChamferBoxGeometry } from './materials.js';
import { createWorldDiorama } from './world-diorama.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { ARCH_HEIGHT, DECK, fitArch, frameWorld, measureFlatTop, repairFlatTop } from './world-config.js';
import archUrl from './assets/natural_stone_arch.glb?url';

// Block textures per art pack: assets/worlds/<pack>/tex_{wood,stone}{,_normal}.webp
const BLOCK_TEX_URLS = import.meta.glob('./assets/worlds/*/tex_*.webp', { eager: true, query: '?url', import: 'default' });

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

/**
 * Lightweight zero-dependency BufferGeometry merger for non-indexed geometries
 * sharing (position, normal, uv, color) attributes — keeps framing piers & rocks
 * at 1 draw call each without pulling in extra Three.js addons.
 */
function mergeGeometries(geos) {
  const normalized = geos.map(raw => {
    const g = raw.index ? raw.toNonIndexed() : raw;
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) {
      const count = g.attributes.position.count;
      const uvs = new Float32Array(count * 2);
      const pos = g.attributes.position;
      for (let i = 0; i < count; i++) {
        uvs[i * 2] = pos.getX(i) * 0.85 + pos.getZ(i) * 0.55;
        uvs[i * 2 + 1] = pos.getY(i) * 0.85;
      }
      g.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
    }
    if (!g.attributes.color) {
      bakeEdgeAO(g, 0xffffff, 0.26);
    }
    return g;
  });

  let totalVerts = 0;
  for (const g of normalized) totalVerts += g.attributes.position.count;

  const posArr = new Float32Array(totalVerts * 3);
  const normArr = new Float32Array(totalVerts * 3);
  const uvArr = new Float32Array(totalVerts * 2);
  const colArr = new Float32Array(totalVerts * 3);

  let offset = 0;
  for (const g of normalized) {
    const n = g.attributes.position.count;
    posArr.set(g.attributes.position.array, offset * 3);
    normArr.set(g.attributes.normal.array, offset * 3);
    uvArr.set(g.attributes.uv.array, offset * 2);
    colArr.set(g.attributes.color.array, offset * 3);
    offset += n;
  }

  for (const g of geos) g.dispose();
  for (const g of normalized) {
    if (!geos.includes(g)) g.dispose();
  }

  const merged = new BufferGeometry();
  merged.setAttribute('position', new Float32BufferAttribute(posArr, 3));
  merged.setAttribute('normal', new Float32BufferAttribute(normArr, 3));
  merged.setAttribute('uv', new Float32BufferAttribute(uvArr, 2));
  merged.setAttribute('color', new Float32BufferAttribute(colArr, 3));
  merged.computeBoundingSphere();
  return merged;
}

function buildLowPolyBox(w, h, d, x, y, z, rx = 0, ry = 0, rz = 0, uvScale = 0.92) {
  // Single-segment bevel chamfer box (~92-108 tris) for crisp carved bridge masonry under budget
  const g = createChamferBoxGeometry(w, h, d, Math.min(w, h, d) * 0.09, 1, uvScale);
  const m = new Matrix4().compose(
    new Vector3(x, y, z),
    new Quaternion().setFromEuler(new Euler(rx, ry, rz)),
    new Vector3(1, 1, 1),
  );
  g.applyMatrix4(m);
  return bakeEdgeAO(g, 0xf6f0e6, 0.30);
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

export function createFortressDiorama({ PW, PH, wallGroup, freeGroup, lib, framing = null, renderer = null, useStencil = true, useDepthWindow = false }) {
  const root = new Group();
  (freeGroup ?? wallGroup).add(root);

  // Heights come from the player and the room (world-config.js frameWorld): deck just under the sling,
  // meadow on the real floor, a grassy knoll in between under the arch's feet.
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

  // ---- 1. Painting-Matched 3D Sunlight & Sky Hemisphere Fill ----
  const sunKey = new DirectionalLight(0xfff0cc, 1.42);
  sunKey.position.set(1.9, 2.55, 1.15);
  root.add(sunKey);

  const skyHemi = new HemisphereLight(0x9cc8f0, 0x6f844c, 0.88);
  root.add(skyHemi);

  const daisGlow = new PointLight(0x88e8ff, 0.44, 2.2, 1.6);
  daisGlow.position.set(0, deckY + 0.48, fortressZ + 0.18);
  root.add(daisGlow);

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

  // ---- 3. 3D Sky World (dome, clouds, islets, motes, birds) ----
  const worldDiorama = createWorldDiorama({
    PW,
    PH,
    parent: root,
    deckY,
    framing: frame,
    clipMat,
    renderer,
    useDepthWindow,
  });

  // ---- 4. Natural Stone Arch (GLB) under the deck ----
  // Fallback stone slab: only shown if the arch model can't load (exact 1.50 m x 0.70 m deck).
  const daisMat = clipMat(lib.materials.stone.clone());
  regM(daisMat);
  const daisGeo = regG(mergeGeometries([buildLowPolyBox(DECK.w, 0.068, DECK.d, 0, deckY - 0.034, fortressZ)]));
  const daisMesh = new Mesh(daisGeo, daisMat);
  daisMesh.renderOrder = useDepthWindow ? 5 : -9;
  daisMesh.visible = false;
  root.add(daisMesh);

  const shadowTex = regT(createSoftShadowTexture());
  const shadowMat = clipMat(regM(new MeshBasicMaterial({
    color: 0xffffff,
    map: shadowTex,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
  })));
  const fortressShadow = new Mesh(regG(new PlaneGeometry(1.56, 0.74)), shadowMat);
  fortressShadow.rotation.x = -Math.PI * 0.5;
  fortressShadow.position.set(0, deckY + 0.002, fortressZ);
  fortressShadow.renderOrder = useDepthWindow ? 5 : -8;
  root.add(fortressShadow);

  // Passthrough-calibrated rock: matte, low constant emissive, soft Fresnel rim, sky env reflections.
  const archMat = clipMat(regM(new MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.95,
    metalness: 0.0,
    emissive: new Color(0xebe4d8),
    emissiveIntensity: 0.03,
    envMapIntensity: 0.6,
  })));
  archMat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      `float _rim = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 3.0);
      gl_FragColor.rgb += vec3(1.0, 0.97, 0.9) * (_rim * 0.16);
      #include <dithering_fragment>`,
    );
  };
  archMat.customProgramCacheKey = () => 'slingshot_arch_rim';
  let archMesh = null;
  let archGltfRes = [];
  let archFit = null;
  let disposed = false;
  if (typeof document !== 'undefined') {
    new GLTFLoader().load(archUrl, (gltf) => {
      let src = null;
      gltf.scene.traverse(o => { if (!src && o.isMesh) src = o; });
      gltf.scene.traverse(o => {
        if (!o.isMesh) return;
        archGltfRes.push(o.geometry);
        for (const m of [].concat(o.material)) { archGltfRes.push(m); if (m.map) archGltfRes.push(m.map); }
      });
      if (disposed || !src) { for (const r of archGltfRes) r.dispose(); archGltfRes = []; return; }
      const geo = src.geometry;
      // one flat-top triangle is wound downwards in the model (it rendered as a black hole): fix it
      if (geo.index && geo.attributes.normal) {
        repairFlatTop(geo.attributes.position.array, geo.attributes.normal.array, geo.index.array);
        geo.index.needsUpdate = true;
        geo.attributes.normal.needsUpdate = true;
      }
      geo.computeBoundingBox();
      const top = measureFlatTop(geo.attributes.position.array, 0.01);
      archFit = fitArch(geo.boundingBox, top, deckY, fortressZ);
      archMat.map = src.material?.map ?? null;
      if (archMat.map) archMat.map.colorSpace = SRGBColorSpace;
      archMat.needsUpdate = true;
      archMesh = new Mesh(geo, archMat);
      archMesh.scale.set(archFit.sx, archFit.sy, archFit.sz);
      archMesh.position.set(archFit.px, archFit.py, archFit.pz);
      archMesh.renderOrder = useDepthWindow ? 5 : -9;
      root.add(archMesh);
      // contact shadows on the meadow under the two feet (the opening is in the middle)
      const bb = geo.boundingBox;
      const footX = Math.max(Math.abs(bb.min.x), Math.abs(bb.max.x)) * archFit.sx * 0.62;
      const footR = (bb.max.x - bb.min.x) * archFit.sx * 0.2;
      worldDiorama.setArchFootprint({
        left: { x: -footX, z: fortressZ, rx: footR, rz: DECK.d * 0.62 },
        right: { x: footX, z: fortressZ, rx: footR, rz: DECK.d * 0.62 },
        whole: { x: 0, z: fortressZ, rx: (bb.max.x - bb.min.x) * archFit.sx * 0.62, rz: DECK.d * 0.8 },
      });
    }, undefined, (err) => {
      console.warn('Slingshot Smash: stone arch failed to load, using the stone slab', err);
      daisMesh.visible = true;
    });
  }

  worldDiorama.onEnvironment((tex) => {
    const had = Boolean(archMat.envMap);
    archMat.envMap = tex;
    if (!had) archMat.needsUpdate = true;
  });

  // No side piers: shots and debris tumble off every edge onto the meadow.
  const pierColliders = Object.freeze([]);
  const framingTriCount = 1574 + Math.round(daisGeo.attributes.position.count / 3);

  // Hand-painted block textures for the active art pack (loaded once per pack).
  const texLoader = new TextureLoader();
  const blockTexPacks = new Map();
  function loadBlockTex(pack, name, color) {
    const url = BLOCK_TEX_URLS[`./assets/worlds/${pack}/${name}.webp`];
    if (!url || typeof document === 'undefined') return null;
    const t = texLoader.load(url);
    if (color) t.colorSpace = SRGBColorSpace;
    t.wrapS = RepeatWrapping;
    t.wrapT = RepeatWrapping;
    t.anisotropy = 8;
    return regT(t);
  }
  function applyBlockPack(pack) {
    if (!blockTexPacks.has(pack)) {
      blockTexPacks.set(pack, {
        woodTex: loadBlockTex(pack, 'tex_wood', true),
        woodNormal: loadBlockTex(pack, 'tex_wood_normal', false),
        stoneTex: loadBlockTex(pack, 'tex_stone', true),
        stoneNormal: loadBlockTex(pack, 'tex_stone_normal', false),
      });
    }
    const t = blockTexPacks.get(pack);
    if (t.stoneTex) { daisMat.map = t.stoneTex; daisMat.needsUpdate = true; }
    if (typeof lib.applyWorldTextures === 'function') lib.applyWorldTextures(t);
  }

  // Sky-to-meadow light: sky-blue hemisphere over meadow-green bounce, warm golden sun from upper right.
  function applyWorldLook(def) {
    sunKey.color.setHex(def.sunColor);
    sunKey.position.set(1.6, 2.6, 1.4);
    skyHemi.color.setHex(def.hemiSky);
    skyHemi.groundColor.setHex(def.hemiGround);
    applyBlockPack(def.pack);
  }
  worldDiorama.onWorldChange(applyWorldLook);

  let shakeTrauma = 0;

  function applyMood(mood) {
    worldDiorama.applyMood(mood);
    if (mood?.stoneTint) daisMat.color.setHex(mood.stoneTint);
  }

  function setWorld(worldId) {
    return worldDiorama.setWorld(worldId);
  }

  function setProjectileLight(x, y, z, colorHex, intensity) {
    worldDiorama.setProjectileLight(x, y, z, colorHex, intensity);
  }

  function clearProjectileLight() {
    worldDiorama.clearProjectileLight();
  }

  function triggerBounceFlash(x, y, z, colorHex, intensity) {
    worldDiorama.triggerBounceFlash(x, y, z, colorHex, intensity);
  }

  function triggerImpactGust(strength = 0.85) {
    worldDiorama.triggerImpactGust(strength);
  }

  function addShake(amount) {
    shakeTrauma = Math.min(1, shakeTrauma + amount);
  }

  function update(dt, time) {
    worldDiorama.update(dt, time);


    if (shakeTrauma > 0) {
      shakeTrauma = Math.max(0, shakeTrauma - dt * 3.2);
      const mag = shakeTrauma * shakeTrauma * 0.016;
      root.position.set(
        Math.sin(time * 57) * mag,
        Math.cos(time * 63) * mag,
        0,
      );
    } else if (root.position.x !== 0 || root.position.y !== 0) {
      root.position.set(0, 0, 0);
    }
  }

  function dispose() {
    disposed = true;
    if (archMesh) archMesh.removeFromParent();
    for (const r of archGltfRes) r.dispose();
    archGltfRes = [];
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
    pierColliders,
    framingTriCount,
    groundY: frame.meadowY,
    meadowY: frame.meadowY,
    moundH: frame.moundH,
    framing: frame,
    get archFit() { return archFit; },
    get archLoaded() { return Boolean(archMesh); },
    worldDiorama,
    get activeWorldId() { return worldDiorama.activeWorldId; },
    get activeTheme() { return worldDiorama.activeTheme; },
    get worldIds() { return worldDiorama.worldIds; },
    setWorld,
    applyMood,
    setProjectileLight,
    clearProjectileLight,
    triggerBounceFlash,
    triggerImpactGust,
    addShake,
    update,
    dispose,
  };
}
