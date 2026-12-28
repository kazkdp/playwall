// Positions are PlaySystem stage metres. Sample the fit once, never follow the head.
export const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
export const TILT = .65;
const cos = Math.cos(TILT), sin = Math.sin(TILT), LOCK = Math.PI / 2;

export function fitWheel(width, height, eyeY, glass) {
  const scale = clamp(Math.min(width / 1.1, height / .66), .78, 1.12);
  const center = eyeY - .49 + .325 * scale;
  return { scale, center, glass, y: eyeY - .49, z: glass + .255 * scale, radius: .145 * scale };
}

// A constrained rotary control needs angular deltas and loose curl, which the SDK's
// free-object grab doesn't provide. Use its tracked joints and select state instead.
export function steering(fit) {
  const left = { x: 0, y: 0 }, right = { x: 0, y: 0 };
  const wheel = { angle: 0, held: 0, touch: false, drive: 0 };
  let target = 0, last = 0;
  function sample(hand, slot, bit) {
    const wasHeld = wheel.held & bit;
    const shape = hand.shape;
    const p = shape?.palm ?? hand;
    const dy = p.y - fit.y, dz = p.z - fit.z;
    slot.x = p.x;
    slot.y = cos * dy - sin * dz;
    const r = Math.sqrt(slot.x * slot.x + slot.y * slot.y);
    const gap = Math.hypot(r - fit.radius, sin * dy + cos * dz);
    if (!(r > .04 && gap < (wasHeld ? .17 : .12))) return 0;
    if (gap < .12) wheel.touch = true;
    return hand.active || shape?.pinch > (wasHeld ? .44 : .66) ||
      shape?.curl > (wasHeld ? .2 : .36) ? bit : 0;
  }

  wheel.update = (dt, hands) => {
    wheel.touch = false;
    let held = 0;
    for (let i = 0; i < hands.length; i++) {
      const h = hands[i];
      if (!h.hand) continue;
      if (h.id === 'left') held |= sample(h, left, 1);
      if (h.id === 'right') held |= sample(h, right, 2);
    }
    if (held === 3 && Math.hypot(right.y - left.y, right.x - left.x) < .085) held = 2;
    if (held) {
      const p = held === 1 ? left : right;
      const a = held === 3 ? Math.atan2(right.y - left.y, right.x - left.x) : Math.atan2(p.y, p.x);
      // Rebase on any grip change. Shortest arc also works across the left-hand seam.
      if (held === wheel.held) {
        const delta = Math.atan2(Math.sin(a - last), Math.cos(a - last));
        if (Math.abs(delta) < .95) target = clamp(target + delta, -LOCK, LOCK);
      }
      last = a;
    } else target *= Math.exp(-6 * dt);
    wheel.held = held;
    wheel.angle += (target - wheel.angle) * (1 - Math.exp(-23 * dt));
    wheel.drive = -wheel.angle / LOCK;
  };
  return wheel;
}
