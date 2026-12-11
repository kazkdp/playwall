// Thin Sky Rescue wrapper around the genuine StarSoot Flumpkin (fluffkin-model.js + star-soot.js).
// - Uses an isolated resource pool ({ pool: 'sky-rescue' }) so shared StarSoot shaders/materials
//   carry Sky Rescue's 0x80 portal stencil cleanly without affecting any other game.
// - Scales Flumpkins to ~0.32–0.38 m outer diameter (r = 0.16–0.19 m) so faces, eyes, and
//   flailing noodle arms read clearly at z = -6.2 m while fluffkin-model.js's built-in distance LOD
//   drops fur shells to 5 at d >= 3 m.
// - Caps active simultaneous Flumpkins to 8 max with zero per-frame heap allocations.
import {
  Group, InstancedMesh, SphereGeometry, MeshStandardMaterial,
  Vector3, Quaternion, Euler, Matrix4, Color, DoubleSide,
} from '@iwsdk/core';
import { fluffkinKit } from './fluffkin-model.js';

export const FLUFF_COLOURS = [
  0xff77b7, // pink
  0x26e6ff, // cyan
  0xffd84a, // yellow
  0x56f0b0, // mint
  0xb788ff, // lavender
  0xff9a4a, // orange
];

export const MAX_FLUMPKINS = 12; // more parachuters at once (cages, planes, hijacked balloons)
const MAX_CHUTES = 12;
const BASE_RADIUS = 0.175; // 0.35 m outer diameter (center of 0.32–0.38 m target range)

const _pos = new Vector3();
const _quat = new Quaternion();
const _euler = new Euler();
const _scale = new Vector3();
const _mat4 = new Matrix4();
const _col = new Color();
const _white = new Color(0xffffff);
const _zero = new Vector3(0, 0, 0);
const _vel = new Vector3();
const _lookWorld = new Vector3(0, 0.2, 1.4);
const _eyeLightDir = new Vector3(0.22, 0.52, 0.82).normalize();

// Reusable animation options object (zero GC per frame)
const _animOpts = {
  lookAt: null,
  flail: false,
  kick: false,
  air: false,
  cheer: false,
  wave2: false,
  lean: 0,
};

function clampVisualRadius(r) {
  if (!Number.isFinite(r)) return BASE_RADIUS;
  // Already in StarSoot radius range (0.16–0.19 m => 0.32–0.38 m diameter)
  // Sky Rescue mixes sizes (Kas 2026-12-11: smaller is fine, never bigger): 0.12-0.19 m used as is
  if (r >= 0.12 && r <= 0.195) return Math.min(0.19, r);
  // Map legacy stand-in radii (~0.22–0.25) smoothly into 0.33–0.37 m diameter
  const t = Math.max(0, Math.min(1, (r - 0.20) / 0.06));
  return 0.165 + t * 0.02;
}

export function createFlumpkinSystem({ parent, stencilIn }) {
  const root = new Group();
  parent.add(root);

  const kit = fluffkinKit({ pool: 'sky-rescue' });
  let eyesLightBoosted = false;

  // Mini-parachute canopy pool (1 draw call for all active parachuting Flumpkins)
  const chuteGeo = new SphereGeometry(0.55, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52);
  const chuteMat = stencilIn(new MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.42,
    metalness: 0.04,
    side: DoubleSide,
  }));
  const chuteInst = new InstancedMesh(chuteGeo, chuteMat, MAX_CHUTES);
  chuteInst.frustumCulled = false;
  root.add(chuteInst);

  // Pre-allocate up to MAX_FLUMPKINS genuine StarSoot Flumpkins (hidden slots = 0 draw calls)
  let allocSeq = 0;
  const flumpkins = [];
  for (let i = 0; i < MAX_FLUMPKINS; i++) {
    const kitF = kit.makeFluffkin(i, BASE_RADIUS);
    // Double-ensure carried star stays hidden (fluffkin-model.js already hides it)
    kitF.soot.starMesh.visible = false;
    kitF.soot.state.starDetached = true;
    // Start at far-distance LOD (5 shells); fluffkin-model.js's built-in LOD maintains it dynamically
    kitF.soot.setDetailLevel(5);
    kitF.root.visible = false;
    stencilIn(kitF.root);

    // Gentle sky-world eye brightness boost (front-lit sclera) on shared pool material without altering StarSoot
    if (!eyesLightBoosted) {
      kitF.root.traverse((o) => {
        if (o.name === 'StarSoot_Eyes' && o.material?.uniforms?.uLightDir) {
          o.material.uniforms.uLightDir.value.copy(_eyeLightDir);
          eyesLightBoosted = true;
        }
      });
    }

    root.add(kitF.root);

    flumpkins.push({
      slotIndex: i,
      active: false,
      allocId: 0,
      role: 'airborne', // 'airborne' | 'villager'
      kitF,
      x: 0, y: 0, z: -6.2,
      prevX: 0, prevY: 0, prevZ: -6.2,
      radius: BASE_RADIUS,
      colorHex: FLUFF_COLOURS[i % FLUFF_COLOURS.length],
      mood: 'neutral',  // 'neutral' | 'happy' | 'panic'
      action: 'idle',   // 'idle' | 'cheer' | 'flail' | 'parachute' | 'boing'
      yaw: 0,
      tilt: 0,
      phase: Math.random() * Math.PI * 2,
      chuteScale: 0,
      homePodIdx: -1,
      hopY: 0,
      hopV: 0,
      cheerPulse: 0,
      onEvict: null,
    });
  }

  function applySlotAppearance(f) {
    const scaleRatio = f.radius / BASE_RADIUS;
    f.kitF.root.scale.setScalar(scaleRatio);
    // Gentle fur rim contrast boost so the velvety black silhouette pops against bright clouds & dark balloons
    f.kitF.glow.setHex(f.colorHex).lerp(_white, 0.16);
    f.kitF.glowK = 1.65;
    f.kitF.soot.setColor(f.colorHex);
    f.kitF.soot.starMesh.visible = false;
    f.kitF.soot.state.starDetached = true;
  }

  function initSlot(f, opts) {
    f.active = true;
    f.allocId = ++allocSeq;
    f.role = opts.role ?? 'airborne';
    f.x = opts.x ?? 0;
    f.y = opts.y ?? 0;
    f.z = opts.z ?? -6.2;
    f.prevX = f.x;
    f.prevY = f.y;
    f.prevZ = f.z;
    f.radius = clampVisualRadius(opts.radius ?? BASE_RADIUS);
    f.colorHex = opts.colorHex ?? FLUFF_COLOURS[f.slotIndex % FLUFF_COLOURS.length];
    f.mood = opts.mood ?? 'neutral';
    f.action = opts.action ?? 'idle';
    f.yaw = opts.yaw ?? 0;
    f.tilt = 0;
    f.chuteScale = 0;
    f.homePodIdx = opts.homePodIdx ?? -1;
    f.hopY = 0;
    f.hopV = 0;
    f.cheerPulse = f.action === 'cheer' ? 0.55 : 0;
    f.onEvict = opts.onEvict ?? null;

    applySlotAppearance(f);
    f.kitF.squash = 0;
    f.kitF.squashV = 0;
    f.kitF.root.position.set(f.x, f.y, f.z);
    f.kitF.root.rotation.set(0, f.yaw, 0);
    f.kitF.root.visible = true;
    return f;
  }

  function allocate(opts = {}) {
    for (let i = 0; i < MAX_FLUMPKINS; i++) {
      if (!flumpkins[i].active) {
        return initSlot(flumpkins[i], opts);
      }
    }
    // If all 8 slots are occupied and an airborne cluster needs a Flumpkin,
    // gracefully retire the oldest grounded meadow villager into its home pod.
    if (opts.role !== 'villager') {
      let oldest = null;
      for (let i = 0; i < MAX_FLUMPKINS; i++) {
        const cand = flumpkins[i];
        if (cand.active && cand.role === 'villager') {
          if (!oldest || cand.allocId < oldest.allocId) oldest = cand;
        }
      }
      if (oldest) {
        const evictCb = oldest.onEvict;
        oldest.onEvict = null;
        if (evictCb) evictCb(oldest);
        return initSlot(oldest, opts);
      }
    }
    return null;
  }

  function release(f) {
    if (!f || !f.active) return;
    f.active = false;
    f.onEvict = null;
    f.chuteScale = 0;
    f.kitF.root.visible = false;
  }

  function bounce(f, strength = 4.5) {
    if (!f || !f.active) return;
    // Drive StarSoot's own volume-preserving spring directly
    f.kitF.squashV += strength * 0.72;
    f.hopV = Math.max(f.hopV, 2.2);
    if (f.action === 'cheer' || f.mood === 'happy') {
      f.cheerPulse = Math.max(f.cheerPulse, 0.65);
    }
  }

  function update(dt, time, nightFactor = 0, playerPulling = false, viewerWorld = null, lookTargetWorld = null) {
    if (viewerWorld) {
      kit.viewer.copy(viewerWorld);
    }
    if (lookTargetWorld) {
      _lookWorld.copy(lookTargetWorld);
    } else if (viewerWorld) {
      _lookWorld.copy(viewerWorld);
    } else {
      _lookWorld.set(0, 0.2, 1.4);
    }

    const invDt = dt > 1e-4 ? (1 / dt) : 0;
    const furGlowK = 1.65 + nightFactor * 0.55;
    let chuteIdx = 0;

    for (let i = 0; i < MAX_FLUMPKINS; i++) {
      const f = flumpkins[i];
      if (!f.active) {
        if (f.kitF.root.visible) f.kitF.root.visible = false;
        continue;
      }

      // Little meadow hop physics
      if (f.hopY > 0 || f.hopV > 0) {
        f.hopV -= 11.5 * dt;
        f.hopY += f.hopV * dt;
        if (f.hopY <= 0) {
          f.hopY = 0;
          f.hopV = 0;
          f.kitF.squashV -= 4.2;
        }
      }

      if (f.cheerPulse > 0) {
        f.cheerPulse = Math.max(0, f.cheerPulse - dt);
      }

      const posY = f.y + f.hopY;
      f.kitF.root.position.set(f.x, posY, f.z);
      f.kitF.root.rotation.set(0, f.yaw, 0);

      // Compute velocity vector for StarSoot's inertial fur lag
      _vel.set(
        (f.x - f.prevX) * invDt,
        (posY - f.prevY) * invDt,
        (f.z - f.prevZ) * invDt,
      );
      if (_vel.lengthSq() > 9.0) _vel.setLength(3.0);
      f.prevX = f.x;
      f.prevY = posY;
      f.prevZ = f.z;

      // Map Sky Rescue gameplay states cleanly onto StarSoot's built-in animations
      _animOpts.lookAt = _lookWorld;
      _animOpts.flail = false;
      _animOpts.kick = false;
      _animOpts.air = false;
      _animOpts.cheer = false;
      _animOpts.wave2 = false;
      _animOpts.lean = 0;

      if (f.action === 'flail' || f.action === 'boing') {
        // Carried aloft under balloons or trapped in jelly: wide panicked eyes, flailing arms & kicking feet
        f.kitF.mood = 'oh';
        _animOpts.flail = true;
        _animOpts.kick = true;
        _animOpts.lean = f.tilt * 0.85;
      } else if (f.action === 'parachute') {
        // Floating safely under mini-parachute: airborne pose, happy feet, tracking player
        f.kitF.mood = 'smile';
        _animOpts.air = true;
        _animOpts.kick = true;
        _animOpts.lean = f.tilt * 0.55;
      } else if (f.action === 'cheer') {
        // Rescued / celebrating: joyful squint burst on bounce + alternating raised cheer & wave2 arms
        f.kitF.mood = f.cheerPulse > 0.25 ? 'happy' : 'smile';
        if ((i & 1) === 0) {
          _animOpts.cheer = true;
        } else {
          _animOpts.wave2 = true;
        }
      } else {
        // Grounded meadow villager: tracks slingshot/player and waves both arms when player pulls!
        f.kitF.mood = f.mood === 'happy' ? 'happy' : 'smile';
        _animOpts.wave2 = playerPulling;
      }

      f.kitF.glowK = furGlowK;
      kit.animateFluffkin(f.kitF, dt, _vel, _animOpts);

      // Mini-parachute canopy above Flumpkin when floating down
      if (f.chuteScale > 0.02 && chuteIdx < MAX_CHUTES) {
        const r = f.radius;
        _pos.set(f.x, posY + r * 2.55, f.z);
        _euler.set(0, 0, Math.sin(time * 3.2 + f.phase) * 0.16);
        _quat.setFromEuler(_euler);
        _scale.setScalar(r * 2.4 * f.chuteScale);
        _mat4.compose(_pos, _quat, _scale);
        chuteInst.setMatrixAt(chuteIdx, _mat4);
        _col.setHex(f.colorHex);
        chuteInst.setColorAt(chuteIdx, _col);
        chuteIdx++;
      }
    }

    // Hide unused parachute slots
    _quat.identity();
    for (let c = chuteIdx; c < MAX_CHUTES; c++) {
      _mat4.compose(_pos.set(0, -50, 0), _quat, _zero);
      chuteInst.setMatrixAt(c, _mat4);
    }
    chuteInst.instanceMatrix.needsUpdate = true;
    if (chuteInst.instanceColor) chuteInst.instanceColor.needsUpdate = true;
  }

  function reapplyStencils() {
    stencilIn(chuteMat);
    for (let i = 0; i < MAX_FLUMPKINS; i++) {
      stencilIn(flumpkins[i].kitF.root);
    }
  }

  function dispose() {
    for (let i = 0; i < MAX_FLUMPKINS; i++) {
      flumpkins[i].active = false;
      flumpkins[i].onEvict = null;
      flumpkins[i].kitF.dispose();
    }
    root.removeFromParent();
    chuteGeo.dispose();
    chuteMat.dispose();
  }

  return {
    root,
    flumpkins,
    allocate,
    release,
    bounce,
    update,
    reapplyStencils,
    dispose,
  };
}
