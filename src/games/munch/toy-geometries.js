// Studio PBR Multi-Part Toy Geometry Factory for Monster Munch (Quest 3 / IWSDK 1.2.0).
// Builds 28 distinct, theme-unique multi-part sculpted geometries (7 multi-scale tiers x 4 worlds)
// spanning 2.5 cm tiny morsels up to 36 cm hero landmarks.
// Every vertex carries:
//   - position, normal, uv (for procedural micro-grain/glaze bump mapping)
//   - color (RGB baked part colour)
//   - aToyMat (vec4: x = tintMask, y = roughness, z = metalness, w = emissiveGlow)
//   - aBaseAO (float: baked bottom-contact ambient occlusion grounding every toy onto carpet/tables)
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

// Normalize every sub-part so mergeGeometries produces one crisp single-draw-call mesh per tier.
function prepPart(geo, hex, { tint = 1.0, rough = 0.42, metal = 0.05, glow = 0.0, aoHeight = 0.05 } = {}) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (!g.attributes.normal) g.computeVertexNormals();
  const pos = g.attributes.position;
  const count = pos.count;

  // Ensure matching UV attribute on every part for seamless procedural bump mapping
  if (!g.attributes.uv) {
    const uvs = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      uvs[i * 2] = (pos.getX(i) + pos.getZ(i)) * 4.0;
      uvs[i * 2 + 1] = pos.getY(i) * 4.0;
    }
    g.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  }

  const c = new Color(hex);
  const colors = new Float32Array(count * 3);
  const matAttr = new Float32Array(count * 4);
  const aoAttr = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;

    matAttr[i * 4] = tint;
    matAttr[i * 4 + 1] = rough;
    matAttr[i * 4 + 2] = metal;
    matAttr[i * 4 + 3] = glow;

    // Baked bottom-contact AO: subtly darkens base where toy meets carpet/table
    const y = Math.max(0, pos.getY(i));
    const u = Math.min(1, y / Math.max(0.015, aoHeight));
    aoAttr[i] = 0.72 + 0.28 * (u * (2 - u));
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

// ---------------------------------------------------------------------------
// TIER 0: TINY MORSELS (2.5–3.8 cm)
// ---------------------------------------------------------------------------
function buildMarbleDiceGeo() {
  // Glossy painted toy block/die with beveled crystal gem pip
  const cube = new BoxGeometry(0.026, 0.026, 0.026);
  cube.translate(0, 0.013, 0);
  const crown = new OctahedronGeometry(0.016, 0);
  crown.rotateY(Math.PI / 4);
  crown.translate(0, 0.020, 0);
  return mergeParts([
    prepPart(cube, 0xffffff, { tint: 1.0, rough: 0.28, metal: 0.05, glow: 0.14, aoHeight: 0.025 }),
    prepPart(crown, 0xffffff, { tint: 0.65, rough: 0.08, metal: 0.15, glow: 0.44, aoHeight: 0.025 }),
  ]);
}

function buildJellybeanGeo() {
  // Glossy plump candy jellybean (lean smooth sphere for 154 instances)
  const bean = new SphereGeometry(0.017, 4, 3);
  bean.scale(1.38, 0.84, 0.92);
  bean.rotateZ(0.22);
  bean.translate(0, 0.014, 0);
  return mergeParts([
    prepPart(bean, 0xffffff, { tint: 1.0, rough: 0.10, metal: 0.04, glow: 0.22, aoHeight: 0.022 }),
  ]);
}

function buildEnergyShardGeo() {
  // Twin glowing neon space crystal shards
  const main = new OctahedronGeometry(0.018, 0);
  main.scale(0.85, 1.55, 0.85);
  main.translate(0, 0.024, 0);
  const sub = new OctahedronGeometry(0.012, 0);
  sub.rotateZ(0.5);
  sub.translate(0.011, 0.012, 0.004);
  return mergeParts([
    prepPart(main, 0xffffff, { tint: 1.0, rough: 0.12, metal: 0.25, glow: 0.56, aoHeight: 0.025 }),
    prepPart(sub, 0xe0ffff, { tint: 0.65, rough: 0.10, metal: 0.20, glow: 0.72, aoHeight: 0.025 }),
  ]);
}

function buildIceCubeGeo() {
  // Faceted sparkling ice crystal cube
  const ice = new BoxGeometry(0.026, 0.026, 0.026);
  ice.rotateY(0.4);
  ice.translate(0, 0.013, 0);
  const glint = new OctahedronGeometry(0.015, 0);
  glint.translate(0, 0.020, 0);
  return mergeParts([
    prepPart(ice, 0xffffff, { tint: 1.0, rough: 0.09, metal: 0.16, glow: 0.30, aoHeight: 0.024 }),
    prepPart(glint, 0xf2fdff, { tint: 0.35, rough: 0.05, metal: 0.28, glow: 0.62, aoHeight: 0.024 }),
  ]);
}

// ---------------------------------------------------------------------------
// TIER 1: SMALL TRINKETS (5.5–8 cm)
// ---------------------------------------------------------------------------
function buildWoodBlockGeo() {
  // Painted wooden alphabet toy block with matte cream face & glossy colored trim + top star
  const body = new BoxGeometry(0.058, 0.058, 0.058);
  body.translate(0, 0.029, 0);
  const faceX = new BoxGeometry(0.061, 0.042, 0.042);
  faceX.translate(0, 0.029, 0);
  const faceZ = new BoxGeometry(0.042, 0.042, 0.061);
  faceZ.translate(0, 0.029, 0);
  const cap = new OctahedronGeometry(0.016, 0);
  cap.scale(1.1, 0.55, 1.1);
  cap.translate(0, 0.064, 0);
  return mergeParts([
    prepPart(body, 0xffffff, { tint: 1.0, rough: 0.52, metal: 0.04, glow: 0.08 }),
    prepPart(faceX, 0xfff3d6, { tint: 0.12, rough: 0.78, metal: 0.0, glow: 0.06 }),
    prepPart(faceZ, 0xfff3d6, { tint: 0.12, rough: 0.78, metal: 0.0, glow: 0.06 }),
    prepPart(cap, 0xffd633, { tint: 0.25, rough: 0.18, metal: 0.38, glow: 0.32 }),
  ]);
}

function buildLollipopGeo() {
  // Glazed swirled candy lollipop standing upright on wooden stick
  const stick = new CylinderGeometry(0.0045, 0.005, 0.042, 4, 1, true);
  stick.translate(0, 0.021, 0);
  const disc = new CylinderGeometry(0.032, 0.032, 0.014, 7);
  disc.rotateX(Math.PI / 2);
  disc.translate(0, 0.062, 0);
  const swirl = new CylinderGeometry(0.020, 0.020, 0.017, 6);
  swirl.rotateX(Math.PI / 2);
  swirl.translate(0, 0.062, 0);
  const centerDot = new CylinderGeometry(0.009, 0.009, 0.019, 5);
  centerDot.rotateX(Math.PI / 2);
  centerDot.translate(0, 0.062, 0);
  return mergeParts([
    prepPart(stick, 0xf2e4cc, { tint: 0.0, rough: 0.85, metal: 0.0, glow: 0.02 }),
    prepPart(disc, 0xffffff, { tint: 1.0, rough: 0.10, metal: 0.06, glow: 0.24 }),
    prepPart(swirl, 0xfffdf8, { tint: 0.08, rough: 0.08, metal: 0.04, glow: 0.30 }),
    prepPart(centerDot, 0xffffff, { tint: 1.0, rough: 0.10, metal: 0.06, glow: 0.32 }),
  ]);
}

function buildStarCrystalGeo() {
  const shape = new Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 0.044 : 0.020;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  shape.closePath();
  const star = new ExtrudeGeometry(shape, { depth: 0.024, bevelEnabled: false, curveSegments: 1 });
  star.center();
  star.translate(0, 0.045, 0);
  return mergeParts([
    prepPart(star, 0xffffff, { tint: 1.0, rough: 0.16, metal: 0.42, glow: 0.38 }),
  ]);
}

function buildSnowflakeGeo() {
  const parts = [];
  for (let i = 0; i < 3; i++) {
    const arm = new BoxGeometry(0.072, 0.012, 0.010);
    arm.rotateZ((i / 3) * Math.PI);
    arm.translate(0, 0.042, 0);
    parts.push(prepPart(arm, 0xffffff, { tint: 1.0, rough: 0.10, metal: 0.28, glow: 0.38 }));
  }
  const hub = new OctahedronGeometry(0.018, 0);
  hub.translate(0, 0.042, 0);
  parts.push(prepPart(hub, 0xe8fbff, { tint: 0.30, rough: 0.08, metal: 0.32, glow: 0.56 }));
  return mergeParts(parts);
}

// ---------------------------------------------------------------------------
// TIER 2: MEDIUM CRUISERS & TREATS (9–13 cm)
// ---------------------------------------------------------------------------
function buildToyCarGeo() {
  // Painted wooden toy car: glossy lacquered body + matte cabin + 4 rubber wheels + glowing headlights!
  const body = new BoxGeometry(0.078, 0.036, 0.126);
  body.translate(0, 0.036, 0);
  const cab = new BoxGeometry(0.066, 0.032, 0.064);
  cab.translate(0, 0.068, -0.008);
  const windshield = new BoxGeometry(0.068, 0.022, 0.056);
  windshield.translate(0, 0.069, -0.008);

  const parts = [
    prepPart(body, 0xffffff, { tint: 1.0, rough: 0.22, metal: 0.28, glow: 0.10 }),
    prepPart(cab, 0xfff8eb, { tint: 0.20, rough: 0.32, metal: 0.08, glow: 0.08 }),
    prepPart(windshield, 0x72e6ff, { tint: 0.0, rough: 0.08, metal: 0.35, glow: 0.30 }),
  ];

  // 4 chunky dark rubber wheels (high roughness 0.92!)
  const wheelPos = [[-0.042, 0.019, 0.038], [0.042, 0.019, 0.038], [-0.042, 0.019, -0.038], [0.042, 0.019, -0.038]];
  for (const [wx, wy, wz] of wheelPos) {
    const w = new CylinderGeometry(0.019, 0.019, 0.014, 8);
    w.rotateZ(Math.PI / 2);
    w.translate(wx, wy, wz);
    parts.push(prepPart(w, 0x22242c, { tint: 0.0, rough: 0.92, metal: 0.0, glow: 0.0 }));
  }

  // 2 glowing headlights
  for (const sx of [-0.024, 0.024]) {
    const hl = new BoxGeometry(0.014, 0.012, 0.008);
    hl.translate(sx, 0.038, 0.064);
    parts.push(prepPart(hl, 0xfff18a, { tint: 0.0, rough: 0.10, metal: 0.20, glow: 0.78 }));
  }
  return mergeParts(parts);
}

function buildDonutGeo() {
  // Matte baked golden dough (rough 0.86) + mirror-gloss candy frosting (rough 0.10) + sprinkles!
  const dough = new TorusGeometry(0.048, 0.022, 4, 8);
  dough.rotateX(Math.PI / 2);
  dough.translate(0, 0.022, 0);

  const frosting = new TorusGeometry(0.048, 0.0185, 3, 8);
  frosting.rotateX(Math.PI / 2);
  frosting.scale(1.02, 0.72, 1.02);
  frosting.translate(0, 0.033, 0);

  const parts = [
    prepPart(dough, 0xe8a85e, { tint: 0.0, rough: 0.86, metal: 0.0, glow: 0.04 }),
    prepPart(frosting, 0xffffff, { tint: 1.0, rough: 0.10, metal: 0.06, glow: 0.16 }),
  ];

  const sprCols = [0xfff066, 0x62f4ff, 0xff5fa2];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    const sp = new BoxGeometry(0.015, 0.006, 0.006);
    sp.rotateY(a + 0.8);
    sp.translate(Math.cos(a) * 0.048, 0.047, Math.sin(a) * 0.048);
    parts.push(prepPart(sp, sprCols[i], { tint: 0.0, rough: 0.16, metal: 0.05, glow: 0.34 }));
  }
  return mergeParts(parts);
}

function buildUfoGeo() {
  // Brushed metallic UFO saucer + glowing neon canopy dome + pulsing rim ring!
  const profile = [
    new Vector2(0.001, 0.012),
    new Vector2(0.042, 0.016),
    new Vector2(0.068, 0.032),
    new Vector2(0.046, 0.044),
    new Vector2(0.001, 0.046),
  ];
  const hull = new LatheGeometry(profile, 10);
  const dome = new SphereGeometry(0.034, 9, 6, 0, Math.PI * 2, 0, Math.PI * 0.55);
  dome.translate(0, 0.040, 0);
  const ring = new TorusGeometry(0.064, 0.006, 4, 10);
  ring.rotateX(Math.PI / 2);
  ring.translate(0, 0.032, 0);
  return mergeParts([
    prepPart(hull, 0xc8d8f0, { tint: 0.25, rough: 0.22, metal: 0.68, glow: 0.08 }),
    prepPart(dome, 0xffffff, { tint: 1.0, rough: 0.08, metal: 0.18, glow: 0.65 }),
    prepPart(ring, 0xffffff, { tint: 1.0, rough: 0.14, metal: 0.20, glow: 0.82 }),
  ]);
}

function buildPenguinGeo() {
  // Glossy tuxedo ice penguin with snowy white belly, flippers, orange beak & webbed feet!
  const body = new SphereGeometry(0.040, 7, 5);
  body.scale(0.96, 1.32, 0.92);
  body.translate(0, 0.054, 0);
  const belly = new SphereGeometry(0.031, 6, 4);
  belly.scale(0.88, 1.15, 0.55);
  belly.translate(0, 0.048, 0.022);
  const beak = new ConeGeometry(0.011, 0.024, 5);
  beak.rotateX(Math.PI / 2);
  beak.translate(0, 0.080, 0.038);
  const footL = new BoxGeometry(0.020, 0.008, 0.028);
  footL.translate(-0.018, 0.004, 0.014);
  const footR = new BoxGeometry(0.020, 0.008, 0.028);
  footR.translate(0.018, 0.004, 0.014);
  return mergeParts([
    prepPart(body, 0xffffff, { tint: 1.0, rough: 0.26, metal: 0.08, glow: 0.06 }),
    prepPart(belly, 0xf6fbff, { tint: 0.0, rough: 0.55, metal: 0.0, glow: 0.12 }),
    prepPart(beak, 0xff922b, { tint: 0.0, rough: 0.22, metal: 0.04, glow: 0.22 }),
    prepPart(footL, 0xff922b, { tint: 0.0, rough: 0.34, metal: 0.02, glow: 0.12 }),
    prepPart(footR, 0xff922b, { tint: 0.0, rough: 0.34, metal: 0.02, glow: 0.12 }),
  ]);
}

// ---------------------------------------------------------------------------
// TIER 3: CHUNKY MID-LARGE TREATS & PINATAS (14–18 cm)
// ---------------------------------------------------------------------------
function buildGiftBoxGeo() {
  const box = new BoxGeometry(0.118, 0.104, 0.118);
  box.translate(0, 0.052, 0);
  const lid = new BoxGeometry(0.128, 0.024, 0.128);
  lid.translate(0, 0.106, 0);
  const ribX = new BoxGeometry(0.132, 0.122, 0.024);
  ribX.translate(0, 0.061, 0);
  const ribZ = new BoxGeometry(0.024, 0.122, 0.132);
  ribZ.translate(0, 0.061, 0);
  const bowL = new TorusGeometry(0.020, 0.007, 4, 8);
  bowL.rotateY(Math.PI / 4);
  bowL.translate(-0.016, 0.134, 0);
  const bowR = new TorusGeometry(0.020, 0.007, 4, 8);
  bowR.rotateY(-Math.PI / 4);
  bowR.translate(0.016, 0.134, 0);
  return mergeParts([
    prepPart(box, 0xffffff, { tint: 1.0, rough: 0.58, metal: 0.04, glow: 0.08 }),
    prepPart(lid, 0xffffff, { tint: 0.90, rough: 0.48, metal: 0.06, glow: 0.10 }),
    prepPart(ribX, 0xffdf59, { tint: 0.0, rough: 0.18, metal: 0.48, glow: 0.26 }),
    prepPart(ribZ, 0xffdf59, { tint: 0.0, rough: 0.18, metal: 0.48, glow: 0.26 }),
    prepPart(bowL, 0xfff08a, { tint: 0.0, rough: 0.16, metal: 0.52, glow: 0.34 }),
    prepPart(bowR, 0xfff08a, { tint: 0.0, rough: 0.16, metal: 0.52, glow: 0.34 }),
  ]);
}

function buildCupcakeGeo() {
  // Fluted bakery wrapper + creamy swirled icing dome + mirror-gloss red cherry on top!
  const cup = new CylinderGeometry(0.068, 0.048, 0.068, 7);
  cup.translate(0, 0.034, 0);
  const icingProfile = [
    new Vector2(0.001, 0.064),
    new Vector2(0.074, 0.068),
    new Vector2(0.058, 0.108),
    new Vector2(0.024, 0.138),
    new Vector2(0.001, 0.148),
  ];
  const icing = new LatheGeometry(icingProfile, 7);
  const cherry = new OctahedronGeometry(0.017, 0);
  cherry.translate(0, 0.154, 0);
  return mergeParts([
    prepPart(cup, 0xf2c68d, { tint: 0.15, rough: 0.88, metal: 0.0, glow: 0.04 }),
    prepPart(icing, 0xffffff, { tint: 1.0, rough: 0.16, metal: 0.04, glow: 0.16 }),
    prepPart(cherry, 0xff1e4d, { tint: 0.0, rough: 0.07, metal: 0.08, glow: 0.34 }),
  ]);
}

function buildCargoPodGeo() {
  // Brushed metallic sci-fi crate with glowing neon power bands!
  const hull = new BoxGeometry(0.118, 0.118, 0.118);
  hull.translate(0, 0.059, 0);
  const core = new BoxGeometry(0.124, 0.032, 0.124);
  core.translate(0, 0.059, 0);
  const cap = new CylinderGeometry(0.038, 0.046, 0.024, 8);
  cap.translate(0, 0.130, 0);
  return mergeParts([
    prepPart(hull, 0x263259, { tint: 0.18, rough: 0.30, metal: 0.65, glow: 0.06 }),
    prepPart(core, 0xffffff, { tint: 1.0, rough: 0.12, metal: 0.25, glow: 0.72 }),
    prepPart(cap, 0xffffff, { tint: 0.85, rough: 0.18, metal: 0.55, glow: 0.42 }),
  ]);
}

function buildSnowmanGeo() {
  // Chubby 3-snowball snowman + bright themed scarf & hat + carrot nose!
  const bot = new SphereGeometry(0.054, 7, 5);
  bot.translate(0, 0.046, 0);
  const mid = new SphereGeometry(0.040, 6, 5);
  mid.translate(0, 0.104, 0);
  const head = new SphereGeometry(0.028, 6, 4);
  head.translate(0, 0.148, 0);
  const scarf = new TorusGeometry(0.032, 0.009, 4, 7);
  scarf.rotateX(Math.PI / 2);
  scarf.translate(0, 0.128, 0);
  const hatBrim = new CylinderGeometry(0.034, 0.034, 0.006, 7);
  hatBrim.translate(0, 0.172, 0);
  const hatTop = new CylinderGeometry(0.022, 0.024, 0.032, 7);
  hatTop.translate(0, 0.189, 0);
  const carrot = new ConeGeometry(0.006, 0.026, 5);
  carrot.rotateX(Math.PI / 2);
  carrot.translate(0, 0.150, 0.034);
  return mergeParts([
    prepPart(bot, 0xf2faff, { tint: 0.0, rough: 0.84, metal: 0.0, glow: 0.12 }),
    prepPart(mid, 0xf6fcff, { tint: 0.0, rough: 0.82, metal: 0.0, glow: 0.14 }),
    prepPart(head, 0xffffff, { tint: 0.0, rough: 0.80, metal: 0.0, glow: 0.16 }),
    prepPart(scarf, 0xffffff, { tint: 1.0, rough: 0.72, metal: 0.0, glow: 0.18 }),
    prepPart(hatBrim, 0xffffff, { tint: 1.0, rough: 0.45, metal: 0.08, glow: 0.12 }),
    prepPart(hatTop, 0x262e42, { tint: 0.30, rough: 0.48, metal: 0.10, glow: 0.08 }),
    prepPart(carrot, 0xff7b1c, { tint: 0.0, rough: 0.40, metal: 0.0, glow: 0.24 }),
  ]);
}

// ---------------------------------------------------------------------------
// TIER 4: TALL SCENIC LANDMARKS (22–28 cm)
// ---------------------------------------------------------------------------
function buildPineTreeGeo() {
  const trunk = new CylinderGeometry(0.022, 0.030, 0.076, 7);
  trunk.translate(0, 0.038, 0);
  const b1 = new ConeGeometry(0.114, 0.115, 8);
  b1.translate(0, 0.115, 0);
  const b2 = new ConeGeometry(0.088, 0.105, 8);
  b2.rotateY(Math.PI / 8);
  b2.translate(0, 0.180, 0);
  const b3 = new ConeGeometry(0.056, 0.082, 8);
  b3.translate(0, 0.236, 0);
  const star = new OctahedronGeometry(0.018, 0);
  star.translate(0, 0.282, 0);
  return mergeParts([
    prepPart(trunk, 0x7c4a26, { tint: 0.0, rough: 0.90, metal: 0.0, glow: 0.02 }),
    prepPart(b1, 0xffffff, { tint: 1.0, rough: 0.72, metal: 0.02, glow: 0.06 }),
    prepPart(b2, 0xffffff, { tint: 0.92, rough: 0.68, metal: 0.02, glow: 0.09 }),
    prepPart(b3, 0xffffff, { tint: 0.84, rough: 0.64, metal: 0.04, glow: 0.12 }),
    prepPart(star, 0xffe866, { tint: 0.0, rough: 0.14, metal: 0.55, glow: 0.62 }),
  ]);
}

function buildCandyTreeGeo() {
  // Striped peppermint trunk + stacked glossy cotton-candy puffs + shiny candy topper!
  const trunk = new CylinderGeometry(0.020, 0.024, 0.110, 6);
  trunk.translate(0, 0.055, 0);
  const stripe = new TorusGeometry(0.024, 0.007, 4, 7);
  stripe.rotateX(Math.PI / 2);
  stripe.translate(0, 0.052, 0);
  const puff1 = new SphereGeometry(0.082, 6, 4);
  puff1.scale(1.12, 0.85, 1.12);
  puff1.translate(0, 0.148, 0);
  const puff2 = new SphereGeometry(0.058, 5, 4);
  puff2.translate(0, 0.222, 0);
  const mint = new CylinderGeometry(0.028, 0.028, 0.012, 7);
  mint.rotateX(Math.PI / 2);
  mint.translate(0, 0.278, 0);
  return mergeParts([
    prepPart(trunk, 0xfff8f2, { tint: 0.0, rough: 0.18, metal: 0.04, glow: 0.14 }),
    prepPart(stripe, 0xff3b7a, { tint: 0.0, rough: 0.14, metal: 0.05, glow: 0.24 }),
    prepPart(puff1, 0xffffff, { tint: 1.0, rough: 0.55, metal: 0.02, glow: 0.16 }),
    prepPart(puff2, 0xffeef8, { tint: 0.72, rough: 0.48, metal: 0.02, glow: 0.22 }),
    prepPart(mint, 0xffdf59, { tint: 0.25, rough: 0.10, metal: 0.12, glow: 0.42 }),
  ]);
}

function buildCrystalSpireGeo() {
  const base = new CylinderGeometry(0.072, 0.086, 0.028, 7);
  base.translate(0, 0.014, 0);
  const main = new ConeGeometry(0.048, 0.255, 6);
  main.translate(0, 0.148, 0);
  const sideL = new ConeGeometry(0.032, 0.165, 5);
  sideL.rotateZ(0.32);
  sideL.translate(-0.044, 0.095, 0.012);
  const sideR = new ConeGeometry(0.028, 0.145, 5);
  sideR.rotateZ(-0.35);
  sideR.translate(0.042, 0.084, -0.016);
  const ring = new TorusGeometry(0.068, 0.008, 4, 10);
  ring.rotateX(Math.PI / 2);
  ring.translate(0, 0.125, 0);
  return mergeParts([
    prepPart(base, 0x263259, { tint: 0.10, rough: 0.30, metal: 0.72, glow: 0.08 }),
    prepPart(main, 0xffffff, { tint: 1.0, rough: 0.10, metal: 0.25, glow: 0.58 }),
    prepPart(sideL, 0xffffff, { tint: 0.85, rough: 0.12, metal: 0.22, glow: 0.48 }),
    prepPart(sideR, 0xe8ffff, { tint: 0.75, rough: 0.12, metal: 0.22, glow: 0.52 }),
    prepPart(ring, 0xffe600, { tint: 0.20, rough: 0.14, metal: 0.45, glow: 0.78 }),
  ]);
}

function buildSnowTreeGeo() {
  const trunk = new CylinderGeometry(0.022, 0.028, 0.074, 7);
  trunk.translate(0, 0.037, 0);
  const b1 = new ConeGeometry(0.112, 0.122, 8);
  b1.translate(0, 0.120, 0);
  const cap1 = new ConeGeometry(0.090, 0.060, 8);
  cap1.translate(0, 0.162, 0);
  const b2 = new ConeGeometry(0.076, 0.106, 8);
  b2.translate(0, 0.215, 0);
  const cap2 = new ConeGeometry(0.056, 0.056, 8);
  cap2.translate(0, 0.248, 0);
  return mergeParts([
    prepPart(trunk, 0x5c4738, { tint: 0.0, rough: 0.90, metal: 0.0, glow: 0.02 }),
    prepPart(b1, 0xffffff, { tint: 1.0, rough: 0.55, metal: 0.08, glow: 0.10 }),
    prepPart(cap1, 0xf2fbff, { tint: 0.05, rough: 0.78, metal: 0.02, glow: 0.22 }),
    prepPart(b2, 0xffffff, { tint: 0.92, rough: 0.50, metal: 0.08, glow: 0.14 }),
    prepPart(cap2, 0xffffff, { tint: 0.0, rough: 0.72, metal: 0.04, glow: 0.28 }),
  ]);
}

// ---------------------------------------------------------------------------
// TIER 5: GIANT HERO STRUCTURES (28–34 cm)
// ---------------------------------------------------------------------------
function buildStorybookCottageGeo() {
  const walls = new BoxGeometry(0.178, 0.148, 0.168);
  walls.translate(0, 0.074, 0);
  const roof = new ConeGeometry(0.168, 0.136, 4);
  roof.rotateY(Math.PI / 4);
  roof.translate(0, 0.214, 0);
  const chimney = new BoxGeometry(0.034, 0.076, 0.034);
  chimney.translate(0.052, 0.232, -0.030);
  const door = new BoxGeometry(0.044, 0.072, 0.016);
  door.translate(0, 0.036, 0.085);
  const wL = new BoxGeometry(0.036, 0.036, 0.016);
  wL.translate(-0.052, 0.088, 0.085);
  const wR = new BoxGeometry(0.036, 0.036, 0.016);
  wR.translate(0.052, 0.088, 0.085);
  const wSL = new BoxGeometry(0.016, 0.040, 0.052);
  wSL.translate(-0.090, 0.086, 0);
  const wSR = new BoxGeometry(0.016, 0.040, 0.052);
  wSR.translate(0.090, 0.086, 0);
  return mergeParts([
    prepPart(walls, 0xfff3de, { tint: 0.16, rough: 0.84, metal: 0.0, glow: 0.05 }),
    prepPart(roof, 0xffffff, { tint: 1.0, rough: 0.42, metal: 0.06, glow: 0.12 }),
    prepPart(chimney, 0xc85545, { tint: 0.15, rough: 0.88, metal: 0.0, glow: 0.04 }),
    prepPart(door, 0x7c4625, { tint: 0.0, rough: 0.78, metal: 0.0, glow: 0.04 }),
    prepPart(wL, 0xffe95c, { tint: 0.0, rough: 0.12, metal: 0.10, glow: 0.82 }),
    prepPart(wR, 0xffe95c, { tint: 0.0, rough: 0.12, metal: 0.10, glow: 0.82 }),
    prepPart(wSL, 0xffe95c, { tint: 0.0, rough: 0.12, metal: 0.10, glow: 0.82 }),
    prepPart(wSR, 0xffe95c, { tint: 0.0, rough: 0.12, metal: 0.10, glow: 0.82 }),
  ]);
}

function buildGingerbreadHouseGeo() {
  const walls = new BoxGeometry(0.176, 0.146, 0.166);
  walls.translate(0, 0.073, 0);
  const roof = new ConeGeometry(0.168, 0.136, 4);
  roof.rotateY(Math.PI / 4);
  roof.translate(0, 0.212, 0);
  const trim = new BoxGeometry(0.186, 0.022, 0.176);
  trim.translate(0, 0.146, 0);
  const door = new BoxGeometry(0.046, 0.074, 0.016);
  door.translate(0, 0.037, 0.084);
  const gum1 = new SphereGeometry(0.018, 6, 5);
  gum1.translate(-0.054, 0.094, 0.086);
  const gum2 = new SphereGeometry(0.018, 6, 5);
  gum2.translate(0.054, 0.094, 0.086);
  const starTop = new OctahedronGeometry(0.022, 0);
  starTop.translate(0, 0.285, 0);
  return mergeParts([
    prepPart(walls, 0xc77d42, { tint: 0.10, rough: 0.88, metal: 0.0, glow: 0.05 }),
    prepPart(roof, 0xfff8fa, { tint: 0.28, rough: 0.14, metal: 0.04, glow: 0.18 }),
    prepPart(trim, 0xffffff, { tint: 1.0, rough: 0.14, metal: 0.04, glow: 0.22 }),
    prepPart(door, 0xffdf6b, { tint: 0.0, rough: 0.14, metal: 0.08, glow: 0.72 }),
    prepPart(gum1, 0xffffff, { tint: 1.0, rough: 0.10, metal: 0.05, glow: 0.38 }),
    prepPart(gum2, 0x62f4df, { tint: 0.0, rough: 0.10, metal: 0.05, glow: 0.38 }),
    prepPart(starTop, 0xffe66d, { tint: 0.0, rough: 0.12, metal: 0.45, glow: 0.65 }),
  ]);
}

function buildLunarDomeGeo() {
  const pad = new CylinderGeometry(0.132, 0.144, 0.028, 10);
  pad.translate(0, 0.014, 0);
  const dome = new SphereGeometry(0.106, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55);
  dome.translate(0, 0.026, 0);
  const airlock = new BoxGeometry(0.056, 0.056, 0.072);
  airlock.translate(0, 0.044, 0.098);
  const antenna = new CylinderGeometry(0.006, 0.008, 0.095, 6);
  antenna.translate(0, 0.170, 0);
  const beacon = new OctahedronGeometry(0.020, 0);
  beacon.translate(0, 0.224, 0);
  return mergeParts([
    prepPart(pad, 0x2a355c, { tint: 0.12, rough: 0.34, metal: 0.72, glow: 0.06 }),
    prepPart(dome, 0xffffff, { tint: 1.0, rough: 0.09, metal: 0.32, glow: 0.46 }),
    prepPart(airlock, 0xc8d8f2, { tint: 0.18, rough: 0.28, metal: 0.60, glow: 0.12 }),
    prepPart(antenna, 0xd8e4ff, { tint: 0.0, rough: 0.22, metal: 0.75, glow: 0.10 }),
    prepPart(beacon, 0xffe600, { tint: 0.0, rough: 0.10, metal: 0.20, glow: 0.92 }),
  ]);
}

function buildIceIglooGeo() {
  const dome = new SphereGeometry(0.124, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.54);
  dome.translate(0, 0.0, 0);
  const tunnel = new CylinderGeometry(0.048, 0.054, 0.088, 8);
  tunnel.rotateX(Math.PI / 2);
  tunnel.translate(0, 0.036, 0.105);
  const hearth = new BoxGeometry(0.050, 0.048, 0.016);
  hearth.translate(0, 0.032, 0.146);
  const ridge = new TorusGeometry(0.118, 0.014, 4, 10);
  ridge.rotateX(Math.PI / 2);
  ridge.translate(0, 0.012, 0);
  return mergeParts([
    prepPart(dome, 0xffffff, { tint: 1.0, rough: 0.14, metal: 0.12, glow: 0.24 }),
    prepPart(tunnel, 0xdcf7ff, { tint: 0.45, rough: 0.16, metal: 0.10, glow: 0.20 }),
    prepPart(hearth, 0xffd166, { tint: 0.0, rough: 0.10, metal: 0.08, glow: 0.88 }),
    prepPart(ridge, 0xf2fbff, { tint: 0.10, rough: 0.76, metal: 0.02, glow: 0.16 }),
  ]);
}

// ---------------------------------------------------------------------------
// TIER 6: SHOWSTOPPING HERO TOYS (32–36 cm)
// ---------------------------------------------------------------------------
function buildRetroRocketGeo() {
  const profile = [
    new Vector2(0.001, 0.046),
    new Vector2(0.048, 0.058),
    new Vector2(0.074, 0.132),
    new Vector2(0.070, 0.222),
    new Vector2(0.044, 0.292),
    new Vector2(0.014, 0.336),
    new Vector2(0.001, 0.352),
  ];
  const fuselage = new LatheGeometry(profile, 10);
  const nose = new ConeGeometry(0.048, 0.068, 10);
  nose.translate(0, 0.312, 0);
  const thruster = new ConeGeometry(0.044, 0.066, 8);
  thruster.rotateX(Math.PI);
  thruster.translate(0, 0.034, 0);
  const porthole = new CylinderGeometry(0.026, 0.026, 0.016, 8);
  porthole.rotateX(Math.PI / 2);
  porthole.translate(0, 0.204, 0.068);
  const parts = [
    prepPart(fuselage, 0xf2f6ff, { tint: 0.18, rough: 0.22, metal: 0.56, glow: 0.08 }),
    prepPart(nose, 0xffffff, { tint: 1.0, rough: 0.18, metal: 0.38, glow: 0.20 }),
    prepPart(thruster, 0xff7b1c, { tint: 0.0, rough: 0.14, metal: 0.12, glow: 0.88 }),
    prepPart(porthole, 0x4ef6ff, { tint: 0.0, rough: 0.08, metal: 0.24, glow: 0.84 }),
  ];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const fin = new BoxGeometry(0.014, 0.106, 0.074);
    fin.rotateX(0.30);
    fin.translate(0, 0.066, 0.082);
    fin.rotateY(a);
    parts.push(prepPart(fin, 0xffffff, { tint: 1.0, rough: 0.20, metal: 0.35, glow: 0.16 }));
  }
  return mergeParts(parts);
}

function buildBirthdayCakeGeo() {
  // Giant 3-Tier Celebration Birthday Cake with glossy frosting bands & glowing candles!
  const t1 = new CylinderGeometry(0.132, 0.138, 0.095, 12);
  t1.translate(0, 0.0475, 0);
  const t2 = new CylinderGeometry(0.096, 0.102, 0.086, 10);
  t2.translate(0, 0.136, 0);
  const t3 = new CylinderGeometry(0.064, 0.068, 0.074, 10);
  t3.translate(0, 0.214, 0);
  const rim1 = new TorusGeometry(0.130, 0.012, 4, 12);
  rim1.rotateX(Math.PI / 2);
  rim1.translate(0, 0.094, 0);
  const rim2 = new TorusGeometry(0.095, 0.011, 4, 10);
  rim2.rotateX(Math.PI / 2);
  rim2.translate(0, 0.178, 0);

  const parts = [
    prepPart(t1, 0xffffff, { tint: 1.0, rough: 0.36, metal: 0.02, glow: 0.12 }),
    prepPart(t2, 0xfff4f8, { tint: 0.40, rough: 0.28, metal: 0.02, glow: 0.14 }),
    prepPart(t3, 0xffffff, { tint: 0.85, rough: 0.24, metal: 0.04, glow: 0.16 }),
    prepPart(rim1, 0xfff8dc, { tint: 0.0, rough: 0.14, metal: 0.04, glow: 0.24 }),
    prepPart(rim2, 0xfff8dc, { tint: 0.0, rough: 0.14, metal: 0.04, glow: 0.24 }),
  ];

  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const cx = Math.cos(a) * 0.028;
    const cz = Math.sin(a) * 0.028;
    const candle = new CylinderGeometry(0.007, 0.007, 0.056, 6);
    candle.translate(cx, 0.278, cz);
    const flame = new OctahedronGeometry(0.013, 0);
    flame.scale(0.8, 1.5, 0.8);
    flame.translate(cx, 0.318, cz);
    parts.push(
      prepPart(candle, 0x7ef5d8, { tint: 0.0, rough: 0.28, metal: 0.04, glow: 0.18 }),
      prepPart(flame, 0xffe44d, { tint: 0.0, rough: 0.08, metal: 0.0, glow: 0.96 }),
    );
  }
  return mergeParts(parts);
}

// Returns the 7 distinct sculpted PBR geometries for the requested world theme!
export function buildThemeToyGeometries(themeId) {
  if (themeId === 'candyland') {
    return [
      buildJellybeanGeo(),
      buildLollipopGeo(),
      buildDonutGeo(),
      buildCupcakeGeo(),
      buildCandyTreeGeo(),
      buildGingerbreadHouseGeo(),
      buildBirthdayCakeGeo(),
    ];
  }
  if (themeId === 'neonspace') {
    return [
      buildEnergyShardGeo(),
      buildStarCrystalGeo(),
      buildUfoGeo(),
      buildCargoPodGeo(),
      buildCrystalSpireGeo(),
      buildLunarDomeGeo(),
      buildRetroRocketGeo(),
    ];
  }
  if (themeId === 'icekingdom') {
    return [
      buildIceCubeGeo(),
      buildSnowflakeGeo(),
      buildPenguinGeo(),
      buildSnowmanGeo(),
      buildSnowTreeGeo(),
      buildIceIglooGeo(),
      buildRetroRocketGeo(),
    ];
  }
  // Default: Toy Town!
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

// ---------------------------------------------------------------------------
// SCULPTED 3D PHYSICAL SPECIALS (Rendered together in 1 BatchedMesh draw call!)
// Every special uses identical attributes (position, normal, uv, color, aToyMat, aBaseAO, non-indexed)
// with tint: 0.0 so its iconic real-world silhouette & multi-color materials are instantly readable!
// ---------------------------------------------------------------------------

// 1. Coiled Trampoline Spring (`bounce`): steel base + 3 chrome helical coils + red/lime bullseye pad
function buildSpringBumperGeo() {
  const parts = [];
  const base = new CylinderGeometry(0.056, 0.062, 0.012, 10);
  base.translate(0, 0.006, 0);
  parts.push(prepPart(base, 0x7a889e, { tint: 0.0, rough: 0.24, metal: 0.80, glow: 0.02, aoHeight: 0.04 }));

  for (let i = 0; i < 3; i++) {
    const coil = new TorusGeometry(0.036, 0.0082, 5, 12);
    coil.rotateX(Math.PI / 2 + 0.14);
    coil.rotateY(i * 1.1);
    coil.translate(0, 0.026 + i * 0.024, 0);
    parts.push(prepPart(coil, 0xd8e6f7, { tint: 0.0, rough: 0.16, metal: 0.86, glow: 0.06, aoHeight: 0.06 }));
  }

  const padRim = new CylinderGeometry(0.062, 0.056, 0.018, 12);
  padRim.translate(0, 0.094, 0);
  parts.push(prepPart(padRim, 0x38eb5c, { tint: 0.0, rough: 0.28, metal: 0.08, glow: 0.22, aoHeight: 0.06 }));

  const padTop = new CylinderGeometry(0.046, 0.046, 0.008, 12);
  padTop.translate(0, 0.104, 0);
  parts.push(prepPart(padTop, 0xff364c, { tint: 0.0, rough: 0.24, metal: 0.05, glow: 0.24, aoHeight: 0.06 }));

  const bullseye = new CylinderGeometry(0.020, 0.020, 0.010, 10);
  bullseye.translate(0, 0.106, 0);
  parts.push(prepPart(bullseye, 0xfffdf2, { tint: 0.0, rough: 0.18, metal: 0.04, glow: 0.34, aoHeight: 0.06 }));

  return mergeParts(parts);
}

// 2. Classic U-Shaped Red Horseshoe Magnet (`magnet`): crimson U-arch + twin shiny steel pole tips
function buildHorseshoeMagnetGeo() {
  const parts = [];
  // Standing horseshoe U-curve (bottom arch resting on floor, poles pointing up!)
  const arch = new TorusGeometry(0.044, 0.0155, 6, 12, Math.PI);
  arch.rotateZ(Math.PI);
  arch.translate(0, 0.058, 0);
  parts.push(prepPart(arch, 0xe82038, { tint: 0.0, rough: 0.22, metal: 0.18, glow: 0.10, aoHeight: 0.05 }));

  for (const sx of [-0.044, 0.044]) {
    const leg = new BoxGeometry(0.031, 0.042, 0.030);
    leg.translate(sx, 0.078, 0);
    parts.push(prepPart(leg, 0xe82038, { tint: 0.0, rough: 0.22, metal: 0.18, glow: 0.10, aoHeight: 0.05 }));

    const poleTip = new BoxGeometry(0.033, 0.026, 0.032);
    poleTip.translate(sx, 0.112, 0);
    parts.push(prepPart(poleTip, 0xe4f0ff, { tint: 0.0, rough: 0.12, metal: 0.88, glow: 0.20, aoHeight: 0.05 }));

    const sparkCap = new BoxGeometry(0.024, 0.008, 0.024);
    sparkCap.translate(sx, 0.128, 0);
    parts.push(prepPart(sparkCap, 0x3cf0ff, { tint: 0.0, rough: 0.10, metal: 0.20, glow: 0.72, aoHeight: 0.05 }));
  }

  return mergeParts(parts);
}

// 3. Festive Spiky 3D Fiesta Star Pinata (`pinata`): bold rainbow 6-point star cones + golden loop + fringe!
function buildStarPinataGeo() {
  const parts = [];
  const core = new SphereGeometry(0.054, 8, 6);
  core.translate(0, 0.088, 0);
  parts.push(prepPart(core, 0xffd426, { tint: 0.0, rough: 0.42, metal: 0.06, glow: 0.18, aoHeight: 0.07 }));

  // 6 bold fiesta star spikes radiating out so the silhouette is unmistakable from 2.5m away!
  const spikeDefs = [
    [0, 0.156, 0, 0, 0, 0xff2e93],
    [0.068, 0.092, 0, 0, -Math.PI / 2, 0x00e5ff],
    [-0.068, 0.092, 0, 0, Math.PI / 2, 0x4cff62],
    [0, 0.092, 0.068, Math.PI / 2, 0, 0xff6b2b],
    [0, 0.092, -0.068, -Math.PI / 2, 0, 0xb85cff],
    [0, 0.026, 0, Math.PI, 0, 0xff2e93],
  ];
  for (const [sx, sy, sz, rx, rz, hex] of spikeDefs) {
    const cone = new ConeGeometry(0.032, 0.072, 6);
    if (rx) cone.rotateX(rx);
    if (rz) cone.rotateZ(rz);
    cone.translate(sx, sy, sz);
    parts.push(prepPart(cone, hex, { tint: 0.0, rough: 0.36, metal: 0.08, glow: 0.24, aoHeight: 0.07 }));
  }

  // Festive striped collar band & golden top hanging loop
  const band = new TorusGeometry(0.055, 0.009, 4, 10);
  band.rotateX(Math.PI / 2);
  band.translate(0, 0.088, 0);
  parts.push(prepPart(band, 0xfff8e0, { tint: 0.0, rough: 0.30, metal: 0.14, glow: 0.30, aoHeight: 0.07 }));

  const hook = new TorusGeometry(0.015, 0.004, 4, 8);
  hook.translate(0, 0.194, 0);
  parts.push(prepPart(hook, 0xffe44d, { tint: 0.0, rough: 0.16, metal: 0.65, glow: 0.42, aoHeight: 0.07 }));

  return mergeParts(parts);
}

export function buildSpecialGeometries() {
  return {
    bounce: buildSpringBumperGeo(),
    magnet: buildHorseshoeMagnetGeo(),
    pinata: buildStarPinataGeo(),
  };
}

