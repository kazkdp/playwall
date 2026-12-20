// Each mechanism moves real collision bodies. The ordinary support graph
// takes over again when a moving piece is hit or loses its last support.
export function mechanism(design, scene, cue) {
  const t = design.trick;
  if (!t) return null;
  if (t.type === 'roll') return chute(t, scene, cue);
  return hinge(t, scene, cue);
}

function hinge(t, scene, cue) {
  const b = scene.blocks, deck = b[t.deck], bridge = t.type === 'bridge';
  const A = b[bridge ? t.left : t.gate], B = b[bridge ? t.right : t.pivot];
  const length = Math.abs(B.x - A.x);
  let pivot, loose, safe, elapsed, limit, side, center, landed;

  function reset() {
    pivot = loose = safe = null;
    elapsed = 0;
    landed = false;
  }

  // Local coordinates are relative to the foot of the board at its hinge.
  function attach(block, x, y, angle) {
    const c = Math.cos(angle), s = Math.sin(angle);
    block.x = pivot.x + x * c - y * s;
    block.y = pivot.y + pivot.hy + y * c + x * s;
    block.rz = angle;
  }

  function step(dt) {
    if (deck.awake || (A.awake && B.awake) || (!A.awake && !B.awake)) return;
    if (!pivot) {
      pivot = A.awake ? B : A;
      side = Math.sign((A.awake ? A : B).x - pivot.x);
      center = deck.x - pivot.x;
      if (bridge) {
        loose = b[A.awake ? t.pink : t.mint];
        safe = b[A.awake ? t.mint : t.pink];
        // The stop leaves the remaining walkway above the return arc.
        limit = Math.asin(Math.min(.48, .151 / (deck.hx + Math.abs(center))));
      } else {
        loose = b[t.seat];
        // Breaking the far leg first leaves the jelly balanced on the gate.
        if (pivot === A) {
          safe = loose;
          loose = null;
        }
        limit = Math.asin(Math.min(.86, .297 / (length * 1.16)));
      }
      cue('tip', deck);
    }
    elapsed += dt;
    const duration = bridge ? .255 : .39;
    const u = Math.min(1, elapsed / duration), after = Math.max(0, elapsed - duration);
    const rebound = .145 * Math.exp(-13 * after) * Math.sin(29 * after);
    const angle = -side * limit * (u * u - rebound);
    attach(deck, center, deck.hy, angle);
    if (safe && !safe.awake) attach(safe, 0, deck.h + safe.hy, angle);
    if (loose && !loose.awake) {
      const slide = Math.min(1, elapsed / .48);
      const dx = bridge ? length + .82 * (deck.hx + Math.abs(center) - length) * slide ** 2
        : length * (1.055 + .08 * u * u);
      attach(loose, side * dx, deck.h + loose.hy, angle);
      if (bridge && slide >= 1) scene.wake(loose, side * .88, .04, .36);
    }
    if (!landed && u === 1) {
      landed = true;
      cue('stop', deck);
    }
  }
  return { reset, step };
}

function chute(t, scene, cue) {
  const b = scene.blocks, fruit = b[t.orange], ramp = b[t.ramp], peg = b[t.peg], can = b[t.can];
  const side = Math.sign(can.x - fruit.x), slope = Math.abs(ramp.tilt);
  const c = Math.cos(slope), s = Math.sin(slope);
  // A rolling solid sphere accelerates at 5/7 of gravity down the ramp.
  const acceleration = 9.81 * s * 5 / 7;
  const run = ramp.hx - (side * (fruit.x - ramp.x) - s * fruit.hy) / c;
  const rollTime = Math.sqrt(2 * run / acceleration);
  let time, x, y;

  function reset() {
    time = 0;
  }

  function step(dt) {
    if (!peg.awake || fruit.awake || ramp.awake) return;
    if (!time) {
      x = fruit.x;
      y = fruit.y;
      cue('roll', fruit);
    }
    time += dt;
    const rolling = Math.min(time, rollTime), air = time - rolling;
    const velocity = acceleration * rolling;
    const distance = velocity * (.5 * rolling + air);
    fruit.x = x + side * c * distance;
    fruit.y = y - s * distance - 4.905 * air * air;
    fruit.rz = -side * distance / fruit.hy;
    const dx = Math.max(0, Math.abs(fruit.x - can.x) - can.hx);
    const dy = Math.max(0, Math.abs(fruit.y - can.y) - can.hy);
    const dz = Math.max(0, Math.abs(fruit.z - can.z) - can.hz);
    if (!can.awake && dx * dx + dy * dy + dz * dz <= fruit.hy ** 2) {
      scene.wake(can, 0, .73, 0, true);
      scene.wake(fruit, side * .86, 1.48, .68);
      cue('juice', can);
    } else if (air > .28) {
      scene.wake(fruit, side * velocity * c, -velocity * s - 9.81 * air, 0);
    }
  }
  return { reset, step };
}
