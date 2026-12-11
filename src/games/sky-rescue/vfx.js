// Zero-Allocation Instanced VFX & Celebratory Living-Room Fireworks for Sky Rescue.
// - World-space pool (stencilIn): colorful balloon confetti bursts, glossy jelly splash
//   droplets, airship sparkle trails, and expanding Star-Bomb shockwave rings.
// - Room-space pool (unclipped z > 0): celebratory firework rockets launched from clipped
//   Firework Crates & defeated Boss Blimps that streak forward through the open PlayWall
//   window and burst in the player's living room, strictly honoring the >= 0.58 m personal-space
//   bubble around player.head!
// - Lobbed Special Ammo Arc: glowing orb tossed from the grateful meadow village up into
//   the player's slingshot pouch.
import {
  Group, InstancedMesh, Mesh,
  SphereGeometry, BoxGeometry, TorusGeometry,
  MeshBasicMaterial, Vector3, Quaternion, Matrix4, Color, AdditiveBlending,
} from '@iwsdk/core';

const WORLD_PARTS = 140;
const ROOM_PARTS = 120;
const MAX_RINGS = 6;
const MAX_ROCKETS = 8;
const PERSONAL_SPACE_R = 0.58;

const CONFETTI_COLS = [0xff5fa8, 0x38bdf8, 0xffd43b, 0x69db7c, 0xb788ff, 0xff922b];
const FIREWORK_COLS = [0xff4d6d, 0xffd43b, 0x38bdf8, 0x69db7c, 0xc084fc, 0xff922b];

const _pos = new Vector3();
const _quat = new Quaternion();
const _scale = new Vector3();
const _mat4 = new Matrix4();
const _col = new Color();
const _zero = new Vector3(0, 0, 0);
const SPIN_AXIS = new Vector3(0.4, 0.8, 0.3).normalize();

function makePoolState(n) {
  return Array.from({ length: n }, () => ({
    active: false,
    x: 0, y: 0, z: 0,
    vx: 0, vy: 0, vz: 0,
    age: 0, life: 1,
    size: 0.05,
    grav: 4.5,
    drag: 1.5,
    spin: 0,
    rot: 0,
  }));
}

export function createVfxSystem({ worldParent, roomParent, stencilIn }) {
  const ownedGeos = [];
  const ownedMats = [];
  const regG = g => { ownedGeos.push(g); return g; };
  const regM = m => { ownedMats.push(m); return m; };

  // 1. World-space confetti / jelly splash / sparkle pool (1 draw call, stenciled)
  const worldGeo = regG(new BoxGeometry(1, 1, 0.35));
  const worldMat = stencilIn(regM(new MeshBasicMaterial({ color: 0xffffff, toneMapped: false })));
  const worldInst = new InstancedMesh(worldGeo, worldMat, WORLD_PARTS);
  worldInst.frustumCulled = false;
  worldParent.add(worldInst);
  const worldPool = makePoolState(WORLD_PARTS);
  let worldCursor = 0;

  // 2. World-space expanding shockwave rings (1 draw call, stenciled)
  const ringGeo = regG(new TorusGeometry(1, 0.08, 6, 24));
  const ringMat = stencilIn(regM(new MeshBasicMaterial({
    color: 0xffe066, transparent: true, opacity: 0.85, blending: AdditiveBlending, depthWrite: false, toneMapped: false,
  })));
  const ringInst = new InstancedMesh(ringGeo, ringMat, MAX_RINGS);
  ringInst.frustumCulled = false;
  worldParent.add(ringInst);
  const rings = Array.from({ length: MAX_RINGS }, () => ({
    active: false, x: 0, y: 0, z: 0, age: 0, life: 0.45, maxR: 1.6,
  }));
  let ringCursor = 0;

  // 3. Room-space celebratory firework sparks (1 draw call, UNCLIPPED so they burst in the living room!)
  const roomGeo = regG(new SphereGeometry(0.5, 6, 5));
  const roomMat = regM(new MeshBasicMaterial({
    color: 0xffffff, transparent: true, opacity: 0.95, blending: AdditiveBlending, depthWrite: false, toneMapped: false,
  }));
  const roomInst = new InstancedMesh(roomGeo, roomMat, ROOM_PARTS);
  roomInst.frustumCulled = false;
  roomInst.renderOrder = 18;
  roomParent.add(roomInst);
  const roomPool = makePoolState(ROOM_PARTS);
  let roomCursor = 0;

  // Firework rockets streaking from z < 0 out into living room z > 0
  const rockets = Array.from({ length: MAX_ROCKETS }, () => ({
    active: false,
    x: 0, y: 0, z: 0,
    tx: 0, ty: 0, tz: 0,
    sx: 0, sy: 0, sz: 0,
    age: 0, dur: 0.65,
    colorHex: 0xffd43b,
    onBurst: null,
  }));
  let rocketCursor = 0;

  // 4. Lobbed special ammo orb (village -> slingshot pouch)
  const lobMat = regM(new MeshBasicMaterial({ color: 0xffd43b, toneMapped: false }));
  const lobOrb = new Mesh(regG(new SphereGeometry(0.085, 10, 8)), lobMat);
  lobOrb.visible = false;
  lobOrb.renderOrder = 16;
  roomParent.add(lobOrb);
  const lobState = {
    active: false,
    sx: 0, sy: 0, sz: 0,
    tx: 0, ty: 0, tz: 0,
    age: 0, dur: 0.85,
    ammoType: 'split',
    onArrive: null,
  };

  function spawnWorldPart(x, y, z, vx, vy, vz, colorHex, size, life, grav = 4.2, drag = 1.4) {
    const p = worldPool[worldCursor];
    const idx = worldCursor;
    worldCursor = (worldCursor + 1) % WORLD_PARTS;
    p.active = true;
    p.x = x; p.y = y; p.z = z;
    p.vx = vx; p.vy = vy; p.vz = vz;
    p.age = 0; p.life = life;
    p.size = size;
    p.grav = grav;
    p.drag = drag;
    p.spin = (Math.random() - 0.5) * 12;
    p.rot = Math.random() * Math.PI * 2;
    _col.setHex(colorHex);
    worldInst.setColorAt(idx, _col);
    if (worldInst.instanceColor) worldInst.instanceColor.needsUpdate = true;
  }

  function spawnRoomPart(x, y, z, vx, vy, vz, colorHex, size, life, grav = 1.6, drag = 2.2) {
    const p = roomPool[roomCursor];
    const idx = roomCursor;
    roomCursor = (roomCursor + 1) % ROOM_PARTS;
    p.active = true;
    p.x = x; p.y = y; p.z = z;
    p.vx = vx; p.vy = vy; p.vz = vz;
    p.age = 0; p.life = life;
    p.size = size;
    p.grav = grav;
    p.drag = drag;
    p.spin = 0;
    p.rot = 0;
    _col.setHex(colorHex);
    roomInst.setColorAt(idx, _col);
    if (roomInst.instanceColor) roomInst.instanceColor.needsUpdate = true;
  }

  function burstConfetti(x, y, z, count = 14, colorHex = null) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const el = (Math.random() - 0.2) * Math.PI * 0.7;
      const spd = 1.6 + Math.random() * 2.8;
      const col = colorHex ?? CONFETTI_COLS[i % CONFETTI_COLS.length];
      spawnWorldPart(
        x, y, z,
        Math.cos(a) * Math.cos(el) * spd,
        Math.sin(el) * spd + 1.4,
        Math.sin(a) * Math.cos(el) * spd * 0.5,
        col,
        0.075 + Math.random() * 0.045,
        0.7 + Math.random() * 0.5,
        3.8, 1.3,
      );
    }
  }

  function burstJelly(x, y, z, count = 18) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 1.8 + Math.random() * 3.0;
      const col = i % 2 === 0 ? 0xff9f43 : 0xff6b6b;
      spawnWorldPart(
        x, y, z,
        Math.cos(a) * spd,
        0.9 + Math.random() * 2.6,
        (Math.random() - 0.5) * spd * 0.7,
        col,
        0.095 + Math.random() * 0.055,
        0.65 + Math.random() * 0.4,
        6.5, 0.9,
      );
    }
  }

  function spawnShockwave(x, y, z, maxR = 1.6) {
    const r = rings[ringCursor];
    ringCursor = (ringCursor + 1) % MAX_RINGS;
    r.active = true;
    r.x = x; r.y = y; r.z = z;
    r.age = 0; r.life = 0.42; r.maxR = maxR;
  }

  /**
   * Launches 3-5 streaking celebratory fireworks forward out through the open PlayWall window (z > 0)
   * to burst safely in the player's living room, honoring >= 0.58m clearance around headLocal.
   */
  function launchLivingRoomFireworks(fromX, fromY, fromZ, count, headLocal, PW, PH, onBurstAudio) {
    const hx = headLocal?.x ?? 0;
    const hy = headLocal?.y ?? 0.2;
    const hz = headLocal?.z ?? 1.4;
    for (let i = 0; i < count; i++) {
      const r = rockets[rocketCursor];
      rocketCursor = (rocketCursor + 1) % MAX_ROCKETS;
      r.active = true;
      r.sx = fromX; r.sy = fromY; r.sz = fromZ;
      r.x = fromX; r.y = fromY; r.z = fromZ;

      // Pick a bright room burst spot in front of the wall (z in 0.45..0.95m)
      let tx = (Math.random() - 0.5) * Math.max(0.85, PW * 0.95);
      let ty = Math.min(PH * 0.55, (hy + 0.15) + (Math.random() - 0.25) * 0.45);
      let tz = 0.48 + Math.random() * 0.42;

      // Strictly enforce >= 0.58 m personal-space bubble around player.head!
      const dx = tx - hx;
      const dy = ty - hy;
      const dz = tz - hz;
      const d = Math.hypot(dx, dy, dz);
      if (d < PERSONAL_SPACE_R) {
        const push = PERSONAL_SPACE_R - d + 0.12;
        if (d > 1e-4) {
          tx += (dx / d) * push;
          ty += Math.max(0.1, (dy / d) * push);
          tz = Math.max(0.32, tz - push * 0.6);
        } else {
          ty += PERSONAL_SPACE_R + 0.15;
          tz = 0.42;
        }
      }

      r.tx = tx; r.ty = ty; r.tz = tz;
      r.age = -i * 0.12; // staggered launch
      r.dur = 0.58 + Math.random() * 0.18;
      r.colorHex = FIREWORK_COLS[i % FIREWORK_COLS.length];
      r.onBurst = onBurstAudio;
    }
  }

  function launchAmmoLob(fromX, fromY, fromZ, toPos, ammoType, onArrive) {
    lobState.active = true;
    lobState.sx = fromX; lobState.sy = fromY; lobState.sz = fromZ;
    lobState.tx = toPos.x; lobState.ty = toPos.y; lobState.tz = toPos.z;
    lobState.age = 0;
    lobState.dur = 0.85;
    lobState.ammoType = ammoType;
    lobState.onArrive = onArrive;
    lobMat.color.setHex(ammoType === 'star' ? 0xffd43b : 0xff6bd6);
    lobOrb.visible = true;
  }

  // Real-room scanned floor & furniture boxes (wall-local) for First-Encounters-style ember bounces!
  let roomFloorY = -1.35;
  let roomBoxes = [];

  function setRoomSurfaces(floorY, boxes = []) {
    if (Number.isFinite(floorY)) roomFloorY = floorY;
    roomBoxes = boxes;
  }

  function emitTrailSpark(x, y, z, colorHex, isOvercharged = false) {
    const size = isOvercharged ? 0.048 : 0.032;
    const life = isOvercharged ? 0.30 : 0.20;
    const col = isOvercharged ? 0xffe066 : colorHex;
    if (z > -0.05) {
      spawnRoomPart(
        x, y, z,
        (Math.random() - 0.5) * 0.25, (Math.random() - 0.5) * 0.25, (Math.random() - 0.5) * 0.15,
        col, size, life, 0.2, 3.0,
      );
    } else {
      spawnWorldPart(
        x, y, z,
        (Math.random() - 0.5) * 0.35, (Math.random() - 0.5) * 0.35, (Math.random() - 0.5) * 0.2,
        col, size * 1.45, life, 0.3, 2.8,
      );
    }
  }

  function updatePool(pool, inst, dt, bounceRoom = false) {
    for (let i = 0; i < pool.length; i++) {
      const p = pool[i];
      if (!p.active) {
        _mat4.compose(_pos.set(0, -50, 0), _quat.identity(), _zero);
        inst.setMatrixAt(i, _mat4);
        continue;
      }
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        _mat4.compose(_pos.set(0, -50, 0), _quat.identity(), _zero);
        inst.setMatrixAt(i, _mat4);
        continue;
      }
      const damp = Math.exp(-p.drag * dt);
      p.vx *= damp;
      p.vy = p.vy * damp - p.grav * dt;
      p.vz *= damp;
      const prevY = p.y;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.rot += p.spin * dt;

      // Bounce living-room firework sparks off real floor & scanned furniture (tables/couches)!
      if (bounceRoom && p.z > 0.05 && p.vy < 0) {
        let bounced = false;
        for (let b = 0; b < roomBoxes.length; b++) {
          const box = roomBoxes[b];
          if (
            p.x >= box.minX && p.x <= box.maxX &&
            p.z >= box.minZ && p.z <= box.maxZ &&
            prevY >= box.topY - 0.04 && p.y <= box.topY + 0.015
          ) {
            p.y = box.topY + 0.015;
            p.vy = -p.vy * 0.48;
            p.vx *= 0.78;
            p.vz *= 0.78;
            bounced = true;
            break;
          }
        }
        if (!bounced && p.y <= roomFloorY + 0.015) {
          p.y = roomFloorY + 0.015;
          p.vy = -p.vy * 0.45;
          p.vx *= 0.75;
          p.vz *= 0.75;
        }
      }

      const k = p.age / p.life;
      const sc = p.size * (1 - k * 0.85);
      _pos.set(p.x, p.y, p.z);
      _quat.setFromAxisAngle(SPIN_AXIS, p.rot);
      _scale.setScalar(Math.max(0.001, sc));
      _mat4.compose(_pos, _quat, _scale);
      inst.setMatrixAt(i, _mat4);
    }
    inst.instanceMatrix.needsUpdate = true;
  }

  function update(dt) {
    updatePool(worldPool, worldInst, dt, false);
    updatePool(roomPool, roomInst, dt, true);

    // Update shockwave rings
    _quat.identity();
    for (let i = 0; i < MAX_RINGS; i++) {
      const r = rings[i];
      if (!r.active) {
        _mat4.compose(_pos.set(0, -50, 0), _quat, _zero);
        ringInst.setMatrixAt(i, _mat4);
        continue;
      }
      r.age += dt;
      if (r.age >= r.life) {
        r.active = false;
        _mat4.compose(_pos.set(0, -50, 0), _quat, _zero);
        ringInst.setMatrixAt(i, _mat4);
        continue;
      }
      const u = r.age / r.life;
      const sc = 0.2 + (1 - Math.pow(1 - u, 3)) * r.maxR;
      _pos.set(r.x, r.y, r.z);
      _scale.set(sc, sc, sc * (1 - u * 0.7));
      _mat4.compose(_pos, _quat, _scale);
      ringInst.setMatrixAt(i, _mat4);
    }
    ringInst.instanceMatrix.needsUpdate = true;

    // Update living-room firework rockets
    for (let i = 0; i < MAX_ROCKETS; i++) {
      const r = rockets[i];
      if (!r.active) continue;
      r.age += dt;
      if (r.age < 0) continue;
      const u = Math.min(1, r.age / r.dur);
      const ease = 1 - Math.pow(1 - u, 2);
      r.x = r.sx + (r.tx - r.sx) * ease;
      r.y = r.sy + (r.ty - r.sy) * ease + Math.sin(u * Math.PI) * 0.45;
      r.z = r.sz + (r.tz - r.sz) * ease;

      // Trailing spark
      spawnRoomPart(
        r.x, r.y, r.z,
        (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4,
        0xfff3b0, 0.024, 0.22, 0.4, 2.5,
      );

      if (u >= 1) {
        r.active = false;
        if (r.onBurst) r.onBurst({ x: r.tx, y: r.ty, z: r.tz });
        // Shimmering spherical living-room burst!
        for (let k = 0; k < 22; k++) {
          const theta = Math.random() * Math.PI * 2;
          const phi = Math.acos(2 * Math.random() - 1);
          const spd = 0.65 + Math.random() * 1.15;
          const col = k % 3 === 0 ? 0xffffff : r.colorHex;
          spawnRoomPart(
            r.tx, r.ty, r.tz,
            Math.sin(phi) * Math.cos(theta) * spd,
            Math.cos(phi) * spd + 0.25,
            Math.sin(phi) * Math.sin(theta) * spd,
            col,
            0.026 + Math.random() * 0.018,
            0.65 + Math.random() * 0.45,
            1.45, 2.0,
          );
        }
      }
    }

    // Update lobbed special ammo orb
    if (lobState.active) {
      lobState.age += dt;
      const u = Math.min(1, lobState.age / lobState.dur);
      const x = lobState.sx + (lobState.tx - lobState.sx) * u;
      const y = lobState.sy + (lobState.ty - lobState.sy) * u + Math.sin(u * Math.PI) * 1.35;
      const z = lobState.sz + (lobState.tz - lobState.sz) * u;
      lobOrb.position.set(x, y, z);
      lobOrb.scale.setScalar(0.85 + Math.sin(u * Math.PI) * 0.35);
      if (u >= 1) {
        lobState.active = false;
        lobOrb.visible = false;
        if (lobState.onArrive) lobState.onArrive(lobState.ammoType);
      }
    }
  }

  function reapplyStencils() {
    stencilIn(worldMat);
    stencilIn(ringMat);
  }

  function dispose() {
    worldInst.removeFromParent();
    ringInst.removeFromParent();
    roomInst.removeFromParent();
    lobOrb.removeFromParent();
    for (const g of ownedGeos) g.dispose();
    for (const m of ownedMats) m.dispose();
  }

  return {
    burstConfetti,
    burstJelly,
    spawnShockwave,
    launchLivingRoomFireworks,
    launchAmmoLob,
    setRoomSurfaces,
    emitTrailSpark,
    update,
    reapplyStencils,
    dispose,
  };
}
