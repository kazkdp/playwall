// Shared material & geometry helpers for Slingshot Smash.
// - Chamfered block geometry with metric UVs, baked edge AO, per-block tone and merged iron straps
//   (used by fort-kit.js for the batched wood / stone fort pieces and by plinth.js for the deck slab).
// - The sling rig's brass / walnut / leather materials, the three ammo silhouettes and the gold stars.
import {
  CanvasTexture, SRGBColorSpace, NoColorSpace, RepeatWrapping,
  MeshStandardMaterial, MeshBasicMaterial,
  Shape, ExtrudeGeometry, CylinderGeometry, SphereGeometry, BoxGeometry,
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

/** A dandelion seed head: thin white filaments radiating from the centre (half = a seed's parachute). */
function createFluffGeometry(count, half = false) {
  const pos = [];
  let sd = half ? 7 : 3;
  const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  for (let i = 0; i < count; i++) {
    // even spread on the sphere (or the top half), each filament a thin tapered blade with a tiny tuft
    const y = half ? 0.25 + rnd() * 0.75 : 1 - 2 * (i + 0.5) / count;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const a = i * 2.39996 + rnd() * 0.3;
    const d = [Math.cos(a) * r, y, Math.sin(a) * r];
    const side = [-Math.sin(a), 0, Math.cos(a)];
    const w = 0.035;
    const tip = [d[0], d[1], d[2]];
    const b0 = [side[0] * w, side[1] * w, side[2] * w];
    const b1 = [-side[0] * w, -side[1] * w, -side[2] * w];
    pos.push(...b0, ...tip, ...b1);
    // tuft at the end: a small cross
    const t = 0.13;
    pos.push(tip[0] + side[0] * t, tip[1] + t * 0.3, tip[2] + side[2] * t, tip[0] - side[0] * t, tip[1] + t * 0.3, tip[2] - side[2] * t, tip[0], tip[1] - t * 0.2, tip[2]);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}

/** A pinecone along its y axis: 8 rings of 7 scales, fat in the middle, pale scale tips (vertex colours). */
function createPineconeGeometry() {
  const pos = []; const col = [];
  const rings = 8; const per = 7;
  for (let k = 0; k < rings; k++) {
    const v = k / (rings - 1);
    const y = -1 + v * 2;
    const rad = Math.sin(Math.PI * (0.12 + v * 0.8)) * 0.78 + 0.1;
    for (let j = 0; j < per; j++) {
      const a = (j + (k % 2) * 0.5) / per * Math.PI * 2;
      const c = [Math.cos(a), Math.sin(a)];
      const s0 = [Math.cos(a - 0.5), Math.sin(a - 0.5)];
      const s1 = [Math.cos(a + 0.5), Math.sin(a + 0.5)];
      // a scale: a small pyramid with its tip sticking out and down
      const base0 = [s0[0] * rad * 0.55, y + 0.12, s0[1] * rad * 0.55];
      const base1 = [s1[0] * rad * 0.55, y + 0.12, s1[1] * rad * 0.55];
      const top = [c[0] * rad * 0.4, y + 0.32, c[1] * rad * 0.4];
      const tip = [c[0] * rad, y - 0.05, c[1] * rad];
      const dark = [0.34, 0.2, 0.1]; const pale = [0.78, 0.55, 0.32];
      for (const [a1, b1, c1] of [[base0, tip, top], [base1, top, tip], [base0, base1, tip]]) {
        pos.push(...a1, ...b1, ...c1);
        for (const vtx of [a1, b1, c1]) col.push(...(vtx === tip ? pale : dark));
      }
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return geo;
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
  // ---- the forest set (Kas 2026-12-11): acorn, dandelion puff, pinecone ----
  const ammoIron = regMat(new MeshStandardMaterial({ // acorn shell: glossy chestnut
    color: 0xa0612a, emissive: 0x2a1406, emissiveIntensity: 0.12, roughness: 0.32, metalness: 0.0,
  }));
  const acornCap = regMat(new MeshStandardMaterial({
    color: 0x7a5634, bumpMap: woodBump, bumpScale: 0.01, roughness: 0.92, metalness: 0.0,
  }));
  const ammoSplit = regMat(new MeshStandardMaterial({ // dandelion seed heads: soft white, a little glow
    color: 0xfdfbf2, emissive: 0xfff6dc, emissiveIntensity: 0.35, roughness: 0.95, metalness: 0.0,
  }));
  const ammoSplitAura = regMat(new MeshBasicMaterial({
    color: 0xffffff, transparent: true, opacity: 0.28, depthWrite: false, toneMapped: false,
  }));
  const seedBrown = regMat(new MeshStandardMaterial({ color: 0x6a4a2a, roughness: 0.8, metalness: 0.0 }));
  const ammoBlast = regMat(new MeshStandardMaterial({ // pinecone scales (vertex colours: darker deep in, pale tips)
    color: 0xffffff, vertexColors: true, roughness: 0.78, metalness: 0.0, flatShading: true,
  }));

  // ---- Shared sub-geometries for ammo and stars ----
  const geos = {
    goldStar: createGoldStarGeometry(0.072, 0.032, 0.022),
    orbSphere: new SphereGeometry(1, 20, 16),
    orbMiniSphere: new SphereGeometry(1, 14, 10),
    acornNut: new SphereGeometry(1, 18, 14),
    acornCap: new SphereGeometry(1.06, 18, 8, 0, Math.PI * 2, 0, Math.PI * 0.42),
    acornStem: new CylinderGeometry(0.08, 0.12, 0.34, 6),
    fluff: createFluffGeometry(48),
    pappus: createFluffGeometry(14, true),
    pinecone: createPineconeGeometry(),
  };

  /**
   * The forest set (Kas picked it 2026-12-11; original, nothing like birds or bombs):
   * - 'iron':  an ACORN: a glossy chestnut nut in a rough cap with a little stem (heavy, rolls on)
   * - 'split': a DANDELION PUFF: a white seed head with three seed tufts round it (splits into 3 seeds)
   * - 'seed':  one dandelion seed under its little white parachute (the split's children)
   * - 'blast': a PINECONE: stacked scales (bounces from piece to piece)
   */
  function buildAmmoOrbMesh(ammoType, radius) {
    const g = new Group();
    if (ammoType === 'iron') {
      const nut = new Mesh(geos.acornNut, ammoIron);
      nut.scale.set(radius * 0.92, radius * 1.08, radius * 0.92);
      nut.position.y = -radius * 0.12;
      const cap = new Mesh(geos.acornCap, acornCap);
      cap.scale.setScalar(radius * 0.95);
      cap.position.y = -radius * 0.02;
      const stem = new Mesh(geos.acornStem, acornCap);
      stem.scale.setScalar(radius);
      stem.position.y = radius * 1.08;
      g.add(nut, cap, stem);
    } else if (ammoType === 'split') {
      const core = new Mesh(geos.orbMiniSphere, seedBrown);
      core.scale.setScalar(radius * 0.22);
      const head = new Mesh(geos.fluff, ammoSplit);
      head.scale.setScalar(radius);
      const aura = new Mesh(geos.orbSphere, ammoSplitAura);
      aura.scale.setScalar(radius * 1.02);
      // the three seeds it will split into, turning slowly round the head
      const orbitGroup = new Group();
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const tuft = new Mesh(geos.pappus, ammoSplit);
        tuft.scale.setScalar(radius * 0.5);
        tuft.position.set(Math.cos(a) * radius * 0.9, Math.sin(a) * radius * 0.9, 0);
        orbitGroup.add(tuft);
      }
      g.add(core, head, aura, orbitGroup);
      g.userData.clusterOrbit = orbitGroup;
    } else if (ammoType === 'seed') {
      const seed = new Mesh(geos.orbMiniSphere, seedBrown);
      seed.scale.set(radius * 0.32, radius * 0.6, radius * 0.32);
      seed.position.y = -radius * 0.45;
      const tuft = new Mesh(geos.pappus, ammoSplit);
      tuft.scale.setScalar(radius * 1.1);
      tuft.position.y = radius * 0.35;
      g.add(seed, tuft);
    } else {
      const cone = new Mesh(geos.pinecone, ammoBlast);
      cone.scale.setScalar(radius);
      g.add(cone);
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
      brass, brightBrass, goldStarMat, darkIron, walnut, leather,
      ammoIron, ammoSplit, ammoBlast,
    },
    buildAmmoOrbMesh,
    buildGoldStarMesh,
    dispose,
  };
}
