// The tree's light: each potion that reaches the tree is one big burst.
// Up to BURSTS overlap; a new one takes the oldest slot. Between bursts the
// tree keeps a slow glowing breath in the colours it has drunk.
// Pure bookkeeping on plain {x,y,z,w} vectors and {r,g,b} colours, so it is
// unit tested without three.js. Times are the garden clock (magic.time).

export const BURSTS = 3;
export const FLOW_SPEED = .55;   // the front on the bark, in flow units (0..1) per second
export const WAVE_SPEED = 1.7;   // the front through the room's leaves, metres per second
export const BURST_LIFE = 7;     // seconds until a burst has fully faded
const IDLE = { r: 1, g: .34, b: .055 };   // warm amber before the first potion
const REST = .32;                // the breath keeps this much of the last colour

export function createPulse(bursts, afterglow) {
  // bursts: BURSTS vec4s (rgb * strength, start time); afterglow: a colour.
  for (const b of bursts) { b.x = b.y = b.z = 0; b.w = -100; }
  const target = { ...IDLE };
  let base = .35;
  return {
    // rgb 0..1, strength 0..1 (1 = a potion reaching the tree).
    trigger(rgb, time, strength = 1) {
      let slot = bursts[0];
      for (const b of bursts) if (b.w < slot.w) slot = b;
      slot.x = rgb.r * strength; slot.y = rgb.g * strength; slot.z = rgb.b * strength; slot.w = time;
      // The breath slowly takes on the new colour.
      const k = .55 * strength;
      target.r += (rgb.r - target.r) * k; target.g += (rgb.g - target.g) * k; target.b += (rgb.b - target.b) * k;
      base = Math.min(1, base + .25 * strength);
      return slot;
    },
    // How bright the tree is right now (0..~1.5): for sound and lights.
    surge(time) {
      let s = 0;
      for (const b of bursts) {
        const age = time - b.w;
        if (age < 0 || age > BURST_LIFE) continue;
        s += Math.max(b.x, b.y, b.z) * Math.exp(-age * .9) * Math.min(1, age * 6);
      }
      return s;
    },
    update(dt) {
      base += (REST - base) * (1 - Math.exp(-dt * .15));
      const k = 1 - Math.exp(-dt * 1.5);
      afterglow.r += (target.r * base - afterglow.r) * k;
      afterglow.g += (target.g * base - afterglow.g) * k;
      afterglow.b += (target.b * base - afterglow.b) * k;
    },
  };
}
