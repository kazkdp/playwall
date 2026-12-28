// Page spreads, aesthetic multi-size flocks/schools, deep-room 3D roaming & chasing,
// real-room furniture awareness (IWSDK SceneUnderstandingSystem XRMesh/XRPlane),
// 3D spatial PositionalAudio cues, Hero Long Ribbon Dragon (28 V-chevron segments +
// 4-section cascading patterned hits), near-miss dodges, touch-to-peel, and the
// species-specific reactions and painted returns to the book.
import {
  Group, Object3D, Vector3, Quaternion, Matrix4, Euler, Box3, PositionalAudio,
  SceneUnderstandingSystem, XRMesh, XRPlane,
} from '@iwsdk/core';
import { rand, pick, clamp01, sfx } from '../kit.js';
import { createPaperRenderer, isHero, isPaperAnimal, BASE_RADIUS, accentColorFor } from './paper-roster.js';
import { createHeroPool, getAvailableHeroIds, getHeroConfig, deriveHitSpheres, deriveZoneOrigins, PACK_WOLF_SCALE } from './hero-roster.js';
import { createWolfTrail } from './wolf-trail.js';
import { formation, regroup, createPlay } from './packs.js';
import { makeSpread, layoutPage, nextPeel, ROOM_LIMIT } from './spreads.js';
import { visitors, createVisitorRenderer, steerVisitors, sampleVisitor } from './paper-trial.js';
import { createMotionPicker, react, flourish, celebrate, heroRecoil, celebrateWalker } from './paper-motion.js';
import { longPaper } from './long-paper.js';
import { createRibbon, ribbonConfig } from './ribbon-dragon.js';
import { PEEL_T } from './sketchbook.js';

const NEAR_EYE = 0.58;        // personal-space bubble around player's head (flyers)
const WALKER_HEAD_MIN = 0.90; // horizontal personal-space radius around player's head XZ (floor walkers)
const HERO_SECTIONS = 4;      // every Hero has 4 anatomical watercolour zones

// Per-species GPU vertex shader animation params
const ANIM_CFG = {
  plane: { freq: 2.2, amp: 0.22 },
  butterfly: { freq: 13.0, amp: 1.0 },
  crane: { freq: 4.6, amp: 0.95 },
  manta: { freq: 3.1, amp: 1.0 },
  bat: { freq: 9.8, amp: 1.0 },
  dragonfly: { freq: 26.0, amp: 0.9 },
  hummingbird: { freq: 34.0, amp: 1.0 },
  goldfish: { freq: 5.2, amp: 1.0 },
  jellyfish: { freq: 2.6, amp: 1.0 },
  pterodactyl: { freq: 3.5, amp: 0.95 },
  shuriken: { freq: 9.2, amp: 1.0 },
  dragonHead: { freq: 3.0, amp: 0.4 },
  dragonSeg: { freq: 3.0, amp: 0.4 },
  koiHead: { freq: 2.8, amp: 0.45 },
  koiSeg: { freq: 3.4, amp: 0.55 },
  phoenixHead: { freq: 3.6, amp: 0.50 },
  phoenixSeg: { freq: 3.8, amp: 0.55 },
};

// ---- Lightweight 5-voice 3D Spatial Audio Pool (uses SDK AudioListener on player.head) ----
let sharedNoiseBuf = null;
function createSpatialPool(parent, getListener) {
  const slots = [];
  let initialized = false;

  function ensureInit() {
    if (initialized) return slots.length > 0;
    const listener = getListener?.();
    if (!listener?.context) return false;
    initialized = true;
    const ctx = listener.context;
    try {
      if (!sharedNoiseBuf) {
        sharedNoiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
        const d = sharedNoiseBuf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      // Build 5 spatial emitters: [0]=dragon ribbon hum, [1..4]=nearest unpainted flyers
      const specs = [
        { f: 420, q: 1.2, lfoF: 3.2, peak: 0.032 }, // 0: Ribbon Dragon wind-kite whoosh
        { f: 1450, q: 1.8, lfoF: 8.5, peak: 0.022 }, // 1: Wing flutter A
        { f: 2200, q: 2.2, lfoF: 14.0, peak: 0.018 }, // 2: Wing/buzz B
        { f: 980, q: 1.5, lfoF: 5.5, peak: 0.022 }, // 3: Glide hum C
        { f: 2800, q: 2.6, lfoF: 18.0, peak: 0.016 }, // 4: Shimmer/flutter D
      ];
      for (const sp of specs) {
        const holder = new Object3D();
        parent.add(holder);
        const src = ctx.createBufferSource();
        src.buffer = sharedNoiseBuf;
        src.loop = true;
        const filt = ctx.createBiquadFilter();
        filt.type = 'bandpass';
        filt.frequency.value = sp.f;
        filt.Q.value = sp.q;
        const modGain = ctx.createGain();
        modGain.gain.value = 0.6;
        const lfo = ctx.createOscillator();
        lfo.frequency.value = sp.lfoF;
        const lfoDepth = ctx.createGain();
        lfoDepth.gain.value = 0.38;
        lfo.connect(lfoDepth).connect(modGain.gain);
        const out = ctx.createGain();
        out.gain.value = 0;
        src.connect(filt).connect(modGain).connect(out);
        const pa = new PositionalAudio(listener);
        pa.setRefDistance(0.45);
        pa.setRolloffFactor(1.35);
        pa.setNodeSource(out);
        holder.add(pa);
        src.start();
        lfo.start();
        slots.push({ holder, pa, src, lfo, filt, out, peak: sp.peak, ctx });
      }
    } catch {
      slots.length = 0;
    }
    return slots.length > 0;
  }

  function update(flyerList, headPos) {
    if (!ensureInit()) return;
    const now = slots[0].ctx.currentTime;
    // Slot 0 tracks active GLB Hero (Dragon / Koi / Phoenix / Hammerhead / Whale / Owl / Turtle)
    const hero = flyerList.find(f => isHero(f.kind) && (f.state === 'fly' || f.state === 'out' || f.state === 'hit' || f.state === 'return'));
    if (hero) {
      slots[0].holder.position.copy(hero.pos);
      slots[0].filt.frequency.setTargetAtTime(hero.heroCfg?.audioFreq ?? 420, now, 0.12);
      slots[0].out.gain.setTargetAtTime(slots[0].peak, now, 0.08);
    } else {
      slots[0].out.gain.setTargetAtTime(0, now, 0.08);
    }

    // Slots 1..4 track up to 4 unpainted flyers (prioritizing stragglers & nearby flyers so you can hear behind you!)
    const active = flyerList
      .filter(f => !isHero(f.kind) && (f.state === 'fly' || f.state === 'out'))
      .sort((a, b) => a.pos.distanceToSquared(headPos) - b.pos.distanceToSquared(headPos));

    for (let i = 1; i < slots.length; i++) {
      const s = slots[i];
      const f = active[i - 1];
      if (!f) {
        s.out.gain.setTargetAtTime(0, now, 0.08);
        continue;
      }
      s.holder.position.copy(f.pos);
      const targetFreq = f.kind === 'dragonfly' || f.kind === 'hummingbird' ? 3100 : f.kind === 'jellyfish' ? 1200 : f.kind === 'shuriken' ? 2400 : 1550;
      s.filt.frequency.setTargetAtTime(targetFreq, now, 0.1);
      // Boost volume slightly when only 1-2 creatures remain so stragglers behind you are easy to locate!
      const boost = active.length <= 2 ? 1.55 : 1.0;
      s.out.gain.setTargetAtTime(s.peak * boost, now, 0.08);
    }
  }

  function silence() {
    for (const s of slots) {
      try { s.out.gain.setTargetAtTime(0, s.ctx.currentTime, 0.05); } catch { /* ignore */ }
    }
  }

  function dispose() {
    for (const s of slots) {
      try { s.src.stop(); } catch { /* stopped */ }
      try { s.lfo.stop(); } catch { /* stopped */ }
      try { s.pa.panner.disconnect(); s.pa.gain.disconnect(); } catch { /* gone */ }
      try { s.out.disconnect(); } catch { /* gone */ }
      s.holder.removeFromParent();
    }
    slots.length = 0;
  }

  return { update, silence, dispose };
}

// Closest point between line segment AB and point P (returns distance squared & writes closest on AB to `out`)
function closestPointOnSeg(a, b, p, out) {
  const abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z;
  const lenSq = abx * abx + aby * aby + abz * abz;
  let t = 0;
  if (lenSq > 1e-8) {
    t = ((p.x - a.x) * abx + (p.y - a.y) * aby + (p.z - a.z) * abz) / lenSq;
    t = Math.max(0, Math.min(1, t));
  }
  out.set(a.x + abx * t, a.y + aby * t, a.z + abz * t);
  return out.distanceToSquared(p);
}

export function createFlyers({
  parent, PW, PH, floor, head, sketchbook,
  world = null, parentEntity = null, toWall = null, listener = null, space = null,
  onPeel = () => {}, onReturnLand = () => {}, onReturnTrail = () => {},
}) {
  const renderer = createPaperRenderer(parent, { world, parentEntity });
  const heroPool = createHeroPool(parent);
  const ribbons = new Set();
  function clearRibbons() {
    for (const ribbon of ribbons) ribbon.dispose();
    ribbons.clear();
  }
  const visitorRenderer = createVisitorRenderer(parent);
  const spatial = createSpatialPool(parent, listener);
  const list = [];
  const flocks = new Map();
  let wolfTrail, guide;
  const movingFlocks = [], packPups = [], packRenderList = [];

  const _a = new Vector3(), _b = new Vector3(), _c = new Vector3(), _d = new Vector3();
  const _segPt = new Vector3(), _right = new Vector3(), _fwd = new Vector3();
  const _up = new Vector3(0, 1, 0), _mat = new Matrix4(), _rotMat = new Matrix4();
  const _q = new Quaternion(), _q2 = new Quaternion(), _scl = new Vector3(), _eul = new Euler();
  const _inv = new Matrix4(), _box = new Box3(), _det = new Vector3();

  // Real-room space & furniture tops from IWSDK SceneUnderstandingSystem (updated every 1.5 s)
  let roomScanT = 0;
  const room = {
    xMax: Math.max(1.85, PW * 0.85 + 0.75),
    zMax: 2.85,
    yCeil: 1.25,
    walkXMax: 1.80,
    walkZMin: 1.30,
    walkZMax: 3.20,
    // 'around' (free-standing wall, src/wall/play-space.js): play all round the
    // player, behind the wall too, inside the scanned room [x0..x1] x [z0..z1]
    around: false, x0: -2.1, x1: 2.1, z0: 0.26,
    perches: [], // [{x, y, z, r}] real table/sofa/bed surfaces in wall coordinates
  };

  function scanRoom() {
    const hp = head();
    room.xMax = Math.max(2.1, PW * 0.88 + 0.85);
    room.zMax = Math.max(2.9, hp.z + 1.55);
    room.yCeil = floor() + 2.55;
    const sp = space?.();
    room.around = sp?.mode === 'around';
    if (room.around) {
      room.x0 = sp.x0; room.x1 = sp.x1; room.z0 = sp.z0; room.zMax = Math.max(hp.z + 0.6, sp.z1);
      room.walkZMin = sp.z0;
    } else {
      room.x0 = -room.xMax; room.x1 = room.xMax; room.z0 = 0.26; room.walkZMin = 1.30;
    }
    let detectedWalkXMax = 1.80;
    let detectedWalkZMax = 3.20;
    const sys = toWall && world?.getSystem?.(SceneUnderstandingSystem);
    if (!sys) {
      room.walkXMax = room.around ? Math.max(-room.x0,room.x1) : detectedWalkXMax;
      room.walkZMax = room.around ? room.zMax : detectedWalkZMax;
      return;
    }
    const perches = [];
    for (const e of sys.queries?.meshEntities?.entities ?? []) {
      try {
        if (!e.getValue(XRMesh, 'isBounded3D') || !e.object3D) continue;
        const label = (e.getValue(XRMesh, 'semanticLabel') || '').toLowerCase();
        const min = e.getValue(XRMesh, 'min'), max = e.getValue(XRMesh, 'max');
        e.object3D.updateWorldMatrix(true, false);
        _box.set(new Vector3(...min), new Vector3(...max)).applyMatrix4(e.object3D.matrixWorld).applyMatrix4(toWall);
        if (label.includes('table') || label.includes('couch') || label.includes('sofa') || label.includes('bed') || label.includes('desk')) {
          const cx = (_box.min.x + _box.max.x) * 0.5;
          const cz = (_box.min.z + _box.max.z) * 0.5;
          const topY = _box.max.y;
          if (cz > 0.35 && cz < 3.5 && topY > floor() + 0.28 && topY < floor() + 1.25) {
            perches.push({ x: cx, y: topY + 0.18, z: cz });
          }
        }
      } catch { /* stale XRMesh */ }
    }
    for (const pe of sys.queries?.planeEntities?.entities ?? []) {
      try {
        if (!pe.object3D) continue;
        const pl = pe.getValue(XRPlane, '_plane');
        _a.copy(pe.object3D.position);
        if (pe.object3D.parent) pe.object3D.parent.localToWorld(_a);
        _a.applyMatrix4(toWall);
        if (pl?.orientation === 'horizontal' && pe.object3D.position.y > 1.8) {
          if (_a.y > floor() + 1.8) room.yCeil = Math.min(room.yCeil, _a.y - 0.14);
        } else if (pl?.orientation === 'horizontal' && _a.y < floor() + 0.35 && pl.polygon?.length) {
          let fxMax = 0, fzMax = 0;
          for (const pt of pl.polygon) {
            _b.set(pt.x, pt.y ?? 0, pt.z).applyMatrix4(pe.object3D.matrixWorld).applyMatrix4(toWall);
            fxMax = Math.max(fxMax, Math.abs(_b.x));
            fzMax = Math.max(fzMax, _b.z);
          }
          if (fxMax > 1.0) detectedWalkXMax = Math.min(1.80, fxMax - 0.35);
          if (fzMax > 1.8) detectedWalkZMax = Math.min(3.20, Math.max(2.1, fzMax - 0.35));
        }
      } catch { /* stale XRPlane */ }
    }
    room.walkXMax = Math.max(1.15, detectedWalkXMax);
    room.walkZMax = Math.max(2.25, detectedWalkZMax);
    if (room.around) { room.walkXMax = Math.max(-room.x0, room.x1); room.walkZMax = room.zMax; }
    room.perches = perches;
  }

  function safe(p, extraEye = 0, minAboveFloor = 0.08) {
    const hp = head(), d = p.distanceTo(hp);
    const minD = NEAR_EYE + extraEye;
    if (d < minD) {
      if (d < 1e-3) p.set(hp.x + 0.7, hp.y + 0.25, Math.max(0.55, hp.z - 0.6));
      else p.sub(hp).multiplyScalar(minD / d).add(hp);
    }
    p.y = Math.max(floor() + minAboveFloor, Math.min(room.yCeil, p.y));
    p.z = Math.max(room.z0, Math.min(room.zMax, p.z));
    p.x = Math.max(room.x0, Math.min(room.x1, p.x));
    if (room.around) clearOfPane(p, 0.12);
    return p;
  }

  // Route around both corners of the pane. Don't turn back towards
  // the centre until the whole footprint has cleared the other face.
  function aroundEdge(pos,target,out,width,depth) {
    if (!room.around || Math.abs(target.z)<.001) return target;
    const sign = Math.sign(target.z);
    if (pos.z*sign >= depth || (pos.z*sign >= 0 && Math.abs(pos.x)<width)) return target;
    const side = Math.sign(Math.abs(pos.x)>.1 ? pos.x : target.x) || 1;
    const x = Math.max(room.x0,Math.min(room.x1,side*(width+.32)));
    const z = Math.abs(pos.x)<width+.07 ? -sign*(depth+.06) : sign*(depth+.22);
    return out.set(x, pos.y, z);
  }
  function walkerDetour(pos,target,out) {
    return aroundEdge(pos,target,out,PW/2+.35,.45);
  }
  function clearOfPane(p, half) {
    if (Math.abs(p.x) < PW / 2 + 0.2 && Math.abs(p.y) < PH / 2 + 0.2 && Math.abs(p.z) < half) {
      p.z = p.z >= 0 ? half : -half;
    }
    return p;
  }
  // Steer a mover at pos heading for target round the pane's nearest side edge
  // when the target is on the other side of the glass. Returns the point to aim at.
  function paneDetour(pos, target, out) {
    if (Math.abs(pos.y)>PH/2+.35) return target;
    return aroundEdge(pos,target,out,PW/2+.2,.12);
  }

  function safeFloorPos(p) {
    const hp = head();
    const left = room.around ? room.x0 : -room.walkXMax;
    const right = room.around ? room.x1 : room.walkXMax;
    const edge = PW/2+.35;
    p.x = Math.max(left,Math.min(right,p.x));
    p.z = Math.max(room.walkZMin,Math.min(room.walkZMax,p.z));
    p.y = floor();
    const dx = p.x-hp.x, dz = p.z-hp.z;
    const d = Math.hypot(dx,dz);
    if (d<WALKER_HEAD_MIN && d>.0001) {
      p.x = Math.max(left,Math.min(right,hp.x+dx*WALKER_HEAD_MIN/d));
      p.z = Math.max(room.walkZMin,Math.min(room.walkZMax,hp.z+dz*WALKER_HEAD_MIN/d));
    }
    if (room.around && Math.abs(p.x)<edge && Math.abs(p.z)<.45) {
      // Project onto the nearest face, including the two short ends.
      const end = Math.sign(p.x)*edge;
      if (end>=left && end<=right && edge-Math.abs(p.x)<.45-Math.abs(p.z)) p.x = end;
      else p.z = p.z<0 ? -.45 : .45;
    }
    // A clamp against a room wall or the book can shorten the radius.
    // Recover the missing distance along the wall, on the available side.
    if (Math.hypot(p.x-hp.x,p.z-hp.z)<WALKER_HEAD_MIN-1e-6) {
      const gap = Math.sqrt(WALKER_HEAD_MIN**2-(p.z-hp.z)**2);
      let side = dx<0 ? -1 : 1;
      if (hp.x+side*gap<left || hp.x+side*gap>right) side = -side;
      p.x = hp.x+side*gap;
      if (room.around && Math.abs(p.z)<.45 && Math.abs(p.x)<edge) {
        if (side*edge>=left && side*edge<=right) p.x = side*edge;
        else p.z = hp.z>p.z ? -.45 : .45;
      }
    }
    return p;
  }

  // In a front room the pack walks a U with two separate lanes.
  // The inner lane keeps the returning leader out of the pups' path.
  function pickFloorWaypoint(step, dir, out) {
    const far = room.walkZMax-.23;
    if (room.around && room.walkZMin<-.8 && room.x1>PW/2+.75 && room.x0<-PW/2-.75) {
      const leg = (step-1)%6;
      const near = room.walkZMin+.34;
      const width = Math.min(PW/2+.96,room.x1-.22,-room.x0-.22);
      const side = dir * (leg===0 || leg===5 ? 1 : -1);
      if (leg===1 || leg===4) return safeFloorPos(out.set(0,floor(),leg===1 ? far : near));
      return safeFloorPos(out.set(side*width,floor(),leg===0 || leg===2 ? far : near));
    }
    const near = Math.max(.66,room.walkZMin+.18);
    const outer = room.walkXMax-.10;
    const inner = outer-.69;
    const middle = Math.min(far-.2,Math.max(far-.68,head().z+1.11));
    const leg = (step-1)%8;
    const side = leg===0 || leg>=5 ? dir : -dir;
    const x = side*(leg>=3 && leg<=6 ? inner : outer);
    const z = leg<2 ? far : leg===4 || leg===5 ? middle : near;
    return safeFloorPos(out.set(x, floor(), z));
  }

  // The flying hero's loop angle whose entry path (book -> loop) passes
  // furthest from the player's head, preferring points nearer the wall.
  function safeEntryAngle(f) {
    const hp = head(), probe = { orbit: f.orbit, angle: 0 }, p = new Vector3(), q = new Vector3();
    let best = f.angle, bestScore = -1e9;
    for (let i = 0; i < 24; i++) {
      probe.angle = (i / 24) * Math.PI * 2;
      sampleHeroOrbit(probe, p);
      const clear = Math.sqrt(closestPointOnSeg(f.from, p, hp, q));
      const score = Math.min(clear, 1.6) - 0.12 * p.z + rand(0, 0.05);
      if (score > bestScore) { bestScore = score; best = probe.angle; }
    }
    return best;
  }

  function makeWalkerState(cfg, dir = Math.random() < 0.5 ? -1 : 1) {
    // First stop: beside the wall, off to one side, never towards the player
    const target = safeFloorPos(new Vector3(dir * (PW / 2 + 0.8), floor(), room.around ? 0.6 : room.walkZMin + 0.05));
    const nextTarget = pickFloorWaypoint(1, dir, new Vector3());
    return {
      dir,
      step: 2,
      speed: cfg?.walkSpeed ?? 0.85,
      target,
      nextTarget,
      walkVel: new Vector3(dir * 0.5, 0, 0.6).normalize().multiplyScalar(cfg?.walkSpeed ?? 0.85),
      retargetT: 3.5,
      thumped: false,
    };
  }

  function updateFloorWalker(f, dt) {
    const w = f.walker;
    const fy = floor();
    const hp = head();
    w.retargetT -= dt;
    _a.subVectors(w.target, f.pos);
    _a.y = 0;
    const dist = _a.length();
    if (room.around) { _a.subVectors(walkerDetour(f.pos, w.target, _det), f.pos); _a.y = 0; _a.setLength(Math.max(dist, 1e-3)); }
    if (dist < 0.35 || w.retargetT <= 0) {
      w.target.copy(w.nextTarget);
      pickFloorWaypoint(w.step++, w.dir, w.nextTarget);
      w.retargetT = 1.6 + w.target.distanceTo(f.pos)/w.speed;
    }
    if (dist > 1e-3) {
      _a.multiplyScalar(w.speed / dist);
      // Tangential & radial avoidance around player's 0.90 m personal space so walkers prowl smoothly around player!
      const hx = f.pos.x - hp.x, hz = f.pos.z - hp.z;
      const hd = Math.hypot(hx, hz);
      if (hd < WALKER_HEAD_MIN + 0.35 && hd > 1e-4) {
        const push = ((WALKER_HEAD_MIN + 0.35) - hd) * 2.4;
        _a.x += (hx / hd) * push + (-hz / hd) * w.dir * 0.55;
        _a.z += (hz / hd) * push + (hx / hd) * w.dir * 0.55;
      }
      w.walkVel.lerp(_a, 1-Math.exp(-dt*3.6));
    }
    w.walkVel.y = 0;
    const sp = w.walkVel.length();
    const surgeBoost = 1 + (f.reaction==='freeze' ? -.86 : .55)*f.hitPulse;
    if (sp > w.speed * surgeBoost) w.walkVel.setLength(w.speed * surgeBoost);
    f.pos.x += w.walkVel.x * dt;
    f.pos.z += w.walkVel.z * dt;
    safeFloorPos(f.pos);
    f.vel.copy(w.walkVel);
    f.pos.y = fy;
  }

  function updatePack(dt) {
    packPups.length = 0;
    let wolf;
    for (const f of list) {
      if (f.kind === 'wolf') wolf = f;
      if (f.kind === 'wolfPup' && (f.state === 'out' || f.state === 'fly')) packPups.push(f);
    }
    if (!packPups.length) return;
    if (!guide) {
      const walker = wolf?.walker ?? makeWalkerState({walkSpeed:.75});
      guide = { walker, pos:walker.target.clone(), vel:new Vector3(), hitPulse:0 };
      wolfTrail = createWolfTrail(guide.pos, walker.dir);
    }
    if (wolf?.state === 'fly') guide.pos.copy(wolf.pos);
    else if (!wolf || (wolf.state!=='wait' && !activeMember(wolf))) {
      // Continue the same route when the adult returns to its page.
      updateFloorWalker(guide,dt);
    }
    wolfTrail.record(guide.pos);
    for (let i=0;i<packPups.length;i++) {
      const pup = packPups[i];
      safeFloorPos(wolfTrail.seat(i,pup.packGoal));
    }
  }

  function followPack(f,dt) {
    const goal = walkerDetour(f.pos,f.packGoal,_det);
    _a.subVectors(goal,f.pos).multiplyScalar(6);
    _a.y = 0;
    for (const mate of packPups) {
      if (mate===f || mate.state!=='fly') continue;
      _b.subVectors(f.pos,mate.pos);
      const d = _b.length();
      if (d<.40 && d>.001) _a.addScaledVector(_b,12*(.40-d)/d);
    }
    _b.subVectors(f.pos,guide.pos);
    const d = _b.length();
    if (d<.56 && d>.001) _a.addScaledVector(_b,12*(.56-d)/d);
    f.packVel.lerp(_a.clampLength(0,1.32),1-Math.exp(-10*dt));
    f.pos.addScaledVector(f.packVel,dt);
    safeFloorPos(f.pos);
  }

  // Pick a deep 3D waypoint in each species' true altitude band & separate compass sector!
  function pickRoomWaypoint(kind, stepIdx, out, flockIdx = 0) {
    const hp = head();
    const fy = floor();
    const ceilH = Math.max(2.0, room.yCeil - fy);
    if (room.perches.length > 0 && (kind === 'butterfly' || kind === 'dragonfly' || kind === 'crane') && stepIdx % 3 === 1) {
      const p = pick(room.perches);
      return safe(out.set(p.x + rand(-0.22, 0.22), p.y + rand(0.04, 0.22), p.z + rand(-0.22, 0.22)));
    }
    // Spread flocks around different compass quadrants so they never bunch up
    const angle = ((flockIdx * 2.15) + stepIdx * 1.37 + rand(-0.4, 0.4));
    const rFrac = stepIdx % 3 === 0 ? rand(0.68, 0.96) : rand(0.45, 0.85);
    let x = Math.cos(angle) * room.xMax * rFrac;
    let z = Math.max(0.45, Math.min(room.zMax * 0.95, hp.z * 0.85 + Math.sin(angle) * (room.zMax * 0.55) + 0.35));
    if (room.around) {
      // compass points all round the player, out to the scanned room's walls
      const r = 2.6 * rFrac;
      x = hp.x + Math.cos(angle) * r; z = hp.z + Math.sin(angle) * r;
    }

    let y;
    let minFloor = 0.14;
    if (kind === 'manta') {
      // Manta Rays skim inches above the real floor like stingrays over sand!
      minFloor = 0.08;
      y = fy + rand(0.10, 0.34);
    } else if (kind === 'shuriken') {
      // Shurikens skim low & bank across the lower room
      minFloor = 0.16;
      y = fy + rand(0.18, 0.72);
    } else if (kind === 'pterodactyl' || kind === 'crane') {
      // High ceiling soarers!
      y = fy + rand(ceilH * 0.72, ceilH - 0.14);
    } else if (kind === 'jellyfish') {
      // Full vertical column: pulses from near the floor all the way up toward the ceiling!
      minFloor = 0.14;
      y = fy + (stepIdx % 2 === 0 ? rand(0.22, 0.75) : rand(ceilH * 0.58, ceilH - 0.25));
    } else if (kind === 'bat') {
      // Bats swoop from high ceiling corners down low and back up
      minFloor = 0.24;
      y = fy + (stepIdx % 2 === 0 ? rand(ceilH * 0.70, ceilH - 0.16) : rand(0.35, 0.95));
    } else if (kind === 'butterfly') {
      minFloor = 0.20;
      y = fy + rand(0.26, 1.15);
    } else if (kind === 'goldfish') {
      // Goldfish swim through the air at chest-to-eye height, like an aquarium in the room
      y = fy + rand(0.85, Math.min(1.70, ceilH * 0.70));
    } else if (kind === 'hummingbird') {
      y = fy + rand(0.70, ceilH * 0.80);
    } else {
      y = fy + rand(0.45, ceilH * 0.72);
    }
    out.set(x,y,z);
    return safe(out, 0, minFloor);
  }

  // Preset-driven room-depth choreography for all 7 flying & swimming GLB Heroes:
  // sweeping figure-eights, playful dives down to 1.20 m eye-level passes, and overhead banked turns!
  function makeHeroOrbit(cfg) {
    const hp = head();
    const fy = floor();
    const ceilH = Math.max(2.35, room.yCeil - fy);
    const dir = Math.random() < 0.5 ? -1 : 1;
    const preset = cfg?.orbitPreset ?? 'skySwirl';

    let minAlt = 1.20;
    let maxAlt = Math.min(2.35, ceilH - 0.16);
    let w = 0.44 * dir;
    let cz = Math.max(1.50, Math.min(2.70, hp.z + 0.85));
    let az = Math.max(0.75, Math.min(1.25, room.zMax * 0.42));
    let ax = Math.min(room.xMax * 0.92, Math.max(1.65, PW * 0.82 + 0.72));

    if (preset === 'eyeCruise') {
      // Koi: lazy eye-level passes across the room
      minAlt = 1.15;
      maxAlt = Math.min(1.65, ceilH - 0.25);
      w = 0.36 * dir;
      cz = Math.max(1.35, Math.min(2.35, hp.z + 0.55));
      az = Math.max(0.65, Math.min(1.05, room.zMax * 0.36));
    } else if (preset === 'prowl') {
      // Hammerhead: agile predator mid-room figure-eight
      minAlt = 1.20;
      maxAlt = Math.min(1.90, ceilH - 0.20);
      w = 0.48 * dir;
    } else if (preset === 'breach') {
      // Humpback Whale: slow sweeping overhead breaches & deep dives
      minAlt = 1.20;
      maxAlt = Math.min(2.38, ceilH - 0.16);
      w = 0.30 * dir;
      ax = Math.min(room.xMax * 0.94, Math.max(1.70, PW * 0.85 + 0.78));
    } else if (preset === 'swoopDive') {
      // Great Horned Owl: high corners sweeping into low 1.20 m silent passes
      minAlt = 1.20;
      maxAlt = Math.min(2.38, ceilH - 0.14);
      w = 0.44 * dir;
    } else if (preset === 'seaGlide') {
      // Sea Turtle: calm rhythmic mid-to-high oceanic glide
      minAlt = 1.20;
      maxAlt = Math.min(2.05, ceilH - 0.18);
      w = 0.34 * dir;
    } else if (preset === 'kite') {
      // A high pass shows the folded wings and leaves the lower lane
      // free for the oarfish. Give the wingtips extra head clearance.
      minAlt = Math.min(1.83,ceilH-.55);
      maxAlt = Math.min(2.44,ceilH-.15);
      w = .29 * dir;
      ax *= .86;
    } else if (preset === 'highSoar') {
      // Royal Phoenix: radiant overhead arcs + dramatic mid-room dips
      minAlt = 1.22;
      maxAlt = Math.min(2.40, ceilH - 0.14);
      w = 0.45 * dir;
    }

    const minY = fy + minAlt;
    const maxY = Math.max(minY + 0.40, fy + maxAlt);
    if (room.around) {
      // A loop all the way round the player, wide enough to pass outside the
      // wall's side edges (never through the glass), if the room has space.
      const r = Math.max(1.5, Math.sqrt(hp.z * hp.z + (PW / 2 + 0.7) ** 2));
      if (hp.z - r > room.z0 && hp.x - r > room.x0 && hp.x + r < room.x1) {
        return { cx: hp.x, cy: (minY + maxY) * 0.5, ax: r, ay: Math.max(0.20, (maxY - minY) * 0.5), cz: hp.z, az: r, minAlt, w, preset, around: true };
      }
    }
    return {
      cx: 0,
      cy: (minY + maxY) * 0.5,
      ax,
      ay: Math.max(0.20, (maxY - minY) * 0.5),
      cz,
      az,
      minAlt,
      w,
      preset,
    };
  }

  function sampleHeroOrbit(f, out) {
    const L = f.orbit, a = f.angle;
    const x = L.cx + Math.sin(a) * L.ax + Math.sin(a * 2.0 + 0.7) * (L.around ? 0.12 : 0.24);
    const z = L.around ? L.cz + Math.cos(a) * L.az + Math.cos(a * 1.5) * 0.12
      : L.cz + Math.sin(a * 0.5 + 0.5) * L.az + Math.cos(a * 1.5) * 0.22;
    let y;
    if (L.preset === 'ribbon') {
      y = L.cy + L.ay*(.56*Math.sin(a*2.1)+.26*Math.sin(a*4.2+.6));
    } else if (L.preset === 'eyeCruise') {
      y = L.cy + Math.sin(a * 1.2 + 0.3) * L.ay;
    } else if (L.preset === 'breach') {
      y = L.cy + Math.sin(a * 0.9 + 0.2) * L.ay * 0.88 + Math.cos(a * 1.8) * L.ay * 0.12;
    } else {
      y = L.cy + Math.sin(a * 1.5 + 0.3) * L.ay * 0.78 + Math.cos(a * 0.75) * L.ay * 0.22;
    }
    out.set(x,y,z);
    if (encounter?.a===f && f.kind!=='turtle') {
      const {b,pulse}=encounter;
      out.lerp(paneDetour(out,b.pos,_det),pulse*(f.kind==='hammerhead' ? .66 : .42));
      if(f.kind==='owl') out.y-=pulse*.24;
    }
    return safe(out, L.preset==='kite' ? .54 : .14, L.minAlt ?? 1.15);
  }

  function formationWaypoint(fl, leg, out) {
    const hp = head();
    if (fl.school && leg%4<2 && room.zMax-hp.z>.95) {
      // Line up in front of the reader, then slip past and rejoin behind.
      const z = leg%4 ? hp.z+1.44 : Math.max(.48,hp.z-.95);
      return safe(out.set(hp.x,hp.y-.48,z));
    }
    if (fl.birds && leg%4<2) {
      const right = (leg+fl.id)%2===0;
      const x = right ? room.x1-.52 : room.x0+.52;
      return safe(out.set(x,room.yCeil-.32,hp.z+(leg%4 ? .62 : -.32)));
    }
    return pickRoomWaypoint(fl.kind,fl.step,out,fl.id);
  }

  function makeFlockState(id, kind, startPos, visitorKind) {
    const speedMap = {
      plane: 1.50, bat: 1.42, shuriken: 1.38, pterodactyl: 1.20,
      crane: 1.08, dragonfly: 1.28, manta: 0.84, butterfly: 0.88, jellyfish: 0.60,
      hummingbird: 1.30, goldfish: 0.78,
    };
    const wp0 = pickRoomWaypoint(kind, id, new Vector3(), id);
    const wp1 = pickRoomWaypoint(kind, id + 1, new Vector3(), id);
    return {
      id,
      kind,
      visitorKind,
      heading: Math.atan2(wp0.x - startPos.x, wp0.z - startPos.z),
      turn: 0, clock: 0, play: 0,
      pos: startPos.clone(),
      vel: wp0.clone().sub(startPos).normalize().multiplyScalar(speedMap[kind] ?? 1.05),
      speed: speedMap[kind] ?? 1.05,
      target: wp0,
      nextTarget: wp1,
      step: id + 2,
      retargetT: rand(3.2, 5.2),
    };
  }

  const activeMember=f=>f.state==='peel' || f.state==='out' || f.state==='fly';
  let play, encounter;
  function updateFlockStates(dt, unpaintedTotal) {
    const hp = head();
    // Only steer a school while at least one of its members is active.
    const arr = movingFlocks;
    arr.length = 0;
    for (const fl of flocks.values()) {
      if (fl.members.some(activeMember)) arr.push(fl);
    }
    encounter=play?.tick(list,dt);
    for (let i = 0; i < arr.length; i++) {
      const fl = arr[i];
      fl.retargetT -= dt;
      _a.subVectors(fl.target, fl.pos);
      const dist = _a.length();
      if (room.around) _a.subVectors(paneDetour(fl.pos, fl.target, _det), fl.pos).setLength(Math.max(dist, 1e-3));
      if (dist < 0.36 || fl.retargetT <= 0) {
        fl.target.copy(fl.nextTarget);
        if (unpaintedTotal <= 2 && fl.step % 2 === 0) {
          safe(fl.nextTarget.set(rand(-1.2, 1.2), hp.y + rand(-0.22, 0.45), rand(0.75, Math.max(1.45, hp.z + 0.25))));
        } else {
          formationWaypoint(fl, ++fl.leg, fl.nextTarget);
        }
        fl.step++;
        fl.retargetT = rand(3.4, 5.6);
      }
      if (dist > 1e-3) {
        _a.multiplyScalar(fl.speed / dist);
        fl.vel.lerp(_a, Math.min(1, dt * 1.65));
      }
      fl.play=0;
      if (encounter) {
        const {a,b,pulse}=encounter;
        if (fl===b.flock) {
          fl.play=pulse;
          if (a.kind==='turtle' && fl.pos.distanceToSquared(a.pos)>.45) {
            _a.subVectors(paneDetour(fl.pos,a.pos,_det),fl.pos).setLength(fl.speed);
            fl.vel.lerp(_a,Math.min(1,dt*5*pulse));
          } else if(a!==b && a.flock!==fl && a.kind!=='turtle') {
            _a.subVectors(fl.pos,a.pos).setLength(fl.speed);
            fl.vel.lerp(_a,Math.min(1,dt*2*pulse));
          }
        } else if(fl===a.flock && a.kind==='peregrine') {
          _a.subVectors(paneDetour(fl.pos,b.pos,_det),fl.pos).setLength(fl.speed);
          fl.vel.lerp(_a,Math.min(1,dt*6*pulse));
          fl.play=pulse*2;
        }
      }
      // Active flock-to-flock repulsion so schools never gather in one place!
      for (let j = 0; j < arr.length; j++) {
        if (i === j) continue;
        _b.subVectors(fl.pos, arr[j].pos);
        const dSq = _b.lengthSq();
        const gap = fl.play && arr[j].play ? .88 : 1.65;
        if (dSq > 1e-4 && dSq < gap*gap) {
          const d = Math.sqrt(dSq);
          fl.vel.addScaledVector(_b, ((gap - d) / d) * dt * 2.2);
        }
      }
      const stride = steerVisitors(fl, room, dt);
      regroup(fl,dt);
      const sp = fl.vel.length();
      if (sp > 1e-3) fl.vel.multiplyScalar(fl.speed / sp);
      fl.pos.addScaledVector(fl.vel, dt * stride * (1+.18*Math.abs(fl.play)));
      safe(fl.pos, 0, fl.kind === 'manta' ? 0.08 : 0.14);
    }
  }

  // A deliberate touch can still call a particular school off the paper.
  function peelSlot(slot) {
    const target = list.find(f => f.slot === slot && f.state === 'wait' && f.queued);
    if (!target) return false;
    target.queued = false;
    target.t = 0;
    let delay = .18;
    for (const mate of list) {
      if (mate !== target && mate.queued && mate.state === 'wait' && mate.slot.flock === slot.flock) {
        mate.queued = false;
        mate.t = -delay;
        delay += .18;
      }
    }
    return true;
  }

  const pickMotion = createMotionPicker();
  let untilPeel = 0;

  function spawnPage(pageNum) {
    clear();
    scanRoom();
    play = pageNum>1 ? createPlay() : null;
    const spec = makeSpread(pageNum,getAvailableHeroIds());
    untilPeel = .65;
    const slots = layoutPage(spec, PW, PH);
    sketchbook.setPage(slots, pageNum);

    // Group slots by flock so largest leads & smaller schoolmates take wing positions
    const flockMembers = new Map();
    for (const s of slots) {
      if (!flockMembers.has(s.flock)) flockMembers.set(s.flock, []);
      flockMembers.get(s.flock).push(s);
    }
    for (const arr of flockMembers.values()) arr.sort((a, b) => b.scale - a.scale);

    for (const [flockId, members] of flockMembers) {
      const lead = members[0];
      const startFrom = new Vector3(lead.x, lead.y, 0.35);
      const visitor = lead.kind==='whale' && !lead.paperWhale ? null : visitors[lead.kind];
      if (!isHero(lead.kind) && lead.kind!=='wolfPup' && !visitor?.walkSpeed) {
        const fl = makeFlockState(flockId, visitor?.flight ?? lead.kind, startFrom, visitor && lead.kind);
        fl.school = members.length>1 && (lead.kind==='goldfish' || lead.kind==='angelfish');
        fl.birds = members.length>1 && ['crane','swallow','pterodactyl'].includes(lead.kind);
        fl.leg = 0;
        if (fl.school || fl.birds) formationWaypoint(fl,0,fl.nextTarget);
        fl.members = [];
        fl.first = 0;
        fl.seats = members.map((slot,i)=>formation(slot.kind,i,slot.width));
        flocks.set(flockId, fl);
      }

      const family = flocks.get(flockId)?.members ?? [];
      const phase = lead.phase ?? rand(0,Math.PI*2);
      members.forEach((slot, rank) => {
        const isGlbHero = isHero(slot.kind);
        const isPackPup = slot.kind === 'wolfPup';
        const profile = longPaper[slot.kind];
        const heroCfg = profile ? { ...ribbonConfig, ...profile, id:slot.kind }
          : slot.kind === 'dragon' ? ribbonConfig : isGlbHero ? getHeroConfig(slot.kind) : null;
        const isWalkerHero = Boolean(heroCfg?.isWalker);
        let paperBounds = null, ribbon = null;
        if (slot.kind === 'dragon' || profile) {
          ribbon = createRibbon(parent, slot.kind);
          ribbons.add(ribbon);
          paperBounds = ribbon.bounds;
        } else if (visitor?.zones) {
          const { min, max } = visitorRenderer.bounds(slot.kind);
          paperBounds = {
            bboxMin: min, bboxMax: max, rotQ: new Quaternion(),
            hitSpheres: deriveHitSpheres(min, max, heroCfg.zoneMode),
            zoneOrigins: deriveZoneOrigins(min, max, heroCfg.zoneMode),
          };
        } else if (isGlbHero) heroPool.ensureLoaded(slot.kind);
        if (isPackPup) heroPool.ensureLoaded('wolf');
        const from = new Vector3(slot.x, slot.y, 0.014);
        const off = formation(slot.kind,rank,slot.width);
        const otherWalker = (isWalkerHero || visitor?.walkSpeed) && list.find(x => x.walker);
        const f = {
          slot,
          kind: slot.kind,
          heroCfg,
          scale: slot.scale,
          flockId,
          rank,
          formOffset: new Vector3(...off),
          family, flock:flocks.get(flockId),
          scatter:0,
          spacing:new Vector3(),
          orbit: isGlbHero && !isWalkerHero ? makeHeroOrbit(heroCfg) : null,
          visitor, paperBounds, ribbon,
          walker: isWalkerHero || visitor?.walkSpeed
            ? makeWalkerState(heroCfg ?? visitor, otherWalker ? -otherWalker.walker.dir : undefined)
            : null,
          tilt: rand(0.18, 0.36) * (rank % 2 ? -1 : 1),
          angle: rand(0, Math.PI * 2),
          phase: phase - rank*.48,
          state: 'wait',
          queued: true,
          t: 0,
          from,
          pos: from.clone(),
          prevPos: from.clone(),
          vel: new Vector3(0, 0, 0.6),
          quat: new Quaternion(),
          hitRadius: isPackPup ? 0.24 : (visitor?.radius ?? BASE_RADIUS[slot.kind] ?? 0.11) * (0.72 + 0.32 * slot.scale) + 0.02,
          // Paint & pattern state
          paintColor: 0xffffff,
          accentColor: 0xffffff,
          rainbow: false,
          spread: 0,
          reveal: 0,
          flash: 0,
          hitLocal: new Vector3(),
          // Dodge reaction to near-miss balls
          dodgeVel: new Vector3(),
          dodgeT: 0,
          // Knockback & spiraling return state
          knockVel: new Vector3(),
          retFrom: new Vector3(),
          retMid: new Vector3(),
          retDur: 1.35,
          retRollDir: Math.random() < 0.5 ? -1 : 1,
          trailTimer: 0,
          // Dragonfly hover-and-dart state
          hoverOff: new Vector3(),
          dartFrom: new Vector3(),
          dartTo: new Vector3(),
          dartMode: 'hover',
          dartT: rand(0.7, 1.4),
          dartDur: 0.4,
          packGoal: isPackPup ? new Vector3() : null,
          packVel: isPackPup ? new Vector3() : null,
          // GLB Hero 4-zone watercolour state
          sectionsHit: 0,
          dragonShimmer: 0,
          sectionPainted: isGlbHero ? [false, false, false, false] : null,
          zoneReveal: isGlbHero ? [0, 0, 0, 0] : null,
          zoneHitPos: isGlbHero ? [new Vector3(), new Vector3(), new Vector3(), new Vector3()] : null,
          zoneTint: isGlbHero ? [0xffffff, 0xffffff, 0xffffff, 0xffffff] : null,
          zoneRainbow: isGlbHero ? [0, 0, 0, 0] : null,
          animPhase: rand(0, Math.PI * 2),
          wakeAmount: 0,
          hitPulseT: 0,
          hitPulseDur: isWalkerHero || isPackPup ? 0.38 : 0.42,
          hitPulse: 0,
          turnRate: 0,
          pitchRate: 0,
          prevHeading: 0,
          prevPitch: 0,
          wingWakeT: 0,
          rollBank: 0,
        };
        // Big animals never come straight at the player as they leave the book
        // (Kas 2026-12-07): start the loop where the way out keeps clear of the head.
        if (f.orbit) f.angle = safeEntryAngle(f);
        family.push(f);
        list.push(f);
      });
    }
    return slots;
  }

  // Compute species-specific swimming/flying motion around its school's formation anchor!
  function sampleSchoolMember(f, time, out) {
    const fl = flocks.get(f.flockId);
    if (!fl) return safe(out.copy(f.pos));

    if (fl.visitorKind) {
      sampleVisitor(fl, f, out);
      return finishFormation(fl,f,out);
    }

    _fwd.set(Math.sin(f.followHeading),0,Math.cos(f.followHeading));
    _right.set(_fwd.z,0,-_fwd.x);
    out.copy(fl.pos)
      .addScaledVector(_right, f.formOffset.x)
      .addScaledVector(_up, f.formOffset.y)
      .addScaledVector(_fwd, -f.formOffset.z);

    // Expressive species motion signature layered onto the school!
    const motion = f.kind;
    const ph = f.phase - f.rank * 0.55;
    if (motion === 'jellyfish') {
      const cyc = (time * 0.46 + ph * 0.16 + 10) % 1;
      const rise = cyc < 0.32 ? Math.sin((cyc / 0.32) * Math.PI * 0.5) : 1 - Math.pow((cyc - 0.32) / 0.68, 1.35);
      out.y += -0.14 + rise * 0.30;
      out.x += Math.sin(time * 1.1 + ph) * 0.05;
    } else if (motion === 'manta') {
      // Slow oceanic undulation — baby mantas swim in gentle phase lag behind mother!
      out.y += Math.sin(time * 1.6 + ph) * 0.08;
      out.x += Math.cos(time * 0.9 + ph) * 0.06;
    } else if (motion === 'butterfly') {
      // Playful dancing flutter weave
      out.x += Math.sin(time * 2.8 + ph) * 0.11;
      out.y += Math.sin(time * 3.6 + ph * 1.3) * 0.09;
      out.z += Math.cos(time * 2.2 + ph) * 0.08;
    } else if (motion === 'bat') {
      // Deep swooping dive arcs
      out.y += Math.cos(time * 2.3 + ph) * 0.22;
    } else if (motion === 'goldfish') {
      // Drift across the swimming direction, with a slight lag for the fry.
      out.addScaledVector(_right, Math.sin(time * 1.3 + ph) * .07);
      out.y += Math.sin(time * 0.9 + ph * 1.4) * 0.05;
    } else if (motion === 'plane' || motion === 'shuriken') {
      out.y += Math.sin(time * 1.9 + ph) * 0.07;
    } else if (motion === 'crane' || motion === 'pterodactyl') {
      out.y += Math.sin(time * 1.4 + ph) * 0.06;
    }
    return finishFormation(fl,f,out);
  }

  function finishFormation(fl,f,out) {
    if (fl.school) {
      // Open the two lanes progressively, front to back. Use each fish's
      // depth so the last row stays clear until it too has passed.
      const hp = head();
      const near = clamp01((1.24-Math.hypot(out.x-hp.x,out.z-hp.z))/.94);
      const side = (f.rank%2 ? -1 : 1)*Math.sign(f.slot.width || 1);
      const split = near*near*(3-2*near);
      out.x += (hp.x + side*(.67+.08*Math.floor(f.rank/2))-out.x)*split;
    } else if (fl.birds) {
      out.y += .12*Math.sin(fl.clock*1.25-f.formOffset.z*.9) - .19*fl.turn*f.formOffset.x;
    }
    if (fl.play && encounter?.b.flock===fl) {
      const angle = 3.4*fl.clock - f.rank*.95;
      const split = f.rank%2 ? -1 : 1;
      const cause=encounter.a.kind;
      const sweep = fl.play*(cause==='hammerhead' ? split*.46 :
        cause==='dragon' ? split*.4 : Math.cos(angle)*(cause==='butterfly' ? .36 : .19));
      out.x += sweep*Math.cos(fl.heading);
      out.z -= sweep*Math.sin(fl.heading);
      out.y += fl.play*Math.sin(angle)*(cause==='butterfly' ? .29 : .16);
      if (cause==='manta' && f.rank) out.z+=fl.play*.3*split;
    }
    if (f.family.length>1) {
      out.add(f.spacing);
      if(f.scatter>0){
        const side=f.rank%2 ? -1 : 1;
        out.x+=side*.26*Math.sin(Math.PI*f.scatter);
        out.y+=side*.12*Math.sin(Math.PI*f.scatter);
      }
    }
    safe(out);
    // At a room edge two different seats can clamp to the same point.
    // Higher ranks have already moved in this frame. Ease clear of them
    // and reapply the room constraints before posing the sheet.
    if(f.state==='fly'){
      for(let i=f.rank+1;i<f.family.length;i++){
        const mate=f.family[i];
        if(mate.state!=='fly') continue;
        const gap=f.kind==='manta' ? .34 : .18;
        _b.subVectors(out,mate.pos);
        const d=_b.length();
        if(d>=gap) continue;
        if(d<.001) _b.set(0,1,0);
        out.add(_b.setLength((gap-d)*.75));
        safe(out);
      }
    }
    return out;
  }

  function paintGlbHero(f, hitZone, color, rainbow, contactPos) {
    const cfg = f.heroCfg ?? getHeroConfig(f.kind);
    const { zoneOrigins, rotQ } = f.paperBounds ?? heroPool.getBounds(f.kind);
    let zone = Math.max(0, Math.min(3, hitZone));
    _scl.setScalar(f.scale * cfg.scale);
    _q.copy(f.quat).multiply(rotQ);
    _mat.compose(f.pos, _q, _scl);
    _inv.copy(_mat).invert();
    const localHit = (contactPos ? _a.copy(contactPos) : _a.copy(f.pos)).applyMatrix4(_inv);

    let cascaded = false;
    if (f.sectionPainted[zone]) {
      let alt = -1, bestD = 1e9;
      for (let s = 0; s < HERO_SECTIONS; s++) {
        if (f.sectionPainted[s]) continue;
        const d = localHit.distanceToSquared(zoneOrigins[s]);
        if (d < bestD) { bestD = d; alt = s; }
      }
      if (alt >= 0) { zone = alt; cascaded = true; }
    }

    const newlyPainted = !f.sectionPainted[zone];
    f.sectionPainted[zone] = true;
    f.struckZone = zone;
    f.slot.sectionColors[zone] = color;
    f.zoneTint[zone] = color;
    f.zoneRainbow[zone] = rainbow ? 1 : 0;
    f.zoneReveal[zone] = Math.max(f.zoneReveal[zone], 0.02);
    f.zoneHitPos[zone].copy(cascaded ? zoneOrigins[zone] : localHit);
    f.ribbon?.startWash(zone,f.zoneHitPos[zone]);

    if (zone === 0) {
      f.paintColor = color;
      f.accentColor = accentColorFor(color);
      f.rainbow = rainbow;
    }
    f.hitPulseT = f.hitPulseDur;
    if (cfg.isWalker) sfx.tone({ type: 'sine', f: 115, f2: 52, d: 0.14, peak: 0.10 });
    if (onReturnTrail) {
      const origin = contactPos ?? f.pos;
      for (let d = 0; d < 3; d++) {
        _b.set(
          origin.x + rand(-0.08, 0.08),
          origin.y + rand(-0.06, 0.06),
          origin.z + rand(-0.08, 0.08),
        );
        onReturnTrail(_b, f.vel, color, rainbow);
      }
    }

    f.sectionsHit = f.sectionPainted.filter(Boolean).length;
    const allDone = f.sectionsHit >= HERO_SECTIONS;
    if (allDone && (f.state === 'fly' || f.state === 'out')) {
      f.state = 'hit';
      f.t = 0;
      f.dragonShimmer = 1.65;
      f.slot.colors = f.slot.sectionColors.slice();
      f.slot.sectionRainbow = f.zoneRainbow.slice();
      f.slot.rainbow = rainbow;
    }
    return { newlyPainted, allDone, sectionsHit: f.sectionsHit, totalSections: HERO_SECTIONS };
  }

  // Swept segment collision (`p0 -> p1`) + near-miss scatter reaction!
  function hitTest(p1, r, p0 = null) {
    const a = p0 ?? p1;
    let best = null, bdSq = 1e9;
    for (const f of list) {
      if (f.state !== 'fly' && f.state !== 'out') continue;
      if (f.state === 'out' && f.t < 0.22) continue;
      if (isHero(f.kind)) {
        const cfg = f.heroCfg ?? getHeroConfig(f.kind);
        const { hitSpheres, rotQ } = f.paperBounds ?? heroPool.getBounds(f.kind);
        const s = f.scale * cfg.scale;
        _scl.setScalar(s);
        _q.copy(f.quat).multiply(rotQ);
        _mat.compose(f.pos, _q, _scl);
        for (const sp of hitSpheres) {
          _a.copy(sp.pos).applyMatrix4(_mat);
          const sr = sp.r * s + r;
          const dSq = closestPointOnSeg(a, p1, _a, _segPt);
          if (dSq < sr * sr && dSq < bdSq) {
            bdSq = dSq;
            best = { f, segIdx: sp.zone, pos: _a.clone(), contact: _segPt.clone() };
          }
        }
      } else if (f.visitor?.targets) {
        for (const [y,z,radius] of f.visitor.targets) {
          _b.set(0,y,z).multiplyScalar(f.scale).applyQuaternion(f.quat).add(f.pos);
          const dSq = closestPointOnSeg(a, p1, _b, _segPt);
          if (dSq < (radius*Math.max(.88,f.scale) + r)**2 && dSq < bdSq) {
            bdSq = dSq;
            best = { f, segIdx: -1, pos: _b.clone(), contact: _segPt.clone() };
          }
        }
      } else if (f.kind === 'wolfPup') {
        _b.set(f.pos.x, f.pos.y + 0.16, f.pos.z);
        const thresh = f.hitRadius + r;
        const dSq = closestPointOnSeg(a, p1, _b, _segPt);
        if (dSq < thresh * thresh && dSq < bdSq) {
          bdSq = dSq;
          best = { f, segIdx: -1, pos: _b.clone(), contact: _segPt.clone() };
        }
      } else {
        const thresh = f.hitRadius + r;
        const dSq = closestPointOnSeg(a, p1, f.pos, _segPt);
        if (dSq < thresh * thresh && dSq < bdSq) {
          bdSq = dSq;
          best = { f, segIdx: -1, pos: f.pos.clone(), contact: _segPt.clone() };
        } else if (p0 && f.state === 'fly' && f.dodgeT <= 0) {
          // Near-miss startle/juke! Creature flinches playfully away from whizzing ball
          const nearR = thresh + 0.34;
          if (dSq < nearR * nearR) {
            _a.subVectors(f.pos, _segPt);
            if (_a.lengthSq() > 1e-4) {
              _a.normalize().multiplyScalar(0.95);
              _a.y += 0.28;
              f.dodgeVel.copy(_a);
              f.dodgeT = 0.55;
              sfx.noise({ type: 'bandpass', f: 2400, f2: 3800, q: 1.8, a: 0.004, d: 0.09, peak: 0.04 });
            }
          }
        }
      }
    }
    if (!best && p0) {
      for(const f of list){
        if(f.state==='fly' && f.family.length>1 && f.scatter<=0 &&
           closestPointOnSeg(a,p1,f.pos,_segPt)<.16) f.scatter=1;
      }
    }
    return best;
  }

  function aimTargets(only=null) {
    const out = [];
    for (const f of list) {
      if (only && f!==only) continue;
      if (f.state !== 'fly' && f.state !== 'out') continue;
      if (isHero(f.kind)) {
        const cfg = f.heroCfg ?? getHeroConfig(f.kind);
        const { hitSpheres, rotQ } = f.paperBounds ?? heroPool.getBounds(f.kind);
        const s = f.scale * cfg.scale;
        _scl.setScalar(s);
        _q.copy(f.quat).multiply(rotQ);
        _mat.compose(f.pos, _q, _scl);
        for (const sp of hitSpheres) {
          if (f.sectionPainted[sp.zone]) continue;
          out.push({ f, segIdx:sp.zone, pos: sp.pos.clone().applyMatrix4(_mat), vel: f.vel, r: sp.r * s });
        }
      } else if (f.visitor?.targets) {
        for (const [y,z,radius] of f.visitor.targets) {
          const pos = new Vector3(0,y,z).multiplyScalar(f.scale).applyQuaternion(f.quat).add(f.pos);
          out.push({ f, segIdx:-1, pos, vel: f.vel, r: radius*Math.max(.88,f.scale) });
        }
      } else if (f.kind === 'wolfPup') {
        out.push({ f, segIdx:-1, pos: new Vector3(f.pos.x, f.pos.y + 0.16, f.pos.z), vel: f.vel, r: f.hitRadius });
      } else {
        out.push({ f, segIdx:-1, pos: f.pos, vel: f.vel, r: f.hitRadius });
      }
    }
    return out;
  }

  function paint(hit, color, rainbow, pushVel, contactPos) {
    const { f, segIdx } = hit;
    play?.cancel(f);
    for (const mate of f.family) if(mate!==f && mate.state==='fly') mate.scatter=1;
    if (isHero(f.kind)) {
      const res = paintGlbHero(f, segIdx, color, rainbow, contactPos);
      pickMotion(f);
      if ((f.walker || f.approachSide) && res.allDone) {
        f.impactQuat = f.quat.clone();
        f.impactPos = f.pos.clone();
      }
      return { pos: hit.pos, dragon: true, ...res };
    }
    f.paintColor = color;
    f.accentColor = accentColorFor(color);
    f.rainbow = rainbow;
    f.spread = 0.05;
    f.reveal = 0.02;
    f.flash = 1.0;
    f.hitPulseT = 0.38;
    f.hitPulseDur = 0.38;
    f.hitPulse = 1.0;
    f.slot.colors = [color];
    f.slot.rainbow = rainbow;
    _scl.setScalar(f.kind === 'wolfPup' ? PACK_WOLF_SCALE : f.scale);
    _mat.compose(f.pos, f.quat, _scl);
    _inv.copy(_mat).invert();
    f.hitLocal.copy(contactPos ?? hit.pos ?? f.pos).applyMatrix4(_inv).clampLength(0, 0.65);

    if (!f.visitor && isPaperAnimal(f.kind)) renderer.startWash(f.kind,f.hitLocal);
    if (f.kind === 'wolfPup') {
      sfx.tone({ type: 'triangle', f: 680, f2: 1040, a: 0.002, d: 0.13, peak: 0.08 });
      if (onReturnTrail) {
        const origin = contactPos ?? hit.pos ?? f.pos;
        for (let d = 0; d < 2; d++) onReturnTrail(origin, f.vel, color, rainbow);
      }
    }

    // Big gratifying hit-stop -> tumbling/yip-hop -> spiraling return!
    f.state = 'hit';
    f.t = 0;
    if (f.visitor || isPaperAnimal(f.kind) || f.kind === 'wolfPup') {
      pickMotion(f);
      f.impactQuat = f.quat.clone();
      f.impactPos = f.pos.clone();
    }
    f.knockVel.copy(f.vel).multiplyScalar(0.2);
    if (pushVel) f.knockVel.addScaledVector(pushVel, 0.40);
    f.knockVel.y += 0.30;
    f.knockVel.clampLength(0.55, 2.5);
    return { pos: (hit.pos ?? f.pos).clone(), dragon: false, newlyPainted: true, allDone: true };
  }

  function recallAll() {
    play=null; encounter=null;
    for (const f of list) {
      if (f.state === 'wait' || f.state === 'peel') {
        f.state = 'done';
      } else if (f.state === 'out' || f.state === 'fly') {
        f.state = 'return';
        f.t = 0;
        f.retFrom.copy(f.pos);
        f.retMid.copy(f.pos).lerp(f.from, 0.5).add(_c.set(rand(-0.25, 0.25), rand(0.16, 0.34), 0.25));
        f.retDur = isHero(f.kind) ? 1.8 : 1.15;
        f.uncoloredRecall = true;
      }
    }
  }

  // Bring the last target into a slow, repeatable pass on the book side
  // of the player. Aim, contact and each hero's remaining zones stay live.
  function approach(f, dt, grounded) {
    const hp = head(), t = f.soloTime-.75;
    const side = f.approachSide;
    const hero = !!f.heroCfg;
    const sway = Math.sin(t*1.18);
    const face = room.around && hp.z<0 ? -1 : 1;
    if (grounded) {
      safeFloorPos(_a.set(hp.x + side*(1.08+.16*sway), floor(), face*Math.max(.50,Math.abs(hp.z)-.75)));
    } else {
      const x = hp.x + side*((hero ? .98 : .48)+.32*sway);
      const z = face*Math.max(.46,Math.abs(hp.z)-(hero ? 1.12 : .86));
      safe(_a.set(x,hp.y-.18+.13*Math.cos(t*1.5),z),hero ? .55 : .18);
    }
    const goal = grounded ? walkerDetour(f.pos,_a,_det) : paneDetour(f.pos,_a,_det);
    _b.subVectors(goal,f.pos).multiplyScalar(1.85).clampLength(0,grounded ? .78 : .96);
    f.vel.lerp(_b,1-Math.exp(-6*dt)).clampLength(0,1.15);
    f.pos.addScaledVector(f.vel,dt);
    if (grounded) safeFloorPos(f.pos);
    else safe(f.pos,f.kind==='kiteRay' ? .54 : hero ? .14 : 0);
  }

  function update(dt, time, hands = []) {
    untilPeel -= dt;
    if (untilPeel<=0) {
      const next = nextPeel(list,ROOM_LIMIT);
      if (next) {
        next.queued=false;
        // Schools leave in a short stagger, solo arrivals get more space.
        const mate = list.some(f=>f.queued && f.slot.flock===next.slot.flock);
        untilPeel = mate ? .24 : .56;
      }
    }
    if ((roomScanT += dt) > 1.5) {
      roomScanT = 0;
      scanRoom();
    }

    const remaining = unpaintedCount();
    updateFlockStates(dt, remaining);
    renderer.beginFrame(time);
    visitorRenderer.hide();
    for (const ribbon of ribbons) ribbon.hide();

    const fy = floor();
    const hp = head();
    // Optional open-palm curiosity target (if player holds an open hand calmly out in the room)
    const openHand = hands.find(h => h.shape && h.shape.curl < 0.25 && h.z > 0.35 && (h.speed ?? 0) < 0.45);
    updatePack(dt);
    packRenderList.length = 0;
    // Clear last frame once, then show every model still in the room.
    heroPool.hideAll();

    for (let idx = list.length - 1; idx >= 0; idx--) {
      const f = list[idx];
      if (f.state === 'wait' && f.queued) continue;
      f.t += dt;
      if (f.state === 'done') { list.splice(idx, 1); continue; }

      if (f.state === 'wait') {
        if (f.t >= 0) {
          f.state = 'peel';
          f.t = 0;
          f.slot.state = 'out';
          sketchbook.peel(f.slot);
          onPeel(f.slot);
        }
        continue;
      }

      if (f.state === 'peel') {
        if (f.t >= PEEL_T * 0.62) {
          f.state = 'out';
          f.t = 0;
          f.pos.copy(f.from);
          f.prevPos.copy(f.from);
        }
        continue;
      }

      f.prevPos.copy(f.pos);
      f.scatter=Math.max(0,f.scatter-dt*.85);
      if(f.state==='fly' && f.family.length>1 && f.kind!=='wolfPup'){
        f.spacing.multiplyScalar(Math.exp(-dt*4));
        for(const mate of f.family){
          if(mate===f || mate.state!=='fly') continue;
          _a.subVectors(f.pos,mate.pos);
          const d=_a.length();
          const gap=f.kind==='manta' ? .47 : .27;
          if(d<gap && d>.001) f.spacing.addScaledVector(_a,dt*6*(gap-d)/d);
        }
        f.spacing.clampLength(0,.21);
      }
      const isGlbHero = isHero(f.kind);
      const isPackPup = f.kind === 'wolfPup';
      const heroCfg = isGlbHero ? (f.heroCfg ?? getHeroConfig(f.kind)) : null;
      const isWalkerHero = Boolean(heroCfg?.isWalker);
      const smallWalker = isPackPup || Boolean(f.visitor?.walkSpeed);
      const heroBaseScale = isGlbHero ? f.scale * heroCfg.scale : (isPackPup ? PACK_WOLF_SCALE : f.scale);
      let renderScale = heroBaseScale;
      if (isGlbHero || isPackPup) {
        f.hitPulseT = Math.max(0,f.hitPulseT-dt);
        f.hitPulse = Math.sin(Math.PI*f.hitPulseT/f.hitPulseDur);
      }

      if (f.state === 'out') {
        const dur = f.walker ? 1.10 : (isGlbHero ? 1.00 : (isPackPup ? 0.85 : 0.95));
        const k = clamp01(f.t / dur);
        const e = k * k * (3 - 2 * k);
        if (f.walker) {
          // Hop / step down onto floorY while growing from 0.15x to 1.0x towering scale
          const dest = f.walker.target;
          dest.y = fy;
          f.pos.x = f.from.x + (dest.x - f.from.x) * e;
          f.pos.z = f.from.z + (dest.z - f.from.z) * e;
          f.pos.y = f.from.y + (fy - f.from.y) * e + Math.sin(k * Math.PI) * 0.16;
          const unfurl = 1 - Math.pow(1 - k, 2.2);
          renderScale = heroBaseScale * (0.15 + 0.85 * unfurl);
          if (!f.walker.thumped && k >= 0.88) {
            f.walker.thumped = true;
            sfx.tone({ type: 'sine', f: 92, f2: 40, a: 0.004, d: 0.14, peak: 0.09 });
          }
        } else if (isGlbHero) {
          f.angle += f.orbit.w * dt;
          sampleHeroOrbit(f, _a);
          f.pos.lerpVectors(f.from, _a, e);
          const unfurl = 1 - Math.pow(1 - k, 2.2);
          renderScale = heroBaseScale * (0.15 + 0.85 * unfurl);
        } else if (isPackPup) {
          f.pos.lerpVectors(f.from,f.packGoal,e);
          f.pos.y = f.from.y + (fy - f.from.y) * e + Math.sin(k * Math.PI) * 0.22;
          renderScale = PACK_WOLF_SCALE * (0.18 + 0.82 * (1 - Math.pow(1 - k, 2.0)));
        } else {
          sampleSchoolMember(f, time, _a);
          f.pos.lerpVectors(f.from, _a, e);
          renderScale = f.scale * (0.32 + 0.68 * clamp01(f.t / 0.30));
        }
        if (k >= 1) {
          f.state = 'fly';
          f.t = 0;
          if (f.walker || isPackPup) safeFloorPos(f.pos);
          if (f.kind === 'dragonfly' || f.kind === 'hummingbird') f.hoverOff.set(0, 0, 0);
        }
      } else if (f.state === 'fly') {
        if (remaining===1) f.soloTime = (f.soloTime ?? 0) + dt;
        if (f.soloTime > .75) {
          f.approachSide ??= f.pos.x < hp.x ? -1 : 1;
          approach(f,dt,smallWalker || isWalkerHero);
          if (f.visitor?.frequency && !isGlbHero) f.animPhase += dt*f.visitor.frequency;
        } else if (f.walker) {
          const pause = f.visitor?.listen?.(f.t) ?? 0;
          updateFloorWalker(f, dt * (1 - pause));
        } else if (isGlbHero) {
          const surge = heroCfg.rig==='swim' ? f.hitPulse : 0;
          const kick = f.reaction==='dive' ? .55 : f.reaction==='shake' ? .24 : 1.15;
          f.angle += f.orbit.w * dt * (1 + surge * kick);
          sampleHeroOrbit(f, f.pos);
        } else if (isPackPup) {
          followPack(f,dt);
        } else if (f.kind === 'dragonfly' || f.kind === 'hummingbird') {
          // Hover dead still in mid-air around its school zone, then dart sharply!
          // (hummingbirds hover with a little more bob and dart quicker)
          f.dartT -= dt;
          if (f.dartMode === 'hover') {
            if (f.t < dt * 1.5 && f.dartFrom.lengthSq() === 0) f.dartTo.copy(f.pos);
            f.pos.set(
              f.dartTo.x + Math.sin(time * 5.5 + f.phase) * 0.012,
              f.dartTo.y + Math.cos(time * 4.8 + f.phase) * 0.014,
              f.dartTo.z + Math.sin(time * 4.1 + f.phase) * 0.012,
            );
            safe(f.pos);
            if (f.dartT <= 0) {
              f.dartMode = 'dart';
              f.dartFrom.copy(f.pos);
              sampleSchoolMember(f, time + 0.5, f.dartTo);
              f.dartTo.x += rand(-0.35, 0.35);
              f.dartTo.y += rand(-0.18, 0.22);
              safe(f.dartTo);
              f.dartDur = f.kind === 'hummingbird' ? 0.30 : 0.38;
              f.dartT = f.dartDur;
            }
          } else {
            const u = clamp01(1 - f.dartT / f.dartDur);
            const e = u * u * (3 - 2 * u);
            f.pos.lerpVectors(f.dartFrom, f.dartTo, e);
            if (f.dartT <= 0) {
              f.dartMode = 'hover';
              f.dartT = rand(1.1, 1.85);
            }
          }
        } else {
          sampleSchoolMember(f, time, f.pos);
          // Gentle curiosity toward a calm open palm for butterflies & jellyfish
          if (openHand && (f.kind === 'butterfly' || f.kind === 'jellyfish')) {
            _b.set(openHand.shape.palm.x, openHand.shape.palm.y + 0.12, openHand.shape.palm.z);
            if (f.pos.distanceTo(_b) < 1.1) f.pos.lerp(_b, dt * 0.55);
          }
          // Playful hand-breeze flutter: swiping a hand past a flying origami makes it dart in the draft!
          if (f.dodgeT <= 0 && hands.length) {
            for (const h of hands) {
              if ((h.speed ?? 0) < 0.65) continue;
              const hx = h.shape?.palm?.x ?? h.x, hy = h.shape?.palm?.y ?? h.y, hz = h.shape?.palm?.z ?? h.z;
              _b.set(f.pos.x - hx, f.pos.y - hy, f.pos.z - hz);
              const dSq = _b.lengthSq();
              if (dSq < 0.26 * 0.26 && dSq > 1e-4) {
                _b.normalize().multiplyScalar(1.05);
                _b.y += 0.32;
                f.dodgeVel.copy(_b);
                f.dodgeT = 0.58;
                sfx.noise({ type: 'bandpass', f: 1800, f2: 3400, q: 1.5, a: 0.004, d: 0.11, peak: 0.05 });
                break;
              }
            }
          }
        }
        // Apply near-miss / hand-breeze startle offset
        if (f.approachSide) f.dodgeT = 0;
        if (f.dodgeT > 0) {
          f.dodgeT = Math.max(0, f.dodgeT - dt);
          f.pos.addScaledVector(f.dodgeVel, f.dodgeT * 0.45);
          safe(f.pos);
        }
        if (f.flock?.school && !f.approachSide) {
          // Follow a moving lane instead of snapping to its projected spot
          // when the school turns near the head bubble or the pane.
          const target = paneDetour(f.prevPos,f.pos,_det);
          _a.subVectors(target,f.prevPos).multiplyScalar(1-Math.exp(-13*dt));
          f.pos.copy(f.prevPos).add(_a.clampLength(0,1.9*dt));
          safe(f.pos);
        }
      } else if (f.state === 'hit') {
        if (f.reaction && !isGlbHero) {
          // Give the first painted folds a moment to read before the roll.
          const k = clamp01((f.t-.14) / (isPackPup ? .46 : smallWalker ? .65 : .72));
          f.flash = Math.max(0,1-f.t/.14);
          f.spread = Math.min(1,k*1.6);
          react(f,k,fy,_eul,_q2);
          if (!smallWalker) safe(f.pos,0,.21);
          if (k>0 && (f.trailTimer+=dt)>.038) {
            f.trailTimer=0;
            onReturnTrail(f.pos,f.knockVel,f.paintColor,f.rainbow);
          }
          if (k>=1) {
            f.state='return';
            f.t=0;
            f.retFrom.copy(f.pos);
            f.retMid.copy(f.pos).lerp(f.from,.48).add(_c.set(0,.28,.19));
            f.retDur=f.route==='loop' ? 1.44 : smallWalker ? 1.1 : 1.26;
          }
        } else if (isWalkerHero) {
          celebrateWalker(f,fy,_eul,_q2);
          if ((f.trailTimer += dt) > 0.045) {
            f.trailTimer = 0;
            const zone = Math.floor(rand(0, HERO_SECTIONS));
            _a.set(f.pos.x, fy + 0.55, f.pos.z);
            onReturnTrail(_a, f.vel, f.zoneTint[zone], !!f.zoneRainbow[zone]);
          }
          if (f.t >= f.dragonShimmer) {
            f.state = 'return';
            f.t = 0;
            f.retFrom.copy(f.pos);
            f.retMid.copy(f.pos).lerp(f.from, 0.46).add(_c.set(0, 0.72, 0.28));
            f.retDur = 1.45;
          }
        } else if (isGlbHero) {
          // 1.65 s celebratory victory swirl shedding colourful petals before shrinking back to the antique book!
          f.angle += f.orbit.w * dt * 1.40;
          if (f.approachSide) f.pos.copy(f.impactPos);
          else sampleHeroOrbit(f, f.pos);
          celebrate(f);
          safe(f.pos,f.kind==='kiteRay' ? .54 : .14,1.05);
          if ((f.trailTimer += dt) > 0.040) {
            f.trailTimer = 0;
            const zone = Math.floor(rand(0, HERO_SECTIONS));
            onReturnTrail(f.pos, f.vel, f.zoneTint[zone], !!f.zoneRainbow[zone]);
          }
          if (f.t >= f.dragonShimmer) {
            f.state = 'return';
            f.t = 0;
            f.retFrom.copy(f.pos);
            f.retMid.copy(f.pos).lerp(f.from, 0.48).add(_c.set(0, 0.38, 0.45));
            f.retDur = 1.65;
          }
        } else {
          // Keep the original wind-up and barrel roll for the two paper toys.
          const k = clamp01(f.t / 0.24);
          f.spread = Math.min(0.88, 0.05 + k * 0.83);
          f.flash = Math.max(0, 1 - k * 1.6);
          f.pos.addScaledVector(f.knockVel, dt * 0.22 * (1 - k * 0.5));
          f.pos.y = Math.max(fy + 0.24, f.pos.y);
          f.pos.z = Math.max(0.10, f.pos.z);
          f.phase += dt * 10;
          renderScale = f.scale * (1 + 0.26 * Math.sin(Math.PI * k));
          if (k >= 1) { f.state = 'knock'; f.t = 0; f.rollDone = 0; }
        }
      } else if (f.state === 'knock') {
        // Beat 2 (0 -> 0.50s): Smooth recoil glide with one clean celebratory barrel-roll!
        const k = clamp01(f.t / 0.50);
        f.spread = Math.min(1.0, 0.88 + k * 0.24);
        f.flash = Math.max(0, f.flash - dt * 4.5);
        f.pos.addScaledVector(f.knockVel, dt * (1 - 0.55 * k));
        f.knockVel.multiplyScalar(Math.exp(-2.6 * dt));
        f.pos.y = Math.max(fy + 0.26, f.pos.y);
        f.pos.z = Math.max(0.10, f.pos.z);
        const rollEase = k * k * (3 - 2 * k);
        const targetRoll = rollEase * Math.PI * 2 * f.retRollDir;
        const dRoll = targetRoll - (f.rollDone ?? 0);
        f.rollDone = targetRoll;
        _eul.set(0, 0, dRoll);
        _q2.setFromEuler(_eul);
        f.quat.multiply(_q2);
        if ((f.trailTimer += dt) > 0.032) {
          f.trailTimer = 0;
          onReturnTrail(f.pos, f.knockVel, f.paintColor, f.rainbow);
        }
        if (k >= 1) {
          f.spread = 1.0;
          f.state = 'return';
          f.t = 0;
          f.retFrom.copy(f.pos);
          f.retMid.copy(f.pos).lerp(f.from, 0.46).add(_c.set(f.retRollDir * rand(0.22, 0.45), rand(0.24, 0.46), 0.34));
          f.retDur = rand(1.12, 1.44);
        }
      } else if (f.state === 'return') {
        f.spread = f.uncoloredRecall ? f.spread : 1.0;
        f.reveal = f.uncoloredRecall ? f.reveal : 1.0;
        f.flash = Math.max(0, f.flash - dt * 4.0);
        const k = clamp01(f.t / f.retDur);
        let e = k * k * (3 - 2 * k);
        if (f.route==='loop') {
          // Let the animal circle near its starting point before swooping home.
          const go=clamp01((k-.52)/.48);
          e=.16*e+.84*go*go*(3-2*go);
        }
        const u = 1 - e;
        f.pos.set(
          u * u * f.retFrom.x + 2 * u * e * f.retMid.x + e * e * f.from.x,
          u * u * f.retFrom.y + 2 * u * e * f.retMid.y + e * e * f.from.y,
          u * u * f.retFrom.z + 2 * u * e * f.retMid.z + e * e * f.from.z,
        );
        // Animals use their chosen route. Paper toys keep their corkscrew.
        if (!f.uncoloredRecall) {
          if (f.route) {
            flourish(f,k);
          } else {
            const spiralEnv = Math.sin(k * Math.PI) * .085;
            const spA = k * Math.PI * 4 * f.retRollDir;
            f.pos.x += Math.cos(spA) * spiralEnv;
            f.pos.y += Math.sin(spA) * spiralEnv;
          }
          f.pos.y=Math.min(room.yCeil,f.pos.y);
          if ((f.trailTimer += dt) > (isGlbHero ? 0.035 : 0.028)) {
            f.trailTimer = 0;
            const zone = isGlbHero ? Math.min(3,Math.floor(k*4)) : 0;
            const trCol = f.slot.sectionColors?.[zone] ?? f.paintColor;
            onReturnTrail(f.pos, f.vel, trCol, isGlbHero ? !!f.zoneRainbow[zone] : f.rainbow);
          }
        }

        if (isGlbHero) {
          renderScale = heroBaseScale * (1 - 0.85 * clamp01((k - 0.45) / 0.55));
        } else if (smallWalker) {
          renderScale = heroBaseScale * (1 - 0.80 * clamp01((k - 0.45) / 0.55));
        } else {
          renderScale = f.scale * (1 - 0.50 * clamp01((k - 0.75) / 0.25));
        }
        if (k >= 1) {
          if (!f.uncoloredRecall) { f.slot.state = 'colored'; sketchbook.markDirty(); onReturnLand(f.slot); }
          else { f.slot.state = 'on_page'; sketchbook.markDirty(); }
          f.state = 'done';
          continue;
        }
      }

      // A dart or a curve to the book can cross the head bubble even if
      // both endpoints are clear. Keep the final stamp fixed on the paper.
      const d2 = f.pos.distanceToSquared(hp);
      if (d2 < NEAR_EYE*NEAR_EYE && f.from.distanceToSquared(hp)>NEAR_EYE*NEAR_EYE) {
        if (d2<1e-8) f.pos.copy(f.prevPos);
        f.pos.sub(hp).setLength(NEAR_EYE).add(hp);
      }

      // Velocity & facing orientation (+Z nose forward for GLB Heroes & Pack Wolves, -Z forward for swarm flyers)
      if (dt > 0) f.vel.subVectors(f.pos, f.prevPos).divideScalar(dt);
      const posing = f.state === 'hit' && f.reaction && (!isGlbHero || isWalkerHero);
      if (f.state !== 'knock' && !posing) {
        if (f.kind === 'jellyfish') {
          _eul.set(
            clamp01(Math.abs(f.vel.z)) * Math.sign(f.vel.z) * 0.16,
            Math.atan2(f.vel.x, f.vel.z) * 0.25,
            Math.max(-0.24, Math.min(0.24, -f.vel.x * 0.45)),
          );
          _q.setFromEuler(_eul);
          f.quat.slerp(_q, Math.min(1, dt * 6));
        } else if (f.kind === 'shuriken') {
          _eul.set(f.tilt * 0.55, 0, -f.tilt * 0.65);
          _q.setFromEuler(_eul);
          f.quat.slerp(_q, Math.min(1, dt * 6));
        } else if (isWalkerHero || smallWalker) {
          // Floor-walking orientation: strictly face horizontal velocity (+Z forward), never sideways moonwalking!
          const horiz = Math.hypot(f.vel.x, f.vel.z);
          if (horiz > 0.04) {
            const heading = Math.atan2(f.vel.x, f.vel.z);
            let dHeading = heading - f.prevHeading;
            if (dHeading > Math.PI) dHeading -= Math.PI * 2;
            if (dHeading < -Math.PI) dHeading += Math.PI * 2;
            f.prevHeading = heading;
            const rawTurn = Math.max(-1.4, Math.min(1.4, dHeading / Math.max(dt, 1e-4)));
            f.turnRate += (rawTurn - f.turnRate) * Math.min(1, dt * 7);

            _b.set(f.pos.x + f.vel.x, f.pos.y, f.pos.z + f.vel.z);
            if (f.state === 'return') _b.y = f.pos.y + f.vel.y * 0.45;
            _rotMat.lookAt(_b, f.pos, _up);
            _q.setFromRotationMatrix(_rotMat);
            if (isWalkerHero && f.hitPulseT>0) _q.multiply(heroRecoil(f,1-f.hitPulseT/f.hitPulseDur,_eul,_q2));
            const lean = isWalkerHero ? Math.max(-0.18, Math.min(0.18, -f.turnRate * 0.14)) : 0;
            _q2.setFromAxisAngle(_c.set(0, 0, 1), lean);
            _q.multiply(_q2);
            f.quat.slerp(_q, Math.min(1, dt * 8));
          }
        } else if (f.vel.lengthSq() > 1e-4) {
          _b.copy(f.pos).add(f.vel);
          if (isGlbHero) {
            const heading = Math.atan2(f.vel.x, f.vel.z);
            const horiz = Math.hypot(f.vel.x, f.vel.z) + 1e-4;
            const pitch = Math.atan2(f.vel.y, horiz);
            let dHeading = heading - f.prevHeading;
            if (dHeading > Math.PI) dHeading -= Math.PI * 2;
            if (dHeading < -Math.PI) dHeading += Math.PI * 2;
            const dPitch = pitch - f.prevPitch;
            f.prevHeading = heading;
            f.prevPitch = pitch;
            const safeDt = Math.max(dt, 1e-4);
            const rawTurn = Math.max(-1.6, Math.min(1.6, dHeading / safeDt));
            const rawPitch = Math.max(-1.2, Math.min(1.2, dPitch / safeDt));
            f.turnRate += (rawTurn - f.turnRate) * Math.min(1, dt * 8);
            f.pitchRate += (rawPitch - f.pitchRate) * Math.min(1, dt * 8);

            _rotMat.lookAt(_b, f.pos, _up); // +Z nose points toward velocity!
            _q.setFromRotationMatrix(_rotMat);
            const targetBank = f.state === 'return' && !f.uncoloredRecall
              ? Math.sin(clamp01(f.t / f.retDur) * Math.PI * 2) * 0.70 * f.retRollDir
              : f.state === 'fly' && f.paperBounds ? -f.turnRate * 0.26
              : Math.max(-0.70, Math.min(0.70, -f.vel.x * 0.40 - f.turnRate * 0.34));
            f.rollBank += (targetBank - f.rollBank) * Math.min(1, dt * 5);

            if (f.hitPulseT>0) _q.multiply(heroRecoil(f,1-f.hitPulseT/f.hitPulseDur,_eul,_q2));
            _q.multiply(_q2.setFromAxisAngle(_c.set(0,0,1),f.rollBank));
            f.quat.slerp(_q, Math.min(1, dt * 8));
          } else {
            _rotMat.lookAt(f.pos, _b, _up);
            _q.setFromRotationMatrix(_rotMat);
            const bank = f.state === 'return' && !f.uncoloredRecall
              ? Math.sin(clamp01(f.t / f.retDur) * Math.PI * 2) * 0.75 * f.retRollDir
              : f.state === 'fly' && f.visitor ? f.flightBank
              : Math.max(-0.58, Math.min(0.58, -f.vel.x * 0.35));
            _q2.setFromAxisAngle(_c.set(0, 0, 1), bank);
            _q.multiply(_q2);
            f.quat.slerp(_q, Math.min(1, dt * 9));
          }
        }
      }

      // Push GLB Hero mesh / Pack Wolf instanced / Swarm instanced origami + floor contact shadow!
      if (isGlbHero) {
        for (let z = 0; z < 4; z++) {
          if (f.sectionPainted[z] && f.zoneReveal[z] < 1) {
            f.zoneReveal[z] = Math.min(1, f.zoneReveal[z] + dt / 0.55);
          }
        }
        f.wakeAmount += (f.sectionsHit / 4 - f.wakeAmount) * Math.min(1, dt * 4);
        const baseHz = heroCfg.flapHz ?? 1.35;
        const beatHz = (baseHz + 0.22 * f.wakeAmount + (f.state === 'hit' ? 0.45 : 0)) * (1 + f.hitPulse * 1.2);
        const stride = isWalkerHero && f.state==='fly'
          ? Math.min(1.35,Math.hypot(f.vel.x,f.vel.z)/f.walker.speed) : 1;
        f.animPhase += dt * Math.PI * 2 * beatHz * stride;

        if (f.ribbon) f.ribbon.update(f, renderScale, time, dt, safe);
        else if (f.paperBounds) visitorRenderer.show(f, renderScale, dt);
        else heroPool.sync(f.kind, {
          visible: renderScale > 0.01,
          pos: f.pos,
          quat: f.quat,
          scale: renderScale,
          animPhase: f.animPhase,
          wakeAmount: f.wakeAmount,
          hitPulse: f.hitPulse,
          turnRate: f.turnRate,
          pitchRate: f.pitchRate,
          zoneReveal: f.zoneReveal,
          zoneHitPos: f.zoneHitPos,
          zoneTint: f.zoneTint,
          zoneRainbow: f.zoneRainbow,
        });
        if (renderScale > 0.01) {
          renderer.pushShadow(f.pos.x, fy, f.pos.z, heroCfg.shadowR * (renderScale / heroCfg.scale), Math.max(0, f.pos.y - fy));
        }

        // Wingtip/fin/body & tail-tip floating motes once >= 1 zone is painted (peaking during 1.65s victory)
        if (onReturnTrail && f.sectionsHit >= 1 && renderScale > 0.25) {
          const interval = f.state === 'hit' ? 0.055 : Math.max(0.08, 0.22 - f.sectionsHit * 0.035);
          f.wingWakeT += dt;
          if (f.wingWakeT >= interval) {
            f.wingWakeT = 0;

            // A rainbow belongs to one section, never the entire animal.
            const index = f.struckZone;
            const tail = f.sectionPainted[3] ? 3 : index;
            if (f.ribbon) {
              _a.copy(f.paperBounds.zoneOrigins[index]).multiplyScalar(f.scale).applyQuaternion(f.quat).add(f.pos);
              onReturnTrail(_a, f.vel, f.zoneTint[index], !!f.zoneRainbow[index]);
            } else if (isWalkerHero) {
              const { bboxMax } = heroPool.getBounds(f.kind);
              _a.set(0, (bboxMax.y * 0.65) * renderScale, 0).applyQuaternion(f.quat).add(f.pos);
              onReturnTrail(_a, f.vel, f.zoneTint[index], !!f.zoneRainbow[index]);
            } else {
              const { bboxMin, bboxMax } = f.paperBounds ?? heroPool.getBounds(f.kind);
              const wing = Math.random() < .5 ? 1 : 2;
              const source = heroCfg.zoneMode === 'winged4' && f.sectionPainted[wing] ? wing : index;
              const sideX = (wing === 1 ? bboxMin.x : bboxMax.x) * .85;
              _a.set(sideX * renderScale, 0.04 * renderScale, 0).applyQuaternion(f.quat).add(f.pos);
              onReturnTrail(_a, f.vel, f.zoneTint[source], !!f.zoneRainbow[source]);
              _a.set(0, 0.02 * renderScale, bboxMin.z * 0.88 * renderScale).applyQuaternion(f.quat).add(f.pos);
              onReturnTrail(_a, f.vel, f.zoneTint[tail], !!f.zoneRainbow[tail]);
            }
          }
        }
      } else if (isPackPup) {
        if (f.reveal > 0 && f.reveal < 1) f.reveal = Math.min(1, f.reveal + dt / 0.45);
        const speedRatio = Math.hypot(f.vel.x, f.vel.z);
        f.animPhase += dt * Math.PI * 2 * Math.min(2.8, speedRatio * 2.65) * (1 + f.hitPulse * 1.1);
        f.renderScale = renderScale;
        if (renderScale > 0.01) {
          packRenderList.push(f);
          renderer.pushShadow(f.pos.x, fy, f.pos.z, 0.24 * (renderScale / PACK_WOLF_SCALE), Math.max(0, f.pos.y - fy));
        }
      } else if (f.visitor) {
        visitorRenderer.show(f, renderScale, dt);
        renderer.pushShadow(f.pos.x, fy, f.pos.z, f.visitor.radius * renderScale, Math.max(0, f.pos.y - fy));
      } else {
        const cfg = ANIM_CFG[f.kind] ?? ANIM_CFG.plane;
        // Integrate tempo changes. Multiplying global time by a new frequency
        // would jump the wings to a different phase on contact.
        if (f.reaction) f.phase += dt*cfg.freq*((f.beatSpeed ?? 1)-1);
        const freqBoost = f.reaction ? 1 : f.state === 'return' ? 1.45 : f.dodgeT > 0 ? 1.55 : 1.0;
        _scl.set(renderScale*(f.spanScale ?? 1),renderScale*(f.heightScale ?? 1),renderScale);
        _mat.compose(f.pos, f.quat, _scl);
        // Reuse the instance's wash channel for seconds since impact.
        if (f.slot.colors && isPaperAnimal(f.kind)) f.washTime = (f.washTime ?? 0) + dt;
        renderer.push(f.kind, _mat, {
          phase: f.phase, freq: cfg.freq * freqBoost, amp: cfg.amp, flash: f.flash,
          paintColor: f.paintColor, accentColor: f.accentColor, spread: f.washTime ?? f.spread, rainbow: f.rainbow,
          hitLocal: f.hitLocal,
        });
        renderer.pushShadow(f.pos.x, fy, f.pos.z, f.hitRadius * 0.95, f.pos.y - fy);
      }
    }

    heroPool.syncPack(packRenderList);
    renderer.endFrame();
    spatial.update(list, hp);
  }

  function clear() {
    play = null; encounter = null;
    wolfTrail = guide = null;
    movingFlocks.length = packPups.length = packRenderList.length = 0;
    clearRibbons();
    list.length = 0;
    flocks.clear();
    visitorRenderer.dispose();
    spatial.silence();
    heroPool.hideAll();
  }
  function dispose() { clear(); spatial.dispose(); heroPool.dispose(); renderer.dispose(); }

  const activeCount = () => list.filter(f => f.state !== 'done').length;
  function unpaintedCount() {
    let count = 0;
    for (const f of list) {
      if (f.state==='wait' || f.state==='peel' || f.state==='out' || f.state==='fly') count++;
    }
    return count;
  }

  return {
    spawnPage, peelSlot, update, hitTest, aimTargets, paint, recallAll, clear, dispose,
    list, renderer, room,
    get active() { return activeCount(); },
    get unpainted() { return unpaintedCount(); },
  };
}
