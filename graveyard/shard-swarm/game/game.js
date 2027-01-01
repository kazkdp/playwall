// One physical junction, one game clock and independent mouth-local combat frames.
import { Matrix4, Vector3 } from 'three';
import { createChamber } from './chamber.js';
import { R, HEIGHT, FRONT_DEPTH, aimLane } from './layout.js';
import {
  ZONES,
  ZONE_DURATION,
  SLOWMO_SPEED_SCALE,
  MAX_ENERGY,
  GAMEOVER_PRISM_DELAY,
  IDLE_DRAIN_DELAY,
  IDLE_DRAIN_RATE,
  orbCountForStreak,
  computeSkillTier,
  speedForSkillAndComfort,
  stepComfort,
  energyDrainForTier,
  damageGraceForTier,
  refillEnergy,
  pointsForSmash,
  computeMagnetAim,
  shouldTriggerNewRecord,
} from './zones.js';
import { createStudioEnvMap } from './materials.js';
import { createTunnelStage } from './tunnel.js';
import { createCrystalVfx } from './vfx.js';
import { createCharge } from './charge.js';
import { createObstacleDirector } from './obstacles.js';
import { createCrystalAudio } from './audio.js';

const BEST_STORAGE_KEY = 'playwall.shard-swarm.best';
const RING_SAMPLES = 6;
const OPEN_PALM_CURL_MAX = 0.35;       // hard spec threshold: curl < 0.35
const PALM_PUSH_VEL_Z = -0.58;         // snappy forward push velocity toward wall (-Z, m/s)
const PALM_REARM_VEL_Z = -0.22;        // quick re-arm so rapid-fire feels responsive
const SINGLE_COOLDOWN = 0.14;          // snappy rapid-fire cadence
const DUAL_SYNC_WINDOW = 0.145;        // two-hand Mega Push / dual-trigger sync window (s)
const ORB_SPEED = 17.5;                // m/s crisp energy orb flight speed
const MEGA_SPEED = 20.5;               // m/s heavy piercing Mega-Sphere speed
const GATE_SLOWMO_DUR = 0.85;          // dramatic slow-motion beat on Giant Crystal Gate break

// Reusable scratch math objects (zero per-frame heap allocations)
const _aimOut = { x: 0, y: 0, z: -1 };
const _lockOut = { active: false, x: 0, y: 0, z: -2, priority: 0 };
const _fanDir = new Vector3();

function readBestMeters() {
  try {
    const raw = globalThis.localStorage?.getItem(BEST_STORAGE_KEY);
    const val = Number.parseInt(raw, 10);
    return Number.isFinite(val) && val > 0 ? val : 0;
  } catch {
    return 0;
  }
}

function writeBestMeters(meters) {
  try {
    globalThis.localStorage?.setItem(BEST_STORAGE_KEY, String(Math.max(0, Math.floor(meters))));
  } catch { /* storage unavailable */ }
}

function createPalmTracker() {
  const ring = new Array(RING_SAMPLES);
  for (let i = 0; i < RING_SAMPLES; i++) {
    ring[i] = { x: 0, y: 0, z: 0, t: 0, valid: false };
  }
  return {
    ring, lane: -1,
    head: 0,
    armed: true,
    cooldown: 0,
    lastPushAt: -10,
    lastX: 0,
    lastY: 0,
    lastZ: 0.35,
    lastNx: 0,
    lastNy: 0,
    lastNz: -1,

  };
}

function samplePalmVelocityZ(tracker, now) {
  let oldest = null;
  let newest = null;
  for (let i = 0; i < RING_SAMPLES; i++) {
    const s = tracker.ring[i];
    if (!s.valid) continue;
    if (now - s.t > 0.12) continue;
    if (!oldest || s.t < oldest.t) oldest = s;
    if (!newest || s.t > newest.t) newest = s;
  }
  if (!oldest || !newest) return 0;
  const span = newest.t - oldest.t;
  if (span < 0.014) return 0;
  return (newest.z - oldest.z) / span;
}

export default {
  create({ PW: width, PH: height, group, space, world = null, head = null, listener = null }) {
    const chamber = createChamber({group, space, world, head, width, height});
    const PW = 2*R / 1.16, PH = HEIGHT / 1.14;
    const studioEnv = createStudioEnvMap(world?.renderer ?? null);
    const audio = createCrystalAudio({parent: chamber.root, getListener: listener});
    const lanes = chamber.sockets.map(({socket,content,free,def},i)=>{
      socket.updateMatrix();
      const options = {PW, PH, group:content, free, occludedParent:free,
        entrance:i===0 ? {width,height,y:chamber.wallY-HEIGHT/2,depth:FRONT_DEPTH} : null,
        envMap:studioEnv.texture, primary:i===0, tint:def.color};
      const tunnel = createTunnelStage(options);
      const vfx = createCrystalVfx({...options, PW:2*R, PH:HEIGHT,
        onFloorTinkle: (x,y,z)=>audio.playFloorTinkle(x,y,z)});
      const obstacles = createObstacleDirector(options);
      const charge = createCharge(free);
      const lane = {socket,tunnel,vfx,obstacles,charge,def,events:null,
        fromPad:new Matrix4().copy(socket.matrix).invert(),hands:[]};
      lane.events=makeEvents(lane);
      return lane;
    });
    const front = lanes[0];
    chamber.mounted();
    function soundAt(lane) { audio.setSpace(lane.socket.matrix); }
    let power = 0, pending = null, wave = 0, nextWave = 0;
    function cancelCharge() {
      power = 0;
      pending = null;
      for (const lane of lanes) lane.charge.show(null,0,0);
      audio.charge(0);
    }

    const savedBest = readBestMeters();
    const state = {
      chamber: chamber.pose, lanes: lanes.map(l=>({id:l.def.id, pressure:0, waves:0, shots:0})),
      phase: 'ready', // 'ready' | 'playing' | 'gameover'
      score: 0,
      distance: 0,
      best: savedBest,
      initialBest: savedBest,
      energy: MAX_ENERGY,
      skillTier: 0,
      comfort: 0.78,
      zoneIndex: 0,
      zoneTimer: 0,
      streak: 0,
      orbCount: 1,
      slowMoTimer: 0,
      gateSlowMoTimer: 0,
      damageGraceTimer: 0,
      damageFlashTimer: 0,
      refillFlashTimer: 0,
      recordFlashTimer: 0,
      recordCelebrated: false,
      isNewRecord: false,
      idleSinceHitTimer: 0,
      gameOverTimer: 0,
      replayPrismSpawned: false,
      crystalsSmashed: 0,
      panesShattered: 0,
      totalHits: 0,
      gatesBroken: 0,
      megaShots: 0,
      shotsFired: 0,
      shootHintTimer: 0,
      shootHintElapsed: 0,
    };

    const trackers = {
      left: createPalmTracker(),
      right: createPalmTracker(),
    };
    let lastMegaAt = -10;
    let bestSaveTimer = 0;
    let simTime = 0;
    let liveTunnelSpeed = 0.75;
    let learnedShoot = false;

    // A single, non-damaging crawler waits in the original PlayWall tunnel.
    // No input, health drain or wave scheduling is required to reveal it.
    front.obstacles.spawnGuard();

    function startNewRun(originX = 0, originY = 0, originZ = 0.34) {
      cancelCharge();
      state.phase = 'playing';
      state.score = 0;
      state.distance = 0;
      state.initialBest = state.best;
      state.energy = MAX_ENERGY;
      state.skillTier = 0;
      state.comfort = 0.78;
      state.zoneIndex = 0;
      state.zoneTimer = 0;
      state.streak = 0;
      state.orbCount = 1;
      state.slowMoTimer = 0;
      state.gateSlowMoTimer = 0;
      state.damageGraceTimer = 0;
      state.damageFlashTimer = 0;
      state.refillFlashTimer = 0.35;
      state.recordFlashTimer = 0;
      state.recordCelebrated = false;
      state.isNewRecord = false;
      state.idleSinceHitTimer = 0;
      state.gameOverTimer = 0;
      state.replayPrismSpawned = false;
      state.crystalsSmashed = 0;
      state.panesShattered = 0;
      state.totalHits = 0;
      state.gatesBroken = 0;
      state.shotsFired = 0;
      state.megaShots = 0;
      state.shootHintElapsed = 0;
      state.shootHintTimer = learnedShoot ? 0 : 6.5;
      liveTunnelSpeed = 2.4;

      wave = nextWave = 0;
      for(const [i,lane] of lanes.entries()) {
        lane.obstacles.resetForRun();
        lane.tunnel.triggerZoneWash();
        Object.assign(state.lanes[i],{pressure:0,waves:0,shots:0});
      }
      const {tunnel,vfx} = front;
      soundAt(front);
      tunnel.triggerLightFlash(originX, originY, -0.25, ZONES[0].accent, 2.5);
      vfx.spawnShards({
        x: originX, y: originY, z: originZ,
        hitX: originX, hitY: originY,
        count: 20,
        spreadX: 0.16,
        spreadY: 0.16,
        colorHex: ZONES[0].accent,
        speed: 2.6,
        forwardBoost: 0.45,
        scale: 0.25,
        roomSpill: true,
      });
      vfx.spawnImpactRing(originX, originY, originZ, 0xfff8ea, 0.78);
      audio.playRunStart(originX, originY, originZ);
    }

    function finishRun() {
      if (state.phase !== 'playing') return;
      cancelCharge();
      state.phase = 'gameover';
      state.energy = 0;
      state.streak = 0;
      state.orbCount = 1;
      state.gameOverTimer = 0;
      state.replayPrismSpawned = false;
      state.shootHintTimer = 0;
      if (state.distance > state.best) {
        state.best = Math.floor(state.distance);
      }
      if (state.best > state.initialBest && state.initialBest >= 25) {
        state.isNewRecord = true;
      }
      writeBestMeters(state.best);
      for(const lane of lanes) lane.obstacles.clearAllActive();
      audio.playRunComplete(0, 0, 0.12);
    }

    // ---- 4. Firing Actions (Single-Hand 1->3->5 Volley & Two-Hand Mega-Sphere) ----

    function fireVolley(index, originX, originY, originZ, dirX, dirY, dirZ, mega = false, buzzFn = null, blast = 0) {
      const lane=lanes[index];
      const {vfx,obstacles}=lane;
      soundAt(lane);
      if (state.phase === 'playing') {
        state.lanes[index].shots++;
        state.shotsFired += 1;
        if (state.shotsFired >= 2) {
          learnedShoot = true;
          state.shootHintTimer = Math.min(state.shootHintTimer, 0.45);
        }
      }
      // Ensure firing always heads forward into the tunnel (-Z)
      let dx = dirX;
      let dy = dirY;
      let dz = dirZ;
      if (dz > -0.35) {
        dz = -0.92;
        dx *= 0.4;
        dy *= 0.4;
      }
      const dLen = Math.hypot(dx, dy, dz) || 1;
      dx /= dLen; dy /= dLen; dz /= dLen;

      // Generous crystal / switch / gate magnetism
      computeMagnetAim(originX, originY, originZ, dx, dy, dz, obstacles.magnetTargets, _aimOut, {
        maxAngleCos: 0.68,
        blend: chamber.pose.wall ? .94 : mega ? 0.72 : 0.80,
        maxDist: 19.5, intercept: obstacles.intercept,
        orbSpeed: mega ? MEGA_SPEED : blast ? ORB_SPEED*1.1 : ORB_SPEED,
      });

      const zDef = ZONES[state.zoneIndex % ZONES.length];
      const accentHex = state.slowMoTimer > 0 ? 0xffd028 : zDef.accent;

      if (blast) {
        const speed = ORB_SPEED * 1.1;
        vfx.spawnOrb({x:originX,y:originY,z:originZ,power:blast,colorHex:0x54eaff,
          vx:_aimOut.x*speed,vy:_aimOut.y*speed,vz:_aimOut.z*speed});
        vfx.spawnPalmRing(originX,originY,originZ,dx,dy,dz,0x77eeff,true);
        audio.playPalmLaunch(originX,originY,originZ,true,3);
        return;
      }
      if (mega) {
        state.megaShots++;
        // Heavy Mega-Sphere + twin flanking escort orbs!
        vfx.spawnOrb({
          x: originX, y: originY, z: originZ,
          vx: _aimOut.x * MEGA_SPEED,
          vy: _aimOut.y * MEGA_SPEED,
          vz: _aimOut.z * MEGA_SPEED,
          mega: true,
          colorHex: 0xfff8e6,
        });
        for (const s of [-1, 1]) {
          vfx.spawnOrb({
            x: originX + s * 0.08, y: originY, z: originZ,
            vx: (_aimOut.x + s * 0.055) * ORB_SPEED,
            vy: _aimOut.y * ORB_SPEED,
            vz: _aimOut.z * ORB_SPEED,
            mega: false,
            colorHex: accentHex,
          });
        }
        vfx.spawnPalmRing(originX, originY, originZ, _aimOut.x, _aimOut.y, _aimOut.z, 0xfff8e6, true);
        audio.playPalmLaunch(originX, originY, originZ, true, 5);
        buzzFn?.(0.55, 60);
        return;
      }

      const count = orbCountForStreak(state.streak);
      state.orbCount = count;

      // Spread angles for 1 orb -> 3-orb fan -> 5-orb starburst
      for (let k = 0; k < count; k++) {
        let sx = 0;
        let sy = 0;
        if (count === 3) {
          sx = (k - 1) * 0.075;
        } else if (count === 5) {
          // 5-orb starburst: center + 4 crisp radial spokes
          if (k === 1) { sx = -0.09; sy = 0.045; }
          else if (k === 2) { sx = 0.09; sy = 0.045; }
          else if (k === 3) { sx = -0.08; sy = -0.055; }
          else if (k === 4) { sx = 0.08; sy = -0.055; }
        }
        _fanDir.set(_aimOut.x + sx, _aimOut.y + sy, _aimOut.z).normalize();
        vfx.spawnOrb({
          x: originX + sx * 0.25,
          y: originY + sy * 0.25,
          z: originZ,
          vx: _fanDir.x * ORB_SPEED,
          vy: _fanDir.y * ORB_SPEED,
          vz: _fanDir.z * ORB_SPEED,
          mega: false,
          colorHex: k === 0 ? accentHex : zDef.secondary,
        });
      }

      vfx.spawnPalmRing(originX, originY, originZ, _aimOut.x, _aimOut.y, _aimOut.z, accentHex, false);
      audio.playPalmLaunch(originX, originY, originZ, false, count);
      buzzFn?.(0.28, 35);
    }

    // Select a mouth per hand, independently of head orientation. A switch of
    // axes must never turn an old world-space sample into a new push.
    const point=new Vector3(), normal=new Vector3();
    const localGrip={left:{},right:{}};
    function clearHistory(tr) {
      for(const sample of tr.ring) sample.valid=false;
      tr.lastPushAt=-10;
      tr.lane=-1;
      tr.armed=true;
    }
    function processHands(dt, hands) {
      for(const lane of lanes) {
        lane.hands.length=0;
        lane.vfx.setAimLock(false);
        lane.charge.show(null,0,0);
      }
      let leftSeen=false, rightSeen=false;
      trackers.left.cooldown = Math.max(0, trackers.left.cooldown - dt);
      trackers.right.cooldown = Math.max(0, trackers.right.cooldown - dt);

      let flat = false, tracked = false;
      let leftFired = false;
      let rightFired = false;
      let leftBuzz = null;
      let rightBuzz = null;

      for (let i = 0; i < hands.length; i++) {
        const h = hands[i];
        const side = h.id === 'left' ? 'left' : 'right';
        const tr = trackers[side];
        const palm=h.shape?.palm;
        const dir=h.shape?.normal ?? h.dir;
        if (!dir || (h.hand && !palm)) continue;
        normal.copy(dir).transformDirection(chamber.toPad);
        const index = aimLane(normal.x,normal.z,tr.lane,chamber.pose.wall ? 1 : lanes.length);
        if(index<0) continue;
        if(tr.lane!==index) clearHistory(tr);
        tr.lane=index;
        if(side==='left') leftSeen=true; else rightSeen=true;
        const lane=lanes[index];
        point.copy(palm ?? h).applyMatrix4(chamber.toPad).applyMatrix4(lane.fromPad);
        normal.transformDirection(lane.fromPad);
        const grip=localGrip[side];
        grip.x=point.x; grip.y=point.y; grip.z=point.z;
        lane.hands.push(grip);
        const buzz = typeof h.buzz === 'function' ? h.buzz : null;
        if (side === 'left') leftBuzz = buzz;
        else rightBuzz = buzz;

        if (h.shape && h.shape.palm && h.shape.normal) {
          // Bare-hand telemetry: Open-Palm Energy Push
          const p = point;
          const n = normal;
          const curl = h.shape.curl;
          if (side === 'right') {
            tracked = true;
            flat = curl < OPEN_PALM_CURL_MAX && n.z < -.18;
          }

          const slot = tr.ring[tr.head];
          slot.x = p.x; slot.y = p.y; slot.z = p.z;
          slot.t = simTime; slot.valid = true;
          tr.head = (tr.head + 1) % RING_SAMPLES;

          tr.lastX = p.x; tr.lastY = p.y; tr.lastZ = p.z;
          // Blend palm normal with slight forward bias toward -Z so open-palm pushes always read cleanly
          let nx = n.x * 0.72;
          let ny = n.y * 0.72;
          let nz = n.z < -0.15 ? n.z * 0.72 - 0.28 : -0.95;
          const nl = Math.hypot(nx, ny, nz) || 1;
          tr.lastNx = nx / nl; tr.lastNy = ny / nl; tr.lastNz = nz / nl;

          const vz = samplePalmVelocityZ(tr, simTime);
          if (vz > PALM_REARM_VEL_Z) tr.armed = true;

          if (curl < OPEN_PALM_CURL_MAX && vz < PALM_PUSH_VEL_Z && tr.armed && tr.cooldown <= 0) {
            tr.armed = false;
            tr.cooldown = SINGLE_COOLDOWN;
            tr.lastPushAt = simTime;
            if (side === 'left') leftFired = true;
            else rightFired = true;
          }
        } else {
          tr.lastX=point.x; tr.lastY=point.y; tr.lastZ=point.z;
          tr.lastNx=normal.x; tr.lastNy=normal.y; tr.lastNz=normal.z;
          if (h.start && tr.cooldown<=0) {
            tr.cooldown=SINGLE_COOLDOWN;
            tr.lastPushAt = simTime;
            if (side === 'left') leftFired = true;
            else rightFired = true;
          }
        }
      }

      const R = trackers.right;
      if (!leftSeen) clearHistory(trackers.left);
      if (!tracked) {
        if (!rightSeen) clearHistory(R);
        cancelCharge();
      } else if (!flat) power=0;
      else if (!pending && R.armed && !R.cooldown && (state.phase!=='gameover'||state.replayPrismSpawned)) {
        power=Math.min(1,power+dt/.82);
      }
      // Live subtle open-palm aim-lock glint (0 extra draw calls — helps bare-hand players aim intuitively!)
      // Each hand can light up its own target even across perpendicular corridors.
      for (let i = 0; i < hands.length; i++) {
        const h = hands[i];
        if (!h) continue;
        const isOpenPalm = !!(h.shape?.palm && h.shape?.normal && h.shape.curl < OPEN_PALM_CURL_MAX);
        if (!isOpenPalm) continue;
        const side = h.id === 'left' ? 'left' : 'right';
        const tr = trackers[side];
        if(tr.lane<0) continue;
        const {vfx,obstacles}=lanes[tr.lane];
        if (computeMagnetAim(tr.lastX, tr.lastY, tr.lastZ, tr.lastNx, tr.lastNy, tr.lastNz, obstacles.magnetTargets, _aimOut, {
          maxAngleCos: 0.72,
          blend: 0.80,
          maxDist: 16.5,
          lockedOut: _lockOut,
        }) && _lockOut.active && _lockOut.priority >= 2.0) {
          const zDef = ZONES[state.zoneIndex % ZONES.length];
          vfx.setAimLock(true, _lockOut.x, _lockOut.y, _lockOut.z, 0.34, state.slowMoTimer > 0 ? 0xffd028 : zDef.accent);

        }
      }


      // Detect Two-Hand Mega Push (simultaneous open palms or simultaneous dual triggers)
      const bothNow = leftFired && rightFired;
      const syncLeft = leftFired && (simTime - trackers.right.lastPushAt <= DUAL_SYNC_WINDOW);
      const syncRight = rightFired && (simTime - trackers.left.lastPushAt <= DUAL_SYNC_WINDOW);

      if (R.lane>=0 && R.lane===trackers.left.lane && (bothNow || syncLeft || syncRight) && (simTime - lastMegaAt > 0.26)) {
        cancelCharge();
        lastMegaAt = simTime;
        const L = trackers.left;
        const R = trackers.right;
        const {vfx}=lanes[R.lane];
        const mx = (L.lastX + R.lastX) * 0.5;
        const my = (L.lastY + R.lastY) * 0.5;
        const mz = (L.lastZ + R.lastZ) * 0.5;
        const dx = (L.lastNx + R.lastNx) * 0.5;
        const dy = (L.lastNy + R.lastNy) * 0.5;
        const dz = (L.lastNz + R.lastNz) * 0.5;
        vfx.spawnPalmRing(L.lastX, L.lastY, L.lastZ, L.lastNx, L.lastNy, L.lastNz, 0xfff8e6, false);
        vfx.spawnPalmRing(R.lastX, R.lastY, R.lastZ, R.lastNx, R.lastNy, R.lastNz, 0xfff8e6, false);
        fireVolley(R.lane,mx, my, mz, dx, dy, dz, true, (amp, ms) => { leftBuzz?.(amp, ms); rightBuzz?.(amp, ms); });
        return;
      }

      if (leftFired) {
        const L = trackers.left;
        fireVolley(L.lane,L.lastX, L.lastY, L.lastZ, L.lastNx, L.lastNy, L.lastNz, false, leftBuzz);
      }
      // Reserve the original two-hand sync window. Snapshot aim at release.
      if (rightFired && !tracked) {
        fireVolley(R.lane,R.lastX,R.lastY,R.lastZ,R.lastNx,R.lastNy,R.lastNz,false,rightBuzz);
      } else if (rightFired && power >= .21 && !pending) {
        pending={lane:R.lane,at:simTime, power, x:R.lastX,y:R.lastY,z:R.lastZ,
          dx:R.lastNx,dy:R.lastNy,dz:R.lastNz};
        power=0;
      }
      if (pending && simTime-pending.at>DUAL_SYNC_WINDOW) {
        const shot=pending;
        pending=null;
        fireVolley(shot.lane,shot.x,shot.y,shot.z,shot.dx,shot.dy,shot.dz,false,null,shot.power);
      }
      if (R.lane>=0 && power) lanes[R.lane].charge.show(R,simTime,power);
      audio.charge(power);
    }

    // Impacts stay in the same coordinate system as the shot that hit.

    function makeEvents({tunnel,vfx}) {
      return {
        onMenuPrismSmash(p) {
          startNewRun(p.x, p.y, p.z);
        },

        onGiantGateBreak(wasAuto = false) {
          state.gatesBroken++;
          state.zoneIndex++;
          state.zoneTimer = 0;
          const nextZone = ZONES[state.zoneIndex % ZONES.length];
          if (!wasAuto) {
            state.gateSlowMoTimer = GATE_SLOWMO_DUR;
            state.score += pointsForSmash('gate', state.orbCount, false);
            state.energy = refillEnergy(state.energy, 20);
            state.refillFlashTimer = 0.40;
            state.idleSinceHitTimer = 0;
            state.comfort = stepComfort(state.comfort, 0.12);
          }
          for (const lane of lanes) lane.tunnel.triggerZoneWash();

          vfx.spawnSplinters({
            x: 0, y: 0, z: -0.18,
            count: 54,
            accentHex: nextZone.accent,
            spreadX: PW * 0.44,
            spreadY: PH * 0.38,
            roomSpill: true,
            forwardBoost: 2.2,
          });
          vfx.spawnImpactRing(0, 0, -0.5, nextZone.accent, Math.max(PW, PH) * 1.15);
          tunnel.triggerLightFlash(0, 0, -2.5, nextZone.accent, 3.2);
          audio.playGiantGateBreak(0, 0, -1.2);
        },

        onBurst(b,radius) {
          vfx.spawnImpactRing(b.x,b.y,b.z,0x84faff,radius*2);
          audio.playGlassShatter(b.x,b.y,b.z,true,1);
        },

        onCrystalHit(c, fromRoom = false) {
          if(c.guard && !chamber.pose.unlocked) {
            chamber.pose.unlocked=true;
            startNewRun(c.x,c.y,c.z);
          }
          const prevOrbs = state.orbCount;
          state.crystalsSmashed++;
          state.totalHits++;
          state.streak++;
          state.orbCount = orbCountForStreak(state.streak);
          state.score += pointsForSmash('cube', state.orbCount, fromRoom);
          state.energy = refillEnergy(state.energy, fromRoom ? 12 : 8);
          state.refillFlashTimer = 0.28;
          state.idleSinceHitTimer = 0;
          state.comfort = stepComfort(state.comfort, 0.09);
          vfx.spawnShards({
            x: c.x, y: c.y, z: c.z,
            hitX: c.x, hitY: c.y,
            count: 22,
            spreadX: 0.13,
            spreadY: 0.13,
            colorHex: c.colorHex,
            speed: fromRoom ? 2.4 : 2.9,
            forwardBoost: fromRoom ? 0.35 : (c.z > -4.0 ? 1.6 : 0.2),
            scale: 0.19,
            roomSpill: fromRoom || c.z > -4.0,
          });
          vfx.spawnImpactRing(c.x, c.y, c.z, c.colorHex, fromRoom ? 0.48 : 0.56);
          tunnel.triggerLightFlash(c.x, c.y, Math.min(-0.15, c.z), c.colorHex, 1.9);
          audio.playGlassShatter(c.x,c.y,c.z,false,.5);
          audio.playCrystalChime(c.x, c.y, c.z, state.streak);
          if (state.orbCount > prevOrbs) {
            audio.playStreakTierUp(c.x, c.y, c.z, state.orbCount);
          }
        },

        onWindowShatter(g) {
          if (state.phase !== 'playing') return;
          // Forgiving-to-tense Crystal Energy Bar: light nibbles early (-10), deeper stakes late (-30),
          // with post-hit grace and invisible comfort slowdown so kids never spiral into frustration!
          state.streak = 0;
          state.orbCount = 1;
          state.comfort = stepComfort(state.comfort, -0.22);

          if (state.damageGraceTimer <= 0) {
            const drain = energyDrainForTier(state.skillTier);
            state.energy = Math.max(0, state.energy - drain);
            state.damageGraceTimer = damageGraceForTier(state.skillTier);
            state.damageFlashTimer = 0.45;
          }

          const zDef = ZONES[state.zoneIndex % ZONES.length];
          vfx.spawnShards({
            x: g.x, y: g.y, z: 0.02,
            count: 14,
            spreadX: g.w * 0.40,
            spreadY: g.h * 0.36,
            colorHex: g.colorHex,
            speed: 2.1,
            forwardBoost: 1.65,
            scale: 0.22,
            roomSpill: true,
          });
          vfx.spawnSplinters({
            x: g.x, y: g.y, z: 0.02,
            count: 24,
            accentHex: zDef.accent,
            spreadX: g.w * 0.42,
            spreadY: g.h * 0.36,
            roomSpill: true,
            forwardBoost: 1.5,
          });
          audio.playWindowSoftThud(g.x, g.y, 0.05);

          if (state.energy <= 0) {
            finishRun();
          }
        },
      };
    }

    // ---- 6. Per-Frame Game Loop ----

    let playingLast=false, lastOpen=0;
    function update(rawDt, t, _touches, hands=[]) {
      const dt = Math.min(0.05, Math.max(0.001, rawDt));
      const pose=chamber.update(dt,t);
      // Give the player the entire approach, regardless of headset warm-up.
      if(state.phase==='ready' && chamber.unfolding()) return;
      front.tunnel.setEntrance(pose.wall);
      const {obstacles,tunnel,vfx,events}=front;
      if(pose.open>0 && !lastOpen) {
        for (let i=1;i<lanes.length;i++) {
          soundAt(lanes[i]);
          audio.playSwitchSlam(0,0,0);
          lanes[i].tunnel.triggerZoneWash();
        }
      }
      lastOpen=pose.open;
      if(!pose.active) {
        if(playingLast) {
          cancelCharge();
          clearHistory(trackers.left);
          clearHistory(trackers.right);
          audio.update(0,{active:false,slowMoMix:0});
        }
        playingLast=false;
        for(const lane of lanes) {
          lane.tunnel.setHud(false);
          lane.vfx.setAimLock(false);
          // Let the opening hit finish shattering while the wave clock waits.
          lane.vfx.update(dt,t,{floorY:-HEIGHT/2,accentColor:lane.tunnel.liveAccent,tunnelSpeed:0});
          lane.tunnel.update(dt,t,{phase:state.phase,zoneIndex:state.zoneIndex,shootHintAlpha:0});
        }
        return;
      }
      playingLast=true;
      simTime+=dt;
      soundAt(front);

      // Timers for slow-mo, grace window, HUD flashes & gameover settle beat
      if (state.slowMoTimer > 0) state.slowMoTimer = Math.max(0, state.slowMoTimer - dt);
      if (state.gateSlowMoTimer > 0) state.gateSlowMoTimer = Math.max(0, state.gateSlowMoTimer - dt);
      if (state.damageGraceTimer > 0) state.damageGraceTimer = Math.max(0, state.damageGraceTimer - dt);
      if (state.damageFlashTimer > 0) state.damageFlashTimer = Math.max(0, state.damageFlashTimer - dt);
      if (state.refillFlashTimer > 0) state.refillFlashTimer = Math.max(0, state.refillFlashTimer - dt);
      if (state.recordFlashTimer > 0) state.recordFlashTimer = Math.max(0, state.recordFlashTimer - dt);
      if (state.phase === 'playing' && state.shootHintTimer > 0) {
        state.shootHintElapsed += dt;
        state.shootHintTimer = Math.max(0, state.shootHintTimer - dt);
      }
      const shootHintAlpha = state.phase === 'playing' && state.shootHintTimer > 0
        ? Math.min(1, state.shootHintElapsed / 0.25) * Math.min(1, state.shootHintTimer / 0.45)
        : 0;

      const goldenSlow = state.slowMoTimer > 0 ? Math.min(1, state.slowMoTimer / 0.45) : 0;
      const gateSlow = state.gateSlowMoTimer > 0 ? Math.min(1, state.gateSlowMoTimer / 0.35) : 0;
      const slowMoMix = Math.max(goldenSlow, gateSlow);

      let targetSpeed = 2.25;
      if (state.phase === 'playing') {
        state.skillTier = computeSkillTier(
          state.crystalsSmashed,
          Math.max(0,state.crystalsSmashed-4),
          state.totalHits,
          state.distance,
          state.zoneIndex,
        );
        const baseSpeed = speedForSkillAndComfort(state.skillTier, state.zoneIndex, state.comfort);
        const speedScale = gateSlow > 0.01
          ? (1 - gateSlow * 0.72)
          : (1 - goldenSlow * (1 - SLOWMO_SPEED_SCALE));
        targetSpeed = baseSpeed * speedScale;
      } else if (state.phase === 'gameover') {
        targetSpeed = 0.0;
        state.gameOverTimer += dt;
        if (!state.replayPrismSpawned && state.gameOverTimer >= GAMEOVER_PRISM_DELAY) {
          state.replayPrismSpawned = true;
          obstacles.spawnMenuPrism(true, ZONES[state.zoneIndex % ZONES.length].accent);
        }
      }

      liveTunnelSpeed += (targetSpeed - liveTunnelSpeed) * (1 - Math.exp(-3.6 * dt));
      const tunnelSpeed = liveTunnelSpeed;

      if (state.phase === 'playing') {
        // Distance counter, once-per-run celebratory New-Record gold glint & gentle unattended drain
        state.distance += tunnelSpeed * dt;
        state.idleSinceHitTimer += dt;

        // Gentle unattended energy decay so putting hands down cleanly ends the run instead of auto-playing forever
        if (state.idleSinceHitTimer > IDLE_DRAIN_DELAY) {
          state.energy = Math.max(0, state.energy - IDLE_DRAIN_RATE * dt);
          if (state.energy <= 0) {
            finishRun();
          }
        }

        if (shouldTriggerNewRecord(state.distance, state.initialBest, state.recordCelebrated)) {
          state.recordCelebrated = true;
          state.isNewRecord = true;
          state.recordFlashTimer = 3.2;
          vfx.spawnSplinters({
            x: 0, y: PH * 0.44, z: 0.06,
            count: 18,
            accentHex: 0xffd028,
            spreadX: 0.24,
            spreadY: 0.04,
            roomSpill: true,
            forwardBoost: 0.55,
          });
          tunnel.triggerLightFlash(0, PH * 0.36, -0.35, 0xffd028, 2.2);
          audio.playNewRecordFanfare(0, PH * 0.44, 0.08);
        }

        if (state.distance > state.best) {
          state.best = Math.floor(state.distance);
          bestSaveTimer += dt;
          if (bestSaveTimer > 1.5) {
            bestSaveTimer = 0;
            writeBestMeters(state.best);
          }
        }

        // Only schedule Giant Crystal Gate zone transitions once the child reaches comfortable mastery (Tier 4+)
        if (state.skillTier >= 4) {
          state.zoneTimer += dt;
          if (state.zoneTimer >= ZONE_DURATION) {
            events.onGiantGateBreak(true);
          }
        }
      }

      // 1. Update dual-bus synthwave music sequencer (soft ambient in ready/gameover, full groove when playing!)
      const beatPulse = audio.update(dt, {
        zoneIndex: state.zoneIndex,
        streak: state.streak,
        slowMoMix,
        active: state.phase === 'playing',
      });

      processHands(dt,hands);
      front.obstacles.processBreacherHands(front.hands,events);

      // A shared cadence preserves the original pressure as new mouths open.
      // Alternating packs overlap in transit, but the player's energy is shared.
      if(state.phase==='playing' && (nextWave-=dt)<=0) {
        const index=pose.wall ? 0 : wave%lanes.length, lane=lanes[index];
        lane.obstacles.spawn(state.skillTier,wave++);
        state.lanes[index].waves++;
        nextWave=Math.max(.85,1.95-state.skillTier*.15)+(1-state.comfort)*.55;
        soundAt(lane);
        audio.playGlassCrack(0,0,-.3);
      }
      const vfxDt = gateSlow > .05 ? dt*(1-gateSlow*.55) : dt;
      for(let i=0;i<(pose.wall ? 1 : lanes.length);i++){
        const lane=lanes[i];
        const {obstacles,tunnel,vfx,events}=lane;
        soundAt(lane);
        tunnel.setHud(true);
        tunnel.update(dt,t,{
          phase:state.phase,zoneIndex:state.zoneIndex,beatPulse,slowMoMix,
          score:state.score,distMeters:state.distance,bestMeters:state.best,
          energy:state.energy,orbCount:state.orbCount,recordFlash:state.recordFlashTimer,
          damageFlash:state.damageFlashTimer,refillFlash:state.refillFlashTimer,
          isNewRecord:state.isNewRecord,shootHintAlpha:i===0?shootHintAlpha:0,orbs:vfx.orbs,
        });
        obstacles.update(dt,simTime,{speed:tunnelSpeed,events,wall:pose.wall});
        vfx.update(vfxDt,simTime,{floorY:-HEIGHT/2,accentColor:tunnel.liveAccent,tunnelSpeed});
        for(let j=0;j<vfx.orbs.length;j++) {
          const o=vfx.orbs[j];
          if(o.active && obstacles.testOrbHits(o,events)) vfx.deactivateOrb(j);
        }
        const pressure=obstacles.threat();
        chamber.leds.signal.value[i]=state.lanes[i].pressure=pressure;
      }
    }

    // ---- 7. Clean Disposal ----
    function dispose() {
      if (state.distance > state.best) state.best = Math.floor(state.distance);
      writeBestMeters(state.best);

      audio.dispose();
      for(const lane of lanes) {
        lane.charge.dispose();
        lane.obstacles.dispose();
        lane.vfx.dispose();
        lane.tunnel.dispose();
      }
      chamber.dispose();
      studioEnv.dispose();
    }

    return {
      update,
      state,
      startNewRun,
      dispose,
    };
  },
};
