// Slingshot Smash block chunks (Kas 2026-12-11: smoother tumbles, "tiny details when impacted").
// A broken wood or stone block no longer just vanishes in a puff: it splits along its longest side
// into 2-3 real-looking pieces that carry the block's own speed and spin, tumble, bounce and skid on
// the deck (or the room floor), linger a moment like splinters, then sink and shrink away. Pieces
// that leave the deck just keep falling towards the fields far below and are gone out of view.
// Visual only (no physics bodies): each chunk is a handle in the fort kit's chunk prop layer (one
// InstancedMesh per material, portal + room copy), so all chunks of a material cost one draw call.
import { Object3D, Matrix4, Vector3, Quaternion } from '@iwsdk/core';

const UNIT = 0.1;          // the chunk geometry is a 0.1 m chamfered cube (fort-kit.js)
const G = 9.81;
const LINGER = 2.2;        // seconds a chunk rests on the deck before it fades
const FADE = 0.45;

const _q = new Quaternion();
const _w = new Vector3();
const _id = new Matrix4();

/** Split a block of size w x h x d into n pieces along its longest axis (sizes + local centre offsets). */
export function splitBlock(w, h, d, n, rnd = Math.random) {
  const L = w >= h && w >= d ? 0 : (h >= d ? 1 : 2);
  const size = [w, h, d];
  const len = size[L];
  const cuts = [];
  let acc = 0;
  for (let i = 0; i < n; i++) {
    const share = i === n - 1 ? 1 - acc : (1 / n) * (0.75 + rnd() * 0.5);
    cuts.push(Math.max(0.12, share));
    acc += cuts[i];
  }
  const total = cuts.reduce((a, b) => a + b, 0);
  const out = [];
  let start = -len / 2;
  for (let i = 0; i < n; i++) {
    const l = (cuts[i] / total) * len;
    const s = size.slice();
    s[L] = l;
    // a broken piece is a little ragged: slightly thinner across, never bigger than the block
    for (let k = 0; k < 3; k++) if (k !== L) s[k] *= 0.82 + rnd() * 0.16;
    const off = [0, 0, 0];
    off[L] = start + l / 2;
    out.push({ size: s, offset: off });
    start += l;
  }
  return out;
}

export function createChunks({ layers, capacity = 30 }) {
  const live = [];
  const free = [];
  for (let i = 0; i < capacity; i++) free.push({ proxy: new Object3D(), handle: null, extra: new Matrix4() });

  /**
   * Break a block: pos/quat = its world pose in wall space, size = [w, h, d], vel/ang = its velocity,
   * push = how hard it was hit (outward kick), material 'wood' | 'stone', tint = the block's tint Color.
   */
  function spawn(material, pos, quat, size, vel, ang, push = 0.6, inRoom = false, tint = null) {
    const layer = layers[material];
    if (!layer) return 0;
    const n = Math.max(size[0], size[1], size[2]) > 0.16 ? 3 : 2;
    const parts = splitBlock(size[0], size[1], size[2], n);
    let made = 0;
    for (const p of parts) {
      let c = free.pop();
      if (!c) {
        // reuse the oldest resting chunk
        let best = -1;
        for (let i = 0; i < live.length; i++) if (live[i].rest > 0) { best = i; break; }
        if (best < 0) break;
        c = live.splice(best, 1)[0];
        c.layer.remove(c.handle);
      }
      _w.set(p.offset[0], p.offset[1], p.offset[2]).applyQuaternion(quat);
      c.proxy.position.copy(pos).add(_w);
      c.proxy.quaternion.copy(quat);
      c.layer = layer;
      c.handle = layer.add(c.proxy, _id, 1, tint);
      c.extra.makeScale(p.size[0] / UNIT, p.size[1] / UNIT, p.size[2] / UNIT);
      c.handle.extra = c.extra;
      c.size = p.size;
      c.half = Math.min(p.size[0], p.size[1], p.size[2]) * 0.5;
      // the block's own motion, plus a kick away from its centre and a little up
      const k = push * (0.6 + Math.random() * 0.7);
      c.vx = vel.x + _w.x * 6 * k + (Math.random() - 0.5) * 0.4 * k;
      c.vy = vel.y + Math.abs(_w.y) * 3 * k + (0.35 + Math.random() * 0.6) * k;
      c.vz = vel.z + _w.z * 6 * k + (Math.random() - 0.5) * 0.4 * k;
      c.wx = ang.x + (Math.random() - 0.5) * 9 * k;
      c.wy = ang.y + (Math.random() - 0.5) * 6 * k;
      c.wz = ang.z + (Math.random() - 0.5) * 9 * k;
      c.rest = 0; c.fade = 0; c.room = inRoom; c.bounces = 0;
      layer.setRoom(c.handle, inRoom);
      live.push(c);
      made++;
    }
    return made;
  }

  /**
   * deck: { y, x0, x1, z0, z1 } (wall space), roomFloorY, voidY.
   * onLand(x, y, z, material, speed) is called on a hard first landing (thunk + dust).
   */
  function update(dt, deck, roomFloorY, voidY, onLand = null) {
    for (let i = live.length - 1; i >= 0; i--) {
      const c = live[i];
      const p = c.proxy.position;
      if (c.rest > 0) {
        c.rest += dt;
        if (c.rest > LINGER) {
          c.fade += dt / FADE;
          const s = Math.max(0.02, 1 - c.fade);
          c.extra.makeScale(c.size[0] / UNIT * s, c.size[1] / UNIT * s, c.size[2] / UNIT * s);
          p.y -= dt * 0.02;
          if (c.fade >= 1) { release(i); continue; }
        }
        continue;
      }
      c.vy -= G * dt;
      const air = Math.exp(-0.15 * dt);
      c.vx *= air; c.vz *= air;
      p.x += c.vx * dt; p.y += c.vy * dt; p.z += c.vz * dt;
      // spin: integrate the angular velocity into the orientation
      const wl = Math.hypot(c.wx, c.wy, c.wz);
      if (wl > 1e-4) {
        _w.set(c.wx / wl, c.wy / wl, c.wz / wl);
        _q.setFromAxisAngle(_w, wl * dt);
        c.proxy.quaternion.premultiply(_q);
      }
      if (!c.room && p.z > -0.02) { c.room = true; c.layer.setRoom(c.handle, true); }
      const onDeck = !c.room && p.x > deck.x0 && p.x < deck.x1 && p.z > deck.z0 && p.z < deck.z1 && p.y > deck.y - 0.15;
      const floor = c.room ? roomFloorY : (onDeck ? deck.y : -Infinity);
      if (p.y - c.half < floor && c.vy < 0) {
        const speed = -c.vy;
        p.y = floor + c.half;
        if (c.bounces === 0 && speed > 0.9) onLand?.(p.x, floor, p.z, c.layer === layers.wood ? 'wood' : 'stone', speed);
        c.bounces++;
        c.vy = speed * 0.28;
        c.vx *= 0.55; c.vz *= 0.55;
        c.wx *= 0.45; c.wy *= 0.6; c.wz *= 0.45;
        if (speed < 0.5 && Math.hypot(c.vx, c.vz) < 0.12) {
          c.rest = 1e-3; c.vx = c.vy = c.vz = 0;
        }
      }
      if (p.y < voidY) release(i);
    }
  }

  function release(i) {
    const c = live[i];
    c.layer.remove(c.handle);
    c.handle = null;
    live.splice(i, 1);
    free.push(c);
  }

  function clear() {
    while (live.length) release(live.length - 1);
  }

  return {
    spawn, update, clear,
    get count() { return live.length; },
  };
}
