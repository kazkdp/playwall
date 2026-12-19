import { Vector3 } from 'three';
import { aim } from './hands.js';
import { HITSTOP } from './collapse.js';
import { BACK } from './stage.js';

export const SHOTS = 3, SPEED = 17.5, MEGA_SPEED = 20.5, RADIUS = .065;
export const CYAN = 0x00f0ff;
const COLORS = { gong: 0xff6621 };

function ball() {
  return {
    phase: 'rest', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, elapsed: 0,
    origin: new Vector3(), direction: new Vector3(), radius: RADIUS, color: CYAN,
    hit: false, meteor: false, mutation: null, ringAge: 1,
  };
}

// Each round owns three independent slots. A rapid second push can leave
// the hand while the first ball is still punching through the tower.
export function magazine() {
  const balls = Array.from({ length: SHOTS }, ball);
  let used = 0, power = null, charges = 0;
  return {
    balls,
    get remaining() { return SHOTS - used; },
    get power() { return power; },
    award(kind) {
      power = kind === 'sunbell' ? 'gong' : kind;
      charges = 2;
    },
    reset() {
      used = charges = 0;
      power = null;
      for (let i = 0; i < SHOTS; i++) {
        const b = balls[i];
        b.phase = 'rest';
        b.hit = b.meteor = false;
        b.mutation = null;
        b.ringAge = 1;
      }
    },
    launch(origin, mega, blocks) {
      if (used === SHOTS) return null;
      const p = balls[used++];
      p.origin.set(origin.x, origin.y, origin.z);
      aim(p.direction, origin, blocks, mega);
      const speed = mega ? MEGA_SPEED : SPEED;
      p.x = origin.x; p.y = origin.y; p.z = origin.z;
      p.vx = p.direction.x * speed;
      p.vy = p.direction.y * speed;
      p.vz = p.direction.z * speed;
      p.meteor = mega;
      p.radius = mega ? .118 : RADIUS;
      p.color = mega ? 0xfff8e6 : COLORS[power] ?? CYAN;
      p.mutation = power;
      if (charges && --charges === 0) power = null;
      p.phase = 'out';
      p.elapsed = p.ringAge = 0;
      p.hit = false;
      return p;
    },
  };
}

// Called in fixed, short substeps. Sweep the entire path so a 17.5 m/s
// ball cannot skip a wafer. Limit the transferred speed to keep debris
// on the counter long enough for the jellies to eat it.
export function advance(p, dt, prev, scene, cast, event) {
  prev.copy(p);
  p.elapsed += dt;
  p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
  let freeze = 0;
  if (p.z < 0) {
    freeze = cast.collide(prev, p);
    const hit = scene.sweep(prev, p, p.radius, p.direction.x * 4, p.direction.z * 4, p.mutation);
    if (hit & 2) {
      event('rock', p);
      p.phase = 'rest';
      freeze = Math.max(freeze, .03);
    }
    if ((hit & 1) && !p.hit) {
      p.hit = true;
      freeze = Math.max(freeze, p.meteor ? .055 : HITSTOP);
      event('impact', p, p.meteor ? 5 : 3.8, true);
      const range = p.meteor ? .95 : .30;
      scene.blast(p, range, p.meteor ? 4.8 : 2.9);
      event('shock', p, range);
      if (!p.meteor) { p.vx *= .62; p.vy *= .62; p.vz *= .62; }
    }
  }
  if (p.z < BACK - .2 || p.elapsed > .65) {
    p.phase = 'rest';
  }
  return freeze;
}
