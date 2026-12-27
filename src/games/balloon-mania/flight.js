import { recover, reachableSpot } from './reach.js';
export const FINALE = 100;
export function createSpatialHash(maxItems = FINALE, cellSize = 0.38, tableSize = 512) {
  const head = new Int32Array(tableSize);
  const next = new Int32Array(maxItems);
  const invCell = 1 / cellSize;
  const mask = tableSize - 1;

  const hashCell = (ix, iy, iz) => ((ix * 73856093) ^ (iy * 19349663) ^ (iz * 83492791)) & mask;

  return {
    cellSize,
    clear() {
      head.fill(-1);
    },
    insert(id, x, y, z) {
      const ix = Math.floor(x * invCell);
      const iy = Math.floor(y * invCell);
      const iz = Math.floor(z * invCell);
      const h = hashCell(ix, iy, iz);
      next[id] = head[h];
      head[h] = id;
    },
    query(x, y, z, radius, cb) {
      // Search just the cells intersected by the swept neighbourhood.
      const x1 = Math.floor((x + radius) * invCell),
        y1 = Math.floor((y + radius) * invCell),
        z1 = Math.floor((z + radius) * invCell);
      const x0 = Math.floor((x - radius) * invCell),
        y0 = Math.floor((y - radius) * invCell);
      for (let iz = Math.floor((z - radius) * invCell); iz <= z1; iz++) {
        for (let iy = y0; iy <= y1; iy++) {
          for (let ix = x0; ix <= x1; ix++) {
            let id = head[hashCell(ix, iy, iz)];
            while (id !== -1) {
              cb(id);
              id = next[id];
            }
          }
        }
      }
    },
  };
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const axes = ['x', 'y', 'z'];
const low = ['x0', 'floorY', 'z0'],
  high = ['x1', 'ceilY', 'z1'];

// Sweep in the moving balloon's frame. A missing previous sample means tracking resumed.
export function contact(b, p, q) {
  const x = p.x - b.x,
    y = p.y - b.y,
    z = p.z - b.z;
  const dx = q ? q.x - b.ox - x : 0,
    dy = q ? q.y - b.oy - y : 0,
    dz = q ? q.z - b.oz - z : 0;
  // First entry into the skin, so a through-swipe dents the near side.
  const len2 = dx * dx + dy * dy + dz * dz;
  const radius = b.r + 0.025;
  const dot = x * dx + y * dy + z * dz;
  const disc = dot * dot - len2 * (x * x + y * y + z * z - radius * radius);
  if (disc < 0) return;
  const t = len2 ? clamp((-dot + Math.sqrt(disc)) / len2, 0, 1) : 0;
  const nx = x + t * dx,
    ny = y + t * dy,
    nz = z + t * dz;
  const d = Math.sqrt(nx * nx + ny * ny + nz * nz);
  if (d <= radius + 1e-8) return d > 1e-5 ? [nx / d, ny / d, nz / d] : [0, 0, 1];
}

// A vertical scan is finite. Project its corners onto the wall tangent so
// a short partition does not become an invisible barrier across the room.
export function scannedWalls(planes) {
  const walls = [];
  for (const { vertical, label, n, pts } of planes) {
    if (
      !vertical ||
      !pts?.length ||
      !['', 'unknown', 'wall', 'wall_face'].includes((label || '').toLowerCase())
    )
      continue;
    const len = Math.hypot(n.x, n.z);
    if (!(len > 0.95)) continue;
    const nx = n.x / len,
      nz = n.z / len;
    let lo = Infinity,
      hi = -Infinity,
      bottom = Infinity,
      top = -Infinity,
      offset = 0;
    for (const { x, y, z } of pts) {
      const u = x * nz - z * nx;
      lo = Math.min(lo, u);
      hi = Math.max(hi, u);
      bottom = Math.min(bottom, y);
      top = Math.max(top, y);
      offset += x * nx + z * nz;
    }
    if (hi - lo > 0.25 && top - bottom > 0.4 && Number.isFinite(offset))
      walls.push({ nx, nz, lo, hi, bottom, top, offset: offset / pts.length });
  }
  return walls;
}

function bounce(b, nx, ny, nz) {
  const incoming = -(b.vx * nx + b.vy * ny + b.vz * nz);
  if (incoming <= 0) return;
  const impulse = incoming + clamp(incoming * 0.85, 0.54, 2.6);
  b.vx += nx * impulse;
  b.vy += ny * impulse;
  b.vz += nz * impulse;
  b.bump = Math.min(0.24, 0.14 + incoming * 0.07);
  b.coast = 0.32;
  b.nx = nx;
  b.ny = ny;
  b.nz = nz;
  b.impact = incoming;
}
function reflectPlane(b, w) {
  if (b.y + b.r < w.bottom || b.y - b.r > w.top) return;
  const u = b.x * w.nz - b.z * w.nx;
  if (u < w.lo - b.r || u > w.hi + b.r) return;
  const side = b.ox * w.nx + b.oz * w.nz < w.offset ? -1 : 1;
  const depth = b.r + (b.margin || 0) - side * (b.x * w.nx + b.z * w.nz - w.offset);
  if (depth <= 0) return;
  b.x += depth * side * w.nx;
  b.z += depth * side * w.nz;
  bounce(b, side * w.nx, 0, side * w.nz);
}

export function contain(b, s, head, boxes) {
  for (const w of s.walls ?? []) reflectPlane(b, w);
  const r = b.r;
  for (const f of boxes) {
    let depth = Infinity,
      axis,
      sign;
    for (let i = 0; i < 3; i++) {
      const a = axes[i],
        l = b[a] - f.min[i] + r,
        h = f.max[i] - b[a] + r;
      if (Math.min(l, h) < depth) {
        depth = Math.min(l, h);
        axis = a;
        sign = l < h ? -1 : 1;
      }
    }
    if (depth > 0) {
      b[axis] += sign * depth;
      bounce(b, axis === 'x' ? sign : 0, axis === 'y' ? sign : 0, axis === 'z' ? sign : 0);
    }
  }
  // Keep free animals clear of physical walls and the plug-in area.
  const pad = b.margin
    ? Math.min(b.margin, Math.max(0, (Math.min(s.x1 - s.x0, s.z1 - s.z0) - 2 * r) * 0.25))
    : 0;
  const front = pad ? Math.max(s.z0 + r + pad, Math.min(0.52, s.z1 - r - pad)) : s.z0 + r;
  // Project out of the head zone, then clamp. Near a corner choose an inward escape.
  for (let pass = 0; pass < 2; pass++) {
    if (b.x < s.x0 + r + pad) {
      b.x = s.x0 + r + pad;
      bounce(b, 1, 0, 0);
    } else if (b.x > s.x1 - r - pad) {
      b.x = s.x1 - r - pad;
      bounce(b, -1, 0, 0);
    }
    if (b.y < s.floorY + r) {
      b.y = s.floorY + r;
      bounce(b, 0, 1, 0);
    } else if (b.y > s.ceilY - r) {
      b.y = s.ceilY - r;
      bounce(b, 0, -1, 0);
    }
    if (b.z < front) {
      b.z = front;
      bounce(b, 0, 0, 1);
    } else if (b.z > s.z1 - r - pad) {
      b.z = s.z1 - r - pad;
      bounce(b, 0, 0, -1);
    }
    const x = b.x - head.x,
      y = b.y - head.y,
      z = b.z - head.z,
      d = Math.sqrt(x * x + y * y + z * z);
    if (d >= 0.45 - 1e-8) return;
    if (pass || d < 1e-6) {
      b.x = clamp(head.x + (head.x < (s.x0 + s.x1) / 2 ? 0.46 : -0.46), s.x0 + r + pad, s.x1 - r - pad);
      return;
    }
    b.x = head.x + (0.45 * x) / d;
    b.y = head.y + (0.45 * y) / d;
    b.z = head.z + (0.45 * z) / d;
  }
}

export function createFlight(random = Math.random) {
  const balls = [],
    load = new Uint8Array(27),
    hash = createSpatialHash(),
    seen = new Int32Array(FINALE);
  let left,
    guide,
    lastTap = 0;
  const surprises = new Map();
  let serial = 0,
    time = 0,
    eye,
    round = 0,
    previous = new Map(),
    samples = new Map();
  const history = Array.from({ length: 4 }, () => ({ x: 0, y: 0, z: 0 }));
  const pool = Array.from({ length: 4 }, () => ({ x: 0, y: 0, z: 0, old: null, hand: null }));
  function sample(hand, p, key) {
    if (!p || !Number.isFinite(p.x + p.y + p.z)) return;
    const point = pool[key],
      old = previous.get(key);
    point.old = old && Math.hypot(old.x - p.x, old.y - p.y, old.z - p.z) < 0.35 ? old : null;
    point.x = p.x;
    point.y = p.y;
    point.z = p.z;
    point.hand = hand;
    samples.set(key, point);
  }
  function target(b, s, h, boxes) {
    if (b.cell >= 0) load[b.cell]--;
    b.cell = -1;
    b.age = 0;
    b.trip++;
    const visit = balls.length <= 3 || b.trip % (balls.length <= 12 ? 2 : 5) === 0;
    for (let attempt = 0; attempt < 16; attempt++) {
      let cell = -1;
      if (visit && attempt < 12) {
        const angle = random() * Math.PI * 2,
          dist = 0.5 + 0.25 * random();
        b.tx = h.x + dist * Math.sin(angle);
        b.tz = h.z + dist * Math.cos(angle);
        b.ty = eye - (eye - s.floorY) * (0.05 + 0.36 * random());
      } else {
        for (let j = 0; j < 4; j++) {
          const k = Math.floor(random() * 27);
          if (cell < 0 || load[k] < load[cell]) cell = k;
        }
        for (let i = 0; i < 3; i++) {
          const lo = s[low[i]] + b.r,
            hi = s[high[i]] - b.r;
          b['t' + axes[i]] = lo + ((hi - lo) * ((Math.floor(cell / 3 ** i) % 3) + 0.1 + 0.8 * random())) / 3;
        }
      }
      if (axes.some((a, i) => b['t' + a] < s[low[i]] + b.r || b['t' + a] > s[high[i]] - b.r)) continue;
      if (
        boxes.some(
          (f) =>
            b.tx > f.min[0] - 0.2 &&
            b.tx < f.max[0] + 0.2 &&
            b.tz > f.min[2] - 0.2 &&
            b.tz < f.max[2] + 0.2 &&
            b.ty > f.min[1] - 0.2 &&
            b.ty < f.max[1] + 0.35,
        )
      )
        continue;
      // Skip destinations that require crossing a scanned wall.
      if (
        s.walls?.some((w) => {
          const a = b.x * w.nx + b.z * w.nz - w.offset,
            d = b.tx * w.nx + b.tz * w.nz - w.offset;
          if (a * d >= 0) return false;
          const t = a / (a - d),
            u = (b.x + t * (b.tx - b.x)) * w.nz - (b.z + t * (b.tz - b.z)) * w.nx,
            y = b.y + t * (b.ty - b.y);
          return u >= w.lo && u <= w.hi && y >= w.bottom && y <= w.top;
        })
      )
        continue;
      b.cell = cell;
      if (cell >= 0) load[cell]++;
      return;
    }
    // A crowded scan may leave no safe visit.
    b.tx = b.x;
    b.ty = b.y;
    b.tz = b.z;
    b.age = 8;
  }
  function fill(s, h, boxes, count) {
    round++;
    time = 0;
    load.fill(0);
    const n = clamp(count ?? 12, 1, FINALE);
    left = n;
    for (let i = 0; i < n; i++) {
      const a = random() * 2 - 1,
        u = random() - 0.4,
        v = 2 + 2 * random(),
        k = v / Math.hypot(a, u, 1);
      const x = a * s.width * 0.28,
        y = u * s.height * 0.43,
        z = -0.2;
      balls.push({
        x,
        y,
        z,
        ox: x,
        oy: y,
        oz: z,
        r: 0.75 * (0.14 + 0.03 * random()),
        elongate: 1,
        stringLength: 0.31,
        live: false,
        entered: false,
        far: false,
        rub: false,
        gold: false,
        packed: 0,
        hidden: false,
        probe: 0,
        stuck: 0,
        normal: null,
        coast: 0,
        swingX: 0,
        swingZ: 0,
        spinX: 0,
        spinZ: 0,
        nx: 0,
        ny: 1,
        nz: 0,
        impact: 0,
        reachScale: 1,
        vx: a * k,
        vy: u * k,
        vz: k,
        speed: 0.4 + 0.4 * random(),
        delay: (i * 1.45) / n,
        phase: random() * 6.28,
        color: i % 6,
        cell: -1,
        trip: 0,
        bump: 0,
        dent: 0,
      });
    }
    for (const b of balls) {
      const variation = Math.sin(b.phase);
      b.elongate = 1 + 0.045 * variation;
      b.stringLength += 0.018 * variation;
      target(b, s, h, boxes);
    }
    // Space the surprises out by hit order, regardless of which balloon is chosen.
    if (n === FINALE) {
      // Reuse random launch phases so effects never change the flight sequence.
      const pick = (start, span, kind) =>
        surprises.set(start + Math.floor((balls[start].phase / 6.28) * span), kind);
      pick(10, 14, 'jet');
      pick(41, 15, 'jet');
      if (balls[0].phase < 3.14) pick(75, 10, 'jet');
      for (const start of [3, 28, 62, 88]) pick(start, 6, 'confetti');
    }
  }
  // Staggered layers, released front to back. Keep one pool throughout
  // the intro, the opening and the flood. Waiting bodies cannot be touched.
  function prepare(s, h, boxes, count, age = 1.6) {
    if (!round) {
      fill(s, h, boxes, count);
      for (const [i, b] of balls.entries()) {
        const row = Math.floor((i % 18) / 6),
          col = i % 6;
        b.layer = Math.floor(i / 18);
        b.color = (i + row * 2 + b.layer) % 6;
        b.slotX = ((col + 0.5 + (row % 2 ? 0.22 : -0.18)) / 6 - 0.5) * s.width * 0.88;
        b.slotY = (1 - row) * s.height * 0.284;
        const lane = col < 3 ? -1 : 1;
        b.vx = lane * (0.7 + Math.abs(b.vx) * 0.65);
        b.vy = (1 - row) * 0.95 + b.vy * 0.36;
        b.delay = (i * 1.55) / balls.length;
        b.live = true;
      }
    }
    for (const b of balls) pack(b, age, s);
  }
  function pack(b, age, s) {
    const wobble = Math.sin(age * 6 + b.phase);
    const pressure = Math.min(1, age * 0.7);
    b.x = b.slotX + 0.013 * wobble;
    b.y = b.slotY + 0.012 * Math.cos(age * 7 + b.phase);
    b.z = -0.19 - b.layer * 0.16 + pressure * 0.072 + 0.012 * wobble;
    b.packed =
      Math.min(1, Math.max(0.01, age * 2)) * Math.min(1, Math.min(s.width * 0.095, s.height * 0.158) / b.r);
    b.bump = 0.12 + 0.07 * wobble;
    b.nx = 0;
    b.ny = 0;
    b.nz = 1;
    b.swingX = 0.16 * wobble;
  }
  function move(b, dt, s, h, boxes) {
    if (b.packed) b.packed = Math.min(1, b.packed + dt * 3);

    b.ox = b.x;
    b.oy = b.y;
    b.oz = b.z;
    b.age += dt;
    b.bump *= decay;
    // A damped pendulum lags the body's motion and overshoots on a rebound.
    b.spinX += dt * (clamp(b.vx * 9, -16, 16) - 44 * b.swingX - 5 * b.spinX);
    b.spinZ += dt * (clamp(b.vz * 9, -16, 16) - 44 * b.swingZ - 5 * b.spinZ);
    b.swingX += b.spinX * dt;
    b.swingZ += b.spinZ * dt;
    if (b.gold) b.goldAge += dt;
    const assist = b === guide || (b.gold && b.goldAge >= 0.32);
    if (assist && reachableSpot((b.safe ??= {}), s, h, boxes, b.r, 1, 0.46)) {
      b.tx = b.safe.x;
      b.ty = b.safe.y + 0.024 * Math.sin(4 * time);
      b.tz = b.safe.z;
    }
    const dx = b.tx - b.x,
      dy = b.ty - b.y,
      dz = b.tz - b.z,
      d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (!assist && !b.gold && (d < 0.18 || b.age > (balls.length <= 3 ? 2.5 : 9))) target(b, s, h, boxes);
    b.coast = Math.max(0, b.coast - dt);
    if (!b.coast && time - b.delay > 0.85) {
      const gain = assist ? 1 - Math.exp(-6 * dt) : steering,
        k = assist ? 1.26 / Math.max(0.36, d) : b.speed / Math.max(0.1, d);
      b.vx += (dx * k + (assist ? 0 : windX) - b.vx) * gain;
      b.vy += (dy * k + (assist ? 0 : 0.13 * Math.sin(time * 2 + b.phase)) - b.vy) * gain;
      b.vz += (dz * k + (assist ? 0 : windZ) - b.vz) * gain;
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;
    if (!b.entered && b.z >= s.z0 + b.r && b.z >= b.r) b.entered = true;
    if (!b.entered && Math.hypot(b.x - h.x, b.y - h.y, b.z - h.z) < 0.45) {
      // Divert an emerging balloon sideways if the player is close to the glass.
      b.x = h.x + (b.x < h.x ? -0.46 : 0.46);
    }
    if (b.entered) contain(b, s, h, boxes);
  }
  let decay = 0,
    steering = 0,
    windX = 0,
    windZ = 0,
    soundWait = 0;
  let current;
  function collide(j) {
    const b = current;
    if (seen[j] === serial) return;
    seen[j] = serial;
    const c = balls[j],
      x = b.x - c.x,
      y = b.y - c.y,
      z = b.z - c.z,
      d = Math.sqrt(x * x + y * y + z * z);
    if (d >= b.r + c.r || d < 0.00001) return;
    const impulse = Math.min(0.45, (b.r + c.r - d) * 5) / d;
    b.vx += x * impulse;
    b.vy += y * impulse;
    b.vz += z * impulse;
    c.vx -= x * impulse;
    c.vy -= y * impulse;
    c.vz -= z * impulse;
    if (b.bump < 0.09 && c.bump < 0.09) {
      b.nx = c.nx = x / d;
      b.ny = c.ny = y / d;
      b.nz = c.nz = z / d;
      b.bump = c.bump = clamp((b.r + c.r - d) * 2.4, 0.09, 0.21);
      if (impulse * d > 0.13) b.rub = true;
    }
  }
  function bump(b, i) {
    current = b;
    serial++;
    hash.query(b.x, b.y, b.z, b.r + 0.128, collide);
    hash.insert(i, b.x, b.y, b.z);
  }
  function invite(h) {
    // Guide just one straggler. Keep the rest of the room in motion.
    if (guide || balls.length > 8 || time - lastTap < 1.1) return;
    let best = Infinity;
    for (const b of balls) {
      if (b.dent || b.gold || !b.entered) continue;
      const d = (b.x - h.x) ** 2 + (b.y - h.y + 0.22) ** 2 + (b.z - h.z + 0.46) ** 2 + (b.hidden ? 12 : 0);
      if (d < best) {
        guide = b;
        best = d;
      }
    }
  }
  function deflate(b, dt, s, h, boxes) {
    b.ox = b.x;
    b.oz = b.z;
    const turn = dt * (2.1 + 4.4 * Math.sin(10 * b.dent + b.phase));
    const speed = (2.15 + b.dent) / Math.max(0.1, Math.hypot(b.vx, b.vz));
    const vx = b.vx;
    b.vx = (b.vx - turn * b.vz) * speed;
    b.vz = (b.vz + turn * vx) * speed;
    b.vy += (1.55 * Math.sin(15 * b.dent) - b.vy) * dt * 10;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;
    contain(b, s, h, boxes);
    b.follow?.();
    b.swingX = -Math.atan2(b.vx, Math.hypot(b.vy, b.vz));
    b.swingZ = Math.atan2(b.vz, b.vy);
    b.reachScale = Math.max(0.02, Math.min(1, b.dent * 1.26));
    b.elongate = 1.15 + 0.21 * Math.sin(32 * b.dent);
  }
  function step(dt, s, h, boxes = [], hands = [], pop = () => {}, count, touch, sound) {
    eye = eye === undefined ? h.y : eye + (h.y - eye) * (1 - Math.exp(-dt * 4));
    if (!round) fill(s, h, boxes, count);
    time += dt;
    decay = Math.exp(-8 * dt);
    steering = 1 - Math.exp(-3 * dt);
    windX = 0.065 * Math.sin(time * 0.81);
    windZ = 0.046 * Math.cos(time * 0.63);
    soundWait -= dt;
    invite(h);
    hash.clear();
    samples.clear();
    for (const hand of hands) {
      const key = hand.id === 'right' ? 2 : 0;
      sample(hand, hand.shape?.palm ?? hand, key);
      sample(hand, hand.shape?.tip, key + 1);
    }
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      if (time < b.delay) {
        if (b.packed) pack(b, 2 + time, s);
        continue;
      }
      b.live = true;
      if (b.dent > 0) {
        if ((b.dent -= dt) > 0) {
          if (b.jet) deflate(b, dt, s, h, boxes);
          continue;
        }
        if (b.cell >= 0) load[b.cell]--;
        balls.splice(i--, 1);
        pop(b, !balls.length);
        if (balls.length === 12) {
          for (const c of balls)
            if (!c.dent) {
              c.trip = 1;
              target(c, s, h, boxes);
            }
        }
        for (const c of balls) {
          const d = Math.hypot(c.x - b.x, c.y - b.y, c.z - b.z);
          if (!b.jet && d > 0 && d < 0.8 && c.entered) {
            const j = ((0.8 - d) * 2) / d;
            c.vx += (c.x - b.x) * j;
            c.vy += (c.y - b.y) * j;
            c.vz += (c.z - b.z) * j;
            c.spinX += (c.x - b.x) * j * 2;
            c.spinZ += (c.z - b.z) * j * 2;
            c.bump = 0.12;
          }
        }
        if (balls.length === 1) {
          const last = balls[0];
          last.gold = count === FINALE;
          if (last.gold) {
            last.goldAge = 0;
            last.r *= 1.16;
            last.coast = 0;
            last.spinX += 1;
          }
          last.trip = 1;
          target(last, s, h, boxes);
        }
        continue;
      }
      move(b, dt, s, h, boxes);
      if (!b.entered) continue;
      if (recover(b, dt, s, h, boxes, balls.length <= 3)) {
        b.tx = b.x;
        b.ty = b.y;
        b.tz = b.z;
        b.coast = 0;
      }
      bump(b, i);
      if (soundWait <= 0 && (b.impact > 0.38 || b.rub)) {
        sound?.(b, b.impact > 0.38 ? 'bounce' : 'rub');
        soundWait = 0.47;
      }
      b.impact = 0;
      b.rub = false;
      if (b.reachScale < 0.8) continue;
      // Reserve the final touch even when two palms land in this same frame.
      if (count === FINALE && left === 1 && (!b.gold || b.goldAge < 0.5)) continue;
      if (samples.size)
        for (const p of samples.values()) {
          const normal = contact(b, p, p.old);
          if (normal) {
            b.normal = normal;
            left--;
            guide = null;
            lastTap = time;
            const surprise = surprises.get(FINALE - left);
            b.jet = surprise === 'jet';
            b.confetti = surprise === 'confetti';
            b.dent = b.jet ? 0.88 : 0.014;
            if (b.jet) {
              const angle = b.phase + time;
              b.vx = 3 * Math.cos(angle);
              b.vz = 3 * Math.sin(angle);
              b.vy = 1.2;
            }
            touch?.(b);
            if (!p.hand.hand) p.hand.buzz?.(0.38, 27);
            break;
          }
        }
    }
    previous.clear();
    for (const [key, p] of samples) {
      const old = history[key];
      old.x = p.x;
      old.y = p.y;
      old.z = p.z;
      previous.set(key, old);
    }
  }
  return {
    balls,
    prepare,
    step,
    get round() {
      return round;
    },
    get eye() {
      return eye;
    },
    clear() {
      balls.length = 0;
      previous.clear();
      samples.clear();
      current = null;
    },
  };
}
