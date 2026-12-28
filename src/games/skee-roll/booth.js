// Procedural Carnival Skee-Roll booth, stencil 0x80 recessed depth window,
// diegetic 9-bulb rack + numeric scoreboard, pooled balls, confetti/sparks, and score pops.
// Zero real-time shadow maps, zero transmission, zero bloom, zero per-frame allocations.

import {
  Group,
  Mesh,
  InstancedMesh,
  PlaneGeometry,
  BoxGeometry,
  CylinderGeometry,
  SphereGeometry,
  TorusGeometry,
  CircleGeometry,
  Shape,
  ShapeGeometry,
  ExtrudeGeometry,
  BufferGeometry,
  BufferAttribute,
  MeshBasicMaterial,
  MeshStandardMaterial,
  CanvasTexture,
  SRGBColorSpace,
  AdditiveBlending,
  DoubleSide,
  AlwaysStencilFunc,
  EqualStencilFunc,
  ReplaceStencilOp,
  KeepStencilOp,
  Matrix4,
  Vector3,
  Quaternion,
  Euler,
  Color,
} from '@iwsdk/core';
import { canvasTex, textures, easeOutBack, RAINBOW } from '../kit.js';
import {
  BALL_R,
  LANE_HALF_W,
  RAIL_W,
  RAIL_H,
  Z_RAMP_START,
  Z_RAMP_END,
  BOARD_Z0,
  BOARD_Y0,
  BOARD_ANGLE,
  BOARD_COS,
  BOARD_SIN,
  BOARD_LEN,
  BOARD_HALF_W,
  BACKSTOP_Z,
  BACKSTOP_Y,
  RACK_SIZE,
  RACK_SLOTS,
  MAX_ACTIVE_BALLS,
  RINGS,
  clamp,
  RUN_SLOPE,
  laneSurface,
} from './layout.js';

const REF = 0x80; // PlayWall self-owned depth window stencil bit
const RED = 0xd9383a;
const DARK_RED = 0x8f1a28;
const CREAM = 0xfff1d2;
const GOLD = 0xffc83d;
const DARK_WOOD = 0x5c3018;
const MID_WOOD = 0x9b5a2a;
const CHUTE_DARK = 0x160a14;

const BULB_ON = new Color(0xfff4c2);
const BULB_OFF = new Color(0x4b2b1d);
const BULB_GOLD = new Color(0xffd24a);
const BULB_CHASES = [
  new Color(0xff4d5e),
  new Color(0xffd043),
  new Color(0x35c9e8),
  new Color(0x7ddc5a),
  new Color(0xff8ac0),
];

function behind(mat) {
  mat.stencilWrite = true;
  mat.stencilRef = REF;
  mat.stencilFunc = EqualStencilFunc;
  mat.stencilFuncMask = 0xff;
  mat.stencilFail = KeepStencilOp;
  mat.stencilZFail = KeepStencilOp;
  mat.stencilZPass = KeepStencilOp;
  return mat;
}

function roundedShape(w, h, r, path = new Shape()) {
  path.moveTo(-w + r, -h);
  path.lineTo(w - r, -h);
  path.quadraticCurveTo(w, -h, w, -h + r);
  path.lineTo(w, h - r);
  path.quadraticCurveTo(w, h, w - r, h);
  path.lineTo(-w + r, h);
  path.quadraticCurveTo(-w, h, -w, h - r);
  path.lineTo(-w, -h + r);
  path.quadraticCurveTo(-w, -h, -w + r, -h);
  return path;
}

// Warm maple wood lane texture with painted alignment chevrons leading to the jump lip
function makeLaneTexture() {
  return canvasTex(512, 1024, (g, w, h) => {
    let seed = 419;
    const rng = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);

    // Maple planks running along lane length
    const plankW = 32;
    for (let x = 0; x < w; x += plankW) {
      let y = -rng() * 180;
      while (y < h) {
        const len = 180 + rng() * 260;
        const hue = 31 + rng() * 6;
        const light = 58 + rng() * 14;
        g.fillStyle = `hsl(${hue} 72% ${light}%)`;
        g.fillRect(x, y, plankW, len + 1);

        // Subtle plank border & warm grain lines
        g.fillStyle = 'rgba(92, 42, 16, 0.35)';
        g.fillRect(x, y, 1.5, len);
        g.fillRect(x, y, plankW, 1.5);
        g.fillStyle = 'rgba(255, 245, 200, 0.25)';
        g.fillRect(x + 2, y, 1, len);

        for (let k = 0; k < 18; k++) {
          const gx = x + 3 + rng() * (plankW - 6);
          const gy = y + rng() * len;
          g.strokeStyle = k % 2 ? 'rgba(115, 55, 20, 0.14)' : 'rgba(255, 244, 198, 0.18)';
          g.lineWidth = 1 + rng() * 1.2;
          g.beginPath();
          g.moveTo(gx, gy);
          g.lineTo(gx + (rng() - 0.5) * 3, gy + 40 + rng() * 90);
          g.stroke();
        }
        y += len;
      }
    }

    // Subtle dark side gutter edges
    for (const gx of [0, w - 18]) {
      g.fillStyle = 'rgba(72, 28, 12, 0.42)';
      g.fillRect(gx, 0, 18, h);
    }

    // Warm carnival red & cream pinstripes down the edges
    g.fillStyle = '#c82838';
    g.fillRect(22, 0, 6, h);
    g.fillRect(w - 28, 0, 6, h);
    g.fillStyle = '#fff2d0';
    g.fillRect(30, 0, 3, h);
    g.fillRect(w - 33, 0, 3, h);

    // Friendly center aim chevrons pointing up the alley toward the jump ramp
    for (let i = 0; i < 4; i++) {
      const cy = h * 0.24 + i * h * 0.16;
      g.strokeStyle = 'rgba(217, 56, 58, 0.55)';
      g.lineWidth = 10;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.beginPath();
      g.moveTo(w * 0.36, cy + 28);
      g.lineTo(w * 0.5, cy - 12);
      g.lineTo(w * 0.64, cy + 28);
      g.stroke();

      g.strokeStyle = 'rgba(255, 244, 206, 0.72)';
      g.lineWidth = 4;
      g.stroke();
    }

    // Launch zone red-and-gold warning stripe near the jump ramp lip (top of texture)
    g.fillStyle = 'rgba(217, 56, 58, 0.75)';
    g.fillRect(18, 0, w - 36, 36);
    g.fillStyle = '#ffd24a';
    g.fillRect(18, 36, w - 36, 10);
  });
}

// Target board canvas texture: warm carnival wood, classic nested arches, crisp score numerals
function makeBoardTexture() {
  return canvasTex(1024, 1024, (g, w, h) => {
    // Rich warm lacquered maple background
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#7a3b1c');
    bg.addColorStop(0.5, '#a85f2c');
    bg.addColorStop(1, '#c97e3e');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);

    // Subtle vertical wood grain
    for (let i = 0; i < 90; i++) {
      const x = (i / 90) * w;
      g.fillStyle = i % 2 ? 'rgba(65, 26, 10, 0.12)' : 'rgba(255, 232, 180, 0.08)';
      g.fillRect(x, 0, 8, h);
    }

    // Classic carnival red-and-cream outer border frame
    g.strokeStyle = '#d9383a';
    g.lineWidth = 26;
    g.strokeRect(13, 13, w - 26, h - 26);
    g.strokeStyle = '#ffeab8';
    g.lineWidth = 6;
    g.strokeRect(30, 30, w - 60, h - 60);

    // Helper mapping board (x, s) to canvas (cx, cy)
    // UV: u = (x / (2 * BOARD_HALF_W)) + 0.5, v = s / BOARD_LEN -> canvas y = (1 - v) * h
    const toX = (x) => (x / (2 * BOARD_HALF_W) + 0.5) * w;
    const toY = (s) => (1 - s / BOARD_LEN) * h;
    const scaleX = w / (2 * BOARD_HALF_W);
    const scaleY = h / BOARD_LEN;

    // Classic decorative concentric horseshoe/arch lines around the center column
    g.save();
    g.strokeStyle = 'rgba(255, 238, 192, 0.35)';
    g.lineWidth = 8;
    g.beginPath();
    g.ellipse(toX(0), toY(0.32), 0.145 * scaleX, 0.28 * scaleY, 0, 0, Math.PI * 2);
    g.stroke();
    g.restore();

    // Draw dark recessed holes, glowing painted rings, and bold numerals
    for (let i = 0; i < RINGS.length; i++) {
      const r = RINGS[i];
      const cx = toX(r.x);
      const cy = toY(r.s);
      const rx = r.holeR * scaleX;
      const ry = r.holeR * scaleY;
      const colHex = '#' + new Color(r.color).getHexString();

      // Soft outer halo
      const halo = g.createRadialGradient(cx, cy, rx * 0.65, cx, cy, rx * 1.48);
      halo.addColorStop(0, colHex);
      halo.addColorStop(0.55, colHex + '55');
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = halo;
      g.beginPath();
      g.ellipse(cx, cy, rx * 1.48, ry * 1.48, 0, 0, Math.PI * 2);
      g.fill();

      // Dark recessed hole opening
      const holeGrad = g.createRadialGradient(cx, cy, rx * 0.1, cx, cy, rx * 1.02);
      holeGrad.addColorStop(0, '#070308');
      holeGrad.addColorStop(0.8, '#160912');
      holeGrad.addColorStop(1, '#3a1a20');
      g.fillStyle = holeGrad;
      g.beginPath();
      g.ellipse(cx, cy, rx * 0.98, ry * 0.98, 0, 0, Math.PI * 2);
      g.fill();

      // Bright painted inner bevel ring
      g.strokeStyle = colHex;
      g.lineWidth = 11;
      g.beginPath();
      g.ellipse(cx, cy, rx * 1.04, ry * 1.04, 0, 0, Math.PI * 2);
      g.stroke();

      // Crisp bold score label placed cleanly right below the opening (or centered inside the top lip)
      const labelY = r.points === 100 ? cy + ry * 1.32 : cy + ry * 1.18;
      g.font = `900 ${r.points === 100 ? 48 : 52}px "Arial Rounded MT Bold", "Trebuchet MS", sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineWidth = 10;
      g.strokeStyle = '#3c131d';
      g.strokeText(String(r.points), cx, labelY);
      g.fillStyle = '#fff5d6';
      g.fillText(String(r.points), cx, labelY);
    }
  });
}

// Striped red-and-cream carnival booth wall texture
function makeBoothStripeTexture() {
  return canvasTex(512, 256, (g, w, h) => {
    const stripes = 12;
    const sw = w / stripes;
    for (let i = 0; i < stripes; i++) {
      g.fillStyle = i % 2 === 0 ? '#a81e30' : '#f5e1ba';
      g.fillRect(i * sw, 0, sw + 1, h);
    }
    // Warm top-to-bottom vignette so the target board stays the bright hero
    const v = g.createLinearGradient(0, 0, 0, h);
    v.addColorStop(0, 'rgba(38, 12, 34, 0.58)');
    v.addColorStop(0.55, 'rgba(38, 12, 34, 0.22)');
    v.addColorStop(1, 'rgba(26, 8, 22, 0.65)');
    g.fillStyle = v;
    g.fillRect(0, 0, w, h);
  });
}

// Warm wooden ball texture with turned lathe rings
function makeWoodBallTexture(gold = false) {
  return canvasTex(256, 128, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    if (gold) {
      grad.addColorStop(0, '#fff7bd');
      grad.addColorStop(0.35, '#ffd447');
      grad.addColorStop(0.7, '#e59a16');
      grad.addColorStop(1, '#ffeb85');
    } else {
      grad.addColorStop(0, '#e3a562');
      grad.addColorStop(0.3, '#c87e3b');
      grad.addColorStop(0.65, '#9d5824');
      grad.addColorStop(1, '#d69550');
    }
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);

    // Subtle wood rings & equatorial stripe so rolling spin is unmistakably readable!
    for (let y = 8; y < h; y += 12) {
      g.fillStyle = gold ? 'rgba(255, 255, 230, 0.24)' : 'rgba(72, 32, 12, 0.16)';
      g.fillRect(0, y, w, 3);
    }
    g.fillStyle = gold ? '#ffffffaa' : '#d9383a';
    g.fillRect(0, h * 0.45, w, h * 0.1);
    g.fillStyle = gold ? '#fff6bf' : '#fff0c8';
    g.fillRect(0, h * 0.43, w, 3);
    g.fillRect(0, h * 0.55, w, 3);
  });
}

// Build a continuous curved wooden deck mesh between zNear and zFar following laneSurface(z)
function buildLaneStripGeometry(zNear, zFar, segments, halfW, vStart, vEnd) {
  const geo = new BufferGeometry();
  const verts = new Float32Array((segments + 1) * 2 * 3);
  const norms = new Float32Array((segments + 1) * 2 * 3);
  const uvs = new Float32Array((segments + 1) * 2 * 2);
  const idx = [];
  const surf = { y: 0, slope: 0, ny: 1, nz: 0 };

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const z = zNear + (zFar - zNear) * t;
    laneSurface(z, surf);
    const v = vStart + (vEnd - vStart) * t;
    const vi = i * 2;

    // Left edge
    verts[vi * 3] = -halfW;
    verts[vi * 3 + 1] = surf.y;
    verts[vi * 3 + 2] = z;
    norms[vi * 3] = 0;
    norms[vi * 3 + 1] = surf.ny;
    norms[vi * 3 + 2] = surf.nz;
    uvs[vi * 2] = 0;
    uvs[vi * 2 + 1] = v;

    // Right edge
    verts[(vi + 1) * 3] = halfW;
    verts[(vi + 1) * 3 + 1] = surf.y;
    verts[(vi + 1) * 3 + 2] = z;
    norms[(vi + 1) * 3] = 0;
    norms[(vi + 1) * 3 + 1] = surf.ny;
    norms[(vi + 1) * 3 + 2] = surf.nz;
    uvs[(vi + 1) * 2] = 1;
    uvs[(vi + 1) * 2 + 1] = v;

    if (i < segments) {
      const a = vi;
      const b = vi + 1;
      const c = vi + 2;
      const d = vi + 3;
      idx.push(a, b, c, b, d, c);
    }
  }

  geo.setAttribute('position', new BufferAttribute(verts, 3));
  geo.setAttribute('normal', new BufferAttribute(norms, 3));
  geo.setAttribute('uv', new BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  return geo;
}

// Scoreboard canvas updater (only redraws when numeric score changes)
function createScoreDisplay(matBehind) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const g = canvas.getContext('2d');
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;

  let drawnScore = -1;
  let drawnFlash = false;

  function draw(score, celebrate = false) {
    if (score === drawnScore && celebrate === drawnFlash) return;
    drawnScore = score;
    drawnFlash = celebrate;

    // Dark carnival marquee LED/bulb panel
    g.fillStyle = '#200c1e';
    g.fillRect(0, 0, 512, 160);
    g.strokeStyle = celebrate ? '#ffe46b' : '#ffc83d';
    g.lineWidth = 10;
    g.strokeRect(5, 5, 502, 150);

    // Subtle vintage scanline glow
    const grad = g.createLinearGradient(0, 14, 0, 146);
    grad.addColorStop(0, celebrate ? '#ffffff' : '#fff5c8');
    grad.addColorStop(0.55, celebrate ? '#ffe052' : '#ffc83d');
    grad.addColorStop(1, '#ff8e2b');

    const text = String(score).padStart(4, '0');
    g.font = '900 108px "Arial Rounded MT Bold", "Trebuchet MS", monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 10;
    g.strokeStyle = '#4e1226';
    g.strokeText(text, 256, 86);
    g.fillStyle = grad;
    g.fillText(text, 256, 86);
    tex.needsUpdate = true;
  }

  draw(0, false);

  const mesh = new Mesh(
    new PlaneGeometry(0.32, 0.1),
    matBehind(new MeshBasicMaterial({ map: tex, toneMapped: false })),
  );
  return { mesh, draw, tex };
}

// Pre-cached score pop textures so zero textures are allocated during gameplay
const POP_VALUES = ['+10', '+20', '+30', '+40', '+50', '+60', '+100', '+200'];

function createScorePopTextures() {
  const map = new Map();
  for (let i = 0; i < POP_VALUES.length; i++) {
    const label = POP_VALUES[i];
    const isBig = label === '+100' || label === '+200';
    const tex = canvasTex(256, 128, (g, w, h) => {
      g.font = `900 ${isBig ? 86 : 78}px "Arial Rounded MT Bold", "Trebuchet MS", sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineWidth = 14;
      g.strokeStyle = '#3b0e20';
      g.strokeText(label, w / 2, h / 2 + 2);
      g.fillStyle = isBig ? '#ffe24d' : '#fff7d6';
      g.fillText(label, w / 2, h / 2 + 2);
    });
    map.set(label, tex);
  }
  return map;
}

/**
 * Build the complete Skee-Roll Carnival booth scene inside `group`.
 */
export function createBooth(group, { PW, PH, fit }) {
  const { scale, x: fitX, y: fitY, glass, front } = fit;
  const disposables = [];
  const track = (obj) => {
    disposables.push(obj);
    return obj;
  };

  // ---- 1. Stencil 0x80 aperture mask + Carnival bezel frame at wall glass plane ----
  const halfW = PW / 2 - 0.004;
  const halfH = PH / 2 - 0.004;
  const cornerR = Math.min(0.05, 0.08 * Math.min(PW, PH));

  const maskGeo = track(new ShapeGeometry(roundedShape(halfW, halfH, cornerR), 6));
  const maskMat = track(
    new MeshBasicMaterial({
      colorWrite: false,
      depthWrite: false,
      depthTest: false,
      stencilWrite: true,
      stencilRef: REF,
      stencilFunc: AlwaysStencilFunc,
      stencilFail: ReplaceStencilOp,
      stencilZFail: ReplaceStencilOp,
      stencilZPass: ReplaceStencilOp,
    }),
  );
  const mask = new Mesh(maskGeo, maskMat);
  mask.renderOrder = -90;
  mask.position.z = glass;
  group.add(mask);

  // Carnival red-and-gold outer bezel framing the booth window (in room at glassZ)
  const frameRing = roundedShape(halfW + 0.018, halfH + 0.018, cornerR + 0.018);
  frameRing.holes.push(roundedShape(halfW - 0.002, halfH - 0.002, cornerR));
  const frameGeo = track(new ExtrudeGeometry(frameRing, { depth: 0.022, bevelEnabled: false, curveSegments: 6 }));
  const frameMat = track(new MeshStandardMaterial({ color: RED, roughness: 0.55 }));
  const frameMesh = new Mesh(frameGeo, frameMat);
  frameMesh.position.z = glass;
  group.add(frameMesh);

  // Scalloped red-and-cream carnival awning trim along top of bezel
  const awningGroup = new Group();
  awningGroup.position.set(0, halfH - 0.004, glass + 0.024);
  const scallopCount = Math.max(8, Math.round(PW / 0.1));
  const scallopW = (PW - 0.02) / scallopCount;
  const scallopGeo = track(new CircleGeometry(scallopW * 0.52, 12, Math.PI, Math.PI));
  const scallopRedMat = track(new MeshBasicMaterial({ color: RED, side: DoubleSide, toneMapped: false }));
  const scallopCreamMat = track(new MeshBasicMaterial({ color: CREAM, side: DoubleSide, toneMapped: false }));
  for (let i = 0; i < scallopCount; i++) {
    const sc = new Mesh(scallopGeo, i % 2 === 0 ? scallopRedMat : scallopCreamMat);
    sc.position.set(-PW / 2 + 0.01 + (i + 0.5) * scallopW, 0, 0);
    awningGroup.add(sc);
  }
  group.add(awningGroup);

  // ---- 2. Stage root (scaled to wall, standing waist-to-chest height) ----
  const stage = new Group();
  stage.name = 'SkeeRollStage';
  stage.position.set(fitX, fitY, glass);
  stage.scale.setScalar(scale);
  group.add(stage);

  const nearGroup = new Group(); // z >= 0 (projects cleanly into the room)
  const farGroup = new Group(); // z <= 0 (recessed carnival booth, stenciled 0x80)
  stage.add(farGroup, nearGroup);

  // Shared procedural textures
  const laneTex = track(makeLaneTexture());
  const boardTex = track(makeBoardTexture());
  const stripeTex = track(makeBoothStripeTexture());
  const woodBallTex = track(makeWoodBallTexture(false));
  const goldBallTex = track(makeWoodBallTexture(true));

  // Materials (Front = non-stenciled, Behind = stenciled 0x80)
  const laneMatFront = track(new MeshStandardMaterial({ map: laneTex, roughness: 0.42 }));
  const laneMatBehind = track(behind(new MeshStandardMaterial({ map: laneTex, roughness: 0.42 })));
  const darkWoodFront = track(new MeshStandardMaterial({ color: DARK_WOOD, roughness: 0.6 }));
  const darkWoodBehind = track(behind(new MeshStandardMaterial({ color: DARK_WOOD, roughness: 0.6 })));
  const midWoodFront = track(new MeshStandardMaterial({ color: MID_WOOD, roughness: 0.5 }));
  const redFront = track(new MeshStandardMaterial({ color: RED, roughness: 0.52 }));
  const redBehind = track(behind(new MeshStandardMaterial({ color: RED, roughness: 0.52 })));
  const creamFront = track(new MeshStandardMaterial({ color: CREAM, roughness: 0.52 }));
  const creamBehind = track(behind(new MeshStandardMaterial({ color: CREAM, roughness: 0.52 })));
  const goldFront = track(new MeshStandardMaterial({ color: GOLD, roughness: 0.35, metalness: 0.25 }));
  const goldBehind = track(behind(new MeshStandardMaterial({ color: GOLD, roughness: 0.35, metalness: 0.25 })));
  const boothWallMat = track(behind(new MeshBasicMaterial({ map: stripeTex, toneMapped: false })));
  const boardMat = track(behind(new MeshStandardMaterial({ map: boardTex, roughness: 0.45 })));
  const chuteMat = track(behind(new MeshBasicMaterial({ color: CHUTE_DARK, toneMapped: false })));
  const backstopMat = track(behind(new MeshStandardMaterial({ color: DARK_RED, roughness: 0.65 })));

  // ---- 3. Wooden Lane + Curved Jump Ramp (seamless split at z = 0) ----
  const totalLaneLen = front - Z_RAMP_END;
  const vAtGlass = (front - 0) / totalLaneLen;

  // Front apron (in room: z from front -> 0)
  const frontLaneGeo = track(buildLaneStripGeometry(front, 0, 4, LANE_HALF_W, 0, vAtGlass));
  nearGroup.add(new Mesh(frontLaneGeo, laneMatFront));

  // Front wooden apron skirting underneath the protruding deck so it looks solid from below/side
  const frontDeckY = laneSurface(front * 0.5).y;
  const apronUnder = new Mesh(track(new BoxGeometry((LANE_HALF_W + RAIL_W) * 2, 0.085, front + 0.06)), darkWoodFront);
  // Tilted with the deck and 3 mm under it: a level box pokes up through the wood.
  const tilt = Math.atan(RUN_SLOPE);
  apronUnder.rotation.x = tilt;
  apronUnder.position.set(0, frontDeckY - 0.03 * RUN_SLOPE - 0.0455, front * 0.5 + 0.03);
  nearGroup.add(apronUnder);

  // Recessed lane + smooth upward-curved jump lip (z from 0 -> Z_RAMP_END)
  const farLaneGeo = track(buildLaneStripGeometry(0, Z_RAMP_END, 22, LANE_HALF_W, vAtGlass, 1));
  farGroup.add(new Mesh(farLaneGeo, laneMatBehind));

  // Under-ramp solid wood support block
  const rampSupport = new Mesh(track(new BoxGeometry((LANE_HALF_W + RAIL_W) * 2, 0.18, -Z_RAMP_END)), darkWoodBehind);
  rampSupport.rotation.x = tilt;
  rampSupport.position.set(0, (0.35 - Z_RAMP_END * 0.5) * RUN_SLOPE - 0.093, Z_RAMP_END * 0.5);
  farGroup.add(rampSupport);

  // ---- 4. Chunky Red-and-Cream Wooden Side Guardrails ----
  const segLen = 0.14;
  function buildRails(parent, zStart, zEnd, matRed, matCream, matGold) {
    const len = zStart - zEnd;
    const count = Math.max(2, Math.round(len / segLen));
    const step = len / count;
    const boxGeo = track(new BoxGeometry(RAIL_W, RAIL_H, step + 0.002));
    const capGeo = track(new BoxGeometry(RAIL_W + 0.006, 0.014, step + 0.002));
    const surf = { y: 0, slope: 0, ny: 1, nz: 0 };

    for (let i = 0; i < count; i++) {
      const zMid = zStart - (i + 0.5) * step;
      laneSurface(clamp(zMid, Z_RAMP_END, front), surf);
      const isRed = i % 2 === 0;
      for (const side of [-1, 1]) {
        const rx = side * (LANE_HALF_W + RAIL_W * 0.5);
        const rail = new Mesh(boxGeo, isRed ? matRed : matCream);
        rail.position.set(rx, surf.y + RAIL_H * 0.45, zMid);
        parent.add(rail);

        const cap = new Mesh(capGeo, matGold);
        cap.position.set(rx, surf.y + RAIL_H * 0.94, zMid);
        parent.add(cap);
      }
    }
  }

  buildRails(nearGroup, front + 0.05, 0, redFront, creamFront, goldFront);
  buildRails(farGroup, 0, Z_RAMP_END - 0.12, redBehind, creamBehind, goldBehind);

  // ---- 5. Front Wooden Ball Rack (3 ready wooden balls at comfortable standing reach) ----
  const rackZ = front + 0.015;
  const rackBaseY = laneSurface(front).y;
  const rackTray = new Mesh(track(new BoxGeometry(0.46, 0.036, 0.115)), midWoodFront);
  rackTray.position.set(0, rackBaseY + 0.008, rackZ);
  nearGroup.add(rackTray);

  // Front lip & decorative gold trim on ball rack
  const rackFrontLip = new Mesh(track(new BoxGeometry(0.47, 0.044, 0.016)), redFront);
  rackFrontLip.position.set(0, rackBaseY + 0.022, rackZ + 0.058);
  nearGroup.add(rackFrontLip);

  const rackTrim = new Mesh(track(new BoxGeometry(0.48, 0.012, 0.02)), goldFront);
  rackTrim.position.set(0, rackBaseY + 0.045, rackZ + 0.058);
  nearGroup.add(rackTrim);

  // 3 recessed cradle rings on the rack
  const cradleGeo = track(new TorusGeometry(BALL_R * 0.78, 0.008, 8, 20));
  cradleGeo.rotateX(Math.PI / 2);
  for (const sx of [-0.135, 0, 0.135]) {
    const cradle = new Mesh(cradleGeo, darkWoodFront);
    cradle.position.set(sx, rackBaseY + 0.028, rackZ);
    nearGroup.add(cradle);
  }

  // ---- 6. Recessed Carnival Booth Interior Walls & Angled Target Board ----
  // Wide striped carnival walls behind and beside the alley (no void visible at steep angles)
  const backWall = new Mesh(track(new PlaneGeometry(2.6, 1.8)), boothWallMat);
  backWall.position.set(0, 0.36, BACKSTOP_Z - 0.35);
  farGroup.add(backWall);

  const sideWallGeo = track(new PlaneGeometry(2.2, 1.8));
  for (const side of [-1, 1]) {
    const sw = new Mesh(sideWallGeo, boothWallMat);
    sw.position.set(side * 0.92, 0.36, -1.05);
    sw.rotation.y = -side * Math.PI * 0.5;
    farGroup.add(sw);
  }
  const boothFloor = new Mesh(
    track(new PlaneGeometry(2.6, 2.2)),
    track(behind(new MeshBasicMaterial({ color: 0x34172b, toneMapped: false }))),
  );
  boothFloor.rotation.x = -Math.PI / 2;
  boothFloor.position.set(0, -0.18, -1.05);
  farGroup.add(boothFloor);

  // Angled target board (tilted BOARD_ANGLE from horizontal, facing up & toward player)
  const boardPivot = new Group();
  boardPivot.position.set(0, BOARD_Y0, BOARD_Z0);
  // Rotate plane (initially lying flat in XZ with +Y normal) upward around X by (PI/2 - BOARD_ANGLE)?
  // Check: a point (0, 0, -s) rotated around X by +BOARD_ANGLE goes to (0, +s*sin, -s*cos)!
  // And a PlaneGeometry lies in XY (+Z normal). Rotating it by -(PI/2 - BOARD_ANGLE) puts +Y -> (0, sin, -cos), +Z -> (0, cos, sin)!
  const boardMesh = new Mesh(track(new PlaneGeometry(BOARD_HALF_W * 2, BOARD_LEN)), boardMat);
  boardMesh.rotation.x = -(Math.PI / 2 - BOARD_ANGLE);
  boardMesh.position.set(0, (BOARD_LEN * 0.5) * BOARD_SIN, -(BOARD_LEN * 0.5) * BOARD_COS);
  boardPivot.add(boardMesh);

  // Target cabinet wooden side cheeks framing the angled board
  const cheekGeo = track(new BoxGeometry(RAIL_W, 0.24, BOARD_LEN + 0.08));
  for (const side of [-1, 1]) {
    const cheek = new Mesh(cheekGeo, redBehind);
    cheek.position.set(
      side * (BOARD_HALF_W + RAIL_W * 0.5),
      (BOARD_LEN * 0.5) * BOARD_SIN + 0.05,
      -(BOARD_LEN * 0.5) * BOARD_COS,
    );
    cheek.rotation.x = BOARD_ANGLE;
    boardPivot.add(cheek);
  }

  // Cushioned dark-red backstop baffle behind the 50/100 top rings
  const backstop = new Mesh(track(new BoxGeometry((BOARD_HALF_W + RAIL_W) * 2, 0.22, 0.045)), backstopMat);
  backstop.position.set(0, BACKSTOP_Y + 0.07, BACKSTOP_Z - 0.025);
  farGroup.add(backstop);

  // 3D glowing concentric ring rims + deep dark chute wells + additive flash glows
  const ringFlashMeshes = [];
  const ringRimMats = [];
  const glowTex = textures().glow;
  const flashGeo = track(new PlaneGeometry(1, 1));

  for (let i = 0; i < RINGS.length; i++) {
    const r = RINGS[i];
    const rimGeo = track(new TorusGeometry(r.holeR, 0.0085, 8, 24));
    const rimMat = track(
      behind(
        new MeshBasicMaterial({
          color: r.color,
          toneMapped: false,
        }),
      ),
    );
    ringRimMats.push(rimMat);

    const rim = new Mesh(rimGeo, rimMat);
    rim.position.set(r.x, r.y + 0.004 * BOARD_COS, r.z + 0.004 * BOARD_SIN);
    rim.rotation.x = -(Math.PI / 2 - BOARD_ANGLE);
    farGroup.add(rim);

    // Dark recessed cylinder chute behind the opening
    const chuteGeo = track(new CylinderGeometry(r.holeR * 0.9, r.holeR * 0.85, 0.09, 16));
    const chute = new Mesh(chuteGeo, chuteMat);
    chute.position.set(r.x, r.y - 0.042 * BOARD_COS, r.z - 0.042 * BOARD_SIN);
    chute.rotation.x = BOARD_ANGLE;
    farGroup.add(chute);

    // Additive ring flash glow on hit (zero-alloc opacity/scale animation)
    const flashMat = track(
      behind(
        new MeshBasicMaterial({
          map: glowTex,
          color: r.color,
          transparent: true,
          opacity: 0,
          blending: AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        }),
      ),
    );
    const flash = new Mesh(flashGeo, flashMat);
    flash.position.set(r.x, r.y + 0.012 * BOARD_COS, r.z + 0.012 * BOARD_SIN);
    flash.rotation.x = -(Math.PI / 2 - BOARD_ANGLE);
    flash.scale.setScalar(r.holeR * 3.4);
    flash.renderOrder = 4;
    farGroup.add(flash);
    ringFlashMeshes.push(flash);
  }

  farGroup.add(boardPivot);

  // ---- 7. Diegetic UI Above Target Board: 9 Glowing Rack Bulbs + Bold Numeric Scoreboard ----
  const marquee = new Group();
  marquee.position.set(0, BACKSTOP_Y + 0.145, BACKSTOP_Z + 0.015);
  marquee.rotation.x = 0.14; // tilted gently down toward player's standing eye level
  farGroup.add(marquee);

  const marqueeBox = new Mesh(track(new BoxGeometry(0.62, 0.195, 0.05)), redBehind);
  marquee.add(marqueeBox);

  const marqueeTrim = new Mesh(track(new BoxGeometry(0.64, 0.215, 0.038)), goldBehind);
  marqueeTrim.position.z = -0.008;
  marquee.add(marqueeTrim);

  // Bold numeric score display
  const scoreDisplay = createScoreDisplay(behind);
  track(scoreDisplay.tex);
  track(scoreDisplay.mesh.geometry);
  track(scoreDisplay.mesh.material);
  scoreDisplay.mesh.position.set(0, 0.025, 0.027);
  marquee.add(scoreDisplay.mesh);

  // Row of 9 glowing carnival bulbs tracking the current rack (lit bulbs count down as balls roll)
  const bulbGeo = track(new SphereGeometry(0.0135, 10, 8));
  const bulbMat = track(behind(new MeshBasicMaterial({ color: 0xffffff, toneMapped: false })));
  const rackBulbs = new InstancedMesh(bulbGeo, bulbMat, RACK_SIZE);
  rackBulbs.frustumCulled = false;

  const _m = new Matrix4();
  const _c = new Color();
  for (let i = 0; i < RACK_SIZE; i++) {
    const bx = (i - (RACK_SIZE - 1) * 0.5) * 0.056;
    _m.makeTranslation(bx, -0.06, 0.032);
    rackBulbs.setMatrixAt(i, _m);
    rackBulbs.setColorAt(i, BULB_ON);
  }
  rackBulbs.instanceMatrix.needsUpdate = true;
  rackBulbs.instanceColor.needsUpdate = true;
  marquee.add(rackBulbs);

  // ---- 8. Pooled Wooden & Golden Balls (3 rack balls + 6 active balls) ----
  const ballGeo = track(new SphereGeometry(BALL_R, 18, 14));
  const woodMatFront = track(new MeshStandardMaterial({ map: woodBallTex, roughness: 0.36 }));
  const woodMatBehind = track(behind(new MeshStandardMaterial({ map: woodBallTex, roughness: 0.36 })));
  const goldMatFront = track(
    new MeshStandardMaterial({
      map: goldBallTex,
      roughness: 0.22,
      metalness: 0.45,
      emissive: 0x5c3800,
      emissiveIntensity: 0.5,
    }),
  );
  const goldMatBehind = track(
    behind(
      new MeshStandardMaterial({
        map: goldBallTex,
        roughness: 0.22,
        metalness: 0.45,
        emissive: 0x5c3800,
        emissiveIntensity: 0.5,
      }),
    ),
  );

  const rackMeshes = [];
  for (let i = 0; i < RACK_SLOTS; i++) {
    const m = new Mesh(ballGeo, woodMatFront);
    nearGroup.add(m);
    rackMeshes.push(m);
  }

  const activeMeshes = [];
  for (let i = 0; i < MAX_ACTIVE_BALLS; i++) {
    const m = new Mesh(ballGeo, woodMatFront);
    m.visible = false;
    stage.add(m);
    activeMeshes.push(m);
  }

  // ---- 9. Pooled Confetti & Golden Sparkles (InstancedMesh, zero per-frame allocations) ----
  const PARTICLE_CAP = 120;
  const partGeo = track(new PlaneGeometry(1, 1));
  const partMat = track(
    behind(
      new MeshBasicMaterial({
        color: 0xffffff,
        side: DoubleSide,
        toneMapped: false,
      }),
    ),
  );
  const partMesh = new InstancedMesh(partGeo, partMat, PARTICLE_CAP);
  partMesh.frustumCulled = false;
  partMesh.renderOrder = 6;
  farGroup.add(partMesh);

  const particles = Array.from({ length: PARTICLE_CAP }, () => ({
    life: 0,
    maxLife: 1,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    size: 0.012,
    spin: 0,
    angle: 0,
    color: 0xffffff,
  }));
  let partCursor = 0;

  // Hide all instances initially
  _m.makeScale(0, 0, 0);
  for (let i = 0; i < PARTICLE_CAP; i++) {
    partMesh.setMatrixAt(i, _m);
    partMesh.setColorAt(i, BULB_ON);
  }
  partMesh.instanceMatrix.needsUpdate = true;
  partMesh.instanceColor.needsUpdate = true;

  function spawnParticles(x, y, z, count, colors, speed = 0.75, sizeBase = 0.013, lifeBase = 0.7) {
    for (let i = 0; i < count; i++) {
      const p = particles[partCursor];
      partCursor = (partCursor + 1) % PARTICLE_CAP;
      const a = Math.random() * Math.PI * 2;
      const r = speed * (0.35 + Math.random() * 0.65);
      p.x = x;
      p.y = y;
      p.z = z;
      p.vx = Math.cos(a) * r;
      p.vy = Math.abs(Math.sin(a)) * r + speed * 0.45;
      p.vz = (Math.random() - 0.3) * r * 0.6;
      p.maxLife = lifeBase * (0.7 + Math.random() * 0.55);
      p.life = p.maxLife;
      p.size = sizeBase * (0.7 + Math.random() * 0.6);
      p.spin = (Math.random() - 0.5) * 10;
      p.angle = Math.random() * Math.PI * 2;
      p.color = colors[i % colors.length];
    }
  }

  // ---- 10. Pooled Floating Score Pops (zero per-frame allocations) ----
  const popTextures = createScorePopTextures();
  for (const tex of popTextures.values()) track(tex);

  const POP_CAP = 6;
  const popGeo = track(new PlaneGeometry(0.18, 0.09));
  const pops = [];
  for (let i = 0; i < POP_CAP; i++) {
    const mat = track(
      behind(
        new MeshBasicMaterial({
          map: popTextures.get('+10'),
          transparent: true,
          opacity: 0,
          depthWrite: false,
          toneMapped: false,
        }),
      ),
    );
    const mesh = new Mesh(popGeo, mat);
    mesh.visible = false;
    mesh.renderOrder = 8;
    farGroup.add(mesh);
    pops.push({ mesh, mat, life: 0, maxLife: 0.9, x: 0, y: 0, z: 0 });
  }
  let popCursor = 0;

  function spawnScorePop(x, y, z, points) {
    const label = `+${points}`;
    const tex = popTextures.get(label) ?? popTextures.get('+10');
    const slot = pops[popCursor];
    popCursor = (popCursor + 1) % POP_CAP;
    slot.mat.map = tex;
    slot.mat.opacity = 1;
    slot.x = x;
    slot.y = y + 0.04;
    slot.z = z + 0.03;
    slot.life = slot.maxLife;
    slot.mesh.position.set(slot.x, slot.y, slot.z);
    slot.mesh.scale.setScalar(0.5);
    slot.mesh.visible = true;
  }

  // Pre-allocated scratch math objects for update()
  const _pos = new Vector3();
  const _scaleVec = new Vector3();
  const _quat = new Quaternion();
  const _euler = new Euler();
  const _goldTrailColors = [0xffe76b, 0xfff8cf, 0xffb830];
  let goldTrailAcc = 0;

  return {
    stage,

    onEvent(type, p) {
      if (type === 'score') {
        const count = p.basePoints >= 100 ? 34 : p.basePoints >= 50 ? 24 : 14;
        const palette = p.gold ? _goldTrailColors : RAINBOW;
        spawnParticles(p.x, p.y + 0.02, p.z + 0.02, count, palette, p.basePoints >= 50 ? 1.05 : 0.72, 0.015, 0.85);
        spawnScorePop(p.x, p.y, p.z, p.points);
      } else if (type === 'rackComplete') {
        // Festive confetti burst from the marquee!
        spawnParticles(-0.22, BACKSTOP_Y + 0.14, BACKSTOP_Z + 0.06, 22, RAINBOW, 1.1, 0.016, 1.05);
        spawnParticles(0.22, BACKSTOP_Y + 0.14, BACKSTOP_Z + 0.06, 22, RAINBOW, 1.1, 0.016, 1.05);
      }
    },

    update(state, dt, t) {
      // 1. Update 3 front rack balls with smooth slide/pop replacement animation
      for (let i = 0; i < RACK_SLOTS; i++) {
        const slot = state.rack[i];
        const mesh = rackMeshes[i];
        const k = easeOutBack(slot.refill);
        mesh.material = slot.gold ? goldMatFront : woodMatFront;
        mesh.position.set(slot.x, slot.y - (1 - k) * 0.045, slot.z + (1 - k) * 0.04);
        mesh.scale.setScalar(Math.max(0.001, k));
        mesh.rotation.y = slot.gold ? t * 1.4 : i * 0.8;
        mesh.visible = slot.ready;
      }

      // 2. Update active pooled balls (swap front/behind stencil material cleanly at z = -0.01)
      goldTrailAcc += dt;
      const emitGoldSpark = goldTrailAcc >= 0.032;
      if (emitGoldSpark) goldTrailAcc = 0;

      for (let i = 0; i < MAX_ACTIVE_BALLS; i++) {
        const b = state.balls[i];
        const mesh = activeMeshes[i];
        if (b.mode === 'off') {
          mesh.visible = false;
          continue;
        }
        mesh.visible = true;
        const isBehind = b.z < -0.01;
        mesh.material = b.gold
          ? isBehind
            ? goldMatBehind
            : goldMatFront
          : isBehind
            ? woodMatBehind
            : woodMatFront;
        mesh.position.set(b.x, b.y, b.z);
        mesh.rotation.set(b.rotX, 0, b.rotZ);

        // Shrink smoothly when dropping down a scoring chute or fading in the gutter
        let sc = 1;
        if (b.mode === 'chute') sc = clamp(1 - b.chuteAge / 0.24, 0.05, 1);
        else if (b.mode === 'gutter') sc = clamp(1 - Math.max(0, b.gutterAge - 1.4) / 0.7, 0.05, 1);
        mesh.scale.setScalar(sc);

        // Sparkle trail on Golden Balls while rolling or flying inside the booth
        if (b.gold && emitGoldSpark && isBehind && (b.mode === 'lane' || b.mode === 'air' || b.mode === 'board')) {
          spawnParticles(b.x, b.y, b.z, 2, _goldTrailColors, 0.25, 0.009, 0.35);
        }
      }

      // 3. Update glowing ring flashes & gentle breathing rim pulse
      for (let i = 0; i < RINGS.length; i++) {
        const f = state.ringFlash[i];
        const flash = ringFlashMeshes[i];
        flash.material.opacity = f > 0 ? f * 0.92 : 0.14 + 0.05 * Math.sin(t * 2.8 + i);
        const s = RINGS[i].holeR * (3.0 + f * 1.45);
        flash.scale.set(s, s, 1);
        _c.setHex(RINGS[i].color);
        if (f > 0) _c.lerp(BULB_ON, f * 0.75);
        ringRimMats[i].color.copy(_c);
      }

      // 4. Update 9 glowing carnival rack bulbs (countdown or celebratory chase)
      const celebrating = state.rackCelebrate > 0;
      const chasePhase = Math.floor(t * 12);
      for (let i = 0; i < RACK_SIZE; i++) {
        if (celebrating) {
          rackBulbs.setColorAt(i, BULB_CHASES[(i + chasePhase) % BULB_CHASES.length]);
        } else if (i < state.ballsRemaining) {
          const shimmer = (i + Math.floor(t * 4)) % 3 === 0;
          rackBulbs.setColorAt(i, shimmer ? BULB_GOLD : BULB_ON);
        } else {
          rackBulbs.setColorAt(i, BULB_OFF);
        }
      }
      rackBulbs.instanceColor.needsUpdate = true;

      // 5. Update bold numeric score display (canvas only redraws when score changes)
      scoreDisplay.draw(state.score, celebrating);

      // 6. Step pooled confetti/sparkle particles
      let anyParticleMoved = false;
      for (let i = 0; i < PARTICLE_CAP; i++) {
        const p = particles[i];
        if (p.life <= 0) continue;
        anyParticleMoved = true;
        p.life -= dt;
        if (p.life <= 0) {
          _m.makeScale(0, 0, 0);
          partMesh.setMatrixAt(i, _m);
          continue;
        }
        p.vy -= 2.4 * dt;
        p.vx *= Math.exp(-1.2 * dt);
        p.vz *= Math.exp(-1.2 * dt);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.angle += p.spin * dt;
        const k = p.life / p.maxLife;
        const sz = p.size * (0.35 + 0.65 * k);

        _pos.set(p.x, p.y, p.z);
        _euler.set(p.angle * 0.7, p.angle, p.angle * 0.5);
        _quat.setFromEuler(_euler);
        _scaleVec.set(sz, sz * 0.7, sz);
        _m.compose(_pos, _quat, _scaleVec);
        partMesh.setMatrixAt(i, _m);
        _c.setHex(p.color);
        partMesh.setColorAt(i, _c);
      }
      if (anyParticleMoved) {
        partMesh.instanceMatrix.needsUpdate = true;
        partMesh.instanceColor.needsUpdate = true;
      }

      // 7. Step pooled score pop floats
      for (let i = 0; i < POP_CAP; i++) {
        const sp = pops[i];
        if (sp.life <= 0) continue;
        sp.life -= dt;
        if (sp.life <= 0) {
          sp.mesh.visible = false;
          continue;
        }
        const progress = 1 - sp.life / sp.maxLife;
        sp.mesh.position.set(sp.x, sp.y + progress * 0.14, sp.z + progress * 0.04);
        const popScale = progress < 0.22 ? 0.55 + (progress / 0.22) * 0.55 : 1.1 - (progress - 0.22) * 0.2;
        sp.mesh.scale.setScalar(popScale);
        sp.mat.opacity = progress > 0.62 ? clamp((1 - progress) / 0.38, 0, 1) : 1;
      }
    },

    dispose() {
      rackBulbs.dispose();
      partMesh.dispose();
      for (let i = 0; i < disposables.length; i++) {
        const d = disposables[i];
        if (d?.userData?.shared) continue;
        d?.dispose?.();
      }
      disposables.length = 0;
    },
  };
}
