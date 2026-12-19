// PlaySystem supplies the IWSDK palm, normal, curl, controller ray and select
// edge. Crystal Rush measures a push in glass space, without a grab target.
const SAMPLES = 6, HISTORY = .12, COOLDOWN = .14, SYNC = .145;

function tracker() {
  return {
    x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: -1, seen: false, open: false,
    times: new Float64Array(SAMPLES), depths: new Float64Array(SAMPLES), cursor: 0,
    armed: true, fired: false, last: -Infinity, buzz: null,
  };
}

function velocity(a, now) {
  const i = a.cursor++ % SAMPLES;
  a.times[i] = now;
  a.depths[i] = a.z;
  // Walk backwards to the oldest valid sample in the 120 ms window.
  let first = i;
  for (let k = 1; k < Math.min(a.cursor, SAMPLES); k++) {
    const j = (i + SAMPLES - k) % SAMPLES;
    if (now - a.times[j] > HISTORY) break;
    first = j;
  }
  const span = now - a.times[first];
  return span < .014 ? 0 : (a.z - a.depths[first]) / span;
}

function reset(a) {
  a.cursor = 0;
  a.armed = true;
  a.last = -Infinity;
}

// Same aim scoring and forward bias as Crystal Rush. Only standing snacks
// have magnetism. A miss outside the cone keeps the player's original ray.
export function aim(out, origin, blocks, mega = false) {
  let { nx, ny, nz } = origin;
  if (nz > -.35) { nx *= .4; ny *= .4; nz = -.92; }
  const length = Math.hypot(nx, ny, nz) || 1;
  nx /= length; ny /= length; nz /= length;
  let best = -Infinity, target = null;
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    if (b.kind === 'rock' || b.awake || b.gone || b.delay || b.z >= origin.z - .05) continue;
    const dx = b.x - origin.x, dy = b.y - origin.y, dz = b.z - origin.z;
    const distance = Math.hypot(dx, dy, dz);
    if (distance < .158 || distance > 19.5) continue;
    const dot = (dx * nx + dy * ny + dz * nz) / distance;
    if (dot < .68) continue;
    const score = 2.4 * dot + .55 / (1 + distance * .22);
    if (score > best) { target = b; best = score; }
  }
  if (target) {
    const dx = target.x - origin.x, dy = target.y - origin.y, dz = target.z - origin.z;
    const blend = mega ? .72 : .80, k = blend / Math.hypot(dx, dy, dz);
    nx = nx * (1 - blend) + dx * k;
    ny = ny * (1 - blend) + dy * k;
    nz = nz * (1 - blend) + dz * k;
    // Help a downward-pointing palm catch a thin snack. Limit the extra
    // correction at the target plane so distant misses still fly past.
    const t = dz / nz;
    const x = nx * t, y = ny * t;
    const ax = Math.max(dx - target.hx, Math.min(dx + target.hx, x)) - x;
    const ay = Math.max(dy - target.hy, Math.min(dy + target.hy, y)) - y;
    const scale = .12 / Math.max(.12, Math.hypot(ax, ay));
    nx += ax * scale / t;
    ny += ay * scale / t;
  }
  out.set(nx, ny, nz).normalize();
  return target;
}

export function controls(glassZ) {
  const left = tracker(), right = tracker(), pair = tracker();
  let now = 0, lastMega = -Infinity;
  return {
    left, right,
    update(hands, dt, ready, fire) {
      now += dt;
      left.seen = right.seen = left.fired = right.fired = false;
      for (let i = 0; i < hands.length; i++) {
        const h = hands[i], a = h.id === 'left' ? left : right;
        if (a.seen) continue;
        const palm = h.shape?.palm, n = h.shape?.normal, point = palm || h;
        if (h.hand && (!palm || !n || !Number.isFinite(h.shape.curl))) continue;
        if (!Number.isFinite(point.x + point.y + point.z)) continue;
        const z = point.z - glassZ;
        if (dt > .08 || (a.cursor && Math.hypot(point.x - a.x, point.y - a.y, z - a.z) > .16)) reset(a);
        a.x = point.x; a.y = point.y; a.z = z;
        a.buzz = h.buzz;
        let push = false;
        if (palm && n) {
          if (!Number.isFinite(n.x + n.y + n.z)) continue;
          const nx = n.x * .72, ny = n.y * .72, nz = n.z < -.15 ? n.z * .72 - .28 : -.95;
          const length = Math.hypot(nx, ny, nz);
          a.nx = nx / length; a.ny = ny / length; a.nz = nz / length;
          a.open = h.shape.curl < .35;
          const vz = velocity(a, now);
          if (vz > -.22) a.armed = true;
          push = a.open && a.armed && vz < -.58;
          if (push) a.armed = false;
        } else {
          a.cursor = 0;
          a.nx = h.dir?.x ?? 0; a.ny = h.dir?.y ?? 0; a.nz = h.dir?.z ?? -1;
          if (!Number.isFinite(a.nx + a.ny + a.nz)) continue;
          a.open = true;
          push = a.open && h.start;
        }
        a.seen = true;
        a.fired = ready && push && now - a.last >= COOLDOWN;
      }
      if (!left.seen) reset(left);
      if (!right.seen) reset(right);
      if (!ready) return;
      if (!left.fired && !right.fired) return;
      if (left.fired) left.last = now;
      if (right.fired) right.last = now;
      // Synchronized palms share one heavier ball and one ammo slot.
      const mega = left.seen && right.seen && now - left.last <= SYNC &&
        now - right.last <= SYNC && now - lastMega > .26;
      let origin = left.fired ? left : right;
      if (mega) {
        lastMega = now;
        pair.x = (left.x + right.x) / 2; pair.y = (left.y + right.y) / 2; pair.z = (left.z + right.z) / 2;
        pair.nx = (left.nx + right.nx) / 2; pair.ny = (left.ny + right.ny) / 2; pair.nz = (left.nz + right.nz) / 2;
        origin = pair;
      }
      fire(origin, mega);
      if (mega) { left.buzz?.(.55, 60); right.buzz?.(.55, 60); }
      else origin.buzz?.(.28, 35);
      return;
    },
  };
}
