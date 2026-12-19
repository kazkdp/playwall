import { Vector3 } from 'three';

// A light verlet chain between the fixed sky pivot and the ball's shackle.
// When it is loaded it stays taut and straight, like a real wrecking-ball
// chain. A kick (release, impact, the dock catch) lets it go briefly slack,
// so the links whip, ripple and settle instead of staying a rigid rod.
export const NODES = 18;
const STEP = 1 / 120, DAMP = .992, ITERATIONS = 10, GRAVITY = -9.81;

export function rope() {
  const pos = Array.from({ length: NODES + 1 }, () => new Vector3());
  const prev = Array.from({ length: NODES + 1 }, () => new Vector3());
  const d = new Vector3(), line = new Vector3(), tip = new Vector3();
  let slack = 0, carry = 0, ready = false;

  function settle(a, b) {
    for (let i = 0; i <= NODES; i++) {
      pos[i].lerpVectors(a, b, i / NODES);
      prev[i].copy(pos[i]);
    }
    ready = true;
  }

  function substep(a, b) {
    const g = GRAVITY * STEP * STEP;
    for (let i = 1; i < NODES; i++) {
      const p = pos[i], q = prev[i];
      const vx = (p.x - q.x) * DAMP, vy = (p.y - q.y) * DAMP, vz = (p.z - q.z) * DAMP;
      q.copy(p);
      p.x += vx; p.y += vy + g; p.z += vz;
    }
    pos[0].copy(a);
    pos[NODES].copy(b);
    const rest = a.distanceTo(b) * (1 + slack) / NODES;
    for (let k = 0; k < ITERATIONS; k++) {
      for (let i = 0; i < NODES; i++) {
        const p = pos[i], q = pos[i + 1];
        d.subVectors(q, p);
        const len = d.length();
        if (len < 1e-9) continue;
        const wp = i === 0 ? 0 : 1, wq = i + 1 === NODES ? 0 : 1, w = wp + wq;
        if (!w) continue;
        d.multiplyScalar((len - rest) / len / w);
        p.addScaledVector(d, wp);
        q.addScaledVector(d, -wq);
      }
    }
    // The ball's weight keeps a loaded chain straight: pull the nodes
    // towards the line in proportion to how taut it is.
    const taut = Math.max(0, 1 - slack / .006) * .35;
    if (taut > 0) {
      for (let i = 1; i < NODES; i++) {
        line.lerpVectors(a, b, i / NODES);
        pos[i].lerp(line, taut);
      }
    }
  }

  return {
    pos,
    get slack() { return slack; },
    kick(amount) { slack = Math.max(slack, Math.min(.03, amount)); },
    update(dt, a, b) {
      if (!ready || !Number.isFinite(b.x + b.y + b.z)) settle(a, b);
      slack *= Math.exp(-3.2 * dt);
      if (slack < 1e-5) slack = 0;
      carry = Math.min(carry + dt, 4 * STEP);
      // Move the shackle progressively across the physics ticks instead
      // of jumping the full frame distance on the first link solve.
      for (let steps = Math.floor(carry / STEP); steps > 0; steps--) {
        tip.copy(pos[NODES]).lerp(b, 1 / steps);
        substep(a, tip);
        carry -= STEP;
      }
      for (let i = 1; i < NODES; i++) {
        if (!Number.isFinite(pos[i].x + pos[i].y + pos[i].z)) { settle(a, b); break; }
      }
    },
    // Arc length of the polyline, measured from the shackle end.
    length() {
      let sum = 0;
      for (let i = 0; i < NODES; i++) sum += pos[i].distanceTo(pos[i + 1]);
      return sum;
    },
  };
}
