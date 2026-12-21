import { clamp, MAX_ANGLE, MIN_PUSH, FULL_PUSH } from './rink.js';

// Each palm, fingertip and controller has its own point of first contact.
// The first point to move forward owns the stroke. A resting hand can't
// block the other one, and changing sources can't add distance to a shot.
function touching(p, start, scale) {
  const back = p.z - start.z, height = p.y - start.y;
  return Math.abs(p.x - start.x) < .06 * scale + .046 &&
    back > -.055 * scale && back < .088 * scale + .04 &&
    height > -.045 && height < .12 * scale + .055;
}

function jumped(p, last) {
  return Math.hypot(p.x - last.x, p.z - last.z, p.y - last.y) > .088;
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
    this.armed = false;
    this.still = this.peak = this.lost = 0;
  }

  // No dwell, pinch or button. Establish a baseline as soon as the hand
  // touches the back or feet, including when it is already moving.
  contact(points, start, scale) {
    for (const key of this.contacts.keys()) {
      if (!points.has(key)) this.contacts.delete(key);
    }
    for (const [key, p] of points) {
      const c = this.contacts.get(key);
      if (c && !jumped(p, c.last)) {
        const forward = c.z - p.z, sideways = Math.abs(p.x - c.x);
        if (forward > .006 && forward > .52 * sideways) {
          this.source = key;
          this.x = this.x0 = c.x;
          this.z = this.z0 = c.z;
          this.last = c.last;
          this.armed = true;
          this.contacts.clear();
          return;
        }
        if (touching(p, start, scale) && forward >= 0 && sideways < .018) {
          c.last = p;
          continue;
        }
      }
      if (touching(p, start, scale)) this.contacts.set(key, { x: p.x, z: p.z, last: p });
      else this.contacts.delete(key);
    }
    this.armed = this.contacts.size > 0;
  }

  read(dt, hands, start, scale, touches = []) {
    const points = new Map();
    for (const h of hands) {
      const palm = h.shape?.palm;
      const { x, y, z } = palm ?? h;
      if (Number.isFinite(x + y + z)) {
        points.set(h.id + (palm ? '-palm' : '-grip'), { x, y, z, buzz: h.buzz });
      }
    }
    for (const tip of touches) {
      if (hands.some(h => h.id === tip.id && h.hand === false)) continue;
      if (Number.isFinite(tip.x + tip.y + tip.d)) {
        points.set(tip.id + '-tip', { x: tip.x, y: tip.y, z: tip.d });
      }
    }
    if (!this.source) {
      this.contact(points, start, scale);
      if (!this.source) return;
    }
    const p = points.get(this.source);
    if (!p) {
      this.lost += dt;
      if (this.lost > .085) this.reset();
      return;
    }
    if (jumped(p, this.last) || Math.abs(p.x - start.x) > .29 ||
        p.y < start.y - .092 || p.z > this.z0 + .06) {
      this.reset(); return;
    }
    this.lost = 0;
    this.last = p;
    const k = 1 - Math.exp(-dt / .021);
    this.x += (p.x - this.x) * k; this.z += (p.z - this.z) * k;
    // Remember the farthest point through a lift or withdrawal. Distance
    // controls power regardless of speed, and a slight sideways drift is fine.
    const forward = this.z0 - this.z;
    const dx = (this.x - this.x0) * .58;
    const travel = Math.hypot(forward, dx);
    if (forward > .9 * Math.abs(dx) && travel > this.peak + .0015) {
      if (!this.preview) p.buzz?.(.13, 17);
      this.peak = travel;
      this.peakForward = forward;
      this.preview = { angle: clamp(Math.atan2(dx, forward) * .62, -MAX_ANGLE, MAX_ANGLE),
        push: Math.min(travel, FULL_PUSH) };
      this.still = 0;
    } else this.still += dt;
    const lifted = p.y > start.y + .202;
    if (this.peak >= MIN_PUSH && (lifted || this.still > .145 ||
        forward < this.peakForward - .019 || this.peak >= FULL_PUSH)) {
      const shot = this.preview;
      p.buzz?.(.27, 28);
      this.reset();
      return shot;
    }
    if (lifted || forward < -.005 || this.still > .23) this.reset();
  }
}
