// Beat Flow's Neon Glass Pose Gates (true hollow body-sized cutouts):
//   - Auto-scales every gate & target reach from the player's real standing eye
//     height above floorY (so a 6-year-old and an adult both fit comfortably
//     inside the cutout with zero manual height menus!).
//   - Pre-bakes all 5 poses (Victory Y, Airplane T-Pose, Superhero Squat, Disco
//     Lean Left/Right) with a REAL hollow humanoid cutout punched cleanly
//     through the frosted cyan-to-magenta glass wall (destination-out), luminous
//     neon cutout rim, etched side equalizer bars, floating Head Halo, and L/R
//     hand target rings.
//   - Live ShaderMaterial (window-clipped, GLOW blending, zero transmission)
//     ignites Head/L/R rings blazing white-gold early on alignment, and flashes
//     vivid coral-red (uMiss) + wobbles (uWob) if you bump the frame.
//   - Reusable 2-gate pool, zero per-frame heap allocations, clean dispose().
import { GLOW } from './clip.js';
import {
  Mesh, PlaneGeometry, ShaderMaterial, DoubleSide, Vector2,
} from '@iwsdk/core';
import { canvasTex } from '../kit.js';

export const REF_EYE_H = 1.45;     // reference standing eye height above floor (m)
const GATE_W = 1.50;               // gate width at bodyScale = 1.0 (m)
const GATE_TOP_OFF = 0.33;         // headroom above calibrated eye at bodyScale = 1.0 (m)
const GATE_H = REF_EYE_H + GATE_TOP_OFF; // 1.78 m total (bottom flush on real floor!)

// Automatic player-size multiplier from live calibrated upright eye height above floorY
export function bodyScale(eyeY, floorY) {
  const h = Number.isFinite(eyeY - floorY) ? eyeY - floorY : REF_EYE_H;
  return Math.max(0.62, Math.min(1.26, h / REF_EYE_H));
}

// Reference coordinates (m) relative to calibrated upright (eye.x, eye.y) at bodyScale = 1.0;
// scaled proportionally by bodyScale so kids never have to over-reach!
const POSES = {
  victory: {
    id: 'victory',
    label: 'VICTORY!',
    head: { dx: 0.0, dy: 0.0 },
    left: { dx: -0.44, dy: 0.14 },
    right: { dx: 0.44, dy: 0.14 },
    headR: 0.28,
    handR: 0.30,
  },
  tpose: {
    id: 'tpose',
    label: 'AIRPLANE!',
    head: { dx: 0.0, dy: 0.0 },
    left: { dx: -0.50, dy: -0.20 },
    right: { dx: 0.50, dy: -0.20 },
    headR: 0.28,
    handR: 0.30,
  },
  squat: {
    id: 'squat',
    label: 'SQUAT!',
    head: { dx: 0.0, dy: -0.24 },
    left: { dx: -0.38, dy: -0.44 },
    right: { dx: 0.38, dy: -0.44 },
    headR: 0.28,
    handR: 0.32,
  },
  leanL: {
    id: 'leanL',
    label: 'LEAN LEFT!',
    head: { dx: -0.18, dy: -0.05 },
    left: { dx: -0.48, dy: -0.22 },
    right: { dx: -0.02, dy: 0.14 },
    headR: 0.30,
    handR: 0.32,
  },
  leanR: {
    id: 'leanR',
    label: 'LEAN RIGHT!',
    head: { dx: 0.18, dy: -0.05 },
    left: { dx: 0.02, dy: 0.14 },
    right: { dx: 0.48, dy: -0.22 },
    headR: 0.30,
    handR: 0.32,
  },
};

// Exact 1-to-1 reference offset -> UV [0..1] (scale-invariant because GATE_W & GATE_H both scale by bodyScale!)
function poseUV(dx, dy, out) {
  return out.set(0.5 + dx / GATE_W, 1.0 - (GATE_TOP_OFF - dy) / GATE_H);
}
// Exact 1-to-1 reference offset -> 512x512 canvas pixel (y=0 top)
function toPx(dx, dy, W, H) {
  return [(0.5 + dx / GATE_W) * W, ((GATE_TOP_OFF - dy) / GATE_H) * H];
}

// Trace one seamless closed humanoid body cutout path (clockwise in canvas Y-down coords)
function traceCutoutPath(g, pose, w, h, pad) {
  const [hx, hy] = toPx(pose.head.dx, pose.head.dy, w, h);
  const [lx, ly] = toPx(pose.left.dx, pose.left.dy, w, h);
  const [rx, ry] = toPx(pose.right.dx, pose.right.dy, w, h);

  const headR = 32;
  const armW = 20; // half-thickness of arm cutout tunnel (40px wide channel)
  const shY = hy + 46;
  const shL = hx - 42, shR = hx + 42;
  const hipX = hx * 0.72 + (w * 0.5) * 0.28;
  const hipY = Math.min(h - 155, shY + 126);
  const crotchY = hipY + 42;
  const footY = h - pad - 10;
  const footSpread = pose.id === 'squat' ? 84 : 62;
  const footL = hipX - footSpread, footR = hipX + footSpread;
  const legOutL = pose.id === 'squat' ? hipX - 88 : hipX - 52;
  const legOutR = pose.id === 'squat' ? hipX + 88 : hipX + 52;

  // Unit vectors & upward/downward normals for left and right arms
  const dlx = lx - shL, dly = ly - shY, lLen = Math.hypot(dlx, dly) || 1;
  const ulx = dlx / lLen, uly = dly / lLen;
  // Left arm points left (ulx < 0): upward normal = (-uly, ulx) -> negative Y (up)
  let tLx = -uly, tLy = ulx;
  if (tLy > 0) { tLx = -tLx; tLy = -tLy; }
  const bLx = -tLx, bLy = -tLy;

  const drx = rx - shR, dry = ry - shY, rLen = Math.hypot(drx, dry) || 1;
  const urx = drx / rLen, ury = dry / rLen;
  // Right arm points right (urx > 0): upward normal = (ury, -urx) -> negative Y (up)
  let tRx = ury, tRy = -urx;
  if (tRy > 0) { tRx = -tRx; tRy = -tRy; }
  const bRx = -tRx, bRy = -tRy;

  const lAngB = Math.atan2(bLy, bLx);
  const rAngT = Math.atan2(tRy, tRx);

  g.beginPath();
  // Left foot -> up outer left leg -> left hip -> left armpit
  g.moveTo(footL - 18, footY);
  g.quadraticCurveTo(legOutL, (hipY + footY) * 0.52, hipX - 44, hipY);
  g.quadraticCurveTo(hipX - 46, (shY + hipY) * 0.5, shL - 4, shY + 24);
  // Out along bottom of left arm -> around left hand -> back along top of left arm
  g.lineTo(lx + bLx * armW, ly + bLy * armW);
  g.arc(lx, ly, armW, lAngB, lAngB + Math.PI, false);
  g.lineTo(hx - 22, shY - 8);
  // Up and clockwise over the rounded head cutout
  g.arc(hx, hy, headR, Math.PI * 0.72, Math.PI * 0.28, false);
  // Right shoulder -> out along top of right arm -> around right hand -> back to right armpit
  g.lineTo(hx + 22, shY - 8);
  g.lineTo(rx + tRx * armW, ry + tRy * armW);
  g.arc(rx, ry, armW, rAngT, rAngT + Math.PI, false);
  g.lineTo(shR + 4, shY + 24);
  // Down right waist -> right hip -> outer right leg -> right foot
  g.quadraticCurveTo(hipX + 46, (shY + hipY) * 0.5, hipX + 44, hipY);
  g.quadraticCurveTo(legOutR, (hipY + footY) * 0.52, footR + 18, footY);
  // Inner right foot -> up inner right leg -> crotch arch -> down inner left leg -> close
  g.lineTo(footR - 18, footY);
  g.quadraticCurveTo(hipX + 26, (crotchY + footY) * 0.5, hipX + 12, crotchY);
  g.quadraticCurveTo(hipX, crotchY - 12, hipX - 12, crotchY);
  g.quadraticCurveTo(hipX - 26, (crotchY + footY) * 0.5, footL + 18, footY);
  g.closePath();

  return { hx, hy, lx, ly, rx, ry };
}

// Pre-bake one crisp translucent neon glass frame with a TRUE hollow body cutout
function bakePoseTexture(pose) {
  const S = 512;
  return canvasTex(S, S, (g, w, h) => {
    const pad = 18, rad = 42;

    // 1. Frosted translucent neon glass wall pane (cyan left -> violet -> magenta right)
    const glass = g.createLinearGradient(0, 0, w, h);
    glass.addColorStop(0, 'rgba(0,225,255,0.26)');
    glass.addColorStop(0.5, 'rgba(135,82,255,0.20)');
    glass.addColorStop(1, 'rgba(255,43,214,0.27)');
    g.fillStyle = glass;
    g.beginPath(); g.roundRect(pad, pad, w - pad * 2, h - pad * 2, rad); g.fill();

    // Diagonal glass specular reflection band
    const sheen = g.createLinearGradient(pad, pad, w * 0.85, h * 0.72);
    sheen.addColorStop(0, 'rgba(255,255,255,0.20)');
    sheen.addColorStop(0.32, 'rgba(255,255,255,0.04)');
    sheen.addColorStop(0.65, 'rgba(0,240,255,0.06)');
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = sheen;
    g.beginPath(); g.roundRect(pad + 6, pad + 6, w - pad * 2 - 12, h - pad * 2 - 12, rad - 4); g.fill();

    // Etched audio equalizer bars in the frosted glass panels beside the body
    const eqHeights = [12, 26, 40, 56, 34, 48, 22, 14];
    const eqY = h * 0.60;
    for (let i = 0; i < eqHeights.length; i++) {
      const eh = eqHeights[i];
      g.fillStyle = 'rgba(0,240,255,0.52)';
      g.fillRect(36 + i * 11, eqY - eh * 0.5, 5, eh);
      g.fillStyle = 'rgba(255,43,214,0.52)';
      g.fillRect(w - 41 - i * 11, eqY - eh * 0.5, 5, eh);
    }

    // 2. PUNCH THE REAL HOLLOW BODY CUTOUT right through the frosted glass pane!
    g.save();
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = '#000000';
    const pts = traceCutoutPath(g, pose, w, h, pad);
    g.fill();
    g.restore();

    // 3. Outer rounded neon glass frame rim (cyan -> violet -> magenta + crisp white hairline)
    const borderGrad = g.createLinearGradient(0, 0, w, 0);
    borderGrad.addColorStop(0, '#00f0ff');
    borderGrad.addColorStop(0.5, '#b66bff');
    borderGrad.addColorStop(1, '#ff2bd6');

    g.lineJoin = 'round'; g.lineCap = 'round';
    g.strokeStyle = borderGrad; g.lineWidth = 18; g.globalAlpha = 0.30;
    g.beginPath(); g.roundRect(pad, pad, w - pad * 2, h - pad * 2, rad); g.stroke();
    g.lineWidth = 7; g.globalAlpha = 0.96;
    g.beginPath(); g.roundRect(pad, pad, w - pad * 2, h - pad * 2, rad); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.82)'; g.lineWidth = 2.2; g.globalAlpha = 1;
    g.beginPath(); g.roundRect(pad + 6, pad + 6, w - pad * 2 - 12, h - pad * 2 - 12, rad - 4); g.stroke();

    // 4. Luminous neon cutout contour tracing the exact rim of the hollow body hole!
    g.strokeStyle = borderGrad; g.lineWidth = 18; g.globalAlpha = 0.30;
    traceCutoutPath(g, pose, w, h, pad); g.stroke();
    g.strokeStyle = borderGrad; g.lineWidth = 7; g.globalAlpha = 0.98;
    traceCutoutPath(g, pose, w, h, pad); g.stroke();
    g.strokeStyle = '#ffffff'; g.lineWidth = 2.4; g.globalAlpha = 0.88;
    traceCutoutPath(g, pose, w, h, pad); g.stroke();

    // 5. Floating Head Halo oval above the hollow head cutout
    const { hx, hy, lx, ly, rx, ry } = pts;
    const haloY = Math.max(pad + 24, hy - 44);
    g.globalAlpha = 1;
    g.strokeStyle = 'rgba(180,245,255,0.48)'; g.lineWidth = 10;
    g.beginPath(); g.ellipse(hx, haloY, 34, 9, 0, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = '#ffffff'; g.lineWidth = 3.5;
    g.beginPath(); g.ellipse(hx, haloY, 34, 9, 0, 0, Math.PI * 2); g.stroke();

    // 6. Glowing Cyan L and Magenta R target rings at the hand cutout ends
    const drawTarget = (tx, ty, label, color) => {
      g.strokeStyle = color; g.lineWidth = 12; g.globalAlpha = 0.34;
      g.beginPath(); g.arc(tx, ty, 36, 0, Math.PI * 2); g.stroke();
      g.lineWidth = 5; g.globalAlpha = 0.98;
      g.beginPath(); g.arc(tx, ty, 36, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.globalAlpha = 0.85;
      g.beginPath(); g.arc(tx, ty, 29, 0, Math.PI * 2); g.stroke();
      g.globalAlpha = 1;
      g.font = '900 32px system-ui, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#ffffff';
      g.fillText(label, tx, ty + 2);
    };
    drawTarget(lx, ly, 'L', '#00f0ff');
    drawTarget(rx, ry, 'R', '#ff2bd6');
  });
}

const VERT = `
  uniform float uWob;
  uniform float uT;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 p = position;
    if (uWob > 0.005) {
      p.x += sin(uv.y * 9.0 + uT * 28.0) * 0.055 * uWob;
      p.z += cos(uv.x * 8.0 + uT * 24.0) * 0.045 * uWob;
    }
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const FRAG = `
  uniform sampler2D uMap;
  uniform float uT, uKick, uFade, uReady, uMiss;
  uniform float uHead, uLeft, uRight;
  uniform vec2 uHeadUV, uLeftUV, uRightUV;
  varying vec2 vUv;

  void main() {
    vec4 tex = texture2D(uMap, vUv);
    vec3 col = tex.rgb * (0.94 + 0.22 * uKick);

    // Distance to rounded-rect glass border for radiant gold Ready or coral-red Miss flash!
    vec2 edgeD = min(vUv, 1.0 - vUv);
    float border = smoothstep(0.09, 0.024, min(edgeD.x, edgeD.y));
    float sweep = 0.55 + 0.45 * sin((vUv.x + vUv.y) * 9.0 - uT * 7.0);
    col += vec3(1.0, 0.84, 0.30) * border * uReady * (0.85 + 0.65 * sweep);

    // Real-time golden-white ignition glow at each individually locked target!
    float hG = exp(-dot(vUv - uHeadUV, vUv - uHeadUV) * 95.0) * uHead;
    float lG = exp(-dot(vUv - uLeftUV, vUv - uLeftUV) * 115.0) * uLeft;
    float rG = exp(-dot(vUv - uRightUV, vUv - uRightUV) * 115.0) * uRight;
    col += vec3(1.0, 0.95, 0.65) * (hG * 1.15 + lG * 1.25 + rG * 1.25);

    // Overall golden lift when all 3 targets lock in together!
    col = mix(col, col + vec3(0.42, 0.32, 0.08) * tex.a, uReady * 0.65);

    // Unmistakable coral-red flash across the frosted glass & cutout rim on a miss!
    if (uMiss > 0.01) {
      vec3 red = vec3(1.0, 0.18, 0.34);
      col = mix(col, red * (1.25 + 0.45 * border), clamp(uMiss * 0.88, 0.0, 1.0));
      col += red * border * uMiss * 0.9;
    }

    float alpha = clamp((tex.a + border * (uReady * 0.35 + uMiss * 0.45) + (hG + lG + rG) * 0.52), 0.0, 1.0) * uFade;
    gl_FragColor = vec4(col * alpha, alpha);
  }
`;

const POOL = 2;

export function createPoseGates(free, clip = m => m) {
  const textures = {}, uvs = {};
  for (const key in POSES) {
    const p = POSES[key];
    textures[key] = bakePoseTexture(p);
    uvs[key] = {
      head: poseUV(p.head.dx, p.head.dy, new Vector2()),
      left: poseUV(p.left.dx, p.left.dy, new Vector2()),
      right: poseUV(p.right.dx, p.right.dy, new Vector2()),
    };
  }

  const geo = new PlaneGeometry(GATE_W, GATE_H, 8, 8);
  const gates = [];
  for (let i = 0; i < POOL; i++) {
    const uniforms = {
      uMap: { value: textures.victory },
      uT: { value: 0 },
      uKick: { value: 0 },
      uFade: { value: 0 },
      uWob: { value: 0 },
      uReady: { value: 0 },
      uMiss: { value: 0 },
      uHead: { value: 0 },
      uLeft: { value: 0 },
      uRight: { value: 0 },
      uHeadUV: { value: new Vector2(0.5, 0.8) },
      uLeftUV: { value: new Vector2(0.2, 0.8) },
      uRightUV: { value: new Vector2(0.8, 0.8) },
    };
    const mat = clip(new ShaderMaterial({
      uniforms,
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      ...GLOW,
      depthWrite: false,
      side: DoubleSide,
      toneMapped: false,
    }));
    const mesh = new Mesh(geo, mat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.renderOrder = 6;
    free.add(mesh);
    gates.push({ mesh, mat, u: uniforms });
  }

  let used = 0;
  const _tInfo = { pose: POSES.victory, scale: 1, headR: 0.28, handR: 0.30, haloOffY: 0.15 };

  return {
    begin() {
      used = 0;
      for (const g of gates) g.mesh.visible = false;
    },
    // Draw one floor-anchored, player-height-scaled Hollow Pose Gate
    draw(poseKey, eyeX, eyeY, floorY, z, emergeScale, fade, kick, time, locks, wob = 0, missFlash = 0) {
      if (used >= POOL || fade <= 0.01) return;
      const pose = POSES[poseKey] ?? POSES.victory;
      const s = bodyScale(eyeY, floorY);
      const totalScale = s * emergeScale;
      const g = gates[used++];
      const u = g.u, pv = uvs[pose.id];
      u.uMap.value = textures[pose.id];
      u.uT.value = time;
      u.uKick.value = kick;
      u.uFade.value = fade;
      u.uWob.value = wob;
      u.uMiss.value = missFlash;
      u.uHead.value = locks.head;
      u.uLeft.value = locks.left;
      u.uRight.value = locks.right;
      u.uReady.value = locks.ready;
      u.uHeadUV.value.copy(pv.head);
      u.uLeftUV.value.copy(pv.left);
      u.uRightUV.value.copy(pv.right);

      // Anchor bottom flush on floorY (so feet stand on the real floor at every player height!)
      const centerY = floorY + (GATE_H * totalScale) * 0.5;
      g.mesh.position.set(eyeX, centerY, z);
      g.mesh.scale.setScalar(totalScale);
      g.mesh.visible = true;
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
      _tInfo.handR = Math.max(0.26, p.handR * s);
      _tInfo.haloOffY = 0.15 * s;
      return _tInfo;
    },
    counts() { return used; },
    dispose() {
      for (const g of gates) { g.mesh.removeFromParent(); g.mat.dispose(); }
      geo.dispose();
      for (const k in textures) textures[k].dispose();
    },
  };
}
