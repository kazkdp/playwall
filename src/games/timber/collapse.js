// All dimensions in metres. Authoring data gives the resting centre and full
// extents. Only the moving and delayed lists run in an otherwise idle scene.
// A `rock` is hard rock candy: it never falls, and the ball clonks off it.
export const MAX_BLOCKS = 68, HITSTOP = .038, FIZZ = .8;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function distance2(x, y, z, b) {
  const dx = Math.max(0, Math.abs(x - b.x) - b.hx);
  const dy = Math.max(0, Math.abs(y - b.y) - b.hy);
  const dz = Math.max(0, Math.abs(z - b.z) - b.hz);
  return dx * dx + dy * dy + dz * dz;
}

// Exact capsule/AABB test. Between successive plane crossings the closest
// point on each axis is affine, so squared distance is a simple quadratic.
function crossing(x, v, h, t) {
  if (!v) return 1;
  const a = ((v > 0 ? -h : h) - x) / v;
  if (a > t) return a;
  const b = ((v > 0 ? h : -h) - x) / v;
  return b > t ? b : 1;
}
export function swept(a, end, r, b) {
  const x = a.x - b.x, y = a.y - b.y, z = a.z - b.z;
  const u = end.x - a.x, v = end.y - a.y, w = end.z - a.z;
  let lo = 0;
  while (lo < 1) {
    const hi = Math.min(1, crossing(x, u, b.hx, lo), crossing(y, v, b.hy, lo), crossing(z, w, b.hz, lo));
    const mid = (lo + hi) * .5;
    const dx = x + u * mid, dy = y + v * mid, dz = z + w * mid;
    const ex = dx - clamp(dx, -b.hx, b.hx), ey = dy - clamp(dy, -b.hy, b.hy), ez = dz - clamp(dz, -b.hz, b.hz);
    const speed2 = (ex ? u * u : 0) + (ey ? v * v : 0) + (ez ? w * w : 0);
    const t = speed2 ? clamp(mid - (ex * u + ey * v + ez * w) / speed2, lo, hi) : mid;
    if (distance2(a.x + u * t, a.y + v * t, a.z + w * t, b) <= r * r) return true;
    lo = hi;
  }
  return false;
}

export function collapse(layout, halfWidth, floor, emit) {
  if (layout.length > MAX_BLOCKS) throw new RangeError('Fortress exceeds the instance pool');
  const blocks = layout.map((s, id) => ({
    ...s, id, hx: s.w / 2, hy: s.h / 2, hz: s.d / 2,
    radius: Math.hypot(s.w, s.h, s.d) * .5,
    supportedBy: [], supports: [], awake: false, gone: false, delay: 0,
    vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: s.tilt || 0, wx: 0, wy: 0, wz: 0, fuse: 0,
    eat: 0, claim: -1, settled: 0, air: 0, wave: false,
  }));
  for (const b of blocks) {
    // A sloping chute and its load have a known attachment point.
    if (b.mount !== undefined) {
      const parent = blocks[b.mount];
      parent.supports.push(b);
      b.supportedBy.push(parent);
      continue;
    }
    for (const a of blocks) {
      if (a.section !== b.section || a === b || a.kind === 'rotor' || Math.abs(a.x - b.x) >= a.hx + b.hx - 1e-6) continue;
      // The mill axle bears on the rear face of the wheel.
      if (b.kind === 'rotor') {
        if (Math.abs(b.y - a.y) <= a.hy && Math.abs(b.z - b.hz - a.z - a.hz) <= .02) {
          b.supportedBy.push(a);
          a.supports.push(b);
        }
        continue;
      }
      if (Math.abs(a.z - b.z) >= a.hz + b.hz - 1e-6) continue;
      // A gong hangs from its header, all other pieces bear on their base.
      const gap = b.kind === 'gong' ? a.y - a.hy - b.y - b.hy : b.y - b.hy - a.y - a.hy;
      if (Math.abs(gap) > .020001) continue;
      if (a.kind === 'gong') continue;
      b.supportedBy.push(a);
      a.supports.push(b);
    }
  }

  const active = new Array(blocks.length), delayed = new Array(blocks.length);
  const contacts = new Array(blocks.length);
  const rotor = blocks.find(b => b.kind === 'rotor');
  let lastRock = null;
  const rocks = blocks.filter(b => b.kind === 'rock');
  const localA = { x: 0, y: 0, z: 0 }, localB = { ...localA };
  const blade = { ...localA, hx: 0, hy: 0, hz: 0 };
  let spinTime = 0;
  let moving = 0, pending = 0, fallen = 0, notes = 0, quiet = 0, clatterWait = 0;

  function reset() {
    moving = pending = fallen = notes = quiet = clatterWait = 0;
    spinTime = 0;
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i], s = layout[i];
      b.x = s.x; b.y = s.y; b.z = s.z;
      b.awake = b.gone = false;
      b.delay = b.fuse = b.rx = b.ry = b.vx = b.vy = b.vz = b.wx = b.wy = b.wz = 0;
      b.rz = s.tilt || 0;
      b.eat = b.settled = b.air = 0;
      b.wave = false;
      b.claim = -1;
    }
  }

  function lostSupport(b) {
    if (b.awake || b.delay) return;
    let left = Infinity, right = -Infinity, back = Infinity, front = -Infinity;
    for (let i = 0; i < b.supportedBy.length; i++) {
      const a = b.supportedBy[i];
      if (a.awake) continue;
      left = Math.min(left, a.x - a.hx); right = Math.max(right, a.x + a.hx);
      back = Math.min(back, a.z - a.hz); front = Math.max(front, a.z + a.hz);
    }
    if (left === Infinity) {
      b.delay = .015 + (b.id * 13 % 21) * .001;
      delayed[pending++] = b;
    } else if (b.kind === 'hinge') {
      // The hinge can rotate around one remaining leg.
      return;
    } else if (b.w > b.h || b.d > b.h || b.kind === 'roof') {
      const dx = Math.sign(b.x - clamp(b.x, left, right));
      const dz = Math.sign(b.z - clamp(b.z, back, front));
      if (dx || dz) {
        wake(b, .35 * dx, .05, .35 * dz);
        b.wz = -6 * dx;
        b.wx = 6 * dz;
      }
    }
  }

  function blast(source, range, strength) {
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      if (b.section !== source.section || b === source || b.gone) continue;
      const dx = b.x - source.x, dy = b.y - source.y, dz = b.z - source.z;
      const r = Math.hypot(dx, dy, dz);
      if (r > range) continue;
      const force = strength * (1 - .72 * r / range), k = force / Math.max(.06, r);
      if (!b.awake) wake(b, k * dx, force * .68, k * dz, true);
      else {
        b.vx += k * dx; b.vy += force * .4; b.vz += k * dz;
      }
    }
  }

  // Only a direct hit or a blast lights a soda or grants a power. A soda
  // that merely topples stays whole, so a jelly can still gulp it.
  function wake(b, vx, vy, vz, direct = false) {
    if (b.awake || b.kind === 'rock') return;
    b.awake = true;
    b.delay = 0;
    active[moving++] = b;
    fallen++;
    const sign = b.id % 2 ? -1 : 1;
    b.vx = vx; b.vy = vy; b.vz = vz;
    emit?.('wake', b, direct);
    b.wx = vz * 3 - 1.5; b.wy = sign * 3; b.wz = sign * 2 - vx * 3;
    if (b.kind === 'rotor') {
      b.vx = b.vy = b.vz = b.wx = b.wy = 0;
      b.wz = 14.72;
      spinTime = .55;
      emit?.('spin', b);
      // Sweep both flanks and throw each piece tangent to the wheel.
      for (let i = 0; i < blocks.length; i++) {
        const a = blocks[i], dx = a.x - b.x, dy = a.y - b.y;
        if (a === b || a.awake || Math.abs(a.z - b.z) > .46 ||
            Math.hypot(dx, dy) > b.hx + a.radius + .2) continue;
        wake(a, clamp(-dy * 8, -3, 3), 1.75 + dx * 3, -.64);
      }
    } else if (b.kind === 'domino') {
      if (b.tipSide) b.pivotX = b.x;
      b.wx = -10; b.wz = -vx; b.wy = 0;
      b.vz = vz > 0 ? Math.max(.52, vz) : Math.min(-.52, vz); b.vy = Math.min(.18, vy);
      if (quiet > .55) notes = 0;
      quiet = 0;
      emit?.('domino', b, notes++);
    } else if (b.kind === 'keg' && direct) {
      b.fuse = .24;
      b.vx *= .42; b.vz *= .42;
      emit?.('fuse', b);
    } else if (b.kind === 'gong') {
      emit?.('gong', b);
      blast(b, .75, 3.5);
    } else if (direct && b.kind === 'sunbell') {
      emit?.('pickup', b);
    }
    for (let i = 0; i < b.supports.length; i++) lostSupport(b.supports[i]);
  }

  function inWheel(out, point, c, s) {
    const dx = point.x - rotor.x, dy = point.y - rotor.y;
    out.x = c * dx + s * dy;
    out.y = c * dy - s * dx;
    out.z = point.z - rotor.z;
  }

  // Rotate the segment into the current blade frame, leaving the four
  // empty quadrants between the two crossed paddles open to a shot.
  function hitsBlade(a, end, r, time = 0) {
    const angle = rotor.rz + time * .72, c = Math.cos(angle), s = Math.sin(angle);
    inWheel(localA, a, c, s); inWheel(localB, end, c, s);
    blade.hz = rotor.hz;
    blade.hx = rotor.hx; blade.hy = rotor.hy * .16;
    if (swept(localA, localB, r, blade)) return true;
    blade.hx = rotor.hx * .16; blade.hy = rotor.hy;
    return swept(localA, localB, r, blade);
  }

  function intersects(a, end, r, b, time) {
    if (b.awake || Math.max(a.z, end.z) < b.z - b.hz - r ||
        Math.min(a.z, end.z) > b.z + b.hz + r) return false;
    // Test the actual pitched face of a chute or moving shelf. An
    // axis-aligned box here would miss the low end on the return pass.
    if (b === rotor) return hitsBlade(a, end, r, time);
    if (b.rx) {
      const c = Math.cos(b.rx), s = Math.sin(b.rx);
      localA.x = a.x;
      localA.y = b.y + c*(a.y-b.y) + s*(a.z-b.z);
      localA.z = b.z + c*(a.z-b.z) - s*(a.y-b.y);
      localB.x = end.x;
      localB.y = b.y + c*(end.y-b.y) + s*(end.z-b.z);
      localB.z = b.z + c*(end.z-b.z) - s*(end.y-b.y);
      return swept(localA, localB, r, b);
    }
    if (b.rz) {
      const c = Math.cos(b.rz), s = Math.sin(b.rz);
      localA.x = b.x + c * (a.x - b.x) + s * (a.y - b.y);
      localA.y = b.y + c * (a.y - b.y) - s * (a.x - b.x);
      localA.z = a.z;
      localB.x = b.x + c * (end.x - b.x) + s * (end.y - b.y);
      localB.y = b.y + c * (end.y - b.y) - s * (end.x - b.x);
      localB.z = end.z;
      return swept(localA, localB, r, b);
    }
    return swept(a, end, r, b);
  }

  // Read-only prediction. Bisect the first overlapping segment to order
  // contacts even when two neighbouring blocks share that segment.
  const sample = { x: 0, y: 0, z: 0 };
  function firstContact(a, end, r, time) {
    let first = null, earliest = 2;
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      if (!intersects(a, end, r, b, time)) continue;
      let lo = 0, hi = 1;
      for (let j = 0; j < 10; j++) {
        const u = (lo + hi) / 2;
        sample.x = a.x + u * (end.x - a.x);
        sample.y = a.y + u * (end.y - a.y);
        sample.z = a.z + u * (end.z - a.z);
        if (intersects(a, sample, r, b, time)) hi = u;
        else lo = u;
      }
      if (hi < earliest) { first = b; earliest = hi; }
    }
    return first;
  }

  function breakApart(b, contact = false) {
    b.gone = true;
    emit?.('break', b, contact);
  }

  // A star pulls the foundations out in a travelling wave. Keep one
  // pending entry per piece, including pieces already losing support.
  let originX = 0, originZ = 0;
  function cascade(at) {
    originX = at.x;
    originZ = at.z;
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      if (b.awake || b.gone || b.kind === 'rock') continue;
      if (!b.delay) delayed[pending++] = b;
      b.wave = true;
      b.delay = .012 + .19 * Math.hypot(b.x - at.x, b.z - at.z) + .25 * (b.y - floor);
    }
  }

  // Returns a bit mask: 1 when food was hit, 2 when the ball met rock.
  function sweep(a, end, r, vx, vz, power) {
    // Collect the whole contact patch first. A blast from one hit mustn't
    // hide a simultaneous second hit on the same stroke.
    lastRock = null;
    let hits = 0;
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      if (b.gone) continue;
      // A loose pancake in mid-air can still be broken on the backswing.
      // Chocolate bars need a moment to tip into their neighbours.
      if (b.awake && b.kind === 'domino' && b.air < .15) continue;
      if (b.awake && b.crisp && !b.fuse) {
        if (!swept(a, end, r, b)) continue;
      } else if (!intersects(a, end, r, b, 0)) continue;
      if (b.kind === 'rock') lastRock ||= b;
      else contacts[hits++] = b;
    }
    for (let i = 0; i < hits; i++) {
      const b = contacts[i];
      const radial = clamp((b.x - end.x) * 6, -1, 1);
      // Hand the heavy ball's momentum to the snack it hits.
      if (b.awake) {
        b.vx = .62 * vx + radial;
        b.vz = vz * .68;
      } else wake(b, .62 * vx + radial, .55 + .18 * Math.abs(vz), vz * .68, true);
      if (b.crisp && b.kind !== 'keg' && b.kind !== 'domino') breakApart(b, true);
    }
    if (power === 'gong') {
      for (let i = 0; i < hits; i++) {
        const b = contacts[i];
        if (b.kind !== 'gong') emit?.('gong', b);
        blast(b, .78, 3.9);
      }
    }
    return (hits > 0 ? 1 : 0) | (lastRock ? 2 : 0);
  }

  function knock(a) {
    const speed2 = a.vx ** 2 + a.vy ** 2 + a.vz ** 2;
    if (speed2 < .018) return;
    // A second sample at the tipping end carries a tall slab into its neighbour.
    const tip = a.kind === 'domino' ? a.hy * .85 : 0;
    const y = a.y + tip * Math.cos(a.rx), z = a.z + tip * Math.sin(a.rx);
    const r = Math.max(.035, Math.min(a.radius, Math.max(a.hx, a.hz) * .85));
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      if ((a.section !== b.section && a.receiver !== b.id) || b.awake || b.delay || (speed2 < .22 && b.kind !== 'domino')) continue;
      const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
      if (dx * dx + dy * dy + dz * dz > (a.radius + b.radius) ** 2) continue;
      if (dx * a.vx + dy * a.vy + dz * a.vz <= 0) continue;
      if (b === rotor ? !hitsBlade(a, a, r) : distance2(a.x, y, z, b) > r * r) continue;
      const transfer = a.receiver === b.id;
      wake(b, .62 * a.vx, .32, .66 * a.vz, transfer && b.kind === 'keg');
      if (transfer) emit?.('transfer', b, a);
    }
  }

  function step(dt) {
    if (rotor && !rotor.awake) rotor.rz += dt * .72;
    quiet += dt;
    clatterWait = Math.max(0, clatterWait - dt);
    for (let i = pending - 1; i >= 0; i--) {
      const b = delayed[i];
      if (!b.awake && (b.delay -= dt) > 0) continue;
      delayed[i] = delayed[--pending];
      if (b.awake) continue;
      if (b.wave) {
        const a = b.id * 2.4;
        wake(b, (b.x - originX) * 1.32 + .43 * Math.cos(a),
          .86 + .12 * (b.id % 6), (b.z - originZ) * .72 + .56 * Math.sin(a));
      } else wake(b, (b.id % 2 ? -.16 : .16), 0, -.18);
    }
    // Reverse iteration keeps newly woken neighbours for the next tick.
    for (let i = moving - 1; i >= 0; i--) {
      const b = active[i];
      if (b.fuse > 0 && (b.fuse -= dt) <= 1e-8) {
        b.gone = true;
        emit?.('pop', b);
        blast(b, FIZZ, 3.9);
      }
      if (!b.gone) {
        if (b === rotor && spinTime > 0) {
          spinTime -= dt;
          b.rz += b.wz * dt;
          continue;
        }
        // Across the shelf the long edge can hit a shorter neighbour
        // below the tip. Test the leading edge at the receiver's near face.
        if (b.tipSide) {
          b.air += dt;
          const angle = Math.min(Math.PI/2, b.air*(2.4+9*b.air));
          const dx = b.tipSide*Math.sin(angle), dy = Math.cos(angle);
          b.rz = -b.tipSide*angle;
          b.x = b.pivotX + dx*b.hy;
          b.y = floor + dy*b.hy + b.hx*Math.abs(dx);
          const next = blocks[b.receiver];
          const gap = (next.x-b.pivotX)*b.tipSide;
          const reach = gap-next.hx-b.hx*dy;
          if (!next.awake && gap > 0 && Math.abs(next.z-b.z) < next.hz+b.hz &&
              reach <= b.h*Math.abs(dx) &&
              reach*dy <= (next.y+next.hy-floor)*Math.abs(dx)) {
            wake(next, b.tipSide*.73,.18,-.08);
            emit?.('transfer',next,b);
          }
          if (angle >= Math.PI/2) breakApart(b);
          continue;
        }
        // Pivot chocolate bars around the bottom edge. The top reaches
        // the next bar before the bottom can crumble on the counter.
        if (b.kind === 'domino' && b.receiver !== undefined && b.air < .16) {
          b.air += dt;
          const angle = Math.min(Math.PI/2, b.air*10);
          b.rx = -angle;
          b.y = floor + b.hy*Math.cos(angle) + b.hz*Math.sin(angle);
          if (b.air === dt) b.pivotZ = b.z;
          b.z = b.pivotZ - b.hy*Math.sin(angle);
          const next = blocks[b.receiver];
          if (!next.awake && distance2(b.x, floor + b.h*Math.cos(angle),
              b.z - b.hy*Math.sin(angle), next) <= b.hx*b.hx) {
            wake(next, 0, .03, -.74);
            emit?.('transfer', next, b);
          }
          if (angle >= Math.PI/2) breakApart(b);
          continue;
        }
        // A jelly is gulping this piece and owns its position.
        if (b.eat > 0) continue;
        b.vy -= 9.81 * dt;
        b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
        b.rx += b.wx * dt; b.ry += b.wy * dt; b.rz += b.wz * dt;
        if (b.z > -b.radius) { b.z = -b.radius; b.vz *= -.24; }
        const over = Math.abs(b.x) < halfWidth && b.z >= -2.45 && b.z <= -.55;
        if (over && b.y > floor - .05) {
          const h = Math.abs(Math.cos(b.rx)) * b.hy + Math.abs(Math.sin(b.rx)) * b.hz;
          const lean = Math.abs(Math.cos(b.rz)) * h + Math.abs(Math.sin(b.rz)) * b.hx;
          // Rock candy is solid: falling food lands on its top.
          let ground = floor;
          for (let r = 0; r < rocks.length; r++) {
            const k = rocks[r], top = k.y + k.hy;
            if (Math.abs(b.x - k.x) < k.hx && Math.abs(b.z - k.z) < k.hz && b.y - lean > top - .06) {
              ground = Math.max(ground, top);
            }
          }
          const bottom = ground + lean;
          if (b.y <= bottom && b.vy < 0) {
            b.y = bottom;
            if (b.vy < -.55 && !clatterWait) {
              clatterWait = .045;
              emit?.('clatter', b, Math.abs(b.vy));
            }
            if (b.crisp && !b.fuse) breakApart(b);
            b.vy *= -.34;
            b.vx *= .78; b.vz *= .78;
            b.wx *= .74; b.wy *= .74; b.wz *= .74;
          }
        }
        // Discard off-counter debris too, even if thrown towards the glass.
        if (b.crisp) {
          b.air += dt;
          if (!b.gone && b.air > .85) breakApart(b);
        }
        if (!b.gone) knock(b);
        b.settled = Math.abs(b.vy) < .25 && b.y < floor + .5 ? b.settled + dt : 0;
        if (b.y < floor - 3) b.gone = true;
      }
      if (b.gone) active[i] = active[--moving];
    }
  }

  // The leftovers wobble and slump, lowest first, with a cartoon stagger.
  function topple() {
    let any = false;
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      if (b.awake || b.gone || b.delay || b.kind === 'rock') continue;
      b.delay = .12 + .45 * Math.max(0, b.y - b.hy - floor) + (b.id % 5) * .025;
      delayed[pending++] = b;
      any = true;
    }
    if (any) emit?.('teeter', blocks[0]);
    return any;
  }

  return { blocks, wake, sweep, firstContact, step, blast, reset, topple, cascade, get rock() { return lastRock; }, get fallen() { return fallen; } };
}
