// Wall coordinates. Open-palm strokes cross a plane, unlike IWSDK's fingertip poke.
export const TAIL = .443, BUTTON_X = .183, BUTTON_Z = .342;
export function placement(glass, baseEyeY, width) {
  const scale = Math.max(.81,Math.min(1.04,width/.92));
  return { baseEyeY, scale, y: baseEyeY-.435, z: glass+.012 };
}

const slot = () => ({ valid: false, armed: false, x: 0, y: 0, z: 0 });
export function detector(fit) {
  const left = slot(), right = slot();
  let lock = 0;
  function stroke(p, hand, dt, won) {
    const shape = hand?.shape;
    const point = shape?.palm ?? hand;
    if (!point || shape?.curl > .62 || shape?.normal?.y > .45 || dt <= 0 || dt > .09) {
      p.valid = p.armed = false;
      return false;
    }
    const x = point.x/fit.scale, y = (point.y-fit.y)/fit.scale, z = (point.z-fit.z)/fit.scale;
    const dy = p.y-y;
    // Sweep the palm pad through the top of the paddle. Require a new lift even on a miss.
    let hit = false;
    const contact = .117;
    if (p.valid && p.armed && y <= contact && p.y > contact) {
      const f = (p.y-contact)/dy;
      const hx = p.x+(x-p.x)*f, hz = p.z+(z-p.z)*f;
      p.armed = false;
      if (dy > .16*dt && dy < .32 && !lock) {
        hit = (hx/.119)**2 + ((hz-TAIL)/.105)**2 <= 1 ||
          (won && (hx-BUTTON_X)**2+(hz-BUTTON_Z)**2 <= .086**2);
      }
    }
    if (y > contact+.031) p.armed = true;
    p.x = x; p.y = y; p.z = z; p.valid = true;
    return hit;
  }
  return function sample(dt,hands,won) {
    lock = Math.max(0,lock-dt);
    let a, b;
    for (let i = 0; i < hands.length; i++) {
      if (hands[i].id === 'left') a = hands[i];
      else b = hands[i];
    }
    const l = stroke(left,a,dt,won), r = stroke(right,b,dt,won);
    if (!l && !r) return false;
    lock = .155;
    (l ? a : b).buzz?.(.24,25);
    return true;
  };
}
