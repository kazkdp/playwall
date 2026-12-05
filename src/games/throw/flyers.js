// Page spreads, creature lifecycles, species flight behaviors, Hero Long Ribbon
// Dragon (28 instanced V-chevron segments + 4-section cascading colour hits),
// and the peel-off -> stay-flying-until-coloured -> paint-wash -> knockback ->
// fly-back-to-sketchbook-outline loop.
import { Vector3, Quaternion, Matrix4, Euler } from '@iwsdk/core';
import { rand, pick, clamp01, easeOutBack, sfx } from '../kit.js';
import { createPaperRenderer, SPECIES, BASE_RADIUS } from './paper-roster.js';
import { PEEL_T } from './sketchbook.js';

const NEAR_EYE = 0.52;        // keep clear of the player's face
const DRAGON_SEGS = 28;       // instanced hollow V-chevron paper segments
const DRAGON_SECTIONS = 4;    // takes hits in 4 different sections to finish & return
const DRAGON_SPACING = 0.074; // metres between consecutive chevrons along the ribbon

// Curated sketchbook spreads (Page 1 showcases the Long Ribbon Dragon immediately!)
const SPREADS = [
  // Page 1: Hero Showcase — Long Ribbon Dragon + varied favourites
  [
    { kind: 'dragon', scale: 1.05 },
    { kind: 'plane', scale: 1.12 },
    { kind: 'plane', scale: 0.84 },
    { kind: 'butterfly', scale: 1.08 },
    { kind: 'butterfly', scale: 0.80 },
    { kind: 'crane', scale: 1.10 },
    { kind: 'manta', scale: 1.05 },
    { kind: 'dragonfly', scale: 0.96 },
  ],
  // Page 2: Night & Sky Gliders — Bats, Pterodactyls, Shurikens, Planes & Cranes
  [
    { kind: 'bat', scale: 1.15 },
    { kind: 'bat', scale: 0.86 },
    { kind: 'pterodactyl', scale: 1.16 },
    { kind: 'pterodactyl', scale: 0.88 },
    { kind: 'shuriken', scale: 1.12 },
    { kind: 'shuriken', scale: 0.84 },
    { kind: 'plane', scale: 1.04 },
    { kind: 'crane', scale: 0.96 },
    { kind: 'butterfly', scale: 0.90 },
  ],
  // Page 3: Ocean & Drift + Long Ribbon Dragon
  [
    { kind: 'dragon', scale: 1.0 },
    { kind: 'manta', scale: 1.16 },
    { kind: 'manta', scale: 0.84 },
    { kind: 'jellyfish', scale: 1.14 },
    { kind: 'jellyfish', scale: 0.90 },
    { kind: 'jellyfish', scale: 0.78 },
    { kind: 'dragonfly', scale: 1.04 },
    { kind: 'shuriken', scale: 0.96 },
    { kind: 'butterfly', scale: 0.94 },
  ],
  // Page 4: Big Mixed Folded Flock
  [
    { kind: 'plane', scale: 1.15 },
    { kind: 'plane', scale: 0.85 },
    { kind: 'bat', scale: 1.06 },
    { kind: 'crane', scale: 1.08 },
    { kind: 'manta', scale: 1.02 },
    { kind: 'dragonfly', scale: 1.04 },
    { kind: 'jellyfish', scale: 0.98 },
    { kind: 'pterodactyl', scale: 1.10 },
    { kind: 'shuriken', scale: 1.05 },
    { kind: 'butterfly', scale: 1.02 },
    { kind: 'butterfly', scale: 0.80 },
  ],
];

function makeSpread(pageNum) {
  if (pageNum <= SPREADS.length) return SPREADS[pageNum - 1].map(x => ({ ...x }));
  const items = [];
  if (pageNum % 2 === 1) items.push({ kind: 'dragon', scale: rand(0.95, 1.1) });
  const count = 8 + (pageNum % 4);
  for (let i = 0; i < count; i++) {
    items.push({ kind: pick(SPECIES), scale: rand(0.78, 1.2) });
  }
  return items;
}

// Per-species animation frequency & amplitude defaults (GPU vertex shader params)
const ANIM_CFG = {
  plane: { freq: 2.0, amp: 0.2 },
  butterfly: { freq: 13.0, amp: 1.0 },
  crane: { freq: 4.6, amp: 0.95 },
  manta: { freq: 3.1, amp: 1.0 },
  bat: { freq: 9.8, amp: 1.0 },
  dragonfly: { freq: 26.0, amp: 0.9 },
  jellyfish: { freq: 2.6, amp: 1.0 },
  pterodactyl: { freq: 3.5, amp: 0.95 },
  shuriken: { freq: 8.5, amp: 1.0 },
  dragonHead: { freq: 3.0, amp: 0.4 },
  dragonSeg: { freq: 3.0, amp: 0.4 },
};

// Lay out varied-size creature outlines cleanly across both sketchbook pages with no overlaps
function layoutPage(items, PW, PH) {
  const slots = [];
  const density = items.length > 9 ? 0.88 : 1.0;
  const baseUnit = Math.min(PW * 0.068, PH * 0.112) * density;
  const gutterHalf = PW * 0.062;
  const maxX = PW * 0.445, maxY = PH * 0.415;

  // Place largest creatures (like the Hero Dragon) first so they always get clean space
  const sorted = items.map((it, idx) => ({ ...it, idx })).sort((a, b) => (b.kind === 'dragon' ? 10 : b.scale) - (a.kind === 'dragon' ? 10 : a.scale));
  for (const it of sorted) {
    const r = (it.kind === 'dragon' ? Math.min(PW * 0.132, PH * 0.185) : baseUnit * (0.72 + 0.36 * it.scale));
    let best = null, bestAny = null;
    for (let tries = 0; tries < 160; tries++) {
      // Alternate pages naturally; Hero Dragon prefers left page for clean space away from top-right HUD
      const pageSide = it.kind === 'dragon' ? -1 : (tries % 2 === 0 ? -1 : 1);
      const xMin = pageSide < 0 ? -maxX + r : gutterHalf + r * 0.88;
      const xMax = pageSide < 0 ? -gutterHalf - r * 0.88 : maxX - r;
      if (xMin >= xMax) continue;
      const x = rand(xMin, xMax);
      const y = rand(-maxY + r, maxY - r);
      // Keep out of top-right handwritten score/timer box & top-left page number
      if (x + r * 0.6 > PW * 0.20 && y + r * 0.6 > PH * 0.19) continue;
      if (x - r * 0.6 < -PW * 0.30 && y + r * 0.6 > PH * 0.28) continue;
      let minDist = 99;
      for (const s of slots) {
        const d = Math.hypot(x - s.x, y - s.y) - (r + s.r) * 1.04;
        if (d < minDist) minDist = d;
      }
      if (!bestAny || minDist > bestAny.d) bestAny = { x, y, d: minDist };
      if (minDist >= 0 && (!best || minDist > best.d)) { best = { x, y, d: minDist }; if (minDist > 0.025) break; }
    }
    const pos = best ?? bestAny ?? { x: (slots.length % 2 ? 1 : -1) * PW * 0.24, y: rand(-PH * 0.26, PH * 0.14) };
    slots.push({
      id: it.idx,
      kind: it.kind,
      scale: it.scale,
      x: pos.x,
      y: pos.y,
      r,
      rot: it.kind === 'dragon' ? rand(-0.14, 0.14) : rand(-0.32, 0.32),
      state: 'on_page', // on_page -> peeling -> out -> colored
      colors: null,
      rainbow: false,
      sectionColors: it.kind === 'dragon' ? [null, null, null, null] : null,
    });
  }
  return slots;
}

export function createFlyers({
  parent, PW, PH, floor, head, sketchbook,
  onPeel = () => {}, onReturnLand = () => {},
}) {
  const renderer = createPaperRenderer(parent);
  const list = [];

  const _a = new Vector3(), _b = new Vector3(), _c = new Vector3(), _d = new Vector3();
  const _up = new Vector3(0, 1, 0), _mat = new Matrix4(), _rotMat = new Matrix4();
  const _q = new Quaternion(), _q2 = new Quaternion(), _scl = new Vector3(), _eul = new Euler();
  const _inv = new Matrix4();

  function safe(p, extraEye = 0) {
    const hp = head(), d = p.distanceTo(hp);
    const minD = NEAR_EYE + extraEye;
    if (d < minD) p.sub(hp).multiplyScalar(minD / Math.max(d, 1e-3)).add(hp);
    p.y = Math.max(floor() + 0.36, p.y);
    return p;
  }

  function makeLane(kind) {
    const hp = head();
    const zFar = Math.max(0.62, Math.min(1.42, hp.z - NEAR_EYE));
    const dir = Math.random() < 0.5 ? -1 : 1;
    const base = {
      cx: rand(-0.22, 0.22),
      cy: Math.max(-PH * 0.35, Math.min(PH * 0.45, hp.y - rand(0.05, 0.34))),
      ax: rand(0.55, 0.88) + PW * 0.14,
      ay: rand(0.06, 0.16),
      az: (zFar - 0.32) * 0.5,
      cz: 0.32 + (zFar - 0.32) * 0.5,
      dir,
      figure8: Math.random() < 0.45,
      tilt: rand(-0.22, 0.22),
      w: 0.65 * dir,
    };
    if (kind === 'plane') { base.w = rand(0.76, 0.96) * dir; base.ax += 0.12; }
    else if (kind === 'butterfly') { base.w = rand(0.42, 0.58) * dir; base.ax *= 0.72; base.ay = rand(0.09, 0.17); base.cy -= 0.08; }
    else if (kind === 'crane') { base.w = rand(0.44, 0.54) * dir; base.figure8 = false; }
    else if (kind === 'manta') { base.w = rand(0.32, 0.42) * dir; base.cy += 0.18; base.ax += 0.14; base.figure8 = true; }
    else if (kind === 'bat') { base.w = rand(0.78, 0.96) * dir; base.ay = rand(0.18, 0.28); }
    else if (kind === 'dragonfly') { base.w = rand(0.5, 0.7) * dir; }
    else if (kind === 'jellyfish') { base.w = rand(0.22, 0.32) * dir; base.ax *= 0.68; base.cy += 0.05; }
    else if (kind === 'pterodactyl') { base.w = rand(0.48, 0.62) * dir; base.cy += 0.28; base.ax += 0.18; base.figure8 = false; }
    else if (kind === 'shuriken') { base.w = rand(0.68, 0.86) * dir; base.tilt = rand(0.20, 0.38) * dir; }
    else if (kind === 'dragon') {
      base.cx = 0;
      base.cy = Math.max(-PH * 0.15, Math.min(PH * 0.42, hp.y - 0.06));
      base.ax = Math.max(0.75, PW * 0.55 + 0.32);
      base.ay = rand(0.18, 0.26);
      base.az = Math.max(0.24, (zFar - 0.34) * 0.52);
      base.cz = 0.34 + base.az;
      base.w = 0.46 * dir;
    }
    return base;
  }

  function sampleFlight(f, t, out) {
    const L = f.lane, a = f.angle;
    if (f.kind === 'dragon') {
      // Grand room-weaving 3D ribbon spline
      const x = L.cx + Math.sin(a) * L.ax;
      const y = L.cy + Math.sin(a * 2.0 + 0.4) * L.ay + Math.cos(a * 0.7) * 0.08;
      const z = L.cz + Math.cos(a * 1.5) * L.az;
      return safe(out.set(x, y, z), 0.05);
    }
    if (f.kind === 'jellyfish') {
      // Vertical pulse rhythm: brisk surge upward on contract, slow drifting glide down
      const cyc = (t * 0.44 + f.phase) % 1;
      const rise = cyc < 0.32 ? Math.sin((cyc / 0.32) * Math.PI * 0.5) : 1 - Math.pow((cyc - 0.32) / 0.68, 1.35);
      const x = L.cx + Math.sin(a) * L.ax;
      const z = L.cz + Math.cos(a * 0.8) * L.az;
      const y = L.cy - 0.14 + rise * 0.28;
      return safe(out.set(x, y, z));
    }
    if (f.kind === 'bat') {
      // Swooping dive arcs
      const x = L.cx + Math.sin(a) * L.ax;
      const z = L.cz + Math.cos(a) * L.az;
      const dive = Math.cos(a * 2.0);
      const y = L.cy + dive * L.ay;
      return safe(out.set(x, y, z));
    }
    if (f.kind === 'butterfly') {
      // Soft erratic bobbing flutter
      const x = L.cx + Math.sin(a) * L.ax + Math.sin(t * 2.3 + f.phase) * 0.08;
      const z = L.cz + Math.cos(a * 1.2) * L.az + Math.cos(t * 1.9 + f.phase) * 0.06;
      const y = L.cy + Math.sin(t * 3.1 + f.phase) * 0.09 + Math.sin(a * 2) * L.ay * 0.5;
      return safe(out.set(x, y, z));
    }
    if (f.kind === 'shuriken') {
      // Tilted sweeping boomerang plane
      const sx = Math.sin(a) * L.ax;
      const sz = Math.cos(a) * L.az;
      const y = L.cy + sx * Math.sin(L.tilt) * 0.45 + Math.sin(a * 2) * 0.04;
      return safe(out.set(L.cx + sx, y, L.cz + sz));
    }
    // Plane, crane, manta, pterodactyl
    const x = L.cx + Math.sin(a) * L.ax;
    const z = L.cz + (L.figure8 ? Math.sin(2 * a) : Math.cos(a)) * L.az;
    const y = L.cy + Math.sin(a * 2 + 0.7) * L.ay;
    return safe(out.set(x, y, z));
  }

  function randomHoverPoint(L, out) {
    return safe(out.set(
      L.cx + rand(-L.ax * 0.85, L.ax * 0.85),
      L.cy + rand(-0.22, 0.24),
      L.cz + rand(-L.az * 0.8, L.az * 0.8),
    ));
  }

  function spawnPage(pageNum) {
    list.length = 0;
    const spec = makeSpread(pageNum);
    const slots = layoutPage(spec, PW, PH);
    sketchbook.setPage(slots, pageNum);
    // Stagger peel-offs cleanly over the first ~0.35 - 4.2 s so the page comes alive smoothly!
    // Hero Ribbon Dragon peels out early (~0.6 s) so it makes an unforgettable entrance.
    let delayCursor = 0.35;
    for (const slot of slots) {
      const isDragon = slot.kind === 'dragon';
      const peelAt = isDragon ? 0.55 : delayCursor;
      if (!isDragon) delayCursor += rand(0.32, 0.58);
      const lane = makeLane(slot.kind);
      const from = new Vector3(slot.x, slot.y, 0.014);
      const f = {
        slot,
        kind: slot.kind,
        scale: slot.scale,
        lane,
        angle: rand(0, Math.PI * 2),
        phase: rand(0, Math.PI * 2),
        state: 'wait',   // wait -> peel -> out -> fly -> hit -> knock -> return -> done
        t: -peelAt,
        from,
        pos: from.clone(),
        vel: new Vector3(0, 0, 0.4),
        quat: new Quaternion(),
        hitRadius: (BASE_RADIUS[slot.kind] ?? 0.11) * (0.75 + 0.25 * slot.scale),
        // Paint state for normal creatures
        paintColor: 0xffffff,
        rainbow: false,
        spread: 0,
        flash: 0,
        hitLocal: new Vector3(),
        // Knockback & return state
        knockVel: new Vector3(),
        knockSpin: new Vector3(),
        retFrom: new Vector3(),
        retMid: new Vector3(),
        retDur: 1.25,
        // Dragonfly hover-and-dart state
        hoverPos: randomHoverPoint(lane, new Vector3()),
        dartFrom: new Vector3(),
        dartTo: new Vector3(),
        dartMode: 'hover',
        dartT: rand(0.8, 1.5),
        // Hero Long Ribbon Dragon state (28 follow-the-leader segments + 4 colourable sections)
        segs: null,
        sectionsHit: 0,
        dragonShimmer: 0,
      };
      if (isDragon) {
        f.segs = Array.from({ length: DRAGON_SEGS }, (_, i) => ({
          idx: i,
          section: Math.min(DRAGON_SECTIONS - 1, Math.floor((i * DRAGON_SECTIONS) / DRAGON_SEGS)),
          pos: from.clone(),
          quat: new Quaternion(),
          // Taper gracefully from bold neck/mid-body down to sleek ribbon tail
          taper: i < 3 ? 0.85 + i * 0.08 : 1.05 * Math.pow(1 - (i - 3) / (DRAGON_SEGS + 2), 0.72),
          painted: false,
          color: 0xffffff,
          rainbow: false,
          spread: 0,
          delay: 0,
          flash: 0,
          swell: 0,
          kick: new Vector3(),
          entered: false,
          gone: false,
        }));
        f.sectionPainted = [false, false, false, false];
      }
      list.push(f);
    }
    return slots;
  }

  // Distance-constrained follow-the-leader update for the 28 Ribbon Dragon chevrons
  function updateDragonChain(f, dt, time) {
    const returningIn = f.state === 'return' && f.t >= f.retDur;
    const pullSpeed = 2.4;
    const spacing = DRAGON_SPACING * f.scale;
    let leaderPos = f.pos;
    for (let i = 0; i < f.segs.length; i++) {
      const seg = f.segs[i];
      if (seg.gone) continue;
      // Segments emerge sequentially from the sketchbook spot as the head pulls out
      if (!seg.entered) {
        const distFromPage = leaderPos.distanceTo(f.from);
        if (distFromPage > spacing * 0.72 || i === 0) seg.entered = true;
        else { seg.pos.copy(f.from); continue; }
      }
      // Subtle paper undulation + hit kick decay
      if (seg.kick.lengthSq() > 1e-6) {
        seg.pos.addScaledVector(seg.kick, dt);
        seg.kick.multiplyScalar(Math.exp(-5.5 * dt));
      }
      if (returningIn) {
        // Slither smoothly into the sketchbook page segment-by-segment!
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
        // Follow leader at exact arc spacing
        _a.subVectors(seg.pos, leaderPos);
        const d = _a.length();
        if (d > 1e-5) {
          seg.pos.copy(leaderPos).addScaledVector(_a, spacing / d);
        }
        // Gentle living kite shimmer perpendicular to travel
        if (f.state === 'fly') {
          seg.pos.y += Math.sin(time * 4.5 - i * 0.35 + f.phase) * 0.0018;
        }
        // Orient segment forward (-z) toward leaderPos!
        _b.subVectors(leaderPos, seg.pos);
        if (_b.lengthSq() > 1e-6) {
          _rotMat.lookAt(seg.pos, leaderPos, _up);
          seg.quat.setFromRotationMatrix(_rotMat);
          _q2.setFromAxisAngle(_c.set(0, 0, 1), Math.sin(time * 2.2 - i * 0.2) * 0.16);
          seg.quat.multiply(_q2);
        }
      }
      // Cascading paint wave timers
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
    // Dragon head paint & shimmer
    if (f.sectionPainted[0] && f.spread < 1) f.spread = Math.min(1, f.spread + dt * 3.0);
    f.flash = Math.max(0, f.flash - dt * 4.0);
  }

  // Paint one section of the Hero Long Ribbon Dragon with a cascading ink wave!
  function paintDragonSection(f, hitSegIdx, color, rainbow) {
    let sec = Math.min(DRAGON_SECTIONS - 1, Math.floor((Math.max(0, hitSegIdx) * DRAGON_SECTIONS) / DRAGON_SEGS));
    // If that section was already painted, check if an unpainted section is adjacent (generous for kids!)
    if (f.sectionPainted[sec]) {
      let alt = -1, bestDist = 99;
      for (let s = 0; s < DRAGON_SECTIONS; s++) {
        if (!f.sectionPainted[s] && Math.abs(s - sec) < bestDist) {
          bestDist = Math.abs(s - sec);
          alt = s;
        }
      }
      // Allow re-painting or advancing if within 1 section or rainbow hit
      if (alt >= 0 && (bestDist <= 1 || rainbow)) sec = alt;
    }
    const newlyPainted = !f.sectionPainted[sec];
    f.sectionPainted[sec] = true;
    f.slot.sectionColors[sec] = color;
    if (sec === 0) {
      f.paintColor = color;
      f.rainbow = rainbow;
      f.spread = Math.max(f.spread, 0.05);
      f.flash = 1.0;
    }
    // Cascade paint wave outward from the hit segment across every chevron in this section!
    const segStart = Math.floor((sec * DRAGON_SEGS) / DRAGON_SECTIONS);
    const segEnd = Math.floor(((sec + 1) * DRAGON_SEGS) / DRAGON_SECTIONS);
    const centerSeg = Math.max(segStart, Math.min(segEnd - 1, hitSegIdx));
    for (let i = segStart; i < segEnd; i++) {
      const seg = f.segs[i];
      seg.painted = true;
      seg.color = color;
      seg.rainbow = rainbow;
      seg.spread = 0.02;
      seg.delay = Math.abs(i - centerSeg) * 0.042;
      if (seg.delay === 0) { seg.flash = 1.0; seg.swell = 1.0; }
      // Physical lateral ripple kick along the ribbon
      seg.kick.set(rand(-0.5, 0.5), rand(0.15, 0.55), rand(-0.3, 0.3));
    }
    f.sectionsHit = f.sectionPainted.filter(Boolean).length;
    const allDone = f.sectionsHit >= DRAGON_SECTIONS;
    if (allDone && f.state === 'fly') {
      // Brief celebratory shimmer down the full coloured dragon before it swoops home!
      f.state = 'hit';
      f.t = 0;
      f.dragonShimmer = 0.55;
      f.slot.colors = f.slot.sectionColors.slice();
      f.slot.rainbow = rainbow;
      f.segs.forEach((seg, idx) => { seg.delay = idx * 0.014; seg.flash = 0.9; seg.swell = 0.8; });
    }
    return { newlyPainted, allDone, sectionsHit: f.sectionsHit, totalSections: DRAGON_SECTIONS };
  }

  // Test if a thrown ball at `p` (wall frame, radius `r`) hits any unpainted flyer or dragon segment
  function hitTest(p, r) {
    let best = null, bd = 99;
    for (const f of list) {
      if (f.state !== 'fly' && f.state !== 'out') continue;
      if (f.state === 'out' && f.t < 0.25) continue;
      if (f.kind === 'dragon') {
        // Test horned head + all 28 V-chevron segments!
        const hr = 0.14 * f.scale + r;
        const dh = p.distanceTo(f.pos);
        if (dh < hr && dh < bd) { bd = dh; best = { f, segIdx: 0, pos: f.pos.clone() }; }
        for (let i = 0; i < f.segs.length; i++) {
          const seg = f.segs[i];
          if (!seg.entered) continue;
          const sr = 0.115 * f.scale + r;
          const d = p.distanceTo(seg.pos);
          if (d < sr && d < bd) { bd = d; best = { f, segIdx: i, pos: seg.pos.clone() }; }
        }
      } else {
        const d = p.distanceTo(f.pos);
        const thresh = f.hitRadius + r;
        if (d < thresh && d < bd) { bd = d; best = { f, segIdx: -1, pos: f.pos.clone() }; }
      }
    }
    return best;
  }

  // Target positions for aim-assist (all unpainted flyers + unpainted Ribbon Dragon segments)
  function aimTargets() {
    const out = [];
    for (const f of list) {
      if (f.state !== 'fly' && f.state !== 'out') continue;
      if (f.kind === 'dragon') {
        // Aim-assist towards the midpoint of each still-unpainted dragon section!
        for (let s = 0; s < DRAGON_SECTIONS; s++) {
          if (f.sectionPainted[s]) continue;
          const midIdx = Math.min(DRAGON_SEGS - 1, Math.floor(((s + 0.5) * DRAGON_SEGS) / DRAGON_SECTIONS));
          const seg = f.segs[midIdx];
          if (seg?.entered) out.push({ pos: seg.pos, vel: f.vel });
        }
        if (!f.sectionPainted[0]) out.push({ pos: f.pos, vel: f.vel });
      } else {
        out.push({ pos: f.pos, vel: f.vel });
      }
    }
    return out;
  }

  // Paint a flyer (or a section of the Hero Ribbon Dragon)!
  function paint(hit, color, rainbow, pushVel, contactPos) {
    const { f, segIdx } = hit;
    if (f.kind === 'dragon') {
      const res = paintDragonSection(f, segIdx, color, rainbow);
      return { pos: hit.pos, dragon: true, ...res };
    }
    // Normal creature: compute local-space hit coordinate for true radial ink spread!
    f.paintColor = color;
    f.rainbow = rainbow;
    f.spread = 0.04;
    f.flash = 1.0;
    f.slot.colors = [color];
    f.slot.rainbow = rainbow;
    _scl.setScalar(f.scale);
    _mat.compose(f.pos, f.quat, _scl);
    _inv.copy(_mat).invert();
    f.hitLocal.copy(contactPos ?? f.pos).applyMatrix4(_inv).clampLength(0, 0.14);
    // Enter juicy hit-stop -> knockback -> sweeping return to sketchbook outline!
    f.state = 'hit';
    f.t = 0;
    f.knockVel.copy(f.vel).multiplyScalar(0.25);
    if (pushVel) f.knockVel.addScaledVector(pushVel, 0.34);
    f.knockVel.y += 0.22;
    f.knockVel.clampLength(0.4, 2.2);
    f.knockSpin.set(rand(-5, 5), rand(-4, 4), rand(-7, 7));
    return { pos: f.pos.clone(), dragon: false, newlyPainted: true, allDone: true };
  }

  // Gentle wrap-up when the 3-minute timer expires: send any remaining unpainted flyers home
  function recallAll() {
    for (const f of list) {
      if (f.state === 'wait' || f.state === 'peel') {
        f.state = 'done';
      } else if (f.state === 'out' || f.state === 'fly') {
        f.state = 'return';
        f.t = 0;
        f.retFrom.copy(f.pos);
        f.retMid.copy(f.pos).lerp(f.from, 0.5).add(_c.set(rand(-0.2, 0.2), rand(0.12, 0.28), 0.22));
        f.retDur = f.kind === 'dragon' ? 1.8 : 1.1;
        f.uncoloredRecall = true;
      }
    }
  }

  function update(dt, time) {
    renderer.beginFrame(time);

    for (let idx = list.length - 1; idx >= 0; idx--) {
      const f = list[idx];
      f.t += dt;
      if (f.state === 'done') { list.splice(idx, 1); continue; }

      // Waiting on the sketchbook page before peeling off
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

      // Peeling off the outline (handled visually by sketchbook.peel(), handoff at 65% of peel)
      if (f.state === 'peel') {
        if (f.t >= PEEL_T * 0.62) {
          f.state = 'out';
          f.t = 0;
          f.pos.copy(f.from);
          if (f.segs) f.segs.forEach(s => { s.pos.copy(f.from); s.entered = false; s.gone = false; });
        }
        continue;
      }

      const prev = _d.copy(f.pos);
      let renderScale = f.scale;

      if (f.state === 'out') {
        // Unfold cleanly out of the sketchbook into its flight path
        f.angle += f.lane.w * dt;
        const dur = f.kind === 'dragon' ? 1.35 : 0.95;
        const k = clamp01(f.t / dur);
        const e = k * k * (3 - 2 * k);
        const target = f.kind === 'dragonfly' ? f.hoverPos : sampleFlight(f, time, _a);
        f.pos.lerpVectors(f.from, target, e);
        renderScale = f.scale * (0.35 + 0.65 * clamp01(f.t / 0.30));
        if (k >= 1) { f.state = 'fly'; f.t = 0; }
      } else if (f.state === 'fly') {
        // Stay flying around the room until painted!
        f.angle += f.lane.w * dt;
        if (f.kind === 'dragonfly') {
          f.dartT -= dt;
          if (f.dartMode === 'hover') {
            f.pos.set(
              f.hoverPos.x + Math.sin(time * 5.2 + f.phase) * 0.012,
              f.hoverPos.y + Math.cos(time * 4.4 + f.phase) * 0.015,
              f.hoverPos.z + Math.sin(time * 3.8 + f.phase) * 0.012,
            );
            if (f.dartT <= 0) {
              f.dartMode = 'dart';
              f.dartFrom.copy(f.hoverPos);
              randomHoverPoint(f.lane, f.dartTo);
              f.dartT = 0.44;
              f.dartDur = 0.44;
            }
          } else {
            const u = clamp01(1 - f.dartT / f.dartDur);
            const e = u * u * (3 - 2 * u);
            f.pos.lerpVectors(f.dartFrom, f.dartTo, e);
            if (f.dartT <= 0) {
              f.dartMode = 'hover';
              f.hoverPos.copy(f.dartTo);
              f.dartT = rand(1.1, 1.9);
            }
          }
        } else {
          sampleFlight(f, time, f.pos);
        }
      } else if (f.state === 'hit') {
        // Juicy brief hit-stop swell while radial paint wash begins!
        if (f.kind === 'dragon') {
          // Ribbon dragon keeps weaving smoothly during its celebratory shimmer
          f.angle += f.lane.w * dt * 1.15;
          sampleFlight(f, time, f.pos);
          if (f.t >= f.dragonShimmer) {
            f.state = 'return';
            f.t = 0;
            f.retFrom.copy(f.pos);
            f.retMid.copy(f.pos).lerp(f.from, 0.5).add(_c.set(0, 0.25, 0.35));
            f.retDur = 2.0;
          }
        } else {
          f.spread = Math.min(1, f.spread + dt * 2.5);
          f.flash = Math.max(0, f.flash - dt * 5.0);
          renderScale = f.scale * (1 + 0.28 * Math.sin(Math.PI * clamp01(f.t / 0.10)));
          if (f.t >= 0.10) { f.state = 'knock'; f.t = 0; }
        }
      } else if (f.state === 'knock') {
        // Knocked back along the ball's path with a playful roll while paint washes completely over it!
        f.spread = Math.min(1, f.spread + dt * 2.6);
        f.flash = Math.max(0, f.flash - dt * 4.5);
        f.pos.addScaledVector(f.knockVel, dt);
        f.knockVel.multiplyScalar(Math.exp(-3.4 * dt));
        f.pos.y = Math.max(floor() + 0.28, f.pos.y);
        f.pos.z = Math.max(0.08, f.pos.z);
        _eul.set(f.knockSpin.x * dt, f.knockSpin.y * dt, f.knockSpin.z * dt);
        _q2.setFromEuler(_eul);
        f.quat.multiply(_q2);
        if (f.t >= 0.42) {
          f.spread = 1.0;
          f.state = 'return';
          f.t = 0;
          f.retFrom.copy(f.pos);
          // Graceful sweeping arc back onto its outline in the sketchbook
          f.retMid.copy(f.pos).lerp(f.from, 0.48).add(_c.set(rand(-0.24, 0.24), rand(0.14, 0.30), 0.25));
          f.retDur = rand(1.05, 1.35);
        }
      } else if (f.state === 'return') {
        // Sweep smoothly back to its own outline on the sketchbook page in full colour!
        f.spread = f.uncoloredRecall ? f.spread : 1.0;
        f.flash = Math.max(0, f.flash - dt * 4.0);
        const k = clamp01(f.t / f.retDur);
        const e = k * k * (3 - 2 * k);
        // Quadratic Bezier curve from knockback point back to outline (f.from)
        const u = 1 - e;
        f.pos.set(
          u * u * f.retFrom.x + 2 * u * e * f.retMid.x + e * e * f.from.x,
          u * u * f.retFrom.y + 2 * u * e * f.retMid.y + e * e * f.from.y,
          u * u * f.retFrom.z + 2 * u * e * f.retMid.z + e * e * f.from.z,
        );
        if (f.kind === 'dragon') {
          // Wait for the tail segments to finish sliding into the page
          const doneK = clamp01((f.t - f.retDur) / 0.85);
          renderScale = f.scale * Math.max(0.001, 1 - clamp01((k - 0.72) / 0.28));
          if (doneK >= 1) {
            if (!f.uncoloredRecall) { f.slot.state = 'colored'; sketchbook.markDirty(); onReturnLand(f.slot); }
            else { f.slot.state = 'on_page'; sketchbook.markDirty(); }
            f.state = 'done';
            continue;
          }
        } else {
          renderScale = f.scale * (1 - 0.55 * clamp01((k - 0.72) / 0.28));
          if (k >= 1) {
            if (!f.uncoloredRecall) { f.slot.state = 'colored'; sketchbook.markDirty(); onReturnLand(f.slot); }
            else { f.slot.state = 'on_page'; sketchbook.markDirty(); }
            f.state = 'done';
            continue;
          }
        }
      }

      // Compute velocity & orient along flight direction (-z forward!)
      if (dt > 0) f.vel.subVectors(f.pos, prev).divideScalar(dt);
      if (f.state !== 'knock') {
        if (f.kind === 'jellyfish') {
          // Pleated-cone jellyfish stays upright with gentle side sway
          _eul.set(
            clamp01(Math.abs(f.vel.z)) * Math.sign(f.vel.z) * 0.16,
            Math.atan2(f.vel.x, f.vel.z) * 0.25,
            Math.max(-0.22, Math.min(0.22, -f.vel.x * 0.45)),
          );
          _q.setFromEuler(_eul);
          f.quat.slerp(_q, Math.min(1, dt * 6));
        } else if (f.kind === 'shuriken') {
          // Origami shuriken glides flat like a tilted frisbee (blade spin happens in GPU shader!)
          _eul.set(f.lane.tilt * 0.55, 0, -f.lane.tilt * 0.65);
          _q.setFromEuler(_eul);
          f.quat.slerp(_q, Math.min(1, dt * 6));
        } else if (f.vel.lengthSq() > 1e-4) {
          // Matrix4.lookAt(eye, target, up) points -z from eye toward target!
          _b.copy(f.pos).add(f.vel);
          _rotMat.lookAt(f.pos, _b, _up);
          _q.setFromRotationMatrix(_rotMat);
          const bank = Math.max(-0.55, Math.min(0.55, -f.lane.w * 0.7));
          _q2.setFromAxisAngle(_c.set(0, 0, 1), bank);
          _q.multiply(_q2);
          f.quat.slerp(_q, Math.min(1, dt * 9));
        }
      }

      // Push instance(s) into the instanced paper renderer!
      if (f.kind === 'dragon') {
        updateDragonChain(f, dt, time);
        // Push head
        if (renderScale > 0.01) {
          _scl.setScalar(renderScale);
          _mat.compose(f.pos, f.quat, _scl);
          renderer.push('dragonHead', _mat, {
            phase: f.phase, freq: 3.0, amp: 0.4, flash: f.flash,
            paintColor: f.paintColor, spread: f.spread, rainbow: f.rainbow,
          });
        }
        // Push all active V-chevron segments
        for (const seg of f.segs) {
          if (!seg.entered || seg.gone) continue;
          const s = f.scale * seg.taper * (1 + seg.swell * 0.26);
          if (s < 0.01) continue;
          _scl.setScalar(s);
          _mat.compose(seg.pos, seg.quat, _scl);
          renderer.push('dragonSeg', _mat, {
            phase: f.phase + seg.idx * 0.25, freq: 3.2, amp: 0.4, flash: seg.flash,
            paintColor: seg.color, spread: seg.delay > 0 ? 0 : seg.spread, rainbow: seg.rainbow,
          });
        }
      } else {
        const cfg = ANIM_CFG[f.kind] ?? ANIM_CFG.plane;
        // Boost wingbeat slightly when flying back eagerly in colour!
        const freqBoost = f.state === 'return' ? 1.25 : 1.0;
        _scl.setScalar(renderScale);
        _mat.compose(f.pos, f.quat, _scl);
        renderer.push(f.kind, _mat, {
          phase: f.phase, freq: cfg.freq * freqBoost, amp: cfg.amp, flash: f.flash,
          paintColor: f.paintColor, spread: f.spread, rainbow: f.rainbow,
          hitLocal: f.hitLocal,
        });
      }
    }

    renderer.endFrame();
  }

  function clear() { list.length = 0; }
  function dispose() { clear(); renderer.dispose(); }

  const activeCount = () => list.filter(f => f.state !== 'done').length;
  const unpaintedCount = () => list.filter(f => f.state === 'wait' || f.state === 'peel' || f.state === 'out' || f.state === 'fly').length;

  return {
    spawnPage, update, hitTest, aimTargets, paint, recallAll, clear, dispose,
    list, renderer,
    get active() { return activeCount(); },
    get unpainted() { return unpaintedCount(); },
  };
}
