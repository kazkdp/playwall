// Zero-allocation WebXR 25-joint hand telemetry + desktop pointer hand proxy for Bead Wall.
// - Reads all available tracked hand joints from PlayWall's IWSDK hand adapter
//   (`world.input.xr.visualAdapters.hand[side].jointTransforms` + optional `jointRadii`),
//   transforming into wall-local coordinates with snug kid-sized fallback radii
//   (0.009 m for fingers, 0.028 m for palm/wrist).
// - Gracefully falls back to PlayWall's `hands[i].shape` / `touches[i]` when full
//   25-joint buffers aren't present (controllers, IWER, or desktop preview).
// - Computes smoothed hand velocity, curl with hysteresis (fistOn > 0.68, fistOff < 0.45),
//   fist-to-open palm snap impulse, 150 ms tracking-loss grace, and two-hand clap detection.

import { Matrix4, Vector3 } from '@iwsdk/core';

export const MAX_JOINTS = 25;
const FIST_ON = 0.68;
const FIST_OFF = 0.45;
const LOSS_GRACE = 0.15; // 150 ms tracking-loss grace so brief occlusion never drops a scoop
const FINGER_FALLBACK_R = 0.009;
const PALM_FALLBACK_R = 0.028;

// Ordered canonical WebXR joint list so joint indices stay stable across frames
const CANONICAL_JOINTS = [
  'wrist',
  'thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip',
  'index-finger-metacarpal', 'index-finger-phalanx-proximal', 'index-finger-phalanx-intermediate', 'index-finger-phalanx-distal', 'index-finger-tip',
  'middle-finger-metacarpal', 'middle-finger-phalanx-proximal', 'middle-finger-phalanx-intermediate', 'middle-finger-phalanx-distal', 'middle-finger-tip',
  'ring-finger-metacarpal', 'ring-finger-phalanx-proximal', 'ring-finger-phalanx-intermediate', 'ring-finger-phalanx-distal', 'ring-finger-tip',
  'pinky-finger-metacarpal', 'pinky-finger-phalanx-proximal', 'pinky-finger-phalanx-intermediate', 'pinky-finger-phalanx-distal', 'pinky-finger-tip',
];

const TIP_JOINTS = new Set([
  'thumb-tip', 'index-finger-tip', 'middle-finger-tip', 'ring-finger-tip', 'pinky-finger-tip',
]);

function defaultRadiusFor(name) {
  if (!name) return FINGER_FALLBACK_R;
  if (name === 'wrist' || name.includes('metacarpal')) return PALM_FALLBACK_R;
  if (name.includes('proximal')) return 0.011;
  return FINGER_FALLBACK_R;
}

function makeHandSlot(side, index) {
  const jointRadius = new Float32Array(MAX_JOINTS);
  for (let i = 0; i < MAX_JOINTS; i++) {
    jointRadius[i] = defaultRadiusFor(CANONICAL_JOINTS[i]);
  }
  return {
    side,
    index,
    tracked: false,          // currently receiving live pose
    active: false,           // tracked OR inside 150 ms loss grace
    lostTimer: 1,            // seconds since last tracked frame
    isBareHand: false,
    jointCount: 0,
    jointPos: new Float32Array(MAX_JOINTS * 3), // wall-local x,y,z per joint
    jointRadius,
    // Palm & index tip in wall-local coordinates
    palmX: 0, palmY: 0, palmZ: 0.6,
    prevPalmX: 0, prevPalmY: 0, prevPalmZ: 0.6,
    hasPrev: false,
    tipX: 0, tipY: 0, tipZ: 0.6,
    normalX: 0, normalY: 0, normalZ: -1,
    // Smoothed velocity
    vx: 0, vy: 0, vz: 0,
    speed: 0,
    // Curl & gesture hysteresis
    curl: 0,
    prevCurl: 0,
    isFist: false,
    justClosedFist: false,
    justOpenedFist: false,
    snappedOpen: false,       // fast fist -> wide-open palm snap (Mode 3 ripple)
    fistHoldTime: 0,
    // Mode 1/2 interaction metrics updated by sim
    inWall: false,
    dipTimer: 0,
    insideDensity: 0,         // 0..1 how many beads are around this hand for HRTF audio
    scoopedCount: 0,
    coatedCount: 0,
    // Audio & depth-occlusion world-space palm + 5-fingertip centroid
    worldPalmX: 0, worldPalmY: 1.2, worldPalmZ: 0.5,
    worldTipX: 0, worldTipY: 1.25, worldTipZ: 0.46,
  };
}

export function createHandTracker(world = null) {
  const slots = [makeHandSlot('left', 0), makeHandSlot('right', 1)];
  const desktopSlot = makeHandSlot('desktop', 2);

  // Pre-allocated scratch math objects (zero per-frame allocations)
  const _gripToWall = new Matrix4();
  const _v = new Vector3();
  const _n = new Vector3();
  const _tip = new Vector3();
  const _w = new Vector3();
  const _right = new Vector3();
  const _up = new Vector3();

  // Clap detection state
  let prevPalmDist = 1.0;
  let clapCooldown = 0;

  // Desktop pointer state injected from game.js
  const pointerState = {
    active: false,
    down: false,
    fist: false,
    x: 0,
    y: 0,
    z: 0.14,
  };

  function getHandAdapter(side) {
    const xr = world?.input?.xr ?? world?.input;
    return xr?.visualAdapters?.hand?.[side] ?? xr?.visualAdapters?.[side]?.value ?? null;
  }

  function getGripObject(side) {
    return world?.player?.gripSpaces?.[side] ?? null;
  }

  function writeSyntheticJoints(slot, px, py, pz, tx, ty, tz, wx, wy, wz, nx, ny, nz, curl) {
    // Build a clean 9-joint surrogate hand (wrist, palm, thumb+4 fingertips, 2 knuckles)
    // when full 25 WebXR joint transforms are unavailable (controllers / desktop / mock).
    const jp = slot.jointPos;
    const jr = slot.jointRadius;

    // Derive an orthonormal frame from palm normal & wrist->tip direction
    _up.set(tx - wx, ty - wy, tz - wz);
    if (_up.lengthSq() < 1e-5) _up.set(0, 1, 0);
    else _up.normalize();
    _n.set(nx, ny, nz);
    if (_n.lengthSq() < 1e-5) _n.set(0, 0, -1);
    else _n.normalize();
    _right.crossVectors(_up, _n);
    if (_right.lengthSq() < 1e-5) _right.set(1, 0, 0);
    else _right.normalize();

    const spread = (1 - curl * 0.65);
    const reach = 0.075 * (1 - curl * 0.45);
    const sideSign = slot.side === 'left' ? -1 : 1;

    // 0: wrist
    jp[0] = wx; jp[1] = wy; jp[2] = wz; jr[0] = PALM_FALLBACK_R * 0.9;
    // 1: palm center
    jp[3] = px; jp[4] = py; jp[5] = pz; jr[1] = PALM_FALLBACK_R;

    // 2..6: 5 finger tips fanned across the palm
    const fanAngles = [-0.62, -0.26, 0.0, 0.25, 0.48];
    const fanLengths = [0.76, 1.0, 1.08, 0.98, 0.80];
    for (let f = 0; f < 5; f++) {
      const idx = (2 + f) * 3;
      const lat = fanAngles[f] * 0.068 * spread * sideSign;
      const fwd = reach * fanLengths[f];
      const curlPush = curl * 0.025;
      jp[idx] = px + _right.x * lat + _up.x * fwd + _n.x * curlPush;
      jp[idx + 1] = py + _right.y * lat + _up.y * fwd + _n.y * curlPush;
      jp[idx + 2] = pz + _right.z * lat + _up.z * fwd + _n.z * curlPush;
      jr[2 + f] = FINGER_FALLBACK_R;
    }

    // 7..11: mid-finger knuckles for smooth Magic Dip coating even without 25 joints
    for (let f = 0; f < 5; f++) {
      const tipIdx = (2 + f) * 3;
      const kIdx = (7 + f) * 3;
      jp[kIdx] = (px + jp[tipIdx]) * 0.5;
      jp[kIdx + 1] = (py + jp[tipIdx + 1]) * 0.5;
      jp[kIdx + 2] = (pz + jp[tipIdx + 2]) * 0.5;
      jr[7 + f] = 0.011;
    }

    slot.jointCount = 12;
  }

  function updateOneXRHand(slot, handData, touchData, toWall, toWorld, dt) {
    slot.justClosedFist = false;
    slot.justOpenedFist = false;
    slot.snappedOpen = false;

    if (!handData) {
      slot.tracked = false;
      slot.lostTimer += dt;
      if (slot.lostTimer <= LOSS_GRACE && slot.active) {
        // Hold last pose smoothly during 150 ms occlusion grace; decay velocity gently
        const decay = Math.exp(-10 * dt);
        slot.vx *= decay;
        slot.vy *= decay;
        slot.vz *= decay;
        slot.speed = Math.hypot(slot.vx, slot.vy, slot.vz);
        return;
      }
      slot.active = false;
      slot.hasPrev = false;
      slot.vx = slot.vy = slot.vz = slot.speed = 0;
      slot.dipTimer = 0;
      slot.insideDensity = 0;
      if (slot.isFist) {
        slot.isFist = false;
        slot.justOpenedFist = true;
      }
      return;
    }

    slot.tracked = true;
    slot.active = true;
    slot.lostTimer = 0;
    slot.isBareHand = !!handData.hand;

    // 1. Read palm, tip, wrist, normal, and raw curl from PlayWall's `hand.shape`
    const shape = handData.shape;
    let px = shape?.palm ? shape.palm.x : handData.x;
    let py = shape?.palm ? shape.palm.y : handData.y;
    let pz = shape?.palm ? shape.palm.z : handData.z;

    let tx = touchData ? touchData.x : (shape?.tip ? shape.tip.x : px);
    let ty = touchData ? touchData.y : (shape?.tip ? shape.tip.y : py);
    let tz = touchData ? touchData.d : (shape?.tip ? shape.tip.z : pz);

    const wx = shape?.wrist ? shape.wrist.x : px;
    const wy = shape?.wrist ? shape.wrist.y : py - 0.07;
    const wz = shape?.wrist ? shape.wrist.z : pz + 0.03;

    const nx = shape?.normal ? shape.normal.x : 0;
    const ny = shape?.normal ? shape.normal.y : 0;
    const nz = shape?.normal ? shape.normal.z : -1;

    // 2. Try reading all 25 WebXR joints directly from IWSDK's hand adapter
    let filledFullJoints = false;
    let tipSumX = 0, tipSumY = 0, tipSumZ = 0, tipHits = 0;
    const adapter = handData.hand ? getHandAdapter(slot.side) : null;
    const grip = handData.hand ? getGripObject(slot.side) : null;
    const transforms = adapter?.jointTransforms;
    const spaces = adapter?.jointSpaces;
    const radii = adapter?.jointRadii;

    if (transforms && spaces?.length && grip) {
      grip.updateWorldMatrix(true, false);
      _gripToWall.multiplyMatrices(toWall, grip.matrixWorld);
      const jp = slot.jointPos;
      const jr = slot.jointRadius;
      const count = Math.min(MAX_JOINTS, spaces.length);
      let indexTipFound = false;

      for (let i = 0; i < count; i++) {
        const off = i * 16;
        _v.set(transforms[off + 12], transforms[off + 13], transforms[off + 14]).applyMatrix4(_gripToWall);
        const j3 = i * 3;
        jp[j3] = _v.x;
        jp[j3 + 1] = _v.y;
        jp[j3 + 2] = _v.z;

        const jName = spaces[i]?.jointName ?? '';
        const rawR = radii && radii[i] > 0.002 && radii[i] < 0.06 ? radii[i] : defaultRadiusFor(jName);
        jr[i] = rawR;

        if (TIP_JOINTS.has(jName)) {
          tipSumX += _v.x; tipSumY += _v.y; tipSumZ += _v.z;
          tipHits++;
          if (jName === 'index-finger-tip') {
            tx = _v.x; ty = _v.y; tz = _v.z;
            indexTipFound = true;
          }
        }
      }
      slot.jointCount = count;
      filledFullJoints = count > 0;
      if (!indexTipFound && touchData) {
        tx = touchData.x; ty = touchData.y; tz = touchData.d;
      }
    }

    if (!filledFullJoints) {
      writeSyntheticJoints(slot, px, py, pz, tx, ty, tz, wx, wy, wz, nx, ny, nz, slot.curl);
      // Synthetic tips live at indices 2..6
      const jp = slot.jointPos;
      for (let f = 2; f < 7; f++) {
        tipSumX += jp[f * 3]; tipSumY += jp[f * 3 + 1]; tipSumZ += jp[f * 3 + 2];
        tipHits++;
      }
    }

    // 3. Smoothed palm velocity (exponential low-pass to prevent jitter)
    if (slot.hasPrev && dt > 1e-4) {
      const ivx = (px - slot.prevPalmX) / dt;
      const ivy = (py - slot.prevPalmY) / dt;
      const ivz = (pz - slot.prevPalmZ) / dt;
      const alpha = 1 - Math.exp(-dt * 18);
      slot.vx += (ivx - slot.vx) * alpha;
      slot.vy += (ivy - slot.vy) * alpha;
      slot.vz += (ivz - slot.vz) * alpha;
      slot.speed = Math.hypot(slot.vx, slot.vy, slot.vz);
    } else {
      slot.vx = slot.vy = slot.vz = slot.speed = 0;
      slot.hasPrev = true;
    }
    slot.prevPalmX = px;
    slot.prevPalmY = py;
    slot.prevPalmZ = pz;

    slot.palmX = px;
    slot.palmY = py;
    slot.palmZ = pz;
    slot.tipX = tx;
    slot.tipY = ty;
    slot.tipZ = tz;
    slot.normalX = nx;
    slot.normalY = ny;
    slot.normalZ = nz;

    // World-space palm & 5-fingertip centroid for HRTF PannerNode + two-sphere depth exclusion
    _w.set(px, py, pz).applyMatrix4(toWorld);
    slot.worldPalmX = _w.x;
    slot.worldPalmY = _w.y;
    slot.worldPalmZ = _w.z;

    if (tipHits > 0) {
      _w.set(tipSumX / tipHits, tipSumY / tipHits, tipSumZ / tipHits).applyMatrix4(toWorld);
    } else {
      _w.set(tx, ty, tz).applyMatrix4(toWorld);
    }
    slot.worldTipX = _w.x;
    slot.worldTipY = _w.y;
    slot.worldTipZ = _w.z;

    // 4. Smoothed curl + fist hysteresis (fistOn > 0.68, fistOff < 0.45)
    const rawCurl = shape ? (shape.curl ?? 0) : (handData.active ? 0.92 : 0.08);
    slot.prevCurl = slot.curl;
    const curlAlpha = 1 - Math.exp(-dt * 20);
    slot.curl += (rawCurl - slot.curl) * curlAlpha;
    const curlDropRate = dt > 1e-4 ? (slot.prevCurl - slot.curl) / dt : 0;

    if (!slot.isFist && slot.curl > FIST_ON) {
      slot.isFist = true;
      slot.justClosedFist = true;
      slot.fistHoldTime = 0;
    } else if (slot.isFist) {
      slot.fistHoldTime += dt;
      if (slot.curl < FIST_OFF) {
        slot.isFist = false;
        slot.justOpenedFist = true;
        // Fast transition from held fist to wide open palm triggers Mode 3 ripple!
        if (slot.fistHoldTime > 0.08 && curlDropRate > 1.2) {
          slot.snappedOpen = true;
        }
      }
    }
  }

  function updateDesktopHand(toWorld, dt) {
    const slot = desktopSlot;
    slot.justClosedFist = false;
    slot.justOpenedFist = false;
    slot.snappedOpen = false;

    if (!pointerState.active) {
      slot.tracked = false;
      slot.active = false;
      slot.hasPrev = false;
      slot.vx = slot.vy = slot.vz = slot.speed = 0;
      slot.dipTimer = 0;
      slot.insideDensity = 0;
      if (slot.isFist) {
        slot.isFist = false;
        slot.justOpenedFist = true;
      }
      return;
    }

    slot.tracked = true;
    slot.active = true;
    slot.isBareHand = true;
    slot.lostTimer = 0;

    const px = pointerState.x;
    const py = pointerState.y;
    const pz = pointerState.z;

    if (slot.hasPrev && dt > 1e-4) {
      const ivx = (px - slot.prevPalmX) / dt;
      const ivy = (py - slot.prevPalmY) / dt;
      const ivz = (pz - slot.prevPalmZ) / dt;
      const alpha = 1 - Math.exp(-dt * 16);
      slot.vx += (ivx - slot.vx) * alpha;
      slot.vy += (ivy - slot.vy) * alpha;
      slot.vz += (ivz - slot.vz) * alpha;
      slot.speed = Math.hypot(slot.vx, slot.vy, slot.vz);
    } else {
      slot.vx = slot.vy = slot.vz = slot.speed = 0;
      slot.hasPrev = true;
    }
    slot.prevPalmX = px;
    slot.prevPalmY = py;
    slot.prevPalmZ = pz;
    slot.palmX = px;
    slot.palmY = py;
    slot.palmZ = pz;
    slot.tipX = px;
    slot.tipY = py + 0.04;
    slot.tipZ = pz - 0.01;
    slot.normalX = 0;
    slot.normalY = 0.35;
    slot.normalZ = -0.94;

    const targetCurl = pointerState.fist ? 0.95 : 0.1;
    slot.prevCurl = slot.curl;
    slot.curl += (targetCurl - slot.curl) * (1 - Math.exp(-dt * 24));

    if (!slot.isFist && slot.curl > FIST_ON) {
      slot.isFist = true;
      slot.justClosedFist = true;
      slot.fistHoldTime = 0;
    } else if (slot.isFist) {
      slot.fistHoldTime += dt;
      if (slot.curl < FIST_OFF) {
        slot.isFist = false;
        slot.justOpenedFist = true;
        slot.snappedOpen = true;
      }
    }

    writeSyntheticJoints(
      slot, px, py, pz, slot.tipX, slot.tipY, slot.tipZ,
      px, py - 0.07, pz + 0.03,
      slot.normalX, slot.normalY, slot.normalZ, slot.curl,
    );

    _w.set(px, py, pz).applyMatrix4(toWorld);
    slot.worldPalmX = _w.x;
    slot.worldPalmY = _w.y;
    slot.worldPalmZ = _w.z;
    _w.set(slot.tipX, slot.tipY, slot.tipZ).applyMatrix4(toWorld);
    slot.worldTipX = _w.x;
    slot.worldTipY = _w.y;
    slot.worldTipZ = _w.z;
  }

  return {
    slots,
    desktopSlot,
    pointerState,
    clapped: false,

    update(dt, touches, hands, toWall, toWorld) {
      clapCooldown = Math.max(0, clapCooldown - dt);
      this.clapped = false;

      let leftH = null, rightH = null;
      for (let i = 0; i < hands.length; i++) {
        if (hands[i].id === 'left') leftH = hands[i];
        else if (hands[i].id === 'right') rightH = hands[i];
      }
      let leftT = null, rightT = null;
      for (let i = 0; i < touches.length; i++) {
        if (touches[i].id === 'left') leftT = touches[i];
        else if (touches[i].id === 'right') rightT = touches[i];
      }

      updateOneXRHand(slots[0], leftH, leftT, toWall, toWorld, dt);
      updateOneXRHand(slots[1], rightH, rightT, toWall, toWorld, dt);
      updateDesktopHand(toWorld, dt);

      // Two-hand clap detection (for Mode 2 burst)
      if (slots[0].tracked && slots[1].tracked) {
        const dist = Math.hypot(
          slots[0].palmX - slots[1].palmX,
          slots[0].palmY - slots[1].palmY,
          slots[0].palmZ - slots[1].palmZ,
        );
        const closingRate = dt > 1e-4 ? (prevPalmDist - dist) / dt : 0;
        if (dist < 0.145 && closingRate > 0.75 && clapCooldown <= 0) {
          this.clapped = true;
          clapCooldown = 0.45;
        }
        prevPalmDist = dist;
      } else {
        prevPalmDist = 1.0;
      }
    },
  };
}
