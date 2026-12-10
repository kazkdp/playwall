// Shared material & geometry helpers for Slingshot Smash.
// - Chamfered block geometry with metric UVs, baked edge AO, per-block tone and merged iron straps
//   (used by fort-kit.js for the batched wood / stone fort pieces and by plinth.js for the deck slab).
// - The sling rig's brass / walnut / leather materials, the three ammo silhouettes and the gold stars.
import {
  CanvasTexture, SRGBColorSpace, NoColorSpace, RepeatWrapping,
  MeshStandardMaterial, MeshBasicMaterial,
  Shape, ExtrudeGeometry, CylinderGeometry, TorusGeometry, SphereGeometry, BoxGeometry, ConeGeometry,
  Float32BufferAttribute, Color, Group, Mesh, BufferGeometry,
} from '@iwsdk/core';

function hash2(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function makeCanvasTex(size, draw, isColor = true) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  draw(c.getContext('2d'), size);
  const t = new CanvasTexture(c);
  t.colorSpace = isColor ? SRGBColorSpace : NoColorSpace;
  t.wrapS = RepeatWrapping;
  t.wrapT = RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

export function bakeEdgeAO(geo, baseHex = 0xffffff, strength = 0.24) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.computeBoundingBox();
  const bb = g.boundingBox;
  const minY = bb.min.y, maxY = bb.max.y, spanY = Math.max(1e-4, maxY - minY);
  const pos = g.attributes.position;
  const norm = g.attributes.normal;
  const col = new Color(baseHex);
  const arr = new Float32Array(pos.count * 3);

  for (let i = 0; i < pos.count; i++) {
    const ny = norm ? norm.getY(i) : 0;
    const yNorm = (pos.getY(i) - minY) / spanY;
    const ao = 1.0 - strength * (1.0 - yNorm) * 0.65 - (ny < -0.35 ? strength * 0.55 : 0);
    const lift = ny > 0.55 ? 1.06 : 1.0;
    const k = Math.max(0.55, Math.min(1.12, ao * lift));
    arr[i * 3] = col.r * k;
    arr[i * 3 + 1] = col.g * k;
    arr[i * 3 + 2] = col.b * k;
  }
  g.setAttribute('color', new Float32BufferAttribute(arr, 3));
  return g;
}

export function createChamferBoxGeometry(w, h, d, bevel = null, bevelSegments = 2, uvScale = 3.2, grain = false) {
  const b = bevel ?? Math.min(w, h, d) * 0.11;
  const hw = Math.max(0.004, w * 0.5 - b);
  const hh = Math.max(0.004, h * 0.5 - b);
  const shape = new Shape();
  shape.moveTo(-hw, -hh);
  shape.lineTo(hw, -hh);
  shape.lineTo(hw, hh);
  shape.lineTo(-hw, hh);
  shape.closePath();

  const innerD = Math.max(0.004, d - 2 * b);
  const geo = new ExtrudeGeometry(shape, {
    depth: innerD,
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments,
    curveSegments: 1,
  });
  geo.center();
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const uv = geo.attributes.uv;
  const scale = uvScale;
  // With grain on, the texture's v (the painted grain direction) runs along the block's longest axis.
  const L = !grain ? -1 : (w >= h && w >= d ? 0 : (h >= d ? 1 : 2));
  for (let i = 0; i < pos.count; i++) {
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const nz = Math.abs(norm.getZ(i));
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    let u; let v;
    if (nz >= nx && nz >= ny) { if (L === 0) { u = y; v = x; } else { u = x; v = y; } }
    else if (nx >= ny && nx >= nz) { if (L === 2) { u = y; v = z; } else { u = z; v = y; } }
    else if (L === 0) { u = z; v = x; } else { u = x; v = z; }
    uv.setXY(i, u * scale + 0.5, v * scale + 0.5);
  }
  uv.needsUpdate = true;
  return bakeEdgeAO(geo, 0xffffff, 0.22);
}

/**
 * Per-block finish baked into vertex colours (0 extra draw calls): a deterministic +-6% tone per block,
 * darker crevice AO at the bottom, and along the bevels either light dusty wear (stone) or a darker
 * oiled edge (wood).
 */
export function finishBlockColors(geo, seed, kind) {
  const col = geo.attributes.color;
  const norm = geo.attributes.normal;
  const pos = geo.attributes.position;
  if (!col || !norm) return geo;
  geo.computeBoundingBox();
  const minY = geo.boundingBox.min.y;
  const spanY = Math.max(1e-4, geo.boundingBox.max.y - minY);
  const tone = 1 + (hash2(seed, 7.3) - 0.5) * 0.12;
  for (let i = 0; i < col.count; i++) {
    const nx = Math.abs(norm.getX(i)); const ny = Math.abs(norm.getY(i)); const nz = Math.abs(norm.getZ(i));
    const bevel = Math.max(nx, ny, nz) < 0.97 ? 1 : 0;
    const low = 1 - Math.min(1, (pos.getY(i) - minY) / (spanY * 0.25));
    let k = tone * (1 - 0.10 * low);
    if (kind === 'stone') k *= 1 + 0.12 * bevel;
    else if (kind === 'wood') k *= 1 - 0.08 * bevel;
    col.setXYZ(i, col.getX(i) * k, col.getY(i) * k, col.getZ(i) * k);
  }
  col.needsUpdate = true;
  return geo;
}

/**
 * Dark forged-iron straps for a wooden plank, merged into the plank's own geometry (same draw call):
 * a collar a fixed 3.5 cm in from each end of the longest axis (never stretched), with two rivet bumps
 * on the front and back. Their UVs all point at one texel so the wood grain doesn't show on the iron.
 */
export function addIronStraps(geo, w, h, d) {
  const L = w >= h && w >= d ? 0 : (h >= d ? 1 : 2);
  const len = [w, h, d][L];
  if (len < 0.14) return geo;
  const parts = [geo];
  const inset = 0.035; const band = 0.016; const proud = 0.004;
  for (const side of [-1, 1]) {
    const c = side * (len / 2 - inset);
    const size = [w + proud * 2, h + proud * 2, d + proud * 2];
    size[L] = band;
    const at = [0, 0, 0]; at[L] = c;
    parts.push(ironPiece(new BoxGeometry(size[0], size[1], size[2]), at, 0x40434a));
    // rivets on the faces that are not end grain and not the axis itself
    const faceAxis = L === 2 ? 0 : 2;
    const half = [w, h, d][faceAxis] / 2 + proud + 0.002;
    const across = L === 1 ? 0 : 1;
    const spread = Math.min(0.025, [w, h, d][across] * 0.28);
    for (const fs of [-1, 1]) {
      for (const rs of [-1, 1]) {
        const p = [0, 0, 0]; p[L] = c; p[faceAxis] = fs * half; p[across] = rs * spread;
        parts.push(ironPiece(new BoxGeometry(0.006, 0.006, 0.006), p, 0x585c63));
      }
    }
  }
  return mergeNonIndexed(parts);
}

function ironPiece(raw, at, hex) {
  const g = raw.toNonIndexed();
  raw.dispose();
  g.translate(at[0], at[1], at[2]);
  const n = g.attributes.position.count;
  const c = new Color(hex);
  const col = new Float32Array(n * 3);
  const uv = new Float32Array(n * 2).fill(0.5);
  for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute('color', new Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  return g;
}

function mergeNonIndexed(geos) {
  let n = 0;
  for (const g of geos) n += g.attributes.position.count;
  const out = new BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) {
    const arr = new Float32Array(n * size);
    let o = 0;
    for (const g of geos) { arr.set(g.attributes[name].array, o); o += g.attributes[name].array.length; }
    out.setAttribute(name, new Float32BufferAttribute(arr, size));
  }
  for (const g of geos) g.dispose();
  out.computeBoundingBox();
  out.computeBoundingSphere();
  return out;
}

function createGoldStarGeometry(outerR = 0.072, innerR = 0.032, depth = 0.022) {
  const shape = new Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i / 10) * Math.PI * 2 + Math.PI * 0.5;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.007,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

export function createMaterialLibrary() {
  const textures = [];
  const materials = [];
  const regTex = t => { textures.push(t); return t; };
  const regMat = m => { materials.push(m); return m; };

  const stoneBump = regTex(makeCanvasTex(256, (g, s) => {
    g.fillStyle = '#808080';
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 1600; i++) {
      const x = hash2(i, 21) * s, y = hash2(i, 22) * s;
      const v = 90 + Math.floor(hash2(i, 23) * 85);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(x, y, 2 + hash2(i, 24) * 6, 2 + hash2(i, 25) * 4);
    }
    g.strokeStyle = '#383838';
    g.lineWidth = 3;
    for (let y = 0; y < s; y += 64) {
      g.beginPath(); g.moveTo(0, y); g.lineTo(s, y); g.stroke();
    }
  }, false));

  // ---- 2. Weathered Oak Timber ----
  const woodColor = regTex(makeCanvasTex(256, (g, s) => {
    const gr = g.createLinearGradient(0, 0, 0, s);
    gr.addColorStop(0, '#9f6c3e');
    gr.addColorStop(0.5, '#8a5930');
    gr.addColorStop(1, '#9d683b');
    g.fillStyle = gr;
    g.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 2) {
      const n = hash2(y, 31);
      g.strokeStyle = n > 0.5 ? 'rgba(60,34,14,0.22)' : 'rgba(220,175,115,0.16)';
      g.lineWidth = 1.2 + n * 1.4;
      g.beginPath();
      g.moveTo(0, y);
      for (let x = 0; x <= s; x += 32) {
        g.lineTo(x, y + Math.sin(x * 0.03 + y * 0.08) * 2.2);
      }
      g.stroke();
    }
    for (const [kx, ky, kr] of [[68, 72, 11], [192, 178, 9]]) {
      const kg = g.createRadialGradient(kx, ky, 1, kx, ky, kr);
      kg.addColorStop(0, 'rgba(42,22,8,0.65)');
      kg.addColorStop(0.7, 'rgba(72,40,18,0.25)');
      kg.addColorStop(1, 'rgba(72,40,18,0)');
      g.fillStyle = kg;
      g.beginPath(); g.ellipse(kx, ky, kr * 1.6, kr, 0.1, 0, Math.PI * 2); g.fill();
    }
    g.strokeStyle = 'rgba(45,25,10,0.34)';
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, 128); g.lineTo(s, 128); g.stroke();
  }, true));

  const woodBump = regTex(makeCanvasTex(256, (g, s) => {
    g.fillStyle = '#808080';
    g.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 2) {
      const v = 104 + Math.floor(hash2(y, 41) * 52);
      g.strokeStyle = `rgb(${v},${v},${v})`;
      g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(0, y); g.lineTo(s, y); g.stroke();
    }
  }, false));

  // ---- Passthrough PBR calibration: a constant ~0.03 ambient floor + a subtle Fresnel rim ----
  function calibratePassthroughPBR(mat, rimStrength = 0.16) {
    if (!mat.emissive || mat.emissive.getHex() === 0x000000) {
      mat.emissive = new Color(0xebe4d8);
      mat.emissiveIntensity = 0.03;
    }
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uRimStrength = { value: rimStrength };
      shader.uniforms.uRimColor = { value: new Color(0xfff6e4) };
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
          uniform float uRimStrength;
          uniform vec3 uRimColor;`)
        .replace('#include <dithering_fragment>',
          `float _fresnelRim = pow(1.0 - clamp(abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.0, 1.0), 3.0);
          gl_FragColor.rgb += uRimColor * (_fresnelRim * uRimStrength);
          #include <dithering_fragment>`);
    };
    mat.customProgramCacheKey = () => `pw_rim_${rimStrength}`;
    return mat;
  }

  // ---- Sling rig, ammo and star materials (the fort itself lives in fort-kit.js) ----
  const brass = regMat(new MeshStandardMaterial({
    color: 0xd4a44a, emissive: 0x2e2108, emissiveIntensity: 0.03,
    roughness: 0.26, metalness: 0.84,
  }));
  const brightBrass = regMat(new MeshStandardMaterial({
    color: 0xf4c85c, emissive: 0x5c3e08, emissiveIntensity: 0.32,
    roughness: 0.18, metalness: 0.88,
  }));
  const goldStarMat = regMat(new MeshStandardMaterial({
    color: 0xffd84d, emissive: 0xd98600, emissiveIntensity: 0.52,
    roughness: 0.20, metalness: 0.82,
  }));
  const darkIron = regMat(calibratePassthroughPBR(new MeshStandardMaterial({
    color: 0x3b404a, bumpMap: stoneBump, bumpScale: 0.008,
    roughness: 0.34, metalness: 0.84,
  }), 0.16));
  const walnut = regMat(calibratePassthroughPBR(new MeshStandardMaterial({
    color: 0x8a5e3c, map: woodColor, bumpMap: woodBump, bumpScale: 0.009,
    roughness: 0.64, metalness: 0.06,
  }), 0.14));
  const leather = regMat(new MeshStandardMaterial({
    color: 0x57331d, emissive: 0x160c06, emissiveIntensity: 0.03,
    roughness: 0.82, metalness: 0.04,
  }));
  const crystalCoreGlow = regMat(new MeshBasicMaterial({
    color: 0xc8ffff, transparent: true, opacity: 0.88, toneMapped: false,
  }));
  const ammoIron = regMat(new MeshStandardMaterial({
    color: 0x3a404a, bumpMap: stoneBump, bumpScale: 0.008,
    roughness: 0.30, metalness: 0.86,
  }));
  const ammoSplit = regMat(new MeshStandardMaterial({
    color: 0x26b2ff, emissive: 0x0088ee, emissiveIntensity: 0.48,
    roughness: 0.18, metalness: 0.78,
  }));
  const ammoSplitAura = regMat(new MeshBasicMaterial({
    color: 0x66e8ff, transparent: true, opacity: 0.22, depthWrite: false, toneMapped: false,
  }));
  const ammoBlast = regMat(new MeshStandardMaterial({
    color: 0x2a2426, emissive: 0x8a1c08, emissiveIntensity: 0.35,
    roughness: 0.42, metalness: 0.62,
  }));
  const fuseGlow = regMat(new MeshBasicMaterial({
    color: 0xffd24d, toneMapped: false,
  }));
  const sparkOuterGlow = regMat(new MeshBasicMaterial({
    color: 0xff5a1a, transparent: true, opacity: 0.85, toneMapped: false,
  }));

  // ---- Shared sub-geometries for ammo and stars ----
  const geos = {
    goldStar: createGoldStarGeometry(0.072, 0.032, 0.022),
    fuse: new CylinderGeometry(0.0055, 0.0065, 0.036, 6),
    bombCollar: new CylinderGeometry(0.020, 0.026, 0.016, 10),
    bombSpike: new ConeGeometry(0.009, 0.022, 5),
    fuseSpark: new SphereGeometry(0.014, 8, 6),
    orbSphere: new SphereGeometry(1, 20, 16),
    orbMiniSphere: new SphereGeometry(1, 14, 10),
    orbBand: new TorusGeometry(1.02, 0.10, 8, 24),
  };

  /**
   * Builds unmistakable zero-instruction 3D ammo silhouettes:
   * - 'iron':  Heavy forged iron cannonball with thick riveted brass equatorial hoop
   * - 'split': 3 distinct cobalt-cyan mini-spheres visibly orbiting a tiny brass core!
   * - 'blast': Classic cast-iron spiky bomb with brass collar, curved rope fuse & crackling spark!
   */
  function buildAmmoOrbMesh(ammoType, radius) {
    const g = new Group();
    if (ammoType === 'iron') {
      const core = new Mesh(geos.orbSphere, ammoIron);
      core.scale.setScalar(radius);
      const band = new Mesh(geos.orbBand, brass);
      band.scale.setScalar(radius);
      const crossBand = new Mesh(geos.orbBand, brass);
      crossBand.scale.setScalar(radius * 0.99);
      crossBand.rotation.y = Math.PI * 0.5;
      g.add(core, band, crossBand);
    } else if (ammoType === 'split') {
      // Unmistakable 3-Orb Cluster Pod: 3 bright cobalt mini-spheres orbiting a tiny brass core!
      const coreHub = new Mesh(geos.orbMiniSphere, brightBrass);
      coreHub.scale.setScalar(radius * 0.30);
      const aura = new Mesh(geos.orbSphere, ammoSplitAura);
      aura.scale.setScalar(radius * 1.08);
      const orbitGroup = new Group();
      const miniR = radius * 0.46;
      const orbitR = radius * 0.62;
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const orb = new Mesh(geos.orbMiniSphere, ammoSplit);
        orb.scale.setScalar(miniR);
        orb.position.set(Math.cos(a) * orbitR, Math.sin(a) * orbitR * 0.82, Math.sin(a * 2) * orbitR * 0.24);
        const glint = new Mesh(geos.orbBand, crystalCoreGlow);
        glint.scale.setScalar(miniR * 0.96);
        glint.position.copy(orb.position);
        orbitGroup.add(orb, glint);
      }
      g.add(coreHub, orbitGroup, aura);
      g.userData.clusterOrbit = orbitGroup;
    } else {
      // Classic Cast-Iron Spiky Bomb with Flared Brass Collar, Rope Fuse & Crackling Flame Spark!
      const core = new Mesh(geos.orbSphere, ammoBlast);
      core.scale.setScalar(radius * 0.94);
      const band = new Mesh(geos.orbBand, darkIron);
      band.scale.setScalar(radius * 0.94);
      band.rotation.x = Math.PI * 0.5;
      g.add(core, band);

      // 4 equatorial iron bomb studs so silhouette is jagged & unmistakably explosive
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
        const spike = new Mesh(geos.bombSpike, brightBrass);
        const s = radius / 0.056;
        spike.scale.setScalar(s * 0.9);
        spike.position.set(Math.cos(a) * radius * 0.92, 0, Math.sin(a) * radius * 0.92);
        spike.rotation.z = -Math.cos(a) * Math.PI * 0.5;
        spike.rotation.x = Math.sin(a) * Math.PI * 0.5;
        g.add(spike);
      }

      const collar = new Mesh(geos.bombCollar, brass);
      collar.scale.setScalar(radius / 0.056);
      collar.position.set(0, radius * 0.92, 0);
      const fuse = new Mesh(geos.fuse, leather);
      fuse.scale.setScalar(radius / 0.056);
      fuse.position.set(radius * 0.12, radius * 1.24, 0);
      fuse.rotation.z = -0.34;
      const sparkGroup = new Group();
      sparkGroup.position.set(radius * 0.24, radius * 1.50, 0);
      const sparkCore = new Mesh(geos.fuseSpark, fuseGlow);
      sparkCore.scale.setScalar((radius / 0.056) * 0.95);
      const sparkHalo = new Mesh(geos.fuseSpark, sparkOuterGlow);
      sparkHalo.scale.setScalar((radius / 0.056) * 1.45);
      sparkGroup.add(sparkCore, sparkHalo);
      g.add(collar, fuse, sparkGroup);
      g.userData.spark = sparkGroup;
    }
    return g;
  }

  function buildGoldStarMesh(scale = 1.0) {
    const m = new Mesh(geos.goldStar, goldStarMat);
    m.scale.setScalar(scale);
    return m;
  }

  function dispose() {
    for (const g of Object.values(geos)) g.dispose();
    for (const m of materials) m.dispose();
    for (const t of textures) t.dispose();
  }

  return {
    materials: {
      brass, brightBrass, goldStarMat, darkIron, walnut, leather, crystalCoreGlow,
      ammoIron, ammoSplit, ammoBlast, fuseGlow,
    },
    buildAmmoOrbMesh,
    buildGoldStarMesh,
    dispose,
  };
}
