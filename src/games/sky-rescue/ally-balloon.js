// Ally Flumpkin Hot Air Balloon + Firebox screen-clear power-up.
// A friendly Meshy hot air balloon (ally_hot_air_balloon.glb, 0.72 m tall in the room) carries a
// real StarSoot Flumpkin and the firework box (firework_box.glb). It floats out of the sky,
// through the window, and hovers in the living room above the slingshot rail. An open palm
// pushing it toward the wall (or a finger touch) sends it zipping back into the firing lane,
// where the Flumpkin drops the sparking firebox: after a short fuse it bursts into a firework
// barrage that clears every target in the sky (onBoom -> targets.screenClear()).
//
// Wall crossing uses the same two-copy swap as the wind-up biplane (targets.js): a stencilled
// copy lives behind the glass in the sky world, an unclipped copy lives in the room (free
// group), and they swap at z = 0 where both look identical. Cheaper than a per-fragment clip and
// it keeps StarSoot's own shaders untouched. No shadows, no transmission, no physics, and the
// update loop allocates nothing.
import {
  Group, Mesh, MeshStandardMaterial, MeshBasicMaterial, ConeGeometry, SphereGeometry,
  AdditiveBlending, Vector3,
} from '@iwsdk/core';
import { fluffkinKit } from './fluffkin-model.js';
import { LANE_Z_NEAR, clamp } from './ballistics.js';

const ROOM_Z = 0.55;            // hover distance in front of the glass
const HEAD_BUBBLE = 0.58;       // never closer than this to the player's head
const DROP_Z = LANE_Z_NEAR + 0.1; // where the firebox falls (~ -7.5 m)
const BASKET_FLOOR = -0.335;    // model space (balloon is 0.72 m tall, centred on its origin)
const CRATE_SCALE = 0.2;        // firework box 0.32 x 0.44 m -> 6.4 x 8.8 cm in the basket
const CRATE_X = 0.06;
const FUSE_TIME = 0.35;
const PUSH_SPEED = 0.3;         // m/s toward the wall
const AUTO_SEND_AFTER = 14;     // ignored? it heads off on its own (never a fail)

const _vel = new Vector3();
const _look = new Vector3();
const _animOpts = { lookAt: null, wave2: false, cheer: false, air: false };

/** Depth scale so the far sky copy reads at the same size as the sky targets. */
function depthScale(z) { return 1 + clamp(-z / 8.3, 0, 1) * 1.6; }

export function createAllyBalloon({ worldParent, roomParent, stencilIn, models, vfx, audio }) {
  const mats = [];
  const geos = [];
  const worldCopy = new Group();
  const roomCopy = new Group();
  worldCopy.visible = false;
  roomCopy.visible = false;
  worldParent.add(worldCopy);
  roomParent.add(roomCopy);

  const flameGeo = new ConeGeometry(0.028, 0.08, 8, 1, true);
  flameGeo.translate(0, 0.04, 0);
  const sparkGeo = new SphereGeometry(0.012, 6, 5);
  geos.push(flameGeo, sparkGeo);

  // the firebox that falls from the basket into the sky (sky world, stencilled)
  const dropCrate = new Group();
  dropCrate.visible = false;
  worldParent.add(dropCrate);

  const kitW = fluffkinKit({ pool: 'sky-rescue' }); // shares Sky Rescue's stencilled StarSoot pool
  const kitR = fluffkinKit({ pool: 'sky-ally' });   // its own unclipped pool for the room
  const copies = [];
  let ready = false;

  function makeCopy(parent, kit, stencil) {
    const c = { parent, kit, stencil, flame: null, spark: null, crate: null, f: null, flameMat: null, sparkMat: null };
    const s = m => (stencil ? stencilIn(m) : m);
    c.flameMat = s(new MeshBasicMaterial({ color: 0xffa630, transparent: true, opacity: 0.85, blending: AdditiveBlending, depthWrite: false }));
    c.sparkMat = s(new MeshBasicMaterial({ color: 0xffe066 }));
    mats.push(c.flameMat, c.sparkMat);
    c.flame = new Mesh(flameGeo, c.flameMat);
    c.flame.position.set(0, -0.135, 0);
    parent.add(c.flame);
    const f = kit.makeFluffkin(1, 0.072);
    f.soot.setDetailLevel(16);
    f.root.position.set(-0.045, BASKET_FLOOR, 0.01);
    if (stencil) stencilIn(f.root);
    parent.add(f.root);
    c.f = f;
    copies.push(c);
    return c;
  }
  const W = makeCopy(worldCopy, kitW, true);
  const R = makeCopy(roomCopy, kitR, false);

  let disposed = false;
  models?.ready.then((m) => {
    if (disposed || !m.ally || !m.firebox) return;
    for (const c of [W, R]) {
      const s = mm => (c.stencil ? stencilIn(mm) : mm);
      const bMat = s(new MeshStandardMaterial({ map: m.ally.map, roughness: 0.55, metalness: 0, emissive: c.stencil ? 0x000000 : 0x1a1a1a }));
      const cMat = s(new MeshStandardMaterial({ map: m.firebox.map, roughness: 0.8, metalness: 0, emissive: 0x220806 }));
      mats.push(bMat, cMat);
      c.parent.add(new Mesh(m.ally.geometry, bMat));
      const crate = new Mesh(m.firebox.geometry, cMat);
      crate.scale.setScalar(CRATE_SCALE);
      crate.position.set(CRATE_X, BASKET_FLOOR, -0.02);
      c.parent.add(crate);
      c.crate = crate;
      c.spark = new Mesh(sparkGeo, c.sparkMat);
      c.spark.position.set(CRATE_X + 0.02, BASKET_FLOOR + 0.1, -0.02);
      c.parent.add(c.spark);
      if (c.stencil) {
        const dc = new Mesh(m.firebox.geometry, cMat);
        dc.position.y = -0.22; // pivot near the box centre so it tumbles
        dropCrate.add(dc);
        const ds = new Mesh(sparkGeo, c.sparkMat);
        ds.position.set(0.04, 0.24, 0);
        ds.scale.setScalar(3);
        dropCrate.add(ds);
      }
    }
    ready = true;
  });

  const st = {
    active: false,
    state: 'idle', // 'arrive' | 'hover' | 'return' | 'drop' | 'leave'
    x: 0, y: 0, z: 0, vz: 0, vy: 0,
    t: 0, tilt: 0, flare: 0,
    inRoom: false,
    crateX: 0, crateY: 0, crateZ: 0, crateVy: 0, fuse: 0, crateLive: false,
    side: 1,
  };
  const prevPalm = new Float32Array(12);
  const prevValid = [false, false, false, false];

  function showRoom(inRoom) {
    st.inRoom = inRoom;
    worldCopy.visible = !inRoom;
    roomCopy.visible = inRoom;
    audio.playPortalPop({ x: st.x, y: st.y, z: 0.02 });
    vfx.emitTrailSpark(st.x, st.y, 0.04, 0xffd43b, true);
  }

  function spawn(framing) {
    if (!ready || st.active) return false;
    st.active = true;
    st.state = 'arrive';
    st.side = Math.random() < 0.5 ? -1 : 1;
    st.x = st.side * 1.1;
    st.y = framing.centerY + 0.5;
    st.z = -8.6;
    st.t = 0; st.tilt = 0; st.flare = 0; st.vz = 0; st.vy = 0;
    for (const c of copies) {
      if (c.crate) c.crate.visible = true;
      if (c.spark) c.spark.visible = true;
      c.f.mood = 'smile';
    }
    prevValid.fill(false);
    worldCopy.visible = true;
    roomCopy.visible = false;
    st.inRoom = false;
    audio.playFlumpkinChirp('happy', { x: st.x, y: st.y, z: st.z });
    return true;
  }

  /** Send it back into the sky (palm push, finger touch, desktop, or the idle timeout). */
  function push() {
    if (!st.active || st.state !== 'hover') return false;
    st.state = 'return';
    st.vz = -0.6;
    st.flare = 1;
    st.t = 0;
    for (const c of copies) c.f.mood = 'happy';
    audio.playFireworkLaunch({ x: st.x, y: st.y, z: st.z });
    audio.playFlumpkinChirp('happy', { x: st.x, y: st.y, z: st.z });
    vfx.burstConfetti(st.x, st.y - 0.2, st.z, 10, 0xffa630);
    return true;
  }

  /** palms: up to 4 wall-local points (or null). Returns true if a push landed. */
  function checkPush(palms, dt) {
    if (st.state !== 'hover' || dt <= 0) return false;
    let pushed = false;
    for (let i = 0; i < 4; i++) {
      const p = palms[i];
      if (!p) { prevValid[i] = false; continue; }
      const o = i * 3;
      if (prevValid[i] && !pushed) {
        const vz = (p.z - prevPalm[o + 2]) / dt;
        const dEnv = Math.hypot(p.x - st.x, p.y - (st.y + 0.12), p.z - st.z);
        const dBasket = Math.hypot(p.x - st.x, p.y - (st.y - 0.29), p.z - st.z);
        if ((dEnv < 0.34 || dBasket < 0.22) && vz < -PUSH_SPEED) pushed = push();
      }
      prevPalm[o] = p.x; prevPalm[o + 1] = p.y; prevPalm[o + 2] = p.z;
      prevValid[i] = true;
    }
    return pushed;
  }

  /** A fingertip touch (desktop preview / touches list) near the balloon also sends it. */
  function touchAt(x, y, z) {
    if (st.state !== 'hover') return false;
    if (Math.hypot(x - st.x, y - st.y, z - st.z) < 0.4) return push();
    return false;
  }

  function placeCopies(time) {
    const g = st.inRoom ? roomCopy : worldCopy;
    g.position.set(st.x, st.y, st.z);
    g.scale.setScalar(st.inRoom ? 1 : depthScale(st.z));
    g.rotation.set(st.tilt, Math.sin(time * 0.7) * 0.18, Math.sin(time * 1.3) * 0.04);
  }

  function update(dt, time, ctx) {
    if (!st.active) return;
    st.t += dt;
    const railY = ctx.railY ?? -0.1;
    // hover off to one side so the middle of the window stays clear for aiming
    const hoverX = st.side * clamp((ctx.wallW ?? 1.2) * 0.5 - 0.25, 0.15, 0.45);

    if (st.state === 'arrive') {
      const hx = hoverX, hy = railY + 0.62;
      const k = Math.min(1, dt * 0.9);
      st.x += (hx - st.x) * k;
      st.y += (hy - st.y) * k;
      if (st.z < 0) {
        st.z = Math.min(0.001, st.z + 2.3 * dt);
        if (st.z >= 0) showRoom(true);
      } else {
        st.z += (ROOM_Z - st.z) * Math.min(1, dt * 2.2);
        if (st.z > ROOM_Z - 0.03) { st.state = 'hover'; st.t = 0; }
      }
    } else if (st.state === 'hover') {
      const bobY = railY + 0.62 + Math.sin(time * 1.6) * 0.03;
      let dz = ROOM_Z + Math.sin(time * 1.1) * 0.02;
      const hl = ctx.headLocal;
      if (hl) {
        // keep the whole balloon (envelope centre) outside the head bubble
        const d = Math.hypot(st.x - hl.x, bobY + 0.12 - hl.y, dz - hl.z);
        if (d < HEAD_BUBBLE) dz = Math.max(0.2, dz - (HEAD_BUBBLE - d));
      }
      st.x += (hoverX - st.x) * Math.min(1, dt * 2);
      st.y += (bobY - st.y) * Math.min(1, dt * 3);
      st.z += (dz - st.z) * Math.min(1, dt * 3);
      if (st.t > AUTO_SEND_AFTER) push();
    } else if (st.state === 'return') {
      st.vz = Math.max(-6.5, st.vz - 7 * dt);
      st.z += st.vz * dt;
      st.tilt += (-0.38 - st.tilt) * Math.min(1, dt * 6);
      const lane = ctx.framing?.centerY ?? 0.3;
      st.y += ((lane + 0.6) - st.y) * Math.min(1, dt * 1.2);
      st.x += (0 - st.x) * Math.min(1, dt * 1.5);
      if (st.inRoom && st.z < 0) showRoom(false);
      if (Math.random() < 0.5) vfx.emitTrailSpark(st.x, st.y - 0.3 * depthScale(st.z), st.z, 0xffa630, false);
      if (st.z <= DROP_Z) {
        st.state = 'drop';
        st.t = 0;
        const s = depthScale(st.z);
        st.crateX = st.x + CRATE_X * s;
        st.crateY = st.y + (BASKET_FLOOR + 0.04) * s;
        st.crateZ = st.z;
        st.crateVy = 0.4;
        st.fuse = FUSE_TIME;
        st.crateLive = true;
        dropCrate.visible = true;
        dropCrate.scale.setScalar(CRATE_SCALE * s * 1.6);
        dropCrate.rotation.set(0, 0, 0);
        for (const c of copies) { if (c.crate) c.crate.visible = false; if (c.spark) c.spark.visible = false; }
        audio.playFlumpkinChirp('happy', { x: st.x, y: st.y, z: st.z });
      }
    } else if (st.state === 'drop' || st.state === 'leave') {
      // the friendly balloon floats up and away (it never gets hit)
      st.tilt += (0 - st.tilt) * Math.min(1, dt * 3);
      st.vy = Math.min(1.8, st.vy + 1.4 * dt);
      st.y += st.vy * dt;
      st.z -= 0.6 * dt;
      if (st.state === 'leave' && st.t > 4.0) {
        st.active = false;
        worldCopy.visible = false;
        roomCopy.visible = false;
        st.state = 'idle';
        return;
      }
    }

    // the falling firebox: short tumbling fuse, then the barrage
    if (st.crateLive) {
      st.crateVy -= 5.5 * dt;
      st.crateY += st.crateVy * dt;
      dropCrate.position.set(st.crateX, st.crateY, st.crateZ);
      dropCrate.rotation.x += dt * 5.5;
      dropCrate.rotation.z += dt * 3.2;
      if (Math.random() < 0.7) vfx.emitTrailSpark(st.crateX, st.crateY + 0.2, st.crateZ, 0xffe066, true);
      st.fuse -= dt;
      if (st.fuse <= 0) {
        st.crateLive = false;
        dropCrate.visible = false;
        st.state = 'leave';
        st.t = 0;
        vfx.spawnShockwave(st.crateX, st.crateY, st.crateZ, 3.4);
        vfx.burstConfetti(st.crateX, st.crateY, st.crateZ, 48, 0xffd43b);
        vfx.burstConfetti(st.crateX, st.crateY, st.crateZ, 36, 0xff77b7);
        vfx.burstConfetti(st.crateX, st.crateY, st.crateZ, 36, 0x26e6ff);
        audio.playFireworkBurst({ x: st.crateX, y: st.crateY, z: st.crateZ });
        ctx.onBoom?.(st.crateX, st.crateY, st.crateZ);
      }
    }

    // burner flame flicker + flare, fuse spark twinkle, Flumpkin waving at the player
    const flick = 0.85 + Math.sin(time * 31) * 0.1 + Math.sin(time * 17.3) * 0.08;
    st.flare = Math.max(0, st.flare - dt * 0.8);
    const fs = flick * (1 + st.flare * 1.6);
    const sp = 0.7 + Math.abs(Math.sin(time * 23)) * 0.6;
    for (const c of copies) {
      c.flame.scale.set(1, fs, 1);
      c.flameMat.opacity = 0.7 + 0.25 * Math.sin(time * 41);
      if (c.spark) c.spark.scale.setScalar(sp);
    }
    placeCopies(time);
    const vis = st.inRoom ? R : W;
    _animOpts.lookAt = ctx.viewerWorld ? _look.copy(ctx.viewerWorld) : null;
    _animOpts.wave2 = st.state === 'arrive' || st.state === 'hover' || st.state === 'leave';
    _animOpts.cheer = st.state === 'return' || st.state === 'drop';
    if (ctx.viewerWorld) vis.kit.viewer.copy(ctx.viewerWorld);
    vis.kit.animateFluffkin(vis.f, dt, _vel, _animOpts);
  }

  function reapplyStencils() {
    for (const m of [W.flameMat, W.sparkMat]) stencilIn(m);
    worldCopy.traverse(o => { if (o.material) stencilIn(o.material); });
    dropCrate.traverse(o => { if (o.material) stencilIn(o.material); });
  }

  function dispose() {
    disposed = true;
    st.active = false;
    for (const c of copies) c.f.dispose();
    worldCopy.removeFromParent();
    roomCopy.removeFromParent();
    dropCrate.removeFromParent();
    for (const m of mats) m.dispose();
    for (const g of geos) g.dispose();
  }

  return {
    state: st,
    get ready() { return ready; },
    get active() { return st.active; },
    spawn,
    push,
    checkPush,
    touchAt,
    update,
    reapplyStencils,
    dispose,
  };
}
