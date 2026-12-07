// Page spreads, aesthetic multi-size flocks/schools, deep-room 3D roaming & chasing,
// floor-plane anchored origami giants & instanced Wolf Pack, real-room furniture awareness
// (IWSDK SceneUnderstandingSystem XRMesh/XRPlane), 3D spatial PositionalAudio cues,
// 4-section cascading patterned Hero hits, near-miss dodges, touch-to-peel, and the
// gratifying hit-stop -> knockback tumble -> spiraling paint-trail return loop.
import {
  Group, Object3D, Vector3, Quaternion, Matrix4, Euler, Box3, PositionalAudio,
  SceneUnderstandingSystem, XRMesh, XRPlane,
} from '@iwsdk/core';
import { rand, pick, clamp01, sfx } from '../kit.js';
import { createPaperRenderer, SPECIES, isHero, BASE_RADIUS, accentColorFor } from './paper-roster.js';
import { createHeroPool, getAvailableHeroIds, getHeroConfig, isFloorWalkerHero } from './hero-roster.js';
import { PEEL_T } from './sketchbook.js';

const NEAR_EYE = 0.58;          // personal-space bubble around player's head for flyers
const FLOOR_PERSONAL_R = 0.90;  // 0.90 m horizontal personal-space radius around player.head XZ for floor walkers
const HERO_SECTIONS = 4;        // every Hero has 4 anatomical watercolour zones
const isWolfPack = kind => kind === 'wolfPack';

// Formation offsets (local to flock velocity frame: x=side, y=up, z=behind leader)
const FORMATION_OFFSETS = [
  [0, 0, 0],               // 0: Lead (largest)
  [-0.24, 0.07, 0.24],     // 1: Left wing companion
  [0.25, -0.06, 0.28],     // 2: Right wing companion
  [0.04, 0.11, 0.46],      // 3: Trailing smallest youngling
];

// Playful formation offsets around the Alpha Wolf on the floor (x=lateral, z=forward/back)
const WOLF_PACK_OFFSETS = [
  [-0.78, 0.65],   // 0: Left vanguard scout
  [0.82, 0.58],    // 1: Right vanguard scout
  [-1.08, -0.18],  // 2: Left flank runner
  [1.06, -0.24],   // 3: Right flank runner
  [0.06, -0.92],   // 4: Trailing rear scout
];

// Curated interleaved 11-Hero storybook spreads (flyers/swimmers alternate with floor-walking colossi!)
const SPREADS = [
  // Page 1: Winged Dragon (Flyer) + Manta School + Plane Pair + Butterfly Trio
  [
    { kind: 'dragon', scale: 1.0, flock: 0, wave: 0 },
    { kind: 'manta', scale: 1.32, flock: 1, wave: 0 },
    { kind: 'manta', scale: 0.74, flock: 1, wave: 0 },
    { kind: 'manta', scale: 0.58, flock: 1, wave: 0 },
    { kind: 'plane', scale: 1.24, flock: 2, wave: 1 },
    { kind: 'plane', scale: 0.74, flock: 2, wave: 1 },
    { kind: 'butterfly', scale: 1.18, flock: 3, wave: 1 },
    { kind: 'butterfly', scale: 0.82, flock: 3, wave: 1 },
    { kind: 'butterfly', scale: 0.60, flock: 3, wave: 1 },
  ],
  // Page 2: Colossus T-Rex (Floor Walker) + Pterodactyls + Cranes + Butterflies
  [
    { kind: 'trex', scale: 1.0, flock: 0, wave: 0 },
    { kind: 'pterodactyl', scale: 1.28, flock: 1, wave: 0 },
    { kind: 'pterodactyl', scale: 0.82, flock: 1, wave: 0 },
    { kind: 'crane', scale: 1.24, flock: 2, wave: 0 },
    { kind: 'crane', scale: 0.78, flock: 2, wave: 0 },
    { kind: 'butterfly', scale: 1.18, flock: 3, wave: 1 },
    { kind: 'butterfly', scale: 0.80, flock: 3, wave: 1 },
    { kind: 'dragonfly', scale: 1.14, flock: 4, wave: 1 },
    { kind: 'dragonfly', scale: 0.76, flock: 4, wave: 1 },
  ],
  // Page 3: Giant Koi (Eye-Level Swimmer) + Crane V-Flock + Pterodactyls + Bats + Shurikens
  [
    { kind: 'koi', scale: 1.0, flock: 0, wave: 0 },
    { kind: 'crane', scale: 1.28, flock: 1, wave: 0 },
    { kind: 'crane', scale: 0.80, flock: 1, wave: 0 },
    { kind: 'crane', scale: 0.66, flock: 1, wave: 0 },
    { kind: 'pterodactyl', scale: 1.24, flock: 2, wave: 1 },
    { kind: 'pterodactyl', scale: 0.78, flock: 2, wave: 1 },
    { kind: 'bat', scale: 1.18, flock: 3, wave: 1 },
    { kind: 'shuriken', scale: 1.16, flock: 4, wave: 1 },
    { kind: 'shuriken', scale: 0.82, flock: 4, wave: 1 },
  ],
  // Page 4: Giant Stilt-Mantis (Towering Floor Walker) + Dragonflies + Butterflies + Shurikens
  [
    { kind: 'mantis', scale: 1.0, flock: 0, wave: 0 },
    { kind: 'dragonfly', scale: 1.26, flock: 1, wave: 0 },
    { kind: 'dragonfly', scale: 0.84, flock: 1, wave: 0 },
    { kind: 'dragonfly', scale: 0.66, flock: 1, wave: 0 },
    { kind: 'butterfly', scale: 1.20, flock: 2, wave: 1 },
    { kind: 'butterfly', scale: 0.78, flock: 2, wave: 1 },
    { kind: 'shuriken', scale: 1.18, flock: 3, wave: 1 },
    { kind: 'shuriken', scale: 0.80, flock: 3, wave: 1 },
    { kind: 'bat', scale: 1.14, flock: 4, wave: 1 },
  ],
  // Page 5: Royal Phoenix (High Flyer) + Jellyfish Family + Mantas + Dragonflies
  [
    { kind: 'phoenix', scale: 1.0, flock: 0, wave: 0 },
    { kind: 'jellyfish', scale: 1.28, flock: 1, wave: 0 },
    { kind: 'jellyfish', scale: 0.92, flock: 1, wave: 0 },
    { kind: 'jellyfish', scale: 0.68, flock: 1, wave: 0 },
    { kind: 'manta', scale: 1.24, flock: 2, wave: 1 },
    { kind: 'manta', scale: 0.68, flock: 2, wave: 1 },
    { kind: 'dragonfly', scale: 1.16, flock: 3, wave: 1 },
    { kind: 'dragonfly', scale: 0.82, flock: 3, wave: 1 },
    { kind: 'dragonfly', scale: 0.64, flock: 3, wave: 1 },
  ],
  // Page 6: Timber Wolf Alpha + Running Pack of 5 Small Wolves + Cranes & Butterflies
  [
    { kind: 'wolf', scale: 1.0, flock: 0, wave: 0 },
    { kind: 'wolfPack', scale: 0.36, flock: 1, wave: 0, packIndex: 0 },
    { kind: 'wolfPack', scale: 0.36, flock: 1, wave: 0, packIndex: 1 },
    { kind: 'wolfPack', scale: 0.36, flock: 1, wave: 0, packIndex: 2 },
    { kind: 'wolfPack', scale: 0.36, flock: 1, wave: 0, packIndex: 3 },
    { kind: 'wolfPack', scale: 0.36, flock: 1, wave: 0, packIndex: 4 },
    { kind: 'crane', scale: 1.22, flock: 2, wave: 1 },
    { kind: 'crane', scale: 0.78, flock: 2, wave: 1 },
    { kind: 'butterfly', scale: 1.12, flock: 3, wave: 1 },
  ],
  // Page 7: Hammerhead Shark (Mid-Room Swimmer) + Manta Rays + Shurikens + Planes
  [
    { kind: 'hammerhead', scale: 1.0, flock: 0, wave: 0 },
    { kind: 'manta', scale: 1.28, flock: 1, wave: 0 },
    { kind: 'manta', scale: 0.78, flock: 1, wave: 0 },
    { kind: 'shuriken', scale: 1.20, flock: 2, wave: 0 },
    { kind: 'shuriken', scale: 0.80, flock: 2, wave: 0 },
    { kind: 'plane', scale: 1.22, flock: 3, wave: 1 },
    { kind: 'plane', scale: 0.76, flock: 3, wave: 1 },
    { kind: 'jellyfish', scale: 1.16, flock: 4, wave: 1 },
    { kind: 'jellyfish', scale: 0.74, flock: 4, wave: 1 },
  ],
  // Page 8: Massive Walking Octopus (Floor Kraken) + Jellyfish + Mantas + Planes
  [
    { kind: 'octopus', scale: 1.0, flock: 0, wave: 0 },
    { kind: 'jellyfish', scale: 1.26, flock: 1, wave: 0 },
    { kind: 'jellyfish', scale: 0.86, flock: 1, wave: 0 },
    { kind: 'manta', scale: 1.24, flock: 2, wave: 0 },
    { kind: 'manta', scale: 0.76, flock: 2, wave: 0 },
    { kind: 'plane', scale: 1.18, flock: 3, wave: 1 },
    { kind: 'plane', scale: 0.78, flock: 3, wave: 1 },
    { kind: 'shuriken', scale: 1.14, flock: 4, wave: 1 },
    { kind: 'shuriken', scale: 0.78, flock: 4, wave: 1 },
  ],
  // Page 9: Humpback Whale (Overhead Swimmer) + Jellyfish Bloom + Cranes + Butterflies
  [
    { kind: 'whale', scale: 1.0, flock: 0, wave: 0 },
    { kind: 'jellyfish', scale: 1.28, flock: 1, wave: 0 },
    { kind: 'jellyfish', scale: 0.84, flock: 1, wave: 0 },
    { kind: 'crane', scale: 1.24, flock: 2, wave: 0 },
    { kind: 'crane', scale: 0.78, flock: 2, wave: 0 },
    { kind: 'butterfly', scale: 1.18, flock: 3, wave: 1 },
    { kind: 'butterfly', scale: 0.76, flock: 3, wave: 1 },
    { kind: 'dragonfly', scale: 1.12, flock: 4, wave: 1 },
    { kind: 'dragonfly', scale: 0.76, flock: 4, wave: 1 },
  ],
  // Page 10: Great Horned Owl (Swooping Flyer) + Bats + Cranes + Pterodactyls + Butterflies
  [
    { kind: 'owl', scale: 1.0, flock: 0, wave: 0 },
    { kind: 'bat', scale: 1.24, flock: 1, wave: 0 },
    { kind: 'bat', scale: 0.82, flock: 1, wave: 0 },
    { kind: 'crane', scale: 1.26, flock: 2, wave: 0 },
    { kind: 'crane', scale: 0.78, flock: 2, wave: 0 },
    { kind: 'pterodactyl', scale: 1.20, flock: 3, wave: 1 },
    { kind: 'pterodactyl', scale: 0.74, flock: 3, wave: 1 },
    { kind: 'butterfly', scale: 1.16, flock: 4, wave: 1 },
    { kind: 'butterfly', scale: 0.76, flock: 4, wave: 1 },
  ],
  // Page 11: Giant Sea Turtle (Gliding Flyer) + Mantas + Jellyfish + Dragonflies + Planes
  [
    { kind: 'turtle', scale: 1.0, flock: 0, wave: 0 },
    { kind: 'manta', scale: 1.28, flock: 1, wave: 0 },
    { kind: 'manta', scale: 0.82, flock: 1, wave: 0 },
    { kind: 'manta', scale: 0.62, flock: 1, wave: 0 },
    { kind: 'jellyfish', scale: 1.22, flock: 2, wave: 0 },
    { kind: 'jellyfish', scale: 0.78, flock: 2, wave: 0 },
    { kind: 'dragonfly', scale: 1.16, flock: 3, wave: 1 },
    { kind: 'dragonfly', scale: 0.76, flock: 3, wave: 1 },
    { kind: 'plane', scale: 1.16, flock: 4, wave: 1 },
  ],
];

function makeSpread(pageNum) {
  const heroIds = getAvailableHeroIds();
  const heroKind = heroIds[(pageNum - 1) % heroIds.length];
  if (pageNum <= SPREADS.length) {
    const matched = SPREADS.find(sp => sp[0]?.kind === heroKind);
    const src = matched ?? SPREADS[pageNum - 1];
    const spread = src.map(x => ({ ...x }));
    if (spread[0] && isHero(spread[0].kind) && !heroIds.includes(spread[0].kind)) {
      spread[0].kind = heroKind;
    }
    return spread;
  }
  const items = [];
  let flock = 0;
  items.push({ kind: heroKind, scale: isFloorWalkerHero(heroKind) ? 1.0 : rand(0.96, 1.05), flock: flock++, wave: 0 });
  if (heroKind === 'wolf') {
    const packFlock = flock++;
    for (let i = 0; i < 5; i++) {
      items.push({ kind: 'wolfPack', scale: 0.36, flock: packFlock, wave: 0, packIndex: i });
    }
  }
  const schoolCount = heroKind === 'wolf' ? 2 : (3 + (pageNum % 2));
  for (let s = 0; s < schoolCount; s++) {
    const kind = pick(SPECIES);
    const wave = s < 2 && heroKind !== 'wolf' ? 0 : 1;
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
    .sort((a, b) => (isHero(b.kind) ? 10 : isWolfPack(b.kind) ? 2 : b.scale) - (isHero(a.kind) ? 10 : isWolfPack(a.kind) ? 2 : a.scale));

  for (const it of sorted) {
    const r = isHero(it.kind)
      ? Math.min(PW * 0.132, PH * 0.185)
      : isWolfPack(it.kind)
        ? baseUnit * 0.86
        : baseUnit * (0.58 + 0.48 * it.scale);
    const anchor = flockCenter.get(it.flock);
    let best = null, bestAny = null;
    for (let tries = 0; tries < 180; tries++) {
      const pageSide = isHero(it.kind) ? -1 : (anchor ? Math.sign(anchor.x) : (it.flock % 2 === 0 ? -1 : 1)) * (tries > 120 ? -1 : 1);
      const xMin = pageSide < 0 ? -maxX + r : gutterHalf + r * 0.88;
      const xMax = pageSide < 0 ? -gutterHalf - r * 0.88 : maxX - r;
      if (xMin >= xMax) continue;
      let x, y;
      if (isFloorWalkerHero(it.kind) && tries < 90) {
        // Place floor-walking Heroes near the lower half of the left page so they step down naturally!
        x = rand(xMin, xMax);
        y = rand(-maxY + r, -PH * 0.04);
      } else if (anchor && tries < 110) {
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
      packIndex: it.packIndex ?? -1,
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
      // Build 5 spatial emitters: [0]=active Hero, [1..4]=nearest unpainted flyers/pack wolves
      const specs = [
        { f: 420, q: 1.2, lfoF: 3.2, peak: 0.032 }, // 0: Active Hero voice
        { f: 1450, q: 1.8, lfoF: 8.5, peak: 0.022 }, // 1: Wing flutter / pack A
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
    // Slot 0 tracks active GLB Hero (flyers, swimmers, & floor walkers)
    const hero = flyerList.find(f => isHero(f.kind) && (f.state === 'fly' || f.state === 'out' || f.state === 'hit' || f.state === 'return'));
    if (hero) {
      slots[0].holder.position.copy(hero.pos);
      if (hero.heroCfg?.floorWalker) slots[0].holder.position.y += 0.75;
      slots[0].filt.frequency.setTargetAtTime(hero.heroCfg?.audioFreq ?? 420, now, 0.12);
      slots[0].out.gain.setTargetAtTime(slots[0].peak, now, 0.08);
    } else {
      slots[0].out.gain.setTargetAtTime(0, now, 0.08);
    }

    // Slots 1..4 track up to 4 unpainted flyers / pack wolves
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
      if (isWolfPack(f.kind)) s.holder.position.y += 0.25;
      const targetFreq = isWolfPack(f.kind) ? 680 : f.kind === 'dragonfly' ? 3100 : f.kind === 'jellyfish' ? 1200 : f.kind === 'shuriken' ? 2400 : 1550;
      s.filt.frequency.setTargetAtTime(targetFreq, now, 0.1);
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

// Shortest signed angular difference a -> b in [-PI, PI]
function angleDiff(from, to) {
  let d = to - from;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function createFlyers({
  parent, PW, PH, floor, head, sketchbook,
  world = null, parentEntity = null, toWall = null, listener = null,
  onPeel = () => {}, onReturnLand = () => {}, onReturnTrail = () => {},
}) {
  const renderer = createPaperRenderer(parent, { world, parentEntity });
  const heroPool = createHeroPool(parent);
  const spatial = createSpatialPool(parent, listener);
  const list = [];
  const flocks = new Map();

  const _a = new Vector3(), _b = new Vector3(), _c = new Vector3(), _d = new Vector3();
  const _segPt = new Vector3(), _right = new Vector3(), _fwd = new Vector3();
  const _up = new Vector3(0, 1, 0), _mat = new Matrix4(), _rotMat = new Matrix4();
  const _q = new Quaternion(), _q2 = new Quaternion(), _scl = new Vector3(), _eul = new Euler();
  const _inv = new Matrix4(), _box = new Box3();

  // Real-room space, floor bounds & furniture tops from IWSDK SceneUnderstandingSystem (updated every 1.5 s)
  let roomScanT = 0;
  const room = {
    xMax: Math.max(1.85, PW * 0.85 + 0.75),
    zMax: 2.85,
    yCeil: 1.25,
    floorXMin: -1.80,
    floorXMax: 1.80,
    floorZMin: 1.30,
    floorZMax: 3.20,
    perches: [], // [{x, y, z}] real table/sofa/bed surfaces in wall coordinates
  };

  function scanRoom() {
    const hp = head();
    const fy = floor();
    room.xMax = Math.max(2.1, PW * 0.88 + 0.85);
    room.zMax = Math.max(2.9, hp.z + 1.55);
    room.yCeil = fy + 2.55;
    // Default floor prowling arena: 1.30 m .. 3.20 m out from wall, ±1.80 m laterally
    let fxMin = -Math.min(1.80, room.xMax);
    let fxMax = Math.min(1.80, room.xMax);
    let fzMin = 1.30;
    let fzMax = Math.min(3.20, Math.max(2.45, room.zMax));
    if (!world || !toWall) {
      room.floorXMin = fxMin; room.floorXMax = fxMax;
      room.floorZMin = fzMin; room.floorZMax = fzMax;
      return;
    }
    const sys = world.getSystem?.(SceneUnderstandingSystem);
    if (!sys) {
      room.floorXMin = fxMin; room.floorXMax = fxMax;
      room.floorZMin = fzMin; room.floorZMax = fzMax;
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
          if (cz > 0.35 && cz < 3.5 && topY > fy + 0.28 && topY < fy + 1.25) {
            perches.push({ x: cx, y: topY + 0.18, z: cz });
          }
        } else if (label.includes('wall') && _box.max.y > fy + 1.2) {
          // Respect detected room walls conservatively so walkers stay inside the real room
          const cx = (_box.min.x + _box.max.x) * 0.5;
          const cz = (_box.min.z + _box.max.z) * 0.5;
          if (Math.abs(cx) > 1.1 && cz > 0.8 && cz < 3.6) {
            if (cx < 0) fxMin = Math.max(fxMin, _box.max.x + 0.35);
            else fxMax = Math.min(fxMax, _box.min.x - 0.35);
          } else if (cz > 1.9 && cz < 3.8 && Math.abs(cx) < 1.5) {
            fzMax = Math.min(fzMax, _box.min.z - 0.35);
          }
        }
      } catch { /* stale XRMesh */ }
    }
    for (const pe of sys.queries?.planeEntities?.entities ?? []) {
      try {
        if (!pe.object3D) continue;
        const pl = pe.getValue(XRPlane, '_plane');
        if (pl?.orientation === 'horizontal') {
          _a.copy(pe.object3D.position);
          if (pe.object3D.parent) pe.object3D.parent.localToWorld(_a);
          _a.applyMatrix4(toWall);
          if (_a.y > fy + 1.8) {
            room.yCeil = Math.min(room.yCeil, _a.y - 0.14);
          } else if (Math.abs(_a.y - fy) < 0.25 && pl.polygon?.length >= 3) {
            // Clamp floor arena inside detected floor XRPlane polygon extents
            let pMinX = 99, pMaxX = -99, pMaxZ = -99;
            for (const pt of pl.polygon) {
              _b.set(pt.x, pt.y ?? 0, pt.z);
              pe.object3D.localToWorld(_b);
              _b.applyMatrix4(toWall);
              if (_b.x < pMinX) pMinX = _b.x;
              if (_b.x > pMaxX) pMaxX = _b.x;
              if (_b.z > pMaxZ) pMaxZ = _b.z;
            }
            if (pMaxX - pMinX > 1.6 && pMaxZ > 1.8) {
              fxMin = Math.max(fxMin, pMinX + 0.30);
              fxMax = Math.min(fxMax, pMaxX - 0.30);
              fzMax = Math.min(fzMax, pMaxZ - 0.30);
            }
          }
        }
      } catch { /* stale XRPlane */ }
    }
    // Guarantee a minimum comfortable floor prowling zone even in tiny rooms
    room.floorXMin = Math.min(-0.85, fxMin);
    room.floorXMax = Math.max(0.85, fxMax);
    room.floorZMin = fzMin;
    room.floorZMax = Math.max(2.10, fzMax);
    room.perches = perches;
  }

  // Clamp a floor position strictly to floorY, room bounds [1.3..3.2 m, ±1.8 m], and >= 0.90 m from player head XZ
  function clampFloorPos(p, hp, extraPersonal = 0) {
    const minR = FLOOR_PERSONAL_R + extraPersonal;
    p.x = Math.max(room.floorXMin, Math.min(room.floorXMax, p.x));
    p.z = Math.max(room.floorZMin, Math.min(room.floorZMax, p.z));
    const dx = p.x - hp.x;
    const dz = p.z - hp.z;
    const dSq = dx * dx + dz * dz;
    if (dSq < minR * minR) {
      const d = Math.sqrt(dSq);
      if (d < 1e-4) {
        p.x = hp.x + (p.x >= 0 ? minR : -minR);
        p.z = Math.max(room.floorZMin, hp.z + 0.35);
      } else {
        p.x = hp.x + (dx / d) * minR;
        p.z = hp.z + (dz / d) * minR;
      }
      // Re-clamp wall clearance & room walls; if pushing against wall/edge encroached on head, sidestep laterally
      p.x = Math.max(room.floorXMin, Math.min(room.floorXMax, p.x));
      p.z = Math.max(room.floorZMin, Math.min(room.floorZMax, p.z));
      const rx = p.x - hp.x, rz = p.z - hp.z;
      if (rx * rx + rz * rz < minR * minR) {
        const side = rx >= 0 ? 1 : -1;
        const rem = Math.sqrt(Math.max(0.01, minR * minR - rz * rz));
        p.x = Math.max(room.floorXMin, Math.min(room.floorXMax, hp.x + side * rem));
      }
    }
    p.y = floor();
    return p;
  }

  function pickFloorWaypoint(hp, prevPos, out, preferSide = 0) {
    const fy = floor();
    for (let tries = 0; tries < 24; tries++) {
      const side = preferSide !== 0 && tries < 10 ? preferSide : (Math.random() < 0.5 ? -1 : 1);
      const x = side < 0
        ? rand(room.floorXMin, Math.min(-0.25, room.floorXMax))
        : rand(Math.max(0.25, room.floorXMin), room.floorXMax);
      const z = rand(room.floorZMin + 0.08, room.floorZMax - 0.08);
      const dHead = Math.hypot(x - hp.x, z - hp.z);
      const dPrev = prevPos ? Math.hypot(x - prevPos.x, z - prevPos.z) : 9;
      if (dHead >= FLOOR_PERSONAL_R + 0.18 && dPrev >= 1.05) {
        return out.set(x, fy, z);
      }
    }
    return clampFloorPos(out.set(rand(room.floorXMin, room.floorXMax), fy, rand(room.floorZMin + 0.15, room.floorZMax - 0.15)), hp, 0.12);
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
    } else if (preset === 'highSoar') {
      // Royal Phoenix: radiant overhead arcs + dramatic mid-room dips
      minAlt = 1.22;
      maxAlt = Math.min(2.40, ceilH - 0.14);
      w = 0.45 * dir;
    }

    const minY = fy + minAlt;
    const maxY = Math.max(minY + 0.40, fy + maxAlt);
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
    const x = L.cx + Math.sin(a) * L.ax + Math.sin(a * 2.0 + 0.7) * 0.24;
    const z = L.cz + Math.sin(a * 0.5 + 0.5) * L.az + Math.cos(a * 1.5) * 0.22;
    let y;
    if (L.preset === 'eyeCruise') {
      y = L.cy + Math.sin(a * 1.2 + 0.3) * L.ay;
    } else if (L.preset === 'breach') {
      y = L.cy + Math.sin(a * 0.9 + 0.2) * L.ay * 0.88 + Math.cos(a * 1.8) * L.ay * 0.12;
    } else {
      y = L.cy + Math.sin(a * 1.5 + 0.3) * L.ay * 0.78 + Math.cos(a * 0.75) * L.ay * 0.22;
    }
    return safe(out.set(x, y, z), 0.14, L.minAlt ?? 1.15);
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
    heroPool.hideAll();
    scanRoom();
    wave1Released = false;
    pageAge = 0;

    const spec = makeSpread(pageNum);
    const slots = layoutPage(spec, PW, PH);
    sketchbook.setPage(slots, pageNum);
    const hp = head();
    const fy = floor();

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
      if (!isHero(lead.kind) && !isWolfPack(lead.kind)) {
        flocks.set(flockId, makeFlockState(flockId, lead.kind, startFrom));
      }
      const flockBaseDelay = lead.wave === 0
        ? (isHero(lead.kind) ? 0.85 : isWolfPack(lead.kind) ? 1.15 : (wave0Delay += rand(0.55, 0.85)))
        : 7.2 + flockId * 1.1; // Wave 1 waits calmly on the page until poked, 1 hit scored, or ~7s!

      members.forEach((slot, rank) => {
        const isGlbHero = isHero(slot.kind);
        const isPack = isWolfPack(slot.kind);
        const heroCfg = isGlbHero ? getHeroConfig(slot.kind) : null;
        const isFloorWalker = Boolean(heroCfg?.floorWalker);
        if (isGlbHero) heroPool.ensureLoaded(slot.kind);
        else if (isPack) heroPool.ensureLoaded('wolf');

        const slotPos = new Vector3(slot.x, slot.y, 0.014);
        // Floor walkers peel out near the bottom edge of the antique storybook
        const from = isFloorWalker
          ? new Vector3(slot.x, Math.min(slot.y, -PH * 0.22), 0.03)
          : slotPos.clone();
        const peelAt = flockBaseDelay + rank * (isPack ? 0.14 : 0.18);
        const off = FORMATION_OFFSETS[rank % FORMATION_OFFSETS.length];

        // Compute initial floor spawn destination & prowling target for floor walkers & pack wolves
        const walkSpawnSpot = new Vector3();
        const walkTarget = new Vector3();
        if (isFloorWalker || isPack) {
          const pIdx = slot.packIndex >= 0 ? slot.packIndex : rank;
          const packOff = isPack ? WOLF_PACK_OFFSETS[pIdx % WOLF_PACK_OFFSETS.length] : [0, 0];
          const sx = isPack
            ? Math.max(room.floorXMin + 0.15, Math.min(room.floorXMax - 0.15, packOff[0] * 0.95))
            : Math.max(room.floorXMin + 0.2, Math.min(room.floorXMax - 0.2, slot.x * 1.1));
          const sz = isPack
            ? Math.max(room.floorZMin + 0.12, Math.min(room.floorZMax - 0.15, 1.75 + packOff[1] * 0.55))
            : Math.max(room.floorZMin + 0.12, 1.55);
          clampFloorPos(walkSpawnSpot.set(sx, fy, sz), hp, isFloorWalker ? 0.10 : 0.05);
          pickFloorWaypoint(hp, walkSpawnSpot, walkTarget, sx >= 0 ? -1 : 1);
        }

        const f = {
          slot,
          kind: slot.kind,
          heroCfg,
          isFloorWalker,
          isPack,
          packIndex: slot.packIndex >= 0 ? slot.packIndex : rank,
          scale: slot.scale,
          flockId,
          rank,
          formOffset: new Vector3(off[0], off[1], off[2]).multiplyScalar(0.85 + 0.25 * lead.scale),
          orbit: isGlbHero && !isFloorWalker ? makeHeroOrbit(heroCfg) : null,
          tilt: rand(0.18, 0.36) * (rank % 2 ? -1 : 1),
          angle: rand(0, Math.PI * 2),
          phase: rand(0, Math.PI * 2),
          state: 'wait',
          t: -peelAt,
          from,
          slotPos,
          pos: from.clone(),
          prevPos: from.clone(),
          vel: new Vector3(0, 0, 0.6),
          quat: new Quaternion(),
          hitRadius: isPack
            ? 0.28
            : (BASE_RADIUS[slot.kind] ?? 0.11) * (0.72 + 0.32 * slot.scale) + 0.02,
          // Floor-walking navigation state
          walkSpawnSpot,
          walkTarget,
          walkHeading: 0,
          walkDir: Math.random() < 0.5 ? -1 : 1,
          walkRetargetT: rand(3.6, 5.4),
          walkVictoryYaw0: 0,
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
          hitPulseDur: 0.42,
          hitPulse: 0,
          hitRollT: 0,
          hitSurgeT: 0,
          turnRate: 0,
          pitchRate: 0,
          prevHeading: 0,
          prevPitch: 0,
          wingWakeT: 0,
          rollBank: 0,
        };
        list.push(f);
      });
    }
    return slots;
  }

  // Compute species-specific swimming/flying motion around its school's formation anchor!
  function sampleSchoolMember(f, time, out) {
    const fl = flocks.get(f.flockId);
    if (!fl) return safe(out.copy(f.pos));

    _fwd.copy(fl.vel);
    if (_fwd.lengthSq() < 1e-4) _fwd.set(0, 0, 1); else _fwd.normalize();
    _right.crossVectors(_fwd, _up);
    if (_right.lengthSq() < 1e-4) _right.set(1, 0, 0); else _right.normalize();

    out.copy(fl.pos)
      .addScaledVector(_right, f.formOffset.x)
      .addScaledVector(_up, f.formOffset.y)
      .addScaledVector(_fwd, -f.formOffset.z);

    const ph = f.phase - f.rank * 0.55;
    if (f.kind === 'jellyfish') {
      const cyc = (time * 0.46 + ph * 0.16 + 10) % 1;
      const rise = cyc < 0.32 ? Math.sin((cyc / 0.32) * Math.PI * 0.5) : 1 - Math.pow((cyc - 0.32) / 0.68, 1.35);
      out.y += -0.14 + rise * 0.30;
      out.x += Math.sin(time * 1.1 + ph) * 0.05;
    } else if (f.kind === 'manta') {
      out.y += Math.sin(time * 1.6 + ph) * 0.08;
      out.x += Math.cos(time * 0.9 + ph) * 0.06;
    } else if (f.kind === 'butterfly') {
      out.x += Math.sin(time * 2.8 + ph) * 0.11;
      out.y += Math.sin(time * 3.6 + ph * 1.3) * 0.09;
      out.z += Math.cos(time * 2.2 + ph) * 0.08;
    } else if (f.kind === 'bat') {
      out.y += Math.cos(time * 2.3 + ph) * 0.22;
    } else if (f.kind === 'plane' || f.kind === 'shuriken') {
      out.y += Math.sin(time * 1.9 + ph) * 0.07;
    } else if (f.kind === 'crane' || f.kind === 'pterodactyl') {
      out.y += Math.sin(time * 1.4 + ph) * 0.06;
    }
    return safe(out);
  }

  // Smooth floor prowling steering for towering Floor-Walker Heroes (never sideways moonwalking,
  // circles menacingly around player's 0.90 m personal-space bubble, clamped to real floor bounds)
  function stepFloorWalker(f, dt, hp) {
    const cfg = f.heroCfg ?? getHeroConfig(f.kind);
    f.walkRetargetT -= dt;
    const toX = f.walkTarget.x - f.pos.x;
    const toZ = f.walkTarget.z - f.pos.z;
    const dist = Math.hypot(toX, toZ);
    if (dist < 0.45 || f.walkRetargetT <= 0) {
      const nextSide = f.pos.x >= 0 ? -1 : 1;
      pickFloorWaypoint(hp, f.pos, f.walkTarget, nextSide);
      f.walkRetargetT = rand(3.8, 5.8);
    }

    // Desired direction toward waypoint
    let steerX = dist > 1e-3 ? toX / dist : Math.sin(f.walkHeading);
    let steerZ = dist > 1e-3 ? toZ / dist : Math.cos(f.walkHeading);

    // Smooth personal-space circling around player.head XZ (0.90 m hard bubble, 1.38 m smooth circle zone)
    const px = f.pos.x - hp.x;
    const pz = f.pos.z - hp.z;
    const pDist = Math.hypot(px, pz);
    if (pDist < 1.38 && pDist > 1e-4) {
      const nx = px / pDist, nz = pz / pDist;
      const tx = -nz * f.walkDir, tz = nx * f.walkDir; // tangential circling around player!
      const w = clamp01((1.38 - pDist) / (1.38 - FLOOR_PERSONAL_R));
      steerX += tx * (1.25 * w) + nx * (1.65 * w * w);
      steerZ += tz * (1.25 * w) + nz * (1.65 * w * w);
    }

    // Soft wall-edge repulsion so giants turn gracefully before reaching the wall or room limits
    if (f.pos.z < room.floorZMin + 0.25) steerZ += 1.4;
    if (f.pos.z > room.floorZMax - 0.25) steerZ -= 1.4;
    if (f.pos.x < room.floorXMin + 0.25) steerX += 1.4;
    if (f.pos.x > room.floorXMax - 0.25) steerX -= 1.4;

    const targetYaw = Math.atan2(steerX, steerZ);
    const diff = angleDiff(f.walkHeading, targetYaw);
    const maxTurn = (f.kind === 'wolf' ? 3.4 : 2.2) * dt;
    const stepYaw = Math.max(-maxTurn, Math.min(maxTurn, diff * Math.min(1, dt * 4.2)));
    f.walkHeading += stepYaw;
    const safeDt = Math.max(dt, 1e-4);
    f.turnRate += (Math.max(-1.4, Math.min(1.4, stepYaw / safeDt)) - f.turnRate) * Math.min(1, dt * 8);
    f.pitchRate = 0;

    // Move strictly forward along +Z facing heading (slow down slightly on sharp turns)
    const turnSlow = 0.55 + 0.45 * Math.max(0, Math.cos(diff));
    const speed = (cfg.walkSpeed ?? 0.72) * turnSlow * (1 + f.hitPulse * 0.25);
    f.pos.x += Math.sin(f.walkHeading) * speed * dt;
    f.pos.z += Math.cos(f.walkHeading) * speed * dt;
    clampFloorPos(f.pos, hp, 0);
  }

  // Playful floor loping for the 5 small Timber Wolf Pack runners around the Alpha Wolf
  function stepWolfPackRunner(f, dt, time, hp, alpha, packPeers) {
    const off = WOLF_PACK_OFFSETS[f.packIndex % WOLF_PACK_OFFSETS.length];
    let goalX, goalZ;
    if (alpha && (alpha.state === 'fly' || alpha.state === 'out' || alpha.state === 'hit')) {
      const ca = Math.cos(alpha.walkHeading), sa = Math.sin(alpha.walkHeading);
      const weaveX = Math.sin(time * 2.1 + f.phase) * 0.28;
      const weaveZ = Math.cos(time * 1.7 + f.phase) * 0.24;
      const lx = off[0] + weaveX;
      const lz = off[1] + weaveZ;
      goalX = alpha.pos.x + ca * lx + sa * lz;
      goalZ = alpha.pos.z - sa * lx + ca * lz;
    } else {
      // Alpha returned to book — pack lopes playfully in a room-wide figure-eight!
      const ang = time * 0.65 * f.walkDir + f.packIndex * 1.25;
      goalX = Math.sin(ang) * Math.min(1.45, room.floorXMax * 0.85);
      goalZ = (room.floorZMin + room.floorZMax) * 0.5 + Math.sin(ang * 2.0) * 0.55;
    }

    let steerX = goalX - f.pos.x;
    let steerZ = goalZ - f.pos.z;
    const gDist = Math.hypot(steerX, steerZ);
    if (gDist > 1e-3) { steerX /= gDist; steerZ /= gDist; }

    // Light pack-to-pack separation steering so the 5 wolves fan out cleanly
    for (const peer of packPeers) {
      if (peer === f) continue;
      const dx = f.pos.x - peer.pos.x;
      const dz = f.pos.z - peer.pos.z;
      const dSq = dx * dx + dz * dz;
      if (dSq > 1e-4 && dSq < 0.62 * 0.62) {
        const d = Math.sqrt(dSq);
        const push = (0.62 - d) / 0.62;
        steerX += (dx / d) * push * 1.65;
        steerZ += (dz / d) * push * 1.65;
      }
    }
    // Keep clear of Alpha Wolf body
    if (alpha && (alpha.state === 'fly' || alpha.state === 'hit')) {
      const dx = f.pos.x - alpha.pos.x;
      const dz = f.pos.z - alpha.pos.z;
      const dSq = dx * dx + dz * dz;
      if (dSq > 1e-4 && dSq < 0.72 * 0.72) {
        const d = Math.sqrt(dSq);
        steerX += (dx / d) * ((0.72 - d) / 0.72) * 1.8;
        steerZ += (dz / d) * ((0.72 - d) / 0.72) * 1.8;
      }
    }
    // Personal-space circling around player head XZ
    const px = f.pos.x - hp.x, pz = f.pos.z - hp.z;
    const pDist = Math.hypot(px, pz);
    if (pDist < 1.25 && pDist > 1e-4) {
      const nx = px / pDist, nz = pz / pDist;
      const w = clamp01((1.25 - pDist) / (1.25 - FLOOR_PERSONAL_R));
      steerX += (-nz * f.walkDir) * w + nx * (1.6 * w * w);
      steerZ += (nx * f.walkDir) * w + nz * (1.6 * w * w);
    }

    const targetYaw = Math.atan2(steerX, steerZ);
    const diff = angleDiff(f.walkHeading, targetYaw);
    const maxTurn = 4.6 * dt;
    f.walkHeading += Math.max(-maxTurn, Math.min(maxTurn, diff * Math.min(1, dt * 6.0)));

    const lopeSpeed = Math.min(1.58, 0.92 + Math.min(0.66, gDist * 0.65));
    f.pos.x += Math.sin(f.walkHeading) * lopeSpeed * dt;
    f.pos.z += Math.cos(f.walkHeading) * lopeSpeed * dt;
    clampFloorPos(f.pos, hp, 0);
  }

  function paintGlbHero(f, hitZone, color, rainbow, contactPos) {
    const cfg = f.heroCfg ?? getHeroConfig(f.kind);
    const { zoneOrigins, rotQ } = heroPool.getBounds(f.kind);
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
    f.slot.sectionColors[zone] = color;
    f.zoneTint[zone] = color;
    f.zoneRainbow[zone] = rainbow ? 1 : 0;
    f.zoneReveal[zone] = Math.max(f.zoneReveal[zone], 0.02);
    f.zoneHitPos[zone].copy(cascaded ? zoneOrigins[zone] : localHit);

    if (zone === 0) {
      f.paintColor = color;
      f.accentColor = accentColorFor(color);
      f.rainbow = rainbow;
    }

    if (cfg.floorWalker) {
      // Snappy 380 ms startled hop/recoil + rapid leg-flurry + +8% elastic swell + chunky paint droplets
      f.hitPulseDur = 0.38;
      f.hitPulseT = 0.38;
      f.hitPulse = 1.0;
      f.hitRollT = 0;
      f.hitSurgeT = 0;
    } else {
      // 420 ms elastic swell, 2.2x animation burst & barrel-roll (flyers) or swim-surge (swimmers)
      f.hitPulseDur = 0.42;
      f.hitPulseT = 0.42;
      f.hitPulse = 1.0;
      if (cfg.rig === 'swim') {
        f.hitSurgeT = 0.42;
        f.hitRollT = 0;
      } else {
        f.hitRollT = 0.42;
        f.hitSurgeT = 0;
      }
    }

    if (onReturnTrail) {
      const origin = contactPos ?? _c.set(f.pos.x, f.pos.y + (cfg.floorWalker ? 0.85 : 0), f.pos.z);
      const dropCount = cfg.floorWalker ? 5 : 3;
      for (let d = 0; d < dropCount; d++) {
        _b.set(
          origin.x + rand(-0.10, 0.10),
          origin.y + rand(-0.08, 0.12),
          origin.z + rand(-0.10, 0.10),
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
      f.walkVictoryYaw0 = f.walkHeading;
      f.slot.colors = f.slot.sectionColors.slice();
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
        const { hitSpheres, rotQ } = heroPool.getBounds(f.kind);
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
      } else if (f.isPack) {
        // Running small pack wolf: center at mid-body height above floorY
        _a.set(f.pos.x, f.pos.y + 0.19, f.pos.z);
        const thresh = f.hitRadius + r;
        const dSq = closestPointOnSeg(a, p1, _a, _segPt);
        if (dSq < thresh * thresh && dSq < bdSq) {
          bdSq = dSq;
          best = { f, segIdx: -1, pos: _a.clone(), contact: _segPt.clone() };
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
      if (isHero(f.kind)) {
        const cfg = f.heroCfg ?? getHeroConfig(f.kind);
        const { hitSpheres, rotQ } = heroPool.getBounds(f.kind);
        const s = f.scale * cfg.scale;
        _scl.setScalar(s);
        _q.copy(f.quat).multiply(rotQ);
        _mat.compose(f.pos, _q, _scl);
        for (const sp of hitSpheres) {
          if (f.sectionPainted[sp.zone]) continue;
          out.push({ pos: sp.pos.clone().applyMatrix4(_mat), vel: f.vel, r: sp.r * s });
        }
      } else if (f.isPack) {
        out.push({ pos: new Vector3(f.pos.x, f.pos.y + 0.19, f.pos.z), vel: f.vel, r: f.hitRadius });
      } else {
        out.push({ pos: f.pos, vel: f.vel, r: f.hitRadius });
      }
    }
    return out;
  }

  function paint(hit, color, rainbow, pushVel, contactPos) {
    const { f, segIdx } = hit;
    if (isHero(f.kind)) {
      const res = paintGlbHero(f, segIdx, color, rainbow, contactPos);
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

    if (f.isPack) {
      // 1-hit Timber Wolf Pack capture: watercolour wash (preserving black eyes) + joyful yip-hop spin!
      _scl.setScalar(f.scale);
      _mat.compose(f.pos, f.quat, _scl);
      _inv.copy(_mat).invert();
      f.hitLocal.copy(contactPos ?? _a.set(f.pos.x, f.pos.y + 0.19, f.pos.z)).applyMatrix4(_inv);
      f.hitPulseDur = 0.48;
      f.hitPulseT = 0.48;
      f.hitPulse = 1.0;
      f.walkVictoryYaw0 = f.walkHeading;
      f.state = 'hit';
      f.t = 0;
      // Joyful playful wolf-pup yip chirp!
      sfx.tone({ type: 'triangle', f: 560, f2: 920, a: 0.004, d: 0.13, peak: 0.09 });
      sfx.tone({ type: 'triangle', f: 780, f2: 1180, at: 0.075, a: 0.004, d: 0.14, peak: 0.07 });
      return { pos: hit.pos.clone(), dragon: false, newlyPainted: true, allDone: true };
    }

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
        const dest = f.slotPos ?? f.from;
        f.retMid.copy(f.pos).lerp(dest, 0.5).add(_c.set(rand(-0.25, 0.25), f.isFloorWalker || f.isPack ? 0.72 : rand(0.16, 0.34), 0.25));
        f.retDur = isHero(f.kind) ? 1.65 : 1.15;
        f.uncoloredRecall = true;
      }
    }
  }

  const packRenderList = [];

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
    const openHand = hands.find(h => h.shape && h.shape.curl < 0.25 && h.z > 0.35 && (h.speed ?? 0) < 0.45);
    let activeHeroId = null;
    packRenderList.length = 0;

    // Cache Alpha Wolf & active pack peers for Wolf Pack formation/separation steering
    const alphaWolf = list.find(x => x.kind === 'wolf' && x.state !== 'done');
    const packPeers = list.filter(x => x.isPack && (x.state === 'fly' || x.state === 'out'));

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
          if (f.isFloorWalker || f.isPack) {
            f.walkHeading = Math.atan2(f.walkSpawnSpot.x - f.from.x, Math.max(0.2, f.walkSpawnSpot.z - f.from.z));
          }
        }
        continue;
      }

      f.prevPos.copy(f.pos);
      const isGlbHero = isHero(f.kind);
      const heroCfg = isGlbHero ? (f.heroCfg ?? getHeroConfig(f.kind)) : null;
      const heroBaseScale = isGlbHero ? f.scale * heroCfg.scale : f.scale;
      let renderScale = heroBaseScale;

      if (f.state === 'out') {
        if (f.isFloorWalker) {
          // Peel near bottom edge of book at 0.15x, hop/step down onto floorY, grow ease-out to 1.0x over 1.1 s
          const dur = 1.10;
          const k = clamp01(f.t / dur);
          const eOut = 1 - Math.pow(1 - k, 2.4);
          clampFloorPos(f.walkSpawnSpot, hp, 0.08);
          f.pos.x = f.from.x + (f.walkSpawnSpot.x - f.from.x) * eOut;
          f.pos.z = f.from.z + (f.walkSpawnSpot.z - f.from.z) * eOut;
          f.pos.y = Math.max(fy, f.from.y + (fy - f.from.y) * eOut + Math.sin(k * Math.PI) * 0.24);
          renderScale = heroBaseScale * (0.15 + 0.85 * eOut);
          f.walkHeading = Math.atan2(f.walkSpawnSpot.x - f.from.x, Math.max(0.2, f.walkSpawnSpot.z - f.from.z));
          _q.setFromAxisAngle(_up, f.walkHeading);
          f.quat.slerp(_q, Math.min(1, dt * 10));
          if (k >= 1) {
            f.pos.y = fy;
            f.state = 'fly';
            f.t = 0;
            // Subtle heavy floor landing thump sound!
            sfx.tone({ type: 'sine', f: f.kind === 'wolf' ? 125 : 88, f2: 34, a: 0.004, d: 0.22, peak: f.kind === 'wolf' ? 0.12 : 0.18 });
            sfx.noise({ type: 'lowpass', f: 340, f2: 90, q: 0.8, a: 0.003, d: 0.14, peak: 0.10 });
          }
        } else if (f.isPack) {
          // Pack wolf hops cheerfully down from the book onto floorY over 0.92 s
          const dur = 0.92;
          const k = clamp01(f.t / dur);
          const eOut = 1 - Math.pow(1 - k, 2.2);
          clampFloorPos(f.walkSpawnSpot, hp, 0.02);
          f.pos.x = f.from.x + (f.walkSpawnSpot.x - f.from.x) * eOut;
          f.pos.z = f.from.z + (f.walkSpawnSpot.z - f.from.z) * eOut;
          f.pos.y = Math.max(fy, f.from.y + (fy - f.from.y) * eOut + Math.sin(k * Math.PI) * 0.22);
          renderScale = f.scale * (0.20 + 0.80 * eOut);
          f.walkHeading = Math.atan2(f.walkSpawnSpot.x - f.from.x, Math.max(0.2, f.walkSpawnSpot.z - f.from.z));
          _q.setFromAxisAngle(_up, f.walkHeading);
          f.quat.slerp(_q, Math.min(1, dt * 12));
          if (k >= 1) {
            f.pos.y = fy;
            f.state = 'fly';
            f.t = 0;
          }
        } else {
          const dur = isGlbHero ? 1.00 : 0.95;
          const k = clamp01(f.t / dur);
          const e = k * k * (3 - 2 * k);
          if (isGlbHero) {
            f.angle += f.orbit.w * dt;
            sampleHeroOrbit(f, _a);
            f.pos.lerpVectors(f.from, _a, e);
            const unfurl = 1 - Math.pow(1 - k, 2.2);
            renderScale = heroBaseScale * (0.15 + 0.85 * unfurl);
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
        }
      } else if (f.state === 'fly') {
        if (f.isFloorWalker) {
          stepFloorWalker(f, dt, hp);
        } else if (f.isPack) {
          stepWolfPackRunner(f, dt, time, hp, alphaWolf, packPeers);
        } else if (isGlbHero) {
          const surge = f.hitSurgeT > 0 ? Math.sin((f.hitSurgeT / 0.42) * Math.PI) : 0;
          f.angle += f.orbit.w * dt * (1 + surge * 1.15);
          sampleHeroOrbit(f, f.pos);
        } else if (f.kind === 'dragonfly') {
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
          if (openHand && (f.kind === 'butterfly' || f.kind === 'jellyfish')) {
            _b.set(openHand.shape.palm.x, openHand.shape.palm.y + 0.12, openHand.shape.palm.z);
            if (f.pos.distanceTo(_b) < 1.1) f.pos.lerp(_b, dt * 0.55);
          }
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
        if (f.dodgeT > 0 && !f.isFloorWalker && !f.isPack) {
          f.dodgeT = Math.max(0, f.dodgeT - dt);
          f.pos.addScaledVector(f.dodgeVel, f.dodgeT * 0.45);
          safe(f.pos);
        }
      } else if (f.state === 'hit') {
        if (f.isFloorWalker) {
          // 1.65 s celebratory floor victory animation (happy stomp/spin/rearing flourish + paint petals!)
          const vk = clamp01(f.t / f.dragonShimmer);
          const hop = Math.abs(Math.sin(f.t * Math.PI * 2.8)) * 0.22;
          f.pos.y = fy + hop;
          const spinEase = vk * vk * (3 - 2 * vk);
          f.walkHeading = f.walkVictoryYaw0 + spinEase * Math.PI * 2 * f.retRollDir;
          const rearPitch = -Math.sin(vk * Math.PI) * 0.22;
          _eul.set(rearPitch, f.walkHeading, Math.sin(f.t * Math.PI * 5.6) * 0.08, 'YXZ');
          f.quat.setFromEuler(_eul);
          if ((f.trailTimer += dt) > 0.038) {
            f.trailTimer = 0;
            const secCol = f.slot.sectionColors?.[Math.floor(rand(0, HERO_SECTIONS))] ?? f.paintColor;
            _a.set(f.pos.x + rand(-0.35, 0.35), f.pos.y + rand(0.55, 1.35), f.pos.z + rand(-0.35, 0.35));
            onReturnTrail(_a, _c.set(rand(-0.6, 0.6), 1.1, rand(-0.6, 0.6)), secCol, f.rainbow);
          }
          if (f.t >= f.dragonShimmer) {
            f.pos.y = fy;
            f.state = 'return';
            f.t = 0;
            f.retFrom.copy(f.pos);
            const dest = f.slotPos ?? f.from;
            f.retMid.copy(f.pos).lerp(dest, 0.48).add(_c.set(0, 1.05, 0.35));
            f.retDur = 1.50;
          }
        } else if (f.isPack) {
          // Joyful yip-hop spin on floorY before bounding back into the antique book!
          const dur = 0.72;
          const k = clamp01(f.t / dur);
          f.spread = Math.min(1.0, f.spread + dt / 0.36);
          f.pos.y = fy + Math.sin(k * Math.PI) * 0.44;
          const spinEase = k * k * (3 - 2 * k);
          f.walkHeading = f.walkVictoryYaw0 + spinEase * Math.PI * 2 * f.retRollDir;
          _eul.set(-Math.sin(k * Math.PI) * 0.24, f.walkHeading, 0, 'YXZ');
          f.quat.setFromEuler(_eul);
          if ((f.trailTimer += dt) > 0.036) {
            f.trailTimer = 0;
            _a.set(f.pos.x, f.pos.y + 0.22, f.pos.z);
            onReturnTrail(_a, _c.set(rand(-0.4, 0.4), 0.7, rand(-0.4, 0.4)), f.paintColor, f.rainbow);
          }
          if (k >= 1) {
            f.spread = 1.0;
            f.state = 'return';
            f.t = 0;
            f.retFrom.copy(f.pos);
            const dest = f.slotPos ?? f.from;
            f.retMid.copy(f.pos).lerp(dest, 0.48).add(_c.set(f.retRollDir * rand(0.18, 0.36), 0.75, 0.28));
            f.retDur = 1.08;
          }
        } else if (isGlbHero) {
          // 1.65 s celebratory victory swirl shedding colourful petals before shrinking back to the antique book!
          f.angle += f.orbit.w * dt * 1.40;
          sampleHeroOrbit(f, f.pos);
          if ((f.trailTimer += dt) > 0.040) {
            f.trailTimer = 0;
            const secCol = f.slot.sectionColors?.[Math.floor(rand(0, HERO_SECTIONS))] ?? f.paintColor;
            onReturnTrail(f.pos, f.vel, secCol, f.rainbow);
          }
          if (f.t >= f.dragonShimmer) {
            f.state = 'return';
            f.t = 0;
            f.retFrom.copy(f.pos);
            f.retMid.copy(f.pos).lerp(f.from, 0.48).add(_c.set(0, 0.38, 0.45));
            f.retDur = 1.65;
          }
        } else {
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
        f.flash = Math.max(0, f.flash - dt * 4.0);
        const dest = f.slotPos ?? f.from;
        const k = clamp01(f.t / f.retDur);
        const e = k * k * (3 - 2 * k);
        const u = 1 - e;
        f.pos.set(
          u * u * f.retFrom.x + 2 * u * e * f.retMid.x + e * e * dest.x,
          u * u * f.retFrom.y + 2 * u * e * f.retMid.y + e * e * dest.y,
          u * u * f.retFrom.z + 2 * u * e * f.retMid.z + e * e * dest.z,
        );
        if (!f.uncoloredRecall) {
          if (!f.isFloorWalker && !f.isPack) {
            const spiralEnv = Math.sin(k * Math.PI) * (isGlbHero ? 0.095 : 0.085);
            const spA = k * Math.PI * (isGlbHero ? 3.0 : 4.0) * f.retRollDir;
            f.pos.x += Math.cos(spA) * spiralEnv;
            f.pos.y += Math.sin(spA) * spiralEnv;
          }
          if ((f.trailTimer += dt) > (isGlbHero ? 0.035 : 0.028)) {
            f.trailTimer = 0;
            const trCol = isGlbHero
              ? (f.slot.sectionColors?.[Math.floor(rand(0, HERO_SECTIONS))] ?? f.paintColor)
              : f.paintColor;
            onReturnTrail(f.pos, f.vel, trCol, f.rainbow);
          }
        }

        if (f.isFloorWalker) {
          // Graceful arc leap back to the antique book shrinking cleanly to 0.15x
          renderScale = heroBaseScale * (1 - 0.85 * clamp01((k - 0.18) / 0.82));
        } else if (f.isPack) {
          renderScale = f.scale * (1 - 0.72 * clamp01((k - 0.35) / 0.65));
        } else if (isGlbHero) {
          renderScale = heroBaseScale * (1 - 0.85 * clamp01((k - 0.45) / 0.55));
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

      // Velocity & orientation (-z forward for instanced paper origami, +z forward for GLB Heroes & Wolf Pack)
      if (dt > 0) f.vel.subVectors(f.pos, f.prevPos).divideScalar(dt);
      if (f.isFloorWalker || f.isPack) {
        if (f.state === 'fly') {
          // Upright yaw-aligned forward stride (plus subtle stride sway on heavy biped/stilt walkers)
          const strideRoll = f.kind === 'trex' || f.kind === 'mantis' ? Math.sin(f.animPhase) * 0.032 : 0;
          _eul.set(0, f.walkHeading, strideRoll, 'YXZ');
          _q.setFromEuler(_eul);
          f.quat.slerp(_q, Math.min(1, dt * 10));
        } else if (f.state === 'return' && f.vel.lengthSq() > 1e-4) {
          // Graceful leaping pitch along the return arc toward the antique book
          const yaw = Math.atan2(f.vel.x, f.vel.z);
          const horiz = Math.hypot(f.vel.x, f.vel.z) + 1e-4;
          const leapPitch = Math.max(-0.55, Math.min(0.55, -Math.atan2(f.vel.y, horiz) * 0.65));
          _eul.set(leapPitch, yaw, 0, 'YXZ');
          _q.setFromEuler(_eul);
          f.quat.slerp(_q, Math.min(1, dt * 8));
        }
      } else if (f.state !== 'knock') {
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
              : Math.max(-0.70, Math.min(0.70, -f.vel.x * 0.40 - f.turnRate * 0.34));
            f.rollBank += (targetBank - f.rollBank) * Math.min(1, dt * 5);

            let hitRoll = 0;
            if (f.hitRollT > 0) {
              f.hitRollT = Math.max(0, f.hitRollT - dt);
              const rk = 1 - f.hitRollT / 0.42;
              hitRoll = Math.sin(rk * Math.PI) * Math.PI * 0.65;
            }
            if (f.hitSurgeT > 0) {
              f.hitSurgeT = Math.max(0, f.hitSurgeT - dt);
              const sk = 1 - f.hitSurgeT / 0.42;
              hitRoll += Math.sin(sk * Math.PI * 2) * 0.32 * f.retRollDir;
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

      // Push GLB Hero mesh / Instanced Wolf Pack / instanced origami + grounded floor contact shadow!
      if (isGlbHero) {
        for (let z = 0; z < 4; z++) {
          if (f.sectionPainted[z] && f.zoneReveal[z] < 1) {
            f.zoneReveal[z] = Math.min(1, f.zoneReveal[z] + dt / 0.55);
          }
        }
        f.wakeAmount += (f.sectionsHit / 4 - f.wakeAmount) * Math.min(1, dt * 4);
        f.hitPulseT = Math.max(0, f.hitPulseT - dt);
        const pulseDur = f.hitPulseDur || 0.42;
        f.hitPulse = f.hitPulseT > 0 ? Math.sin((f.hitPulseT / pulseDur) * Math.PI) : 0;
        const baseHz = heroCfg.flapHz ?? 1.35;
        const flurryBoost = f.isFloorWalker ? 1.45 : 1.2;
        const beatHz = (baseHz + 0.22 * f.wakeAmount + (f.state === 'hit' ? 0.45 : 0)) * (1 + f.hitPulse * flurryBoost);
        f.animPhase += dt * Math.PI * 2 * beatHz;

        heroPool.sync(f.kind, {
          visible: renderScale > 0.01,
          pos: f.pos,
          quat: f.quat,
          scale: renderScale,
          time,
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
        activeHeroId = renderScale > 0.01 ? f.kind : activeHeroId;
        if (renderScale > 0.01) {
          const shadowYaw = f.isFloorWalker ? f.walkHeading + Math.PI * 0.5 : 0;
          renderer.pushShadow(f.pos.x, fy, f.pos.z, heroCfg.shadowR * (renderScale / heroCfg.scale), Math.max(0, f.pos.y - fy), shadowYaw);
        }

        // Paint motes shedding once >= 1 zone is painted
        if (onReturnTrail && f.sectionsHit >= 1 && renderScale > 0.25) {
          const interval = f.state === 'hit' ? 0.055 : Math.max(0.08, 0.22 - f.sectionsHit * 0.035);
          f.wingWakeT += dt;
          if (f.wingWakeT >= interval) {
            f.wingWakeT = 0;
            const { bboxMin, bboxMax } = heroPool.getBounds(f.kind);
            const wingColor = f.zoneTint[1] !== 0xffffff ? f.zoneTint[1] : f.paintColor;
            const tailColor = f.zoneTint[3] !== 0xffffff ? f.zoneTint[3] : f.paintColor;
            const wingRb = !!(f.zoneRainbow[1] || f.rainbow);
            const tailRb = !!(f.zoneRainbow[3] || f.rainbow);
            const midY = f.isFloorWalker ? (bboxMin.y + bboxMax.y) * 0.52 : 0.04;
            const sideX = Math.random() < 0.5 ? bboxMin.x * 0.85 : bboxMax.x * 0.85;
            _a.set(sideX * renderScale, midY * renderScale, 0).applyQuaternion(f.quat).add(f.pos);
            onReturnTrail(_a, f.vel, wingColor, wingRb);
            _a.set(0, midY * 0.7 * renderScale, bboxMin.z * 0.88 * renderScale).applyQuaternion(f.quat).add(f.pos);
            onReturnTrail(_a, f.vel, tailColor, tailRb);
          }
        }
      } else if (f.isPack) {
        f.hitPulseT = Math.max(0, f.hitPulseT - dt);
        const pulseDur = f.hitPulseDur || 0.48;
        f.hitPulse = f.hitPulseT > 0 ? Math.sin((f.hitPulseT / pulseDur) * Math.PI) : 0;
        const packHz = (f.state === 'hit' ? 3.2 : 2.35) * (1 + f.hitPulse * 0.65);
        f.animPhase += dt * Math.PI * 2 * packHz;
        if (renderScale > 0.01) {
          packRenderList.push({
            pos: f.pos,
            quat: f.quat,
            scale: renderScale,
            animPhase: f.animPhase,
            reveal: f.spread,
            tint: f.paintColor,
            rainbow: f.rainbow,
            hitPos: f.hitLocal,
            hitPulse: f.hitPulse,
          });
          renderer.pushShadow(f.pos.x, fy, f.pos.z, 0.21 * (renderScale / 0.36), Math.max(0, f.pos.y - fy), f.walkHeading + Math.PI * 0.5);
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

    if (!activeHeroId) heroPool.sync(null, { visible: false });
    heroPool.syncWolfPack(packRenderList, time);
    renderer.endFrame();
    spatial.update(list, hp);
  }

  function clear() { list.length = 0; flocks.clear(); spatial.silence(); heroPool.hideAll(); }
  function dispose() { clear(); spatial.dispose(); heroPool.dispose(); renderer.dispose(); }

  const activeCount = () => list.filter(f => f.state !== 'done').length;
  const unpaintedCount = () => list.filter(f => f.state === 'wait' || f.state === 'peel' || f.state === 'out' || f.state === 'fly').length;

  return {
    spawnPage, peelSlot, update, hitTest, aimTargets, paint, recallAll, clear, dispose,
    list, renderer, heroPool, room,
    get active() { return activeCount(); },
    get unpainted() { return unpaintedCount(); },
  };
}
