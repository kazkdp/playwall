import { hold, launch, winch, nudge, HOME, CATCH } from './pendulum.js';

// PlaySystem supplies palms (including curl and normal) beyond the SDK
// pinch radius, controller grip points and an optional WebXR buzz callback.
const WINDOW = .080, SAMPLES = 16;
function sample() {
  return { seen: false, tracked: false, bell: false, dial: false, held: false,
    pinched: false, cupped: false, curl: 0, cradle: false, spent: false, brushed: false, open: false,
    pinch: false, facing: false, released: false, buzz: null,
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, d: 0, speed: 0,
    times: new Float64Array(SAMPLES), speeds: new Float64Array(SAMPLES), cursor: 0,
    startX: 0, startY: 0, startZ: 0, dwell: 0, grace: 0 };
}

function releaseVz(a, now) {
  let forward = a.vz;
  for (let i = 0; i < Math.min(SAMPLES, a.cursor); i++) {
    if (now - a.times[i] <= WINDOW) forward = Math.min(forward, a.speeds[i]);
  }
  return forward;
}

function clear(a) {
  a.held = a.pinched = a.cupped = false;
  a.dwell = a.grace = a.cursor = 0;
}

export function controls(glassZ, bell, dial = { x: -bell.x, y: bell.y, z: bell.z }) {
  const pads = [sample(), sample()];
  let cooldown = 0, dialWait = 0, now = 0, firstRelease = -Infinity, nextClick = 0, spread = 0;
  function pulse(k, ms) {
    for (let i = 0; i < 2; i++) {
      const a = pads[i];
      if (a.seen && (a.held || a.released)) a.buzz?.(k, ms);
    }
  }
  return {
    pads,
    update(p, hands, dt, head, rebuilding = false) {
      now += dt;
      const alpha = 1 - Math.exp(-24 * dt);
      cooldown -= dt;
      dialWait -= dt;
      const returning = p.phase === 'return' && p.z >= CATCH;
      const available = returning || p.phase === 'held' || (!rebuilding && p.phase === 'rest');
      let strike = null, brush = null, ring = false, tap = false, candidates = 0;
      for (let i = 0; i < 2; i++) {
        const a = pads[i];
        a.seen = a.released = false;
        if (!available) clear(a);
      }
      for (let i = 0; i < hands.length; i++) {
        const h = hands[i], shape = h.shape;
        const a = pads[h.id === 'left' ? 0 : 1], q = h.hand ? shape?.palm : h;
        if (!q || !Number.isFinite(q.x + q.y + q.z) || a.seen) continue;
        const z = q.z - glassZ, dx = q.x - a.x, dy = q.y - a.y, dz = z - a.z;
        const valid = a.tracked && dt > 0 && dt < .08 && Math.hypot(dx, dy, dz) < .16;
        if (a.tracked && !valid && a.held) continue;
        // Require consistent motion either side of the sample. A single
        // tracking spike must never be interpreted as a punch.
        const moving = valid && a.vx * dx + a.vz * dz > .0005;
        a.vx = valid ? a.vx + alpha * (dx / dt - a.vx) : 0;
        a.vy = valid ? a.vy + alpha * (dy / dt - a.vy) : 0;
        a.vz = valid ? a.vz + alpha * (dz / dt - a.vz) : 0;
        a.seen = a.tracked = true;
        a.buzz = h.buzz;
        a.x = q.x; a.y = q.y; a.z = z;
        a.speed = Math.hypot(a.vx, a.vy, a.vz);
        const db = Math.hypot(a.x - bell.x, a.y - bell.y, z - bell.z);
        const dd = Math.hypot(a.x - dial.x, a.y - dial.y, z - dial.z);
        const d = a.d = Math.hypot(a.x - p.x, a.y - p.y, z - p.z);
        a.pinch = h.active || shape?.pinch > (a.pinched ? .43 : .72);
        a.curl = shape?.curl ?? 1;
        a.open = h.hand && a.curl < .55;
        const normal = shape?.normal;
        a.facing = !normal || normal.y > .25 ||
          normal.x * (p.x - a.x) + normal.z * (p.z - z) > .035;
        // On narrow walls the magnetic sphere overlaps the sconces.
        // Reserve each control only when it is closer than the ball.
        const onBell = db < .135 && db < d, onDial = dd < .135 && dd < d;
        if (onBell && !a.bell && a.speed > .36 && !a.held && cooldown <= 0) ring = true;
        a.bell = onBell || (a.bell && db < .16);
        if (onDial && !a.dial && a.speed > .30 && !a.held && dialWait <= 0) tap = true;
        a.dial = onDial || (a.dial && dd < .16);
        if (d > .34 || a.pinch) a.spent = false;
        if (d > .255) a.brushed = false;
        if (!available || (!a.held && (a.bell || a.dial || a.spent))) {
          clear(a);
          continue;
        }
        if (!a.held && !a.pinch && p.phase !== 'held') {
          const horizontal = Math.hypot(a.vx, a.vz);
          if (moving && d <= .30 && horizontal > 1.05 && a.vz < .35 &&
              (p.x - a.x) * a.vx + (p.z - z) * a.vz > 0) strike = a;
          if (p.phase === 'rest' && !a.brushed && d <= .22 && a.speed >= .18 &&
              a.speed <= 1.05 && (!a.open || !a.facing || a.speed >= .95)) brush = a;
        }
        if (a.held || (d <= .30 && (a.open || a.pinch))) candidates++;
      }
      if (ring) { cooldown = .42; return 'bell'; }
      if (tap) { dialWait = .55; return 'dial'; }
      if (strike) {
        launch(p, strike.vx, strike.vz, true);
        return 'clang';
      }

      let count = 0, releases = 0, x = 0, pull = 0, raise = 0, vx = 0, vz = 0;
      let heave = false, lost = false, aimingX = 0, aimingZ = 0;
      for (let i = 0; i < 2; i++) {
        const a = pads[i];
        if (!a.seen) {
          lost ||= a.held;
          clear(a);
          a.tracked = a.bell = a.spent = a.dial = a.brushed = false;
          a.buzz = null;
          continue;
        }
        if (!available || (!a.held && (a.bell || a.dial || a.spent))) continue;
        if (!a.held) {
          a.dwell = a.open && a.d <= .26 && a.speed < .95 ? a.dwell + dt : 0;
          const pair = candidates === 2 && a.d <= .30 && (a.open || a.pinch);
          if (!pair && !(a.pinch && a.d <= .26) && a.dwell < .035 - 1e-8) continue;
          a.held = true;
          a.pinched = a.pinch;
          a.cradle = a.facing;
          a.cupped = a.curl > .26;
          a.startX = a.x - (p.phase === 'held' ? p.anchorX : p.x);
          a.startZ = a.z - (p.phase === 'held' ? p.anchorZ - HOME : p.z - HOME);
          // Height is relative to the grab, so re-grabbing keeps the winch.
          a.startY = a.y - (p.lift || 0);
        } else {
          if (a.pinch) a.pinched = true;
          a.cupped ||= a.curl > .26;
          a.grace = a.open && (!a.cradle || a.facing) ? 0 : a.grace + dt;
          const opened = (a.cupped && a.curl < .12) || a.grace >= .10 - 1e-8;
          if (a.pinched ? !a.pinch : opened) {
            a.released = a.spent = true;
            releases++;
            vx += a.vx; vz += releaseVz(a, now);
            clear(a);
            continue;
          }
        }
        const slot = a.cursor++ % SAMPLES;
        a.times[slot] = now;
        a.speeds[slot] = a.vz;
        x += a.x - a.startX;
        pull += a.z - a.startZ;
        raise += a.y - a.startY;
        aimingX += a.vx;
        aimingZ += releaseVz(a, now);
        count++;
        if (a.vz < -.75) heave = true;
      }
      // A flat-handed cradle can open by separating the palms, even if
      // neither hand curled. Parallel lateral pulls leave the span intact.
      if (count === 2) {
        const span = Math.abs(pads[0].x - pads[1].x);
        if (p.heldHands !== 2) spread = span;
        else if (span > spread + .16 && pads[0].open && pads[1].open &&
            !pads[0].pinched && !pads[1].pinched) heave = true;
      }
      if (p.phase !== 'held' || count === 2 || lost) firstRelease = -Infinity;
      if (count === 1 && releases && p.overcharged) firstRelease = now;
      if (lost || (count === 1 && now - firstRelease > WINDOW + 1e-8)) {
        p.overcharged = false;
        p.peakProg = Math.min(p.peakProg, .72);
      }
      if (p.phase === 'held' && (heave || (!count && releases))) {
        if (now - firstRelease > WINDOW + 1e-8 && p.heldHands === 1) {
          p.overcharged = false;
          p.peakProg = Math.min(.72, p.peakProg);
        }
        launch(p, (vx + aimingX) / (count + releases), (vz + aimingZ) / (count + releases), false);
        pulse(1, 95);
        pads[0].released ||= pads[0].held;
        pads[1].released ||= pads[1].held;
        clear(pads[0]); clear(pads[1]);
        return 'release';
      }
      if (count) {
        const lock = count > p.heldHands;
        hold(p, x / count, pull / count, dt, head, count, raise / count);
        p.heaveX = aimingX / count;
        p.heaveZ = aimingZ / count;
        if (lock) {
          pulse(.45, 45);
          nextClick = now + 1 / 14;
          return 'lock';
        }
        if (p.prog > .25 && now >= nextClick) {
          pulse(.18 + p.prog * .45, 22);
          nextClick = now + 1 / 14;
        }
      } else if (p.phase === 'held') {
        winch(p);
      } else if (brush) {
        brush.brushed = true;
        if (Math.hypot(brush.vx, brush.vz) < .06) {
          const dx = p.x - brush.x, dz = p.z - brush.z;
          const scale = .6 * Math.abs(brush.vy) / Math.max(.04, Math.hypot(dx, dz));
          nudge(p, dx * scale, (dx || dz ? dz : -.04) * scale);
        } else nudge(p, brush.vx, brush.vz);
        return 'nudge';
      }
      return '';
    },
  };
}
