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
import { createPaperRenderer, SPECIES, isHero, isPaperAnimal, BASE_RADIUS, accentColorFor } from './paper-roster.js';
import { createHeroPool, getAvailableHeroIds, getHeroConfig, deriveHitSpheres, deriveZoneOrigins, PACK_WOLF_SCALE } from './hero-roster.js';
import { OPENING_COUNT, PAPER_SHOWCASE, visitors, firstPageVisitors, releaseVisitor, createVisitorRenderer, steerVisitors, sampleVisitor } from './paper-trial.js';
import { createMotionPicker, react, flourish, celebrate } from './paper-motion.js';
import { longPaper } from './long-paper.js';
import { createRibbon, ribbonConfig } from './ribbon-dragon.js';
import { PEEL_T } from './sketchbook.js';

const NEAR_EYE = 0.58;        // personal-space bubble around player's head (flyers)
const WALKER_HEAD_MIN = 0.90; // horizontal personal-space radius around player's head XZ (floor walkers)
const HERO_SECTIONS = 4;      // every Hero has 4 anatomical watercolour zones

// Formation offsets (local to flock velocity frame: x=side, y=up, z=behind leader)
const FORMATION_OFFSETS = [
  [0, 0, 0],               // 0: Lead (largest)
  [-0.24, 0.07, 0.24],     // 1: Left wing companion
  [0.25, -0.06, 0.28],     // 2: Right wing companion
  [0.04, 0.11, 0.46],      // 3: Trailing smallest youngling
];

// Curated interleaved chapters (Flyers, Swimmers, and Floor Walkers!)
const SPREADS = [
  // Page 1: Ribbon Dragon (Flyer)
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
  // Page 2: Colossus T-Rex (Floor Walker!)
  [
    { kind: 'trex', scale: 1.0, flock: 0, wave: 0 },
    { kind: 'pterodactyl', scale: 1.26, flock: 1, wave: 0 },
    { kind: 'pterodactyl', scale: 0.78, flock: 1, wave: 0 },
    { kind: 'hummingbird', scale: 1.18, flock: 2, wave: 0 },
    { kind: 'hummingbird', scale: 0.80, flock: 2, wave: 0 },
    { kind: 'crane', scale: 1.22, flock: 3, wave: 1 },
    { kind: 'crane', scale: 0.74, flock: 3, wave: 1 },
    { kind: 'plane', scale: 1.18, flock: 4, wave: 1 },
  ],
  // Page 3: Giant Origami Koi (Eye-Level Swimmer)
  [
    { kind: 'koi', scale: 1.0, flock: 0, wave: 0 },
    { kind: 'goldfish', scale: 1.28, flock: 1, wave: 0 },
    { kind: 'goldfish', scale: 0.80, flock: 1, wave: 0 },
    { kind: 'goldfish', scale: 0.66, flock: 1, wave: 0 },
    { kind: 'pterodactyl', scale: 1.24, flock: 2, wave: 1 },
    { kind: 'pterodactyl', scale: 0.78, flock: 2, wave: 1 },
    { kind: 'bat', scale: 1.18, flock: 3, wave: 1 },
    { kind: 'shuriken', scale: 1.16, flock: 4, wave: 1 },
    { kind: 'shuriken', scale: 0.82, flock: 4, wave: 1 },
  ],
  // Page 4: Ribbon Dragon
  [
    { kind: 'dragon', scale: 1.0, flock: 0, wave: 0 },
    { kind: 'dragonfly', scale: 1.24, flock: 1, wave: 0 },
    { kind: 'dragonfly', scale: 0.84, flock: 1, wave: 0 },
    { kind: 'butterfly', scale: 1.20, flock: 2, wave: 0 },
    { kind: 'butterfly', scale: 0.78, flock: 2, wave: 0 },
    { kind: 'manta', scale: 1.24, flock: 3, wave: 1 },
    { kind: 'manta', scale: 0.72, flock: 3, wave: 1 },
    { kind: 'shuriken', scale: 1.10, flock: 4, wave: 1 },
  ],
  // Page 5: Royal Phoenix (High Flyer)
  [
    { kind: 'phoenix', scale: 1.0, flock: 0, wave: 0 },
    { kind: 'jellyfish', scale: 1.28, flock: 1, wave: 0 },
    { kind: 'jellyfish', scale: 0.92, flock: 1, wave: 0 },
    { kind: 'jellyfish', scale: 0.68, flock: 1, wave: 0 },
    { kind: 'goldfish', scale: 1.24, flock: 2, wave: 1 },
    { kind: 'goldfish', scale: 0.86, flock: 2, wave: 1 },
    { kind: 'goldfish', scale: 0.68, flock: 2, wave: 1 },
    { kind: 'dragonfly', scale: 1.16, flock: 3, wave: 1 },
    { kind: 'dragonfly', scale: 0.82, flock: 3, wave: 1 },
    { kind: 'dragonfly', scale: 0.64, flock: 3, wave: 1 },
  ],
  // Page 6: Timber Wolf Alpha + Running Pack of 5 (Floor Pack!)
  [
    { kind: 'wolf', scale: 1.0, flock: 0, wave: 0 },
    { kind: 'wolfPup', scale: 0.80, flock: 1, wave: 0 },
    { kind: 'wolfPup', scale: 0.78, flock: 1, wave: 0 },
    { kind: 'wolfPup', scale: 0.76, flock: 1, wave: 0 },
    { kind: 'wolfPup', scale: 0.74, flock: 1, wave: 0 },
    { kind: 'wolfPup', scale: 0.72, flock: 1, wave: 0 },
    { kind: 'crane', scale: 1.20, flock: 2, wave: 1 },
    { kind: 'butterfly', scale: 1.14, flock: 3, wave: 1 },
    { kind: 'bat', scale: 1.16, flock: 3, wave: 1 },
  ],
  // Page 7: Hammerhead Shark (Mid-Room Swimmer)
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
  // Page 8: Sea Turtle and jellyfish
  [
    { kind: 'turtle', scale: 1.0, flock: 0, wave: 0 },
    { kind: 'jellyfish', scale: 1.28, flock: 1, wave: 0 },
    { kind: 'jellyfish', scale: 0.88, flock: 1, wave: 0 },
    { kind: 'manta', scale: 1.26, flock: 2, wave: 0 },
    { kind: 'manta', scale: 0.76, flock: 2, wave: 0 },
    { kind: 'crane', scale: 1.18, flock: 3, wave: 1 },
    { kind: 'shuriken', scale: 1.12, flock: 4, wave: 1 },
    { kind: 'shuriken', scale: 0.78, flock: 4, wave: 1 },
  ],
  // Page 9: Humpback Whale (Overhead Swimmer)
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
  // Page 10: Great Horned Owl (Swooping Flyer)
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
  // Page 11: Giant Sea Turtle (Gliding Flyer)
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
  if (PAPER_SHOWCASE && pageNum === 1) return firstPageVisitors;
  const heroIds = getAvailableHeroIds();
  // Start a fresh rotation after the authored pages, even with a retired hero.
  const index = pageNum > SPREADS.length ? pageNum - SPREADS.length - 1 : pageNum - 1;
  const heroKind = heroIds[index % heroIds.length];
  if (pageNum <= SPREADS.length) {
    const spread = SPREADS[pageNum - 1].map(x => ({ ...x }));
    if (spread[0] && isHero(spread[0].kind) && !heroIds.includes(spread[0].kind)) {
      // Fallback if any .glb is absent from assets/
      const filtered = spread.filter(x => x.kind !== 'wolfPup');
      filtered[0].kind = heroKind;
      return filtered;
    }
    return spread;
  }
  const items = [];
  let flock = 0;
  items.push({ kind: heroKind, scale: rand(0.96, 1.04), flock: flock++, wave: 0 });
  if (heroKind === 'wolf') {
    for (let p = 0; p < 5; p++) {
      items.push({ kind: 'wolfPup', scale: 0.78 - p * 0.015, flock, wave: 0 });
    }
    flock++;
  }
  const schoolCount = heroKind === 'wolf' ? 2 : 3 + (pageNum % 2);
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

// Keep the release order independent of the printed arrangement. Flyers
// and swimmers sit together, with the two ground animals at the foot.
const storyLayout = new Map();
for (const [side, rows] of [
  [-1, [
    ['pterodactyl','rhamphorhynchus'],
    ['bat','dragon','crane'],
    ['peregrine','swallow','comet'],
    ['dragonfly','orchid','hummingbird'],
    ['butterfly','luna','hare'],
  ]],
  [1, [
    ['kiteRay','manta'],
    ['betta','oarfish','angelfish'],
    ['thresher','whale','sailfish'],
    ['jellyfish','goldfish','squid'],
    ['fox','hatchling'],
  ]],
]) {
  rows.forEach((row,j)=>row.forEach((kind,i)=>{
    const xs = j===0 ? (side<0 ? [.269,.112] : [.1,.213])
      : row.length===2 ? [.155,.333] : [.108,.245,.382];
    const x = xs[side<0 ? row.length-1-i : i];
    const rot = kind==='hare' || kind==='fox' ? 0 : Math.sin(j*4+i*2+side)*.14;
    storyLayout.set(kind,{x:side*x,y:.33-j*.165,rot,delay:x*1.35+j*.055});
  }));
}

// Lay out varied-size creature outlines cleanly across both sketchbook pages (schoolmates near each other!)
export function layoutPage(items, PW, PH) {
  const slots = [];
  const density = items.length > 9 ? 0.86 : 0.96;
  const baseUnit = Math.min(PW * 0.068, PH * 0.112) * density;
  const gutterHalf = PW * 0.062;
  const maxX = PW * 0.445, maxY = PH * 0.415;
  const flockCenter = new Map();

  const sorted = items.map((it, idx) => ({ ...it, idx }));
  if (items !== firstPageVisitors) sorted.sort((a, b) => (isHero(b.kind) ? 10 : b.scale) - (isHero(a.kind) ? 10 : a.scale));

  for (const it of sorted) {
    const featured = isHero(it.kind) && !it.miniature && !it.showcase;
    const r = it.showcase ? (isHero(it.kind) ? Math.min(PW*.056,PH*.081) : Math.min(PW*.052,PH*.074)) : featured
      ? Math.min(PW * 0.132, PH * 0.185)
      : baseUnit * (0.58 + 0.48 * it.scale);
    const anchor = flockCenter.get(it.flock);
    let best = null, bestAny = null;
    const layout = it.showcase && storyLayout.get(it.kind);
    if (layout) best = { x:PW*layout.x, y:PH*layout.y };
    for (let tries = 0; !it.showcase && tries < 180; tries++) {
      const pageSide = featured ? -1 : (anchor ? Math.sign(anchor.x) : (it.flock % 2 === 0 ? -1 : 1)) * (tries > 120 ? -1 : 1);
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
      miniature: it.miniature,
      flock: it.flock ?? it.idx,
      wave: it.wave ?? 0,
      x: pos.x,
      y: pos.y,
      r,
      rot: layout ? layout.rot : isHero(it.kind) ? rand(-0.14, 0.14) : rand(-0.30, 0.30),
      storyDelay: layout ? layout.delay : 0,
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
    if (!world || !toWall) {
      room.walkXMax = detectedWalkXMax;
      room.walkZMax = detectedWalkZMax;
      return;
    }
    const sys = world.getSystem?.(SceneUnderstandingSystem);
    if (!sys) {
      room.walkXMax = detectedWalkXMax;
      room.walkZMax = detectedWalkZMax;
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

  // Free-standing wall: nothing passes through the glass pane itself. A point
  // inside the pane's slab is nudged out to the nearer face (steering, below,
  // does the real work of going round the edges).
  // Walkers ignore height: the pane stands above the floor they walk on.
  function walkerDetour(pos, target, out) {
    if (!room.around || (pos.z > 0) === (target.z > 0) || Math.abs(pos.x) > PW / 2 + 0.5) return target;
    const side = (target.x + pos.x) >= 0 ? 1 : -1;
    return out.set(side * (PW / 2 + 0.8), pos.y, pos.z > 0 ? 0.5 : -0.5);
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
    if (!room.around || (pos.z > 0) === (target.z > 0)) return target;
    if (Math.abs(pos.x) > PW / 2 + 0.35 || Math.abs(pos.y) > PH / 2 + 0.35) return target;
    const side = (target.x + pos.x) >= 0 ? 1 : -1;
    return out.set(side * (PW / 2 + 0.55), pos.y, pos.z > 0 ? 0.25 : -0.25);
  }

  // Clamp floor walkers strictly inside room XZ bounds, clear of the PlayWall book (z >= 1.3m),
  // and outside the comfortable 0.90 m horizontal personal-space radius around player's head!
  function safeFloorPos(p, minZ = room.walkZMin, minHeadR = WALKER_HEAD_MIN) {
    const hp = head();
    const fy = floor();
    p.x = room.around ? Math.max(room.x0, Math.min(room.x1, p.x)) : Math.max(-room.walkXMax, Math.min(room.walkXMax, p.x));
    p.z = Math.max(minZ, Math.min(room.walkZMax, p.z));
    const dx = p.x - hp.x, dz = p.z - hp.z;
    const dXZ = Math.hypot(dx, dz);
    if (dXZ < minHeadR) {
      if (dXZ > 1e-4) {
        p.x = hp.x + (dx / dXZ) * minHeadR;
        p.z = hp.z + (dz / dXZ) * minHeadR;
      } else {
        p.x = hp.x + minHeadR;
        p.z = Math.max(minZ, hp.z);
      }
      // If wall clamp pushed inward into head bubble, push out laterally around player
      if (p.z < minZ) {
        p.z = minZ;
        const side = p.x >= hp.x ? 1 : -1;
        const rem = Math.sqrt(Math.max(0, minHeadR * minHeadR - (p.z - hp.z) * (p.z - hp.z)));
        p.x = hp.x + side * Math.max(rem, 0.55);
      }
      p.x = room.around ? Math.max(room.x0, Math.min(room.x1, p.x)) : Math.max(-room.walkXMax, Math.min(room.walkXMax, p.x));
      p.z = Math.max(minZ, Math.min(room.walkZMax, p.z));
    }
    // walkers are tall: keep their whole footprint 45 cm off the glass
    if (room.around && Math.abs(p.x) < PW / 2 + 0.35 && Math.abs(p.z) < 0.45) p.z = p.z >= 0 ? 0.45 : -0.45;
    p.y = fy;
    return p;
  }

  function pickFloorWaypoint(step, dir, out) {
    if (room.around) {
      // prowl in a loop round the player, through the whole room
      const hp = head(), a = step * 1.05 * dir + 0.4, r = rand(1.3, 2.4);
      return safeFloorPos(out.set(hp.x + Math.cos(a) * r, floor(), hp.z + Math.sin(a) * r));
    }
    const a = step * 1.15 * dir + 0.4;
    const x = Math.sin(a) * room.walkXMax * rand(0.65, 0.95);
    const zSpan = room.walkZMax - room.walkZMin;
    const z = room.walkZMin + (0.5 + 0.45 * Math.cos(a * 0.72)) * zSpan;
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
      w.retargetT = rand(3.2, 5.2);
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
      w.walkVel.lerp(_a, Math.min(1, dt * 2.2));
    }
    w.walkVel.y = 0;
    const sp = w.walkVel.length();
    const surgeBoost = f.hitSurgeT > 0 ? 1 + Math.sin((f.hitSurgeT / 0.38) * Math.PI) * 0.55 : 1.0;
    if (sp > 1e-4) w.walkVel.multiplyScalar((w.speed * surgeBoost) / sp);
    f.pos.x += w.walkVel.x * dt;
    f.pos.z += w.walkVel.z * dt;
    safeFloorPos(f.pos);
    f.vel.copy(w.walkVel);
    f.pos.y = fy;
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
    return safe(out.set(x, y, z), L.preset==='kite' ? .54 : .14, L.minAlt ?? 1.15);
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
      turn: 0, clock: 0,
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
    if (showcase) {
      // Only moving animals steer and repel their neighbours.
      for (let i=arr.length-1;i>=0;i--) {
        const state=arr[i].actor.state;
        if (state!=='peel' && state!=='out' && state!=='fly') arr.splice(i,1);
      }
    }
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
      const stride = fl.visitorKind ? steerVisitors(fl, room, dt) : 1;
      const sp = fl.vel.length();
      if (sp > 1e-3) fl.vel.multiplyScalar(fl.speed / sp);
      fl.pos.addScaledVector(fl.vel, dt * stride);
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
    if (showcase && pageAge < openingEnd) {
      // A tap during the introduction can request the very next visitor.
      if (slot.id<OPENING_COUNT) return false;
      target.queued = false;
      target.t = pageAge-openingEnd;
      return true;
    }
    target.queued = false;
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

  const openingDelay=.55, openingGap=1.32;
  const openingEnd=openingDelay+OPENING_COUNT*openingGap;
  const pickMotion = createMotionPicker();
  let showcase = false, nextVisitor = 0;
  let wave1Released = false;
  let pageAge = 0;

  function spawnPage(pageNum) {
    list.length = 0;
    flocks.clear();
    scanRoom();
    wave1Released = false;
    pageAge = 0;

    clearRibbons();
    visitorRenderer.dispose();
    showcase = PAPER_SHOWCASE && pageNum === 1;
    nextVisitor = openingEnd+1.2;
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
      // The original whale on later pages must still use its GLB.
      const visitor = showcase ? visitors[lead.kind] : null;
      if (!isHero(lead.kind) && !visitor?.walkSpeed) {
        flocks.set(flockId, makeFlockState(flockId, visitor?.flight ?? lead.kind, startFrom, visitor && lead.kind));
      }
      const flockBaseDelay = lead.wave === 0
        ? (isHero(lead.kind) && !lead.miniature ? 0.90 : (wave0Delay += rand(0.55, 0.85)))
        : 7.2 + flockId * 1.1; // Wave 1 waits calmly on the page until poked, 1 hit scored, or ~7s!

      members.forEach((slot, rank) => {
        const isGlbHero = isHero(slot.kind);
        const isPackPup = slot.kind === 'wolfPup';
        const profile = longPaper[slot.kind];
        const baseCfg = profile ? { ...ribbonConfig, ...profile, id:slot.kind }
          : slot.kind === 'dragon' ? ribbonConfig : isGlbHero ? getHeroConfig(slot.kind) : null;
        // Keep the first-page miniature at its original 40 cm height and stride.
        const heroCfg = slot.miniature ? { ...baseCfg, scale: .576, shadowR: .408, walkSpeed: .43 } : baseCfg;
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
        const peelAt = showcase ? openingDelay+flockId*openingGap
          : flockBaseDelay + rank * 0.18;
        const off = FORMATION_OFFSETS[rank % FORMATION_OFFSETS.length];
        // Land on opposite sides of the book when both walkers enter.
        const otherWalker = (slot.miniature || visitor?.walkSpeed) && list.find(x => x.walker);
        const f = {
          slot,
          kind: slot.kind,
          heroCfg,
          scale: slot.scale,
          flockId,
          rank,
          formOffset: new Vector3(off[0], off[1], off[2]).multiplyScalar(0.85 + 0.25 * lead.scale),
          orbit: isGlbHero && !isWalkerHero ? makeHeroOrbit(heroCfg) : null,
          visitor, paperBounds, ribbon,
          walker: isWalkerHero || visitor?.walkSpeed
            ? makeWalkerState(heroCfg ?? visitor, otherWalker ? -otherWalker.walker.dir : undefined)
            : null,
          tilt: rand(0.18, 0.36) * (rank % 2 ? -1 : 1),
          angle: rand(0, Math.PI * 2),
          phase: rand(0, Math.PI * 2),
          state: 'wait',
          queued: showcase && flockId >= OPENING_COUNT,
          t: -peelAt,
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
          // Pack Wolf state
          packAngle: (rank / 5) * Math.PI * 2,
          packDist: 0.78 + (rank % 2) * 0.42,
          packVel: new Vector3(rand(-0.5, 0.5), 0, 0.9),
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
          hitRollT: 0,
          hitSurgeT: 0,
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
        if (showcase && flocks.has(flockId)) flocks.get(flockId).actor = f;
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
      return safe(out);
    }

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
    return safe(out);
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
    // Flyers: 420 ms barrel-roll; Swimmers & Walkers: 380/420 ms recoil hop/surge + rapid leg/fin burst + droplets
    const dur = cfg.isWalker ? 0.38 : 0.42;
    f.hitPulseDur = dur;
    f.hitPulseT = dur;
    f.hitPulse = 1.0;
    if (cfg.rig === 'swim' || cfg.isWalker) {
      f.hitSurgeT = dur;
      f.hitRollT = 0;
      if (cfg.isWalker) sfx.tone({ type: 'sine', f: 115, f2: 52, d: 0.14, peak: 0.10 });
    } else {
      f.hitRollT = dur;
      f.hitSurgeT = 0;
    }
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
          if (dSq < (radius*f.scale + r)**2 && dSq < bdSq) {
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
    return best;
  }

  function aimTargets() {
    const out = [];
    for (const f of list) {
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
          out.push({ pos: sp.pos.clone().applyMatrix4(_mat), vel: f.vel, r: sp.r * s });
        }
      } else if (f.visitor?.targets) {
        for (const [y,z,radius] of f.visitor.targets) {
          const pos = new Vector3(0,y,z).multiplyScalar(f.scale).applyQuaternion(f.quat).add(f.pos);
          out.push({ pos, vel: f.vel, r: radius*f.scale });
        }
      } else if (f.kind === 'wolfPup') {
        out.push({ pos: new Vector3(f.pos.x, f.pos.y + 0.16, f.pos.z), vel: f.vel, r: f.hitRadius });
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
      if (showcase) pickMotion(f);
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
    if (showcase) {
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
    if (showcase && pageAge >= nextVisitor) {
      if (releaseVisitor(list)) nextVisitor = pageAge + .85;
    }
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
    visitorRenderer.hide();
    for (const ribbon of ribbons) ribbon.hide();

    const fy = floor();
    const hp = head();
    // Optional open-palm curiosity target (if player holds an open hand calmly out in the room)
    const openHand = hands.find(h => h.shape && h.shape.curl < 0.25 && h.z > 0.35 && (h.speed ?? 0) < 0.45);
    const alphaWolf = list.find(x => x.kind === 'wolf' && x.state !== 'wait' && x.state !== 'done');
    const packPups = list.filter(x => x.kind === 'wolfPup' && x.state !== 'wait' && x.state !== 'peel' && x.state !== 'done');
    const packRenderList = [];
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
      const isGlbHero = isHero(f.kind);
      const isPackPup = f.kind === 'wolfPup';
      const heroCfg = isGlbHero ? (f.heroCfg ?? getHeroConfig(f.kind)) : null;
      const isWalkerHero = Boolean(heroCfg?.isWalker);
      const smallWalker = isPackPup || Boolean(f.visitor?.walkSpeed);
      const heroBaseScale = isGlbHero ? f.scale * heroCfg.scale : (isPackPup ? PACK_WOLF_SCALE : f.scale);
      let renderScale = heroBaseScale;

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
          const base = alphaWolf && alphaWolf.state === 'fly' ? alphaWolf.pos : _c.set(0, fy, 2.0);
          _a.set(
            base.x + Math.cos(f.packAngle) * f.packDist,
            fy,
            base.z + Math.sin(f.packAngle) * f.packDist,
          );
          safeFloorPos(_a, 1.15, 0.78);
          f.pos.x = f.from.x + (_a.x - f.from.x) * e;
          f.pos.z = f.from.z + (_a.z - f.from.z) * e;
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
          if (f.walker || isPackPup) f.pos.y = fy;
          if (f.kind === 'dragonfly' || f.kind === 'hummingbird') f.hoverOff.set(0, 0, 0);
        }
      } else if (f.state === 'fly') {
        if (f.walker) {
          const pause = f.visitor?.listen?.(f.t) ?? 0;
          const bound = f.visitor?.hop?.(f.t);
          updateFloorWalker(f, dt * (bound ?? (1 - pause)));
          if (bound !== undefined) f.pos.y += .078 * bound;
        } else if (isGlbHero) {
          const surge = f.hitSurgeT > 0 ? Math.sin((f.hitSurgeT / 0.42) * Math.PI) : 0;
          const kick = f.reaction==='dive' ? .55 : f.reaction==='shake' ? .24 : 1.15;
          f.angle += f.orbit.w * dt * (1 + surge * kick);
          sampleHeroOrbit(f, f.pos);
        } else if (isPackPup) {
          // Lope playfully around and slightly ahead/behind the Alpha Wolf across floorY
          f.packAngle += dt * (0.95 + (f.rank % 2 ? 0.22 : -0.15));
          const anchorPos = alphaWolf ? alphaWolf.pos : _c.set(Math.sin(time * 0.4) * 0.9, fy, 2.0);
          const alphaFwdX = alphaWolf ? alphaWolf.vel.x : 0;
          const alphaFwdZ = alphaWolf ? alphaWolf.vel.z : 1;
          const aLen = Math.hypot(alphaFwdX, alphaFwdZ) + 1e-4;
          const leadBias = f.rank % 2 === 0 ? 0.55 : -0.45;
          _a.set(
            anchorPos.x + (alphaFwdX / aLen) * leadBias + Math.cos(f.packAngle) * f.packDist,
            fy,
            anchorPos.z + (alphaFwdZ / aLen) * leadBias + Math.sin(f.packAngle) * f.packDist,
          );
          safeFloorPos(_a, 1.15, 0.78);
          _b.subVectors(_a, f.pos);
          _b.y = 0;
          const d = _b.length();
          if (d > 1e-3) {
            _b.multiplyScalar(Math.min(1.38, Math.max(0.78, d * 1.6)) / d);
            f.packVel.lerp(_b, Math.min(1, dt * 3.0));
          }
          // Separation steering between pack wolves so they don't stack
          for (const other of packPups) {
            if (other === f || other.state !== 'fly') continue;
            const sx = f.pos.x - other.pos.x, sz = f.pos.z - other.pos.z;
            const sdSq = sx * sx + sz * sz;
            if (sdSq > 1e-4 && sdSq < 0.55 * 0.55) {
              const sd = Math.sqrt(sdSq);
              f.packVel.x += (sx / sd) * (0.55 - sd) * 3.5;
              f.packVel.z += (sz / sd) * (0.55 - sd) * 3.5;
            }
          }
          f.packVel.y = 0;
          const psp = f.packVel.length();
          if (psp > 1.55) f.packVel.multiplyScalar(1.55 / psp);
          else if (psp < 0.65 && psp > 1e-4) f.packVel.multiplyScalar(0.65 / psp);
          f.pos.x += f.packVel.x * dt;
          f.pos.z += f.packVel.z * dt;
          safeFloorPos(f.pos, 1.15, 0.78);
          f.pos.y = fy;
        } else if (f.kind === 'dragonfly' || f.kind === 'hummingbird') {
          // Hover dead still in mid-air around its school zone, then dart sharply!
          // (hummingbirds hover with a little more bob and dart quicker)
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
        if (f.dodgeT > 0) {
          f.dodgeT = Math.max(0, f.dodgeT - dt);
          f.pos.addScaledVector(f.dodgeVel, f.dodgeT * 0.45);
          safe(f.pos);
        }
      } else if (f.state === 'hit') {
        if (showcase && !isGlbHero) {
          const k = clamp01(f.t / (smallWalker ? .52 : .74));
          f.flash = Math.max(0,1-f.t/.14);
          f.spread = Math.min(1,k*1.6);
          react(f,k,fy,_eul,_q2);
          if (!smallWalker) safe(f.pos,0,.21);
          if ((f.trailTimer+=dt)>.038) {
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
          // 1.65 s celebratory floor victory stomp/spin/rearing flourish showering paint petals!
          const hop = Math.abs(Math.sin(f.t * Math.PI * 3.0)) * 0.14;
          f.pos.y = fy + hop;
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
          sampleHeroOrbit(f, f.pos);
          if (showcase) {
            celebrate(f);
            safe(f.pos,f.kind==='kiteRay' ? .54 : .14,1.05);
          }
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
        } else if (smallWalker) {
          // Joyful yip-hop spin over 0.42 s before leaping back into the book!
          const k = clamp01(f.t / 0.42);
          f.reveal = Math.min(1, f.reveal + dt / 0.42);
          f.pos.y = fy + Math.sin(k * Math.PI) * 0.28;
          _eul.set(0, dt * Math.PI * 4.5 * f.retRollDir, 0);
          _q2.setFromEuler(_eul);
          f.quat.multiply(_q2);
          if ((f.trailTimer += dt) > 0.05) {
            f.trailTimer = 0;
            onReturnTrail(_a.set(f.pos.x, f.pos.y + 0.16, f.pos.z), f.vel, f.paintColor, f.rainbow);
          }
          if (k >= 1) {
            f.reveal = 1.0;
            f.state = 'return';
            f.t = 0;
            f.retFrom.copy(f.pos);
            f.retMid.copy(f.pos).lerp(f.from, 0.45).add(_c.set(f.retRollDir * 0.22, 0.55, 0.25));
            f.retDur = 1.10;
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
        // Corkscrew flourish for flyers; energetic arcing leap trail for walkers & pack wolves
        if (!f.uncoloredRecall) {
          if (showcase) {
            flourish(f,k);
            // Keep the flight out of the player bubble without clamping the
            // last leg away from the page or forcing a rear approach forward.
            const d=f.pos.distanceTo(hp);
            if (d<NEAR_EYE && d>1e-5 && f.from.distanceTo(hp)>NEAR_EYE)
              f.pos.sub(hp).multiplyScalar(NEAR_EYE/d).add(hp);
            f.pos.y=Math.min(room.yCeil,f.pos.y);
          } else if (!isWalkerHero && !smallWalker) {
            const spiralEnv = Math.sin(k * Math.PI) * (isGlbHero ? 0.095 : 0.085);
            const spA = k * Math.PI * (isGlbHero ? 3.0 : 4.0) * f.retRollDir;
            f.pos.x += Math.cos(spA) * spiralEnv;
            f.pos.y += Math.sin(spA) * spiralEnv;
          }
          if ((f.trailTimer += dt) > (isGlbHero ? 0.035 : 0.028)) {
            f.trailTimer = 0;
            const zone = isGlbHero ? (showcase ? Math.min(3,Math.floor(k*4)) : Math.floor(rand(0,HERO_SECTIONS))) : 0;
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

      // Velocity & facing orientation (+Z nose forward for GLB Heroes & Pack Wolves, -Z forward for swarm flyers)
      if (dt > 0) f.vel.subVectors(f.pos, f.prevPos).divideScalar(dt);
      if (f.state !== 'knock' && !((smallWalker || (showcase && !isGlbHero)) && f.state === 'hit')) {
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
        } else if (isWalkerHero && f.state === 'hit') {
          // Proud celebratory turn flourish on the floor during victory!
          const spinYaw = f.prevHeading + dt * Math.PI * 1.4;
          f.prevHeading = spinYaw;
          _eul.set(0, spinYaw, Math.sin(f.t * Math.PI * 4) * 0.08);
          _q.setFromEuler(_eul);
          f.quat.slerp(_q, Math.min(1, dt * 9));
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

            // 420 ms celebratory barrel-roll recoil (flap) OR crisp swim-surge roll/pitch kick (swim)
            let hitRoll = 0;
            if (f.hitRollT > 0) {
              f.hitRollT = Math.max(0, f.hitRollT - dt);
              const rk = 1 - f.hitRollT / 0.42;
              hitRoll = Math.sin(rk * Math.PI) * Math.PI * 0.65;
            }
            if (f.hitSurgeT > 0) {
              f.hitSurgeT = Math.max(0, f.hitSurgeT - dt);
              const sk = 1 - f.hitSurgeT / 0.42;
              const turns = f.reaction==='shake' ? 5 : f.reaction==='bloom' ? 1 : 2;
              hitRoll += Math.sin(sk * Math.PI * turns) * (showcase ? .2+.085*f.sectionsHit : .32) * f.retRollDir;
              if (f.reaction==='dive') _q.multiply(_q2.setFromAxisAngle(_c.set(1,0,0),.48*Math.sin(sk*Math.PI*2)));
            }
            _q2.setFromAxisAngle(_c.set(0, 0, 1), f.rollBank + hitRoll);
            _q.multiply(_q2);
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
        f.hitPulseT = Math.max(0, f.hitPulseT - dt);
        f.hitPulse = f.hitPulseT > 0 ? Math.sin((f.hitPulseT / f.hitPulseDur) * Math.PI) : 0;
        const baseHz = heroCfg.flapHz ?? 1.35;
        const beatHz = (baseHz + 0.22 * f.wakeAmount + (f.state === 'hit' ? 0.45 : 0)) * (1 + f.hitPulse * 1.2);
        f.animPhase += dt * Math.PI * 2 * beatHz;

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
        f.hitPulseT = Math.max(0, f.hitPulseT - dt);
        f.hitPulse = f.hitPulseT > 0 ? Math.sin((f.hitPulseT / f.hitPulseDur) * Math.PI) : 0;
        const speedRatio = Math.hypot(f.vel.x, f.vel.z);
        f.animPhase += dt * Math.PI * 2 * (1.8 + speedRatio * 0.7) * (1 + f.hitPulse * 1.1);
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
        if (showcase && f.beatSpeed !== undefined) f.phase += dt*cfg.freq*(f.beatSpeed-1);
        const freqBoost = showcase ? 1 : f.state === 'return' ? 1.45 : f.dodgeT > 0 ? 1.55 : 1.0;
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

  function clear() { clearRibbons(); list.length = 0; flocks.clear(); visitorRenderer.dispose(); spatial.silence(); heroPool.hideAll(); }
  function dispose() { clear(); spatial.dispose(); heroPool.dispose(); renderer.dispose(); }

  const activeCount = () => list.filter(f => f.state !== 'done').length;
  const unpaintedCount = () => list.filter(f => f.state === 'wait' || f.state === 'peel' || f.state === 'out' || f.state === 'fly').length;

  return {
    spawnPage, peelSlot, update, hitTest, aimTargets, paint, recallAll, clear, dispose,
    list, renderer, room,
    get active() { return activeCount(); },
    get unpainted() { return unpaintedCount(); },
  };
}
