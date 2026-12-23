import { HUB, lift, PAD, R, clamp, rear } from './race.js';

const valid = (p) => p && Number.isFinite(p.x + p.y + p.z);
const side = (id) => (id === 'right' ? 1 : 0);
export const toolLength = 0.144,
  toolRise = 0.043;
const tool = () => ({
  tracked: false,
  down: false,
  target: -1,
  candidate: -1,
  distance: Infinity,
  x: 0,
  y: 0,
  z: 0,
  dx: 0,
  dy: 0,
  hover: 0,
  spin: 0,
  kick: 0,
  hand: null,
});
export function spring() {
  return { s: 0, owner: -1, anchor: 0, state: 'rest', age: 0, duration: 0, draw: 0, fingertip: false };
}
function pull(toy, r, tools, length, pit, dt, emit) {
  if (toy.state === 'run') {
    toy.age += dt;
    const u = clamp(toy.age / toy.duration);
    // The spring unwinds into drag. Stop on the same spot after one circuit.
    toy.s = -toy.draw + (length + toy.draw) * (1 - (1 - u) * (1 - u));
    if (u === 1) {
      Object.assign(toy, spring());
      emit('park');
    }
    return;
  }
  if (toy.owner === -1) {
    if (r.age < 0.45) return;
    for (let j = 0; j < tools.length; j++) {
      const h = tools[j];
      if (!h.tracked || !h.select) continue;
      if (Math.hypot(h.px, h.py - 0.061, h.pz - pit) < 0.118) {
        toy.owner = j;
        toy.fingertip = h.fingertip;
        toy.anchor = h.px;
        toy.state = 'pull';
        emit('ratchet', -1, j);
        return;
      }
      const slot = Math.round(h.px / 0.11 + 1.5);
      if (
        h.hand.start &&
        slot >= 0 &&
        slot < Math.min(4, r.awards) &&
        Math.hypot(h.px - (slot - 1.5) * 0.11, h.py - 0.08, h.pz - (pit - 0.151)) < 0.066
      ) {
        r.prize = slot;
        emit('choose', -1, j);
      }
    }
  } else {
    const h = tools[toy.owner];
    if (!h.tracked || Math.abs(h.pz - pit) > 0.29 || Math.abs(h.py - 0.061) > 0.275) {
      Object.assign(toy, spring());
      return;
    }
    if (!h.select) {
      if (toy.draw < 0.026) {
        Object.assign(toy, spring());
        return;
      }
      emit('spring', -1, toy.owner);
      toy.owner = -1;
      toy.state = 'run';
      toy.duration = length / (1.7 + toy.draw * 11);
      return;
    }
    const draw = clamp(toy.anchor - h.px, 0, 0.197);
    if (Math.floor(draw / 0.026) > Math.floor(toy.draw / 0.026)) emit('ratchet', -1, toy.owner);
    toy.s = -draw;
    toy.draw = draw;
  }
}
// SDK grips/palms and select are already in wall space. Motor contact has
// hysteresis in metres and is tested at the actual socket, independent of
// wrist rotation. Each hand can drive either axle, including both at once.
export function controls({ pit, scale, y }, glassZ) {
  const tools = [tool(), tool()],
    toy = spring();
  function button(x, h, z) {
    return Math.hypot(x, z - pit - PAD) < 0.078 && h > -0.047 && h < 0.092;
  }
  function read(r, dt, hands, touches, length, emit) {
    for (const h of tools) {
      h.tracked = false;
      h.hand = null;
      h.down = h.select = false;
    }
    const prize = r.phase === 'prize',
      work = r.phase === 'work';
    let pad = false;
    for (const raw of hands) {
      const j = side(raw.id);
      // Anchor a pinch to its midpoint for the entire pull, even on the
      // opening frame. Switching back to the palm would jerk the spring.
      const fingertip = prize && valid(raw.shape?.tip) && (toy.owner === j ? toy.fingertip : raw.shape.pinch > 0.7);
      const p = fingertip ? raw.shape.tip : (raw.shape?.palm ?? raw);
      if (!valid(p) || p.z < glassZ - 0.07 || (raw.id !== 'left' && raw.id !== 'right')) continue;
      const h = tools[j];
      h.fingertip = fingertip;
      h.hand = raw;
      h.tracked = true;
      h.px = p.x / scale;
      h.py = (p.y - y) / scale;
      h.pz = (p.z - glassZ) / scale;
      h.select = !!(raw.active || raw.start || raw.shape?.pinch > 0.7 || raw.shape?.curl > 0.55);
      h.dx = valid(raw.dir) ? clamp(raw.dir.x, -0.66, 0.66) * 0.42 : 0;
      h.dy = valid(raw.dir) ? clamp(raw.dir.y, -0.67, 0.67) * 0.38 : 0;
      h.x = h.px + (toolLength * h.dx) / scale;
      h.y = h.py + (toolRise + toolLength * h.dy) / scale;
      h.z = Math.max(0.016, h.pz - toolLength / scale);
      pad ||= button(h.px, h.py, h.pz) || (!prize && button(h.x, h.y, h.z));
      const i = h.x > 0 ? 1 : 0;
      const gap = Math.hypot(h.x - rear(i), h.y - (R + lift(r)), (h.z - pit - HUB) * 0.72);
      const reach = Math.min(0.116, 0.096 / scale);
      const target =
        work && r.wheels[i].stage !== 'done' && h.pz > pit + 0.047 && gap < reach * (h.target === i ? 1.29 : 1)
          ? i
          : -1;
      if (target !== h.candidate) h.hover = 0;
      h.candidate = target;
      h.distance = gap;
      if (target >= 0) {
        h.hover += dt;
        h.down = h.select || !!(raw.hand && h.hover > 0.105 && h.z < pit + HUB + 0.024);
      }
    }
    // Resolve attraction before emitting feedback. Prefer the operating tool,
    // keep its seat through the tyre exchange, then break ties by proximity.
    const [left, right] = tools;
    let other;
    if (left.tracked && right.tracked && left.candidate >= 0 && left.candidate === right.candidate) {
      const keepLeft =
        left.down !== right.down
          ? left.down
          : left.target === left.candidate || (right.target !== right.candidate && left.distance <= right.distance);
      other = keepLeft ? right : left;
      other.down = false;
    }
    for (let j = 0; j < tools.length; j++) {
      const h = tools[j];
      const target = h.tracked && other !== h ? h.candidate : -1;
      if (target >= 0 && h.target !== target) emit('snap', target, j);
      h.target = target;
      if (!h.tracked) h.hover = 0;
    }
    for (const f of touches)
      if (Number.isFinite(f.x + f.y + f.d)) {
        pad ||= button(f.x / scale, (f.y - y) / scale, (f.d - glassZ) / scale);
      }
    if (prize) {
      const held = toy.owner !== -1;
      pull(toy, r, tools, length, pit, dt, emit);
      if (held || toy.owner !== -1) pad = false;
    }
    return pad;
  }
  return { tools, toy, read };
}
