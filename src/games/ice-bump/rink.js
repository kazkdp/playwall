// The model uses metres along the ice (+s away from the player), independent
// of the wall transform. There is no rigid-body system in PlayWall's world.
// The computer and the live match run this same fixed-step solver.
export const R = .083, HALF = .43, NEAR = -.215, FAR = 3.14, FISH = 2.58;
export const STEP = 1 / 120, DRAG = 1.37, MAX_ANGLE = .51;
export const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
export const distance = b => Math.hypot(b.x, b.s - FISH);
export const resting = b => b.vx === 0 && b.vs === 0;

export function sheet(mode = '') {
  const posts = [];
  for (const side of [-1, 1]) {
    if (mode === 'banks') posts.push({ x: side * .94, s: 1.42, r: .65, spin: 0 });
    if (mode === 'mill') posts.push({ x: side * .226, s: 1.42 + side * .18, r: .074, spin: side * 4 });
  }
  return { drag: mode === 'fast' ? 1.09 : DRAG, posts };
}

export function layout(width, height, floor, eye) {
  const scale = Math.min(1, (width - .045) / .98);
  const y = clamp(Math.max(floor + .68, eye - .61), -height / 2 + .07, height / 2 - .16);
  return { y, scale, z: .465 };
}

export function bird(id, team, x = 0, s = 0) {
  return { id, team, x, s, vx: 0, vs: 0, yaw: Math.PI, spin: 0 };
}

// A soft shoulder around button weight. 16 cm reaches the fish, with
// 8 cm more stroke reserved for hits. A light tap still clears the hack.
export const MIN_PUSH = .046, FULL_PUSH = .24;
export function range(push) {
  const t = push - .16;
  return FISH + t * (8 + (t < 0 ? -96 : 245) * t);
}
export function strokeFor(path) {
  let lo = MIN_PUSH, hi = FULL_PUSH;
  for (let i = 0; i < 14; i++) {
    const p = (lo + hi) / 2;
    if (range(p) < path) lo = p;
    else hi = p;
  }
  return (lo + hi) / 2;
}

// A very short previous shot or a ricochet may block the usual spot.
// Keep all six on the ice. Use a clear neighbouring launch spot if needed.
export function startSpot(board) {
  for (const s of [0, -.13]) {
    for (const x of [0, -.17, .17, -.34, .34]) {
      if (board.every(b => Math.hypot(b.x - x, b.s - s) > 2 * R + .002)) return { x, s };
    }
  }
  return { x: 0, s: 0 };
}

// Follow the hand until touching a resting bird. Additional travel is
// still counted towards power but never drags a bird through a blocker.
export function delivery(board, start, angle, push, scale) {
  const dx = Math.sin(angle), ds = Math.cos(angle);
  let travel = push / scale;
  if (dx) travel = Math.min(travel, (HALF - R - Math.sign(dx) * start.x) / Math.abs(dx));
  for (const b of board) {
    const x = b.x - start.x, s = b.s - start.s;
    const along = x * dx + s * ds, cross = x * ds - s * dx;
    if (along > 0 && Math.abs(cross) < 2 * R) {
      travel = Math.min(travel, Math.max(0, along - Math.sqrt(4 * R * R - cross * cross)));
    }
  }
  return { x: start.x + dx * travel, s: start.s + ds * travel, travel, angle, push };
}

export function launch(b, shot) {
  const speed = Math.sqrt(2 * DRAG * Math.max(.05, range(shot.push) - shot.travel));
  b.x = shot.x; b.s = shot.s;
  b.vx = Math.sin(shot.angle) * speed; b.vs = Math.cos(shot.angle) * speed;
  b.yaw = Math.PI - shot.angle;
  b.spin = -shot.angle * 1.65;
  return b;
}

// Time of first circle contact. Only closing pairs participate, including
// those already touching in a packed house. Normals point toward the mover.
function contact(x, s, vx, vs, radius) {
  const closing = -(x * vx + s * vs);
  if (closing <= 1e-10) return Infinity;
  const gap = x * x + s * s - radius * radius;
  if (gap <= 0) return 0;
  const d = closing * closing - gap * (vx * vx + vs * vs);
  return d < 0 ? Infinity : gap / (closing + Math.sqrt(d));
}

function coast(board, time) {
  for (const b of board) {
    b.x += b.vx * time; b.s += b.vs * time;
    b.yaw += b.spin * time;
  }
}

function collide(board, posts, hit) {
  let left = STEP;
  // Re-scan after each impulse, so even several touching stones transfer
  // momentum within this step. Bound the work in degenerate contact stacks.
  for (let pass = 0; pass < 24 && left > 1e-10; pass++) {
    let first = left, a, other, post, nx = 0, ns = 0;
    for (let i = 0; i < board.length; i++) {
      const b = board[i];
      if (!resting(b)) {
        const sx = Math.sign(b.vx), ss = Math.sign(b.vs);
        const tx = sx ? (sx * (HALF - R) - b.x) / b.vx : Infinity;
        const ts = ss ? ((ss > 0 ? FAR - R : NEAR + R) - b.s) / b.vs : Infinity;
        if (Math.min(tx, ts) <= first) {
          first = Math.max(0, Math.min(tx, ts)); a = b; other = post = null;
          nx = tx < ts ? -sx : 0; ns = tx < ts ? 0 : -ss;
        }
        for (const p of posts) {
          const t = contact(b.x - p.x, b.s - p.s, b.vx, b.vs, R + p.r);
          if (t <= first) { first = t; a = b; post = p; other = null; }
        }
      }
      for (let j = 0; j < i; j++) {
        const c = board[j];
        const t = contact(b.x - c.x, b.s - c.s, b.vx - c.vx, b.vs - c.vs, 2 * R);
        if (t <= first) { first = t; a = b; other = c; post = null; }
      }
    }
    coast(board, first); left -= first;
    if (!a) break;
    const obstacle = other || post;
    if (obstacle) {
      const x = a.x - obstacle.x, s = a.s - obstacle.s, length = Math.hypot(x, s);
      nx = x / length; ns = s / length;
    }
    const vx = a.vx - (other?.vx ?? 0), vs = a.vs - (other?.vs ?? 0);
    const closing = -(vx * nx + vs * ns);
    const impulse = closing * (other ? .945 : ns && !post ? 1.54 : 1.81);
    const slip = vs * nx - vx * ns - (post ? post.spin * post.r : 0);
    const tangent = clamp(-slip * (post?.spin ? .38 : .038), -impulse * .15, impulse * .15);
    const ix = nx * impulse - ns * tangent, is = ns * impulse + nx * tangent;
    a.vx += ix; a.vs += is;
    const twist = clamp(slip * 3.3, -8, 8) * Math.min(1, closing);
    a.spin += twist;
    if (other) { other.vx -= ix; other.vs -= is; other.spin += twist; }
    if (closing > .14) hit?.(a, other, closing, nx, ns);
  }
}

// Half drag on either side gives the exact free-slide stopping distance
// (up to the last fraction of a tick). Friction is independent of frame rate.
function brake(board, amount) {
  for (const b of board) {
    if (resting(b)) continue;
    const v = Math.sqrt(b.vx * b.vx + b.vs * b.vs);
    const k = Math.max(0, 1 - amount / v);
    b.vx *= k; b.vs *= k;
  }
}

export function step(board, ice, hit) {
  brake(board, ice.drag * STEP / 2);
  collide(board, ice.posts, hit);
  brake(board, ice.drag * STEP / 2);
  for (const b of board) {
    b.spin *= .984;
    if (resting(b)) b.spin = 0;
  }
  return board.every(resting);
}

export function winners(board) {
  const best = Math.min(...board.map(distance));
  return board.filter(b => distance(b) - best < 1e-7);
}
