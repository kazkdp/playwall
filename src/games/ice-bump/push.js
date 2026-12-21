import { clamp, MAX_ANGLE, MIN_PUSH, FULL_PUSH } from './rink.js';

// Open-hand strokes have no pinch or button edge. Latch one source only
// after a short dwell behind the tail. A missing sample can never release.
export class Push {
  reset() {
    this.id = null;
    this.preview = null;
    this.armed = false;
  }

  constructor() { this.reset(); }

  read(dt, hands, start, scale) {
    if (!this.id) {
      for (const h of hands) {
        const p = h.shape?.palm ?? h;
        const back = p.z - start.z;
        if (Math.abs(p.x - start.x) < .106 && back > .024 * scale && back < .21 &&
            p.y - start.y > -.047 && p.y - start.y < .17) {
          this.id = h.id; this.palm = !!h.shape?.palm;
          this.x = this.lastX = this.x0 = p.x;
          this.z = this.lastZ = this.z0 = p.z;
          this.lastY = p.y;
          this.dwell = this.still = this.peak = this.lost = 0;
          break;
        }
      }
      return;
    }
    const hand = hands.find(h => h.id === this.id);
    const p = this.palm ? hand?.shape?.palm : hand;
    if (!p || !Number.isFinite(p.x + p.y + p.z)) {
      this.lost += dt;
      if (this.lost > .085) this.reset();
      return;
    }
    if (Math.hypot(p.x - this.lastX, p.z - this.lastZ, p.y - this.lastY) > .088 ||
        Math.abs(p.x - start.x) > .26 || p.y < start.y - .092 || p.z > this.z0 + .082) {
      this.reset(); return;
    }
    this.lost = 0;
    this.lastX = p.x; this.lastY = p.y; this.lastZ = p.z;
    const k = 1 - Math.exp(-dt / .032);
    this.x += (p.x - this.x) * k; this.z += (p.z - this.z) * k;
    if (!this.armed) {
      if (p.y > start.y + .185 || Math.hypot(p.x - this.x0, p.z - this.z0) > .038) {
        this.reset(); return;
      }
      this.dwell += dt;
      if (this.dwell < .085) return;
      this.armed = true;
      hand.buzz?.(.13, 17);
    }
    // Net displacement suppresses tremor and pumping. The peak survives
    // the little backwards motion of fingers lifting away.
    const forward = this.z0 - this.z;
    const dx = (this.x - this.x0) * .58;
    const travel = Math.hypot(forward, dx);
    if (forward > .006 && forward > .9 * Math.abs(dx) && travel > this.peak + .0018) {
      this.peak = travel;
      this.peakForward = forward;
      this.preview = { angle: clamp(Math.atan2(dx, forward) * .62, -MAX_ANGLE, MAX_ANGLE),
        push: Math.min(travel, FULL_PUSH) };
      this.still = 0;
    } else this.still += dt;
    const lifted = p.y > start.y + .202;
    if (this.peak >= MIN_PUSH && (lifted || this.still > .19 ||
        forward < this.peakForward - .024 || this.peak >= FULL_PUSH)) {
      const shot = this.preview;
      hand.buzz?.(.27, 28);
      this.reset();
      return shot;
    }
    if (lifted || (this.peak > .01 && forward < -.005)) this.reset();
  }
}
