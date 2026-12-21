import { clamp, MAX_ANGLE, MIN_PUSH, FULL_PUSH } from './rink.js';

// Reaching the bird, pushing it and releasing it are separate. All distances
// here are real metres, even when playing on a smaller wall.
const FORWARD = Math.max(.055, MIN_PUSH), STOP = .15, TRACKING_GRACE = .16;

function touching(p, start, scale) {
  const back = p.z - start.z, height = p.y - start.y;
  return Math.abs(p.x - start.x) < .06 * scale + .04 &&
    back > -.055 * scale && back < .088 * scale + .035 &&
    height > -.035 && height < .12 * scale + .035;
}

function distance(p, q) {
  return Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z);
}

// A fingertip can make contact, but use the palm's translation when available.
// Otherwise an opening finger can push a whole bird while the hand stays put.
function samples(hands, touches) {
  const points = new Map();
  for (const h of hands) {
    const palm = h.shape?.palm;
    const tip = h.hand !== false && touches.find(t => t.id === h.id);
    const finger = tip && { x: tip.x, y: tip.y, z: tip.d };
    const point = palm ?? (h.hand && finger ? finger : h);
    const kind = palm ? 'palm' : point === finger ? 'tip' : 'grip';
    const { x, y, z } = point;
    if (Number.isFinite(x + y + z)) {
      points.set(h.id + kind, { x, y, z, finger, buzz: h.buzz });
    }
  }
  for (const t of touches) {
    if (!hands.some(h => h.id === t.id) && Number.isFinite(t.x + t.y + t.d)) {
      points.set(t.id + 'tip', { x: t.x, y: t.y, z: t.d });
    }
  }
  return points;
}

function anchor(c, p) {
  c.origin = p;
  c.x = p.x; c.z = p.z;
  c.peak = c.forward = c.still = 0;
  c.preview = null;
}

export class Push {
  constructor() {
    this.contacts = new Map();
    this.reset();
  }

  reset() {
    this.contacts.clear();
    this.source = null;
    this.preview = null;
    this.armed = this.committed = false;
    this.lost = 0;
  }

  // Don't count the approach from outside as part of a push. A hand that
  // comes to rest can start wherever it touched. An uninterrupted sweep
  // starts at the bird's back, so reaching up to its feet can't fire it.
  place(c, p, start, scale, dt) {
    const onBird = touching(p, start, scale) || (p.finger && touching(p.finger, start, scale));
    if (!onBird) {
      c.restZ = c.steady = null;
      return false;
    }
    if (!c.last || p.z <= start.z) {
      anchor(c, p);
    } else {
      // Measure settling along the ice only. Raw joint noise in three
      // axes can otherwise prevent a perfectly usable touch from settling.
      const k = 1 - Math.exp(-dt / .03);
      c.x = c.restZ == null ? p.x : c.x + (p.x - c.x) * k;
      c.z = c.restZ == null ? p.z : c.z + (p.z - c.z) * k;
      if (c.restZ == null || Math.abs(c.restZ - c.z) > .0045) {
        c.restZ = c.z;
        c.quiet = 0;
      } else c.quiet += dt;
      // For a precise stop (especially a controller), don't throw away
      // the beginning of the push while the filtered sample catches up.
      if (!c.steady || Math.abs(c.steady.z - p.z) > .0015) {
        c.steady = p;
        c.stopped = 0;
      } else c.stopped += dt;
      if (c.stopped >= .045) anchor(c, p);
      else if (c.quiet >= .09) anchor(c, { x: c.x, y: p.y, z: c.z });
    }
    return !!c.origin;
  }

  read(dt, hands, start, scale, touches = [], frameGap = dt) {
    // Simulation dt is capped by PlayWall. On a short render stall, accept
    // only continuous poses. A suspension always needs a fresh stroke.
    if (frameGap > .75) { this.reset(); return; }
    const points = samples(hands, touches);
    if (this.source && !points.has(this.source)) {
      // Missing samples aren't a release. Never borrow the other hand's pose.
      this.lost += frameGap;
      if (this.lost > TRACKING_GRACE) this.reset();
      return;
    }
    const resumed = this.lost > 0 || frameGap > .3;
    this.lost = 0;
    for (const key of this.contacts.keys()) {
      if (!points.has(key)) this.contacts.delete(key);
    }
    this.armed = false;
    this.preview = null;
    for (const [key, p] of points) {
      if (this.source && this.source !== key) continue;
      let c = this.contacts.get(key);
      const jump = c && distance(c.last, p);
      // A brisk lift or pullback may skip over the usual release threshold.
      // Use the last good shot, never the retreating hand's position.
      const discontinuity = resumed && jump > .035;
      // A fingertip touching the ice can put its palm well above the bird.
      const lifted = c?.origin && p.y > Math.max(start.y + .202, c.origin.y + .07);
      if (this.committed && !discontinuity && jump < .19 && (lifted || p.z > c.last.z + .035)) {
        return this.release(c, p);
      }
      if (discontinuity || jump > .088 || (!this.committed && c && c.last.z - p.z > .045) ||
          p.y < start.y - .092 || Math.abs(p.x - start.x) > .35) {
        if (this.committed) { this.reset(); return; }
        c = null;
      }
      if (!c) {
        c = {};
        this.contacts.set(key, c);
      }
      if (!c.origin) {
        if (this.place(c, p, start, scale, dt)) this.armed = true;
        c.last = p;
        continue;
      }
      const base = c.origin;
      c.last = p;
      if (!this.committed && (lifted || p.z > base.z + .012 ||
          Math.abs(p.x - base.x) > .035 + 1.9 * Math.max(0, base.z - p.z))) {
        this.contacts.set(key, { last: p });
        continue;
      }
      this.armed = true;
      const k = 1 - Math.exp(-dt / .021);
      c.x += (p.x - c.x) * k; c.z += (p.z - c.z) * k;
      const forward = base.z - c.z, dx = (c.x - base.x) * .58;
      const travel = Math.hypot(forward, dx);
      if (forward > .005 && forward > .9 * Math.abs(dx) && travel > c.peak + .0015) {
        c.peak = travel; c.forward = forward;
        c.preview = { angle: clamp(Math.atan2(dx, forward) * .62, -MAX_ANGLE, MAX_ANGLE),
          push: Math.min(travel, FULL_PUSH) };
        c.still = 0;
      } else c.still += dt;

      // Until a real push, both hands are eligible. A small nudge can pause
      // indefinitely and continue, without firing or losing its distance.
      if (!this.committed && c.forward >= FORWARD) {
        this.source = key;
        this.committed = true;
        p.buzz?.(.13, 17);
      }
      if (this.committed) {
        if (c.still > STOP || forward < c.forward - .019 || c.peak >= FULL_PUSH) {
          return this.release(c, p);
        }
        this.preview = c.preview;
        return;
      }
      if (c.peak > (this.preview?.push ?? 0)) this.preview = c.preview;
    }
  }

  release(c, p) {
    p.buzz?.(.27, 28);
    this.reset();
    return c.preview;
  }
}
