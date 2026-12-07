// Page spreads, aesthetic multi-size flocks/schools, deep-room 3D roaming & chasing,
// real-room furniture awareness (IWSDK SceneUnderstandingSystem XRMesh/XRPlane),
// 3D spatial PositionalAudio cues, Hero Long Ribbon Dragon (28 V-chevron segments +
// 4-section cascading patterned hits), near-miss dodges, touch-to-peel, and the
// gratifying hit-stop -> knockback tumble -> spiraling paint-trail return loop.
import {
  Group, Object3D, Vector3, Quaternion, Matrix4, Euler, Box3, PositionalAudio,
  SceneUnderstandingSystem, XRMesh, XRPlane,
} from '@iwsdk/core';
import { rand, pick, clamp01, sfx } from '../kit.js';
import { createPaperRenderer, SPECIES, HERO_SPECIES, isHero, BASE_RADIUS, accentColorFor } from './paper-roster.js';
import { createHeroDragon, HERO_DRAGON_SCALE, DRAGON_HIT_SPHERES, ZONE_FALLBACK_ORIGINS } from './hero-dragon.js';
import { PEEL_T } from './sketchbook.js';

const NEAR_EYE = 0.58;        // personal-space bubble around player's head
const DRAGON_SEGS = 28;       // instanced hollow V-chevron paper segments
const DRAGON_SECTIONS = 4;    // takes hits in 4 sections to complete & return
const DRAGON_SPACING = 0.074; // metres between consecutive chevrons along the ribbon

// Formation offsets (local to flock velocity frame: x=side, y=up, z=behind leader)
const FORMATION_OFFSETS = [
  [0, 0, 0],               // 0: Lead (largest)
  [-0.24, 0.07, 0.24],     // 1: Left wing companion
  [0.25, -0.06, 0.28],     // 2: Right wing companion
  [0.04, 0.11, 0.46],      // 3: Trailing smallest youngling
];

// Curated sketchbook spreads organized into multi-size schools & flocks + 1 Hero per chapter!
const SPREADS = [
  // Page 1: The Escape — Hero Ribbon Dragon + Manta School + Plane Pair + Butterfly Trio
  [
    { kind: 'dragon', scale: 1.06, flock: 0, wave: 0 },
    { kind: 'manta', scale: 1.32, flock: 1, wave: 0 },
    { kind: 'manta', scale: 0.74, flock: 1, wave: 0 },
    { kind: 'manta', scale: 0.58, flock: 1, wave: 0 },
    { kind: 'plane', scale: 1.24, flock: 2, wave: 1 },
    { kind: 'plane', scale: 0.74, flock: 2, wave: 1 },
    { kind: 'butterfly', scale: 1.18, flock: 3, wave: 1 },
    { kind: 'butterfly', scale: 0.82, flock: 3, wave: 1 },
    { kind: 'butterfly', scale: 0.60, flock: 3, wave: 1 },
  ],
  // Page 2: Sky & River — Giant Origami Koi + Crane V-Flock + Pterodactyls + Bats + Shurikens
  [
    { kind: 'koi', scale: 1.06, flock: 0, wave: 0 },
    { kind: 'crane', scale: 1.28, flock: 1, wave: 0 },
    { kind: 'crane', scale: 0.80, flock: 1, wave: 0 },
    { kind: 'crane', scale: 0.66, flock: 1, wave: 0 },
    { kind: 'pterodactyl', scale: 1.24, flock: 2, wave: 1 },
    { kind: 'pterodactyl', scale: 0.78, flock: 2, wave: 1 },
    { kind: 'bat', scale: 1.18, flock: 3, wave: 1 },
    { kind: 'shuriken', scale: 1.16, flock: 4, wave: 1 },
    { kind: 'shuriken', scale: 0.82, flock: 4, wave: 1 },
  ],
  // Page 3: Solar Reef & Lantern Bloom — Origami Royal Phoenix + Jellyfish Family + Mantas + Dragonflies
  [
    { kind: 'phoenix', scale: 1.06, flock: 0, wave: 0 },
    { kind: 'jellyfish', scale: 1.28, flock: 1, wave: 0 },
    { kind: 'jellyfish', scale: 0.92, flock: 1, wave: 0 },
    { kind: 'jellyfish', scale: 0.68, flock: 1, wave: 0 },
    { kind: 'manta', scale: 1.24, flock: 2, wave: 1 },
    { kind: 'manta', scale: 0.68, flock: 2, wave: 1 },
    { kind: 'dragonfly', scale: 1.16, flock: 3, wave: 1 },
    { kind: 'dragonfly', scale: 0.82, flock: 3, wave: 1 },
    { kind: 'dragonfly', scale: 0.64, flock: 3, wave: 1 },
  ],
  // Page 4: Grand Origami Menagerie (Hero Ribbon Dragon returns!)
  [
    { kind: 'dragon', scale: 1.06, flock: 0, wave: 0 },
    { kind: 'pterodactyl', scale: 1.26, flock: 1, wave: 0 },
    { kind: 'pterodactyl', scale: 0.76, flock: 1, wave: 0 },
    { kind: 'plane', scale: 1.24, flock: 2, wave: 0 },
    { kind: 'plane', scale: 0.78, flock: 2, wave: 0 },
    { kind: 'crane', scale: 1.22, flock: 3, wave: 1 },
    { kind: 'crane', scale: 0.76, flock: 3, wave: 1 },
    { kind: 'butterfly', scale: 1.16, flock: 4, wave: 1 },
    { kind: 'butterfly', scale: 0.72, flock: 4, wave: 1 },
    { kind: 'shuriken', scale: 1.08, flock: 4, wave: 1 },
  ],
];

function makeSpread(pageNum) {
  if (pageNum <= SPREADS.length) return SPREADS[pageNum - 1].map(x => ({ ...x }));
  const items = [];
  let flock = 0;
  const heroKind = HERO_SPECIES[(pageNum - 1) % HERO_SPECIES.length];
  items.push({ kind: heroKind, scale: rand(1.02, 1.10), flock: flock++, wave: 0 });
  const schoolCount = 3 + (pageNum % 2);
  for (let s = 0; s < schoolCount; s++) {
    const kind = pick(SPECIES);
    const wave = s < 2 ? 0 : 1;
    const sizes = s % 2 === 0 ? [1.26, 0.80, 0.60] : [1.22, 0.72];
    for (const sc of sizes) items.push({ kind, scale: sc * rand(0.95, 1.05), flock, wave });
    flock++;
  }
  return items;
}

// Per-species GPU vertex shader animation params
const ANIM_CFG = {
  plane: { freq: 2.2, amp: 0.22 },
  butterfly: { freq: 13.0, amp: 1.0 },
  crane: { freq: 4.6, amp: 0.95 },
  manta: { freq: 3.1, amp: 1.0 },
  bat: { freq: 9.8, amp: 1.0 },
  dragonfly: { freq: 26.0, amp: 0.9 },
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

// Lay out varied-size creature outlines cleanly across both sketchbook pages (schoolmates near each other!)
function layoutPage(items, PW, PH) {
  const slots = [];
  const density = items.length > 9 ? 0.86 : 0.96;
  const baseUnit = Math.min(PW * 0.068, PH * 0.112) * density;
  const gutterHalf = PW * 0.062;
  const maxX = PW * 0.445, maxY = PH * 0.415;
  const flockCenter = new Map();

  const sorted = items.map((it, idx) => ({ ...it, idx }))
    .sort((a, b) => (isHero(b.kind) ? 10 : b.scale) - (isHero(a.kind) ? 10 : a.scale));

  for (const it of sorted) {
    const r = isHero(it.kind)
      ? Math.min(PW * 0.132, PH * 0.185)
      : baseUnit * (0.58 + 0.48 * it.scale);
    const anchor = flockCenter.get(it.flock);
    let best = null, bestAny = null;
    for (let tries = 0; tries < 180; tries++) {
      const pageSide = isHero(it.kind) ? -1 : (anchor ? Math.sign(anchor.x) : (it.flock % 2 === 0 ? -1 : 1)) * (tries > 120 ? -1 : 1);
      const xMin = pageSide < 0 ? -maxX + r : gutterHalf + r * 0.88;
      const xMax = pageSide < 0 ? -gutterHalf - r * 0.88 : maxX - r;
      if (xMin >= xMax) continue;
      let x, y;
      if (anchor && tries < 110) {
        // Cluster schoolmates aesthetically near their school leader on the page!
        x = Math.max(xMin, Math.min(xMax, anchor.x + rand(-PW * 0.14, PW * 0.14)));
        y = Math.max(-maxY + r, Math.min(maxY - r, anchor.y + rand(-PH * 0.18, PH * 0.18)));
      } else {
        x = rand(xMin, xMax);
        y = rand(-maxY + r, maxY - r);
      }
      if (x + r * 0.6 > PW * 0.20 && y + r * 0.6 > PH * 0.19) continue;
      if (x - r * 0.6 < -PW * 0.30 && y + r * 0.6 > PH * 0.28) continue;
      let minDist = 99;
      for (const s of slots) {
        const d = Math.hypot(x - s.x, y - s.y) - (r + s.r) * 1.04;
        if (d < minDist) minDist = d;
      }
      if (!bestAny || minDist > bestAny.d) bestAny = { x, y, d: minDist };
      if (minDist >= 0) {
        // Prefer spots close to school leader when available
        const score = anchor ? minDist - Math.hypot(x - anchor.x, y - anchor.y) * 0.25 : minDist;
        if (!best || score > best.score) {
          best = { x, y, d: minDist, score };
          if (minDist > 0.02 && (!anchor || tries > 24)) break;
        }
      }
    }
    const pos = best ?? bestAny ?? { x: (slots.length % 2 ? 1 : -1) * PW * 0.24, y: rand(-PH * 0.26, PH * 0.14) };
    if (!flockCenter.has(it.flock)) flockCenter.set(it.flock, { x: pos.x, y: pos.y });
    slots.push({
      id: it.idx,
      kind: it.kind,
      scale: it.scale,
      flock: it.flock ?? it.idx,
      wave: it.wave ?? 0,
      x: pos.x,
      y: pos.y,
      r,
      rot: isHero(it.kind) ? rand(-0.14, 0.14) : rand(-0.30, 0.30),
      state: 'on_page',
      colors: null,
      rainbow: false,
      sectionColors: isHero(it.kind) ? [null, null, null, null] : null,
    });
  }
  return slots;
}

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
    // Slot 0 tracks active Hero (Dragon / Koi / Phoenix)
    const dragon = flyerList.find(f => isHero(f.kind) && (f.state === 'fly' || f.state === 'out' || f.state === 'return'));
    if (dragon) {
      slots[0].holder.position.copy(dragon.pos);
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
      const targetFreq = f.kind === 'dragonfly' ? 3100 : f.kind === 'jellyfish' ? 1200 : f.kind === 'shuriken' ? 2400 : 1550;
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
  world = null, parentEntity = null, toWall = null, listener = null,
  onPeel = () => {}, onReturnLand = () => {}, onReturnTrail = () => {},
}) {
  const renderer = createPaperRenderer(parent, { world, parentEntity });
  const heroDragon = createHeroDragon(parent);
  const spatial = createSpatialPool(parent, listener);
  const list = [];
  const flocks = new Map();

  const _a = new Vector3(), _b = new Vector3(), _c = new Vector3(), _d = new Vector3();
  const _segPt = new Vector3(), _right = new Vector3(), _fwd = new Vector3();
  const _up = new Vector3(0, 1, 0), _mat = new Matrix4(), _rotMat = new Matrix4();
  const _q = new Quaternion(), _q2 = new Quaternion(), _scl = new Vector3(), _eul = new Euler();
  const _inv = new Matrix4(), _box = new Box3();

  // Real-room space & furniture tops from IWSDK SceneUnderstandingSystem (updated every 1.5 s)
  let roomScanT = 0;
  const room = {
    xMax: Math.max(1.85, PW * 0.85 + 0.75),
    zMax: 2.85,
    yCeil: 1.25,
    perches: [], // [{x, y, z, r}] real table/sofa/bed surfaces in wall coordinates
  };

  function scanRoom() {
    const hp = head();
    room.xMax = Math.max(2.1, PW * 0.88 + 0.85);
    room.zMax = Math.max(2.9, hp.z + 1.55);
    // True room ceiling height (wall floor is `floor()`, standard ceiling ~2.55 m above floor)
    room.yCeil = floor() + 2.55;
    if (!world || !toWall) return;
    const sys = world.getSystem?.(SceneUnderstandingSystem);
    if (!sys) return;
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
        if (pl?.orientation === 'horizontal' && pe.object3D.position.y > 1.8) {
          _a.copy(pe.object3D.position);
          if (pe.object3D.parent) pe.object3D.parent.localToWorld(_a);
          _a.applyMatrix4(toWall);
          if (_a.y > floor() + 1.8) room.yCeil = Math.min(room.yCeil, _a.y - 0.14);
        }
      } catch { /* stale XRPlane */ }
    }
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
    p.z = Math.max(0.26, Math.min(room.zMax, p.z));
    p.x = Math.max(-room.xMax, Math.min(room.xMax, p.x));
    return p;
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
    const x = Math.cos(angle) * room.xMax * rFrac;
    const z = Math.max(0.45, Math.min(room.zMax * 0.95, hp.z * 0.85 + Math.sin(angle) * (room.zMax * 0.55) + 0.35));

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
    } else {
      y = fy + rand(0.45, ceilH * 0.72);
    }
    return safe(out.set(x, y, z), 0, minFloor);
  }

  function makeDragonOrbit() {
    const hp = head();
    const fy = floor();
    const ceilH = Math.max(2.1, room.yCeil - fy);
    const dir = Math.random() < 0.5 ? -1 : 1;
    return {
      cx: 0,
      // Ribbon Dragon sweeps high near the ceiling & dives across mid-room!
      cy: fy + ceilH * 0.66,
      ax: Math.min(room.xMax * 0.90, Math.max(1.55, PW * 0.78 + 0.65)),
      ay: ceilH * 0.24,
      cz: Math.max(1.35, hp.z * 0.98),
      az: Math.max(0.85, Math.min(1.40, room.zMax * 0.45)),
      w: 0.42 * dir,
    };
  }

  function sampleDragon(f, out) {
    const L = f.orbit, a = f.angle;
    const x = L.cx + Math.sin(a) * L.ax;
    const z = L.cz + Math.sin(a * 0.5 + 0.6) * L.az;
    const y = L.cy + Math.sin(a * 1.5 + 0.4) * L.ay + Math.cos(a * 0.7) * 0.14;
    return safe(out.set(x, y, z), 0.08, 0.25);
  }

  // Swirling room-depth choreography for the ~2.0m GLB Hero Dragon:
  // sweeps wide across the room, dips to 1.25m eye-level passes, then climbs into big banked overhead turns!
  function makeGlbDragonOrbit() {
    const hp = head();
    const fy = floor();
    const ceilH = Math.max(2.35, room.yCeil - fy);
    const dir = Math.random() < 0.5 ? -1 : 1;
    const minY = fy + 1.25;
    const maxY = Math.min(fy + 2.35, fy + ceilH - 0.16);
    const cy = (minY + Math.max(minY + 0.45, maxY)) * 0.5;
    const ay = Math.max(0.24, (maxY - minY) * 0.5);
    const cz = Math.max(1.50, Math.min(2.70, hp.z + 0.85));
    return {
      cx: 0,
      cy,
      ax: Math.min(room.xMax * 0.92, Math.max(1.65, PW * 0.82 + 0.72)),
      ay,
      cz,
      az: Math.max(0.75, Math.min(1.25, room.zMax * 0.42)),
      w: 0.46 * dir,
    };
  }

  function sampleGlbDragon(f, out) {
    const L = f.orbit, a = f.angle;
    const x = L.cx + Math.sin(a) * L.ax + Math.sin(a * 2.0 + 0.7) * 0.24;
    const z = L.cz + Math.sin(a * 0.5 + 0.5) * L.az + Math.cos(a * 1.5) * 0.22;
    const y = L.cy + Math.sin(a * 1.5 + 0.3) * L.ay * 0.78 + Math.cos(a * 0.75) * L.ay * 0.22;
    return safe(out.set(x, y, z), 0.12, 1.25);
  }

  function makeFlockState(id, kind, startPos) {
    const speedMap = {
      plane: 1.50, bat: 1.42, shuriken: 1.38, pterodactyl: 1.20,
      crane: 1.08, dragonfly: 1.28, manta: 0.84, butterfly: 0.88, jellyfish: 0.60,
    };
    const wp0 = pickRoomWaypoint(kind, id, new Vector3(), id);
    const wp1 = pickRoomWaypoint(kind, id + 1, new Vector3(), id);
    return {
      id,
      kind,
      pos: startPos.clone(),
      vel: wp0.clone().sub(startPos).normalize().multiplyScalar(speedMap[kind] ?? 1.05),
      speed: speedMap[kind] ?? 1.05,
      target: wp0,
      nextTarget: wp1,
      step: id + 2,
      retargetT: rand(3.2, 5.2),
    };
  }

  function updateFlockStates(dt, unpaintedTotal) {
    const hp = head();
    const arr = [...flocks.values()];
    for (let i = 0; i < arr.length; i++) {
      const fl = arr[i];
      fl.retargetT -= dt;
      _a.subVectors(fl.target, fl.pos);
      const dist = _a.length();
      if (dist < 0.36 || fl.retargetT <= 0) {
        fl.target.copy(fl.nextTarget);
        if (unpaintedTotal <= 2 && fl.step % 2 === 0) {
          safe(fl.nextTarget.set(rand(-1.2, 1.2), hp.y + rand(-0.22, 0.45), rand(0.75, Math.max(1.45, hp.z + 0.25))));
        } else {
          pickRoomWaypoint(fl.kind, fl.step, fl.nextTarget, fl.id);
        }
        fl.step++;
        fl.retargetT = rand(3.4, 5.6);
      }
      if (dist > 1e-3) {
        _a.multiplyScalar(fl.speed / dist);
        fl.vel.lerp(_a, Math.min(1, dt * 1.65));
      }
      // Active flock-to-flock repulsion so schools never gather in one place!
      for (let j = 0; j < arr.length; j++) {
        if (i === j) continue;
        _b.subVectors(fl.pos, arr[j].pos);
        const dSq = _b.lengthSq();
        if (dSq > 1e-4 && dSq < 1.65 * 1.65) {
          const d = Math.sqrt(dSq);
          fl.vel.addScaledVector(_b, ((1.65 - d) / d) * dt * 2.2);
        }
      }
      const sp = fl.vel.length();
      if (sp > 1e-3) fl.vel.multiplyScalar(fl.speed / sp);
      fl.pos.addScaledVector(fl.vel, dt);
      safe(fl.pos, 0, fl.kind === 'manta' ? 0.08 : 0.14);
    }
  }

  function releaseWave(waveNum) {
    let delay = 0.08;
    for (const f of list) {
      if (f.state === 'wait' && f.slot.wave === waveNum && f.t < -0.5) {
        f.t = -delay;
        delay += rand(0.16, 0.32);
      }
    }
  }

  // Direct touch-to-peel: poke an `on_page` outline on the sketchbook to launch that creature & its schoolmates!
  function peelSlot(slot) {
    const target = list.find(f => f.slot === slot && f.state === 'wait');
    if (!target) return false;
    target.t = 0; // peels on this frame!
    let delay = 0.16;
    for (const mate of list) {
      if (mate !== target && mate.state === 'wait' && mate.slot.flock === slot.flock) {
        mate.t = Math.max(mate.t, -delay);
        delay += 0.18;
      }
    }
    return true;
  }

  let wave1Released = false;
  let pageAge = 0;

  function spawnPage(pageNum) {
    list.length = 0;
    flocks.clear();
    scanRoom();
    wave1Released = false;
    pageAge = 0;

    const spec = makeSpread(pageNum);
    const slots = layoutPage(spec, PW, PH);
    sketchbook.setPage(slots, pageNum);

    // Group slots by flock so largest leads & smaller schoolmates take wing positions
    const flockMembers = new Map();
    for (const s of slots) {
      if (!flockMembers.has(s.flock)) flockMembers.set(s.flock, []);
      flockMembers.get(s.flock).push(s);
    }
    for (const arr of flockMembers.values()) arr.sort((a, b) => b.scale - a.scale);

    let wave0Delay = 0.85;
    for (const [flockId, members] of flockMembers) {
      const lead = members[0];
      const startFrom = new Vector3(lead.x, lead.y, 0.35);
      if (!isHero(lead.kind)) {
        flocks.set(flockId, makeFlockState(flockId, lead.kind, startFrom));
      }
      const flockBaseDelay = lead.wave === 0
        ? (isHero(lead.kind) ? 0.90 : (wave0Delay += rand(0.55, 0.85)))
        : 7.2 + flockId * 1.1; // Wave 1 waits calmly on the page until poked, 1 hit scored, or ~7s!

      members.forEach((slot, rank) => {
        const isGlbDragon = slot.kind === 'dragon';
        const isChainHero = slot.kind === 'koi' || slot.kind === 'phoenix';
        const from = new Vector3(slot.x, slot.y, 0.014);
        const peelAt = flockBaseDelay + rank * 0.18;
        const off = FORMATION_OFFSETS[rank % FORMATION_OFFSETS.length];
        const f = {
          slot,
          kind: slot.kind,
          scale: slot.scale,
          flockId,
          rank,
          formOffset: new Vector3(off[0], off[1], off[2]).multiplyScalar(0.85 + 0.25 * lead.scale),
          orbit: isGlbDragon ? makeGlbDragonOrbit() : (isChainHero ? makeDragonOrbit() : null),
          tilt: rand(0.18, 0.36) * (rank % 2 ? -1 : 1),
          angle: rand(0, Math.PI * 2),
          phase: rand(0, Math.PI * 2),
          state: 'wait',
          t: -peelAt,
          from,
          pos: from.clone(),
          prevPos: from.clone(),
          vel: new Vector3(0, 0, 0.6),
          quat: new Quaternion(),
          hitRadius: (BASE_RADIUS[slot.kind] ?? 0.11) * (0.72 + 0.32 * slot.scale) + 0.02,
          // Paint & pattern state
          paintColor: 0xffffff,
          accentColor: 0xffffff,
          rainbow: false,
          spread: 0,
          flash: 0,
          hitLocal: new Vector3(),
          // Dodge reaction to near-miss balls
          dodgeVel: new Vector3(),
          dodgeT: 0,
          // Knockback & spiraling return state
          knockVel: new Vector3(),
          knockSpin: new Vector3(),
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
          // Hero state (GLB Dragon 4-zone reveal OR Koi/Phoenix 28-segment spline)
          segs: null,
          sectionsHit: 0,
          dragonShimmer: 0,
          sectionPainted: (isGlbDragon || isChainHero) ? [false, false, false, false] : null,
          zoneReveal: isGlbDragon ? [0, 0, 0, 0] : null,
          zoneHitPos: isGlbDragon ? [new Vector3(), new Vector3(), new Vector3(), new Vector3()] : null,
          zoneTint: isGlbDragon ? [0xffffff, 0xffffff, 0xffffff, 0xffffff] : null,
          zoneRainbow: isGlbDragon ? [0, 0, 0, 0] : null,
          flapPhase: rand(0, Math.PI * 2),
          wakeAmount: 0,
          hitPulseT: 0,
          hitPulse: 0,
          hitRollT: 0,
          hitRollDone: 0,
          turnRate: 0,
          pitchRate: 0,
          prevHeading: 0,
          prevPitch: 0,
          wingWakeT: 0,
          rollBank: 0,
        };
        if (isChainHero) {
          f.segs = Array.from({ length: DRAGON_SEGS }, (_, i) => {
            const sec = Math.min(DRAGON_SECTIONS - 1, Math.floor((i * DRAGON_SECTIONS) / DRAGON_SEGS));
            return {
              idx: i,
              section: sec,
              pos: from.clone(),
              quat: new Quaternion(),
              taper: i < 3 ? 0.85 + i * 0.08 : 1.05 * Math.pow(1 - (i - 3) / (DRAGON_SEGS + 2), 0.72),
              painted: false,
              color: 0xffffff,
              accent: 0xffffff,
              rainbow: false,
              spread: 0,
              delay: 0,
              flash: 0,
              swell: 0,
              kick: new Vector3(),
              entered: false,
              gone: false,
            };
          });
        }
        list.push(f);
      });
    }
    return slots;
  }

  // Compute species-specific swimming/flying motion around its school's formation anchor!
  function sampleSchoolMember(f, time, out) {
    const fl = flocks.get(f.flockId);
    if (!fl) return safe(out.copy(f.pos));

    // Build school orientation frame from flock velocity
    _fwd.copy(fl.vel);
    if (_fwd.lengthSq() < 1e-4) _fwd.set(0, 0, 1); else _fwd.normalize();
    _right.crossVectors(_fwd, _up);
    if (_right.lengthSq() < 1e-4) _right.set(1, 0, 0); else _right.normalize();

    out.copy(fl.pos)
      .addScaledVector(_right, f.formOffset.x)
      .addScaledVector(_up, f.formOffset.y)
      .addScaledVector(_fwd, -f.formOffset.z);

    // Expressive species motion signature layered onto the school!
    const ph = f.phase - f.rank * 0.55;
    if (f.kind === 'jellyfish') {
      const cyc = (time * 0.46 + ph * 0.16 + 10) % 1;
      const rise = cyc < 0.32 ? Math.sin((cyc / 0.32) * Math.PI * 0.5) : 1 - Math.pow((cyc - 0.32) / 0.68, 1.35);
      out.y += -0.14 + rise * 0.30;
      out.x += Math.sin(time * 1.1 + ph) * 0.05;
    } else if (f.kind === 'manta') {
      // Slow oceanic undulation — baby mantas swim in gentle phase lag behind mother!
      out.y += Math.sin(time * 1.6 + ph) * 0.08;
      out.x += Math.cos(time * 0.9 + ph) * 0.06;
    } else if (f.kind === 'butterfly') {
      // Playful dancing flutter weave
      out.x += Math.sin(time * 2.8 + ph) * 0.11;
      out.y += Math.sin(time * 3.6 + ph * 1.3) * 0.09;
      out.z += Math.cos(time * 2.2 + ph) * 0.08;
    } else if (f.kind === 'bat') {
      // Deep swooping dive arcs
      out.y += Math.cos(time * 2.3 + ph) * 0.22;
    } else if (f.kind === 'plane' || f.kind === 'shuriken') {
      out.y += Math.sin(time * 1.9 + ph) * 0.07;
    } else if (f.kind === 'crane' || f.kind === 'pterodactyl') {
      out.y += Math.sin(time * 1.4 + ph) * 0.06;
    }
    return safe(out);
  }

  function updateDragonChain(f, dt, time) {
    const returningIn = f.state === 'return' && f.t >= f.retDur;
    const pullSpeed = 2.6;
    const spacing = DRAGON_SPACING * f.scale;
    let leaderPos = f.pos;
    for (let i = 0; i < f.segs.length; i++) {
      const seg = f.segs[i];
      if (seg.gone) continue;
      if (!seg.entered) {
        const distFromPage = leaderPos.distanceTo(f.from);
        if (distFromPage > spacing * 0.72 || i === 0) seg.entered = true;
        else { seg.pos.copy(f.from); continue; }
      }
      if (seg.kick.lengthSq() > 1e-6) {
        seg.pos.addScaledVector(seg.kick, dt);
        seg.kick.multiplyScalar(Math.exp(-5.5 * dt));
      }
      if (returningIn) {
        const target = i === 0 || f.segs[i - 1].gone ? f.from : f.segs[i - 1].pos;
        _a.subVectors(target, seg.pos);
        const d = _a.length();
        const step = pullSpeed * dt;
        if (d <= step + 0.04 && (i === 0 || f.segs[i - 1].gone)) {
          seg.pos.copy(f.from);
          seg.gone = true;
          continue;
        } else if (d > 1e-5) {
          seg.pos.addScaledVector(_a, Math.min(d, step) / d);
          _rotMat.lookAt(seg.pos, target, _up);
          seg.quat.setFromRotationMatrix(_rotMat);
        }
      } else {
        _a.subVectors(seg.pos, leaderPos);
        const d = _a.length();
        if (d > 1e-5) seg.pos.copy(leaderPos).addScaledVector(_a, spacing / d);
        if (f.state === 'fly') seg.pos.y += Math.sin(time * 4.5 - i * 0.35 + f.phase) * 0.002;
        _b.subVectors(leaderPos, seg.pos);
        if (_b.lengthSq() > 1e-6) {
          _rotMat.lookAt(seg.pos, leaderPos, _up);
          seg.quat.setFromRotationMatrix(_rotMat);
          _q2.setFromAxisAngle(_c.set(0, 0, 1), Math.sin(time * 2.2 - i * 0.2) * 0.18);
          seg.quat.multiply(_q2);
        }
      }
      if (seg.delay > 0) {
        seg.delay = Math.max(0, seg.delay - dt);
        if (seg.delay === 0 && seg.painted) { seg.flash = 1.0; seg.swell = 1.0; }
      } else if (seg.painted && seg.spread < 1) {
        seg.spread = Math.min(1, seg.spread + dt * 3.4);
      }
      seg.flash = Math.max(0, seg.flash - dt * 4.2);
      seg.swell = Math.max(0, seg.swell - dt * 5.0);
      leaderPos = seg.pos;
    }
    if (f.sectionPainted[0] && f.spread < 1) f.spread = Math.min(1, f.spread + dt * 3.0);
    f.flash = Math.max(0, f.flash - dt * 4.0);
  }

  function paintGlbDragon(f, hitZone, color, rainbow, contactPos) {
    let zone = Math.max(0, Math.min(3, hitZone));
    _scl.setScalar(f.scale * HERO_DRAGON_SCALE);
    _mat.compose(f.pos, f.quat, _scl);
    _inv.copy(_mat).invert();
    const localHit = (contactPos ? _a.copy(contactPos) : _a.copy(f.pos)).applyMatrix4(_inv);

    let cascaded = false;
    if (f.sectionPainted[zone]) {
      let alt = -1, bestD = 1e9;
      for (let s = 0; s < DRAGON_SECTIONS; s++) {
        if (f.sectionPainted[s]) continue;
        const d = localHit.distanceToSquared(ZONE_FALLBACK_ORIGINS[s]);
        if (d < bestD) { bestD = d; alt = s; }
      }
      if (alt >= 0) { zone = alt; cascaded = true; }
    }

    const newlyPainted = !f.sectionPainted[zone];
    f.sectionPainted[zone] = true;
    f.slot.sectionColors[zone] = color;
    f.zoneTint[zone] = color;
    f.zoneRainbow[zone] = rainbow ? 1 : 0;
    f.zoneReveal[zone] = Math.max(f.zoneReveal[zone], 0.02);
    f.zoneHitPos[zone].copy(cascaded ? ZONE_FALLBACK_ORIGINS[zone] : localHit);

    if (zone === 0) {
      f.paintColor = color;
      f.accentColor = accentColorFor(color);
      f.rainbow = rainbow;
    }
    // 420 ms elastic swell, 2.2x flutter burst & celebratory barrel-roll + droplet wake
    f.hitPulseT = 0.42;
    f.hitPulse = 1.0;
    f.hitRollT = 0.42;
    f.hitRollDone = 0;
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
    const allDone = f.sectionsHit >= DRAGON_SECTIONS;
    if (allDone && (f.state === 'fly' || f.state === 'out')) {
      f.state = 'hit';
      f.t = 0;
      f.dragonShimmer = 1.65;
      f.slot.colors = f.slot.sectionColors.slice();
      f.slot.rainbow = rainbow;
    }
    return { newlyPainted, allDone, sectionsHit: f.sectionsHit, totalSections: DRAGON_SECTIONS };
  }

  function paintDragonSection(f, hitSegIdx, color, rainbow) {
    let sec = Math.min(DRAGON_SECTIONS - 1, Math.floor((Math.max(0, hitSegIdx) * DRAGON_SECTIONS) / DRAGON_SEGS));
    if (f.sectionPainted[sec]) {
      let alt = -1, bestDist = 99;
      for (let s = 0; s < DRAGON_SECTIONS; s++) {
        if (!f.sectionPainted[s] && Math.abs(s - sec) < bestDist) {
          bestDist = Math.abs(s - sec);
          alt = s;
        }
      }
      if (alt >= 0) sec = alt;
    }
    const newlyPainted = !f.sectionPainted[sec];
    const acc = accentColorFor(color);
    f.sectionPainted[sec] = true;
    f.slot.sectionColors[sec] = color;
    if (sec === 0) {
      f.paintColor = color;
      f.accentColor = acc;
      f.rainbow = rainbow;
      f.spread = Math.max(f.spread, 0.05);
      f.flash = 1.0;
    }
    const segStart = Math.floor((sec * DRAGON_SEGS) / DRAGON_SECTIONS);
    const segEnd = Math.floor(((sec + 1) * DRAGON_SEGS) / DRAGON_SECTIONS);
    const centerSeg = Math.max(segStart, Math.min(segEnd - 1, hitSegIdx));
    for (let i = segStart; i < segEnd; i++) {
      const seg = f.segs[i];
      seg.painted = true;
      seg.color = color;
      seg.accent = acc;
      seg.rainbow = rainbow;
      seg.spread = 0.02;
      seg.delay = Math.abs(i - centerSeg) * 0.04;
      if (seg.delay === 0) { seg.flash = 1.0; seg.swell = 1.0; }
      seg.kick.set(rand(-0.65, 0.65), rand(0.25, 0.70), rand(-0.4, 0.4));
    }
    f.sectionsHit = f.sectionPainted.filter(Boolean).length;
    const allDone = f.sectionsHit >= DRAGON_SECTIONS;
    if (allDone && f.state === 'fly') {
      f.state = 'hit';
      f.t = 0;
      f.dragonShimmer = 1.65;
      f.slot.colors = f.slot.sectionColors.slice();
      f.slot.rainbow = rainbow;
      f.segs.forEach((seg, idx) => { seg.delay = idx * 0.015; seg.flash = 1.0; seg.swell = 1.0; });
    }
    return { newlyPainted, allDone, sectionsHit: f.sectionsHit, totalSections: DRAGON_SECTIONS };
  }

  // Swept segment collision (`p0 -> p1`) + near-miss scatter reaction!
  function hitTest(p1, r, p0 = null) {
    const a = p0 ?? p1;
    let best = null, bdSq = 1e9;
    for (const f of list) {
      if (f.state !== 'fly' && f.state !== 'out') continue;
      if (f.state === 'out' && f.t < 0.22) continue;
      if (f.kind === 'dragon') {
        const s = f.scale * HERO_DRAGON_SCALE;
        _scl.setScalar(s);
        _mat.compose(f.pos, f.quat, _scl);
        for (const sp of DRAGON_HIT_SPHERES) {
          _a.copy(sp.pos).applyMatrix4(_mat);
          const sr = sp.r * s + r;
          const dSq = closestPointOnSeg(a, p1, _a, _segPt);
          if (dSq < sr * sr && dSq < bdSq) {
            bdSq = dSq;
            best = { f, segIdx: sp.zone, pos: _a.clone(), contact: _segPt.clone() };
          }
        }
      } else if (isHero(f.kind)) {
        const hr = 0.145 * f.scale + r;
        const dhSq = closestPointOnSeg(a, p1, f.pos, _segPt);
        if (dhSq < hr * hr && dhSq < bdSq) { bdSq = dhSq; best = { f, segIdx: 0, pos: f.pos.clone(), contact: _segPt.clone() }; }
        for (let i = 0; i < f.segs.length; i++) {
          const seg = f.segs[i];
          if (!seg.entered) continue;
          const sr = 0.12 * f.scale + r;
          const dSq = closestPointOnSeg(a, p1, seg.pos, _segPt);
          if (dSq < sr * sr && dSq < bdSq) { bdSq = dSq; best = { f, segIdx: i, pos: f.pos.clone(), contact: _segPt.clone() }; }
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
    return best;
  }

  function aimTargets() {
    const out = [];
    for (const f of list) {
      if (f.state !== 'fly' && f.state !== 'out') continue;
      if (f.kind === 'dragon') {
        const s = f.scale * HERO_DRAGON_SCALE;
        _scl.setScalar(s);
        _mat.compose(f.pos, f.quat, _scl);
        for (const sp of DRAGON_HIT_SPHERES) {
          if (f.sectionPainted[sp.zone]) continue;
          out.push({ pos: sp.pos.clone().applyMatrix4(_mat), vel: f.vel, r: sp.r * s });
        }
      } else if (isHero(f.kind)) {
        for (let s = 0; s < DRAGON_SECTIONS; s++) {
          if (f.sectionPainted[s]) continue;
          const midIdx = Math.min(DRAGON_SEGS - 1, Math.floor(((s + 0.5) * DRAGON_SEGS) / DRAGON_SECTIONS));
          const seg = f.segs[midIdx];
          if (seg?.entered) out.push({ pos: seg.pos, vel: f.vel, r: 0.13 * f.scale });
        }
        if (!f.sectionPainted[0]) out.push({ pos: f.pos, vel: f.vel, r: 0.14 * f.scale });
      } else {
        out.push({ pos: f.pos, vel: f.vel, r: f.hitRadius });
      }
    }
    return out;
  }

  function paint(hit, color, rainbow, pushVel, contactPos) {
    const { f, segIdx } = hit;
    if (f.kind === 'dragon') {
      const res = paintGlbDragon(f, segIdx, color, rainbow, contactPos);
      if (!wave1Released) {
        const paintedCount = list.filter(x => x.state === 'hit' || x.state === 'knock' || x.state === 'return' || x.state === 'done').length;
        if (paintedCount >= 1) { wave1Released = true; releaseWave(1); }
      }
      return { pos: hit.pos, dragon: true, ...res };
    }
    if (isHero(f.kind)) {
      const res = paintDragonSection(f, segIdx, color, rainbow);
      if (!wave1Released) {
        const paintedCount = list.filter(x => x.state === 'hit' || x.state === 'knock' || x.state === 'return' || x.state === 'done').length;
        if (paintedCount >= 1) { wave1Released = true; releaseWave(1); }
      }
      return { pos: hit.pos, dragon: true, ...res };
    }
    if (!wave1Released) {
      const paintedCount = list.filter(x => x.state === 'hit' || x.state === 'knock' || x.state === 'return' || x.state === 'done').length;
      if (paintedCount >= 1) { wave1Released = true; releaseWave(1); }
    }
    f.paintColor = color;
    f.accentColor = accentColorFor(color);
    f.rainbow = rainbow;
    f.spread = 0.05;
    f.flash = 1.0;
    f.slot.colors = [color];
    f.slot.rainbow = rainbow;
    _scl.setScalar(f.scale);
    _mat.compose(f.pos, f.quat, _scl);
    _inv.copy(_mat).invert();
    f.hitLocal.copy(contactPos ?? f.pos).applyMatrix4(_inv).clampLength(0, 0.14);

    // Big gratifying hit-stop -> tumbling knockback -> spiraling return!
    f.state = 'hit';
    f.t = 0;
    f.knockVel.copy(f.vel).multiplyScalar(0.2);
    if (pushVel) f.knockVel.addScaledVector(pushVel, 0.40);
    f.knockVel.y += 0.30;
    f.knockVel.clampLength(0.55, 2.5);
    f.knockSpin.set(rand(-6.5, 6.5), rand(-5, 5), (Math.random() < 0.5 ? -1 : 1) * rand(6.5, 9.5));
    return { pos: f.pos.clone(), dragon: false, newlyPainted: true, allDone: true };
  }

  function recallAll() {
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

  function update(dt, time, hands = []) {
    pageAge += dt;
    if (!wave1Released && pageAge > 6.8) {
      wave1Released = true;
      releaseWave(1);
    }
    if ((roomScanT += dt) > 1.5) {
      roomScanT = 0;
      scanRoom();
    }

    const unpaintedNow = list.filter(f => f.state === 'wait' || f.state === 'peel' || f.state === 'out' || f.state === 'fly').length;
    updateFlockStates(dt, unpaintedNow);
    renderer.beginFrame(time);

    const fy = floor();
    const hp = head();
    // Optional open-palm curiosity target (if player holds an open hand calmly out in the room)
    const openHand = hands.find(h => h.shape && h.shape.curl < 0.25 && h.z > 0.35 && (h.speed ?? 0) < 0.45);
    let glbDragonSynced = false;

    for (let idx = list.length - 1; idx >= 0; idx--) {
      const f = list[idx];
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
          if (f.segs) f.segs.forEach(s => { s.pos.copy(f.from); s.entered = false; s.gone = false; });
        }
        continue;
      }

      f.prevPos.copy(f.pos);
      let renderScale = f.kind === 'dragon' ? f.scale * HERO_DRAGON_SCALE : f.scale;

      if (f.state === 'out') {
        const dur = f.kind === 'dragon' ? 1.00 : (isHero(f.kind) ? 1.35 : 0.95);
        const k = clamp01(f.t / dur);
        const e = k * k * (3 - 2 * k);
        if (f.kind === 'dragon') {
          f.angle += f.orbit.w * dt;
          sampleGlbDragon(f, _a);
          f.pos.lerpVectors(f.from, _a, e);
          const unfurl = 1 - Math.pow(1 - k, 2.2);
          renderScale = f.scale * HERO_DRAGON_SCALE * (0.15 + 0.85 * unfurl);
        } else if (isHero(f.kind)) {
          f.angle += f.orbit.w * dt;
          sampleDragon(f, _a);
          f.pos.lerpVectors(f.from, _a, e);
          renderScale = f.scale * (0.32 + 0.68 * clamp01(f.t / 0.30));
        } else {
          sampleSchoolMember(f, time, _a);
          f.pos.lerpVectors(f.from, _a, e);
          renderScale = f.scale * (0.32 + 0.68 * clamp01(f.t / 0.30));
        }
        if (k >= 1) {
          f.state = 'fly';
          f.t = 0;
          if (f.kind === 'dragonfly') f.hoverOff.set(0, 0, 0);
        }
      } else if (f.state === 'fly') {
        if (f.kind === 'dragon') {
          f.angle += f.orbit.w * dt;
          sampleGlbDragon(f, f.pos);
        } else if (isHero(f.kind)) {
          f.angle += f.orbit.w * dt;
          sampleDragon(f, f.pos);
        } else if (f.kind === 'dragonfly') {
          // Hover dead still in mid-air around its school zone, then dart sharply!
          const fl = flocks.get(f.flockId);
          const base = fl ? fl.pos : f.pos;
          f.dartT -= dt;
          if (f.dartMode === 'hover') {
            if (f.t < dt * 1.5 && f.dartFrom.lengthSq() === 0) f.dartTo.copy(base).add(f.formOffset);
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
              f.dartDur = 0.38;
              f.dartT = 0.38;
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
        if (f.dodgeT > 0) {
          f.dodgeT = Math.max(0, f.dodgeT - dt);
          f.pos.addScaledVector(f.dodgeVel, f.dodgeT * 0.45);
          safe(f.pos);
        }
      } else if (f.state === 'hit') {
        // Beat 1 (0 -> 0.24s): Crisp contact pop & visible radial paint-wash wave across the origami folds!
        if (f.kind === 'dragon') {
          f.angle += f.orbit.w * dt * 1.35;
          sampleGlbDragon(f, f.pos);
          if ((f.trailTimer += dt) > 0.042) {
            f.trailTimer = 0;
            const petalCol = Math.random() < 0.55 ? pick([0xff3d00, 0xffc400]) : (f.slot.sectionColors?.[Math.floor(rand(0, DRAGON_SECTIONS))] ?? 0xffc400);
            onReturnTrail(f.pos, f.vel, petalCol, f.rainbow);
          }
          if (f.t >= f.dragonShimmer) {
            f.state = 'return';
            f.t = 0;
            f.retFrom.copy(f.pos);
            f.retMid.copy(f.pos).lerp(f.from, 0.48).add(_c.set(0, 0.38, 0.45));
            f.retDur = 1.65;
          }
        } else if (isHero(f.kind)) {
          // Celebratory glowing Hero Victory Loop showering colourful paint petals around the room!
          f.angle += f.orbit.w * dt * 1.45;
          sampleDragon(f, f.pos);
          if ((f.trailTimer += dt) > 0.045) {
            f.trailTimer = 0;
            const secCol = f.slot.sectionColors?.[Math.floor(rand(0, DRAGON_SECTIONS))] ?? f.paintColor;
            onReturnTrail(f.pos, f.vel, secCol, f.rainbow);
          }
          if (f.t >= f.dragonShimmer) {
            f.state = 'return';
            f.t = 0;
            f.retFrom.copy(f.pos);
            f.retMid.copy(f.pos).lerp(f.from, 0.48).add(_c.set(0, 0.38, 0.45));
            f.retDur = 2.0;
          }
        } else {
          const k = clamp01(f.t / 0.24);
          f.spread = Math.min(0.88, 0.05 + k * 0.83);
          f.flash = Math.max(0, 1 - k * 1.6);
          f.pos.addScaledVector(f.knockVel, dt * 0.22 * (1 - k * 0.5));
          f.pos.y = Math.max(fy + 0.24, f.pos.y);
          f.pos.z = Math.max(0.10, f.pos.z);
          // Expressive paper-puff swell + rapid excited wing-flutter phase boost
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
        // Smooth ease-in-out single barrel roll around local forward axis (readable & joyful!)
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
          // High, celebratory sweeping ribbon arc back to its antique sketchbook outline!
          f.retMid.copy(f.pos).lerp(f.from, 0.46).add(_c.set(f.retRollDir * rand(0.22, 0.45), rand(0.24, 0.46), 0.34));
          f.retDur = rand(1.12, 1.44);
        }
      } else if (f.state === 'return') {
        f.spread = f.uncoloredRecall ? f.spread : 1.0;
        f.flash = Math.max(0, f.flash - dt * 4.0);
        const k = clamp01(f.t / f.retDur);
        const e = k * k * (3 - 2 * k);
        const u = 1 - e;
        f.pos.set(
          u * u * f.retFrom.x + 2 * u * e * f.retMid.x + e * e * f.from.x,
          u * u * f.retFrom.y + 2 * u * e * f.retMid.y + e * e * f.from.y,
          u * u * f.retFrom.z + 2 * u * e * f.retMid.z + e * e * f.from.z,
        );
        // Playful corkscrew spiral flourish mid-flight on coloured return!
        if (!f.uncoloredRecall && !isHero(f.kind)) {
          const spiralEnv = Math.sin(k * Math.PI) * 0.085;
          const spA = k * Math.PI * 4.0 * f.retRollDir;
          f.pos.x += Math.cos(spA) * spiralEnv;
          f.pos.y += Math.sin(spA) * spiralEnv;
          if ((f.trailTimer += dt) > 0.028) {
            f.trailTimer = 0;
            onReturnTrail(f.pos, f.vel, f.paintColor, f.rainbow);
          }
        } else if (!f.uncoloredRecall && f.kind === 'dragon') {
          const spiralEnv = Math.sin(k * Math.PI) * 0.09;
          const spA = k * Math.PI * 3.0 * f.retRollDir;
          f.pos.x += Math.cos(spA) * spiralEnv;
          f.pos.y += Math.sin(spA) * spiralEnv;
          if ((f.trailTimer += dt) > 0.036) {
            f.trailTimer = 0;
            onReturnTrail(f.pos, f.vel, pick([0xff3d00, 0xffc400]), f.rainbow);
          }
        } else if (!f.uncoloredRecall && isHero(f.kind) && (f.trailTimer += dt) > 0.035) {
          f.trailTimer = 0;
          onReturnTrail(f.pos, f.vel, f.slot.sectionColors?.[0] ?? 0xff4081, f.rainbow);
        }

        if (f.kind === 'dragon') {
          renderScale = f.scale * HERO_DRAGON_SCALE * (1 - 0.85 * clamp01((k - 0.45) / 0.55));
          if (k >= 1) {
            if (!f.uncoloredRecall) { f.slot.state = 'colored'; sketchbook.markDirty(); onReturnLand(f.slot); }
            else { f.slot.state = 'on_page'; sketchbook.markDirty(); }
            f.state = 'done';
            continue;
          }
        } else if (isHero(f.kind)) {
          const doneK = clamp01((f.t - f.retDur) / 0.85);
          renderScale = f.scale * Math.max(0.001, 1 - clamp01((k - 0.72) / 0.28));
          if (doneK >= 1) {
            if (!f.uncoloredRecall) { f.slot.state = 'colored'; sketchbook.markDirty(); onReturnLand(f.slot); }
            else { f.slot.state = 'on_page'; sketchbook.markDirty(); }
            f.state = 'done';
            continue;
          }
        } else {
          renderScale = f.scale * (1 - 0.50 * clamp01((k - 0.75) / 0.25));
          if (k >= 1) {
            if (!f.uncoloredRecall) { f.slot.state = 'colored'; sketchbook.markDirty(); onReturnLand(f.slot); }
            else { f.slot.state = 'on_page'; sketchbook.markDirty(); }
            f.state = 'done';
            continue;
          }
        }
      }

      // Velocity & flight banking orientation (-z forward for instanced origami, +z forward for hero_dragon.glb)
      if (dt > 0) f.vel.subVectors(f.pos, f.prevPos).divideScalar(dt);
      if (f.state !== 'knock') {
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
        } else if (f.vel.lengthSq() > 1e-4) {
          _b.copy(f.pos).add(f.vel);
          if (f.kind === 'dragon') {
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
              ? Math.sin(clamp01(f.t / f.retDur) * Math.PI * 2) * 0.73 * f.retRollDir
              : Math.max(-0.73, Math.min(0.73, -f.vel.x * 0.44 - f.turnRate * 0.35));
            f.rollBank += (targetBank - f.rollBank) * Math.min(1, dt * 5);

            // 420 ms celebratory barrel-roll on hit
            let hitRoll = 0;
            if (f.hitRollT > 0) {
              f.hitRollT = Math.max(0, f.hitRollT - dt);
              const rk = 1 - f.hitRollT / 0.42;
              hitRoll = Math.sin(rk * Math.PI) * Math.PI * 0.65;
            }
            _q2.setFromAxisAngle(_c.set(0, 0, 1), f.rollBank + hitRoll);
            _q.multiply(_q2);
            f.quat.slerp(_q, Math.min(1, dt * 8));
          } else {
            _rotMat.lookAt(f.pos, _b, _up);
            _q.setFromRotationMatrix(_rotMat);
            const bank = f.state === 'return' && !f.uncoloredRecall
              ? Math.sin(clamp01(f.t / f.retDur) * Math.PI * 2) * 0.75 * f.retRollDir
              : Math.max(-0.58, Math.min(0.58, -f.vel.x * 0.35));
            _q2.setFromAxisAngle(_c.set(0, 0, 1), bank);
            _q.multiply(_q2);
            f.quat.slerp(_q, Math.min(1, dt * 9));
          }
        }
      }

      // Push origami mesh instances + floor contact shadow!
      if (f.kind === 'dragon') {
        for (let z = 0; z < 4; z++) {
          if (f.sectionPainted[z] && f.zoneReveal[z] < 1) {
            f.zoneReveal[z] = Math.min(1, f.zoneReveal[z] + dt / 0.55);
          }
        }
        f.wakeAmount += (f.sectionsHit / 4 - f.wakeAmount) * Math.min(1, dt * 4);
        f.hitPulseT = Math.max(0, f.hitPulseT - dt);
        f.hitPulse = f.hitPulseT > 0 ? Math.sin((f.hitPulseT / 0.42) * Math.PI) : 0;
        const beatHz = (1.35 + 0.25 * f.wakeAmount + (f.state === 'hit' ? 0.35 : 0)) * (1 + f.hitPulse * 1.2);
        f.flapPhase += dt * Math.PI * 2 * beatHz;

        heroDragon.sync({
          visible: renderScale > 0.01,
          pos: f.pos,
          quat: f.quat,
          scale: renderScale,
          time,
          flapPhase: f.flapPhase,
          wakeAmount: f.wakeAmount,
          hitPulse: f.hitPulse,
          turnRate: f.turnRate,
          pitchRate: f.pitchRate,
          zoneReveal: f.zoneReveal,
          zoneHitPos: f.zoneHitPos,
          zoneTint: f.zoneTint,
          zoneRainbow: f.zoneRainbow,
        });
        glbDragonSynced = true;
        if (renderScale > 0.01) {
          renderer.pushShadow(f.pos.x, fy, f.pos.z, 0.71 * (renderScale / HERO_DRAGON_SCALE), f.pos.y - fy);
        }

        // Wingtip & tail-tip floating motes once >= 1 zone is painted (peaking during victory swirl)
        if (onReturnTrail && f.sectionsHit >= 1 && renderScale > 0.25) {
          const interval = f.state === 'hit' ? 0.055 : Math.max(0.08, 0.22 - f.sectionsHit * 0.035);
          f.wingWakeT += dt;
          if (f.wingWakeT >= interval) {
            f.wingWakeT = 0;
            const wingColor = f.zoneTint[1] !== 0xffffff ? f.zoneTint[1] : f.paintColor;
            const tailColor = f.zoneTint[3] !== 0xffffff ? f.zoneTint[3] : f.paintColor;
            const wingRb = !!(f.zoneRainbow[1] || f.rainbow);
            const tailRb = !!(f.zoneRainbow[3] || f.rainbow);
            const side = Math.random() < 0.5 ? -1 : 1;
            _a.set(side * 0.64 * renderScale, 0.05 * renderScale, -0.05 * renderScale).applyQuaternion(f.quat).add(f.pos);
            onReturnTrail(_a, f.vel, wingColor, wingRb);
            _a.set(0, 0.02 * renderScale, -0.66 * renderScale).applyQuaternion(f.quat).add(f.pos);
            onReturnTrail(_a, f.vel, tailColor, tailRb);
          }
        }
      } else if (isHero(f.kind)) {
        updateDragonChain(f, dt, time);
        const headKey = `${f.kind}Head`, segKey = `${f.kind}Seg`;
        const headCfg = ANIM_CFG[headKey] ?? ANIM_CFG.dragonHead;
        const segCfg = ANIM_CFG[segKey] ?? ANIM_CFG.dragonSeg;
        if (renderScale > 0.01) {
          _scl.setScalar(renderScale);
          _mat.compose(f.pos, f.quat, _scl);
          renderer.push(headKey, _mat, {
            phase: f.phase, freq: headCfg.freq, amp: headCfg.amp, flash: f.flash,
            paintColor: f.paintColor, accentColor: f.accentColor, spread: f.spread, rainbow: f.rainbow,
          });
          renderer.pushShadow(f.pos.x, fy, f.pos.z, 0.13 * renderScale, f.pos.y - fy);
        }
        for (const seg of f.segs) {
          if (!seg.entered || seg.gone) continue;
          const s = f.scale * seg.taper * (1 + seg.swell * 0.28);
          if (s < 0.01) continue;
          _scl.setScalar(s);
          _mat.compose(seg.pos, seg.quat, _scl);
          renderer.push(segKey, _mat, {
            phase: f.phase + seg.idx * 0.25, freq: segCfg.freq, amp: segCfg.amp, flash: seg.flash,
            paintColor: seg.color, accentColor: seg.accent, spread: seg.delay > 0 ? 0 : seg.spread, rainbow: seg.rainbow,
          });
          if (seg.idx % 4 === 1) renderer.pushShadow(seg.pos.x, fy, seg.pos.z, 0.09 * s, seg.pos.y - fy);
        }
      } else {
        const cfg = ANIM_CFG[f.kind] ?? ANIM_CFG.plane;
        const freqBoost = f.state === 'return' ? 1.45 : f.dodgeT > 0 ? 1.55 : 1.0;
        _scl.setScalar(renderScale);
        _mat.compose(f.pos, f.quat, _scl);
        renderer.push(f.kind, _mat, {
          phase: f.phase, freq: cfg.freq * freqBoost, amp: cfg.amp, flash: f.flash,
          paintColor: f.paintColor, accentColor: f.accentColor, spread: f.spread, rainbow: f.rainbow,
          hitLocal: f.hitLocal,
        });
        renderer.pushShadow(f.pos.x, fy, f.pos.z, f.hitRadius * 0.95, f.pos.y - fy);
      }
    }

    if (!glbDragonSynced) heroDragon.sync({ visible: false });
    renderer.endFrame();
    spatial.update(list, hp);
  }

  function clear() { list.length = 0; flocks.clear(); spatial.silence(); heroDragon.sync({ visible: false }); }
  function dispose() { clear(); spatial.dispose(); heroDragon.dispose(); renderer.dispose(); }

  const activeCount = () => list.filter(f => f.state !== 'done').length;
  const unpaintedCount = () => list.filter(f => f.state === 'wait' || f.state === 'peel' || f.state === 'out' || f.state === 'fly').length;

  return {
    spawnPage, peelSlot, update, hitTest, aimTargets, paint, recallAll, clear, dispose,
    list, renderer, room,
    get active() { return activeCount(); },
    get unpainted() { return unpaintedCount(); },
  };
}
