import { Vector3, MathUtils } from 'three';
import { makeStage, advance, tickStage, strike, hitIdol, WALL, CORE, BACK, deck, CLAY, IVORY } from './stages.js';
import { palm, track, swept, avoidHead, makeAim, PALM, SMASH, BLOCK, FIRE, MEGA } from './physics.js';

const { clamp, smoothstep } = MathUtils;
const CAP = 5, RADIUS = .051;
function ball() {
  return {
    active: false, p: new Vector3(), prev: new Vector3(), v: new Vector3(),
    mode: BLOCK, r: RADIUS, side: 0, lane: 1, charge: 0, shove: false,
    behind: false, bank: 0, falling: 0, speed: 0, served: false,
  };
}

export function makeRally(width, height, glassZ, effects) {
  const s = makeStage(width, height), aim = makeAim();
  const balls = Array.from({ length: CAP }, ball);
  const left = palm(), right = palm(), mid = palm();
  const head = new Vector3(0, .24, .79);
  let lane = -1;
  const state = { stage: s, balls, left, right, head, baseEyeY: -Infinity, respawn: 0, returns: 0 };
  const fx = { sound: effects.sound, burst: effects.burst, split };
  const speed = () => 1.45 + Math.min(.78, (s.number - 1) * .085);

  function launch(x, y, z, side) {
    for (let i = 0; i < CAP; i++) {
      const b = balls[i];
      if (b.active) continue;
      b.active = true;
      b.lane = side;
      b.mode = BLOCK;
      b.r = RADIUS;
      b.speed = speed();
      b.charge = b.bank = b.falling = b.side = 0;
      b.behind = b.shove = false;
      b.served = z > -.3;
      b.p.set(x, y, z);
      b.v.set(side * .16, 0, b.speed);
      avoidHead(b, head);
      return b;
    }
    return null;
  }
  function split(t) {
    launch(t.x, t.y, t.z + .15, -1);
    launch(t.x, t.y, t.z + .15, 1);
  }

  function volley(b, h, mode) {
    b.mode = mode;
    b.r = mode === MEGA ? Math.max(.122, s.size * .74) : RADIUS;
    avoidHead(b, head);
    aim(s, b, h, speed() * (mode === BLOCK ? 1.85 : 2.35));
    b.charge = b.side = b.bank = 0;
    b.served = false;
    h.recoil = .22;
    if (h === mid) left.recoil = right.recoil = .22;
    state.returns++;
    fx.sound(mode === BLOCK ? 'block' : 'smash');
  }

  function contact(b, start, end) {
    const l = swept(b.prev, b.p, left, PALM + b.r, start, end);
    const r = swept(b.prev, b.p, right, PALM + b.r, start, end);
    if (!l && !r) return;
    if (l && r && left.p.distanceToSquared(right.p) < .39 ** 2 && mid.p.distanceToSquared(b.p) < .19 ** 2
        && (left.p.x - b.p.x) * (right.p.x - b.p.x) <= 0) {
      b.charge = .001;
      b.shove = false;
      left.recoil = right.recoil = .22;
      fx.sound('charge');
      return;
    }
    const h = l && (!r || left.v.z < right.v.z) ? left : right;
    volley(b, h, h.v.z < -SMASH ? FIRE : BLOCK);
  }

  function charge(b, dt) {
    b.charge += dt;
    b.r = RADIUS + .045 * smoothstep(b.charge, 0, .32);
    if (!left.open || !right.open || left.p.distanceToSquared(right.p) > .55 ** 2) {
      volley(b, mid, BLOCK);
      return;
    }
    b.p.lerp(mid.p, 1 - Math.exp(-dt * 32));
    b.p.z = Math.max(.01, b.p.z);
    avoidHead(b, head);
    if (mid.v.z < -.28) b.shove = true;
    if (b.charge >= .32 && b.shove) volley(b, mid, MEGA);
    else if (b.charge > .85) volley(b, mid, BLOCK);
  }

  function shields(b) {
    if (b.bank > 0 || b.v.z >= 0) return;
    for (let i = 0; i < s.count; i++) {
      const q = s.shields[i], nx = Math.sin(q.angle), nz = Math.cos(q.angle);
      const x = b.p.x - q.x, z = b.p.z - q.z;
      const depth = x * nx + z * nz;
      if (depth < 0 || depth > .04 + b.r || Math.abs(x * nz - z * nx) > q.w / 2 + b.r
          || Math.abs(b.p.y - q.y) > q.h / 2 + b.r) continue;
      const dot = b.v.x * nx + b.v.z * nz;
      if (dot >= 0) continue;
      q.flash = .2;
      b.bank = .15;
      fx.sound('gong');
      if (s.kind === 3 && ++s.gongs % 3 === 0) launch(q.x, q.y, q.z + .12, -b.lane);
      if (b.mode === MEGA) return;
      b.v.x -= 2 * dot * nx;
      b.v.z -= 2 * dot * nz;
      // A glancing bank keeps depth so shots can flank the next slab.
      if (s.kind === 1) b.v.z = -Math.max(1.7, Math.abs(b.v.z));
      else b.v.z = b.speed;
      return;
    }
  }

  function tiles(b) {
    const p = b.p, d = s.size;
    if (Math.abs(p.z - WALL) > .115 + b.r) return;
    let best = Infinity, hit = null;
    for (let i = 0; i < 36; i++) {
      const t = s.tiles[i];
      if (!t.hp || t.delay) continue;
      const dx = Math.max(0, Math.abs(p.x - t.x) - d * .48);
      const dy = Math.max(0, Math.abs(p.y - t.y) - d * .48);
      const dz = Math.max(0, Math.abs(p.z - t.z) - (t.type === CLAY ? .075 : .045));
      if (dx * dx + dy * dy + dz * dz > b.r * b.r) continue;
      if (b.mode === MEGA || b.mode === FIRE && t.type !== CLAY) {
        strike(s, t, b.mode === MEGA, fx);
        continue;
      }
      const dist = (t.x - p.x) ** 2 + (t.y - p.y) ** 2;
      if (dist < best) { hit = t; best = dist; }
    }
    if (!hit) return;
    strike(s, hit, false, fx);
    if (b.v.z > 0) {
      b.v.z = -2.65;
      b.v.x += b.lane * .43;
      p.z = WALL - .1 - b.r;
    } else {
      b.v.z = b.speed;
      p.z = hit.z + .08 + b.r;
    }
    b.mode = BLOCK;
  }

  function vault(b) {
    const p = b.p, v = b.v, d = s.size;
    const half = Math.max(width * .4, d * 4.6), top = Math.max(height * .35, d * 2.35);
    if (p.z < -.36) {
      if (Math.abs(p.x) > half) { p.x = clamp(p.x, -half, half); v.x *= -1; }
      const low = deck(s, p.z) + b.r;
      if (p.y > top || p.y < low) {
        p.y = clamp(p.y, low, top);
        v.y = p.y === low ? Math.abs(v.y) : -Math.abs(v.y);
      }
    }
    shields(b);
    if (v.z < 0 || b.behind) tiles(b);
    if (p.z < WALL - .18) b.behind = true;
    if (p.z > WALL + .2) b.behind = false;
    const idol = s.idol;
    if ((p.z - CORE) * v.z < 0 && Math.abs(p.z - CORE) < .13 + b.r && !idol.shake
        && Math.hypot(p.x - idol.x, p.y - idol.y) < d * .94 + b.r) {
      hitIdol(s, fx);
      v.z = -Math.sign(v.z) * 2.7;
    }
    if (p.z <= BACK + b.r && v.z < 0) {
      v.z = 3.2;
      v.x = (idol.x - p.x) * .92 + .29 * b.lane;
      v.y = (idol.y - p.y) * .87;
      fx.sound('clay');
    }
  }

  function outbound(b, dt) {
    const p = b.p;
    const approach = smoothstep(p.z, -.88, .09);
    const dip = smoothstep(p.z, 0, .14);
    const k = 1 - Math.exp(-dt * (b.served ? 14 : 8) * approach);
    const chest = state.baseEyeY - (.27 + .075 * b.lane);
    const x = head.x + b.lane * .23;
    p.x += (x - p.x) * k;
    p.y += (chest - p.y) * k;
    b.v.x *= 1 - k;
    b.v.y *= 1 - k;
    b.v.z += (b.speed * (1 - .22 * dip) - b.v.z) * approach;
    if (p.z >= 0 && b.prev.z < 0) {
      effects.ripple(p.x, p.y);
      fx.sound('cross');
      b.mode = BLOCK;
      b.r = RADIUS;
      b.side = 0;
      lane *= -1;
    }
  }

  function move(b, dt, start, end) {
    if (b.charge) { charge(b, dt); return; }
    if (b.falling) {
      b.falling += dt;
      b.p.y -= 12 * b.falling * dt;
      avoidHead(b, head);
      if (b.falling >= .15) {
        b.active = false;
        fx.burst(b.p, IVORY, 7);
        fx.sound('tink');
      }
      return;
    }
    b.bank -= dt;
    b.prev.copy(b.p);
    b.p.addScaledVector(b.v, dt);
    if (b.p.z < 0) vault(b);
    if (b.v.z > 0 && b.p.z > -.9) outbound(b, dt);
    avoidHead(b, head);
    if (b.p.z >= 0 && b.v.z > 0) {
      contact(b, start, end);
      if (b.p.z > 1.2 && b.v.z > 0 && !b.charge) b.falling = .001;
    }
  }

  function update(dt, hands) {
    state.baseEyeY = Math.max(state.baseEyeY, head.y);
    track(left, 'left', hands, dt, glassZ);
    track(right, 'right', hands, dt, glassZ);
    mid.n.set(0, 0, -1);
    mid.v.setScalar(0);
    if (left.open && right.open) {
      mid.p.lerpVectors(left.p, right.p, .5);
      mid.v.lerpVectors(left.v, right.v, .5);
    }
    const steps = Math.ceil(dt * 120);
    for (let j = 0; j < steps; j++) {
      const h = dt / steps;
      tickStage(s, h, fx);
      if (s.celebration || s.age < .56) continue;
      let active = false, missed = false;
      for (let i = 0; i < CAP; i++) {
        const b = balls[i];
        if (!b.active) continue;
        move(b, h, j / steps, (j + 1) / steps);
        if (s.celebration) {
          for (let n = 0; n < CAP; n++) balls[n].active = false;
          state.respawn = 0;
          break;
        }
        if (b.active) active = true;
        else missed = true;
      }
      if (active || s.celebration) continue;
      if (missed) {
        s.combo = 0;
        state.respawn = .8;
        continue;
      }
      if (state.respawn > 0 && (state.respawn -= h) > 1e-8) continue;
      launch(lane * width * .12, s.floor + .055, -.075, lane);
      state.respawn = 0;
    }
  }
  advance(s);
  return { state, update, launch, fx };
}
