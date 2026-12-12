// Balloon Mania — Main PlayWall Mixed Reality game pod controller.
// Wires Studio Reflection EnvMap, Curved Brass Boiler Arch & Bubbling Glass
// Tubes, Physically Slappable Wall Button, Two-Handed X-Cross & Figure-8 Floor
// Pit Choreography, Slow-Mo Frost Bullet-Time, 5-Hit Golden Pinata Boss,
// Open-Palm Boom Bowling, 3-State Bare-Hand Tactile Physics, Sealed Spatial
// Containment, Silk Ribbons, Dual-Bus Audio, and Bare-Hand Cutout Occlusion.
import { Group, Matrix4, Vector3, Quaternion } from '@iwsdk/core';
import {
  MAX_BALLOONS, RIBBON_SWEEP_R, WAVE_PALETTES, SLOW_MO_DUR,
  clamp, clamp01, createCalib, stepCalib, strikeZoneY,
  closestPointOnSegDistSq, createHandFilter, stepHandFilter,
  createClapDetector, stepClapDetector,
  createWaveDirector, startWave, stepSlowMo,
  computeVolleyArcTargets, pitVolleyVelocity,
} from './logic.js';
import { createStudioEnv } from './studio-env.js';
import { createSpatialRoom } from './spatial-room.js';
import { createChamberAndPit } from './chamber-and-pit.js';
import { createBalloonSystem } from './balloon-system.js';
import { createVfxRibbons } from './vfx-ribbons.js';
import { createAudioEngine } from './audio.js';
import { createHandCutout } from './hand-cutout.js';

export default {
  create({ PW, PH, group, room, head, listener, world }) {
    const stageRoot = new Group();
    stageRoot.name = 'balloon-mania-stage';
    const stageEntity = world?.createTransformEntity?.(stageRoot) || null;
    if (!stageEntity) group.add(stageRoot);

    const getFloorY = () => (typeof room?.floor === 'number' && Number.isFinite(room.floor)
      ? room.floor
      : -(PH * 0.5 + 0.55));

    // Shared procedural 512x256 studio softbox reflection map + GPU PMREM prefiltered cubemap for PBR brass
    const studioEnv = createStudioEnv(world?.renderer);
    const maxAniso = world?.renderer?.capabilities?.getMaxAnisotropy?.() || 4;

    const spatialRoom = createSpatialRoom({ parent: stageRoot, world, PW, getFloorY, pitRadius: 0.43 });
    const chamber = createChamberAndPit({
      parent: stageRoot,
      PW,
      PH,
      floorY: getFloorY(),
      envMap: studioEnv.pmremEnvMap,
      maxAniso,
      initialPitPos: spatialRoom.pitPos,
    });
    const balloons = createBalloonSystem({ parent: stageRoot, PW, PH, envMap: studioEnv.equirectTex });
    const vfx = createVfxRibbons({ parent: stageRoot });
    const audio = createAudioEngine(listener);
    const handCutout = createHandCutout(world);

    balloons.setWallHalf(chamber.wallHalf.x, chamber.wallHalf.y);
    balloons.setPitRadius(chamber.pitRadius);

    const warmMaterials = [
      ...spatialRoom.warmMaterials,
      ...chamber.warmMaterials,
      ...balloons.warmMaterials,
      ...vfx.warmMaterials,
      handCutout.material,
    ].filter(m => m && !/instance(Matrix|Color)/.test(m.vertexShader || '')); // instanced shaders only compile on their InstancedMesh (warmed with the game group)

    const calib = createCalib();
    const director = createWaveDirector();
    startWave(director, 1);

    let started = false;
    let elapsed = 0;
    let disposed = false;
    let buttonCd = 0;
    let ventPuffCd = 0;
    let guideEmitted = false;
    let pendingVolleyTargets = null;
    let bossRef = null;
    let bossSpotT = 0;
    let openingSeeded = false;

    const clapDet = createClapDetector();
    const livePalms = {
      left: { x: 0, y: 0, z: 0, ok: false },
      right: { x: 0, y: 0, z: 0, ok: false },
    };
    const _bossSpot = { x: 0, y: 0, z: 0, alpha: 0 };

    const handTrack = {
      left: createHandTracker('left'),
      right: createHandTracker('right'),
    };

    function createHandTracker(side) {
      return {
        side,
        filter: createHandFilter(),
        hasPrev: false,
        px: 0, py: 0, pz: 0.9,
        tipPx: 0, tipPy: 0, tipPz: 0.9,
        strokeCount: 0,
        wasRibbon: false,
        rippleCd: 0,
      };
    }

    const _invWall = new Matrix4();
    const _wPos = new Vector3();
    const _wQuat = new Quaternion();
    const _wScale = new Vector3();
    const _eyeLocal = new Vector3(0, 0.05, 1.35);
    const _tmpWorld = new Vector3();
    const _segHit = { x: 0, y: 0, z: 0, u: 0 };
    const _sliceHits = [];

    // Desktop mouse/keyboard preview fallback (cleanly removed in dispose)
    const mouse = { active: false, down: false, x: 0, y: 0, z: 0.88, idleT: 99 };
    const onPointerMove = e => {
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = -(e.clientY / Math.max(1, window.innerHeight)) * 2 + 1;
      mouse.x = nx * (PW * 0.65);
      mouse.y = ny * (PH * 0.55);
      mouse.active = true;
      mouse.idleT = 0;
    };
    const onPointerDown = e => { onPointerMove(e); mouse.down = true; };
    const onPointerUp = () => { mouse.down = false; };
    const onKeyDown = e => {
      if (!started || disposed) return;
      if (e.key === '1') jumpToBeat('leak');
      else if (e.key === '2') jumpToBeat('pit');
      else if (e.key === '3') jumpToBeat('flood');
      else if (e.key === 'b' || e.key === 'B') spawnSpecialBalloon('boom');
      else if (e.key === 'f' || e.key === 'F') spawnSpecialBalloon('frost');
      else if (e.key === 'p' || e.key === 'P') spawnSpecialBalloon('pinata');
      else if (e.key === 'c' || e.key === 'C') triggerClapAt(0, _eyeLocal.y - 0.18, Math.max(0.55, _eyeLocal.z - 0.52));
      else if (e.code === 'Space') triggerWallButton();
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('pointermove', onPointerMove, { passive: true });
      window.addEventListener('pointerdown', onPointerDown, { passive: true });
      window.addEventListener('pointerup', onPointerUp, { passive: true });
      window.addEventListener('keydown', onKeyDown);
    }

    function toWorld(lx, ly, lz) {
      _tmpWorld.set(lx, ly, lz);
      stageRoot.localToWorld(_tmpWorld);
      return _tmpWorld;
    }

    function currentPalette() {
      return WAVE_PALETTES[director.paletteIndex % WAVE_PALETTES.length];
    }

    function pickColor() {
      const pal = currentPalette();
      return pal.colors[Math.floor(Math.random() * pal.colors.length)];
    }

    function emitPipeSteam() {
      for (const v of chamber.ventPositions) {
        vfx.steamPuff(v.x, v.y, v.z, (v.x < 0 ? -0.25 : 0.25), 0.95, 0.25);
      }
    }

    // ---- Balloon Spawners (Standard, Boom, Slow-Mo Frost, 5-Hit Golden Pinata Boss) ----
    function spawnFromWall(isFlood = false, kind = 'normal') {
      if (balloons.activeCount >= MAX_BALLOONS) return null;
      const floorY = getFloorY();
      const zone = strikeZoneY(floorY, Number.isFinite(calib.baseY) ? calib.baseY : floorY + 1.55);
      const pal = currentPalette();
      const hw = chamber.wallHalf.x * (kind === 'pinata' ? 0.22 : (isFlood ? 0.80 : 0.34));
      const hh = chamber.wallHalf.y * (kind === 'pinata' ? 0.25 : (isFlood ? 0.72 : 0.45));
      const x = (Math.random() * 2 - 1) * hw;
      const y = clamp((Math.random() * 2 - 1) * hh, zone.low - 0.10, zone.high + 0.08);
      const z = (kind === 'boom' || kind === 'pinata') ? -0.32 : -0.22 - Math.random() * 0.25;
      const vz = kind === 'pinata' ? 1.15 : (isFlood ? (1.45 + Math.random() * 1.45) : (0.65 + Math.random() * 0.45));
      const vx = (Math.random() - 0.5) * (kind === 'pinata' ? 0.25 : (isFlood ? 1.35 : 0.48));
      const vy = (Math.random() - 0.5) * (kind === 'pinata' ? 0.20 : (isFlood ? 0.85 : 0.32));

      let radius = 0.112 + Math.random() * 0.032;
      let colorHex = pickColor();
      if (kind === 'boom') {
        radius = 0.205 + Math.random() * 0.025;
        colorHex = pal.boom;
      } else if (kind === 'frost') {
        radius = 0.155;
        colorHex = pal.frost;
      } else if (kind === 'pinata') {
        radius = 0.255;
        colorHex = pal.pinata;
      }

      return balloons.spawn({
        x, y, z,
        vx, vy, vz,
        radius,
        colorHex,
        kind,
        pitBallistic: false,
        gravity: 0,
        targetY: kind === 'pinata' ? zone.mid : zone.low + Math.random() * (zone.high - zone.low),
      });
    }

    function onPinataSpawned(b) {
      if (!b) return;
      bossRef = b;
      bossSpotT = 2.65;
      emitPipeSteam();
      vfx.shockRing(0, 0.04, 0.14, 0, 0, 1, 0xffd24d, 0.92, 0.28);
      audio.pinataEntrance(toWorld(0, 0.06, 0.14));
    }

    function spawnSpecialBalloon(kind = 'boom') {
      const b = spawnFromWall(true, kind);
      if (b) {
        if (kind === 'pinata') {
          onPinataSpawned(b);
        } else {
          audio.wallHiss(toWorld(b.px, b.py, 0.1), 0.26);
        }
      }
      return b;
    }

    function triggerClapAt(cx, cy, cz) {
      const popped = balloons.clapSmash(cx, cy, cz, b => handleRupture(b), handlePinataHit);
      vfx.clapBurst(cx, cy, cz);
      audio.clapSmash(toWorld(cx, cy, cz));
      if (popped >= 2) {
        vfx.comboSpark(cx, cy + 0.15, cz, popped >= 3 ? popped : 'star', 0xffe45e, 0.27);
      }
      return popped;
    }

    // Precompute choreographed Beat 2 pit volley (X-Cross, Figure-8, Left/Right Sweeps)
    function prepareVolleyTargets() {
      const floorY = getFloorY();
      const baseEye = Number.isFinite(calib.baseY) ? calib.baseY : floorY + 1.55;
      const zone = strikeZoneY(floorY, baseEye);
      const pit = spatialRoom.pitPos;
      // Rotate gracefully through signature X-Cross (2), Figure-8 (3), Left Sweep (0), Right Sweep (1)
      const seq = [2, 0, 3, 1, 2];
      const pattern = seq[(director.volleysFired + director.wave - 1) % seq.length];
      director.volleyPattern = pattern;
      const count = (pattern === 2 || pattern === 3) ? 6 : (5 + Math.floor(Math.random() * 3));
      const spanX = Math.min(PW * 0.48, 0.84);
      // Peak right at comfortable arm's-length reach directly above/slightly behind the forward pit
      const playerZ = Number.isFinite(calib.z) ? calib.z : 1.40;
      const strikeZ = clamp(pit.z + 0.08, 0.66, Math.max(0.74, playerZ - 0.54));
      return computeVolleyArcTargets(pattern, count, pit, zone, floorY, baseEye, spanX, strikeZ);
    }

    function firePitVolley() {
      const pit = spatialRoom.pitPos;
      const targets = pendingVolleyTargets || prepareVolleyTargets();
      pendingVolleyTargets = null;

      audio.pitLaunch(toWorld(pit.x, pit.y + 0.15, pit.z));
      vfx.shockRing(pit.x, pit.y + 0.05, pit.z, 0, 1, 0, 0xffd14d, chamber.pitRadius * 2.4, 0.22);

      // Inject 1 Slow-Mo Frost Balloon on volley #2 so players experience bullet-time silk ribbons!
      const includeFrost = !director.frostSpawnedPit && director.volleysFired >= 1;
      const frostIdx = includeFrost ? Math.floor(targets.length * 0.5) : -1;
      if (includeFrost) director.frostSpawnedPit = true;

      const pal = currentPalette();
      const gravity = 3.15;
      for (let i = 0; i < targets.length; i++) {
        if (balloons.activeCount >= MAX_BALLOONS) break;
        const tgt = targets[i];
        const isFrost = i === frostIdx;
        const vel = pitVolleyVelocity(pit, tgt.x, tgt.y, tgt.z, gravity);
        const startY = pit.y - 0.18 - tgt.stagger * 1.15;
        balloons.spawn({
          x: pit.x + (Math.random() - 0.5) * 0.14,
          y: startY,
          z: pit.z + (Math.random() - 0.5) * 0.14,
          vx: vel.vx,
          vy: vel.vy + tgt.stagger * 1.35,
          vz: vel.vz,
          radius: isFrost ? 0.152 : (0.118 + Math.random() * 0.022),
          colorHex: isFrost ? pal.frost : pickColor(),
          kind: isFrost ? 'frost' : 'normal',
          pitBallistic: true,
          gravity,
          targetY: tgt.y,
        });
      }
    }

    // ---- Physically Slappable Red-Enamel Brass Wall Button Action ----
    function triggerWallButton() {
      if (buttonCd > 0) return;
      buttonCd = 0.72;
      chamber.pressButton();
      const bp = chamber.buttonPos;
      audio.buttonSlap(toWorld(bp.x, bp.y, bp.z));
      vfx.shockRing(bp.x, bp.y, bp.z + 0.01, 0, 0, 1, 0xffd14d, 0.34, 0.18);
      emitPipeSteam();

      if (director.beat === 'leak') {
        // Eject a lively 4-balloon puff right out of the cracked shutters!
        for (let i = 0; i < 4; i++) spawnFromWall(false, 'normal');
        director.pressure = Math.min(0.65, director.pressure + 0.14);
      } else if (director.beat === 'pit') {
        // Fire the next choreographed pit volley immediately!
        if (director.volleysFired < director.volleysGoal) {
          director.volleyTimer = Math.min(director.volleyTimer, 0.35);
        }
      } else if (director.beat === 'buildup') {
        // Slam the button to manually blow open the Beat 3 Flood right now!
        director.beatT = 2.0;
      } else if (director.beat === 'flood') {
        // Vent steam & launch a bonus Boom Balloon to bowl into the crowd!
        spawnSpecialBalloon('boom');
      }
    }

    function jumpToBeat(beat) {
      director.beat = beat;
      director.beatT = 0;
      director.pitTelegraph = 0;
      director.frameShake = 0;
      guideEmitted = false;
      pendingVolleyTargets = null;
      if (beat === 'leak') {
        director.leakPops = 0;
        director.leakSpawnT = 0.1;
        openingSeeded = false;
      } else if (beat === 'pit') {
        director.volleysFired = 0;
        director.volleyTimer = 0.55;
        director.volleyPending = false;
        director.frostSpawnedPit = false;
      } else if (beat === 'flood') {
        director.floodSpawned = 0;
        director.floodPopped = 0;
        director.floodBoomsSpawned = 0;
        director.floodFrostSpawned = 0;
        director.pinataSpawned = false;
        director.floodSpawnAcc = 0;
        audio.pitLaunch(toWorld(0, 0, 0.1));
        emitPipeSteam();
      }
    }

    // ---- Escalating Multi-Hit Golden Pinata Boss Feedback ----
    function handlePinataHit(b, hitsDone, maxHp, isFinal) {
      director.combo++;
      director.comboTimer = 2.0;
      if (director.combo > director.bestCombo) director.bestCombo = director.combo;
      chamber.triggerCounterPop();

      const wPos = toWorld(b.px, b.py, b.pz);
      const frac = hitsDone / Math.max(1, maxHp);
      vfx.pinataHitBurst(b.px, b.py, b.pz, frac);
      vfx.comboSpark(b.px, b.py + 0.22, b.pz, isFinal ? '+5' : (hitsDone + 1), 0xffe45e, isFinal ? 0.30 : 0.22);
      audio.pinataHit(wPos, hitsDone, maxHp);
      if (isFinal) {
        emitPipeSteam();
      }
    }

    // ---- Central Rupture Handler ----
    function handleRupture(b, strokeIdxOverride = -1) {
      director.totalPops++;
      director.combo++;
      director.comboTimer = 1.65;
      if (director.combo > director.bestCombo) director.bestCombo = director.combo;
      chamber.triggerCounterPop();

      if (director.beat === 'leak') director.leakPops++;
      else if (director.beat === 'flood') director.floodPopped++;

      const wPos = toWorld(b.px, b.py, b.pz);

      // Slow-Mo Frost Balloon: 3.5 s Bullet-Time + Glacier Burst + Dreamy Filter!
      if (b.kind === 'frost') {
        director.slowMoT = SLOW_MO_DUR;
        vfx.frostBurst(b.px, b.py, b.pz);
        vfx.comboSpark(b.px, b.py + 0.18, b.pz, 'star', 0x7df7ff, 0.26);
        audio.frostTrigger(wPos);
        return;
      }

      // 5-Hit Golden Pinata Boss Final Climax Explosion!
      if (b.kind === 'pinata') {
        director.totalPops += 4; // Bonus celebratory count jump
        vfx.boomRing(b.px, b.py, b.pz, 0xffe04d);
        vfx.confettiShower(b.px, b.py, b.pz, currentPalette().colors, 110, 3.4);
        vfx.comboSpark(b.px, b.py + 0.26, b.pz, '+5', 0xffe45e, 0.32);
        audio.pinataBreak(wPos);
        if (bossRef === b) {
          bossRef = null;
          bossSpotT = 0;
        }
        return;
      }

      // Giant Boom Balloon Detonation!
      if (b.kind === 'boom') {
        vfx.boomRing(b.px, b.py, b.pz, 0xffd24d);
        vfx.confettiShower(b.px, b.py, b.pz, currentPalette().colors, 48, 3.0);
        vfx.comboSpark(b.px, b.py + 0.20, b.pz, 'star', 0xffd24d, 0.28);
        audio.boomDetonate(wPos);
        return;
      }

      // Silk Ribbon Cleave
      if (b.popCause === 'ribbon') {
        const sIdx = strokeIdxOverride >= 0 ? strokeIdxOverride : (b.strokeIdx || 0);
        const golden = sIdx >= 2 || director.combo >= 6;
        const flashHex = director.slowMoT > 0 ? 0x9cf7ff : (golden ? 0xffe46b : 0xffffff);
        vfx.slashFlash(b.px, b.py, b.pz, b.popDirX, b.popDirY, b.popDirZ, flashHex, golden ? 0.72 : 0.54, 0.14);
        vfx.ribbonSlipstream(b.px, b.py, b.pz, b.colorHex, b.popDirX, b.popDirY, b.popDirZ, 10, golden);
        if (sIdx >= 1) {
          const sparkHex = sIdx >= 4 ? 0xffe45e : (director.slowMoT > 0 ? 0x7df7ff : 0xffffff);
          vfx.comboSpark(b.px, b.py + 0.13, b.pz, sIdx + 1, sparkHex, 0.20 + Math.min(0.10, sIdx * 0.014));
        }
        audio.ribbonChime(wPos, sIdx);
        return;
      }

      // Percussive Poke / Quick Slap (or Boom Chain Cascade)
      const isChain = b.popCause === 'chain';
      vfx.shockRing(b.px, b.py, b.pz, b.popDirX, b.popDirY, b.popDirZ, isChain ? 0xffe28a : 0xffffff, isChain ? 0.38 : 0.32, 0.082);
      vfx.burstShreds(b.px, b.py, b.pz, b.colorHex, b.popDirX, b.popDirY, b.popDirZ, isChain ? 7 : 9);
      audio.pop(wPos, isChain);
    }

    // ---- 3-State Bare-Hand Processing + Physical Brass Button Slap ----
    function processHand(tracker, dt, palmX, palmY, palmZ, tipX, tipY, tipZ, nx, ny, nz, indexExtended, controllerBuzz) {
      if (tracker.rippleCd > 0) tracker.rippleCd = Math.max(0, tracker.rippleCd - dt);
      const lp = livePalms[tracker.side];
      if (lp) { lp.x = palmX; lp.y = palmY; lp.z = palmZ; lp.ok = true; }

      // Check physical bare-hand contact with the red-enamel brass wall button!
      if (buttonCd <= 0) {
        const bp = chamber.buttonPos;
        const touchR = bp.radius + 0.055;
        const pd2 = (palmX - bp.x) ** 2 + (palmY - bp.y) ** 2 + (palmZ - bp.z) ** 2;
        const td2 = (tipX - bp.x) ** 2 + (tipY - bp.y) ** 2 + (tipZ - bp.z) ** 2;
        if (pd2 <= touchR * touchR || td2 <= touchR * touchR) {
          triggerWallButton();
          if (controllerBuzz) controllerBuzz(0.9, 32);
        }
      }

      if (!tracker.hasPrev) {
        tracker.px = palmX; tracker.py = palmY; tracker.pz = palmZ;
        tracker.tipPx = tipX; tracker.tipPy = tipY; tracker.tipPz = tipZ;
        tracker.hasPrev = true;
        return;
      }
      const invDt = 1 / Math.max(0.004, dt);
      const rawVx = clamp((palmX - tracker.px) * invDt, -12, 12);
      const rawVy = clamp((palmY - tracker.py) * invDt, -12, 12);
      const rawVz = clamp((palmZ - tracker.pz) * invDt, -12, 12);
      const tipVx = clamp((tipX - tracker.tipPx) * invDt, -14, 14);
      const tipVy = clamp((tipY - tracker.tipPy) * invDt, -14, 14);
      const tipVz = clamp((tipZ - tracker.tipPz) * invDt, -14, 14);
      const rawTipSpeed = Math.hypot(tipVx, tipVy, tipVz);

      const mode = stepHandFilter(tracker.filter, dt, rawVx, rawVy, rawVz, rawTipSpeed, indexExtended);

      if (mode === 'ribbon') {
        if (!tracker.wasRibbon) {
          tracker.wasRibbon = true;
          tracker.strokeCount = 0;
          audio.ribbonWhoosh(toWorld(tipX, tipY, tipZ), tracker.filter.speed);
        }
        const streak01 = clamp01((tracker.strokeCount - 1) / 4);
        const frost01 = director.slowMoT > 0 ? clamp01(director.slowMoT / 0.6) : 0;
        vfx.pushRibbon(tracker.side, tipX, tipY, tipZ, tipVx, tipVy, tipVz, Math.max(tracker.filter.speed, rawTipSpeed), streak01, _eyeLocal, frost01);

        const midX = (tracker.tipPx + tipX) * 0.5;
        const midY = (tracker.tipPy + tipY) * 0.5;
        const midZ = (tracker.tipPz + tipZ) * 0.5;
        const segLen = Math.hypot(tipX - tracker.tipPx, tipY - tracker.tipPy, tipZ - tracker.tipPz);
        const queryR = segLen * 0.5 + RIBBON_SWEEP_R + 0.28;

        _sliceHits.length = 0;
        balloons.spatialHash.query(midX, midY, midZ, queryR, id => {
          const b = balloons.pool[id];
          if (!b.active || b.state !== 'active') return;
          const d2 = closestPointOnSegDistSq(
            tracker.tipPx, tracker.tipPy, tracker.tipPz,
            tipX, tipY, tipZ,
            b.px, b.py, b.pz,
            _segHit,
          );
          const hitR = b.radius + RIBBON_SWEEP_R;
          if (d2 <= hitR * hitR) {
            _sliceHits.push({ b, u: _segHit.u });
          }
        });

        if (_sliceHits.length > 0) {
          if (_sliceHits.length > 1) _sliceHits.sort((a, c) => a.u - c.u);
          const vl = Math.hypot(tipVx, tipVy, tipVz) || 1;
          const dx = tipVx / vl, dy = tipVy / vl, dz = tipVz / vl;
          for (let k = 0; k < _sliceHits.length; k++) {
            const b = _sliceHits[k].b;
            if (!b.active || b.state !== 'active') continue;
            const useMicroFreeze = (tracker.strokeCount + 1) >= 3 || _sliceHits.length >= 3;
            const res = balloons.triggerRibbonSlice(b, dx, dy, dz, tracker.side, useMicroFreeze, handlePinataHit);
            if (!res || res === 'cooldown') continue;
            if (res === 'pinataHit' || res === 'pinataClimax') {
              if (controllerBuzz) controllerBuzz(0.75, 24);
              continue;
            }
            tracker.strokeCount++;
            const sIdx = tracker.strokeCount - 1;
            if (res === 'instant') {
              b.active = false;
              handleRupture(b, sIdx);
            } else if (res === 'microFreeze' || res === 'boomFlash') {
              b.strokeIdx = sIdx;
            }
            if (controllerBuzz) controllerBuzz(0.45, 16);
          }
        }
      } else {
        tracker.wasRibbon = false;
        tracker.strokeCount = 0;
        vfx.hideRibbon(tracker.side);

        if (mode === 'poke') {
          const queryR = 0.38;
          const sl = Math.hypot(tracker.filter.vx, tracker.filter.vy, tracker.filter.vz) || 1;
          let hitNx = nx, hitNy = ny, hitNz = nz;
          if (sl > 0.3) {
            hitNx = tracker.filter.vx / sl;
            hitNy = tracker.filter.vy / sl;
            hitNz = tracker.filter.vz / sl;
          }
          balloons.spatialHash.query(palmX, palmY, palmZ, queryR, id => {
            const b = balloons.pool[id];
            if (!b.active || b.state !== 'active') return;
            const palmD2 = closestPointOnSegDistSq(tracker.px, tracker.py, tracker.pz, palmX, palmY, palmZ, b.px, b.py, b.pz);
            const tipD2 = closestPointOnSegDistSq(tracker.tipPx, tracker.tipPy, tracker.tipPz, tipX, tipY, tipZ, b.px, b.py, b.pz);
            const palmHitR = b.radius + 0.088;
            const tipHitR = b.radius + 0.064;
            if (palmD2 <= palmHitR * palmHitR || tipD2 <= tipHitR * tipHitR) {
              if (balloons.triggerPokePop(b, hitNx, hitNy, hitNz, tracker.side, handlePinataHit)) {
                // Crisp fingertip/palm contact micro-spark at exact 22 ms pre-rupture tension point
                const sx = b.px - hitNx * b.radius * 0.72;
                const sy = b.py - hitNy * b.radius * 0.72;
                const sz = b.pz - hitNz * b.radius * 0.72;
                vfx.pokeSpark(sx, sy, sz, hitNx, hitNy, hitNz);
                if (controllerBuzz) controllerBuzz(0.85, 28);
              }
            }
          });
        } else {
          // STATE 1: SLOW OPEN PALM -> Tactile Air Wake + Subtle Palm Air-Ripple + Boom Bowling!
          balloons.applyPalmWake(
            palmX, palmY, palmZ,
            tracker.filter.vx, tracker.filter.vy, tracker.filter.vz,
            dt,
            b => {
              audio.boop(toWorld(b.px, b.py, b.pz));
              if (tracker.rippleCd <= 0) {
                tracker.rippleCd = 0.16;
                vfx.palmRipple(palmX, palmY, palmZ, nx, ny, nz);
              }
            },
            b => {
              audio.bowlingLaunch(toWorld(b.px, b.py, b.pz));
              vfx.shockRing(b.px, b.py, b.pz, b.sqNx, b.sqNy, b.sqNz, 0xffd24d, 0.36, 0.14);
            },
          );
          if (tracker.rippleCd <= 0 && tracker.filter.speed > 0.36 && balloons.activeCount > 0) {
            tracker.rippleCd = 0.22;
            vfx.palmRipple(palmX, palmY, palmZ, nx, ny, nz);
          }
        }
      }

      tracker.px = palmX; tracker.py = palmY; tracker.pz = palmZ;
      tracker.tipPx = tipX; tracker.tipPy = tipY; tracker.tipPz = tipZ;
    }

    // ---- 3-Beat Endless Arcade Wave Director Step ----
    function stepDirector(dt, simDt) {
      const d = director;
      d.beatT += simDt;
      if (d.comboTimer > 0) {
        d.comboTimer -= dt;
        if (d.comboTimer <= 0) d.combo = 0;
      }

      let targetPressure = 0.2;
      let targetShutter = 0.18;
      let targetPit = 0.0;
      let targetShake = 0.0;
      let musicEnergy = 0.25;

      if (d.beat === 'leak') {
        targetShutter = 0.30;
        targetPit = 0.0;
        targetPressure = 0.18 + clamp01(d.leakPops / Math.max(1, d.leakGoal)) * 0.26;
        musicEnergy = 0.24;

        // Instant first-second delight: 4 buoyant balloons right at comfortable chest reach!
        if (!openingSeeded) {
          openingSeeded = true;
          const floorY = getFloorY();
          const zone = strikeZoneY(floorY, Number.isFinite(calib.baseY) ? calib.baseY : floorY + 1.55);
          const xs = [-0.40, -0.13, 0.15, 0.42];
          const pal = currentPalette().colors;
          for (let i = 0; i < xs.length; i++) {
            const bx = clamp(xs[i], -chamber.wallHalf.x * 0.72, chamber.wallHalf.x * 0.72);
            const by = zone.mid + (i % 2 === 0 ? 0.08 : -0.07);
            balloons.spawn({
              x: bx,
              y: by,
              z: 0.22 + i * 0.10,
              vx: (i - 1.5) * 0.12,
              vy: 0.08,
              vz: 0.55 + (i % 2) * 0.18,
              radius: 0.122 + (i % 3) * 0.010,
              colorHex: pal[i % pal.length],
              kind: 'normal',
              pitBallistic: false,
              gravity: 0,
              targetY: by,
            });
          }
          audio.wallHiss(toWorld(0, 0, 0.12), 0.22);
          d.leakSpawnT = 0.75;
        }

        d.leakSpawnT -= simDt;
        if (d.leakSpawnT <= 0 && balloons.activeCount < 9) {
          const b = spawnFromWall(false, 'normal');
          if (b && d.leakPops === 0 && balloons.activeCount <= 2) {
            audio.wallHiss(toWorld(0, 0, 0.12), 0.18);
          }
          d.leakSpawnT = balloons.activeCount < 4 ? 0.42 : 0.95;
        }

        if (d.leakPops >= d.leakGoal || d.beatT > 16.0) {
          d.beat = 'pit';
          d.beatT = 0;
          d.volleysFired = 0;
          d.volleyTimer = 0.78;
          d.volleyPending = false;
          guideEmitted = false;
          pendingVolleyTargets = null;
        }
      } else if (d.beat === 'pit') {
        targetShutter = 0.08;
        targetPit = 1.0;
        targetPressure = 0.44 + clamp01(d.volleysFired / Math.max(1, d.volleysGoal)) * 0.34;
        musicEnergy = 0.56;

        if (d.volleysFired < d.volleysGoal) {
          d.volleyTimer -= simDt;
          if (d.volleyTimer <= 0.75 && !d.volleyPending) {
            d.volleyPending = true;
            guideEmitted = false;
            pendingVolleyTargets = prepareVolleyTargets();
            const p = spatialRoom.pitPos;
            audio.pitTelegraph(toWorld(p.x, p.y + 0.05, p.z));
          }
          // 0.40 s before launch: vent luminous air-stream guide trails tracing the X-Cross / Figure-8 arc!
          if (d.volleyPending && !guideEmitted && d.volleyTimer <= 0.40 && pendingVolleyTargets) {
            guideEmitted = true;
            const frostAhead = !d.frostSpawnedPit && d.volleysFired >= 1;
            vfx.airGuideStream(spatialRoom.pitPos, pendingVolleyTargets, frostAhead ? 0x62f2ff : 0xffe066);
          }
          if (d.volleyPending) {
            d.pitTelegraph = clamp01((0.75 - Math.max(0, d.volleyTimer)) / 0.75);
          } else {
            d.pitTelegraph = Math.max(0, d.pitTelegraph - dt * 4);
          }
          if (d.volleyTimer <= 0) {
            d.volleyPending = false;
            d.pitTelegraph = 0;
            firePitVolley();
            d.volleysFired++;
            d.volleyTimer = 3.15;
          }
        } else {
          d.pitTelegraph = Math.max(0, d.pitTelegraph - dt * 4);
          if (d.beatT > 1.8 && (balloons.activeCount <= 4 || d.volleyTimer <= -2.4)) {
            d.beat = 'buildup';
            d.beatT = 0;
            audio.wallHiss(toWorld(0, 0, 0.14), 0.34);
            emitPipeSteam();
          } else {
            d.volleyTimer -= simDt;
          }
        }
      } else if (d.beat === 'buildup') {
        const prog = clamp01(d.beatT / 1.85);
        targetPressure = 0.80 + prog * 0.22;
        targetShutter = 0.14 + prog * 0.08;
        targetPit = 0.0;
        targetShake = prog;
        musicEnergy = 0.75 + prog * 0.2;
        d.pitTelegraph = 0;

        ventPuffCd -= dt;
        if (ventPuffCd <= 0) {
          ventPuffCd = 0.34;
          emitPipeSteam();
          audio.wallHiss(toWorld(0, 0, 0.14), 0.24 + prog * 0.16);
        }

        if (d.beatT >= 1.85) {
          d.beat = 'flood';
          d.beatT = 0;
          d.floodSpawned = 0;
          d.floodPopped = 0;
          d.floodBoomsSpawned = 0;
          d.floodFrostSpawned = 0;
          d.pinataSpawned = false;
          d.floodSpawnAcc = 0;
          audio.pitLaunch(toWorld(0, 0, 0.15));
          emitPipeSteam();
        }
      } else if (d.beat === 'flood') {
        targetShutter = 1.0;
        targetPit = 0.0;
        targetShake = d.floodSpawned < d.floodTarget ? 0.35 : 0.08;
        const remainingFrac = clamp01(1 - d.floodPopped / Math.max(1, d.floodClearGoal));
        targetPressure = 0.28 + remainingFrac * 0.72;
        musicEnergy = 0.96;

        if (d.floodSpawned < d.floodTarget) {
          d.floodSpawnAcc += simDt * 26;
          while (d.floodSpawnAcc >= 1 && d.floodSpawned < d.floodTarget && balloons.activeCount < MAX_BALLOONS) {
            d.floodSpawnAcc -= 1;
            const boomInterval = Math.max(12, Math.floor(d.floodTarget / (d.floodBoomsTarget + 1)));
            let kind = 'normal';
            if (!d.pinataSpawned && d.floodSpawned === Math.floor(d.floodTarget * 0.55)) {
              // Dramatic Golden Pinata Boss squeezes through at the peak of Beat 3!
              kind = 'pinata';
              d.pinataSpawned = true;
              emitPipeSteam();
            } else if (d.floodFrostSpawned < 2 && (d.floodSpawned === 22 || d.floodSpawned === 58)) {
              kind = 'frost';
              d.floodFrostSpawned++;
            } else if (
              d.floodBoomsSpawned < d.floodBoomsTarget &&
              d.floodSpawned > 8 &&
              d.floodSpawned % boomInterval === 0
            ) {
              kind = 'boom';
              d.floodBoomsSpawned++;
            }
            const b = spawnFromWall(true, kind);
            if (b) {
              d.floodSpawned++;
              if (kind === 'pinata') onPinataSpawned(b);
            } else {
              break;
            }
          }
        } else if (d.floodBoomsSpawned < d.floodBoomsTarget && balloons.activeCount > 18 && d.beatT > 4.5) {
          if (spawnSpecialBalloon('boom')) d.floodBoomsSpawned++;
        }

        const clearedEnough = d.floodPopped >= d.floodClearGoal;
        const roomLightEnough = d.floodSpawned >= d.floodTarget && balloons.activeCount <= 12;
        if (clearedEnough || roomLightEnough) {
          d.beat = 'clear';
          d.beatT = 0;
          d.clearT = 0;
          d.slowMoT = 0;
          audio.valveSlam(toWorld(0, 0, 0.16));
          emitPipeSteam();
          vfx.confettiShower(0, 0.15, 0.35, currentPalette().colors, 120, 3.1);
          for (let i = 0; i < MAX_BALLOONS; i++) {
            const b = balloons.pool[i];
            if (!b.active) continue;
            b.active = false;
            vfx.burstShreds(b.px, b.py, b.pz, b.colorHex, 0, 1, 0, 4);
          }
        }
      } else if (d.beat === 'clear') {
        targetShutter = 0.0;
        targetPit = 0.0;
        targetPressure = 0.08;
        targetShake = d.beatT < 0.25 ? (1 - d.beatT * 4) * 0.65 : 0;
        musicEnergy = 0.45;
        if (d.beatT >= 2.55) {
          startWave(d, d.wave + 1);
        }
      }

      d.pressure += (targetPressure - d.pressure) * Math.min(1, dt * 4.5);
      d.shutterOpen += (targetShutter - d.shutterOpen) * Math.min(1, dt * 5.2);
      d.pitOpen += (targetPit - d.pitOpen) * Math.min(1, dt * 4.2);
      d.frameShake += (targetShake - d.frameShake) * Math.min(1, dt * 6.5);

      return musicEnergy;
    }

    // ---- Main Frame Loop ----
    function update(dtRaw, _t, touches, hands) {
      if (disposed) return;
      const dt = Math.min(dtRaw || 0.016, 0.05);
      elapsed += dt;
      started = true;
      if (buttonCd > 0) buttonCd = Math.max(0, buttonCd - dt);

      // Smooth Bullet-Time scale: balloons & wave timers slow to 0.36x; hands stay 100% 90 Hz!
      const timeScale = stepSlowMo(director, dt);
      const simDt = dt * timeScale;
      const slowMoActive = director.slowMoT > 0;

      // 1. Sync unclipped stageRoot strictly to PlayWall group.matrixWorld
      group.updateWorldMatrix(true, false);
      group.matrixWorld.decompose(_wPos, _wQuat, _wScale);
      stageRoot.position.copy(_wPos);
      stageRoot.quaternion.copy(_wQuat);
      stageRoot.scale.copy(_wScale);
      stageRoot.updateMatrixWorld(true);
      _invWall.copy(stageRoot.matrixWorld).invert();

      // 2. Calibrate upright baseEyeY
      const floorY = getFloorY();
      if (head && Number.isFinite(head.x)) {
        _eyeLocal.set(head.x, head.y, head.z);
      } else {
        _eyeLocal.set(0, floorY + 1.55, 1.35);
      }
      stepCalib(calib, dt, _eyeLocal, floorY);

      // 3. Periodic 1 Hz SceneUnderstanding scan (player-aware pit sightline!)
      spatialRoom.update(dt, _invWall, calib.z);

      // 4. Bare-hand skeleton cutout occlusion mask
      handCutout.update();

      // 5. Step 3-Beat Director & Nonstop Groove Audio (with Slow-Mo low-pass sweep!)
      const musicEnergy = stepDirector(dt, simDt);
      audio.update(dt, musicEnergy, slowMoActive);

      // 6. Begin VFX frame & process 25-joint bare-hand telemetry at full 1.0x rate
      vfx.beginFrame();
      const seen = { left: false, right: false };
      livePalms.left.ok = false;
      livePalms.right.ok = false;

      if (Array.isArray(hands)) {
        for (let i = 0; i < hands.length; i++) {
          const h = hands[i];
          if (!h || (h.id !== 'left' && h.id !== 'right')) continue;
          seen[h.id] = true;
          const tr = handTrack[h.id];
          const shape = h.shape;
          const palm = shape?.palm || h;
          const tip = shape?.tip || palm;
          const norm = shape?.normal || { x: 0, y: 0, z: -1 };
          const indexExt = shape?.fingers ? (shape.fingers[1] < 0.35 && shape.fingers[2] > 0.45) : false;
          const buzz = (!h.hand && typeof h.buzz === 'function') ? h.buzz : null;
          processHand(
            tr, dt,
            palm.x, palm.y, palm.z,
            tip.x, tip.y, tip.z,
            norm.x, norm.y, norm.z,
            indexExt, buzz,
          );
        }
      }

      if (Array.isArray(touches)) {
        for (let i = 0; i < touches.length; i++) {
          const tc = touches[i];
          if (!tc || (tc.id !== 'left' && tc.id !== 'right') || seen[tc.id]) continue;
          if (!Number.isFinite(tc.x)) continue;
          seen[tc.id] = true;
          const tz = Number.isFinite(tc.d) ? tc.d : 0.5;
          processHand(handTrack[tc.id], dt, tc.x, tc.y, tz, tc.x, tc.y, tz, 0, 0, -1, true, null);
        }
      }

      if (!seen.left && !seen.right && mouse.active) {
        mouse.idleT += dt;
        if (mouse.idleT < 2.0) {
          seen.right = true;
          processHand(handTrack.right, dt, mouse.x, mouse.y, mouse.z, mouse.x, mouse.y, mouse.z, 0, 0, -1, mouse.down, null);
        }
      }

      if (!seen.left) {
        handTrack.left.hasPrev = false;
        handTrack.left.wasRibbon = false;
        vfx.hideRibbon('left');
      }
      if (!seen.right) {
        handTrack.right.hasPrev = false;
        handTrack.right.wasRibbon = false;
        vfx.hideRibbon('right');
      }

      // 6b. Two-Hand Clap Smash Shockwave (both bare hands clapping together rapidly!)
      const clapRes = stepClapDetector(
        clapDet, dt,
        livePalms.left.ok ? livePalms.left : null,
        livePalms.right.ok ? livePalms.right : null,
        handTrack.left.filter,
        handTrack.right.filter,
      );
      if (clapRes.triggered) {
        triggerClapAt(clapRes.cx, clapRes.cy, clapRes.cz);
      }

      // 7. Update balloon physics (simDt for Slow-Mo!), Boom Bowling strikes, & pre-rupture timers
      balloons.update({
        dt,
        simDt,
        time: elapsed,
        eye: _eyeLocal,
        baseEyeY: calib.baseY,
        floorY,
        bounds: spatialRoom.bounds,
        furniture: spatialRoom.furniture,
        pitPos: spatialRoom.pitPos,
        gentleDraft: director.beat === 'leak',
        onRupture: b => handleRupture(b),
        onBowlingStrike: b => {
          vfx.shockRing(b.px, b.py, b.pz, 0, 0, 1, 0xffe45e, 0.85, 0.16);
          vfx.comboSpark(b.px, b.py + 0.18, b.pz, '+3', 0xffd24d, 0.26);
        },
        onShadow: (x, y, z, r) => vfx.shadow(x, y, z, r, floorY),
      });

      // 7b. Theatrical Golden Pinata Boss spotlight tracking beam (2.65 s entrance)
      let bossSpotlight = null;
      if (bossSpotT > 0 && bossRef && bossRef.active) {
        bossSpotT = Math.max(0, bossSpotT - dt);
        const age = 2.65 - bossSpotT;
        const fadeIn = clamp01(age / 0.22);
        const fadeOut = clamp01(bossSpotT / 0.55);
        _bossSpot.x = bossRef.px;
        _bossSpot.y = bossRef.py;
        _bossSpot.z = bossRef.pz;
        _bossSpot.alpha = fadeIn * fadeOut;
        bossSpotlight = _bossSpot;
      } else if (bossRef && !bossRef.active) {
        bossRef = null;
        bossSpotT = 0;
      }

      // 8. Update curved brass boiler arch, glass tubes, tactile button, dial, counter, spotlight & pit
      chamber.update({
        dt,
        time: elapsed,
        pressure: director.pressure,
        shutterOpen: director.shutterOpen,
        pitOpen: director.pitOpen,
        pitTelegraph: director.pitTelegraph,
        frameShake: director.frameShake,
        pitPos: spatialRoom.pitPos,
        pops: director.totalPops,
        combo: director.combo,
        paletteColors: currentPalette().colors,
        slowMoActive,
        bossSpotlight,
      });

      // 9. Update silk ribbons, shreds, confetti, numeric combo sparks, air guides, steam & shadows
      vfx.update(dt, floorY, _eyeLocal);
    }

    function dispose() {
      if (disposed) return;
      disposed = true;
      if (typeof window !== 'undefined') {
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('keydown', onKeyDown);
        if (import.meta.env?.DEV && window.__balloonMania === api) {
          delete window.__balloonMania;
        }
      }
      handCutout.dispose();
      audio.dispose();
      vfx.dispose();
      balloons.dispose();
      chamber.dispose();
      spatialRoom.dispose();
      studioEnv.dispose();
      if (stageEntity?.destroy) {
        stageEntity.destroy();
      } else {
        stageRoot.removeFromParent();
      }
    }

    const state = () => ({
      wave: director.wave,
      beat: director.beat,
      pressure: director.pressure,
      slowMoT: director.slowMoT,
      timeScale: director.timeScale,
      pops: director.totalPops,
      combo: director.combo,
      bestCombo: director.bestCombo,
      activeBalloons: balloons.activeCount,
      balloonTris: balloons.balloonTris,
      bounds: spatialRoom.bounds,
      pitPos: spatialRoom.pitPos,
      buttonPos: chamber.buttonPos,
      handModes: { left: handTrack.left.filter.mode, right: handTrack.right.filter.mode },
      handCutoutActive: handCutout.active,
    });

    const api = {
      update,
      dispose,
      state,
      warmMaterials,
      jumpToBeat,
      spawnSpecialBalloon,
      triggerWallButton,
      triggerClapAt,
    };

    if (import.meta.env?.DEV && typeof window !== 'undefined') {
      window.__balloonMania = api;
    }

    return api;
  },
};
