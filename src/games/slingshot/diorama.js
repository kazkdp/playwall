// Slingshot Smash portal stage: the game's own stencil window, the 3D sky world behind it
// (world-diorama.js) and the floating bastion island the fortress stands on.
// - Owns an isolated portal stencil mask (SLINGSHOT_PORTAL_REF = 160; bitmask-safe >= 65,
//   disjoint from PlayWall's 0x01 window mask and WINDOW_REF = 64) mounted on freeGroup so
//   PlayWall's post-unfold clip release never leaks the sky world into MR passthrough.
// - The island: stone deck slab exactly matching the 1.50 m x 0.70 m physics collider, a grass lip,
//   and a faceted rock mass tapering about 1 m down, plus 3 pebbles bobbing under the tip.
//   No side piers or backstop, so shots and debris tumble off every edge into the sky.
import {
  AlwaysStencilFunc,
  EqualStencilFunc,
  KeepStencilOp,
  ReplaceStencilOp,
  AlwaysDepth,
  BufferGeometry,
  Color,
  DodecahedronGeometry,
  Float32BufferAttribute,
  InstancedMesh,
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
import { DECK, SKY_LAYOUT, buildRockMass, islandProfile } from './world-config.js';
import texWoodUrl from './assets/tex_wood.webp';
import texStoneUrl from './assets/tex_stone.webp';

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

function createSoftShadowTexture() {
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

export function createFortressDiorama({ PW, PH, wallGroup, freeGroup, lib, renderer = null, useStencil = true, useDepthWindow = false }) {
  const root = new Group();
  (freeGroup ?? wallGroup).add(root);

  const deckY = -PH * 0.42;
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
    clipMat,
    renderer,
    useDepthWindow,
  });

  // ---- 4. Floating Bastion Island ----
  // Stone deck slab: exact 1.50 m x 0.70 m span matching the physics collider, top flush at deckY.
  const daisMat = clipMat(lib.materials.stone.clone());
  regM(daisMat);
  const daisGeo = regG(mergeGeometries([buildLowPolyBox(DECK.w, 0.068, DECK.d, 0, deckY - 0.034, fortressZ)]));
  const daisMesh = new Mesh(daisGeo, daisMat);
  daisMesh.renderOrder = useDepthWindow ? 5 : -9;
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

  // Rock mass + grass lip: one merged faceted mesh, vertex colours rebuilt on world swap.
  const rock = buildRockMass({
    hx: DECK.w * 0.5, hz: DECK.d * 0.5, rings: islandProfile(), tipY: -SKY_LAYOUT.islandDepth, sides: 24, seed: 2,
  });
  const islandPos = new Float32Array(rock.pos);
  for (let i = 0; i < islandPos.length; i += 3) { islandPos[i + 1] += deckY; islandPos[i + 2] += fortressZ; }
  const islandGeo = regG(new BufferGeometry());
  islandGeo.setAttribute('position', new Float32BufferAttribute(islandPos, 3));
  islandGeo.setAttribute('color', new Float32BufferAttribute(new Float32Array(islandPos.length), 3));
  islandGeo.computeVertexNormals();
  islandGeo.computeBoundingSphere();

  const islandMat = clipMat(regM(new MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.9,
    metalness: 0.0,
    emissive: new Color(0xebe4d8),
    emissiveIntensity: 0.03,
    envMapIntensity: 0.7,
  })));
  islandMat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      `float _rim = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 3.0);
      gl_FragColor.rgb += vec3(1.0, 0.97, 0.9) * (_rim * 0.16);
      #include <dithering_fragment>`,
    );
  };
  islandMat.customProgramCacheKey = () => 'slingshot_island_rim';
  const islandMesh = new Mesh(islandGeo, islandMat);
  islandMesh.renderOrder = useDepthWindow ? 5 : -9;
  root.add(islandMesh);

  // Pebbles bobbing under the tip (1 InstancedMesh, same material).
  const pebbleGeo = regG(new DodecahedronGeometry(0.055, 0)); // already non-indexed
  pebbleGeo.setAttribute('color', new Float32BufferAttribute(new Float32Array(pebbleGeo.attributes.position.count * 3), 3));
  pebbleGeo.computeVertexNormals();
  const PEBBLES = [
    { x: -0.16, y: -SKY_LAYOUT.islandDepth - 0.22, z: 0.05, s: 1.0, ph: 0.0 },
    { x: 0.2, y: -SKY_LAYOUT.islandDepth - 0.36, z: -0.08, s: 0.7, ph: 2.1 },
    { x: 0.02, y: -SKY_LAYOUT.islandDepth - 0.55, z: 0.12, s: 0.5, ph: 4.2 },
  ];
  const pebbles = new InstancedMesh(pebbleGeo, islandMat, PEBBLES.length);
  pebbles.frustumCulled = false;
  pebbles.renderOrder = islandMesh.renderOrder;
  root.add(pebbles);
  const _pm = new Matrix4();
  const _pp = new Vector3();
  const _pq = new Quaternion();
  const _pe = new Euler();
  const _ps = new Vector3();

  const _cDark = new Color();
  const _cLight = new Color();
  const _cCap = new Color();
  const _c = new Color();
  function paintIsland(def) {
    _cDark.setHex(def.rock.dark);
    _cLight.setHex(def.rock.light);
    _cCap.setHex(def.rock.cap);
    const col = islandGeo.attributes.color.array;
    for (let v = 0; v < rock.tone.length; v++) {
      const t = rock.tone[v];
      if (t >= 0.9) _c.copy(_cCap);
      else _c.copy(_cDark).lerp(_cLight, Math.min(1, t / 0.65));
      _c.multiplyScalar(rock.ao[v]);
      col[v * 3] = _c.r; col[v * 3 + 1] = _c.g; col[v * 3 + 2] = _c.b;
    }
    islandGeo.attributes.color.needsUpdate = true;
    const pc = pebbleGeo.attributes.color.array;
    _c.copy(_cDark).lerp(_cLight, 0.45);
    for (let v = 0; v < pc.length; v += 3) { pc[v] = _c.r; pc[v + 1] = _c.g; pc[v + 2] = _c.b; }
    pebbleGeo.attributes.color.needsUpdate = true;
  }

  // Sky reflections on the island (game.js adds the fortress crystals). The slingshot's brass
  // keeps the room lighting: it sits in the real room.
  worldDiorama.onEnvironment((tex) => {
    const had = Boolean(islandMat.envMap);
    islandMat.envMap = tex;
    if (!had) islandMat.needsUpdate = true;
  });

  // No side piers any more: the bastion floats free.
  const pierColliders = Object.freeze([]);
  const framingTriCount = Math.round(
    (islandGeo.attributes.position.count + daisGeo.attributes.position.count
      + PEBBLES.length * pebbleGeo.attributes.position.count) / 3,
  );

  // Block textures stay exactly as before (the block upgrade is a separate pass).
  const texLoader = new TextureLoader();
  function loadTex(url) {
    const t = texLoader.load(url);
    t.colorSpace = SRGBColorSpace;
    t.wrapS = RepeatWrapping;
    t.wrapT = RepeatWrapping;
    t.anisotropy = 8;
    return regT(t);
  }
  const woodTex = typeof document !== 'undefined' ? loadTex(texWoodUrl) : null;
  const stoneTex = typeof document !== 'undefined' ? loadTex(texStoneUrl) : null;
  if (stoneTex) { daisMat.map = stoneTex; daisMat.needsUpdate = true; }
  if (typeof lib.applyWorldTextures === 'function') lib.applyWorldTextures({ woodTex, stoneTex });

  function applyWorldLook(def) {
    sunKey.color.setHex(def.sunColor);
    sunKey.position.set(def.sun.dir[0] * 2.2, Math.max(1.6, def.sun.dir[1] * 6), 1.15);
    skyHemi.color.setHex(def.hemiSky);
    skyHemi.groundColor.setHex(def.hemiGround);
    paintIsland(def);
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

    for (let i = 0; i < PEBBLES.length; i++) {
      const p = PEBBLES[i];
      _pp.set(p.x + Math.sin(time * 0.5 + p.ph) * 0.03, deckY + p.y + Math.sin(time * 0.8 + p.ph) * 0.05, fortressZ + p.z);
      _pe.set(time * 0.2 + p.ph, time * 0.3, 0);
      _pq.setFromEuler(_pe);
      _ps.set(p.s, p.s, p.s);
      _pm.compose(_pp, _pq, _ps);
      pebbles.setMatrixAt(i, _pm);
    }
    pebbles.instanceMatrix.needsUpdate = true;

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
    pebbles.dispose();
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
