// Sky Rescue "feel pack" (Kas, 2026-12-11): the comedy and life around the pops.
// - Rubber scraps: every popped balloon bursts into curly latex scraps that flutter down
//   (sky pool, stencilled). Big pops also throw a puff of scraps out through the window into
//   the room (room pool, unclipped), where they flutter to the floor and fade.
// - Pfffrt balloons: when a bunch is cleared, one or two spare balloons escape and zip about
//   deflating with a raspberry. Some fly out of the window into the room (two-copy swap at
//   z = 0, like the biplane), always outside the 0.58 m head bubble, then pop.
// - Birds: a small flock flaps across the far sky now and then, with a few chirps.
// Pools are instanced (one draw call each), the update loop allocates nothing.
import {
  Group, Mesh, InstancedMesh, TorusGeometry, SphereGeometry, BufferGeometry, Float32BufferAttribute,
  MeshStandardMaterial, MeshBasicMaterial, DoubleSide, AdditiveBlending, Vector3, Quaternion, Euler, Matrix4, Color,
} from '@iwsdk/core';

const SKY_SCRAPS = 140;
const ROOM_SCRAPS = 60;
const MAX_ESCAPEES = 6;
const BIRDS = 7;
const HEAD_BUBBLE = 0.58;
const MAX_SHELLS = 14;
const SPARKS = 420;
const SHELL_COLS = [0xff4d6d, 0xffd43b, 0x38bdf8, 0x69db7c, 0xc084fc, 0xff922b, 0xffffff];

const _pos = new Vector3();
const _quat = new Quaternion();
const _euler = new Euler();
const _scale = new Vector3();
const _mat4 = new Matrix4();
const _col = new Color();
const _hidden = new Matrix4().makeScale(0, 0, 0);

function makeScraps(n) {
  return Array.from({ length: n }, () => ({
    active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
    age: 0, life: 1, rx: 0, ry: 0, rz: 0, sx: 0, sy: 0, phase: 0, size: 1, landed: false,
  }));
}

export function createFeel({ worldParent, roomParent, stencilIn, audio }) {
  const geos = [];
  const mats = [];
  const reg = (g) => { geos.push(g); return g; };
  const regM = (m) => { mats.push(m); return m; };

  // ---- curly rubber scrap pools ----
  const scrapGeo = reg(new TorusGeometry(0.035, 0.011, 3, 7, Math.PI * 1.1));
  const skyScrapMat = stencilIn(regM(new MeshStandardMaterial({ roughness: 0.45, metalness: 0, side: DoubleSide })));
  const roomScrapMat = regM(new MeshStandardMaterial({ roughness: 0.45, metalness: 0, side: DoubleSide, emissive: 0x222222 }));
  const skyInst = new InstancedMesh(scrapGeo, skyScrapMat, SKY_SCRAPS);
  const roomInst = new InstancedMesh(scrapGeo, roomScrapMat, ROOM_SCRAPS);
  for (const inst of [skyInst, roomInst]) {
    inst.frustumCulled = false;
    for (let i = 0; i < inst.count; i++) { inst.setMatrixAt(i, _hidden); inst.setColorAt(i, _col.setHex(0xffffff)); }
  }
  worldParent.add(skyInst);
  roomParent.add(roomInst);
  const skyScraps = makeScraps(SKY_SCRAPS);
  const roomScraps = makeScraps(ROOM_SCRAPS);
  let skyCur = 0;
  let roomCur = 0;

  function spawnScrap(pool, inst, cur, x, y, z, vx, vy, vz, color, life, size) {
    const p = pool[cur];
    p.active = true; p.landed = false;
    p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz;
    p.age = 0; p.life = life; p.size = size;
    p.rx = Math.random() * 6; p.ry = Math.random() * 6; p.rz = Math.random() * 6;
    p.sx = (Math.random() - 0.5) * 14; p.sy = (Math.random() - 0.5) * 14;
    p.phase = Math.random() * 6.28;
    inst.setColorAt(cur, _col.setHex(color));
    inst.instanceColor.needsUpdate = true;
  }

  /** Curly latex scraps where a balloon popped (sky). */
  function scraps(x, y, z, color, count = 3) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 0.8 + Math.random() * 1.4;
      spawnScrap(skyScraps, skyInst, skyCur, x, y, z, Math.cos(a) * sp, 0.6 + Math.random() * 1.4, Math.sin(a) * sp * 0.6, color, 1.4 + Math.random() * 0.8, 2.2);
      skyCur = (skyCur + 1) % SKY_SCRAPS;
    }
  }

  // the player's head and the room (kept up to date by update())
  const head = new Vector3(0, 0.2, 1.2);
  let floorY = -1.35;
  let halfW = 0.7;
  let halfH = 0.45;

  /** Where the ray from the head to a sky point crosses the glass, clamped inside the window. */
  function windowPoint(px, py, pz, out) {
    const t = head.z / Math.max(0.01, head.z - pz);
    out.set(
      Math.max(-halfW + 0.08, Math.min(halfW - 0.08, head.x + (px - head.x) * t)),
      Math.max(-halfH + 0.08, Math.min(halfH - 0.08, head.y + (py - head.y) * t)),
      0.02,
    );
    return out;
  }

  /** A puff of scraps that flies out through the window into the room. */
  function roomPuff(px, py, pz, colors, count = 10) {
    windowPoint(px, py, pz, _pos);
    for (let i = 0; i < count; i++) {
      const c = colors[i % colors.length];
      spawnScrap(roomScraps, roomInst, roomCur, _pos.x, _pos.y, _pos.z,
        (Math.random() - 0.5) * 1.4, 0.15 + Math.random() * 0.7, 0.8 + Math.random() * 1.1, c, 3.6, 0.55);
      roomCur = (roomCur + 1) % ROOM_SCRAPS;
    }
  }

  function tickScraps(pool, inst, dt, time, inRoom) {
    let any = false;
    for (let i = 0; i < pool.length; i++) {
      const p = pool[i];
      if (!p.active) continue;
      any = true;
      p.age += dt;
      if (p.age >= p.life) { p.active = false; inst.setMatrixAt(i, _hidden); continue; }
      if (!p.landed) {
        // flutter: strong drag, gentle gravity, side-to-side sway
        const drag = Math.exp(-dt * 2.6);
        p.vx *= drag; p.vz *= drag;
        p.vy = p.vy * drag - 2.4 * dt;
        if (p.vy < -0.55) p.vy = -0.55;
        p.x += (p.vx + Math.sin(time * 7 + p.phase) * 0.35) * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.rx += p.sx * dt; p.ry += p.sy * dt;
        if (inRoom) {
          const dx = p.x - head.x, dy = p.y - head.y, dz = p.z - head.z;
          const d = Math.hypot(dx, dy, dz);
          if (d < HEAD_BUBBLE && d > 1e-4) { const k = (HEAD_BUBBLE - d) / d; p.x += dx * k; p.y += dy * k; p.z += dz * k; }
          if (p.z < 0.03) { p.z = 0.03; p.vz = Math.abs(p.vz); }
          if (p.y <= floorY + 0.01) { p.y = floorY + 0.01; p.landed = true; p.rx = Math.PI * 0.5; }
        }
      }
      const fade = Math.min(1, (p.life - p.age) / 0.45);
      _euler.set(p.rx, p.ry, p.rz);
      _quat.setFromEuler(_euler);
      _scale.setScalar(p.size * fade);
      _mat4.compose(_pos.set(p.x, p.y, p.z), _quat, _scale);
      inst.setMatrixAt(i, _mat4);
    }
    if (any) inst.instanceMatrix.needsUpdate = true;
  }

  // ---- pfffrt escaping balloons (sky copy + room copy each) ----
  const escGeo = reg(new SphereGeometry(0.15, 12, 9));
  escGeo.scale(1, 1.14, 1);
  const escapees = [];
  for (let i = 0; i < MAX_ESCAPEES; i++) {
    const skyMat = stencilIn(regM(new MeshStandardMaterial({ roughness: 0.35, metalness: 0 })));
    const roomMat = regM(new MeshStandardMaterial({ roughness: 0.35, metalness: 0, emissive: 0x1a1a1a }));
    const sky = new Mesh(escGeo, skyMat);
    const room = new Mesh(escGeo, roomMat);
    sky.visible = false; room.visible = false;
    worldParent.add(sky); roomParent.add(room);
    escapees.push({
      active: false, sky, room, skyMat, roomMat, color: 0xffffff,
      x: 0, y: 0, z: 0, sx: 0, sy: 0, sz: 0, tx: 0, ty: 0, tz: 0,
      age: 0, dur: 2, toRoom: false, phase: 0, puffCd: 0,
    });
  }

  /** A spare balloon breaks free and zips off deflating. toRoom: it flies out into the room. */
  function escape(x, y, z, color, toRoom) {
    const e = escapees.find(q => !q.active);
    if (!e) return false;
    e.active = true;
    e.color = color;
    e.skyMat.color.setHex(color);
    e.roomMat.color.setHex(color);
    e.x = e.sx = x; e.y = e.sy = y; e.z = e.sz = z;
    e.toRoom = toRoom;
    e.age = 0;
    e.phase = Math.random() * 6.28;
    e.puffCd = 0;
    if (toRoom) {
      // aim at a spot in front of the glass, beside the player's head (never into it)
      const side = Math.random() < 0.5 ? -1 : 1;
      e.tx = head.x + side * (0.65 + Math.random() * 0.25);
      e.ty = head.y + 0.1 + Math.random() * 0.3;
      e.tz = Math.max(0.35, Math.min(head.z - 0.2, 0.9));
      e.dur = 1.7 + Math.random() * 0.4;
    } else {
      e.tx = x + (Math.random() - 0.5) * 5;
      e.ty = y + 2.5 + Math.random() * 1.5;
      e.tz = z - 1 - Math.random() * 2;
      e.dur = 1.6 + Math.random() * 0.5;
    }
    e.sky.visible = true;
    e.room.visible = false;
    audio.playRaspberry?.({ x, y, z });
    return true;
  }

  function tickEscapees(dt, time) {
    for (const e of escapees) {
      if (!e.active) continue;
      e.age += dt;
      const t = Math.min(1, e.age / e.dur);
      const ease = t * t * (3 - 2 * t);
      // zig-zag wobble across the straight path, like a balloon letting its air out
      const wob = Math.sin(e.age * 15 + e.phase) * 0.45 * (1 - t * 0.5);
      const wob2 = Math.cos(e.age * 11 + e.phase) * 0.3;
      const zz = e.sz + (e.tz - e.sz) * ease;
      const depthK = zz < 0 ? Math.min(1, -zz / 4) : 0.15;
      e.x = e.sx + (e.tx - e.sx) * ease + wob * depthK + wob * 0.12;
      e.y = e.sy + (e.ty - e.sy) * ease + wob2 * depthK + wob2 * 0.1;
      e.z = zz;
      if (e.toRoom) {
        const dx = e.x - head.x, dy = e.y - head.y, dz = e.z - head.z;
        const d = Math.hypot(dx, dy, dz);
        if (d < HEAD_BUBBLE && d > 1e-4) { const k = (HEAD_BUBBLE - d) / d; e.x += dx * k; e.y += dy * k; e.z += dz * k; }
      }
      const inRoom = e.z > 0;
      if (inRoom !== e.room.visible) { e.room.visible = inRoom; e.sky.visible = !inRoom; }
      const m = inRoom ? e.room : e.sky;
      const shrink = 1 - t * 0.55;
      const flap = 1 + Math.sin(e.age * 40) * 0.06;
      m.position.set(e.x, e.y, e.z);
      m.scale.set(shrink * flap, shrink / flap, shrink * flap);
      m.rotation.set(Math.sin(e.age * 9) * 0.6, e.age * 6, Math.cos(e.age * 7) * 0.6);
      e.puffCd -= dt;
      if (e.puffCd <= 0 && !inRoom) { e.puffCd = 0.12; scraps(e.x, e.y, e.z, e.color, 1); }
      if (t >= 1) {
        e.active = false;
        e.sky.visible = false;
        e.room.visible = false;
        if (inRoom) {
          for (let i = 0; i < 6; i++) {
            spawnScrap(roomScraps, roomInst, roomCur, e.x, e.y, e.z, (Math.random() - 0.5) * 1.2, Math.random() * 0.9, (Math.random() - 0.5) * 1.2, e.color, 3.0, 0.55);
            roomCur = (roomCur + 1) % ROOM_SCRAPS;
          }
          audio.playBalloonPop?.(4, { x: e.x, y: e.y, z: e.z });
        } else {
          scraps(e.x, e.y, e.z, e.color, 4);
        }
      }
    }
  }

  // ---- a flock of birds across the far sky ----
  const birdGeo = reg(new BufferGeometry());
  birdGeo.setAttribute('position', new Float32BufferAttribute([
    0, 0, 0.05, -0.32, 0.06, -0.02, 0, 0, -0.07,
    0, 0, 0.05, 0, 0, -0.07, 0.32, 0.06, -0.02,
  ], 3));
  birdGeo.computeVertexNormals();
  const birdMat = stencilIn(regM(new MeshBasicMaterial({ color: 0x3b3f5c, side: DoubleSide })));
  const birdInst = new InstancedMesh(birdGeo, birdMat, BIRDS);
  birdInst.frustumCulled = false;
  for (let i = 0; i < BIRDS; i++) birdInst.setMatrixAt(i, _hidden);
  worldParent.add(birdInst);
  const flock = { active: false, x: 0, y: 0, z: -15, dir: 1, cd: 9, chirpCd: 0 };
  const birdOffsets = Array.from({ length: BIRDS }, (_, i) => ({
    dx: -Math.abs(i - 3) * 0.7 - Math.random() * 0.2, dy: (i - 3) * 0.28 + Math.random() * 0.15, ph: Math.random() * 6.28,
  }));

  function tickBirds(dt, time, skyY) {
    if (!flock.active) {
      flock.cd -= dt;
      if (flock.cd <= 0) {
        flock.active = true;
        flock.dir = Math.random() < 0.5 ? 1 : -1;
        flock.x = -flock.dir * 16;
        flock.y = skyY + 2.4 + Math.random() * 1.6;
        flock.z = -14 - Math.random() * 4;
        flock.chirpCd = 1.5;
      }
      return;
    }
    flock.x += flock.dir * 2.1 * dt;
    flock.chirpCd -= dt;
    if (flock.chirpCd <= 0 && Math.abs(flock.x) < 7) {
      flock.chirpCd = 1.2 + Math.random() * 2;
      audio.playBirdChirp?.({ x: flock.x * 0.3, y: flock.y * 0.5, z: -4 });
    }
    for (let i = 0; i < BIRDS; i++) {
      const o = birdOffsets[i];
      const flap = Math.sin(time * 9 + o.ph);
      _pos.set(flock.x + o.dx * flock.dir, flock.y + o.dy + flap * 0.04, flock.z + (i % 2) * 0.6);
      _euler.set(0, flock.dir > 0 ? -Math.PI * 0.5 : Math.PI * 0.5, 0);
      _quat.setFromEuler(_euler);
      _scale.set(1.3, 1.3 + flap * 1.1, 1.3);
      _mat4.compose(_pos, _quat, _scale);
      birdInst.setMatrixAt(i, _mat4);
    }
    birdInst.instanceMatrix.needsUpdate = true;
    if (Math.abs(flock.x) > 17) {
      flock.active = false;
      flock.cd = 18 + Math.random() * 14;
      for (let i = 0; i < BIRDS; i++) birdInst.setMatrixAt(i, _hidden);
      birdInst.instanceMatrix.needsUpdate = true;
    }
  }

  // ---- big sky firework shells (Kas: "can't see the fireworks, needs more!") ----
  const sparkGeo = reg(new SphereGeometry(1, 6, 4));
  const sparkMat = stencilIn(regM(new MeshBasicMaterial({
    color: 0xffffff, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false,
  })));
  const sparkInst = new InstancedMesh(sparkGeo, sparkMat, SPARKS);
  sparkInst.frustumCulled = false;
  sparkInst.renderOrder = 8;
  for (let i = 0; i < SPARKS; i++) { sparkInst.setMatrixAt(i, _hidden); sparkInst.setColorAt(i, _col.setHex(0xffffff)); }
  worldParent.add(sparkInst);
  const sparks = makeScraps(SPARKS);
  let sparkCur = 0;
  const shells = Array.from({ length: MAX_SHELLS }, () => ({
    active: false, x: 0, y: 0, z: 0, vy: 0, delay: 0, fuse: 0, color: 0xffffff, onBurst: null,
  }));

  function spark(x, y, z, vx, vy, vz, color, life, size) {
    const p = sparks[sparkCur];
    p.active = true; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz;
    p.age = 0; p.life = life; p.size = size; p.phase = Math.random() * 6.28;
    sparkInst.setColorAt(sparkCur, _col.setHex(color));
    sparkInst.instanceColor.needsUpdate = true;
    sparkCur = (sparkCur + 1) % SPARKS;
  }

  /** Launch `count` firework shells from (x, y, z), bursting high in the sky one after another. */
  function skyFireworks(x, y, z, count = 6, onBurst = null, spread = 3.2) {
    let n = 0;
    for (const sh of shells) {
      if (sh.active || n >= count) continue;
      sh.active = true;
      sh.x = x + (Math.random() - 0.5) * spread;
      sh.y = y;
      sh.z = z + (Math.random() - 0.5) * 1.2;
      sh.vy = 5.2 + Math.random() * 1.6;
      sh.delay = n * (0.18 + Math.random() * 0.12);
      sh.fuse = 0.55 + Math.random() * 0.3;
      sh.color = SHELL_COLS[(n + Math.floor(Math.random() * 7)) % SHELL_COLS.length];
      sh.onBurst = onBurst;
      n++;
    }
  }

  function tickFireworks(dt, time) {
    for (const sh of shells) {
      if (!sh.active) continue;
      if (sh.delay > 0) { sh.delay -= dt; continue; }
      sh.y += sh.vy * dt;
      sh.vy -= 3.0 * dt;
      sh.fuse -= dt;
      spark(sh.x, sh.y, sh.z, (Math.random() - 0.5) * 0.3, -0.4, 0, 0xffe7a0, 0.35, 0.05);
      if (sh.fuse <= 0) {
        sh.active = false;
        // a round peony burst plus a few white crackles
        const N = 44;
        for (let i = 0; i < N; i++) {
          const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = Math.sqrt(1 - u * u);
          const sp = 3.4 + Math.random() * 0.8;
          spark(sh.x, sh.y, sh.z, r * Math.cos(a) * sp, u * sp, r * Math.sin(a) * sp * 0.7, sh.color, 1.5 + Math.random() * 0.5, 0.09);
        }
        for (let i = 0; i < 8; i++) {
          spark(sh.x, sh.y, sh.z, (Math.random() - 0.5) * 5, (Math.random() - 0.5) * 5, (Math.random() - 0.5) * 3, 0xffffff, 0.8, 0.06);
        }
        sh.onBurst?.({ x: sh.x, y: sh.y, z: sh.z });
      }
    }
    let any = false;
    for (let i = 0; i < SPARKS; i++) {
      const p = sparks[i];
      if (!p.active) continue;
      any = true;
      p.age += dt;
      if (p.age >= p.life) { p.active = false; sparkInst.setMatrixAt(i, _hidden); continue; }
      const drag = Math.exp(-dt * 1.9);
      p.vx *= drag; p.vy = p.vy * drag - 1.3 * dt; p.vz *= drag;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const k = 1 - p.age / p.life;
      const tw = 0.75 + 0.25 * Math.sin(time * 30 + p.phase);
      _scale.setScalar(p.size * (0.4 + 0.6 * k) * tw);
      _mat4.compose(_pos.set(p.x, p.y, p.z), _quat.identity(), _scale);
      sparkInst.setMatrixAt(i, _mat4);
    }
    if (any) sparkInst.instanceMatrix.needsUpdate = true;
  }

  function update(dt, time, ctx) {
    if (ctx.headLocal) head.copy(ctx.headLocal);
    if (Number.isFinite(ctx.floorY)) floorY = ctx.floorY;
    if (ctx.PW) halfW = ctx.PW * 0.5;
    if (ctx.PH) halfH = ctx.PH * 0.5;
    tickScraps(skyScraps, skyInst, dt, time, false);
    tickScraps(roomScraps, roomInst, dt, time, true);
    tickEscapees(dt, time);
    tickBirds(dt, time, ctx.meadowY ?? -1);
    tickFireworks(dt, time);
  }

  function reapplyStencils() {
    stencilIn(skyScrapMat);
    stencilIn(birdMat);
    stencilIn(sparkMat);
    for (const e of escapees) stencilIn(e.skyMat);
  }

  function dispose() {
    skyInst.removeFromParent(); roomInst.removeFromParent(); birdInst.removeFromParent(); sparkInst.removeFromParent();
    for (const e of escapees) { e.sky.removeFromParent(); e.room.removeFromParent(); }
    for (const g of geos) g.dispose();
    for (const m of mats) m.dispose();
  }

  return { scraps, roomPuff, escape, skyFireworks, update, reapplyStencils, dispose };
}
