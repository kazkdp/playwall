import { hold, launch, winch, nudge } from './pendulum.js';

// IWSDK's grab pointer needs a pinch in 7 cm. Here a scoop or slap needs
// palm position, direction and speed, supplied by PlaySystem.handShape.
const WINDOW = .080, SAMPLES = 16; // covers 80 ms through 120 Hz with room to spare
function sample() {
  return { seen: false, tracked: false, inside: false, bell: false, held: false,
    pinched: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
    times: new Float64Array(SAMPLES), speeds: new Float64Array(SAMPLES), cursor: 0,
    startX: 0, startZ: 0, offset: 0, dwell: 0, grace: 0, spent: false, dial: false, brushed: false };
}

// Keep the whole short window so a second peak survives when the first expires.
function releaseVz(a, now) {
  let maxForwardVz = a.vz;
  for (let i = 0; i < Math.min(SAMPLES, a.cursor); i++) {
    if (now - a.times[i] <= WINDOW) maxForwardVz = Math.min(maxForwardVz, a.speeds[i]);
  }
  return maxForwardVz;
}

export function controls(glassZ, bell, dial = { x: -bell.x, y: bell.y, z: bell.z }) {
  const pads = [sample(), sample()];
  let cooldown = 0, dialWait = 0, now = 0, firstRelease = -Infinity;
  return {
    update(p, hands, dt, head, rebuilding = false) {
      now += dt;
      const alpha = 1 - Math.exp(-24 * dt);
      cooldown -= dt;
      dialWait -= dt;
      let count = 0, releases = 0, x = 0, pull = 0, vx = 0, vz = 0;
      let strike = null, brush = null, ring = false, tap = false;
      pads[0].seen = pads[1].seen = false;
      for (let i = 0; i < hands.length; i++) {
        const h = hands[i], shape = h.shape;
        if (!h.hand || !shape) continue;
        const a = pads[h.id === 'left' ? 0 : 1], q = shape.palm;
        if (!Number.isFinite(q.x + q.y + q.z)) continue;
        const z = q.z - glassZ;
        const valid = a.tracked && dt > 0 && dt < .08 &&
          Math.hypot(q.x - a.x, q.y - a.y, z - a.z) < .16;
        if (a.tracked && !valid && a.held) continue;
        // Require forward motion on both sides of the sample. Even a large
        // isolated tracking jump must not strike a ball at the capture edge.
        const approaching = a.vz < -.1 && z < a.z;
        a.vx = valid ? a.vx + alpha * ((q.x - a.x) / dt - a.vx) : 0;
        a.vy = valid ? a.vy + alpha * ((q.y - a.y) / dt - a.vy) : 0;
        a.vz = valid ? a.vz + alpha * ((z - a.z) / dt - a.vz) : 0;
        a.seen = a.tracked = true;
        a.x = q.x; a.y = q.y; a.z = z;
        const speed = Math.hypot(a.vx, a.vy, a.vz);
        const db = Math.hypot(a.x - bell.x, a.y - bell.y, z - bell.z);
        const dd = Math.hypot(a.x - dial.x, a.y - dial.y, z - dial.z);
        const d = Math.hypot(a.x - p.x, a.y - p.y, z - p.z);
        const pinch = h.active || shape.pinch > (a.pinched ? .43 : .72);
        const open = shape.curl < .55;
        const cradle = open && a.y < p.y + .14 && (shape.normal.y > .25 ||
          shape.normal.x * (p.x - a.x) + shape.normal.z * (p.z - z) > .035);
        if (db < .135 && !a.bell && speed > .36 && !a.held && cooldown <= 0) ring = true;
        a.bell = db < .16 && (a.bell || db < .135);
        if (dd < .135 && !a.dial && speed > .30 && !a.held && dialWait <= 0) tap = true;
        a.dial = dd < .16 && (a.dial || dd < .135);
        // Keep both post controls live while the set rises.
        const returning = p.phase === 'return' && p.z >= .16;
        if ((rebuilding && !returning) || (!a.held && (a.bell || a.dial))) {
          a.held = a.inside = a.pinched = a.spent = false;
          a.dwell = a.grace = 0;
          continue;
        }
        if (d > .31 || (!pinch && !cradle)) a.spent = false;
        if (d > .255) a.brushed = false;
        if (!a.brushed && p.phase === 'rest' && d <= .22 && !pinch && !a.held &&
            !a.spent && speed >= .18 && speed <= 1.05 && (!cradle || speed >= .55)) brush = a;
        if ((p.phase === 'rest' || returning) && !a.inside && d <= .30 && !pinch && !a.spent &&
            approaching && speed > 1.05 && a.vz < -.55 && (open || shape.curl > .66) &&
            (p.x - a.x) * a.vx + (p.y - a.y) * a.vy + (p.z - z) * a.vz > 0) strike = a;
        // A waiting hand can strike on the very first frame back at rest.
        a.inside = p.phase === 'rest' && d <= .30;
        if (p.phase !== 'held' && p.phase !== 'rest') {
          a.held = false;
          a.dwell = 0;
          continue;
        }
        if (!a.held) {
          a.dwell = cradle && d <= .26 && speed < .85 ? a.dwell + dt : 0;
          if (!a.spent && d <= .26 && (pinch || a.dwell >= .045) && !a.bell) {
            a.held = true;
            a.cursor = 0;
            a.pinched = pinch;
            a.startX = a.x;
            a.startZ = z;
            a.offset = p.x;
            a.startZ -= p.tension * .32;
          }
        }
        if (!a.held) continue;
        a.grace = cradle ? 0 : a.grace + dt;
        if (a.pinched ? !pinch : (a.grace >= .1 - 1e-8 || a.vz < -.55 || d > .34)) {
          a.spent = true;
          a.held = false;
          a.pinched = false;
          a.dwell = 0;
          releases++;
          vx += a.vx; vz += releaseVz(a, now);
        } else {
          const slot = a.cursor++ % SAMPLES;
          a.times[slot] = now;
          a.speeds[slot] = a.vz;
          count++;
          x += a.offset + a.x - a.startX;
          pull += z - a.startZ;
        }
      }
      for (let i = 0; i < 2; i++) {
        const a = pads[i];
        if (!a.seen) {
          a.tracked = a.held = a.inside = a.bell = a.spent = a.pinched = false;
          a.dial = a.brushed = false;
          a.dwell = 0;
        }
      }
      if (ring) {
        cooldown = .42;
        return 'bell';
      }
      if (tap) {
        dialWait = .55;
        return 'dial';
      }
      if (strike) {
        launch(p, strike.vx, strike.vz, true);
        return 'clang';
      }
      // Hands rarely open on precisely the same tracking frame. Keep the
      // existing flick window for a deliberate pair of releases only.
      if (p.phase !== 'held' || count === 2 || p.tension < .78) firstRelease = -Infinity;
      if (count === 1 && releases && p.overcharged) firstRelease = now;
      if (count) hold(p, x / count, pull / count, dt, head, count);
      else if (brush) {
        brush.brushed = true;
        // A vertical graze rolls off the side of the bob into the horizontal plane.
        if (Math.hypot(brush.vx, brush.vz) < .06) {
          const dx = p.x - brush.x, dz = p.z - brush.z;
          const scale = .6 * Math.abs(brush.vy) / Math.max(.04, Math.hypot(dx, dz));
          nudge(p, dx * scale, (dx || dz ? dz : -.04) * scale);
        } else nudge(p, brush.vx, brush.vz);
        return 'nudge';
      }
      else if (p.phase === 'held') {
        if (releases) {
          if (now - firstRelease <= WINDOW) p.overcharged = true;
          launch(p, vx / releases, vz / releases, false);
          return 'release';
        }
        // Tracking loss is never a throw.
        winch(p);
      }
      return '';
    },
  };
}
