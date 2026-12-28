// Positions are PlaySystem stage metres. Fit while parked, then lock both assemblies for the whole race.
export const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
export const TILT = .65;
const cos = Math.cos(TILT), sin = Math.sin(TILT), LOCK = 1.04;

const HUB_DROP = .34, VIEW_DROP = .075;
const depth = (eyeZ,glass) => glass + clamp(eyeZ - glass - .40, .30, .62);

export function fitWheel(width, height, eyeY, glass, eyeZ = .79) {
  const scale = clamp(Math.min(width / 1.1, height / .66), .78, 1.12);
  return {
    scale, glass, center: eyeY - VIEW_DROP, y: eyeY - HUB_DROP, z: depth(eyeZ,glass),
    radius: .145 * Math.min(scale,1),
  };
}

// Ignore head bob. Accommodate a player who stood up after picking the ride.
// No moving targets while the hands are on or near the rim.
export function settleFit(fit, eye, dt) {
  if (!Number.isFinite(eye.y) || !Number.isFinite(eye.z) || eye.z <= fit.glass) return;
  const k = 1 - Math.exp(-9 * dt);
  const dy = eye.y - HUB_DROP - fit.y;
  const dz = depth(eye.z,fit.glass) - fit.z;
  if (Math.abs(dy) > .018) {
    fit.y += dy*k;
    fit.center = fit.y + HUB_DROP - VIEW_DROP;
  }
  if (Math.abs(dz) > .018) fit.z += dz*k;
}

// A constrained rotary control needs angular deltas and loose curl, which the SDK's
// free-object grab doesn't provide. Use its tracked joints and select state instead.
export function steering(fit) {
  const left = { x: 0, y: 0 }, right = { x: 0, y: 0 };
  const wheel = { angle: 0, held: 0, touch: false, drive: 0, tracked: false };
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
    if (!(r > fit.radius*.48 && gap < (wasHeld ? .125 : .085))) return 0;
    if (gap < .085) wheel.touch = true;
    return hand.active || shape?.pinch > (wasHeld ? .44 : .66) ||
      shape?.curl > (wasHeld ? .2 : .36) ? bit : 0;
  }

  wheel.update = (dt, hands) => {
    wheel.touch = false;
    wheel.tracked = false;
    let held = 0;
    for (let i = 0; i < hands.length; i++) {
      const h = hands[i];
      const p = h.shape?.palm ?? h;
      if (!h.hand || !Number.isFinite(p.x+p.y+p.z)) continue;
      wheel.tracked = true;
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
    } else if (wheel.tracked) target *= Math.exp(-6 * dt);
    wheel.held = held;
    wheel.angle += (target - wheel.angle) * (1 - Math.exp(-23 * dt));
    // Small straight-ahead dead zone, full outside lane at about 53 degrees.
    wheel.drive = -Math.sign(wheel.angle)*Math.max(0, Math.abs(wheel.angle)-.042)/(LOCK-.042);
  };
  return wheel;
}
