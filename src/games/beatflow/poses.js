// Beat Flow's Sculpted 3D Architectural Obsidian-Crystal Pop Pose Walls:
//   - Precision-milled smoked obsidian optical glass monolith (NormalBlending + depthWrite)
//     with a real 15 cm beveled humanoid silhouette cutout punched cleanly through, creating
//     razor-high figure-ground contrast so players read every pose in a split second.
//   - Sculpted dark brushed-titanium outer arch chassis & tapered floor stage plinth
//     (zero clunky BoxGeometry sticks, zero overlapping double neon tubes, zero generic rings!).
//   - Expressive, athletic dancer cutout silhouettes auto-scaled 1:1 to standing eye height
//     and anchored flush on the real floor.
//   - Liquid-Jewel cut-crystal hand beacons with precision tightening corner brackets,
//     a sculpted 3D floating Head Crown Diadem, and a frameless studio pose title crest.
//   - Reusable 2-gate pool, zero per-frame allocations, window-clipped, passthrough-safe.
import { GLOW } from './clip.js';
import { createStudioMaterials, CYAN_SEC, MAGENTA_SEC, GOLD_SEC } from './studio-mats.js';
import { drawStudioText } from './typo.js';
import {
  Group, Mesh, Shape, Path, ExtrudeGeometry, TubeGeometry, CatmullRomCurve3,
  OctahedronGeometry, PlaneGeometry, ShaderMaterial, MeshBasicMaterial,
  CanvasTexture, SRGBColorSpace, LinearFilter, FrontSide, DoubleSide,
  Color, Vector2, Vector3, ShapeUtils,
} from '@iwsdk/core';

export const REF_EYE_H = 1.45;           // reference standing eye height above floor (m)
const GATE_W = 1.94;                     // generous architectural monolith width at scale = 1.0 (m)
const GATE_TOP_OFF = 0.63;               // spacious headroom above standing eyes (m)
const GATE_H = REF_EYE_H + GATE_TOP_OFF; // 2.08 m total height (bottom flush on floorY!)
const SLAB_DEPTH = 0.11;                 // 11 cm extrusion + 2×2.2 cm bevel = 15.4 cm monolith
const BEVEL_T = 0.022;
const BEVEL_S = 0.020;
const FRONT_Z = SLAB_DEPTH * 0.5 + BEVEL_T; // +0.077 m front crystal face

const CYAN_HEX = 0x00f0ff;
const MAGENTA_HEX = 0xff2bd6;
const HALO_HEX = 0x7ef6ff;
const GOLD_HEX = 0xffd23f;
const MISS_HEX = 0xff2d55;

// Automatic player-size multiplier from live calibrated upright eye height above floorY
export function bodyScale(eyeY, floorY) {
  const h = Number.isFinite(eyeY - floorY) ? eyeY - floorY : REF_EYE_H;
  return Math.max(0.62, Math.min(1.26, h / REF_EYE_H));
}

// Reference coordinates (m) relative to calibrated upright (eye.x, eye.y) at bodyScale = 1.0;
// scaled proportionally by bodyScale so kids and tall adults both fit cleanly with zero squishing.
const POSES = {
  victory: {
    id: 'victory',
    label: 'VICTORY',
    head: { dx: 0.0, dy: 0.0 },
    left: { dx: -0.46, dy: 0.28 },
    right: { dx: 0.46, dy: 0.28 },
    headR: 0.28,
    handR: 0.34,
    elbowBendL: -0.05,
    elbowBendR: -0.05,
  },
  tpose: {
    id: 'tpose',
    label: 'AIRPLANE',
    head: { dx: 0.0, dy: 0.0 },
    left: { dx: -0.56, dy: -0.16 },
    right: { dx: 0.56, dy: -0.16 },
    headR: 0.28,
    handR: 0.34,
    elbowBendL: -0.03,
    elbowBendR: -0.03,
  },
  squat: {
    id: 'squat',
    label: 'SQUAT',
    head: { dx: 0.0, dy: -0.26 },
    left: { dx: -0.42, dy: -0.44 },
    right: { dx: 0.42, dy: -0.44 },
    headR: 0.30,
    handR: 0.34,
    elbowBendL: -0.04,
    elbowBendR: -0.04,
  },
  leanL: {
    id: 'leanL',
    label: 'LEAN LEFT',
    head: { dx: -0.20, dy: -0.05 },
    left: { dx: -0.56, dy: -0.22 },
    right: { dx: 0.16, dy: 0.26 },
    headR: 0.30,
    handR: 0.34,
    elbowBendL: -0.03,
    elbowBendR: 0.05,
  },
  leanR: {
    id: 'leanR',
    label: 'LEAN RIGHT',
    head: { dx: 0.20, dy: -0.05 },
    left: { dx: -0.16, dy: 0.26 },
    right: { dx: 0.56, dy: -0.22 },
    headR: 0.30,
    handR: 0.34,
    elbowBendL: 0.05,
    elbowBendR: -0.03,
  },
};

// Sculpted cathedral-modern concert arch outer contour (offset > 0 inflates for outer titanium frame)
function buildArchShape(offset = 0) {
  const hw = GATE_W * 0.5 + offset;
  const h = GATE_H + offset;
  const baseY = Math.max(0, -offset * 0.2);
  const flare = 0.065; // confident architectural stance widening slightly at the base
  const hipBreakY = 0.46;
  const shoulderY = h - 0.36;
  const crownW = hw * 0.52;

  const s = new Shape();
  s.moveTo(-hw - flare, baseY);
  s.lineTo(hw + flare, baseY);
  s.lineTo(hw + flare, 0.09);
  s.quadraticCurveTo(hw + flare * 0.35, hipBreakY * 0.65, hw, hipBreakY);
  s.lineTo(hw, shoulderY);
  s.bezierCurveTo(hw, h - 0.08, crownW + 0.22, h, crownW, h);
  s.lineTo(-crownW, h);
  s.bezierCurveTo(-crownW - 0.22, h, -hw, h - 0.08, -hw, shoulderY);
  s.lineTo(-hw, hipBreakY);
  s.quadraticCurveTo(-hw - flare * 0.35, hipBreakY * 0.65, -hw - flare, 0.09);
  s.closePath();
  return s;
}

// Build a precision-milled hollow Dark Titanium Architectural Outer Frame wrapping the glass monolith
function buildTitaniumFrameGeo() {
  const outer = buildArchShape(0.058);
  const inner = buildArchShape(-0.008);
  const oPts = outer.getSpacedPoints(88);
  const iPts = inner.getSpacedPoints(88);
  if (ShapeUtils.isClockWise(oPts) === ShapeUtils.isClockWise(iPts)) iPts.reverse();
  outer.holes.push(new Path(iPts));

  const geo = new ExtrudeGeometry(outer, {
    depth: SLAB_DEPTH + 0.048,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.012,
    bevelSegments: 2,
    curveSegments: 20,
  });
  geo.translate(0, 0, -(SLAB_DEPTH + 0.048) * 0.5);
  geo.computeVertexNormals();
  return geo;
}

// Build a sleek tapered 3D Floor Stage Pedestal (replaces boxy bricks!)
function buildStagePlinthGeo() {
  const hw = GATE_W * 0.5 + 0.145;
  const h = 0.068;
  const s = new Shape();
  s.moveTo(-hw, 0);
  s.lineTo(hw, 0);
  s.lineTo(hw - 0.055, h);
  s.lineTo(-hw + 0.055, h);
  s.closePath();

  const geo = new ExtrudeGeometry(s, {
    depth: SLAB_DEPTH + 0.09,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.010,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -(SLAB_DEPTH + 0.09) * 0.5);
  geo.computeVertexNormals();
  return geo;
}

// Build sculpted tapered side wing light-fins (sleek architectural accents, not floating boxes!)
function buildSideFinGeo() {
  const s = new Shape();
  s.moveTo(0, 0);
  s.lineTo(0.048, 0.06);
  s.lineTo(0.036, 0.52);
  s.lineTo(0, 0.62);
  s.closePath();
  const geo = new ExtrudeGeometry(s, {
    depth: 0.024,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.005,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.012);
  geo.computeVertexNormals();
  return geo;
}

// Build one expressive, athletic, smooth humanoid dancer cutout Path (true 1:1 metres, Y-up)
function buildCutoutPath(pose) {
  const hx = pose.head.dx;
  const hy = REF_EYE_H + pose.head.dy + 0.032; // generous crown height above eye line
  const lx = pose.left.dx;
  const ly = REF_EYE_H + pose.left.dy;
  const rx = pose.right.dx;
  const ry = REF_EYE_H + pose.right.dy;

  const isSquat = pose.id === 'squat';
  const headR = 0.146; // generous, unmistakable head opening
  const neckHalfW = 0.066;
  const neckY = hy - 0.155;
  const shY = hy - 0.228;
  const shLx = hx - 0.178;
  const shRx = hx + 0.178;
  const armR = 0.078;
  const handR = 0.098; // sculpted generous hand catch pocket!

  const hipX = hx * 0.58;
  const waistY = shY - 0.295;
  const waistW = 0.132;
  const hipY = isSquat ? 0.61 : 0.79;
  const hipW = isSquat ? 0.205 : 0.174;
  const crotchY = hipY - 0.11;
  const footY = 0.076; // crisp 7.6 cm illuminated floor threshold
  const footSpread = isSquat ? 0.32 : 0.225;
  const kneeOut = isSquat ? 0.37 : 0.215;
  const ankleW = 0.078;

  const footLIn = hipX - footSpread + ankleW;
  const footLOut = hipX - footSpread - ankleW;
  const footRIn = hipX + footSpread - ankleW;
  const footROut = hipX + footSpread + ankleW;

  // Right arm unit vector & outward normals (CCW loop enters bottom, exits top)
  const drx = rx - shRx, dry = ry - shY;
  const rLen = Math.hypot(drx, dry) || 1;
  const urx = drx / rLen, ury = dry / rLen;
  const rBotX = ury, rBotY = -urx;
  const rTopX = -ury, rTopY = urx;
  const rAngBot = Math.atan2(rBotY, rBotX);

  // Left arm unit vector & outward normals (CCW loop enters top, exits bottom)
  const dlx = lx - shLx, dly = ly - shY;
  const lLen = Math.hypot(dlx, dly) || 1;
  const ulx = dlx / lLen, uly = dly / lLen;
  const lTopX = uly, lTopY = -ulx;
  const lBotX = -uly, lBotY = ulx;
  const lAngTop = Math.atan2(lTopY, lTopX);

  const rBaseBotX = shRx + urx * 0.115 + rBotX * armR;
  const rBaseBotY = shY + ury * 0.115 + rBotY * armR;
  const rBaseTopX = shRx + urx * 0.105 + rTopX * armR;
  const rBaseTopY = shY + ury * 0.105 + rTopY * armR;

  const lBaseTopX = shLx + ulx * 0.105 + lTopX * armR;
  const lBaseTopY = shY + uly * 0.105 + lTopY * armR;
  const lBaseBotX = shLx + ulx * 0.115 + lBotX * armR;
  const lBaseBotY = shY + uly * 0.115 + lBotY * armR;

  // Subtle organic dance elbow curve so arms feel alive instead of stiff pipes
  const bendR = pose.elbowBendR ?? -0.04;
  const bendL = pose.elbowBendL ?? -0.04;
  const rMidBotX = (rBaseBotX + rx + rBotX * handR) * 0.5 + rBotX * bendR;
  const rMidBotY = (rBaseBotY + ry + rBotY * handR) * 0.5 + rBotY * bendR;
  const rMidTopX = (rBaseTopX + rx + rTopX * handR) * 0.5 + rBotX * bendR;
  const rMidTopY = (rBaseTopY + ry + rTopY * handR) * 0.5 + rBotY * bendR;

  const lMidTopX = (lBaseTopX + lx + lTopX * handR) * 0.5 + lBotX * bendL;
  const lMidTopY = (lBaseTopY + ly + lTopY * handR) * 0.5 + lBotY * bendL;
  const lMidBotX = (lBaseBotX + lx + lBotX * handR) * 0.5 + lBotX * bendL;
  const lMidBotY = (lBaseBotY + ly + lBotY * handR) * 0.5 + lBotY * bendL;

  // Smooth neck join angles on the circular head cutout
  const neckSin = Math.min(0.82, neckHalfW / headR);
  const neckOff = Math.asin(neckSin);
  const headStartAng = -Math.PI * 0.5 + neckOff;
  const headEndAng = Math.PI * 1.5 - neckOff;

  const p = new Path();
  // Grounded athletic stance -> smooth rounded inner/outer foot transitions
  p.moveTo(footLIn, footY);
  p.quadraticCurveTo(hipX - (isSquat ? 0.21 : 0.115), (crotchY + footY) * 0.50, hipX - 0.044, crotchY);
  p.quadraticCurveTo(hipX, crotchY + 0.052, hipX + 0.044, crotchY);
  p.quadraticCurveTo(hipX + (isSquat ? 0.21 : 0.115), (crotchY + footY) * 0.50, footRIn, footY);
  p.lineTo(footROut, footY);

  // Outer right leg -> sculpted hip -> athletic taper waist -> right armpit
  p.quadraticCurveTo(hipX + kneeOut, (hipY + footY) * 0.50, hipX + hipW, hipY);
  p.quadraticCurveTo(hipX + waistW, (waistY + hipY) * 0.52, hx + 0.155, shY - 0.115);

  // Expressive right arm curve -> flared right hand pocket -> upper forearm return
  p.quadraticCurveTo(hx + 0.188, shY - 0.045, rBaseBotX, rBaseBotY);
  p.quadraticCurveTo(rMidBotX, rMidBotY, rx + rBotX * handR, ry + rBotY * handR);
  p.absarc(rx, ry, handR, rAngBot, rAngBot + Math.PI, false);
  p.quadraticCurveTo(rMidTopX, rMidTopY, rBaseTopX, rBaseTopY);

  // Right shoulder/collar -> neck -> crisp circular head arch
  const rCollarCtrlX = Math.max(hx + neckHalfW + 0.045, (rBaseTopX + hx + neckHalfW) * 0.5);
  const rCollarCtrlY = Math.min(hy - 0.055, Math.max(shY + 0.045, (rBaseTopY + neckY) * 0.5));
  p.quadraticCurveTo(rCollarCtrlX, rCollarCtrlY, hx + Math.cos(headStartAng) * headR, hy + Math.sin(headStartAng) * headR);
  p.absarc(hx, hy, headR, headStartAng, headEndAng, false);

  // Left neck -> left shoulder/collar -> expressive left arm -> flared left hand pocket
  const lCollarCtrlX = Math.min(hx - neckHalfW - 0.045, (lBaseTopX + hx - neckHalfW) * 0.5);
  const lCollarCtrlY = Math.min(hy - 0.055, Math.max(shY + 0.045, (lBaseTopY + neckY) * 0.5));
  p.quadraticCurveTo(lCollarCtrlX, lCollarCtrlY, lBaseTopX, lBaseTopY);
  p.quadraticCurveTo(lMidTopX, lMidTopY, lx + lTopX * handR, ly + lTopY * handR);
  p.absarc(lx, ly, handR, lAngTop, lAngTop + Math.PI, false);
  p.quadraticCurveTo(lMidBotX, lMidBotY, lBaseBotX, lBaseBotY);

  // Left armpit -> waist -> hip -> outer left leg -> close cleanly
  p.quadraticCurveTo(hx - 0.188, shY - 0.045, hx - 0.155, shY - 0.115);
  p.quadraticCurveTo(hipX - waistW, (waistY + hipY) * 0.52, hipX - hipW, hipY);
  p.quadraticCurveTo(hipX - kneeOut, (hipY + footY) * 0.50, footLOut, footY);
  p.closePath();

  return p;
}

// Convert a 2D closed Path/Shape into a smooth high-res 3D neon TubeGeometry lying in XY (z = 0)
function buildContourTube(path2D, samples, radius, radialSegs = 10) {
  const pts2 = path2D.getSpacedPoints(samples);
  if (pts2.length > 2 && pts2[0].distanceToSquared(pts2[pts2.length - 1]) < 1e-6) pts2.pop();
  const pts3 = pts2.map(v => new Vector3(v.x, v.y, 0));
  const curve = new CatmullRomCurve3(pts3, true, 'centripetal', 0.25);
  return new TubeGeometry(curve, samples, radius, radialSegs, true);
}

// Pre-build one pose's complete 3D geometries: extruded beveled monolith slab + single crisp neon inner lip
function buildPoseGeometries(pose) {
  const outer = buildArchShape(0);
  const hole = buildCutoutPath(pose);

  // Guarantee opposite winding between outer shape and cutout hole for clean Earcut triangulation
  const outerPts = outer.getSpacedPoints(84);
  const holePts = hole.getSpacedPoints(120);
  let holeForExtrude = hole;
  if (ShapeUtils.isClockWise(outerPts) === ShapeUtils.isClockWise(holePts)) {
    holePts.reverse();
    holeForExtrude = new Path(holePts);
  }
  outer.holes.push(holeForExtrude);

  const wallGeo = new ExtrudeGeometry(outer, {
    depth: SLAB_DEPTH,
    bevelEnabled: true,
    bevelThickness: BEVEL_T,
    bevelSize: BEVEL_S,
    bevelSegments: 3,
    curveSegments: 22,
  });
  wallGeo.translate(0, 0, -SLAB_DEPTH * 0.5);
  wallGeo.computeVertexNormals();

  const innerTubeGeo = buildContourTube(hole, 136, 0.0095, 10);
  return { wallGeo, innerTubeGeo };
}

// Build a sculpted 3D curved Light-Crown Diadem arc (NO closed circular ring!)
function buildCrownArcGeo() {
  const pts = [];
  const segs = 20;
  for (let i = 0; i <= segs; i++) {
    const u = (i / segs) * 2 - 1; // -1 .. +1
    const ang = u * 1.12;
    const x = Math.sin(ang) * 0.145;
    const y = Math.cos(ang) * 0.052 - 0.015;
    const z = (1 - u * u) * 0.022; // gentle forward brow curve
    pts.push(new Vector3(x, y, z));
  }
  const curve = new CatmullRomCurve3(pts, false, 'centripetal', 0.5);
  return new TubeGeometry(curve, 28, 0.0085, 8, false);
}

// Build a precision corner chevron bracket for the liquid-jewel hand beacons (zero circular rings!)
function buildCornerBracketGeo() {
  const s = new Shape();
  const arm = 0.032, t = 0.0065;
  s.moveTo(0, 0);
  s.lineTo(arm, 0);
  s.lineTo(arm, t);
  s.lineTo(t, t);
  s.lineTo(t, arm);
  s.lineTo(0, arm);
  s.closePath();
  const geo = new ExtrudeGeometry(s, {
    depth: 0.007,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.0018,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -0.0035);
  geo.computeVertexNormals();
  return geo;
}

// Pre-bake a frameless studio pose title banner texture (512×128, crisp wide-tracked typography)
function makePoseTitleTexture(label, goldMode = false) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 512, 128);

  // Subtle tapered light rule beneath the pose title
  const lineGrad = g.createLinearGradient(96, 0, 416, 0);
  if (goldMode) {
    lineGrad.addColorStop(0, 'rgba(255, 210, 63, 0)');
    lineGrad.addColorStop(0.5, 'rgba(255, 240, 158, 0.92)');
    lineGrad.addColorStop(1, 'rgba(255, 210, 63, 0)');
  } else {
    lineGrad.addColorStop(0, 'rgba(0, 240, 255, 0)');
    lineGrad.addColorStop(0.28, 'rgba(0, 240, 255, 0.78)');
    lineGrad.addColorStop(0.5, 'rgba(220, 232, 255, 0.95)');
    lineGrad.addColorStop(0.72, 'rgba(255, 43, 214, 0.78)');
    lineGrad.addColorStop(1, 'rgba(255, 43, 214, 0)');
  }
  g.fillStyle = lineGrad;
  g.fillRect(96, 102, 320, 3);

  drawStudioText(g, label, 256, 56, {
    size: 56,
    weight: 900,
    italic: true,
    skew: -0.05,
    tracking: 9,
    maxW: 452,
    colors: goldMode
      ? ['#ffffff', '#fff2a6', '#ffb81c']
      : ['#ffffff', '#dff9ff', '#b9d6ff'],
    glow: goldMode ? 'rgba(255, 210, 63, 0.92)' : 'rgba(130, 210, 255, 0.72)',
    glowBlur: 18,
    strokeAlpha: 0.65,
    extrude: 3.5,
  });

  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.minFilter = LinearFilter;
  tex.magFilter = LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// Normalize window-clipping adapter (accepts either full `win` object or fallback `clip` fn)
function resolveWindow(winOrClip) {
  if (winOrClip && winOrClip.U && winOrClip.GLSL_FRAG_HEAD && winOrClip.windowClip) {
    return {
      U: winOrClip.U,
      fragHead: winOrClip.GLSL_FRAG_HEAD,
      clip: m => winOrClip.windowClip(m),
      hasShaderClip: true,
    };
  }
  return {
    U: {},
    fragHead: 'void windowDiscard(vec3 p) {}\n',
    clip: typeof winOrClip === 'function' ? winOrClip : (m => m),
    hasShaderClip: false,
  };
}

// Studio Smoked Obsidian Optical-Glass Monolith Shader (NormalBlending + depthWrite!):
//   - Dark smoked obsidian architectural glass front panel gives dramatic luxury contrast so the
//     punched-out humanoid window pops instantaneously against the aurora stage!
//   - Deep 15.4 cm extruded bevels & inner cutout tunnel walls glow with refractive Cyan->Violet->Magenta
//     liquid crystal light, prismatic edge dispersion, and dual-lobe studio softbox reflections.
function makeMonolithMat(winCtx) {
  const uniforms = {
    ...(winCtx.hasShaderClip ? winCtx.U : {}),
    uT: { value: 0 },
    uKick: { value: 0 },
    uFade: { value: 0 },
    uWob: { value: 0 },
    uReady: { value: 0 },
    uMiss: { value: 0 },
    uHead: { value: 0 },
    uLeft: { value: 0 },
    uRight: { value: 0 },
    uHeadP: { value: new Vector2(0, REF_EYE_H) },
    uLeftP: { value: new Vector2(-0.46, REF_EYE_H + 0.28) },
    uRightP: { value: new Vector2(0.46, REF_EYE_H + 0.28) },
  };
  return new ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: true,
    side: DoubleSide,
    toneMapped: false,
    vertexShader: `
      ${winCtx.hasShaderClip ? 'uniform mat4 uToWall;' : ''}
      uniform float uWob;
      uniform float uT;
      varying vec3 vW;
      varying vec3 vLocalP;
      varying vec3 vLocalN;
      varying vec3 vViewN;
      varying vec3 vViewDir;
      void main() {
        vec3 p = position;
        if (uWob > 0.005) {
          p.x += sin(p.y * 5.2 + uT * 28.0) * 0.052 * uWob;
          p.z += cos(p.x * 4.6 + uT * 24.0) * 0.040 * uWob;
        }
        vLocalP = p;
        vLocalN = normalize(normal);
        vViewN = normalize(normalMatrix * normal);
        vec4 wp = modelMatrix * vec4(p, 1.0);
        ${winCtx.hasShaderClip ? 'vW = (uToWall * wp).xyz;' : 'vW = wp.xyz;'}
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      ${winCtx.fragHead}
      uniform float uT, uKick, uFade, uReady, uMiss;
      uniform float uHead, uLeft, uRight;
      uniform vec2 uHeadP, uLeftP, uRightP;
      varying vec3 vW;
      varying vec3 vLocalP;
      varying vec3 vLocalN;
      varying vec3 vViewN;
      varying vec3 vViewDir;

      void main() {
        windowDiscard(vW);
        vec3 nV = normalize(vViewN);
        vec3 vD = normalize(vViewDir);
        vec3 lN = normalize(vLocalN);
        float ndv = clamp(abs(dot(nV, vD)), 0.0, 1.0);
        float fres = pow(1.0 - ndv, 2.35);

        // Distinguish flat smoked-glass front/back face from 15.4 cm beveled cutout tunnel walls!
        float sideBevel = 1.0 - smoothstep(0.58, 0.96, abs(lN.z));

        // Clean Cyan-left -> Electric Violet -> Magenta-right stage aurora spectrum
        float nx = clamp(vLocalP.x / ${GATE_W.toFixed(2)} + 0.5, 0.0, 1.0);
        float ny = clamp(vLocalP.y / ${GATE_H.toFixed(2)}, 0.0, 1.0);
        vec3 cyan = vec3(0.0, 0.94, 1.0);
        vec3 violet = vec3(0.54, 0.32, 1.0);
        vec3 magenta = vec3(1.0, 0.16, 0.84);
        vec3 aurora = nx < 0.5
          ? mix(cyan, violet, nx * 2.0)
          : mix(violet, magenta, (nx - 0.5) * 2.0);
        vec3 gold = vec3(1.0, 0.84, 0.28);

        // 1. Deep Smoked Obsidian Architectural Glass Body (high-luxury dark contrast!)
        vec3 obsidian = mix(vec3(0.025, 0.032, 0.072), vec3(0.052, 0.042, 0.112), ny);
        obsidian += aurora * (0.075 + 0.065 * uKick);

        // Subtle studio diagonal glass sheen + delicate etched architectural light-ribs near outer flanks
        float sheenDiag = exp(-pow(fract((vLocalP.x * 0.34 - vLocalP.y * 0.28) - uT * 0.11) - 0.5, 2.0) * 68.0);
        float flankDist = abs(nx - 0.5) * 2.0; // 0 center .. 1 edge
        float edgeBleed = smoothstep(0.58, 1.0, flankDist) * (0.24 + 0.14 * uKick);
        float microRibs = pow(0.5 + 0.5 * sin(vLocalP.y * 42.0), 8.0) * smoothstep(0.62, 0.96, flankDist) * 0.10;
        float glassSheen = (sheenDiag * 0.22 + fres * 0.32 + microRibs) * (1.0 - sideBevel);

        // Dual-lobe studio softbox reflections across glass face & beveled cutout crystal walls
        vec3 L1 = normalize(vec3(0.32, 0.82, 0.48));
        vec3 H1 = normalize(L1 + vD);
        float specFace = pow(max(0.0, dot(nV, H1)), 64.0) * (1.0 - sideBevel);
        float specBevelKey = pow(max(0.0, dot(lN, L1)), 22.0) * sideBevel;

        vec3 L2 = normalize(vec3(-0.66, 0.26, 0.70));
        float specBevelRim = pow(max(0.0, dot(lN, L2)), 16.0) * sideBevel;

        // Subtle chromatic prism glint strictly along the cut glass bevel edges
        float dispPhase = vLocalP.y * 4.5 + vLocalP.x * 3.4 + ndv * 3.4 + uT * 0.7;
        vec3 prism = (0.5 + 0.5 * cos(dispPhase + vec3(0.0, 2.094, 4.188))) * sideBevel * pow(1.0 - ndv, 2.1);

        vec3 faceCol = obsidian + aurora * (edgeBleed + fres * 0.28) + vec3(0.86, 0.94, 1.0) * (glassSheen + specFace * 0.42);

        // 2. Radiant Internal-Refraction Cutout Tunnel Walls (crystal depth pops!)
        float tunnelBand = 0.88 + 0.18 * sin(ny * 12.0 - uT * 4.2);
        vec3 tunnelCol = mix(obsidian * 1.4, aurora * (0.76 + 0.58 * fres + 0.22 * uKick) * tunnelBand, 0.88);
        tunnelCol += prism * 0.38;
        tunnelCol += vec3(1.0, 0.97, 0.92) * (specBevelKey * 0.92) + vec3(0.82, 0.95, 1.0) * (specBevelRim * 0.48);

        vec3 col = mix(faceCol, tunnelCol, sideBevel);

        // 3. Localized golden light bloom on the cutout glass near each locked target
        float dH = length(vLocalP.xy - uHeadP);
        float dL = length(vLocalP.xy - uLeftP);
        float dR = length(vLocalP.xy - uRightP);
        float lockGlow = exp(-dH * dH * 14.0) * uHead
                       + exp(-dL * dL * 18.0) * uLeft
                       + exp(-dR * dR * 18.0) * uRight;
        col += gold * lockGlow * (0.34 + 0.92 * sideBevel);

        // 4. Sweeping Liquid-Gold Ignition when all 3 targets lock in!
        float readyWave = 0.78 + 0.22 * sin(ny * 10.0 - uT * 8.5);
        vec3 goldFace = mix(vec3(0.14, 0.095, 0.025), gold * 0.58, fres * 0.7 + edgeBleed * 0.9 + sheenDiag * 0.45) * readyWave;
        vec3 goldTunnel = gold * (0.95 + 0.55 * fres + 0.65 * specBevelKey) * readyWave;
        col = mix(col, mix(goldFace, goldTunnel, sideBevel), uReady * 0.84);

        // 5. Crisp coral-red structural flash on miss
        if (uMiss > 0.01) {
          vec3 red = vec3(1.0, 0.16, 0.34);
          vec3 missCol = mix(vec3(0.22, 0.02, 0.06) + red * (0.35 + fres * 0.45), red * (1.05 + fres * 0.5), sideBevel);
          col = mix(col, missCol, clamp(uMiss * 0.92, 0.0, 1.0));
        }

        // Rich smoked-glass opacity (~0.85 face, ~0.96 crystal bevels) so the silhouette hole is razor-clear!
        float alpha = clamp(mix(0.84, 0.97, sideBevel) * uFade, 0.0, 1.0);
        gl_FragColor = vec4(col, alpha);
      }`,
  });
}

// Razor-crisp single inlaid Neon Light-Piping Rim Tube Shader (hot pearlescent core + aurora rim)
function makeRimTubeMat(winCtx, intensity = 1.05) {
  const uniforms = {
    ...(winCtx.hasShaderClip ? winCtx.U : {}),
    uT: { value: 0 },
    uKick: { value: 0 },
    uFade: { value: 0 },
    uWob: { value: 0 },
    uReady: { value: 0 },
    uMiss: { value: 0 },
    uInt: { value: intensity },
  };
  return new ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    ...GLOW,
    vertexShader: `
      ${winCtx.hasShaderClip ? 'uniform mat4 uToWall;' : ''}
      uniform float uWob;
      uniform float uT;
      varying vec3 vW;
      varying vec3 vLocalP;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        vec3 p = position;
        if (uWob > 0.005) {
          p.x += sin(p.y * 5.2 + uT * 28.0) * 0.052 * uWob;
          p.z += cos(p.x * 4.6 + uT * 24.0) * 0.040 * uWob;
        }
        vLocalP = p;
        vN = normalize(normalMatrix * normal);
        vec4 wp = modelMatrix * vec4(p, 1.0);
        ${winCtx.hasShaderClip ? 'vW = (uToWall * wp).xyz;' : 'vW = wp.xyz;'}
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      ${winCtx.fragHead}
      uniform float uT, uKick, uFade, uReady, uMiss, uInt;
      varying vec3 vW;
      varying vec3 vLocalP;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        windowDiscard(vW);
        float ndv = clamp(abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0);
        float core = pow(ndv, 1.35);
        float nx = clamp(vLocalP.x / ${GATE_W.toFixed(2)} + 0.5, 0.0, 1.0);
        vec3 cyan = vec3(0.0, 0.96, 1.0);
        vec3 violet = vec3(0.72, 0.48, 1.0);
        vec3 magenta = vec3(1.0, 0.22, 0.86);
        vec3 base = nx < 0.5 ? mix(cyan, violet, nx * 2.0) : mix(violet, magenta, (nx - 0.5) * 2.0);
        vec3 gold = vec3(1.0, 0.90, 0.40);
        base = mix(base, gold, uReady * 0.92);
        if (uMiss > 0.01) base = mix(base, vec3(1.0, 0.20, 0.36), clamp(uMiss, 0.0, 1.0));
        float energy = (0.88 + 0.28 * uKick + 0.36 * uReady) * uInt;
        vec3 col = base * (0.85 + 0.52 * core) * energy + vec3(1.0) * pow(core, 2.8) * 0.65 * uInt;
        float a = clamp(uFade, 0.0, 1.0);
        gl_FragColor = vec4(col * a, a);
      }`,
  });
}

const POOL = 2;
const _col = new Color();
const _goldCol = new Color(GOLD_HEX);

export function createPoseGates(free, winOrClip = m => m, sharedStudio = null) {
  const winCtx = resolveWindow(winOrClip);
  const clip = winCtx.clip;
  const ownsStudio = !sharedStudio;
  const studio = sharedStudio ?? createStudioMaterials(winCtx.hasShaderClip ? winOrClip : null, clip);

  // Pre-build all 5 pose monolith + single crisp cutout rim tube geometries + studio title textures once
  const poseGeos = {};
  const titleTexNormal = {};
  const titleTexGold = {};
  for (const key in POSES) {
    poseGeos[key] = buildPoseGeometries(POSES[key]);
    titleTexNormal[key] = makePoseTitleTexture(POSES[key].label, false);
    titleTexGold[key] = makePoseTitleTexture(POSES[key].label, true);
  }

  // Shared precision-milled outer titanium arch chassis, floor stage plinth & sculpted side accents
  const titaniumFrameGeo = buildTitaniumFrameGeo();
  const stagePlinthGeo = buildStagePlinthGeo();
  const sideFinGeo = buildSideFinGeo();
  const outerTrimGeo = buildContourTube(buildArchShape(0.024), 108, 0.0068, 8);
  const floorSillGeo = new PlaneGeometry(GATE_W + 0.08, 0.022);
  const titlePlaneGeo = new PlaneGeometry(0.96, 0.24);

  // Shared sculpted 3D Head Crown Diadem & Liquid-Jewel Hand Beacon geometries (zero generic rings!)
  const crownArcGeo = buildCrownArcGeo();
  const crownGemGeo = new OctahedronGeometry(0.036, 0);
  const crownSideGemGeo = new OctahedronGeometry(0.017, 0);
  const handGemGeo = new OctahedronGeometry(0.064, 1); // rich multi-faceted cut jewel crystal!
  const bracketGeo = buildCornerBracketGeo();

  const gates = [];
  for (let i = 0; i < POOL; i++) {
    const root = new Group();
    root.visible = false;
    root.frustumCulled = false;

    // Layer 1: Smoked Obsidian Optical-Glass Monolith Slab (NormalBlending + depthWrite!)
    const wallMat = makeMonolithMat(winCtx);
    const wallMesh = new Mesh(poseGeos.victory.wallGeo, wallMat);
    wallMesh.frustumCulled = false;
    wallMesh.renderOrder = 6;
    root.add(wallMesh);

    // Layer 2: Single Razor-Crisp Inlaid Cutout Light-Pipe + Slender Outer Titanium Trim Accent
    const innerRimMat = makeRimTubeMat(winCtx, 1.12);
    const outerTrimMat = makeRimTubeMat(winCtx, 0.72);
    const innerFront = new Mesh(poseGeos.victory.innerTubeGeo, innerRimMat);
    const outerTrim = new Mesh(outerTrimGeo, outerTrimMat);
    innerFront.position.z = FRONT_Z - 0.002;
    outerTrim.position.z = 0.094;
    innerFront.frustumCulled = false; innerFront.renderOrder = 7;
    outerTrim.frustumCulled = false; outerTrim.renderOrder = 7;
    root.add(innerFront, outerTrim);

    // Layer 3: Precision-Milled Dark Brushed-Titanium Outer Arch Chassis, Tapered Stage Plinth & Side Fins
    const frameMat = studio.createDarkAnodized({
      color: 0x111524, emissive: 0x3b2c78, emissiveIntensity: 0.24, metalness: 0.86, roughness: 0.22,
    });
    frameMat.transparent = true; frameMat.opacity = 1;
    const frameMesh = new Mesh(titaniumFrameGeo, frameMat);
    frameMesh.frustumCulled = false; frameMesh.renderOrder = 5;

    const plinthMat = studio.createDarkAnodized({
      color: 0x0e1220, emissive: 0x6246d8, emissiveIntensity: 0.28, metalness: 0.84, roughness: 0.24,
    });
    plinthMat.transparent = true; plinthMat.opacity = 1;
    const plinthMesh = new Mesh(stagePlinthGeo, plinthMat);
    plinthMesh.frustumCulled = false; plinthMesh.renderOrder = 5;

    const sillMat = clip(new MeshBasicMaterial({
      color: 0xb8d8ff, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false, ...GLOW,
    }));
    const floorSill = new Mesh(floorSillGeo, sillMat);
    floorSill.position.set(0, 0.068, 0.114);
    floorSill.frustumCulled = false; floorSill.renderOrder = 7;

    const finMatL = clip(new MeshBasicMaterial({
      color: CYAN_HEX, transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false, ...GLOW,
    }));
    const finMatR = clip(new MeshBasicMaterial({
      color: MAGENTA_HEX, transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false, ...GLOW,
    }));
    const hw = GATE_W * 0.5;
    const finL = new Mesh(sideFinGeo, finMatL);
    finL.position.set(-hw - 0.068, 0.62, 0.01);
    finL.scale.x = -1; // mirror gracefully outward to the left
    const finR = new Mesh(sideFinGeo, finMatR);
    finR.position.set(hw + 0.068, 0.62, 0.01);
    finL.frustumCulled = false; finR.frustumCulled = false;
    finL.renderOrder = 7; finR.renderOrder = 7;

    root.add(frameMesh, plinthMesh, floorSill, finL, finR);

    // Layer 4: Frameless Studio Pose Title Crest floating cleanly above the portal arch
    const titleMat = clip(new MeshBasicMaterial({
      map: titleTexNormal.victory,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
      toneMapped: false,
      side: FrontSide,
    }));
    const titleMesh = new Mesh(titlePlaneGeo, titleMat);
    titleMesh.position.set(0, GATE_H + 0.16, FRONT_Z + 0.02);
    titleMesh.frustumCulled = false;
    titleMesh.renderOrder = 8;
    root.add(titleMesh);

    // Layer 5a: Sculpted 3D Floating Head Crown Diadem (curved crystal-light crest + liquid-jewel center diamond)
    const headRig = new Group();
    const crownArcMat = studio.createJewelPBR(HALO_HEX, { emissiveIntensity: 0.72, metalness: 0.55, roughness: 0.10 });
    crownArcMat.transparent = true; crownArcMat.opacity = 1;
    const crownCoreMat = studio.createLiquidJewel(HALO_HEX, 0xffffff);
    const crownSideMat = clip(new MeshBasicMaterial({
      color: HALO_HEX, transparent: true, opacity: 0.92, depthWrite: false, toneMapped: false, ...GLOW,
    }));
    const crownArc = new Mesh(crownArcGeo, crownArcMat);
    const crownCenterGem = new Mesh(crownGemGeo, crownCoreMat);
    crownCenterGem.position.set(0, 0.056, 0.026);
    crownCenterGem.scale.set(0.75, 1.25, 0.75);
    const crownGemL = new Mesh(crownSideGemGeo, crownSideMat);
    crownGemL.position.set(-0.102, 0.024, 0.012);
    const crownGemR = new Mesh(crownSideGemGeo, crownSideMat);
    crownGemR.position.set(0.102, 0.024, 0.012);
    headRig.add(crownArc, crownCenterGem, crownGemL, crownGemR);
    root.add(headRig);

    // Layer 5b: Sculpted Liquid-Jewel Hand Beacons + Precision Tightening Corner Brackets (zero circular rings!)
    const makeHandRig = (hex, secHex) => {
      const grp = new Group();
      const coreMat = studio.createLiquidJewel(hex, secHex);
      const core = new Mesh(handGemGeo, coreMat);
      core.scale.set(0.92, 1.08, 0.76);
      core.renderOrder = 8;
      grp.add(core);

      const bracketMat = clip(new MeshBasicMaterial({
        color: hex, transparent: true, opacity: 0.88, depthWrite: false, toneMapped: false, ...GLOW,
      }));
      const brackets = [];
      // 4 sleek diamond-aligned corner chevrons framing the crystal beacon cleanly
      const corners = [
        { x: -1, y: -1, rz: 0 },
        { x: 1, y: -1, rz: Math.PI * 0.5 },
        { x: 1, y: 1, rz: Math.PI },
        { x: -1, y: 1, rz: -Math.PI * 0.5 },
      ];
      for (const c of corners) {
        const b = new Mesh(bracketGeo, bracketMat);
        b.rotation.z = c.rz;
        b.frustumCulled = false;
        b.renderOrder = 8;
        grp.add(b);
        brackets.push({ mesh: b, sx: c.x, sy: c.y });
      }
      root.add(grp);
      return { grp, coreMat, core, bracketMat, brackets, baseHex: hex, secHex };
    };

    const leftRig = makeHandRig(CYAN_HEX, CYAN_SEC);
    const rightRig = makeHandRig(MAGENTA_HEX, MAGENTA_SEC);

    free.add(root);
    gates.push({
      root,
      wallMesh, wallMat,
      innerFront, innerRimMat,
      outerTrim, outerTrimMat,
      frameMat, plinthMat, sillMat,
      finMatL, finMatR, finL, finR,
      titleMesh, titleMat, titleGold: false,
      headRig, crownArcMat, crownCoreMat, crownSideMat, crownCenterGem,
      leftRig, rightRig,
      activePose: 'victory',
    });
  }

  let used = 0;
  const _tInfo = { pose: POSES.victory, scale: 1, headR: 0.28, handR: 0.34, haloOffY: 0.22 };

  return {
    begin() {
      used = 0;
      for (const g of gates) g.root.visible = false;
    },

    // Draw one floor-anchored, player-height-scaled 3D Smoked Obsidian-Crystal Pop Pose Gate
    draw(poseKey, eyeX, eyeY, floorY, z, emergeScale, fade, kick, time, locks, wob = 0, missFlash = 0) {
      if (used >= POOL || fade <= 0.01) return;
      const pose = POSES[poseKey] ?? POSES.victory;
      const s = bodyScale(eyeY, floorY);
      const totalScale = s * emergeScale;
      const g = gates[used++];

      const red = missFlash > 0.05;
      const ready = locks.ready;
      const useGoldTitle = !red && ready > 0.65;

      // Swap pre-built 3D extruded monolith & neon rim tube geometries only when pose changes
      if (g.activePose !== pose.id || g.titleGold !== useGoldTitle) {
        if (g.activePose !== pose.id) {
          const pg = poseGeos[pose.id];
          g.wallMesh.geometry = pg.wallGeo;
          g.innerFront.geometry = pg.innerTubeGeo;
          g.activePose = pose.id;
        }
        g.titleMat.map = useGoldTitle ? titleTexGold[pose.id] : titleTexNormal[pose.id];
        g.titleMat.needsUpdate = true;
        g.titleGold = useGoldTitle;
      }

      const wu = g.wallMat.uniforms;
      wu.uT.value = time;
      wu.uKick.value = kick;
      wu.uFade.value = fade;
      wu.uWob.value = wob;
      wu.uMiss.value = missFlash;
      wu.uHead.value = locks.head;
      wu.uLeft.value = locks.left;
      wu.uRight.value = locks.right;
      wu.uReady.value = ready;
      wu.uHeadP.value.set(pose.head.dx, REF_EYE_H + pose.head.dy + 0.032);
      wu.uLeftP.value.set(pose.left.dx, REF_EYE_H + pose.left.dy);
      wu.uRightP.value.set(pose.right.dx, REF_EYE_H + pose.right.dy);

      for (const rm of [g.innerRimMat, g.outerTrimMat]) {
        const ru = rm.uniforms;
        ru.uT.value = time;
        ru.uKick.value = kick;
        ru.uFade.value = fade;
        ru.uWob.value = wob;
        ru.uReady.value = ready;
        ru.uMiss.value = missFlash;
      }

      // Precision-milled outer titanium arch chassis, stage plinth & beat-breathing side accent fins
      const accentHex = red ? MISS_HEX : (ready > 0.6 ? GOLD_HEX : 0x5c44d8);
      g.frameMat.emissive.setHex(accentHex);
      g.frameMat.emissiveIntensity = (0.24 + kick * 0.22 + ready * 0.52) * fade;
      g.frameMat.opacity = fade;

      g.plinthMat.emissive.setHex(accentHex);
      g.plinthMat.emissiveIntensity = (0.28 + kick * 0.26 + ready * 0.56) * fade;
      g.plinthMat.opacity = fade;

      g.sillMat.color.setHex(red ? MISS_HEX : (ready > 0.6 ? GOLD_HEX : 0xa8d8ff));
      g.sillMat.opacity = (0.52 + kick * 0.32 + ready * 0.30) * fade;

      const finBreath = 1 + kick * 0.14 + ready * 0.12;
      g.finMatL.color.setHex(red ? MISS_HEX : (ready > 0.6 ? GOLD_HEX : CYAN_HEX));
      g.finMatL.opacity = (0.62 + kick * 0.34) * fade;
      g.finMatR.color.setHex(red ? MISS_HEX : (ready > 0.6 ? GOLD_HEX : MAGENTA_HEX));
      g.finMatR.opacity = (0.62 + kick * 0.34) * fade;
      g.finL.scale.set(-finBreath, 1 + kick * 0.06, 1);
      g.finR.scale.set(finBreath, 1 + kick * 0.06, 1);

      // Floating frameless studio pose title crest
      g.titleMesh.position.y = GATE_H + 0.165 + Math.sin(time * 2.8) * 0.010;
      g.titleMesh.scale.setScalar(1 + ready * 0.07 + kick * 0.025);
      g.titleMat.color.setHex(red ? 0xff9aae : 0xffffff);
      g.titleMat.opacity = fade;

      // Sculpted 3D Head Crown Diadem (curved arc + liquid-jewel diamond floating above head cutout)
      const hLock = locks.head;
      const hBob = Math.sin(time * 3.4) * 0.011;
      const jewelFadeS = Math.min(1, fade * 1.45);
      g.headRig.position.set(pose.head.dx, REF_EYE_H + pose.head.dy + 0.22 + hBob, FRONT_Z + 0.032);
      g.headRig.rotation.set(0.14 + Math.sin(time * 2.2) * 0.04, Math.sin(time * 1.6) * 0.12, Math.sin(time * 2.0) * 0.03);
      g.headRig.scale.setScalar((1 + hLock * 0.16 + kick * 0.04) * jewelFadeS);
      g.crownCenterGem.rotation.set(0, time * (2.2 + hLock * 4.5), 0);

      const headHex = red ? MISS_HEX : (hLock > 0.45 ? GOLD_HEX : HALO_HEX);
      g.crownArcMat.emissive.setHex(headHex);
      g.crownArcMat.emissiveIntensity = (0.72 + hLock * 1.1 + kick * 0.25) * fade;
      g.crownArcMat.opacity = fade;
      g.crownSideMat.color.setHex(red ? MISS_HEX : (hLock > 0.45 ? GOLD_SEC : HALO_HEX));
      g.crownSideMat.opacity = (0.72 + hLock * 0.28) * fade;

      const cu = g.crownCoreMat.uniforms;
      cu.uTime.value = time;
      cu.uBeat.value = kick;
      cu.uCharge.value = 0.35 + hLock * 0.65;
      cu.uLock.value = red ? 0 : hLock;
      cu.uAlpha.value = fade;
      cu.uColA.value.setHex(red ? MISS_HEX : HALO_HEX);
      cu.uColB.value.setHex(red ? 0xff7090 : 0xffffff);

      // Sculpted Liquid-Jewel Hand Beacons + Precision Tightening Corner Brackets
      const updateHand = (rig, pt, lockVal, sign) => {
        rig.grp.position.set(pt.dx, REF_EYE_H + pt.dy, FRONT_Z + 0.044);
        rig.grp.scale.setScalar((1 + lockVal * 0.15 + kick * 0.035) * jewelFadeS);
        rig.core.rotation.set(time * 1.4, time * (2.4 + lockVal * 5.0) * sign, Math.sin(time * 2.0) * 0.18);
        const gemScale = 0.96 + lockVal * 0.26 + 0.05 * Math.sin(time * 5.5);
        rig.core.scale.set(0.92 * gemScale, 1.08 * gemScale, 0.76 * gemScale);

        const bu = rig.coreMat.uniforms;
        bu.uTime.value = time;
        bu.uBeat.value = kick;
        bu.uCharge.value = 0.25 + lockVal * 0.75;
        bu.uLock.value = red ? 0 : lockVal;
        bu.uAlpha.value = fade;
        bu.uColA.value.setHex(red ? MISS_HEX : rig.baseHex);
        bu.uColB.value.setHex(red ? 0xff6b8b : rig.secHex);

        // Corner brackets cinch tightly around the crystal as your hand locks in!
        const spread = 0.096 - lockVal * 0.022 + 0.005 * Math.sin(time * 4.8);
        for (const b of rig.brackets) {
          b.mesh.position.set(b.sx * spread, b.sy * spread, 0.012);
        }
        if (red) _col.setHex(MISS_HEX);
        else _col.setHex(rig.baseHex).lerp(_goldCol, Math.min(1, lockVal * 1.25));
        rig.bracketMat.color.copy(_col);
        rig.bracketMat.opacity = (0.64 + lockVal * 0.36) * fade;
      };
      updateHand(g.leftRig, pose.left, locks.left, 1);
      updateHand(g.rightRig, pose.right, locks.right, -1);

      // Anchor bottom-center flush on real floorY!
      g.root.position.set(eyeX, floorY, z);
      g.root.scale.setScalar(totalScale);
      g.root.visible = true;
    },

    // World-space target coordinates & forgiving catch radii auto-scaled to the player's height
    targets(poseKey, eyeX, eyeY, floorY, z, outH, outL, outR) {
      const p = POSES[poseKey] ?? POSES.victory;
      const s = bodyScale(eyeY, floorY);
      const baseEyeY = floorY + REF_EYE_H * s;
      outH.set(eyeX + p.head.dx * s, baseEyeY + p.head.dy * s, z);
      outL.set(eyeX + p.left.dx * s, baseEyeY + p.left.dy * s, z);
      outR.set(eyeX + p.right.dx * s, baseEyeY + p.right.dy * s, z);
      _tInfo.pose = p;
      _tInfo.scale = s;
      _tInfo.headR = Math.max(0.24, p.headR * s);
      _tInfo.handR = Math.max(0.28, p.handR * s);
      _tInfo.haloOffY = 0.22 * s;
      return _tInfo;
    },

    counts() { return used; },

    dispose() {
      for (const g of gates) {
        g.root.removeFromParent();
        g.wallMat.dispose();
        g.innerRimMat.dispose();
        g.outerTrimMat.dispose();
        g.frameMat.dispose();
        g.plinthMat.dispose();
        g.sillMat.dispose();
        g.finMatL.dispose();
        g.finMatR.dispose();
        g.titleMat.dispose();
        g.crownArcMat.dispose();
        g.crownCoreMat.dispose();
        g.crownSideMat.dispose();
        for (const r of [g.leftRig, g.rightRig]) {
          r.coreMat.dispose();
          r.bracketMat.dispose();
        }
      }
      for (const k in poseGeos) {
        poseGeos[k].wallGeo.dispose();
        poseGeos[k].innerTubeGeo.dispose();
        titleTexNormal[k].dispose();
        titleTexGold[k].dispose();
      }
      titaniumFrameGeo.dispose();
      stagePlinthGeo.dispose();
      sideFinGeo.dispose();
      outerTrimGeo.dispose();
      floorSillGeo.dispose();
      titlePlaneGeo.dispose();
      crownArcGeo.dispose();
      crownGemGeo.dispose();
      crownSideGemGeo.dispose();
      handGemGeo.dispose();
      bracketGeo.dispose();
      if (ownsStudio) studio.dispose();
    },
  };
}
