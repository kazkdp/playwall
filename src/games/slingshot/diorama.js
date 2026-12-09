// Slingshot Smash Portal Stage, Deep-Stereo Multi-World Shadowbox & Biome-Adaptable 3D Framing Piers.
// - Owns an isolated portal stencil mask (SLINGSHOT_PORTAL_REF = 160; bitmask-safe >= 65,
//   disjoint from PlayWall's 0x01 window mask and WINDOW_REF = 64) mounted on freeGroup so
//   PlayWall's post-unfold clip release never leaks the deep valley into MR passthrough.
// - Zone 2 Biome-Adaptable 3D Framing Bridge Piers & Optional Rocks:
//   Flank the far left/right of the carved stone fortress dais (z = -1.25 m .. -2.35 m) as
//   single merged low-poly BufferGeometry meshes (< 1,200 tris total, 1–2 draw calls) skinned
//   with the active world's `tex_stone.webp` + vertex-color AO, toggled by `theme.showFramingRocks`,
//   and backed by lightweight static physics colliders so stray shots & blasted planks ricochet!
import {
  AlwaysStencilFunc,
  EqualStencilFunc,
  KeepStencilOp,
  ReplaceStencilOp,
  AlwaysDepth,
  BufferGeometry,
  DodecahedronGeometry,
  Float32BufferAttribute,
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

function buildFacetedRock(r, sx, sy, sz, x, y, z, rx, ry, rz, tintHex = 0xdcd4c6) {
  const raw = new DodecahedronGeometry(r, 0);
  const g = raw.index ? raw.toNonIndexed() : raw;
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    // Subtle deterministic facet irregularity so each boulder feels hand-sculpted
    const jitter = 0.88 + 0.22 * Math.abs(Math.sin(vx * 17.3 + vy * 23.1 + vz * 13.7));
    pos.setXYZ(i, vx * sx * jitter, vy * sy * jitter, vz * sz * jitter);
  }
  const m = new Matrix4().compose(
    new Vector3(x, y, z),
    new Quaternion().setFromEuler(new Euler(rx, ry, rz)),
    new Vector3(1, 1, 1),
  );
  g.applyMatrix4(m);
  g.computeVertexNormals();
  return bakeEdgeAO(g, tintHex, 0.34);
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

export function createFortressDiorama({ PW, PH, wallGroup, freeGroup, lib, useStencil = true, useDepthWindow = false }) {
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

  // ---- 3. Deep-Stereo Multi-World Shadowbox Diorama (z = -1.15 m, -8.0 m, -20.0 m) ----
  const worldDiorama = createWorldDiorama({
    PW,
    PH,
    parent: root,
    deckY,
    clipMat,
    useDepthWindow,
  });

  // ---- 4. Carved Stone Fortress Bridge Dais (Overhanging Open Valley Gorge!) ----
  const daisMat = clipMat(lib.materials.stone.clone());
  regM(daisMat);
  const daisParts = [
    // Main carved stone bridge deck (exact 1.50 m x 0.70 m span matching trimmed physics collider)
    buildLowPolyBox(1.50, 0.068, 0.70, 0, deckY - 0.034, fortressZ),
    // Recessed masonry underside corbel arch block so looking downward reveals carved bridge thickness
    buildLowPolyBox(1.26, 0.14, 0.54, 0, deckY - 0.135, fortressZ),
  ];
  const daisGeo = regG(mergeGeometries(daisParts));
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

  // ---- 5. Zone 2 Biome-Adaptable 3D Framing Bridge Piers & Optional Rocks (< 1,200 tris, 1–2 draw calls) ----
  // Sleek low carved stone bridge abutments flanking far outside the fortress lane (x = ±1.12 m)
  // so the open valley gorge stays dramatic from front & 3/4 AR angles while stray shots ricochet!
  const pierMat = clipMat(lib.materials.stone.clone());
  regM(pierMat);

  const pierGeos = [];
  for (const side of [-1, 1]) {
    // Primary stone bridge abutment pillar plunging down into the canyon mist
    pierGeos.push(buildLowPolyBox(0.32, 0.92, 0.74, side * 1.12, deckY - 0.45, fortressZ - 0.02));
    // Carved stone parapet capstone sitting cleanly flush just above bridge deck level
    pierGeos.push(buildLowPolyBox(0.38, 0.072, 0.80, side * 1.12, deckY + 0.044, fortressZ - 0.02));
    // Rear stepped stone buttress tapering into the cliffside
    pierGeos.push(buildLowPolyBox(0.24, 0.44, 0.40, side * 1.18, deckY - 0.38, fortressZ - 0.48, 0.18, 0, side * 0.08));
  }
  const piersGeo = regG(mergeGeometries(pierGeos));
  const piersMesh = new Mesh(piersGeo, pierMat);
  piersMesh.renderOrder = useDepthWindow ? 5 : -8;
  root.add(piersMesh);

  // Optional low-poly faceted framing rock clusters toggled by `theme.showFramingRocks`
  const rockMat = clipMat(lib.materials.stone.clone());
  rockMat.color.setHex(0xdbd5c8);
  regM(rockMat);

  const rockGeos = [];
  for (const side of [-1, 1]) {
    rockGeos.push(buildFacetedRock(0.22, 1.25, 0.82, 1.12, side * 1.44, deckY - 0.20, fortressZ - 0.14, 0.2, side * 0.5, 0.15));
    rockGeos.push(buildFacetedRock(0.16, 1.12, 0.78, 1.08, side * 1.32, deckY - 0.08, fortressZ - 0.44, 0.4, side * 1.1, -0.2));
    rockGeos.push(buildFacetedRock(0.22, 1.30, 1.00, 1.18, side * 1.50, deckY - 0.42, fortressZ - 0.54, -0.3, side * 0.8, 0.25));
    rockGeos.push(buildFacetedRock(0.13, 1.08, 0.68, 1.02, side * 1.30, deckY - 0.10, fortressZ + 0.28, 0.1, side * 0.4, -0.15));
  }
  const rocksGeo = regG(mergeGeometries(rockGeos));
  const rocksMesh = new Mesh(rocksGeo, rockMat);
  rocksMesh.renderOrder = useDepthWindow ? 5 : -8;
  rocksMesh.visible = Boolean(worldDiorama.activeTheme?.showFramingRocks ?? true);
  root.add(rocksMesh);

  // Lightweight static physics collider specs for the 3D framing bridge piers
  const pierColliders = Object.freeze([
    Object.freeze({ x: -1.12, y: deckY - 0.42, z: fortressZ - 0.02, w: 0.36, h: 0.96, d: 0.78 }),
    Object.freeze({ x:  1.12, y: deckY - 0.42, z: fortressZ - 0.02, w: 0.36, h: 0.96, d: 0.78 }),
  ]);

  const framingTriCount = Math.round(
    (piersGeo.attributes.position.count + rocksGeo.attributes.position.count) / 3,
  );

  function syncActiveWorldMaterials() {
    const theme = worldDiorama.activeTheme;
    const textures = worldDiorama.activeTextures;
    if (rocksMesh) rocksMesh.visible = Boolean(theme?.showFramingRocks ?? true);
    if (textures?.stoneTex) {
      daisMat.map = textures.stoneTex;
      daisMat.needsUpdate = true;
      pierMat.map = textures.stoneTex;
      pierMat.needsUpdate = true;
      rockMat.map = textures.stoneTex;
      rockMat.needsUpdate = true;
    }
    if (typeof lib.applyWorldTextures === 'function') {
      lib.applyWorldTextures({
        woodTex: textures?.woodTex ?? null,
        stoneTex: textures?.stoneTex ?? null,
        theme,
      });
    }
  }
  syncActiveWorldMaterials();

  let shakeTrauma = 0;

  function applyMood(mood) {
    worldDiorama.applyMood(mood);
    if (mood?.stoneTint) {
      daisMat.color.setHex(mood.stoneTint);
      pierMat.color.setHex(mood.stoneTint);
    }
  }

  function setWorld(worldId) {
    const ok = worldDiorama.setWorld(worldId);
    if (ok) {
      const def = worldDiorama.activeWorldDef;
      if (def) {
        if (def.sunColor) sunKey.color.setHex(def.sunColor);
        if (def.hemiSky) skyHemi.color.setHex(def.hemiSky);
        if (def.hemiGround) skyHemi.groundColor.setHex(def.hemiGround);
      }
      syncActiveWorldMaterials();
    }
    return ok;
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
