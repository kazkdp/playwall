// See-Through Glass Paint Capsule (wrist/side loader) for Throw!.
// Emerges smoothly from the wall at round start and rides on the player's
// off-hand wrist/palm-back (or floats comfortably at chest-left when only one
// hand is tracked). Holds 5 visible paint balls (3 core capture colours +
// occasional Rainbow Wildcard or 2x Giant) for the player to pluck by hand.
import {
  Group, Mesh, CylinderGeometry, TorusGeometry, SphereGeometry,
  MeshPhysicalMaterial, MeshStandardMaterial, MeshBasicMaterial,
  Vector3, Quaternion, Color, DoubleSide,
} from '@iwsdk/core';
import { pick, easeOutBack, sfx, glowPlane, RAINBOW } from '../kit.js';
import { CORE_COLORS } from './paper-roster.js';

const TUBE_LEN = 0.23;
const TUBE_R = 0.036;
const BALL_R = 0.021;
const SLOTS = 5;

export function createCapsule({ parent, head, startPos }) {
  const root = new Group();
  root.position.copy(startPos ?? new Vector3(0, 0, 0.05));
  root.scale.setScalar(0.001);
  parent.add(root);

  // Clear smoked-glass cylinder body (no `transmission`: avoids extra full-scene WebXR multiview render pass on Quest!)
  const glassMat = new MeshPhysicalMaterial({
    color: 0xdff6ff,
    roughness: 0.08,
    metalness: 0.08,
    transparent: true,
    opacity: 0.26,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    depthWrite: false,
    side: DoubleSide,
  });
  const tubeGeo = new CylinderGeometry(TUBE_R, TUBE_R, TUBE_LEN, 24, 1, true);
  const tube = new Mesh(tubeGeo, glassMat);
  tube.rotation.z = Math.PI / 2; // horizontal along local X
  tube.renderOrder = 6;
  root.add(tube);

  // Dark brushed-metal + neon-rimmed end caps
  const capMat = new MeshStandardMaterial({ color: 0x1c2233, roughness: 0.35, metalness: 0.72 });
  const rimMat = new MeshBasicMaterial({ color: 0x00e5ff, toneMapped: false });
  const capGeo = new CylinderGeometry(TUBE_R * 1.08, TUBE_R * 1.08, 0.014, 24);
  const rimGeo = new TorusGeometry(TUBE_R * 1.06, 0.0032, 10, 28);
  for (const sx of [-1, 1]) {
    const cap = new Mesh(capGeo, capMat);
    cap.rotation.z = Math.PI / 2;
    cap.position.x = sx * (TUBE_LEN * 0.5 + 0.004);
    root.add(cap);

    const rim = new Mesh(rimGeo, rimMat);
    rim.rotation.y = Math.PI / 2;
    rim.position.x = sx * (TUBE_LEN * 0.5 - 0.003);
    root.add(rim);
  }

  // Paint ball slots inside the glass tube
  const slotBallGeo = new SphereGeometry(BALL_R, 18, 12);
  const items = [];
  let specialsEvery = 0;

  function makeSlotItem(idx, color, kind = null) {
    const rainbow = kind === 'rainbow';
    const mat = new MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.32,
      roughness: 0.3,
    });
    const m = new Mesh(slotBallGeo, mat);
    const halo = glowPlane(BALL_R * 3.1, color, 0.20);
    m.add(halo);
    const x = ((idx / (SLOTS - 1)) - 0.5) * (TUBE_LEN - BALL_R * 2.3);
    m.position.set(x, 0, 0);
    m.scale.setScalar(kind === 'giant' ? 1.24 : 1.0);
    root.add(m);
    return { idx, x, col: color, kind, rainbow, m, halo, mat, born: -1, cooldown: 0 };
  }

  // Initial stock: guarantees all 3 core colours are immediately visible & pluckable!
  const initCols = [CORE_COLORS[0], CORE_COLORS[1], CORE_COLORS[2], CORE_COLORS[0], CORE_COLORS[1]];
  for (let i = 0; i < SLOTS; i++) {
    items.push(makeSlotItem(i, initCols[i], i === 4 ? 'rainbow' : null));
  }

  function refillSlot(item, neededColors = CORE_COLORS) {
    specialsEvery++;
    let kind = null;
    if (specialsEvery % 6 === 0) kind = 'rainbow';
    else if (specialsEvery % 9 === 0) kind = 'giant';
    // Keep core colours well-balanced toward what's still flying on the page!
    const pool = neededColors?.length ? neededColors : CORE_COLORS;
    const col = item.idx < 3 ? CORE_COLORS[item.idx] : pick(pool);
    item.col = col;
    item.kind = kind;
    item.rainbow = kind === 'rainbow';
    item.mat.color.setHex(col);
    item.mat.emissive.setHex(col);
    item.halo.material.color.setHex(col);
    item.cooldown = 0.38;
    item.born = age;
  }

  // World/wall-space tracking & emergence from wall
  let age = 0;
  const _targetPos = new Vector3();
  const _targetQuat = new Quaternion();
  const _local = new Vector3();
  const _c = new Color();
  const _up = new Vector3(0, 1, 0);
  const _palm = new Vector3(), _norm = new Vector3(), _look = new Vector3();

  function update(dt, time, offHand) {
    age += dt;
    const emerge = easeOutBack(Math.min(1, age / 0.55));
    root.scale.setScalar(Math.max(0.001, emerge));

    const hp = head();
    if (offHand) {
      if (offHand.shape) {
        // Ride just above the off-hand wrist / back-of-hand so it's steady & effortless to pluck
        const w = offHand.shape.wrist ?? offHand.shape.palm;
        _palm.set(w.x, w.y, w.z);
        _norm.set(offHand.shape.normal.x, offHand.shape.normal.y, offHand.shape.normal.z);
        _targetPos.copy(_palm).addScaledVector(_norm, -0.055);
        _targetPos.y += 0.055;
      } else {
        // Controller off-hand: ride above controller grip
        _targetPos.set(offHand.x, offHand.y + 0.085, offHand.z);
      }
      _look.subVectors(hp, _targetPos);
      _look.y = 0;
      if (_look.lengthSq() > 1e-4) {
        _look.normalize();
        _targetQuat.setFromUnitVectors(new Vector3(0, 0, 1), _look);
      }
    } else {
      // Fallback: hover comfortably at chest-left in front of the player so 1-hand play always works!
      _targetPos.set(hp.x - 0.24, hp.y - 0.24, Math.max(0.28, hp.z - 0.34));
      _targetQuat.identity();
    }

    const follow = 1 - Math.exp(-dt * 12);
    if (age < 0.05 && startPos) root.position.copy(startPos);
    root.position.lerp(_targetPos, follow);
    root.quaternion.slerp(_targetQuat, follow);

    // Animate bobbing paint balls inside the glass chamber
    for (const it of items) {
      if (it.cooldown > 0) it.cooldown = Math.max(0, it.cooldown - dt);
      const grow = it.born >= 0 ? easeOutBack(Math.min(1, (age - it.born) / 0.28)) : 1;
      const baseS = it.kind === 'giant' ? 1.24 : 1.0;
      it.m.scale.setScalar(Math.max(0.001, baseS * grow * (it.cooldown > 0.18 ? 0.25 : 1)));
      it.m.position.y = Math.sin(time * 2.6 + it.idx * 1.3) * 0.0055;
      it.m.position.z = Math.cos(time * 2.1 + it.idx * 0.9) * 0.004;
      if (it.rainbow) {
        _c.setHSL((time * 0.8 + it.idx * 0.2) % 1, 0.95, 0.56);
        it.mat.color.copy(_c);
        it.mat.emissive.copy(_c);
        it.halo.material.color.copy(_c);
      }
    }
  }

  const _invQ = new Quaternion();
  // Test if a fingertip/controller at `point` (wall coords) is inside/near the glass capsule & pluck closest ball
  function tryPluck(point, neededColors = CORE_COLORS) {
    _invQ.copy(root.quaternion).invert();
    _local.copy(point).sub(root.position).applyQuaternion(_invQ);
    // Capsule bounds check with generous 13 cm vertical/depth reach so plucking feels effortless in MR
    if (Math.abs(_local.x) > TUBE_LEN * 0.68 || Math.hypot(_local.y, _local.z) > 0.13) return null;
    let best = null, bd = 99;
    for (const it of items) {
      if (it.cooldown > 0) continue;
      const d = Math.abs(_local.x - it.x);
      if (d < bd) { bd = d; best = it; }
    }
    if (!best) return null;
    const picked = { col: best.col, kind: best.kind, rainbow: best.rainbow };
    refillSlot(best, neededColors);
    sfx.tone({ type: 'sine', f: 540, f2: 880, a: 0.003, d: 0.09, peak: 0.07 });
    if (picked.kind) {
      [523, 659, 784, 1046].forEach((f, k) => sfx.tone({ type: 'triangle', f, at: 0.04 + k * 0.04, d: 0.12, peak: 0.045 }));
    }
    return picked;
  }

  function dispose() {
    root.removeFromParent();
    tubeGeo.dispose();
    glassMat.dispose();
    capGeo.dispose();
    rimGeo.dispose();
    capMat.dispose();
    rimMat.dispose();
    slotBallGeo.dispose();
    for (const it of items) {
      it.mat.dispose();
      it.halo.geometry.dispose();
      it.halo.material.dispose();
    }
  }

  return {
    root, items, update, tryPluck, dispose,
    get pos() { return root.position; },
  };
}
