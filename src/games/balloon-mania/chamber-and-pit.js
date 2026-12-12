// Balloon Mania — Studio-Grade Protruding +18 cm Beveled Toy-Factory Brass
// Boiler Arch & Carnival Enamel Wall Chamber (stencil bit 0x80), brushed PBR
// brass + clearcoat enamel textures, sealed beveled aperture throat, watch-crystal
// glass pressure dial, flat-topped cylinder liquid columns + bubbles, embossed
// starburst slappable wall button, lit warm-furnace factory interior with skylight
// beams & pear-shaped reserve balloons, and textured subterranean pit (0x02) with
// spinning exhaust turbine & tall soft-fading golden telegraph plume.
import {
  Group, Mesh, InstancedMesh, BoxGeometry, CylinderGeometry, TorusGeometry,
  SphereGeometry, PlaneGeometry, CircleGeometry, ConeGeometry, LatheGeometry,
  ExtrudeGeometry, Shape, Path,
  MeshStandardMaterial, MeshPhysicalMaterial, MeshBasicMaterial,
  CanvasTexture, SRGBColorSpace,
  Color, Matrix4, Vector2, Vector3, Quaternion, Float32BufferAttribute,
  AlwaysStencilFunc, EqualStencilFunc, ReplaceStencilOp, KeepStencilOp,
  DoubleSide, DynamicDrawUsage,
  CustomBlending, AddEquation, SrcAlphaFactor, OneFactor, ZeroFactor,
} from '@iwsdk/core';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, clamp01 } from './logic.js';
import { createStudioPbrMaps } from './pbr-textures.js';

export const WORLD_STENCIL_BIT = 0x80; // Recessed wall chamber behind PlayWall (NEVER 0x04)
export const PIT_STENCIL_BIT = 0x02;   // Subterranean floor launcher pit

const GLOW_BLEND = {
  blending: CustomBlending,
  blendEquation: AddEquation,
  blendEquationAlpha: AddEquation,
  blendSrc: SrcAlphaFactor,
  blendDst: OneFactor,
  blendSrcAlpha: ZeroFactor,
  blendDstAlpha: OneFactor,
};

// Prepare geometry with uniform non-indexed position + normal + triplanar world UVs + vertex color
// so mergeGeometries works cleanly across ExtrudeGeometry, Torus, Cylinder, Box, and Sphere!
function prepTexturedGeo(srcGeo, colorHex = 0xffffff, uvScale = 2.4, colorFn = null) {
  const g = srcGeo.index ? srcGeo.toNonIndexed() : srcGeo.clone();
  if (!g.attributes.normal) g.computeVertexNormals();
  const pos = g.attributes.position;
  const norm = g.attributes.normal;
  const cols = new Float32Array(pos.count * 3);
  const uvs = new Float32Array(pos.count * 2);
  const c = new Color(colorHex);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (colorFn) colorFn(x, y, z, c);
    cols[i * 3] = c.r;
    cols[i * 3 + 1] = c.g;
    cols[i * 3 + 2] = c.b;

    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const nz = Math.abs(norm.getZ(i));
    if (ny >= nx && ny >= nz) {
      uvs[i * 2] = x * uvScale;
      uvs[i * 2 + 1] = z * uvScale;
    } else if (nx >= ny && nx >= nz) {
      uvs[i * 2] = z * uvScale;
      uvs[i * 2 + 1] = y * uvScale;
    } else {
      uvs[i * 2] = x * uvScale;
      uvs[i * 2 + 1] = y * uvScale;
    }
  }
  g.setAttribute('color', new Float32BufferAttribute(cols, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  srcGeo.dispose();
  return g;
}

function placedGeo(geo, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  if (sx !== 1 || sy !== 1 || sz !== 1) geo.scale(sx, sy, sz);
  if (rx) geo.rotateX(rx);
  if (ry) geo.rotateY(ry);
  if (rz) geo.rotateZ(rz);
  if (x || y || z) geo.translate(x, y, z);
  return geo;
}

// Helper: Rounded rectangle Shape with optional centered rectangular aperture Path hole
function makeFrameShape(outerW, outerH, cornerR, holeW = 0, holeH = 0) {
  const hw = outerW * 0.5;
  const hh = outerH * 0.5;
  const r = Math.min(cornerR, hw * 0.45, hh * 0.45);
  const s = new Shape();
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  if (holeW > 0 && holeH > 0) {
    const ihw = holeW * 0.5;
    const ihh = holeH * 0.5;
    const hole = new Path();
    hole.moveTo(-ihw, -ihh);
    hole.lineTo(-ihw, ihh);
    hole.lineTo(ihw, ihh);
    hole.lineTo(ihw, -ihh);
    hole.closePath();
    s.holes.push(hole);
  }
  return s;
}

// Pear-shaped Pixar balloon lathe for swirling factory reserve balloons (16 segs inside vault)
function createReserveBalloonGeo() {
  const pts = [
    new Vector2(0.001, -1.14),
    new Vector2(0.11,  -1.12),
    new Vector2(0.055, -1.04),
    new Vector2(0.18,  -0.94),
    new Vector2(0.50,  -0.72),
    new Vector2(0.82,  -0.36),
    new Vector2(0.98,   0.04),
    new Vector2(0.99,   0.36),
    new Vector2(0.80,   0.72),
    new Vector2(0.44,   0.95),
    new Vector2(0.001,  1.04),
  ];
  const geo = new LatheGeometry(pts, 16);
  geo.computeVertexNormals();
  return geo;
}

// ---- Procedural Vintage Brass Pressure Dial Texture (Zero Text) ----
function createPressureDialTexture(aniso = 4) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const cx = 128, cy = 128;

  const bg = ctx.createRadialGradient(cx, cy - 16, 12, cx, cy, 124);
  bg.addColorStop(0.00, '#fffcf2');
  bg.addColorStop(0.72, '#f5e6c8');
  bg.addColorStop(0.90, '#d6ba86');
  bg.addColorStop(1.00, '#8d6a32');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(cx, cy, 124, 0, Math.PI * 2);
  ctx.fill();

  // Inner brass chapter ring shadow
  ctx.strokeStyle = 'rgba(72, 46, 16, 0.45)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(cx, cy, 114, 0, Math.PI * 2);
  ctx.stroke();

  const startA = Math.PI * 0.75;
  const spanA = Math.PI * 1.5;
  const zones = [
    [0.00, 0.48, '#28a86b'],
    [0.48, 0.76, '#f4a21d'],
    [0.76, 1.00, '#e32636'],
  ];
  ctx.lineWidth = 20;
  ctx.lineCap = 'butt';
  for (const [a0, a1, col] of zones) {
    ctx.strokeStyle = col;
    ctx.beginPath();
    ctx.arc(cx, cy, 90, startA + spanA * a0, startA + spanA * a1);
    ctx.stroke();
  }

  for (let i = 0; i <= 20; i++) {
    const f = i / 20;
    const a = startA + spanA * f;
    const major = i % 5 === 0;
    const r0 = major ? 65 : 75;
    const r1 = 102;
    ctx.strokeStyle = f >= 0.76 ? '#6a0f18' : '#2d2318';
    ctx.lineWidth = major ? 5 : 2.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }

  // Diegetic balloon emblem at bottom of dial
  ctx.fillStyle = '#d62839';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 56, 11, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.68)';
  ctx.beginPath();
  ctx.ellipse(cx - 4, cy + 51, 3, 5, -0.3, 0, Math.PI * 2);
  ctx.fill();

  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = Math.max(1, Math.min(4, aniso | 0));
  tex.needsUpdate = true;
  return tex;
}

// ---- Procedural Physical Flip-Drum Numeric Pop & Combo Counter (Zero Words) ----
function createCounterCanvas(aniso = 4) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = Math.max(1, Math.min(4, aniso | 0));

  let lastPops = -1;
  let lastCombo = -1;

  function draw(pops, combo) {
    const p = Math.max(0, Math.min(9999, Math.floor(pops)));
    const cb = Math.max(0, Math.min(99, Math.floor(combo)));
    if (p === lastPops && cb === lastCombo) return;
    lastPops = p;
    lastCombo = cb;

    const bg = ctx.createLinearGradient(0, 0, 0, 128);
    bg.addColorStop(0, '#2a1218');
    bg.addColorStop(1, '#15080b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 128);

    ctx.strokeStyle = '#d8a642';
    ctx.lineWidth = 6;
    ctx.strokeRect(5, 5, 246, 118);

    const digits = String(p).padStart(4, '0');
    const tileW = 46;
    const tileH = 74;
    const startX = 18;
    const tileY = 26;
    for (let i = 0; i < 4; i++) {
      const tx = startX + i * (tileW + 6);
      const tg = ctx.createLinearGradient(0, tileY, 0, tileY + tileH);
      tg.addColorStop(0, '#232026');
      tg.addColorStop(0.49, '#332e38');
      tg.addColorStop(0.51, '#19161d');
      tg.addColorStop(1, '#26222b');
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.roundRect(tx, tileY, tileW, tileH, 7);
      ctx.fill();

      const isLeadingZero = i < 3 && p < Math.pow(10, 3 - i);
      ctx.fillStyle = isLeadingZero ? '#5e5563' : '#fff5d6';
      ctx.font = '800 50px ui-monospace, "SF Mono", Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(digits[i], tx + tileW * 0.5, tileY + tileH * 0.52);

      ctx.strokeStyle = 'rgba(0,0,0,0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(tx + 2, tileY + tileH * 0.5);
      ctx.lineTo(tx + tileW - 2, tileY + tileH * 0.5);
      ctx.stroke();
    }

    if (cb >= 2) {
      const bx = 178, by = 12, bw = 66, bh = 32;
      ctx.fillStyle = cb >= 5 ? '#ffbe2e' : '#ff3b5c';
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 9);
      ctx.fill();
      ctx.strokeStyle = '#fff5d6';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = cb >= 5 ? '#261204' : '#ffffff';
      ctx.font = '900 22px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`×${cb}`, bx + bw * 0.5, by + bh * 0.54);
    }

    tex.needsUpdate = true;
  }

  draw(0, 0);
  return { tex, draw };
}

// ---- Procedural Soft Circular Contact-Shadow Texture (Octagonal Floor Pit) ----
function createContactRingTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);
  const g = ctx.createRadialGradient(128, 128, 66, 128, 128, 126);
  g.addColorStop(0.00, 'rgba(12, 8, 14, 0.0)');
  g.addColorStop(0.32, 'rgba(12, 8, 14, 0.62)');
  g.addColorStop(0.68, 'rgba(12, 8, 14, 0.28)');
  g.addColorStop(1.00, 'rgba(12, 8, 14, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

// ---- Procedural Rounded-Rectangle Architectural Contact-Shadow Skirt (Wall Frame) ----
function createRectContactShadowTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  ctx.save();
  ctx.shadowColor = 'rgba(10, 6, 12, 0.72)';
  ctx.shadowBlur = 24;
  ctx.fillStyle = 'rgba(10, 6, 12, 0.58)';
  ctx.beginPath();
  ctx.roundRect(26, 26, 204, 204, 24);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = 'rgba(0,0,0,1)';
  ctx.beginPath();
  ctx.roundRect(44, 44, 168, 168, 12);
  ctx.fill();
  ctx.restore();

  const tex = new CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export function createChamberAndPit({
  parent, PW, PH, floorY, envMap = null, maxAniso = 4, initialPitPos = null,
}) {
  const root = new Group();
  parent.add(root);

  const outerW = PW * 0.92;
  const outerH = PH * 0.90;
  const frameThick = clamp(PW * 0.068, 0.085, 0.135);
  const protrudeZ = 0.18;
  const wallHalfX = Math.max(0.42, outerW * 0.5 - frameThick);
  const wallHalfY = Math.max(0.32, outerH * 0.5 - frameThick);
  const pitRadius = 0.43;

  const disposables = [];
  const warmMaterials = [];

  const pbr = createStudioPbrMaps(maxAniso);
  disposables.push(pbr);

  const envOpts = envMap ? { envMap, envMapIntensity: 1.55 } : {};
  const enamelEnvOpts = envMap ? { envMap, envMapIntensity: 1.25 } : {};

  // =========================================================================
  // 1. BEVELED +18 cm BRUSHED-BRASS BOILER ARCH, SEALED THROAT & ENAMEL FRAME
  // =========================================================================
  const housingGroup = new Group();
  root.add(housingGroup);

  const brassParts = [];
  const enamelParts = [];

  const hw = outerW * 0.5;
  const hh = outerH * 0.5;
  const innerW = wallHalfX * 2;
  const innerH = wallHalfY * 2;

  // 1a. Beveled ExtrudeGeometry outer brass frame (replaces sharp BoxGeometry rails!)
  const outerShape = makeFrameShape(outerW - 0.024, outerH - 0.024, 0.055, innerW + 0.022, innerH + 0.022);
  const outerExtrude = new ExtrudeGeometry(outerShape, {
    depth: protrudeZ - 0.028,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.012,
    bevelSegments: 3,
    curveSegments: 10,
  });
  brassParts.push(prepTexturedGeo(placedGeo(outerExtrude, 0, 0, 0.014), 0xf6e6c2, 2.2));

  // 1b. Sealed Deep Beveled Inner Aperture Throat (z = -0.06 to +0.175 -> ZERO oblique viewing gaps!)
  const throatShape = makeFrameShape(innerW + 0.056, innerH + 0.056, 0.016, innerW - 0.002, innerH - 0.002);
  const throatExtrude = new ExtrudeGeometry(throatShape, {
    depth: protrudeZ + 0.048,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 2,
    curveSegments: 6,
  });
  brassParts.push(prepTexturedGeo(placedGeo(throatExtrude, 0, 0, -0.056), 0xc7953c, 2.8));

  // 1c. Glossy Beveled Carnival Enamel Face Inlay Frame
  const enamelOuterW = outerW - frameThick * 0.34;
  const enamelOuterH = outerH - frameThick * 0.34;
  const enamelHoleW = innerW + frameThick * 0.36;
  const enamelHoleH = innerH + frameThick * 0.36;
  const enamelFrameShape = makeFrameShape(enamelOuterW, enamelOuterH, 0.042, enamelHoleW, enamelHoleH);
  const enamelFrameGeo = new ExtrudeGeometry(enamelFrameShape, {
    depth: 0.026,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.007,
    bevelSegments: 3,
    curveSegments: 10,
  });
  enamelParts.push(prepTexturedGeo(placedGeo(enamelFrameGeo, 0, 0, protrudeZ - 0.002), 0xffffff, 2.0));

  // 1d. Compact Sleek Beveled Elliptical Victorian/Pixar Boiler Arch (+17 cm crest, never hits ceilings!)
  const archW = Math.min(outerW * 0.32, 0.48);
  const archH = 0.165;
  const archBaseY = hh - frameThick * 0.12;
  const archScaleY = archH / archW;

  const archShape = new Shape();
  archShape.absellipse(0, 0, archW * 0.92, archH * 0.92, 0, Math.PI, false, 0);
  archShape.closePath();
  const archExtrude = new ExtrudeGeometry(archShape, {
    depth: protrudeZ * 0.72,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.010,
    bevelSegments: 3,
    curveSegments: 22,
  });
  enamelParts.push(prepTexturedGeo(placedGeo(archExtrude, 0, archBaseY, 0.022), 0xf8e8e8, 2.0));

  brassParts.push(
    prepTexturedGeo(placedGeo(new TorusGeometry(archW, 0.034, 12, 26, Math.PI), 0, archBaseY, protrudeZ * 0.74, 0, 0, 0, 1, archScaleY, 1), 0xfff0cc, 3.0),
    prepTexturedGeo(placedGeo(new TorusGeometry(archW * 0.85, 0.018, 10, 24, Math.PI), 0, archBaseY, protrudeZ * 0.96, 0, 0, 0, 1, archScaleY, 1), 0xfff5d8, 3.2),
    // Compact riveted brass crown dome & pressure crest at arch apex
    prepTexturedGeo(placedGeo(new CylinderGeometry(0.048, 0.068, 0.042, 16), 0, archBaseY + archH + 0.010, protrudeZ * 0.65), 0xf7e1ad, 3.5),
    prepTexturedGeo(placedGeo(new SphereGeometry(0.048, 14, 10), 0, archBaseY + archH + 0.032, protrudeZ * 0.65), 0xfff3cc, 3.5),
  );

  // Brass rivets studded cleanly along the compact elliptical arch
  for (let i = 1; i < 8; i++) {
    const a = (i / 8) * Math.PI;
    const rx = Math.cos(a) * (archW * 0.94);
    const ry = archBaseY + Math.sin(a) * (archH * 0.94);
    brassParts.push(
      prepTexturedGeo(placedGeo(new SphereGeometry(0.013, 8, 6), rx, ry, protrudeZ * 0.96), 0xfff3c8, 4.0),
    );
  }

  // 4 chunky beveled corner flange medallions + perimeter brass rivets
  const corners = [
    [-hw + frameThick * 0.45, +hh - frameThick * 0.45],
    [+hw - frameThick * 0.45, +hh - frameThick * 0.45],
    [-hw + frameThick * 0.45, -hh + frameThick * 0.45],
    [+hw - frameThick * 0.45, -hh + frameThick * 0.45],
  ];
  for (const [cx, cy] of corners) {
    brassParts.push(
      prepTexturedGeo(placedGeo(new CylinderGeometry(frameThick * 0.66, frameThick * 0.74, protrudeZ + 0.045, 12), cx, cy, protrudeZ * 0.5 + 0.014, Math.PI * 0.5, 0, Math.PI / 12), 0xf7e3b2, 3.0),
      prepTexturedGeo(placedGeo(new TorusGeometry(frameThick * 0.56, 0.010, 8, 16), cx, cy, protrudeZ + 0.034), 0xfff3cc, 4.0),
    );
    enamelParts.push(
      prepTexturedGeo(placedGeo(new SphereGeometry(frameThick * 0.36, 12, 10), cx, cy, protrudeZ + 0.034), 0xf0d8d8, 3.0),
    );
  }

  const rivetCountX = Math.max(6, Math.round(outerW * 5));
  for (let i = 1; i < rivetCountX; i++) {
    const rx = -hw + (outerW * i) / rivetCountX;
    brassParts.push(
      prepTexturedGeo(placedGeo(new SphereGeometry(0.012, 8, 6), rx, hh - frameThick * 0.5, protrudeZ + 0.032), 0xfff2c2, 4.0),
      prepTexturedGeo(placedGeo(new SphereGeometry(0.012, 8, 6), rx, -(hh - frameThick * 0.5), protrudeZ + 0.032), 0xfff2c2, 4.0),
    );
  }

  // Twin side brass caps & pipe fittings holding the Illuminated Glass Pressure Tubes
  const tubeX = hw + 0.056;
  const tubeH = innerH * 0.72;
  const tubeR = 0.034;
  const tubeZ = protrudeZ * 0.68;
  for (const side of [-1, 1]) {
    const px = side * tubeX;
    brassParts.push(
      prepTexturedGeo(placedGeo(new CylinderGeometry(tubeR * 1.32, tubeR * 1.40, 0.048, 16), px, tubeH * 0.5 + 0.022, tubeZ), 0xf5dfac, 3.5),
      prepTexturedGeo(placedGeo(new CylinderGeometry(tubeR * 1.40, tubeR * 1.32, 0.048, 16), px, -tubeH * 0.5 - 0.022, tubeZ), 0xf5dfac, 3.5),
      prepTexturedGeo(placedGeo(new TorusGeometry(tubeR * 1.24, 0.010, 8, 18), px, 0, tubeZ, Math.PI * 0.5), 0xfff0c4, 4.0),
      prepTexturedGeo(placedGeo(new CylinderGeometry(0.022, 0.022, 0.09, 10), side * (hw + 0.015), tubeH * 0.5 + 0.022, tubeZ, 0, 0, Math.PI * 0.5), 0xd8a84c, 3.5),
      prepTexturedGeo(placedGeo(new CylinderGeometry(0.022, 0.022, 0.09, 10), side * (hw + 0.015), -tubeH * 0.5 - 0.022, tubeZ, 0, 0, Math.PI * 0.5), 0xd8a84c, 3.5),
      prepTexturedGeo(placedGeo(new CylinderGeometry(0.014, 0.022, 0.045, 10), px, tubeH * 0.5 + 0.064, tubeZ), 0xfff1c4, 4.0),
    );
  }

  // Dial bezel (top-left) & Counter bezel (top-right)
  const dialPos = new Vector3(-hw + frameThick * 0.5 + 0.14, hh - frameThick * 0.25 + 0.02, protrudeZ + 0.045);
  const dialR = clamp(PW * 0.064, 0.088, 0.125);
  brassParts.push(
    prepTexturedGeo(placedGeo(new CylinderGeometry(dialR * 1.16, dialR * 1.26, 0.058, 24), dialPos.x, dialPos.y, dialPos.z - 0.014, Math.PI * 0.5), 0xf7e3b2, 3.0),
    prepTexturedGeo(placedGeo(new TorusGeometry(dialR * 1.08, 0.015, 10, 28), dialPos.x, dialPos.y, dialPos.z + 0.018), 0xfff5d4, 3.5),
  );

  const counterW = clamp(PW * 0.16, 0.21, 0.29);
  const counterH = counterW * 0.50;
  const counterPos = new Vector3(hw - frameThick * 0.5 - counterW * 0.5 - 0.04, hh - frameThick * 0.25 + 0.02, protrudeZ + 0.042);
  const counterBezelShape = makeFrameShape(counterW + 0.038, counterH + 0.038, 0.018);
  const counterBezelGeo = new ExtrudeGeometry(counterBezelShape, {
    depth: 0.042,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
    curveSegments: 6,
  });
  brassParts.push(prepTexturedGeo(placedGeo(counterBezelGeo, counterPos.x, counterPos.y, counterPos.z - 0.032), 0xf4dca4, 3.0));

  // Tactile Embossed Starburst Wall Button machined brass spring collar (lower-right chest reach)
  const buttonR = 0.064;
  const buttonPos = new Vector3(
    hw - frameThick * 0.35,
    clamp(-hh * 0.32, -0.35, -0.10),
    protrudeZ + 0.034,
  );
  brassParts.push(
    prepTexturedGeo(placedGeo(new CylinderGeometry(buttonR * 1.28, buttonR * 1.44, 0.058, 22), buttonPos.x, buttonPos.y, buttonPos.z - 0.018, Math.PI * 0.5), 0xf7e2ae, 3.2),
    prepTexturedGeo(placedGeo(new TorusGeometry(buttonR * 1.18, 0.014, 10, 24), buttonPos.x, buttonPos.y, buttonPos.z + 0.010), 0xfff5d4, 3.8),
    prepTexturedGeo(placedGeo(new TorusGeometry(buttonR * 1.02, 0.007, 8, 22), buttonPos.x, buttonPos.y, buttonPos.z + 0.018), 0xdfac44, 4.0),
  );

  const brassGeo = mergeGeometries(brassParts, false);
  const enamelGeo = mergeGeometries(enamelParts, false);
  brassParts.forEach(g => g.dispose());
  enamelParts.forEach(g => g.dispose());

  // Studio Brushed Brass PBR (albedo + linear roughness + bump + PMREM envMap!)
  const brassMat = new MeshStandardMaterial({
    map: pbr.brassMap,
    roughnessMap: pbr.brassRoughMap,
    bumpMap: pbr.brassBumpMap,
    bumpScale: 0.0035,
    vertexColors: true,
    metalness: 0.84,
    roughness: 0.92, // multiplied by brassRoughMap (~0.18..0.37) -> authentic brushed brass!
    ...envOpts,
  });
  // Glossy Carnival Enamel Clearcoat PBR (ZERO extra render pass / zero transmission!)
  const enamelMat = new MeshPhysicalMaterial({
    map: pbr.enamelMap,
    vertexColors: true,
    metalness: 0.12,
    roughness: 0.22,
    clearcoat: 0.92,
    clearcoatRoughness: 0.09,
    ...enamelEnvOpts,
  });

  const brassMesh = new Mesh(brassGeo, brassMat);
  const enamelMesh = new Mesh(enamelGeo, enamelMat);
  housingGroup.add(brassMesh, enamelMesh);
  disposables.push(brassGeo, enamelGeo, brassMat, enamelMat);
  warmMaterials.push(brassMat, enamelMat);

  // ---- Physically Slappable Embossed Starburst Red-Enamel Wall Button Plunger ----
  const btnGeo = new SphereGeometry(buttonR, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56);
  btnGeo.rotateX(Math.PI * 0.5);
  // Planar front projection UV so the golden 8-point starburst emblem sits dead-center facing player!
  {
    const bPos = btnGeo.attributes.position;
    const bUv = btnGeo.attributes.uv;
    const invDiam = 1 / (buttonR * 2.02);
    for (let i = 0; i < bPos.count; i++) {
      bUv.setXY(i, bPos.getX(i) * invDiam + 0.5, bPos.getY(i) * invDiam + 0.5);
    }
    bUv.needsUpdate = true;
  }
  const btnMat = new MeshPhysicalMaterial({
    map: pbr.buttonCapMap,
    emissive: 0x7a0d1c,
    emissiveIntensity: 0.45,
    metalness: 0.12,
    roughness: 0.16,
    clearcoat: 0.95,
    clearcoatRoughness: 0.08,
    ...enamelEnvOpts,
  });
  const buttonMesh = new Mesh(btnGeo, btnMat);
  buttonMesh.position.set(buttonPos.x, buttonPos.y, buttonPos.z + 0.004);
  housingGroup.add(buttonMesh);
  disposables.push(btnGeo, btnMat);
  warmMaterials.push(btnMat);

  // ---- Twin Illuminated Glass Pressure Tubes (Glass + Flat-Topped Cylinder Liquid + Meniscus + Bubbles) ----
  const glassParts = [
    placedGeo(new CylinderGeometry(tubeR, tubeR, tubeH, 16, 1, true), -tubeX, 0, tubeZ),
    placedGeo(new CylinderGeometry(tubeR, tubeR, tubeH, 16, 1, true), +tubeX, 0, tubeZ),
  ];
  const glassGeo = mergeGeometries(glassParts, false);
  glassParts.forEach(g => g.dispose());
  const glassMat = new MeshPhysicalMaterial({
    color: 0xeaf8ff,
    metalness: 0.16,
    roughness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    ...envOpts,
  });
  const glassMesh = new Mesh(glassGeo, glassMat);
  glassMesh.renderOrder = 3;
  housingGroup.add(glassMesh);
  disposables.push(glassGeo, glassMat);
  warmMaterials.push(glassMat);

  // 2 true flat-topped pressurized liquid cylinder columns (replaces stretched ellipsoids!)
  const liquidGeo = new CylinderGeometry(1, 1, 1, 14);
  const liquidMat = new MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.84,
    depthWrite: false,
    ...GLOW_BLEND,
  });
  const liquidColMesh = new InstancedMesh(liquidGeo, liquidMat, 2);
  liquidColMesh.instanceMatrix.setUsage(DynamicDrawUsage);
  liquidColMesh.setColorAt(0, new Color(1, 1, 1));
  liquidColMesh.instanceColor.setUsage(DynamicDrawUsage);
  liquidColMesh.frustumCulled = false;
  liquidColMesh.renderOrder = 2;
  housingGroup.add(liquidColMesh);
  disposables.push(liquidGeo, liquidMat);
  warmMaterials.push(liquidMat);

  // 2 bright glowing foam meniscus cap rings riding on top of each liquid column
  const meniscusGeo = new TorusGeometry(1, 0.22, 8, 16);
  meniscusGeo.rotateX(Math.PI * 0.5);
  const meniscusMat = new MeshBasicMaterial({
    color: 0xfff8de,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
    ...GLOW_BLEND,
  });
  const meniscusMesh = new InstancedMesh(meniscusGeo, meniscusMat, 2);
  meniscusMesh.instanceMatrix.setUsage(DynamicDrawUsage);
  meniscusMesh.frustumCulled = false;
  meniscusMesh.renderOrder = 2;
  housingGroup.add(meniscusMesh);
  disposables.push(meniscusGeo, meniscusMat);
  warmMaterials.push(meniscusMat);

  // 16 rising luminous bubbles inside the pressurized fluid
  const BUBBLE_COUNT = 16;
  const bubbleGeo = new SphereGeometry(1, 8, 6);
  const bubbleMat = new MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    ...GLOW_BLEND,
  });
  const tubeBubbleMesh = new InstancedMesh(bubbleGeo, bubbleMat, BUBBLE_COUNT);
  tubeBubbleMesh.instanceMatrix.setUsage(DynamicDrawUsage);
  tubeBubbleMesh.setColorAt(0, new Color(1, 1, 1));
  tubeBubbleMesh.instanceColor.setUsage(DynamicDrawUsage);
  tubeBubbleMesh.frustumCulled = false;
  tubeBubbleMesh.renderOrder = 2;
  housingGroup.add(tubeBubbleMesh);
  disposables.push(bubbleGeo, bubbleMat);
  warmMaterials.push(bubbleMat);

  const bubbleSeeds = [];
  for (let i = 0; i < BUBBLE_COUNT; i++) {
    bubbleSeeds.push({
      side: i < 8 ? -1 : 1,
      phase: (i % 8) / 8 + Math.random() * 0.1,
      spd: 0.35 + (i % 5) * 0.14,
      r: 0.007 + (i % 3) * 0.0035,
      ox: (Math.random() - 0.5) * tubeR * 0.65,
      oz: (Math.random() - 0.5) * tubeR * 0.65,
    });
  }

  // ---- Soft Rectangular Wall Contact-Shadow Skirt + Circular Pit Contact-Shadow ----
  const rectAoTex = createRectContactShadowTexture();
  const rectAoMat = new MeshBasicMaterial({
    map: rectAoTex,
    transparent: true,
    opacity: 0.86,
    depthWrite: false,
    depthTest: true,
  });
  const wallAoGeo = new PlaneGeometry(outerW * 1.18, outerH * 1.18);
  const wallAoMesh = new Mesh(wallAoGeo, rectAoMat);
  wallAoMesh.position.set(0, 0, 0.003);
  wallAoMesh.renderOrder = -3;
  root.add(wallAoMesh);

  const aoTex = createContactRingTexture();
  const aoMat = new MeshBasicMaterial({
    map: aoTex,
    transparent: true,
    opacity: 0.84,
    depthWrite: false,
    depthTest: true,
  });
  disposables.push(rectAoTex, rectAoMat, wallAoGeo, aoTex, aoMat);
  warmMaterials.push(rectAoMat, aoMat);

  // ---- Animated Brass Pressure Dial Face + Spring Needle + Watch-Crystal Glass Dome ----
  const dialTex = createPressureDialTexture(maxAniso);
  const dialFaceGeo = new CircleGeometry(dialR, 28);
  const dialFaceMat = new MeshBasicMaterial({ map: dialTex });
  const dialFace = new Mesh(dialFaceGeo, dialFaceMat);
  dialFace.position.set(dialPos.x, dialPos.y, dialPos.z + 0.012);
  housingGroup.add(dialFace);

  const needlePivot = new Group();
  needlePivot.position.set(dialPos.x, dialPos.y, dialPos.z + 0.020);
  housingGroup.add(needlePivot);
  const needleParts = [
    prepTexturedGeo(placedGeo(new BoxGeometry(0.011, dialR * 0.84, 0.008), 0, dialR * 0.30, 0), 0xe32636, 4.0),
    prepTexturedGeo(placedGeo(new CylinderGeometry(0.017, 0.019, 0.016, 14), 0, 0, 0.003, Math.PI * 0.5), 0xfff0c0, 4.0),
  ];
  const needleGeo = mergeGeometries(needleParts, false);
  needleParts.forEach(g => g.dispose());
  const needleMat = new MeshStandardMaterial({ vertexColors: true, metalness: 0.50, roughness: 0.24, ...envOpts });
  const needleMesh = new Mesh(needleGeo, needleMat);
  needlePivot.add(needleMesh);

  // Curved watch-crystal specular glass dome sitting over the pressure gauge needle!
  const crystalGeo = new SphereGeometry(dialR * 1.04, 22, 10, 0, Math.PI * 2, 0, Math.PI * 0.34);
  crystalGeo.rotateX(Math.PI * 0.5);
  crystalGeo.scale(1, 1, 0.30);
  const crystalMat = new MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0.08,
    roughness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    ...envOpts,
  });
  const dialCrystal = new Mesh(crystalGeo, crystalMat);
  dialCrystal.position.set(dialPos.x, dialPos.y, dialPos.z + 0.002);
  dialCrystal.renderOrder = 4;
  housingGroup.add(dialCrystal);

  disposables.push(dialTex, dialFaceGeo, dialFaceMat, needleGeo, needleMat, crystalGeo, crystalMat);
  warmMaterials.push(dialFaceMat, needleMat, crystalMat);

  // ---- Physical Numeric Flip-Drum Pop & Combo Counter ----
  const counterCanvas = createCounterCanvas(maxAniso);
  const counterGeo = new PlaneGeometry(counterW, counterH);
  const counterMat = new MeshBasicMaterial({ map: counterCanvas.tex });
  const counterMesh = new Mesh(counterGeo, counterMat);
  counterMesh.position.set(counterPos.x, counterPos.y, counterPos.z + 0.016);
  housingGroup.add(counterMesh);
  disposables.push(counterCanvas.tex, counterGeo, counterMat);
  warmMaterials.push(counterMat);

  // =========================================================================
  // 2. LIT DEEP 3D INFLATOR FACTORY BEHIND WALL (Stencil bit 0x80, pwClip-safe)
  // =========================================================================
  const wallStencilGroup = new Group();
  root.add(wallStencilGroup);

  const wallMaskGeo = new PlaneGeometry(wallHalfX * 2, wallHalfY * 2);
  const wallMaskMat = new MeshBasicMaterial({
    colorWrite: false,
    depthWrite: false,
    depthTest: true,
    stencilWrite: true,
    stencilRef: WORLD_STENCIL_BIT,
    stencilFunc: AlwaysStencilFunc,
    stencilZPass: ReplaceStencilOp,
    stencilFail: KeepStencilOp,
    stencilZFail: KeepStencilOp,
    stencilWriteMask: WORLD_STENCIL_BIT,
    stencilFuncMask: WORLD_STENCIL_BIT,
  });
  const wallMask = new Mesh(wallMaskGeo, wallMaskMat);
  wallMask.position.z = 0.002;
  wallMask.renderOrder = -60;
  wallStencilGroup.add(wallMask);
  disposables.push(wallMaskGeo, wallMaskMat);

  const worldStencilMats = [];
  function makeWorldStencilMat(mat) {
    mat.stencilWrite = true;
    mat.stencilRef = WORLD_STENCIL_BIT;
    mat.stencilFunc = EqualStencilFunc;
    mat.stencilWriteMask = 0x00;
    mat.stencilFuncMask = WORLD_STENCIL_BIT;
    mat.stencilFail = KeepStencilOp;
    mat.stencilZFail = KeepStencilOp;
    mat.stencilZPass = KeepStencilOp;
    worldStencilMats.push(mat);
    warmMaterials.push(mat);
    return mat;
  }

  // ---- Twin Sliding Blast Shutters (0x80 Stencil-Clipped Inside Wall Aperture!) ----
  const doorW = wallHalfX + 0.015;
  const doorH = wallHalfY * 2 + 0.01;
  const doorParts = [
    prepTexturedGeo(new BoxGeometry(doorW, doorH, 0.036), 0xd4303e, 2.2),
    prepTexturedGeo(placedGeo(new BoxGeometry(doorW, 0.048, 0.046), 0, doorH * 0.34, 0.005), 0xf0ca70, 2.6),
    prepTexturedGeo(placedGeo(new BoxGeometry(doorW, 0.048, 0.046), 0, -doorH * 0.34, 0.005), 0xf0ca70, 2.6),
    prepTexturedGeo(placedGeo(new BoxGeometry(0.044, doorH, 0.050), 0, 0, 0.005), 0xf6d580, 2.6),
    prepTexturedGeo(placedGeo(new CylinderGeometry(0.085, 0.098, 0.050, 14), 0, 0, 0.010, Math.PI * 0.5), 0xffcf58, 3.0),
  ];
  const doorGeo = mergeGeometries(doorParts, false);
  doorParts.forEach(g => g.dispose());
  const doorMat = makeWorldStencilMat(new MeshStandardMaterial({
    map: pbr.brassMap,
    roughnessMap: pbr.brassRoughMap,
    bumpMap: pbr.brassBumpMap,
    bumpScale: 0.0025,
    vertexColors: true,
    metalness: 0.46,
    roughness: 0.85,
    ...envOpts,
  }));
  const shutters = new InstancedMesh(doorGeo, doorMat, 2);
  shutters.instanceMatrix.setUsage(DynamicDrawUsage);
  shutters.frustumCulled = false;
  shutters.renderOrder = -51;
  wallStencilGroup.add(shutters);
  disposables.push(doorGeo, doorMat);

  // ---- Theatrical Golden Pinata Boss Spotlight Beam Cone (Hidden When Inactive) ----
  const spotGeo = new ConeGeometry(0.42, 1.0, 20, 1, true);
  spotGeo.translate(0, -0.5, 0);
  spotGeo.rotateX(-Math.PI * 0.5);
  const spotMat = new MeshBasicMaterial({
    map: pbr.plumeAlphaMap,
    color: 0xffdf6b,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    side: DoubleSide,
    ...GLOW_BLEND,
  });
  const spotlightMesh = new Mesh(spotGeo, spotMat);
  spotlightMesh.position.set(0, 0.06, 0.05);
  spotlightMesh.visible = false;
  spotlightMesh.renderOrder = 3;
  root.add(spotlightMesh);
  disposables.push(spotGeo, spotMat);
  warmMaterials.push(spotMat);

  // ---- Lit Warm-Furnace Factory Vault Shell (Riveted Copper-Crimson Panels + Baked AO) ----
  const roomW = wallHalfX * 2.55;
  const roomH = wallHalfY * 2.35;
  const roomD = 2.45;

  const shellGeo = new BoxGeometry(roomW, roomH, roomD, 4, 4, 6);
  const nonIdxShell = shellGeo.toNonIndexed();
  shellGeo.dispose();
  const sPos = nonIdxShell.attributes.position;
  for (let i = 0; i < sPos.count; i += 3) {
    const x1 = sPos.getX(i + 1), y1 = sPos.getY(i + 1), z1 = sPos.getZ(i + 1);
    const x2 = sPos.getX(i + 2), y2 = sPos.getY(i + 2), z2 = sPos.getZ(i + 2);
    sPos.setXYZ(i + 1, x2, y2, z2);
    sPos.setXYZ(i + 2, x1, y1, z1);
  }
  nonIdxShell.translate(0, 0, -roomD * 0.5 - 0.01);
  nonIdxShell.computeVertexNormals();
  const vaultShellGeo = prepTexturedGeo(nonIdxShell, 0xffffff, 1.15, (x, y, z, out) => {
    const depthF = clamp01(-z / roomD);
    const heightF = clamp01((y + roomH * 0.5) / roomH);
    // Warm sunlit upper skylight + deep cozy corner AO gradient
    const cornerAo = 1.0 - 0.24 * Math.pow(Math.abs(x) / (roomW * 0.5), 2.0);
    const r = (0.64 + heightF * 0.42) * (1.0 - depthF * 0.36) * cornerAo;
    const g = (0.52 + heightF * 0.36) * (1.0 - depthF * 0.40) * cornerAo;
    const b = (0.50 + heightF * 0.28) * (1.0 - depthF * 0.44) * cornerAo;
    const skylight = (y > roomH * 0.46 && Math.abs(x) < roomW * 0.36 && z < -0.30 && z > -2.05) ? 0.55 : 0;
    out.setRGB(Math.min(1.2, r + skylight), Math.min(1.15, g + skylight * 0.92), Math.min(1.0, b + skylight * 0.72));
  });
  const vaultShellMat = makeWorldStencilMat(new MeshStandardMaterial({
    map: pbr.factoryWallMap,
    vertexColors: true,
    roughness: 0.46,
    metalness: 0.28,
    emissive: 0x451a0a,
    emissiveIntensity: 0.52,
    ...envOpts,
  }));
  const vaultShellMesh = new Mesh(vaultShellGeo, vaultShellMat);
  vaultShellMesh.renderOrder = -56;
  wallStencilGroup.add(vaultShellMesh);
  disposables.push(vaultShellGeo, vaultShellMat);

  // ---- Lit Brushed-Brass Factory Ribs, Pressure Pipes & Rear Furnace Core ----
  const facHardwareParts = [];
  for (let rib = 0; rib < 4; rib++) {
    const rz = -0.45 - rib * 0.52;
    const shade = rib % 2 === 0 ? 0xffe4a8 : 0xe5be70;
    facHardwareParts.push(
      prepTexturedGeo(placedGeo(new BoxGeometry(roomW * 0.96, 0.08, 0.08), 0, roomH * 0.45, rz), shade, 2.2),
      prepTexturedGeo(placedGeo(new BoxGeometry(roomW * 0.96, 0.08, 0.08), 0, -roomH * 0.45, rz), 0xc49546, 2.2),
      prepTexturedGeo(placedGeo(new BoxGeometry(0.085, roomH * 0.92, 0.085), -roomW * 0.46, 0, rz), shade, 2.2),
      prepTexturedGeo(placedGeo(new BoxGeometry(0.085, roomH * 0.92, 0.085), +roomW * 0.46, 0, rz), shade, 2.2),
    );
  }
  for (const sx of [-0.55, 0.55]) {
    facHardwareParts.push(
      prepTexturedGeo(placedGeo(new CylinderGeometry(0.056, 0.056, roomD * 0.92, 12), sx * wallHalfX, roomH * 0.36, -roomD * 0.5, Math.PI * 0.5), 0xffebb8, 2.5),
      prepTexturedGeo(placedGeo(new CylinderGeometry(0.046, 0.046, roomD * 0.92, 12), sx * wallHalfX * 1.18, -roomH * 0.32, -roomD * 0.5, Math.PI * 0.5), 0xe64d56, 2.5),
    );
  }
  facHardwareParts.push(
    prepTexturedGeo(placedGeo(new TorusGeometry(Math.min(roomW, roomH) * 0.36, 0.058, 10, 28), 0, 0, -roomD + 0.14), 0xffe088, 2.6),
  );
  const facHardwareGeo = mergeGeometries(facHardwareParts, false);
  facHardwareParts.forEach(g => g.dispose());
  const facHardwareMat = makeWorldStencilMat(new MeshStandardMaterial({
    map: pbr.brassMap,
    roughnessMap: pbr.brassRoughMap,
    bumpMap: pbr.brassBumpMap,
    bumpScale: 0.0025,
    vertexColors: true,
    metalness: 0.78,
    roughness: 0.88,
    emissive: 0x301606,
    emissiveIntensity: 0.35,
    ...envOpts,
  }));
  const facHardwareMesh = new Mesh(facHardwareGeo, facHardwareMat);
  facHardwareMesh.renderOrder = -55;
  wallStencilGroup.add(facHardwareMesh);
  disposables.push(facHardwareGeo, facHardwareMat);

  // Glowing golden furnace core disc at back of factory vault
  const coreGeo = new CircleGeometry(Math.min(roomW, roomH) * 0.33, 24);
  const coreMat = makeWorldStencilMat(new MeshBasicMaterial({ color: 0xffe49e }));
  const coreMesh = new Mesh(coreGeo, coreMat);
  coreMesh.position.set(0, 0, -roomD + 0.06);
  coreMesh.renderOrder = -55;
  wallStencilGroup.add(coreMesh);
  disposables.push(coreGeo, coreMat);

  // Soft volumetric factory skylight sunbeams (0x80 stenciled, passthrough-safe GLOW_BLEND)
  const beamParts = [
    placedGeo(new CylinderGeometry(0.24, 0.52, roomH * 0.92, 14, 1, true), -roomW * 0.14, 0.05, -0.95, 0, 0, -0.22),
    placedGeo(new CylinderGeometry(0.22, 0.48, roomH * 0.92, 14, 1, true), +roomW * 0.16, 0.05, -1.55, 0, 0, 0.18),
  ];
  const beamGeo = mergeGeometries(beamParts, false);
  beamParts.forEach(g => g.dispose());
  const beamMat = makeWorldStencilMat(new MeshBasicMaterial({
    map: pbr.plumeAlphaMap,
    color: 0xffdf9a,
    transparent: true,
    opacity: 0.15,
    depthWrite: false,
    side: DoubleSide,
    ...GLOW_BLEND,
  }));
  const skylightBeams = new Mesh(beamGeo, beamMat);
  skylightBeams.renderOrder = -52;
  wallStencilGroup.add(skylightBeams);
  disposables.push(beamGeo, beamMat);

  // Two counter-rotating studio-reflected brushed-brass turbines (1 InstancedMesh)
  const turbR = Math.min(wallHalfX, wallHalfY) * 0.78;
  const turbParts = [
    prepTexturedGeo(placedGeo(new CylinderGeometry(turbR * 0.22, turbR * 0.26, 0.12, 14), 0, 0, 0, Math.PI * 0.5), 0xffe6a6, 3.0),
    prepTexturedGeo(placedGeo(new TorusGeometry(turbR * 0.92, 0.028, 8, 22), 0, 0, 0), 0xefc468, 3.0),
  ];
  for (let b = 0; b < 6; b++) {
    const a = (b / 6) * Math.PI * 2;
    const blade = new BoxGeometry(turbR * 0.72, turbR * 0.18, 0.024);
    blade.rotateX(0.32);
    blade.translate(turbR * 0.48, 0, 0);
    blade.rotateZ(a);
    turbParts.push(prepTexturedGeo(blade, b % 2 === 0 ? 0xffe096 : 0xe33a4a, 2.8));
  }
  const turbGeo = mergeGeometries(turbParts, false);
  turbParts.forEach(g => g.dispose());
  const turbMat = makeWorldStencilMat(new MeshStandardMaterial({
    map: pbr.brassMap,
    roughnessMap: pbr.brassRoughMap,
    vertexColors: true,
    metalness: 0.78,
    roughness: 0.85,
    emissive: 0x261004,
    emissiveIntensity: 0.30,
    ...envOpts,
  }));
  const turbines = new InstancedMesh(turbGeo, turbMat, 2);
  turbines.instanceMatrix.setUsage(DynamicDrawUsage);
  turbines.frustumCulled = false;
  turbines.renderOrder = -54;
  wallStencilGroup.add(turbines);
  disposables.push(turbGeo, turbMat);

  // Packed swirling glossy PEAR-SHAPED reserve balloons inside chamber!
  const RESERVE_COUNT = 26;
  const resGeo = createReserveBalloonGeo();
  const resMat = makeWorldStencilMat(new MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.16,
    metalness: 0.06,
    clearcoat: 0.88,
    clearcoatRoughness: 0.10,
    emissive: 0x261208,
    emissiveIntensity: 0.28,
    ...enamelEnvOpts,
  }));
  const reserveBalloons = new InstancedMesh(resGeo, resMat, RESERVE_COUNT);
  reserveBalloons.instanceMatrix.setUsage(DynamicDrawUsage);
  reserveBalloons.setColorAt(0, new Color(1, 1, 1));
  reserveBalloons.instanceColor.setUsage(DynamicDrawUsage);
  reserveBalloons.frustumCulled = false;
  reserveBalloons.renderOrder = -53;
  wallStencilGroup.add(reserveBalloons);
  disposables.push(resGeo, resMat);

  const reserveSeeds = [];
  for (let i = 0; i < RESERVE_COUNT; i++) {
    reserveSeeds.push({
      ang: (i / RESERVE_COUNT) * Math.PI * 2,
      radX: (0.18 + (i % 5) * 0.16) * wallHalfX,
      radY: (0.15 + ((i * 3) % 5) * 0.15) * wallHalfY,
      z: -0.35 - (i / RESERVE_COUNT) * 1.55,
      r: 0.095 + (i % 4) * 0.020,
      spd: 0.55 + (i % 7) * 0.14,
      ph: i * 1.37,
    });
  }

  // =========================================================================
  // 3. SUBTERRANEAN FLOOR LAUNCHER PIT (Stencil bit 0x02, zero opening slide!)
  // =========================================================================
  const initX = Number.isFinite(initialPitPos?.x) ? initialPitPos.x : 0;
  const initY = Number.isFinite(initialPitPos?.y) ? initialPitPos.y : floorY;
  const initZ = Number.isFinite(initialPitPos?.z) ? initialPitPos.z : 0.72;

  const pitGroup = new Group();
  pitGroup.position.set(initX, initY, initZ);
  root.add(pitGroup);

  const pitAoGeo = new PlaneGeometry(pitRadius * 3.1, pitRadius * 3.1);
  pitAoGeo.rotateX(-Math.PI * 0.5);
  const pitAoMesh = new Mesh(pitAoGeo, aoMat);
  pitAoMesh.position.y = 0.001;
  pitAoMesh.renderOrder = -4;
  pitGroup.add(pitAoMesh);
  disposables.push(pitAoGeo);

  const pitMaskGeo = new CircleGeometry(pitRadius * 0.96, 8);
  pitMaskGeo.rotateX(-Math.PI * 0.5);
  const pitMaskMat = new MeshBasicMaterial({
    colorWrite: false,
    depthWrite: false,
    depthTest: true,
    stencilWrite: true,
    stencilRef: PIT_STENCIL_BIT,
    stencilFunc: AlwaysStencilFunc,
    stencilZPass: ReplaceStencilOp,
    stencilFail: KeepStencilOp,
    stencilZFail: KeepStencilOp,
    stencilWriteMask: PIT_STENCIL_BIT,
    stencilFuncMask: PIT_STENCIL_BIT,
  });
  const pitMask = new Mesh(pitMaskGeo, pitMaskMat);
  pitMask.position.y = 0.002;
  pitMask.renderOrder = -58;
  pitGroup.add(pitMask);
  disposables.push(pitMaskGeo, pitMaskMat);

  const pitStencilMats = [];
  function makePitStencilMat(mat) {
    mat.stencilWrite = true;
    mat.stencilRef = PIT_STENCIL_BIT;
    mat.stencilFunc = EqualStencilFunc;
    mat.stencilWriteMask = 0x00;
    mat.stencilFuncMask = PIT_STENCIL_BIT;
    mat.stencilFail = KeepStencilOp;
    mat.stencilZFail = KeepStencilOp;
    mat.stencilZPass = KeepStencilOp;
    pitStencilMats.push(mat);
    warmMaterials.push(mat);
    return mat;
  }

  // Textured lit steel + carnival hazard-chevron pit shaft cylinder (preserves cylindrical UVs!)
  const shaftDepth = 1.35;
  const wallCyl = new CylinderGeometry(pitRadius * 0.97, pitRadius * 0.88, shaftDepth, 16, 4, true);
  const nonIdxShaft = wallCyl.toNonIndexed();
  wallCyl.dispose();
  const shPos = nonIdxShaft.attributes.position;
  const shUv = nonIdxShaft.attributes.uv;
  for (let i = 0; i < shPos.count; i += 3) {
    const x1 = shPos.getX(i + 1), y1 = shPos.getY(i + 1), z1 = shPos.getZ(i + 1);
    const x2 = shPos.getX(i + 2), y2 = shPos.getY(i + 2), z2 = shPos.getZ(i + 2);
    shPos.setXYZ(i + 1, x2, y2, z2);
    shPos.setXYZ(i + 2, x1, y1, z1);
    const u1 = shUv.getX(i + 1), v1 = shUv.getY(i + 1);
    const u2 = shUv.getX(i + 2), v2 = shUv.getY(i + 2);
    shUv.setXY(i + 1, u2, v2);
    shUv.setXY(i + 2, u1, v1);
  }
  nonIdxShaft.translate(0, -shaftDepth * 0.5, 0);
  nonIdxShaft.computeVertexNormals();
  const shaftWallMat = makePitStencilMat(new MeshStandardMaterial({
    map: pbr.pitShaftMap,
    metalness: 0.44,
    roughness: 0.36,
    emissive: 0x421d08,
    emissiveIntensity: 0.52,
    ...envOpts,
  }));
  const shaftWallMesh = new Mesh(nonIdxShaft, shaftWallMat);
  shaftWallMesh.renderOrder = -56;
  pitGroup.add(shaftWallMesh);
  disposables.push(nonIdxShaft, shaftWallMat);

  // Glowing subterranean amber base disc & steel shaft rings
  const pitRingsParts = [];
  for (let k = 0; k < 4; k++) {
    const ry = -0.18 - k * 0.30;
    pitRingsParts.push(
      prepTexturedGeo(placedGeo(new TorusGeometry(pitRadius * (0.93 - k * 0.02), 0.020, 8, 16), 0, ry, 0, Math.PI * 0.5), k % 2 === 0 ? 0xffd15c : 0xe33a4a, 3.0),
    );
  }
  const pitRingsGeo = mergeGeometries(pitRingsParts, false);
  pitRingsParts.forEach(g => g.dispose());
  const pitRingsMat = makePitStencilMat(new MeshStandardMaterial({
    map: pbr.brassMap,
    vertexColors: true,
    metalness: 0.72,
    roughness: 0.28,
    emissive: 0x3b1806,
    emissiveIntensity: 0.35,
    ...envOpts,
  }));
  const pitRingsMesh = new Mesh(pitRingsGeo, pitRingsMat);
  pitRingsMesh.renderOrder = -55;
  pitGroup.add(pitRingsMesh);
  disposables.push(pitRingsGeo, pitRingsMat);

  const pitFloorGeo = new CircleGeometry(pitRadius * 0.88, 16);
  pitFloorGeo.rotateX(-Math.PI * 0.5);
  const pitFloorMat = makePitStencilMat(new MeshBasicMaterial({ color: 0xffd268 }));
  const pitFloorMesh = new Mesh(pitFloorGeo, pitFloorMat);
  pitFloorMesh.position.y = -shaftDepth + 0.02;
  pitFloorMesh.renderOrder = -56;
  pitGroup.add(pitFloorMesh);
  disposables.push(pitFloorGeo, pitFloorMat);

  // Spinning 6-blade subterranean brass exhaust turbine fan inside floor pit!
  const fanParts = [
    prepTexturedGeo(new CylinderGeometry(pitRadius * 0.18, pitRadius * 0.22, 0.08, 12), 0xffe4a0, 3.0),
  ];
  for (let b = 0; b < 6; b++) {
    const a = (b / 6) * Math.PI * 2;
    const bl = new BoxGeometry(pitRadius * 0.66, 0.018, pitRadius * 0.20);
    bl.rotateX(0.28);
    bl.translate(pitRadius * 0.42, 0, 0);
    bl.rotateY(a);
    fanParts.push(prepTexturedGeo(bl, b % 2 === 0 ? 0xffd66b : 0xd93040, 3.0));
  }
  const fanGeo = mergeGeometries(fanParts, false);
  fanParts.forEach(g => g.dispose());
  const fanMat = makePitStencilMat(new MeshStandardMaterial({
    map: pbr.brassMap,
    roughnessMap: pbr.brassRoughMap,
    vertexColors: true,
    metalness: 0.76,
    roughness: 0.85,
    emissive: 0x3a1c08,
    emissiveIntensity: 0.42,
    ...envOpts,
  }));
  const pitFanMesh = new Mesh(fanGeo, fanMat);
  pitFanMesh.position.y = -shaftDepth + 0.14;
  pitFanMesh.renderOrder = -55;
  pitGroup.add(pitFanMesh);
  disposables.push(fanGeo, fanMat);

  // Tall 1.45 m soft-fading golden Beat 2 telegraph plume (visible while looking straight ahead!)
  const pulseGeo = new CylinderGeometry(pitRadius * 1.48, pitRadius * 0.88, 1.45, 22, 1, true);
  pulseGeo.translate(0, 0.725, 0);
  const pulseMat = new MeshBasicMaterial({
    map: pbr.plumeAlphaMap,
    color: 0xffce4a,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    side: DoubleSide,
    ...GLOW_BLEND,
  });
  const pulseMesh = new Mesh(pulseGeo, pulseMat);
  pulseMesh.visible = false;
  pulseMesh.renderOrder = 3;
  pitGroup.add(pulseMesh);
  disposables.push(pulseGeo, pulseMat);
  warmMaterials.push(pulseMat);

  // Textured brushed-brass octagonal pit collar bezel
  const collarParts = [
    prepTexturedGeo(placedGeo(new TorusGeometry(pitRadius * 1.04, 0.048, 10, 8), 0, 0.022, 0, Math.PI * 0.5, 0, Math.PI / 8), 0xffe4a2, 2.8),
    prepTexturedGeo(placedGeo(new TorusGeometry(pitRadius * 1.13, 0.024, 8, 8), 0, 0.015, 0, Math.PI * 0.5, 0, Math.PI / 8), 0xe03242, 2.8),
  ];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    collarParts.push(
      prepTexturedGeo(placedGeo(new CylinderGeometry(0.022, 0.026, 0.032, 10), Math.cos(a) * pitRadius * 1.07, 0.044, Math.sin(a) * pitRadius * 1.07), 0xfff1c0, 4.0),
    );
  }
  const collarGeo = mergeGeometries(collarParts, false);
  collarParts.forEach(g => g.dispose());
  const collarMat = new MeshStandardMaterial({
    map: pbr.brassMap,
    roughnessMap: pbr.brassRoughMap,
    bumpMap: pbr.brassBumpMap,
    bumpScale: 0.0028,
    vertexColors: true,
    metalness: 0.76,
    roughness: 0.88,
    ...envOpts,
  });
  const collarMesh = new Mesh(collarGeo, collarMat);
  pitGroup.add(collarMesh);
  disposables.push(collarGeo, collarMat);
  warmMaterials.push(collarMat);

  const leafW = pitRadius * 0.56;
  const leafL = pitRadius * 0.96;
  const leafParts = [
    prepTexturedGeo(placedGeo(new BoxGeometry(leafW, 0.022, leafL), 0, 0.012, -leafL * 0.45), 0xd42c3c, 2.6),
    prepTexturedGeo(placedGeo(new BoxGeometry(leafW * 0.30, 0.028, leafL * 0.86), 0, 0.014, -leafL * 0.45), 0xf6d37c, 3.0),
  ];
  const leafGeo = mergeGeometries(leafParts, false);
  leafParts.forEach(g => g.dispose());
  const leafMat = new MeshStandardMaterial({
    map: pbr.brassMap,
    roughnessMap: pbr.brassRoughMap,
    vertexColors: true,
    metalness: 0.56,
    roughness: 0.86,
    ...envOpts,
  });
  const irisLeaves = new InstancedMesh(leafGeo, leafMat, 8);
  irisLeaves.instanceMatrix.setUsage(DynamicDrawUsage);
  irisLeaves.frustumCulled = false;
  pitGroup.add(irisLeaves);
  disposables.push(leafGeo, leafMat);
  warmMaterials.push(leafMat);

  // ---- Per-frame animation state (zero GC) ----
  const _m = new Matrix4();
  const _p = new Vector3();
  const _q = new Quaternion();
  const _s = new Vector3();
  const _yAxis = new Vector3(0, 1, 0);
  const _xAxis = new Vector3(1, 0, 0);
  const _zAxis = new Vector3(0, 0, 1);
  const _q2 = new Quaternion();
  const _col = new Color();
  const _fluidCol = new Color();

  let needleAngle = 2.25;
  let needleVel = 0;
  let turbineAng = 0;
  let pitFanAng = 0;
  let counterPopT = 0;
  let buttonPressT = 0;
  let smoothPitX = initX;
  let smoothPitZ = initZ;
  let lastPaletteRef = null;

  function syncStencils() {
    if (!wallMaskMat.userData.pwClip) {
      wallMaskMat.stencilWrite = true;
      wallMaskMat.stencilRef = WORLD_STENCIL_BIT;
      wallMaskMat.stencilFunc = AlwaysStencilFunc;
      wallMaskMat.stencilZPass = ReplaceStencilOp;
      wallMaskMat.stencilWriteMask = WORLD_STENCIL_BIT;
      wallMaskMat.stencilFuncMask = WORLD_STENCIL_BIT;
    }
    for (let i = 0; i < worldStencilMats.length; i++) {
      const m = worldStencilMats[i];
      if (!m.userData.pwClip) {
        m.stencilWrite = true;
        m.stencilRef = WORLD_STENCIL_BIT;
        m.stencilFunc = EqualStencilFunc;
        m.stencilWriteMask = 0x00;
        m.stencilFuncMask = WORLD_STENCIL_BIT;
      }
    }
    if (!pitMaskMat.userData.pwClip) {
      pitMaskMat.stencilWrite = true;
      pitMaskMat.stencilRef = PIT_STENCIL_BIT;
      pitMaskMat.stencilFunc = AlwaysStencilFunc;
      pitMaskMat.stencilZPass = ReplaceStencilOp;
      pitMaskMat.stencilWriteMask = PIT_STENCIL_BIT;
      pitMaskMat.stencilFuncMask = PIT_STENCIL_BIT;
    }
    for (let i = 0; i < pitStencilMats.length; i++) {
      const m = pitStencilMats[i];
      if (!m.userData.pwClip) {
        m.stencilWrite = true;
        m.stencilRef = PIT_STENCIL_BIT;
        m.stencilFunc = EqualStencilFunc;
        m.stencilWriteMask = 0x00;
        m.stencilFuncMask = PIT_STENCIL_BIT;
      }
    }
  }

  return {
    warmMaterials,
    wallHalf: { x: wallHalfX, y: wallHalfY },
    pitRadius,
    buttonPos: { x: buttonPos.x, y: buttonPos.y, z: buttonPos.z + 0.032, radius: buttonR },
    ventPositions: [
      { x: -tubeX, y: tubeH * 0.5 + 0.09, z: tubeZ },
      { x: +tubeX, y: tubeH * 0.5 + 0.09, z: tubeZ },
    ],
    triggerCounterPop() {
      counterPopT = 1.0;
    },
    pressButton() {
      buttonPressT = 1.0;
    },
    update({
      dt, time, pressure, shutterOpen, pitOpen, pitTelegraph,
      frameShake, pitPos, pops, combo, paletteColors, slowMoActive = false,
      bossSpotlight = null,
    }) {
      syncStencils();

      // 1. Local frame tremble during redline buildup (NEVER moves wall root!)
      if (frameShake > 0.005) {
        const amp = frameShake * 0.009;
        housingGroup.position.set(
          Math.sin(time * 58) * amp,
          Math.cos(time * 73) * amp * 0.7,
          Math.sin(time * 41) * amp * 0.5,
        );
      } else {
        housingGroup.position.set(0, 0, 0);
      }

      // 2. Tactile Embossed Starburst Brass Button spring travel + ready pulse
      if (buttonPressT > 0) {
        buttonPressT = Math.max(0, buttonPressT - dt * 4.2);
      }
      const depress = Math.sin(buttonPressT * Math.PI) * 0.032;
      buttonMesh.position.z = buttonPos.z + 0.004 - depress;
      const readyGlow = 0.36 + 0.38 * Math.sin(time * (pressure > 0.72 ? 12 : 4.2)) + buttonPressT * 0.9;
      btnMat.emissive.setHex(slowMoActive ? 0x1680a8 : (pressure > 0.75 ? 0xff4018 : 0x8f0d1f));
      btnMat.emissiveIntensity = Math.max(0.22, readyGlow);

      // 3. Twin Illuminated Glass Pressure Tubes: true flat-topped cylinders + meniscus + bubbles!
      const p01 = clamp01(pressure);
      if (slowMoActive) {
        _fluidCol.setHex(0x4de8ff);
      } else if (p01 < 0.52) {
        _fluidCol.setHex(0x2ae384).lerp(_col.setHex(0xffc12e), p01 / 0.52);
      } else {
        _fluidCol.setHex(0xffc12e).lerp(_col.setHex(0xff2c46), (p01 - 0.52) / 0.48);
      }
      const fluidH = Math.max(0.06, tubeH * (0.14 + p01 * 0.82));
      const baseFluidY = -tubeH * 0.5;
      const colR = tubeR * 0.76;
      for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
        const sx = sideIdx === 0 ? -tubeX : +tubeX;
        // Flat-topped cylinder liquid column
        _p.set(sx, baseFluidY + fluidH * 0.5, tubeZ);
        _q.identity();
        _s.set(colR, fluidH, colR);
        _m.compose(_p, _q, _s);
        liquidColMesh.setMatrixAt(sideIdx, _m);
        liquidColMesh.setColorAt(sideIdx, _fluidCol);

        // Glowing top meniscus rim riding right at the fluid surface!
        _p.set(sx, baseFluidY + fluidH, tubeZ);
        _s.set(colR * 0.92, colR * 0.92, colR * 0.92);
        _m.compose(_p, _q, _s);
        meniscusMesh.setMatrixAt(sideIdx, _m);
      }
      liquidColMesh.instanceMatrix.needsUpdate = true;
      liquidColMesh.instanceColor.needsUpdate = true;
      meniscusMesh.instanceMatrix.needsUpdate = true;

      const bubbleRate = 0.55 + p01 * 2.2;
      for (let bi = 0; bi < BUBBLE_COUNT; bi++) {
        const bs = bubbleSeeds[bi];
        const frac = (bs.phase + time * bs.spd * bubbleRate) % 1.0;
        const by = baseFluidY + frac * Math.max(0.06, fluidH - 0.015);
        const bx = bs.side * tubeX + bs.ox * Math.sin(time * 3 + bi);
        const bz = tubeZ + bs.oz;
        _p.set(bx, by, bz);
        _q.identity();
        _s.setScalar(bs.r * (0.7 + 0.5 * Math.sin(frac * Math.PI)));
        _m.compose(_p, _q, _s);
        tubeBubbleMesh.setMatrixAt(bi, _m);
        tubeBubbleMesh.setColorAt(bi, _col.setHex(slowMoActive ? 0xd8fbff : 0xfff5cf));
      }
      tubeBubbleMesh.instanceMatrix.needsUpdate = true;
      tubeBubbleMesh.instanceColor.needsUpdate = true;

      // 4. Spring-damped brass pressure gauge needle
      const targetAngle = (1 - p01 * 2) * (Math.PI * 0.74);
      const jitter = pressure > 0.78 ? Math.sin(time * 62) * (pressure - 0.78) * 0.52 : 0;
      const force = (targetAngle + jitter - needleAngle) * 58 - needleVel * 10;
      needleVel += force * dt;
      needleAngle += needleVel * dt;
      needlePivot.rotation.z = needleAngle;

      // 5. Physical flip-drum numeric counter
      counterCanvas.draw(pops, combo);
      if (counterPopT > 0) {
        counterPopT = Math.max(0, counterPopT - dt * 6.5);
        const s = 1 + Math.sin(counterPopT * Math.PI) * 0.08;
        counterMesh.scale.set(s, s, 1);
        counterMesh.position.z = counterPos.z + 0.016 + Math.sin(counterPopT * Math.PI) * 0.014;
      } else {
        counterMesh.scale.set(1, 1, 1);
        counterMesh.position.z = counterPos.z + 0.016;
      }

      // 6. Twin sliding blast shutters retract cleanly behind the 0x80 wall stencil!
      const openFrac = clamp01(shutterOpen);
      const slide = openFrac * (doorW * 1.04);
      const rattle = frameShake > 0.05 ? Math.sin(time * 82) * frameShake * 0.006 : 0;
      for (let side = 0; side < 2; side++) {
        const sign = side === 0 ? -1 : 1;
        const x = sign * (doorW * 0.5 + slide) + rattle;
        _p.set(x, 0, -0.026);
        _q.identity();
        _s.set(1, 1, 1);
        _m.compose(_p, _q, _s);
        shutters.setMatrixAt(side, _m);
      }
      shutters.instanceMatrix.needsUpdate = true;

      // 6b. Theatrical Golden Pinata Boss Spotlight Beam tracking live Boss position!
      if (bossSpotlight && bossSpotlight.alpha > 0.01) {
        spotlightMesh.visible = true;
        const sx = 0, sy = 0.06, sz = 0.05;
        const dx = bossSpotlight.x - sx;
        const dy = bossSpotlight.y - sy;
        const dz = bossSpotlight.z - sz;
        const dist = Math.max(0.35, Math.hypot(dx, dy, dz));
        spotlightMesh.position.set(sx, sy, sz);
        spotlightMesh.lookAt(bossSpotlight.x, bossSpotlight.y, bossSpotlight.z);
        spotlightMesh.scale.set(0.85 + bossSpotlight.alpha * 0.25, 0.85 + bossSpotlight.alpha * 0.25, dist + 0.25);
        spotMat.opacity = bossSpotlight.alpha * (0.24 + 0.06 * Math.sin(time * 16));
      } else {
        spotlightMesh.visible = false;
      }

      // 7. Spinning brass pressure turbines + skylight warmth breath
      turbineAng += dt * (1.2 + pressure * 6.8) * (slowMoActive ? 0.4 : 1.0);
      for (let tIdx = 0; tIdx < 2; tIdx++) {
        const dir = tIdx === 0 ? 1 : -1;
        _p.set(0, 0, tIdx === 0 ? -0.96 : -1.68);
        _q.setFromAxisAngle(_zAxis, turbineAng * dir + tIdx * 0.5);
        _s.setScalar(tIdx === 0 ? 0.95 : 1.12);
        _m.compose(_p, _q, _s);
        turbines.setMatrixAt(tIdx, _m);
      }
      turbines.instanceMatrix.needsUpdate = true;
      beamMat.opacity = (0.12 + p01 * 0.10) * (0.9 + 0.1 * Math.sin(time * 2.5));

      // 8. Packed swirling pear-shaped reserve balloons inside deep chamber
      if (paletteColors && paletteColors !== lastPaletteRef) {
        lastPaletteRef = paletteColors;
        for (let i = 0; i < RESERVE_COUNT; i++) {
          _col.setHex(paletteColors[i % paletteColors.length]);
          reserveBalloons.setColorAt(i, _col);
        }
        reserveBalloons.instanceColor.needsUpdate = true;
      }
      const churn = (0.8 + pressure * 2.4) * (slowMoActive ? 0.45 : 1.0);
      for (let i = 0; i < RESERVE_COUNT; i++) {
        const rs = reserveSeeds[i];
        const a = rs.ang + time * rs.spd * churn;
        const bx = Math.cos(a) * rs.radX;
        const by = Math.sin(a * 1.15 + rs.ph) * rs.radY;
        const bz = rs.z + Math.sin(time * 2.0 + rs.ph) * 0.10 + pressure * 0.18;
        _p.set(bx, by, bz);
        _q.setFromAxisAngle(_zAxis, Math.sin(time * 1.8 + rs.ph) * 0.22);
        _s.set(rs.r, rs.r * 1.04, rs.r);
        _m.compose(_p, _q, _s);
        reserveBalloons.setMatrixAt(i, _m);
      }
      reserveBalloons.instanceMatrix.needsUpdate = true;

      // 9. Subterranean floor pit position, iris leaves, spinning exhaust fan & tall plume!
      const pitLerp = Math.min(1, dt * 4.5);
      smoothPitX += (pitPos.x - smoothPitX) * pitLerp;
      smoothPitZ += (pitPos.z - smoothPitZ) * pitLerp;
      pitGroup.position.set(smoothPitX, pitPos.y, smoothPitZ);

      const po = clamp01(pitOpen);
      pitFanAng += dt * (2.0 + po * 5.0 + pitTelegraph * 11.0) * (slowMoActive ? 0.4 : 1.0);
      pitFanMesh.rotation.y = pitFanAng;

      const pitRattle = pitTelegraph > 0.02 ? Math.sin(time * 88) * pitTelegraph * 0.012 : 0;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const rimR = pitRadius * 0.96;
        _p.set(Math.cos(a) * rimR, 0.015 + pitRattle * (i % 2 ? 1 : -1), Math.sin(a) * rimR);
        _q.setFromAxisAngle(_yAxis, -a + Math.PI * 0.5);
        _q2.setFromAxisAngle(_xAxis, po * 1.38);
        _q.multiply(_q2);
        const leafScale = Math.max(0.15, 1 - po * 0.72);
        _s.set(1, 1, leafScale);
        _m.compose(_p, _q, _s);
        irisLeaves.setMatrixAt(i, _m);
      }
      irisLeaves.instanceMatrix.needsUpdate = true;

      const glowStrength = clamp01(pitTelegraph * 0.92 + po * 0.24);
      pulseMesh.visible = glowStrength > 0.02;
      if (pulseMesh.visible) {
        const pulseBeat = 0.78 + 0.22 * Math.sin(time * 24);
        pulseMat.color.setHex(slowMoActive ? 0x5ceeff : 0xffce4a);
        pulseMat.opacity = glowStrength * 0.36 * pulseBeat;
        const scXZ = 0.85 + pitTelegraph * 0.22;
        const scY = 0.65 + pitTelegraph * 0.45;
        pulseMesh.scale.set(scXZ, scY, scXZ);
        pulseMesh.rotation.y = time * 1.6;
      }
    },
    dispose() {
      root.removeFromParent();
      for (const d of disposables) d.dispose();
    },
  };
}
