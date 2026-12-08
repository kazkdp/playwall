// Studio PBR Multi-Part Toy Geometry Factory for Monster Munch (Quest 3 / IWSDK 1.2.0).
// Builds 28 distinct, smooth, theme-unique multi-part sculpted geometries (7 multi-scale tiers x 4 worlds)
// spanning ~8.5 cm chunky morsels up to ~42 cm hero landmarks so every toy reads clearly in MR.
// Every vertex carries:
//   - position, normal, uv
//   - color (RGB baked part colour)
//   - aToyMat (vec4: x = tintMask, y = roughness, z = metalness, w = emissiveGlow)
//   - aBaseAO (float: baked bottom-contact ambient occlusion)
import {
  BoxGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  LatheGeometry,
  OctahedronGeometry,
  Shape,
  SphereGeometry,
  TorusGeometry,
  Vector2,
} from '@iwsdk/core';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const _tmpCol = new Color();

function prepPart(geo, hex, { tint = 1.0, rough = 0.36, metal = 0.06, glow = 0.0, aoHeight = 0.08 } = {}) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (!g.attributes.normal) g.computeVertexNormals();
  const pos = g.attributes.position;
  const count = pos.count;

  if (!g.attributes.uv) {
    const uvs = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      uvs[i * 2] = pos.getX(i) * 4.0 + 0.5;
      uvs[i * 2 + 1] = pos.getZ(i) * 4.0 + 0.5;
    }
    g.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  }

  _tmpCol.setHex(hex);
  const colors = new Float32Array(count * 3);
  const matAttr = new Float32Array(count * 4);
  const aoAttr = new Float32Array(count);

  const invAO = 1 / Math.max(0.025, aoHeight);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = _tmpCol.r;
    colors[i * 3 + 1] = _tmpCol.g;
    colors[i * 3 + 2] = _tmpCol.b;

    matAttr[i * 4] = tint;
    matAttr[i * 4 + 1] = rough;
    matAttr[i * 4 + 2] = metal;
    matAttr[i * 4 + 3] = glow;

    const y = Math.max(0, pos.getY(i));
    aoAttr[i] = 0.62 + 0.38 * Math.min(1.0, y * invAO);
  }

  g.setAttribute('color', new Float32BufferAttribute(colors, 3));
  g.setAttribute('aToyMat', new Float32BufferAttribute(matAttr, 4));
  g.setAttribute('aBaseAO', new Float32BufferAttribute(aoAttr, 1));
  geo.dispose();
  return g;
}

function mergeParts(parts) {
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) throw new Error('Monster Munch: failed to merge toy geometry parts');
  merged.computeBoundingSphere();
  return merged;
}

// ===========================================================================
// TIER 0: CHUNKY MORSELS (~8–9 cm, minHoleR: 0.145)
// ===========================================================================

function buildMarbleDiceGeo() {
  const parts = [];
  // Smooth glossy toy marble with an equatorial stripe & crown jewel
  const orb = new SphereGeometry(0.036, 16, 12);
  orb.translate(0, 0.036, 0);
  parts.push(prepPart(orb, 0xffffff, { tint: 1.0, rough: 0.12, metal: 0.08, glow: 0.12, aoHeight: 0.06 }));

  const band = new TorusGeometry(0.035, 0.006, 8, 18);
  band.rotateX(Math.PI * 0.35);
  band.translate(0, 0.036, 0);
  parts.push(prepPart(band, 0xfff8e2, { tint: 0.0, rough: 0.20, metal: 0.25, glow: 0.22, aoHeight: 0.06 }));
  return mergeParts(parts);
}

function buildJellybeanGeo() {
  const parts = [];
  const bean = new SphereGeometry(0.036, 16, 12);
  bean.scale(1.25, 0.85, 0.92);
  bean.translate(0, 0.031, 0);
  parts.push(prepPart(bean, 0xffffff, { tint: 1.0, rough: 0.14, metal: 0.04, glow: 0.14, aoHeight: 0.06 }));

  const sheen = new SphereGeometry(0.013, 10, 8);
  sheen.scale(1.4, 0.6, 0.8);
  sheen.translate(0.010, 0.052, 0.010);
  parts.push(prepPart(sheen, 0xffffff, { tint: 0.0, rough: 0.08, metal: 0.02, glow: 0.38, aoHeight: 0.06 }));
  return mergeParts(parts);
}

function buildEnergyShardGeo() {
  const parts = [];
  const main = new OctahedronGeometry(0.038, 0);
  main.scale(0.82, 1.38, 0.82);
  main.translate(0, 0.050, 0);
  parts.push(prepPart(main, 0xffffff, { tint: 1.0, rough: 0.14, metal: 0.25, glow: 0.56, aoHeight: 0.08 }));

  const ring = new TorusGeometry(0.034, 0.005, 6, 16);
  ring.rotateX(Math.PI / 2);
  ring.translate(0, 0.044, 0);
  parts.push(prepPart(ring, 0xe8ffff, { tint: 0.0, rough: 0.16, metal: 0.72, glow: 0.42, aoHeight: 0.08 }));
  return mergeParts(parts);
}

function buildIceCubeGeo() {
  const parts = [];
  const ice = new BoxGeometry(0.056, 0.056, 0.056);
  ice.translate(0, 0.028, 0);
  parts.push(prepPart(ice, 0xffffff, { tint: 1.0, rough: 0.12, metal: 0.08, glow: 0.22, aoHeight: 0.06 }));

  const glint = new OctahedronGeometry(0.024, 0);
  glint.translate(0, 0.058, 0);
  parts.push(prepPart(glint, 0xffffff, { tint: 0.0, rough: 0.08, metal: 0.20, glow: 0.48, aoHeight: 0.06 }));
  return mergeParts(parts);
}

// ===========================================================================
// TIER 1: TRINKETS (~11–13 cm, minHoleR: 0.205)
// ===========================================================================

function buildWoodBlockGeo() {
  // Classic painted wooden spinning top with crisp coloured stripes & brass tip
  const parts = [];
  const tip = new ConeGeometry(0.016, 0.028, 14);
  tip.rotateX(Math.PI);
  tip.translate(0, 0.014, 0);
  parts.push(prepPart(tip, 0xd8b45a, { tint: 0.0, rough: 0.22, metal: 0.82, glow: 0.02, aoHeight: 0.08 }));

  const lower = new ConeGeometry(0.056, 0.058, 18);
  lower.rotateX(Math.PI);
  lower.translate(0, 0.054, 0);
  parts.push(prepPart(lower, 0xffffff, { tint: 1.0, rough: 0.34, metal: 0.04, glow: 0.02, aoHeight: 0.10 }));

  const collar = new CylinderGeometry(0.058, 0.058, 0.014, 18);
  collar.translate(0, 0.086, 0);
  parts.push(prepPart(collar, 0xffd24c, { tint: 0.0, rough: 0.28, metal: 0.12, glow: 0.04, aoHeight: 0.10 }));

  const crown = new SphereGeometry(0.052, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.45);
  crown.scale(1.0, 0.55, 1.0);
  crown.translate(0, 0.092, 0);
  parts.push(prepPart(crown, 0xffffff, { tint: 1.0, rough: 0.30, metal: 0.06, glow: 0.02, aoHeight: 0.10 }));

  const stem = new CylinderGeometry(0.010, 0.014, 0.036, 12);
  stem.translate(0, 0.126, 0);
  parts.push(prepPart(stem, 0xb86f34, { tint: 0.0, rough: 0.52, metal: 0.04, glow: 0.0, aoHeight: 0.10 }));
  return mergeParts(parts);
}

function buildLollipopGeo() {
  const parts = [];
  const stick = new CylinderGeometry(0.007, 0.008, 0.056, 10);
  stick.translate(0, 0.028, 0);
  parts.push(prepPart(stick, 0xfff9f0, { tint: 0.0, rough: 0.38, metal: 0.02, glow: 0.04, aoHeight: 0.08 }));

  const disc = new CylinderGeometry(0.052, 0.052, 0.024, 18);
  disc.rotateX(Math.PI / 2);
  disc.translate(0, 0.096, 0);
  parts.push(prepPart(disc, 0xffffff, { tint: 1.0, rough: 0.16, metal: 0.04, glow: 0.12, aoHeight: 0.12 }));

  const swirl = new TorusGeometry(0.034, 0.008, 8, 18);
  swirl.translate(0, 0.096, 0.011);
  parts.push(prepPart(swirl, 0xffffff, { tint: 0.0, rough: 0.14, metal: 0.02, glow: 0.18, aoHeight: 0.12 }));

  const centerDot = new SphereGeometry(0.015, 12, 10);
  centerDot.translate(0, 0.096, 0.012);
  parts.push(prepPart(centerDot, 0xffd166, { tint: 0.0, rough: 0.16, metal: 0.06, glow: 0.22, aoHeight: 0.12 }));
  return mergeParts(parts);
}

function buildStarCrystalGeo() {
  const parts = [];
  const shape = new Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 0.056 : 0.026;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const star = new ExtrudeGeometry(shape, { depth: 0.028, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.005, bevelSegments: 2, curveSegments: 2 });
  star.translate(0, 0.064, -0.014);
  parts.push(prepPart(star, 0xffffff, { tint: 1.0, rough: 0.16, metal: 0.30, glow: 0.40, aoHeight: 0.10 }));
  return mergeParts(parts);
}

function buildSnowflakeGeo() {
  const parts = [];
  for (let k = 0; k < 3; k++) {
    const arm = new BoxGeometry(0.112, 0.018, 0.016);
    arm.rotateZ((k * Math.PI) / 3);
    arm.translate(0, 0.064, 0);
    parts.push(prepPart(arm, 0xffffff, { tint: 1.0, rough: 0.14, metal: 0.12, glow: 0.24, aoHeight: 0.10 }));
  }
  const hub = new SphereGeometry(0.024, 14, 10);
  hub.translate(0, 0.064, 0);
  parts.push(prepPart(hub, 0xe8fcff, { tint: 0.0, rough: 0.12, metal: 0.16, glow: 0.35, aoHeight: 0.10 }));
  return mergeParts(parts);
}

// ===========================================================================
// TIER 2: CRUISERS (~16–20 cm, minHoleR: 0.265)
// ===========================================================================

function buildToyCarGeo() {
  const parts = [];
  // Rounded retro coupe chassis with body-coloured roof & tinted glass windows
  const body = new BoxGeometry(0.116, 0.044, 0.192);
  body.translate(0, 0.040, 0);
  parts.push(prepPart(body, 0xffffff, { tint: 1.0, rough: 0.20, metal: 0.24, glow: 0.02, aoHeight: 0.10 }));

  const hood = new CylinderGeometry(0.056, 0.056, 0.108, 12, 1, false, 0, Math.PI);
  hood.rotateZ(Math.PI / 2);
  hood.translate(0, 0.044, 0.046);
  parts.push(prepPart(hood, 0xffffff, { tint: 1.0, rough: 0.20, metal: 0.24, glow: 0.02, aoHeight: 0.10 }));

  const cab = new BoxGeometry(0.092, 0.036, 0.088);
  cab.translate(0, 0.078, -0.012);
  parts.push(prepPart(cab, 0xffffff, { tint: 1.0, rough: 0.22, metal: 0.20, glow: 0.02, aoHeight: 0.11 }));

  const roofCap = new BoxGeometry(0.088, 0.010, 0.082);
  roofCap.translate(0, 0.098, -0.012);
  parts.push(prepPart(roofCap, 0xffffff, { tint: 1.0, rough: 0.18, metal: 0.26, glow: 0.02, aoHeight: 0.11 }));

  const windshield = new BoxGeometry(0.095, 0.024, 0.070);
  windshield.translate(0, 0.077, -0.010);
  parts.push(prepPart(windshield, 0x26384d, { tint: 0.0, rough: 0.08, metal: 0.35, glow: 0.08, aoHeight: 0.11 }));

  for (const [wx, wz] of [[-0.060, 0.056], [0.060, 0.056], [-0.060, -0.056], [0.060, -0.056]]) {
    const tire = new CylinderGeometry(0.027, 0.027, 0.018, 16);
    tire.rotateZ(Math.PI / 2);
    tire.translate(wx, 0.027, wz);
    parts.push(prepPart(tire, 0x1a1e2a, { tint: 0.0, rough: 0.72, metal: 0.08, glow: 0.0, aoHeight: 0.06 }));

    const hub = new CylinderGeometry(0.014, 0.014, 0.021, 12);
    hub.rotateZ(Math.PI / 2);
    hub.translate(wx, 0.027, wz);
    parts.push(prepPart(hub, 0xe8f0fa, { tint: 0.0, rough: 0.16, metal: 0.85, glow: 0.05, aoHeight: 0.06 }));
  }

  for (const hx of [-0.036, 0.036]) {
    const hl = new CylinderGeometry(0.011, 0.011, 0.010, 10);
    hl.rotateX(Math.PI / 2);
    hl.translate(hx, 0.044, 0.098);
    parts.push(prepPart(hl, 0xfff5aa, { tint: 0.0, rough: 0.12, metal: 0.10, glow: 0.65, aoHeight: 0.10 }));
  }
  return mergeParts(parts);
}

function buildDonutGeo() {
  const parts = [];
  const dough = new TorusGeometry(0.066, 0.030, 14, 24);
  dough.rotateX(Math.PI / 2);
  dough.translate(0, 0.030, 0);
  parts.push(prepPart(dough, 0xe8a866, { tint: 0.0, rough: 0.62, metal: 0.02, glow: 0.02, aoHeight: 0.06 }));

  const frosting = new TorusGeometry(0.066, 0.025, 12, 24);
  frosting.rotateX(Math.PI / 2);
  frosting.translate(0, 0.039, 0);
  parts.push(prepPart(frosting, 0xffffff, { tint: 1.0, rough: 0.16, metal: 0.04, glow: 0.12, aoHeight: 0.07 }));

  const spColors = [0xff4d88, 0xffe042, 0x3bf0ff, 0x7eff6b];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    const sp = new CylinderGeometry(0.004, 0.004, 0.018, 6);
    sp.rotateZ(Math.PI / 2);
    sp.rotateY(a + 0.5);
    sp.translate(Math.cos(a) * 0.066, 0.064, Math.sin(a) * 0.066);
    parts.push(prepPart(sp, spColors[i % spColors.length], { tint: 0.0, rough: 0.25, metal: 0.04, glow: 0.16, aoHeight: 0.07 }));
  }
  return mergeParts(parts);
}

function buildUfoGeo() {
  const parts = [];
  const profile = [
    new Vector2(0.00, 0.012),
    new Vector2(0.045, 0.016),
    new Vector2(0.096, 0.038),
    new Vector2(0.056, 0.056),
    new Vector2(0.00, 0.058),
  ];
  const hull = new LatheGeometry(profile, 20);
  parts.push(prepPart(hull, 0xffffff, { tint: 1.0, rough: 0.22, metal: 0.72, glow: 0.12, aoHeight: 0.08 }));

  const dome = new SphereGeometry(0.046, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55);
  dome.translate(0, 0.050, 0);
  parts.push(prepPart(dome, 0xa8f5ff, { tint: 0.0, rough: 0.08, metal: 0.15, glow: 0.42, aoHeight: 0.10 }));

  const ring = new TorusGeometry(0.092, 0.008, 8, 22);
  ring.rotateX(Math.PI / 2);
  ring.translate(0, 0.038, 0);
  parts.push(prepPart(ring, 0xfff07a, { tint: 0.0, rough: 0.18, metal: 0.30, glow: 0.55, aoHeight: 0.08 }));
  return mergeParts(parts);
}

function buildPenguinGeo() {
  const parts = [];
  const body = new SphereGeometry(0.054, 16, 12);
  body.scale(0.95, 1.32, 0.90);
  body.translate(0, 0.068, 0);
  parts.push(prepPart(body, 0xffffff, { tint: 1.0, rough: 0.32, metal: 0.05, glow: 0.04, aoHeight: 0.12 }));

  const belly = new SphereGeometry(0.042, 14, 10);
  belly.scale(0.86, 1.10, 0.65);
  belly.translate(0, 0.064, 0.026);
  parts.push(prepPart(belly, 0xf6f9ff, { tint: 0.0, rough: 0.35, metal: 0.02, glow: 0.06, aoHeight: 0.12 }));

  const beak = new ConeGeometry(0.015, 0.032, 10);
  beak.rotateX(Math.PI * 0.5);
  beak.translate(0, 0.098, 0.056);
  parts.push(prepPart(beak, 0xff9f2e, { tint: 0.0, rough: 0.28, metal: 0.04, glow: 0.08, aoHeight: 0.12 }));

  for (const sx of [-0.026, 0.026]) {
    const foot = new BoxGeometry(0.026, 0.011, 0.038);
    foot.translate(sx, 0.006, 0.020);
    parts.push(prepPart(foot, 0xff9f2e, { tint: 0.0, rough: 0.35, metal: 0.02, glow: 0.04, aoHeight: 0.05 }));
  }
  return mergeParts(parts);
}

// ===========================================================================
// TIER 3: TREATS (~20–24 cm, minHoleR: 0.335)
// ===========================================================================

function buildGiftBoxGeo() {
  const parts = [];
  const box = new BoxGeometry(0.148, 0.130, 0.148);
  box.translate(0, 0.065, 0);
  parts.push(prepPart(box, 0xffffff, { tint: 1.0, rough: 0.34, metal: 0.06, glow: 0.04, aoHeight: 0.14 }));

  const lid = new BoxGeometry(0.160, 0.030, 0.160);
  lid.translate(0, 0.138, 0);
  parts.push(prepPart(lid, 0xffffff, { tint: 1.0, rough: 0.28, metal: 0.08, glow: 0.06, aoHeight: 0.14 }));

  const ribX = new BoxGeometry(0.165, 0.154, 0.028);
  ribX.translate(0, 0.077, 0);
  parts.push(prepPart(ribX, 0xffe066, { tint: 0.0, rough: 0.20, metal: 0.55, glow: 0.14, aoHeight: 0.14 }));

  const ribZ = new BoxGeometry(0.028, 0.154, 0.165);
  ribZ.translate(0, 0.077, 0);
  parts.push(prepPart(ribZ, 0xffe066, { tint: 0.0, rough: 0.20, metal: 0.55, glow: 0.14, aoHeight: 0.14 }));

  for (const [rx, ry] of [[-0.020, 0.55], [0.020, -0.55]]) {
    const bow = new TorusGeometry(0.026, 0.009, 8, 14);
    bow.rotateY(ry);
    bow.translate(rx, 0.164, 0);
    parts.push(prepPart(bow, 0xffd147, { tint: 0.0, rough: 0.18, metal: 0.50, glow: 0.18, aoHeight: 0.14 }));
  }
  return mergeParts(parts);
}

function buildCupcakeGeo() {
  const parts = [];
  const cup = new CylinderGeometry(0.086, 0.062, 0.088, 18);
  cup.translate(0, 0.044, 0);
  parts.push(prepPart(cup, 0xf2cfa0, { tint: 0.0, rough: 0.65, metal: 0.02, glow: 0.02, aoHeight: 0.10 }));

  const icingProfile = [
    new Vector2(0.092, 0.084),
    new Vector2(0.080, 0.114),
    new Vector2(0.060, 0.140),
    new Vector2(0.036, 0.166),
    new Vector2(0.0, 0.178),
  ];
  const icing = new LatheGeometry(icingProfile, 18);
  parts.push(prepPart(icing, 0xffffff, { tint: 1.0, rough: 0.22, metal: 0.04, glow: 0.12, aoHeight: 0.14 }));

  const cherry = new SphereGeometry(0.022, 14, 10);
  cherry.translate(0, 0.188, 0);
  parts.push(prepPart(cherry, 0xff1e4d, { tint: 0.0, rough: 0.12, metal: 0.08, glow: 0.24, aoHeight: 0.14 }));
  return mergeParts(parts);
}

function buildCargoPodGeo() {
  const parts = [];
  const base = new CylinderGeometry(0.072, 0.080, 0.132, 12);
  base.translate(0, 0.066, 0);
  parts.push(prepPart(base, 0x3b486b, { tint: 0.0, rough: 0.34, metal: 0.65, glow: 0.04, aoHeight: 0.14 }));

  const band = new CylinderGeometry(0.080, 0.080, 0.030, 12);
  band.translate(0, 0.074, 0);
  parts.push(prepPart(band, 0xffffff, { tint: 1.0, rough: 0.20, metal: 0.25, glow: 0.50, aoHeight: 0.14 }));

  const cap = new SphereGeometry(0.062, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5);
  cap.translate(0, 0.130, 0);
  parts.push(prepPart(cap, 0xd8ecff, { tint: 0.0, rough: 0.18, metal: 0.72, glow: 0.18, aoHeight: 0.14 }));
  return mergeParts(parts);
}

function buildSnowmanGeo() {
  const parts = [];
  const bot = new SphereGeometry(0.074, 16, 12);
  bot.translate(0, 0.068, 0);
  parts.push(prepPart(bot, 0xf2faff, { tint: 0.0, rough: 0.45, metal: 0.02, glow: 0.08, aoHeight: 0.15 }));

  const mid = new SphereGeometry(0.052, 14, 10);
  mid.translate(0, 0.146, 0);
  parts.push(prepPart(mid, 0xf5fbff, { tint: 0.0, rough: 0.42, metal: 0.02, glow: 0.08, aoHeight: 0.15 }));

  const scarf = new TorusGeometry(0.045, 0.012, 8, 16);
  scarf.rotateX(Math.PI / 2);
  scarf.translate(0, 0.114, 0);
  parts.push(prepPart(scarf, 0xffffff, { tint: 1.0, rough: 0.60, metal: 0.02, glow: 0.08, aoHeight: 0.15 }));

  const carrot = new ConeGeometry(0.011, 0.038, 10);
  carrot.rotateX(Math.PI * 0.5);
  carrot.translate(0, 0.146, 0.060);
  parts.push(prepPart(carrot, 0xff7b29, { tint: 0.0, rough: 0.35, metal: 0.02, glow: 0.06, aoHeight: 0.15 }));

  const hatBrim = new CylinderGeometry(0.054, 0.054, 0.009, 16);
  hatBrim.translate(0, 0.190, 0);
  parts.push(prepPart(hatBrim, 0x1a1d2e, { tint: 0.0, rough: 0.45, metal: 0.08, glow: 0.02, aoHeight: 0.15 }));

  const hatTop = new CylinderGeometry(0.036, 0.038, 0.044, 16);
  hatTop.translate(0, 0.214, 0);
  parts.push(prepPart(hatTop, 0x1a1d2e, { tint: 0.0, rough: 0.45, metal: 0.08, glow: 0.02, aoHeight: 0.15 }));
  return mergeParts(parts);
}

// ===========================================================================
// TIER 4: LANDMARKS (~30–34 cm, minHoleR: 0.405)
// ===========================================================================

function buildPineTreeGeo() {
  const parts = [];
  const trunk = new CylinderGeometry(0.026, 0.032, 0.084, 12);
  trunk.translate(0, 0.042, 0);
  parts.push(prepPart(trunk, 0x7a4826, { tint: 0.0, rough: 0.78, metal: 0.02, glow: 0.0, aoHeight: 0.14 }));

  for (const [r, h, y] of [[0.140, 0.135, 0.125], [0.112, 0.120, 0.195], [0.080, 0.105, 0.265]]) {
    const bough = new ConeGeometry(r, h, 16);
    bough.translate(0, y, 0);
    parts.push(prepPart(bough, 0xffffff, { tint: 1.0, rough: 0.48, metal: 0.03, glow: 0.04, aoHeight: 0.18 }));
  }

  const star = new OctahedronGeometry(0.020, 0);
  star.translate(0, 0.326, 0);
  parts.push(prepPart(star, 0xffe45e, { tint: 0.0, rough: 0.16, metal: 0.65, glow: 0.48, aoHeight: 0.18 }));
  return mergeParts(parts);
}

function buildCandyTreeGeo() {
  const parts = [];
  const trunk = new CylinderGeometry(0.022, 0.028, 0.135, 14);
  trunk.translate(0, 0.068, 0);
  parts.push(prepPart(trunk, 0xfff8f2, { tint: 0.0, rough: 0.22, metal: 0.04, glow: 0.08, aoHeight: 0.15 }));

  const puff1 = new SphereGeometry(0.095, 16, 12);
  puff1.translate(0, 0.175, 0);
  parts.push(prepPart(puff1, 0xffffff, { tint: 1.0, rough: 0.24, metal: 0.04, glow: 0.12, aoHeight: 0.20 }));

  const puff2 = new SphereGeometry(0.066, 14, 10);
  puff2.translate(0, 0.265, 0);
  parts.push(prepPart(puff2, 0xffd1e8, { tint: 0.0, rough: 0.24, metal: 0.04, glow: 0.18, aoHeight: 0.20 }));
  return mergeParts(parts);
}

function buildCrystalSpireGeo() {
  const parts = [];
  const ped = new CylinderGeometry(0.062, 0.076, 0.048, 8);
  ped.translate(0, 0.024, 0);
  parts.push(prepPart(ped, 0x242c4d, { tint: 0.0, rough: 0.32, metal: 0.72, glow: 0.06, aoHeight: 0.14 }));

  const spire = new ConeGeometry(0.062, 0.265, 6);
  spire.translate(0, 0.172, 0);
  parts.push(prepPart(spire, 0xffffff, { tint: 1.0, rough: 0.12, metal: 0.28, glow: 0.54, aoHeight: 0.20 }));

  const halo = new TorusGeometry(0.078, 0.008, 8, 18);
  halo.rotateX(Math.PI * 0.42);
  halo.translate(0, 0.195, 0);
  parts.push(prepPart(halo, 0xfff08a, { tint: 0.0, rough: 0.16, metal: 0.45, glow: 0.56, aoHeight: 0.20 }));
  return mergeParts(parts);
}

function buildSnowTreeGeo() {
  const parts = [];
  const trunk = new CylinderGeometry(0.024, 0.030, 0.078, 12);
  trunk.translate(0, 0.039, 0);
  parts.push(prepPart(trunk, 0x5d4536, { tint: 0.0, rough: 0.76, metal: 0.02, glow: 0.0, aoHeight: 0.14 }));

  for (const [r, h, y] of [[0.132, 0.130, 0.125], [0.104, 0.115, 0.195], [0.072, 0.095, 0.262]]) {
    const bough = new ConeGeometry(r, h, 14);
    bough.translate(0, y, 0);
    parts.push(prepPart(bough, 0xffffff, { tint: 1.0, rough: 0.42, metal: 0.04, glow: 0.10, aoHeight: 0.18 }));
  }

  const snowCap = new ConeGeometry(0.056, 0.068, 14);
  snowCap.translate(0, 0.278, 0);
  parts.push(prepPart(snowCap, 0xf2fbff, { tint: 0.0, rough: 0.34, metal: 0.02, glow: 0.18, aoHeight: 0.18 }));
  return mergeParts(parts);
}

// ===========================================================================
// TIER 5: STRUCTURES (~35–38 cm, minHoleR: 0.475)
// ===========================================================================

function buildStorybookCottageGeo() {
  const parts = [];
  const walls = new BoxGeometry(0.220, 0.155, 0.190);
  walls.translate(0, 0.078, 0);
  parts.push(prepPart(walls, 0xfff5e4, { tint: 0.0, rough: 0.62, metal: 0.02, glow: 0.03, aoHeight: 0.18 }));

  const roof = new ConeGeometry(0.185, 0.155, 4);
  roof.rotateY(Math.PI / 4);
  roof.translate(0, 0.228, 0);
  parts.push(prepPart(roof, 0xffffff, { tint: 1.0, rough: 0.46, metal: 0.04, glow: 0.04, aoHeight: 0.22 }));

  const chimney = new BoxGeometry(0.036, 0.078, 0.036);
  chimney.translate(0.064, 0.220, -0.036);
  parts.push(prepPart(chimney, 0xb8523d, { tint: 0.0, rough: 0.72, metal: 0.02, glow: 0.02, aoHeight: 0.22 }));

  const door = new BoxGeometry(0.050, 0.082, 0.016);
  door.translate(0, 0.042, 0.098);
  parts.push(prepPart(door, 0x7d4423, { tint: 0.0, rough: 0.65, metal: 0.04, glow: 0.02, aoHeight: 0.14 }));

  for (const wx of [-0.068, 0.068]) {
    const win = new BoxGeometry(0.038, 0.042, 0.014);
    win.translate(wx, 0.092, 0.098);
    parts.push(prepPart(win, 0xffe47a, { tint: 0.0, rough: 0.18, metal: 0.05, glow: 0.62, aoHeight: 0.16 }));
  }
  return mergeParts(parts);
}

function buildGingerbreadHouseGeo() {
  const parts = [];
  const walls = new BoxGeometry(0.215, 0.150, 0.185);
  walls.translate(0, 0.075, 0);
  parts.push(prepPart(walls, 0xc7773c, { tint: 0.0, rough: 0.68, metal: 0.02, glow: 0.03, aoHeight: 0.18 }));

  const roof = new ConeGeometry(0.182, 0.150, 4);
  roof.rotateY(Math.PI / 4);
  roof.translate(0, 0.222, 0);
  parts.push(prepPart(roof, 0xffffff, { tint: 1.0, rough: 0.26, metal: 0.04, glow: 0.12, aoHeight: 0.22 }));

  const door = new BoxGeometry(0.050, 0.080, 0.016);
  door.translate(0, 0.040, 0.096);
  parts.push(prepPart(door, 0xff5a9d, { tint: 0.0, rough: 0.24, metal: 0.04, glow: 0.18, aoHeight: 0.14 }));

  for (const wx of [-0.064, 0.064]) {
    const win = new BoxGeometry(0.036, 0.038, 0.014);
    win.translate(wx, 0.088, 0.096);
    parts.push(prepPart(win, 0xfff099, { tint: 0.0, rough: 0.16, metal: 0.04, glow: 0.60, aoHeight: 0.16 }));
  }
  return mergeParts(parts);
}

function buildLunarDomeGeo() {
  const parts = [];
  const deck = new CylinderGeometry(0.135, 0.148, 0.042, 20);
  deck.translate(0, 0.021, 0);
  parts.push(prepPart(deck, 0x3b486e, { tint: 0.0, rough: 0.32, metal: 0.72, glow: 0.06, aoHeight: 0.14 }));

  const dome = new SphereGeometry(0.118, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.5);
  dome.translate(0, 0.042, 0);
  parts.push(prepPart(dome, 0xffffff, { tint: 1.0, rough: 0.12, metal: 0.22, glow: 0.36, aoHeight: 0.20 }));

  const ring = new TorusGeometry(0.128, 0.011, 8, 24);
  ring.rotateX(Math.PI / 2);
  ring.translate(0, 0.045, 0);
  parts.push(prepPart(ring, 0x00f5ff, { tint: 0.0, rough: 0.16, metal: 0.35, glow: 0.60, aoHeight: 0.14 }));
  return mergeParts(parts);
}

function buildIceIglooGeo() {
  const parts = [];
  const dome = new SphereGeometry(0.130, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52);
  dome.translate(0, 0, 0);
  parts.push(prepPart(dome, 0xffffff, { tint: 1.0, rough: 0.26, metal: 0.06, glow: 0.16, aoHeight: 0.18 }));

  const tunnel = new CylinderGeometry(0.056, 0.056, 0.088, 12, 1, false, 0, Math.PI);
  tunnel.rotateZ(Math.PI / 2);
  tunnel.rotateY(Math.PI / 2);
  tunnel.translate(0, 0.008, 0.120);
  parts.push(prepPart(tunnel, 0xe8fbff, { tint: 0.0, rough: 0.28, metal: 0.04, glow: 0.20, aoHeight: 0.14 }));

  const doorGlow = new BoxGeometry(0.066, 0.062, 0.012);
  doorGlow.translate(0, 0.032, 0.122);
  parts.push(prepPart(doorGlow, 0xffd266, { tint: 0.0, rough: 0.18, metal: 0.04, glow: 0.65, aoHeight: 0.14 }));
  return mergeParts(parts);
}

// ===========================================================================
// TIER 6: HERO LANDMARKS (~40–42 cm, minHoleR: 0.520)
// ===========================================================================

function buildRetroRocketGeo() {
  const parts = [];
  const hullProfile = [
    new Vector2(0.050, 0.012),
    new Vector2(0.088, 0.092),
    new Vector2(0.086, 0.220),
    new Vector2(0.048, 0.320),
    new Vector2(0.00, 0.395),
  ];
  const hull = new LatheGeometry(hullProfile, 22);
  parts.push(prepPart(hull, 0xf8fbff, { tint: 0.0, rough: 0.20, metal: 0.52, glow: 0.05, aoHeight: 0.28 }));

  const nose = new ConeGeometry(0.052, 0.095, 18);
  nose.translate(0, 0.365, 0);
  parts.push(prepPart(nose, 0xffffff, { tint: 1.0, rough: 0.18, metal: 0.35, glow: 0.10, aoHeight: 0.28 }));

  const porthole = new CylinderGeometry(0.032, 0.032, 0.022, 16);
  porthole.rotateX(Math.PI / 2);
  porthole.translate(0, 0.185, 0.082);
  parts.push(prepPart(porthole, 0x62f2ff, { tint: 0.0, rough: 0.08, metal: 0.20, glow: 0.56, aoHeight: 0.28 }));

  for (let i = 0; i < 3; i++) {
    const fin = new BoxGeometry(0.016, 0.115, 0.082);
    fin.translate(0, 0.068, 0.088);
    fin.rotateY((i / 3) * Math.PI * 2);
    parts.push(prepPart(fin, 0xffffff, { tint: 1.0, rough: 0.24, metal: 0.30, glow: 0.08, aoHeight: 0.16 }));
  }

  const nozzle = new ConeGeometry(0.046, 0.050, 14);
  nozzle.translate(0, 0.022, 0);
  parts.push(prepPart(nozzle, 0xff8033, { tint: 0.0, rough: 0.20, metal: 0.20, glow: 0.62, aoHeight: 0.14 }));
  return mergeParts(parts);
}

function buildBirthdayCakeGeo() {
  const parts = [];
  const tier1 = new CylinderGeometry(0.145, 0.152, 0.115, 22);
  tier1.translate(0, 0.058, 0);
  parts.push(prepPart(tier1, 0xffffff, { tint: 1.0, rough: 0.28, metal: 0.04, glow: 0.08, aoHeight: 0.22 }));

  const tier2 = new CylinderGeometry(0.106, 0.112, 0.102, 22);
  tier2.translate(0, 0.166, 0);
  parts.push(prepPart(tier2, 0xfff8f0, { tint: 0.0, rough: 0.24, metal: 0.04, glow: 0.10, aoHeight: 0.22 }));

  const tier3 = new CylinderGeometry(0.070, 0.074, 0.084, 20);
  tier3.translate(0, 0.258, 0);
  parts.push(prepPart(tier3, 0xffffff, { tint: 1.0, rough: 0.24, metal: 0.04, glow: 0.12, aoHeight: 0.22 }));

  for (const [cx, cz] of [[0, 0], [-0.036, 0.022], [0.036, 0.022]]) {
    const candle = new CylinderGeometry(0.008, 0.008, 0.058, 10);
    candle.translate(cx, 0.328, cz);
    parts.push(prepPart(candle, 0x62f2ff, { tint: 0.0, rough: 0.30, metal: 0.05, glow: 0.18, aoHeight: 0.24 }));

    const flame = new SphereGeometry(0.013, 10, 8);
    flame.scale(0.8, 1.4, 0.8);
    flame.translate(cx, 0.366, cz);
    parts.push(prepPart(flame, 0xffdf4d, { tint: 0.0, rough: 0.10, metal: 0.02, glow: 0.80, aoHeight: 0.24 }));
  }
  return mergeParts(parts);
}

// ===========================================================================
// Theme Geometry Builder
// ===========================================================================
export function buildThemeToyGeometries(themeId) {
  switch (themeId) {
    case 'candyland':
      return [
        buildJellybeanGeo(),
        buildLollipopGeo(),
        buildDonutGeo(),
        buildCupcakeGeo(),
        buildCandyTreeGeo(),
        buildGingerbreadHouseGeo(),
        buildBirthdayCakeGeo(),
      ];
    case 'neonspace':
      return [
        buildEnergyShardGeo(),
        buildStarCrystalGeo(),
        buildUfoGeo(),
        buildCargoPodGeo(),
        buildCrystalSpireGeo(),
        buildLunarDomeGeo(),
        buildRetroRocketGeo(),
      ];
    case 'icekingdom':
      return [
        buildIceCubeGeo(),
        buildSnowflakeGeo(),
        buildPenguinGeo(),
        buildSnowmanGeo(),
        buildSnowTreeGeo(),
        buildIceIglooGeo(),
        buildRetroRocketGeo(),
      ];
    case 'toytown':
    default:
      return [
        buildMarbleDiceGeo(),
        buildWoodBlockGeo(),
        buildToyCarGeo(),
        buildGiftBoxGeo(),
        buildPineTreeGeo(),
        buildStorybookCottageGeo(),
        buildRetroRocketGeo(),
      ];
  }
}

// ===========================================================================
// 3 Sculpted Physical Special Geometries (1 BatchedMesh draw call!)
// ===========================================================================

function buildSpringBumperGeo() {
  const parts = [];
  const base = new CylinderGeometry(0.068, 0.076, 0.015, 16);
  base.translate(0, 0.008, 0);
  parts.push(prepPart(base, 0x7a889e, { tint: 0.0, rough: 0.24, metal: 0.80, glow: 0.02, aoHeight: 0.06 }));

  for (let i = 0; i < 3; i++) {
    const coil = new TorusGeometry(0.044, 0.010, 8, 16);
    coil.rotateX(Math.PI / 2 + 0.14);
    coil.rotateY(i * 1.1);
    coil.translate(0, 0.032 + i * 0.028, 0);
    parts.push(prepPart(coil, 0xd8e6f7, { tint: 0.0, rough: 0.16, metal: 0.86, glow: 0.06, aoHeight: 0.08 }));
  }

  const padRim = new CylinderGeometry(0.075, 0.068, 0.022, 16);
  padRim.translate(0, 0.114, 0);
  parts.push(prepPart(padRim, 0x38eb5c, { tint: 0.0, rough: 0.28, metal: 0.08, glow: 0.22, aoHeight: 0.08 }));

  const padTop = new CylinderGeometry(0.056, 0.056, 0.010, 16);
  padTop.translate(0, 0.126, 0);
  parts.push(prepPart(padTop, 0xff364c, { tint: 0.0, rough: 0.24, metal: 0.05, glow: 0.24, aoHeight: 0.08 }));

  const bullseye = new CylinderGeometry(0.024, 0.024, 0.012, 14);
  bullseye.translate(0, 0.129, 0);
  parts.push(prepPart(bullseye, 0xfffdf2, { tint: 0.0, rough: 0.18, metal: 0.04, glow: 0.34, aoHeight: 0.08 }));

  return mergeParts(parts);
}

function buildHorseshoeMagnetGeo() {
  const parts = [];
  const arch = new TorusGeometry(0.054, 0.019, 10, 16, Math.PI);
  arch.rotateZ(Math.PI);
  arch.translate(0, 0.072, 0);
  parts.push(prepPart(arch, 0xe82038, { tint: 0.0, rough: 0.22, metal: 0.18, glow: 0.10, aoHeight: 0.07 }));

  for (const sx of [-0.054, 0.054]) {
    const leg = new BoxGeometry(0.038, 0.052, 0.036);
    leg.translate(sx, 0.096, 0);
    parts.push(prepPart(leg, 0xe82038, { tint: 0.0, rough: 0.22, metal: 0.18, glow: 0.10, aoHeight: 0.07 }));

    const poleTip = new BoxGeometry(0.040, 0.032, 0.038);
    poleTip.translate(sx, 0.138, 0);
    parts.push(prepPart(poleTip, 0xe4f0ff, { tint: 0.0, rough: 0.12, metal: 0.88, glow: 0.20, aoHeight: 0.07 }));

    const sparkCap = new BoxGeometry(0.030, 0.010, 0.030);
    sparkCap.translate(sx, 0.158, 0);
    parts.push(prepPart(sparkCap, 0x3cf0ff, { tint: 0.0, rough: 0.10, metal: 0.20, glow: 0.72, aoHeight: 0.07 }));
  }

  return mergeParts(parts);
}

function buildStarPinataGeo() {
  const parts = [];
  const core = new SphereGeometry(0.066, 14, 10);
  core.translate(0, 0.108, 0);
  parts.push(prepPart(core, 0xffd426, { tint: 0.0, rough: 0.42, metal: 0.06, glow: 0.18, aoHeight: 0.09 }));

  const spikeDefs = [
    [0, 0.192, 0, 0, 0, 0xff2e93],
    [0.084, 0.112, 0, 0, -Math.PI / 2, 0x00e5ff],
    [-0.084, 0.112, 0, 0, Math.PI / 2, 0x4cff62],
    [0, 0.112, 0.084, Math.PI / 2, 0, 0xff6b2b],
    [0, 0.112, -0.084, -Math.PI / 2, 0, 0xb85cff],
    [0, 0.032, 0, Math.PI, 0, 0xff2e93],
  ];
  for (const [sx, sy, sz, rx, rz, hex] of spikeDefs) {
    const cone = new ConeGeometry(0.038, 0.088, 10);
    if (rx) cone.rotateX(rx);
    if (rz) cone.rotateZ(rz);
    cone.translate(sx, sy, sz);
    parts.push(prepPart(cone, hex, { tint: 0.0, rough: 0.36, metal: 0.08, glow: 0.24, aoHeight: 0.09 }));
  }

  const band = new TorusGeometry(0.068, 0.011, 8, 16);
  band.rotateX(Math.PI / 2);
  band.translate(0, 0.108, 0);
  parts.push(prepPart(band, 0xfff8e0, { tint: 0.0, rough: 0.30, metal: 0.14, glow: 0.30, aoHeight: 0.09 }));

  const hook = new TorusGeometry(0.018, 0.005, 6, 12);
  hook.translate(0, 0.238, 0);
  parts.push(prepPart(hook, 0xffe44d, { tint: 0.0, rough: 0.16, metal: 0.65, glow: 0.42, aoHeight: 0.09 }));

  return mergeParts(parts);
}

export function buildSpecialGeometries() {
  return {
    bounce: buildSpringBumperGeo(),
    magnet: buildHorseshoeMagnetGeo(),
    pinata: buildStarPinataGeo(),
  };
}
