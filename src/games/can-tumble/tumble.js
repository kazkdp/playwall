// The can stall's simulation. Pure (no three.js): stacked cans are locked in
// place until something hits them; then they become light tumbling bodies
// with gravity, spin and simple bounces. No physics engine (PlayWall keeps
// SDK physics off), so everything here is hand-rolled and cheap.
//
// Coordinates are the booth root's (layout.js): glass at z = 0, the stall
// behind it at z < 0, the player and counter at z > 0.
import { arrangement, seeded } from './stacks.js';
import { clamp } from './layout.js';

export const G_BALL = 6.2;      // a little floaty so gentle bare-hand throws carry
export const G_CAN = 7.6;
export const CHEER = .55;       // bell and confetti before the next stack
export const RISE = .82;        // the fresh stack rises out of the shelf
const STAGGER = .055;           // per-row rise stagger (s)
const STEP = 1 / 120;
const SLIDE_W = .95;            // rad/s of the sliding shelf

const easeOutBack = x => { x = clamp(x, 0, 1); const c = 1.5; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };

// Closest approach of segment p0-p1 (the ball's sweep) to the vertical
// segment at (cx, cz) between y0 and y1 (the can's axis). Returns
// { d2, s (along the sweep), y (on the axis) }.
export function sweepAxis(p0, p1, cx, cz, y0, y1) {
  const ux = p1.x - p0.x, uy = p1.y - p0.y, uz = p1.z - p0.z;
  const wx = p0.x - cx, wz = p0.z - cz;
  // Minimise |p0 + s u - (cx, y, cz)|^2 over s in [0,1], y in [y0,y1].
  const a = ux * ux + uy * uy + uz * uz;
  let best = { d2: Infinity, s: 0, y: y0 };
  const tryS = s => {
    s = clamp(s, 0, 1);
    const px = wx + ux * s, py = p0.y + uy * s, pz = wz + uz * s;
    const y = clamp(py, y0, y1);
    const d2 = px * px + (py - y) ** 2 + pz * pz;
    if (d2 < best.d2 - 1e-12) best = { d2, s, y };
  };
  // Horizontal closest approach, and the two cap heights.
  const ah = ux * ux + uz * uz;
  tryS(ah > 1e-12 ? -(wx * ux + wz * uz) / ah : 0);
  if (Math.abs(uy) > 1e-9) { tryS((y0 - p0.y) / uy); tryS((y1 - p0.y) / uy); }
  tryS(0); tryS(1);
  // Refine near the best point (the true minimum lies between the samples above).
  if (a > 1e-12) for (let i = 0; i < 2; i++) { const s0 = best.s; for (const ds of [-.08, -.03, -.01, .01, .03, .08]) tryS(s0 + ds / (1 + i * 3)); }
  return best;
}

export function createTumble(fit, { emit = () => {}, seed = 1 } = {}) {
  const rng = seeded(seed);
  const { can, R, shelf, booth, counter, k } = fit;
  const rc = (can.r + can.h / 2) / 2;          // a tumbling can as a ball, for bounces
  const reach = can.r + R + .012;              // generous swept-sphere hits
  const S = {
    time: 0, round: -1, cleared: 0, phase: 'rise', phaseT: 0,
    cans: [], debris: [], balls: [], queue: [],
    shelfX: 0, shelfVX: 0, slideA: 0, slideT: 0,
    recoil: 0, recoilV: 0,
    combo: 0, comboT: -9, bestCombo: 0, knocked: 0, thrown: 0, hits: 0,
    riseDepth: 0, nextBall: 1,
  };

  function newRound() {
    S.round++;
    for (const c of S.cans) if (c.mode === 'falling') S.debris.push(c);
    S.queue.length = 0;
    const a = arrangement(S.round, { maxRows: fit.maxRows, width: shelf.w * .8, can, rng });
    S.slideA = a.slide ? clamp((shelf.w * .92 - a.width) / 2, 0, .12 * k) * a.slide : 0;
    if (!S.slideA) { S.shelfX = 0; S.shelfVX = 0; }
    const rows = Math.max(...a.cans.map(c => c.row)) + 1;
    S.riseDepth = rows * fit.rowH + .07;
    S.cans = a.cans.map(c => ({
      ...c, bx: c.x, by: c.y, z: shelf.z, mode: 'rising', delay: Math.abs(c.x) * .08 + c.row * STAGGER,
      vx: 0, vy: 0, vz: 0, rx: 0, ry: rng() * Math.PI * 2, rz: 0, wx: 0, wy: 0, wz: 0,
      cascade: 0, life: 0, rest: 0, scale: 1, touched: null, wobble: 0,
    }));
    placeStacked();
    S.phase = 'rise'; S.phaseT = 0;
    emit('rise', { round: S.round });
  }

  function placeStacked() {
    const rising = S.phase === 'rise';
    for (const c of S.cans) {
      if (c.mode !== 'stacked' && c.mode !== 'rising') continue;
      c.x = S.shelfX + c.bx;
      c.z = shelf.z;
      const u = rising && c.mode === 'rising' ? clamp((S.phaseT - c.delay) / RISE, 0, 1) : 1;
      c.y = shelf.y + c.by - S.riseDepth * (1 - easeOutBack(u));
    }
  }

  const schedule = (dt, item) => S.queue.push({ at: S.time + dt, ...item });

  // A stacked can comes loose with velocity v. force: also heavy cans.
  function knock(c, v, cause = 'hit') {
    if (!c || c.mode !== 'stacked') return false;
    c.mode = 'falling';
    c.vx = v.x + (rng() - .5) * .12; c.vy = v.y + rng() * .1; c.vz = v.z + (rng() - .5) * .12;
    const h = Math.hypot(c.vx, c.vz) || 1, spin = (c.kind === 'heavy' ? 5 : 9) + rng() * 6;
    c.wx = (c.vz / h) * -spin; c.wz = (c.vx / h) * spin; c.wy = (rng() - .5) * 8;
    c.life = 0; c.rest = 0; c.touched = new Set();
    S.combo = S.time - S.comboT < .9 ? S.combo + 1 : 1;
    S.comboT = S.time; S.bestCombo = Math.max(S.bestCombo, S.combo); S.knocked++;
    emit('knock', { can: c, combo: S.combo, cause, x: c.x, y: c.y, z: c.z });
    if (c.kind === 'gold') schedule(.05, { type: 'pop', id: c.id, x: c.x, y: c.y, z: c.z });
    // Whatever stood on it loses its footing a moment later.
    for (const id of c.above) {
      const o = S.cans[id];
      if (o.mode !== 'stacked') continue;
      const side = Math.sign(o.x - c.x) || (rng() < .5 ? -1 : 1);
      schedule(.05 + rng() * .05, { type: 'knock', id, cause: 'unsupported', v: { x: side * (.3 + rng() * .2), y: .15, z: -.3 - rng() * .35 } });
    }
    return true;
  }

  function hitCan(b, c, py) {
    b.hit.add(c.id); S.hits++;
    const hv = Math.hypot(b.vx, b.vz), dx = hv > .05 ? b.vx / hv : 0, dz = hv > .05 ? b.vz / hv : -1;
    let nx = b.x - c.x, ny = b.y - py, nz = b.z - c.z;
    const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
    const vn = b.vx * nx + b.vy * ny + b.vz * nz;
    const heavy = c.kind === 'heavy', cs = fit.cs;
    // Punch is the same for a gentle and a hard throw: force is not rewarded.
    if (heavy) knock(c, { x: dx * 1.05 * cs, y: .75, z: dz * 1.05 * cs - .25 }, 'direct');
    else knock(c, { x: (dx * 1.5 - nx * .45) * cs, y: 1.0, z: (dz * 1.5 - nz * .45) * cs - .55 }, 'direct');
    if (vn < 0) { const e = heavy ? 1.5 : 1.25; b.vx -= e * vn * nx; b.vy -= e * vn * ny; b.vz -= e * vn * nz; }
    const keep = heavy ? .7 : .62; b.vx *= keep; b.vy *= keep; b.vz *= keep;
    // Radial blast: light neighbours around the impact go too.
    const blast = .095 * k;
    for (const o of S.cans) {
      if (o === c || o.mode !== 'stacked' || o.kind === 'heavy') continue;
      const d = Math.hypot(o.x - b.x, o.y - b.y, o.z - b.z);
      if (d > blast + can.r) continue;
      const rx = o.x - b.x, rz = o.z - b.z, rl = Math.hypot(rx, rz) || 1;
      schedule(.015 + d * .2, { type: 'knock', id: o.id, cause: 'blast', v: { x: rx / rl * 1.0 + dx * .4, y: .7, z: rz / rl * .6 + dz * .4 - .45 } });
    }
    for (const o of S.cans) if (o.mode === 'stacked' && Math.abs(o.x - c.x) < .2) o.wobble = Math.max(o.wobble, 1 - Math.abs(o.x - c.x) / .2);
    S.recoilV -= .35;
    emit('hit', { kind: c.kind, x: b.x, y: b.y, z: b.z });
  }

  function pop(item) {
    emit('gold', { x: item.x, y: item.y, z: item.z });
    const r = .17 * k;
    for (const o of S.cans) {
      if (o.mode !== 'stacked') continue;
      const d = Math.hypot(o.x - item.x, o.y - item.y);
      if (d > r) continue;
      const rx = o.x - item.x, ry = o.y - item.y, rl = Math.hypot(rx, ry) || 1;
      schedule(.02 + d * .25, { type: 'knock', id: o.id, cause: 'gold', force: true, v: { x: rx / rl * 1.3, y: .9 + Math.max(0, ry / rl) * .4, z: -.45 - rng() * .3 } });
    }
    S.recoilV -= .25;
  }

  function runQueue() {
    for (let i = 0; i < S.queue.length; i++) {
      const q = S.queue[i];
      if (q.at > S.time) continue;
      S.queue.splice(i--, 1);
      if (q.type === 'pop') { pop(q); continue; }
      const c = S.cans[q.id];
      if (!c) continue;
      if (c.kind === 'heavy' && !q.force && q.cause === 'blast') continue;
      knock(c, q.v, q.cause);
    }
  }

  // ---- balls ----
  function launch(p, v, thrown = true) {
    const b = { id: S.nextBall++, x: p.x, y: p.y, z: p.z, vx: v.x, vy: v.y, vz: v.z, thrown, hit: new Set(), life: 0, rest: 0, scale: 1, fading: false, dead: false, rx: 0, rz: 0 };
    S.balls.push(b);
    if (thrown) S.thrown++;
    while (S.balls.length > 10) S.balls.shift();
    return b;
  }

  function stepBall(b, h) {
    if (b.fading) { b.scale -= h / .25; if (b.scale <= 0) b.dead = true; return; }
    b.life += h;
    const p0 = { x: b.x, y: b.y, z: b.z };
    b.vy -= G_BALL * h;
    let p1 = { x: b.x + b.vx * h, y: b.y + b.vy * h, z: b.z + b.vz * h };
    // Swept hits against the stacked cans: the earliest along the sweep.
    if (b.thrown && p1.z < 0.05) {
      let hit = null;
      for (const c of S.cans) {
        if (c.mode !== 'stacked' || b.hit.has(c.id)) continue;
        if (Math.abs(c.z - p1.z) > .5) continue;
        const half = can.h / 2 - can.r * .4;
        const r = sweepAxis(p0, p1, c.x, c.z, c.y - half, c.y + half);
        if (r.d2 <= reach * reach && (!hit || r.s < hit.s)) hit = { c, s: r.s, y: r.y };
      }
      if (hit) {
        b.x = p0.x + (p1.x - p0.x) * hit.s; b.y = p0.y + (p1.y - p0.y) * hit.s; b.z = p0.z + (p1.z - p0.z) * hit.s;
        hitCan(b, hit.c, hit.y);
        const rest = (1 - hit.s) * h;
        p1 = { x: b.x + b.vx * rest, y: b.y + b.vy * rest, z: b.z + b.vz * rest };
      }
    }
    b.x = p1.x; b.y = p1.y; b.z = p1.z;
    b.rx += b.vz * h / R; b.rz -= b.vx * h / R;
    const thud = (s, where) => { if (s > .5) emit('thud', { x: b.x, y: b.y, z: b.z, speed: s, where }); };
    let support = false;
    if (b.z > 0) {
      // The counter top in the room.
      const C = counter;
      if (Math.abs(b.x - C.x) < C.w / 2 && b.z < C.front && b.y - R < C.top && p0.y - R >= C.top - .03) {
        thud(-b.vy, 'counter');
        b.y = C.top + R; b.vy = Math.abs(b.vy) * .3; b.vx *= .7; b.vz *= .7; support = true;
      }
      if (b.y < C.top - .7) b.dead = true;
    } else {
      // Shelf cabinet.
      const sx = S.shelfX, inX = Math.abs(b.x - sx) < shelf.w / 2 + R * .5, front = shelf.z + shelf.depth / 2, rear = shelf.z - shelf.depth / 2;
      if (inX && b.z - R < front && b.z + R > rear && b.y - R < shelf.y && b.y > booth.floor) {
        if (p0.y - R >= shelf.y - .02) { thud(-b.vy, 'shelf'); b.y = shelf.y + R; b.vy = Math.abs(b.vy) * .4; b.vx *= .75; b.vz *= .75; support = true; }
        else if (p0.z - R >= front - .02) { thud(-b.vz, 'shelf'); b.z = front + R; b.vz = Math.abs(b.vz) * .35; }
        else { b.z = rear - R; b.vz = -Math.abs(b.vz) * .3; }
        S.recoilV -= .05;
      }
      if (b.z - R < booth.back) { thud(-b.vz, 'back'); b.z = booth.back + R; b.vz = Math.abs(b.vz) * .35; b.vx *= .8; }
      if (Math.abs(b.x) + R > booth.halfW) { b.x = Math.sign(b.x) * (booth.halfW - R); b.vx *= -.4; }
      if (b.y - R < booth.floor) { thud(-b.vy, 'floor'); b.y = booth.floor + R; b.vy = Math.abs(b.vy) * .3; b.vx *= .7; b.vz *= .7; support = true; }
    }
    if (support && Math.hypot(b.vx, b.vy, b.vz) < .25) b.rest += h; else if (!support) b.rest = Math.max(0, b.rest - h * .5);
    if (b.rest > .5 || b.life > 4.5) b.fading = true;
  }

  // ---- falling cans ----
  function stepCan(c, h, chain) {
    if (c.mode !== 'falling') return;
    if (c.scale < 1) { c.scale -= h / .3; if (c.scale <= 0) { c.mode = 'gone'; c.scale = 0; } return; }
    c.life += h;
    const py = c.y;
    c.vy -= G_CAN * h;
    c.x += c.vx * h; c.y += c.vy * h; c.z += c.vz * h;
    c.rx += c.wx * h; c.ry += c.wy * h; c.rz += c.wz * h;
    let support = false;
    const onShelfX = Math.abs(c.x - S.shelfX) < shelf.w / 2, onShelfZ = Math.abs(c.z - shelf.z) < shelf.depth / 2;
    if (onShelfX && onShelfZ && c.y - rc < shelf.y && py - rc >= shelf.y - .03) {
      if (c.vy < -.6) emit('land', { x: c.x, y: shelf.y, z: c.z, speed: -c.vy, kind: c.kind });
      c.y = shelf.y + rc; c.vy = Math.abs(c.vy) * .3; c.vx *= .78; c.vz *= .78; c.wx *= .75; c.wy *= .75; c.wz *= .75;
      c.vz -= 1.4 * h * 8;   // tins roll off the back of the shelf
      support = true;
    }
    if (c.y - rc < booth.floor) {
      if (c.vy < -.8) emit('land', { x: c.x, y: booth.floor, z: c.z, speed: -c.vy * .5, kind: c.kind, floor: true });
      c.y = booth.floor + rc; c.vy = Math.abs(c.vy) * .25; c.vx *= .7; c.vz *= .7; c.wx *= .6; c.wy *= .6; c.wz *= .6; support = true;
    }
    if (c.z - can.r < booth.back) { c.z = booth.back + can.r; c.vz = Math.abs(c.vz) * .3; }
    if (c.z > -.06) { c.z = -.06; c.vz = -Math.abs(c.vz) * .3; }       // nothing flies out through the window
    if (Math.abs(c.x) > booth.halfW - can.r) { c.x = Math.sign(c.x) * (booth.halfW - can.r); c.vx *= -.4; }
    if (support && Math.hypot(c.vx, c.vy, c.vz) < .3) c.rest += h;
    if (c.life > 3.2 || (c.y < shelf.y - .2 && c.rest > .6) || c.rest > 1.6) c.scale = .999;
    // Chain reaction: a can flying into a stacked one knocks it (heavy ones need two).
    if (!chain || Math.hypot(c.vx, c.vy, c.vz) < .45) return;
    for (const o of S.cans) {
      if (o.mode !== 'stacked' || c.touched.has(o.id)) continue;
      const dx = o.x - c.x, dz = o.z - c.z, dy = o.y - c.y;
      if (Math.abs(dy) > can.h * .9 || Math.hypot(dx, dz) > 2 * can.r + .008) continue;
      c.touched.add(o.id);
      if (o.kind === 'heavy') {
        o.cascade++; o.wobble = 1;
        emit('cascade', { x: o.x, y: o.y, z: o.z, count: o.cascade });
        if (o.cascade >= 2) schedule(.02, { type: 'knock', id: o.id, cause: 'cascade', force: true, v: { x: c.vx * .5, y: .55, z: c.vz * .5 - .3 } });
      } else {
        const l = Math.hypot(dx, dz) || 1;
        schedule(.01, { type: 'knock', id: o.id, cause: 'chain', v: { x: c.vx * .55 + dx / l * .4, y: .35 + Math.max(0, c.vy) * .3, z: c.vz * .55 + dz / l * .4 - .2 } });
      }
      c.vx *= .6; c.vz *= .6;
    }
  }

  function substep(h) {
    S.time += h; S.phaseT += h;
    if (S.slideA > 0) { S.slideT += h; S.shelfX = S.slideA * Math.sin(SLIDE_W * S.slideT); S.shelfVX = S.slideA * SLIDE_W * Math.cos(SLIDE_W * S.slideT); }
    S.recoilV += (-180 * S.recoil - 14 * S.recoilV) * h; S.recoil += S.recoilV * h;
    placeStacked();
    runQueue();
    for (const b of S.balls) stepBall(b, h);
    for (const c of S.cans) stepCan(c, h, true);
    for (const c of S.debris) stepCan(c, h, false);
    for (const c of S.cans) if (c.wobble > 0) c.wobble = Math.max(0, c.wobble - h * 2.2);
    if (S.phase === 'rise') {
      const maxDelay = Math.max(0, ...S.cans.map(c => c.delay));
      if (S.phaseT >= RISE + maxDelay) {
        for (const c of S.cans) if (c.mode === 'rising') c.mode = 'stacked';
        S.phase = 'play'; S.phaseT = 0; placeStacked();
        emit('risen', { round: S.round });
      }
    } else if (S.phase === 'play') {
      if (!S.queue.length && !S.cans.some(c => c.mode === 'stacked')) {
        S.phase = 'cheer'; S.phaseT = 0; S.cleared++;
        emit('clear', { count: S.cleared, round: S.round });
      }
    } else if (S.phase === 'cheer' && S.phaseT >= CHEER) {
      // Whatever still lies on the shelf is swept off the back.
      for (const c of S.cans) if (c.mode === 'falling' && c.y < shelf.y + .2) { c.vz -= 1.3; c.vy += .4; }
      newRound();
    }
  }

  function step(dt) {
    dt = clamp(dt, 0, .1);
    const n = Math.max(1, Math.ceil(dt / STEP));
    for (let i = 0; i < n; i++) substep(dt / n);
    S.balls = S.balls.filter(b => !b.dead);
    S.debris = S.debris.filter(c => c.mode !== 'gone');
  }

  // Cans the aim assist may pull towards, where they will be in T seconds.
  function targets(T = 0) {
    const out = [];
    if (S.phase !== 'play') return out;
    const x0 = S.slideA > 0 ? S.slideA * Math.sin(SLIDE_W * (S.slideT + T)) : 0;
    for (const c of S.cans) if (c.mode === 'stacked') out.push({ id: c.id, x: x0 + c.bx, y: c.y, z: c.z, kind: c.kind });
    return out;
  }

  newRound();
  return { state: S, step, launch, targets, knock: (id, v, cause) => knock(S.cans[id], v, cause) };
}
