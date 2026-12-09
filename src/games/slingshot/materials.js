// PBR material & bevelled block geometry factory for Slingshot Smash.
// Wood and stone use the active world's hand-painted textures + normal maps (diorama.js loads them per
// art pack and calls applyWorldTextures); the canvas textures below are only the fallback until they load.
// Blocks: chamfered boxes with metric UVs (1 tile = 0.40 m, wood grain along the longest axis), per-block
// tone / AO / bevel wear baked into vertex colours, iron straps merged into each plank's draw call.
import {
  CanvasTexture, SRGBColorSpace, NoColorSpace, RepeatWrapping,
  MeshStandardMaterial, MeshPhysicalMaterial, MeshBasicMaterial,
  Shape, ExtrudeGeometry, CylinderGeometry, LatheGeometry, OctahedronGeometry,
  DodecahedronGeometry, TorusGeometry, SphereGeometry, BoxGeometry, ConeGeometry,
  Float32BufferAttribute, Color, Vector2, Group, Mesh, DoubleSide, BufferGeometry,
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

/** Metres per texture tile on blocks (1 tile = 0.40 m), as a UV scale. */
export const BLOCK_UV_SCALE = 1 / 0.40;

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

export function createBarrelGeometry(r = 0.058, h = 0.145) {
  const pts = [
    new Vector2(0.001, -h * 0.5),
    new Vector2(r * 0.80, -h * 0.5),
    new Vector2(r * 0.90, -h * 0.36),
    new Vector2(r * 1.02, -h * 0.12),
    new Vector2(r * 1.02,  h * 0.12),
    new Vector2(r * 0.90,  h * 0.36),
    new Vector2(r * 0.80,  h * 0.5),
    new Vector2(0.001,  h * 0.5),
  ];
  const geo = new LatheGeometry(pts, 18);
  return bakeEdgeAO(geo, 0xffffff, 0.24);
}

function createUrnGeometry(r = 0.052, h = 0.145) {
  const pts = [
    new Vector2(0.001, -h * 0.5),
    new Vector2(r * 0.62, -h * 0.5),
    new Vector2(r * 0.54, -h * 0.34),
    new Vector2(r * 1.02, -h * 0.04),
    new Vector2(r * 0.96,  h * 0.16),
    new Vector2(r * 0.52,  h * 0.36),
    new Vector2(r * 0.72,  h * 0.48),
    new Vector2(r * 0.58,  h * 0.5),
    new Vector2(0.001,  h * 0.5),
  ];
  return bakeEdgeAO(new LatheGeometry(pts, 18), 0xffffff, 0.22);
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

  // ---- 1. Chiselled Limestone / Sandstone ----
  const stoneColor = regTex(makeCanvasTex(256, (g, s) => {
    g.fillStyle = '#cfc2ae';
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 1400; i++) {
      const x = hash2(i, 1) * s, y = hash2(i, 2) * s;
      const w = 4 + hash2(i, 3) * 18, h = 2 + hash2(i, 4) * 7;
      const shade = 182 + Math.floor(hash2(i, 5) * 44);
      g.fillStyle = `rgba(${shade}, ${shade - 10}, ${shade - 24}, 0.26)`;
      g.fillRect(x, y, w, h);
    }
    for (let i = 0; i < 900; i++) {
      const x = hash2(i, 11) * s, y = hash2(i, 12) * s;
      const r = 0.8 + hash2(i, 13) * 2.1;
      g.fillStyle = hash2(i, 14) > 0.5 ? 'rgba(85,74,60,0.22)' : 'rgba(255,248,236,0.20)';
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    g.strokeStyle = 'rgba(72, 62, 50, 0.28)';
    g.lineWidth = 2;
    for (let y = 0; y < s; y += 64) {
      g.beginPath(); g.moveTo(0, y); g.lineTo(s, y); g.stroke();
      const off = (y / 64) % 2 ? 64 : 0;
      for (let x = off; x < s; x += 128) {
        g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 64); g.stroke();
      }
    }
  }, true));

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

  const stoneCrackedColor = regTex(makeCanvasTex(256, (g, s) => {
    g.drawImage(stoneColor.image, 0, 0);
    g.strokeStyle = 'rgba(28, 22, 18, 0.82)';
    g.lineWidth = 3.2;
    for (const seg of [
      [[42, 18], [94, 78], [136, 122], [198, 215]],
      [[136, 122], [210, 92], [244, 118]],
      [[94, 78], [40, 148], [22, 228]],
      [[136, 122], [118, 198], [156, 246]],
    ]) {
      g.beginPath();
      seg.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.stroke();
    }
  }, true));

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

  const woodCrackedColor = regTex(makeCanvasTex(256, (g, s) => {
    g.drawImage(woodColor.image, 0, 0);
    g.strokeStyle = 'rgba(32, 16, 6, 0.85)';
    g.lineWidth = 3;
    for (const seg of [
      [[20, 62], [115, 72], [185, 58], [244, 78]],
      [[62, 180], [140, 165], [220, 192]],
      [[115, 72], [140, 165]],
    ]) {
      g.beginPath();
      seg.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.stroke();
    }
  }, true));

  // ---- 3. Tempered Architectural Glass & Glacial Ice ----
  const glassColor = regTex(makeCanvasTex(256, (g, s) => {
    const gr = g.createLinearGradient(0, 0, s, s);
    gr.addColorStop(0, '#c8f2ff');
    gr.addColorStop(0.5, '#8ad8f0');
    gr.addColorStop(1, '#b4ecff');
    g.fillStyle = gr;
    g.fillRect(0, 0, s, s);
    g.strokeStyle = 'rgba(235, 250, 255, 0.72)';
    g.lineWidth = 14;
    g.strokeRect(7, 7, s - 14, s - 14);
    g.fillStyle = 'rgba(255,255,255,0.28)';
    g.beginPath();
    g.moveTo(s * 0.14, 0); g.lineTo(s * 0.36, 0);
    g.lineTo(0, s * 0.36); g.lineTo(0, s * 0.14);
    g.closePath(); g.fill();
  }, true));

  const glassCrackedColor = regTex(makeCanvasTex(256, (g, s) => {
    g.drawImage(glassColor.image, 0, 0);
    g.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    g.lineWidth = 2.4;
    const cx = s * 0.52, cy = s * 0.48;
    for (let i = 0; i < 11; i++) {
      const ang = (i / 11) * Math.PI * 2 + 0.18;
      g.beginPath();
      g.moveTo(cx, cy);
      const midR = s * (0.20 + hash2(i, 51) * 0.14);
      g.lineTo(cx + Math.cos(ang + 0.08) * midR, cy + Math.sin(ang + 0.08) * midR);
      g.lineTo(cx + Math.cos(ang) * s * 0.56, cy + Math.sin(ang) * s * 0.56);
      g.stroke();
    }
  }, true));

  const iceColor = regTex(makeCanvasTex(256, (g, s) => {
    const gr = g.createLinearGradient(0, 0, s, s);
    gr.addColorStop(0, '#eefaff');
    gr.addColorStop(0.45, '#b6e8ff');
    gr.addColorStop(1, '#dcf4ff');
    g.fillStyle = gr;
    g.fillRect(0, 0, s, s);
    g.strokeStyle = 'rgba(255, 255, 255, 0.62)';
    g.lineWidth = 3;
    for (let i = 0; i < 14; i++) {
      const y = (i / 14) * s;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(s, y + 18);
      g.stroke();
    }
  }, true));

  // ---- 4. Powder Keg Oak Staves + Crimson Hazard Band ----
  const barrelColor = regTex(makeCanvasTex(256, (g, s) => {
    g.fillStyle = '#754424';
    g.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x += 24) {
      g.fillStyle = (x / 24) % 2 ? 'rgba(255,210,150,0.08)' : 'rgba(30,14,4,0.12)';
      g.fillRect(x, 0, 24, s);
      g.strokeStyle = 'rgba(28, 12, 4, 0.55)';
      g.lineWidth = 2;
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x, s); g.stroke();
    }
    g.fillStyle = '#2d3138';
    g.fillRect(0, s * 0.16, s, s * 0.10);
    g.fillRect(0, s * 0.74, s, s * 0.10);
    g.fillStyle = '#d93829';
    g.fillRect(0, s * 0.37, s, s * 0.26);
    g.fillStyle = '#ffd152';
    for (let x = 32; x < s; x += 64) {
      g.beginPath();
      g.moveTo(x, s * 0.42);
      g.lineTo(x + 14, s * 0.50);
      g.lineTo(x, s * 0.58);
      g.lineTo(x - 14, s * 0.50);
      g.closePath();
      g.fill();
    }
  }, true));

  // ---- 5. Courtyard Flagstone Deck Texture ----
  const deckColor = regTex(makeCanvasTex(256, (g, s) => {
    g.fillStyle = '#8b8274';
    g.fillRect(0, 0, s, s);
    const tile = 64;
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        const shade = 148 + Math.floor(hash2(row, col) * 28);
        g.fillStyle = `rgb(${shade}, ${shade - 8}, ${shade - 18})`;
        g.fillRect(col * tile + 3, row * tile + 3, tile - 6, tile - 6);
      }
    }
  }, true));

  // ---- Passthrough PBR Calibration (Constant ~0.03 Ambient Floor + Subtle ~0.16 Fresnel Rim, transmission: 0) ----
  // crack = null, or an sRGB hex: dark jagged fissures / splinter lines drawn over the block in the shader
  // (branch-free cell-edge pattern in metric UV space), so a damaged block reads as cracked even with the
  // hand-painted textures.
  function calibratePassthroughPBR(mat, rimStrength = 0.16, crack = null) {
    if (!mat.emissive || mat.emissive.getHex() === 0x000000) {
      mat.emissive = new Color(0xebe4d8);
      mat.emissiveIntensity = 0.03;
    }
    if ('transmission' in mat) mat.transmission = 0;
    const crackCol = crack === null ? null : new Color(crack);
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uRimStrength = { value: rimStrength };
      shader.uniforms.uRimColor = { value: new Color(0xfff6e4) };
      if (crackCol) shader.uniforms.uCrackColor = { value: crackCol };
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uRimStrength;
          uniform vec3 uRimColor;
          ${crackCol ? `uniform vec3 uCrackColor;
          vec2 _ch(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
          float _crackEdge(vec2 p) {
            vec2 i = floor(p); vec2 f = fract(p);
            float d1 = 8.0; float d2 = 8.0;
            for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
              vec2 g = vec2(float(x), float(y));
              vec2 r = g + _ch(i + g) - f;
              float dd = dot(r, r);
              d2 = min(max(d1, dd), d2);
              d1 = min(d1, dd);
            }
            return 1.0 - smoothstep(0.0, 0.06, sqrt(d2) - sqrt(d1));
          }` : ''}`,
        )
        .replace(
          '#include <dithering_fragment>',
          `float _fresnelRim = pow(1.0 - clamp(abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.0, 1.0), 3.0);
          gl_FragColor.rgb += uRimColor * (_fresnelRim * uRimStrength);
          ${crackCol ? `float _ce = _crackEdge(vMapUv * 3.0 + vec2(0.37, 0.11));
          gl_FragColor.rgb = mix(gl_FragColor.rgb, uCrackColor, _ce * 0.85);` : ''}
          #include <dithering_fragment>`,
        );
    };
    mat.customProgramCacheKey = () => `pw_rim_${rimStrength}_${crack ?? 'n'}`;
    return mat;
  }

  // Ice: no transmission. A clear glacial body with a frost-white Fresnel rim, and inside it diagonal frost
  // fractures and tiny trapped bubbles sampled at three depths along the view ray in the block's own space,
  // so they shift in true stereo when you move your head (branch-free, fixed 3-step loop).
  function iceShader(mat) {
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>
          varying vec3 vIceP; varying vec3 vIceV;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vIceP = position;
          vIceV = position - (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec3 vIceP; varying vec3 vIceV;
          float _ih(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }`)
        .replace('#include <dithering_fragment>', `
          vec3 _V = normalize(vIceV);
          float _fr = 0.0; float _bu = 0.0;
          for (int k = 1; k <= 3; k++) {
            vec3 q = vIceP + _V * (0.011 * float(k));
            float a = abs(sin(dot(q, vec3(0.71, 0.55, 0.43)) * 48.0 + sin(q.y * 70.0) * 0.6));
            float b = abs(sin(dot(q, vec3(-0.42, 0.81, 0.4)) * 37.0 + 1.3));
            _fr += (1.0 - smoothstep(0.0, 0.07, a)) * 0.5 + (1.0 - smoothstep(0.0, 0.05, b)) * 0.35;
            vec3 c = q * 110.0; vec3 id = floor(c); vec3 f = fract(c) - 0.5;
            float h = _ih(id + float(k));
            _bu += (1.0 - smoothstep(0.12, 0.2, length(f))) * step(0.9, h);
          }
          float _rimI = pow(1.0 - clamp(abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.0, 1.0), 2.5);
          gl_FragColor.rgb += vec3(0.92, 0.98, 1.0) * (_fr * 0.18 + _bu * 0.35 + _rimI * 0.35);
          gl_FragColor.a = min(1.0, gl_FragColor.a + _fr * 0.12 + _bu * 0.2 + _rimI * 0.3);
          #include <dithering_fragment>`);
    };
    mat.customProgramCacheKey = () => 'slingshot_ice_parallax';
    return mat;
  }

  // ---- Shared PBR Materials ----
  const stone = regMat(calibratePassthroughPBR(new MeshStandardMaterial({
    color: 0xffffff, map: stoneColor, bumpMap: stoneBump, bumpScale: 0.013,
    roughness: 0.92, metalness: 0.04, vertexColors: true,
  }), 0.16));
  const stoneCracked = regMat(calibratePassthroughPBR(new MeshStandardMaterial({
    color: 0xf0e8de, map: stoneCrackedColor, bumpMap: stoneBump, bumpScale: 0.017,
    roughness: 0.92, metalness: 0.04, vertexColors: true,
  }), 0.15, 0x2a221c));
  const wood = regMat(calibratePassthroughPBR(new MeshStandardMaterial({
    color: 0xffffff, map: woodColor, bumpMap: woodBump, bumpScale: 0.010,
    roughness: 0.8, metalness: 0.05, vertexColors: true,
  }), 0.16));
  const woodCracked = regMat(calibratePassthroughPBR(new MeshStandardMaterial({
    color: 0xebd8c4, map: woodCrackedColor, bumpMap: woodBump, bumpScale: 0.014,
    roughness: 0.84, metalness: 0.05, vertexColors: true,
  }), 0.15, 0x2c1608));
  const glass = regMat(new MeshPhysicalMaterial({
    color: 0xd8f6ff, map: glassColor, roughness: 0.08, metalness: 0.06,
    clearcoat: 1.0, clearcoatRoughness: 0.08, transparent: true, opacity: 0.54,
    transmission: 0, depthWrite: false, side: DoubleSide,
  }));
  const glassCracked = regMat(new MeshPhysicalMaterial({
    color: 0xe6fbff, map: glassCrackedColor, roughness: 0.16, metalness: 0.08,
    clearcoat: 0.85, transparent: true, opacity: 0.70, transmission: 0, depthWrite: false, side: DoubleSide,
  }));
  const ice = regMat(iceShader(new MeshPhysicalMaterial({
    color: 0xc4ecfa, map: iceColor, roughness: 0.06, metalness: 0.04, vertexColors: true,
    clearcoat: 1.0, clearcoatRoughness: 0.05, transparent: true, opacity: 0.6, transmission: 0,
  })));
  const barrel = regMat(calibratePassthroughPBR(new MeshStandardMaterial({
    color: 0xffffff, map: barrelColor, bumpMap: woodBump, bumpScale: 0.012,
    roughness: 0.72, metalness: 0.12, vertexColors: true,
  }), 0.16));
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
  const boulderMat = regMat(calibratePassthroughPBR(new MeshStandardMaterial({
    color: 0xbab0a2, map: stoneColor, bumpMap: stoneBump, bumpScale: 0.020,
    roughness: 0.88, metalness: 0.06,
  }), 0.16));
  const walnut = regMat(calibratePassthroughPBR(new MeshStandardMaterial({
    color: 0x8a5e3c, map: woodColor, bumpMap: woodBump, bumpScale: 0.009,
    roughness: 0.64, metalness: 0.06,
  }), 0.14));
  const leather = regMat(new MeshStandardMaterial({
    color: 0x57331d, emissive: 0x160c06, emissiveIntensity: 0.03,
    roughness: 0.82, metalness: 0.04,
  }));
  const crystalMat = regMat(new MeshPhysicalMaterial({
    color: 0x7ef7ff, emissive: 0x00c8ff, emissiveIntensity: 0.86,
    roughness: 0.10, metalness: 0.10, clearcoat: 1.0, clearcoatRoughness: 0.05, transmission: 0,
  }));
  const crystalCoreGlow = regMat(new MeshBasicMaterial({
    color: 0xc8ffff, transparent: true, opacity: 0.88, toneMapped: false,
  }));
  const cursedObsidian = regMat(new MeshStandardMaterial({
    color: 0x261530, emissive: 0x5a1068, emissiveIntensity: 0.42,
    roughness: 0.24, metalness: 0.45,
  }));
  const cursedGlow = regMat(new MeshBasicMaterial({
    color: 0xf43f8e, toneMapped: false,
  }));
  const deck = regMat(calibratePassthroughPBR(new MeshStandardMaterial({
    color: 0xffffff, map: deckColor, bumpMap: stoneBump, bumpScale: 0.014,
    roughness: 0.88, metalness: 0.04,
  }), 0.14));

  // ---- Unmistakable 3D Ammo Silhouette Materials ----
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

  // ---- Shared Reusable Sub-Geometries ----
  const geos = {
    barrel: createBarrelGeometry(0.058, 0.145),
    urn: createUrnGeometry(0.052, 0.145),
    goldStar: createGoldStarGeometry(0.072, 0.032, 0.022),
    boulder: new DodecahedronGeometry(1, 1),
    crystalOcta: new OctahedronGeometry(0.050, 0),
    crystalPedestal: new CylinderGeometry(0.046, 0.056, 0.026, 8),
    crystalRing: new TorusGeometry(0.058, 0.0065, 8, 20),
    fuse: new CylinderGeometry(0.0055, 0.0065, 0.036, 6),
    bombCollar: new CylinderGeometry(0.020, 0.026, 0.016, 10),
    bombSpike: new ConeGeometry(0.009, 0.022, 5),
    fuseSpark: new SphereGeometry(0.014, 8, 6),
    bracket: new BoxGeometry(0.018, 0.018, 0.018),
    orbSphere: new SphereGeometry(1, 20, 16),
    orbMiniSphere: new SphereGeometry(1, 14, 10),
    orbBand: new TorusGeometry(1.02, 0.10, 8, 24),
    shackle: new TorusGeometry(0.022, 0.0055, 8, 16),
  };

  /**
   * Builds a rich multi-part composite 3D mesh for every fortress block & world gadget.
   */
  let pieceCounter = 0;
  function blockSeed(def) {
    pieceCounter++;
    const n = (def.x ?? 0) * 13.1 + (def.y ?? 0) * 7.7 + (def.z ?? 0) * 3.3 + def.w * 17 + def.h * 29;
    return Number.isFinite(n) && n !== 0 ? n : pieceCounter;
  }

  function buildPieceVisual(def) {
    const root = new Group();
    let mainMesh = null;

    if (def.material === 'crystal') {
      const base = new Mesh(geos.crystalPedestal, brass);
      base.position.y = -def.h * 0.5 + 0.013;
      const prism = new Mesh(geos.crystalOcta, crystalMat);
      prism.scale.set(0.95, 1.38, 0.95);
      prism.position.y = 0.012;
      const heart = new Mesh(geos.crystalOcta, crystalCoreGlow);
      heart.scale.set(0.45, 0.70, 0.45);
      heart.position.y = 0.012;
      const ring = new Mesh(geos.crystalRing, brass);
      ring.position.y = 0.012;
      ring.rotation.x = Math.PI * 0.38;
      root.add(base, prism, heart, ring);
      root.userData.animCrystal = { prism, ring, heart };
      mainMesh = prism;
    } else if (def.material === 'tnt') {
      const body = new Mesh(geos.barrel, barrel);
      const fuse = new Mesh(geos.fuse, leather);
      fuse.position.set(0.008, def.h * 0.5 + 0.012, 0);
      fuse.rotation.z = -0.22;
      const spark = new Mesh(geos.fuseSpark, fuseGlow);
      spark.position.set(0.014, def.h * 0.5 + 0.028, 0);
      root.add(body, fuse, spark);
      root.userData.animFuse = spark;
      mainMesh = body;
    } else if (def.material === 'boulder') {
      const r = def.radius ?? def.w * 0.5;
      const rock = new Mesh(geos.boulder, boulderMat);
      rock.scale.setScalar(r * 0.98);
      const bandA = new Mesh(geos.orbBand, darkIron);
      bandA.scale.setScalar(r * 0.96);
      bandA.rotation.x = Math.PI * 0.25;
      const bandB = new Mesh(geos.orbBand, brass);
      bandB.scale.setScalar(r * 0.94);
      bandB.rotation.y = Math.PI * 0.5;
      root.add(rock, bandA, bandB);
      mainMesh = rock;
    } else if (def.material === 'glassLink') {
      const linkGeo = createChamferBoxGeometry(def.w, def.h * 0.82, def.d);
      const linkMesh = new Mesh(linkGeo, crystalMat);
      const topShackle = new Mesh(geos.shackle, brass);
      topShackle.position.y = def.h * 0.42;
      const botShackle = new Mesh(geos.shackle, brass);
      botShackle.position.y = -def.h * 0.42;
      root.add(linkMesh, topShackle, botShackle);
      root.userData.ownedGeos = [linkGeo];
      root.userData.animLink = linkMesh;
      mainMesh = linkMesh;
    } else if (def.material === 'pendulumWeight') {
      const geo = createChamferBoxGeometry(def.w, def.h, def.d);
      const body = new Mesh(geo, darkIron);
      const ring = new Mesh(geos.shackle, brightBrass);
      ring.position.y = def.h * 0.5 + 0.014;
      const rim = new Mesh(geos.bracket, brightBrass);
      rim.scale.set((def.w * 1.04) / 0.018, 0.95, (def.d * 1.04) / 0.018);
      rim.position.y = -def.h * 0.36;
      root.add(body, ring, rim);
      root.userData.ownedGeos = [geo];
      mainMesh = body;
    } else if (def.material === 'ricochet') {
      const geo = createChamferBoxGeometry(def.w, def.h, def.d, 0.008);
      const plate = new Mesh(geo, brightBrass);
      const stripe = new Mesh(geos.bracket, fuseGlow);
      stripe.scale.set((def.w * 0.84) / 0.018, 0.28, (def.d * 1.06) / 0.018);
      stripe.position.y = def.h * 0.5 + 0.002;
      const backBar = new Mesh(geos.bracket, darkIron);
      backBar.scale.set((def.w * 0.92) / 0.018, 0.55, (def.d * 0.72) / 0.018);
      backBar.position.y = -def.h * 0.48;
      root.add(plate, stripe, backBar);
      root.userData.ownedGeos = [geo];
      mainMesh = plate;
    } else if (def.material === 'ice') {
      const geo = finishBlockColors(createChamferBoxGeometry(def.w, def.h, def.d, null, 2, BLOCK_UV_SCALE), blockSeed(def), 'ice');
      const slab = new Mesh(geo, ice);
      const frostCap = new Mesh(geos.bracket, crystalCoreGlow);
      frostCap.scale.set((def.w * 0.92) / 0.018, 0.22, (def.d * 0.92) / 0.018);
      frostCap.position.y = def.h * 0.46;
      root.add(slab, frostCap);
      root.userData.ownedGeos = [geo];
      mainMesh = slab;
    } else if (def.material === 'swayPlatform') {
      const geo = createChamferBoxGeometry(def.w, def.h, def.d);
      const deckMesh = new Mesh(geo, walnut);
      for (const s of [-1, 1]) {
        const bumper = new Mesh(geos.bracket, brightBrass);
        bumper.scale.set(1.2, (def.h * 1.15) / 0.018, (def.d * 1.06) / 0.018);
        bumper.position.set(s * (def.w * 0.5 - 0.012), 0, 0);
        root.add(bumper);
      }
      const rail = new Mesh(geos.bracket, darkIron);
      rail.scale.set((def.w * 0.85) / 0.018, 0.45, 0.75);
      rail.position.y = -def.h * 0.62;
      root.add(deckMesh, rail);
      root.userData.ownedGeos = [geo];
      mainMesh = deckMesh;
    } else if (def.material === 'cursedUrn') {
      const body = new Mesh(geos.urn, cursedObsidian);
      const runeRing = new Mesh(geos.crystalRing, cursedGlow);
      runeRing.scale.setScalar(0.92);
      runeRing.rotation.x = Math.PI * 0.5;
      const halo = new Mesh(geos.crystalRing, cursedGlow);
      halo.scale.setScalar(0.72);
      halo.position.y = 0.042;
      halo.rotation.x = Math.PI * 0.35;
      root.add(body, runeRing, halo);
      root.userData.animHazard = { runeRing, halo };
      mainMesh = body;
    } else {
      const isWood = def.material === 'wood';
      let geo = createChamferBoxGeometry(def.w, def.h, def.d, null, 2, BLOCK_UV_SCALE, isWood);
      geo = finishBlockColors(geo, blockSeed(def), def.material);
      if (isWood) geo = addIronStraps(geo, def.w, def.h, def.d); // same draw call as the plank
      const mat = def.material === 'stone' ? stone : (def.material === 'glass' ? glass : wood);
      mainMesh = new Mesh(geo, mat);
      root.add(mainMesh);
      root.userData.ownedGeos = [geo];
      if (def.material === 'glass') {
        const mullionH = new Mesh(geos.bracket, brass);
        mullionH.scale.set((def.w * 1.03) / 0.018, 0.45, (def.d * 1.06) / 0.018);
        mullionH.position.y = def.h * 0.5 - 0.004;
        const mullionB = mullionH.clone();
        mullionB.position.y = -def.h * 0.5 + 0.004;
        root.add(mullionH, mullionB);
      }
    }

    root.userData.mainMesh = mainMesh;
    return root;
  }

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

  function setCrackedVisual(pieceRoot, materialKey) {
    const mesh = pieceRoot.userData.mainMesh;
    if (!mesh) return;
    if (materialKey === 'stone') mesh.material = stoneCracked;
    else if (materialKey === 'wood') mesh.material = woodCracked;
    else if (materialKey === 'glass') mesh.material = glassCracked;
  }

  const textureSyncListeners = [];
  let activeWorldWoodTex = null;
  let activeWorldStoneTex = null;

  function applyWorldTextures({ woodTex = null, stoneTex = null, woodNormal = null, stoneNormal = null } = {}) {
    activeWorldWoodTex = woodTex;
    activeWorldStoneTex = stoneTex;

    const nextWood = woodTex || woodColor;
    const nextStone = stoneTex || stoneColor;
    const setNormal = (m, n, bump, s) => {
      m.normalMap = n;
      m.normalScale.set(s, s);
      m.bumpMap = n ? null : bump;
      m.needsUpdate = true;
    };

    wood.map = nextWood;
    setNormal(wood, woodNormal, woodBump, 0.9);
    woodCracked.map = woodTex ? nextWood : woodCrackedColor;
    woodCracked.color.setHex(woodTex ? 0xd8c4ae : 0xebd8c4);
    setNormal(woodCracked, woodNormal, woodBump, 0.9);
    walnut.map = nextWood;
    setNormal(walnut, woodNormal, woodBump, 0.7);

    stone.map = nextStone;
    setNormal(stone, stoneNormal, stoneBump, 1.0);
    stoneCracked.map = stoneTex ? nextStone : stoneCrackedColor;
    stoneCracked.color.setHex(stoneTex ? 0xd6cec4 : 0xf0e8de);
    setNormal(stoneCracked, stoneNormal, stoneBump, 1.0);
    boulderMat.map = nextStone;
    setNormal(boulderMat, stoneNormal, stoneBump, 1.0);
    deck.map = stoneTex || deckColor;
    deck.needsUpdate = true;

    for (let i = 0; i < textureSyncListeners.length; i++) {
      textureSyncListeners[i]({ woodTex: nextWood, stoneTex: nextStone, woodNormal, stoneNormal, hasWorldWood: Boolean(woodTex), hasWorldStone: Boolean(stoneTex) });
    }
  }

  function onTexturesUpdated(fn) {
    if (typeof fn !== 'function') return;
    textureSyncListeners.push(fn);
    if (activeWorldWoodTex || activeWorldStoneTex) {
      fn({
        woodTex: activeWorldWoodTex || woodColor,
        stoneTex: activeWorldStoneTex || stoneColor,
        hasWorldWood: Boolean(activeWorldWoodTex),
        hasWorldStone: Boolean(activeWorldStoneTex),
      });
    }
  }

  function dispose() {
    textureSyncListeners.length = 0;
    for (const g of Object.values(geos)) g.dispose();
    for (const m of materials) m.dispose();
    for (const t of textures) t.dispose();
  }

  return {
    materials: {
      stone, stoneCracked, wood, woodCracked, glass, glassCracked, ice,
      barrel, brass, brightBrass, goldStarMat, darkIron, boulderMat, walnut, leather,
      crystalMat, crystalCoreGlow, cursedObsidian, cursedGlow,
      deck, ammoIron, ammoSplit, ammoBlast, fuseGlow,
    },
    buildPieceVisual,
    buildAmmoOrbMesh,
    buildGoldStarMesh,
    setCrackedVisual,
    applyWorldTextures,
    onTexturesUpdated,
    dispose,
  };
}
