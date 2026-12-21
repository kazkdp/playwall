// All simulation points are in the same frame as the town, including the
// portion in front of the window. Convert physical speeds at emission only.
import { Vector3, Quaternion } from '@iwsdk/core';

export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(x, b));
const DT = 1 / 144;
const CAP = 112;
const axes = ['x', 'y', 'z'];

export function obstacles(halfWidth, halfHeight) {
  const solids = [];
  const hit = { p: new Vector3(), n: new Vector3(), v: new Vector3(), target: null, t: 0 };
  const start = new Vector3(),
    delta = new Vector3(),
    inv = new Quaternion();
  const wall = { material: 'rim' };

  function box(material, x, y, z, w, h, d, receive = null, q = null) {
    const b = {
      material,
      p: new Vector3(x, y, z),
      r: new Vector3(w / 2, h / 2, d / 2),
      q,
      receive,
      enabled: true,
      radius: Math.hypot(w, h, d) / 2,
    };
    solids.push(b);
    return b;
  }

  // Sweep the whole interval: a thin shutter must stop even a fast jet.
  function cast(a, b, v) {
    hit.t = 2;
    hit.target = null;
    if (a.z >= 0 && b.z < 0) {
      const t = a.z / (a.z - b.z);
      if (Math.abs(a.x + (b.x - a.x) * t) > halfWidth || Math.abs(a.y + (b.y - a.y) * t) > halfHeight) {
        hit.t = t;
        hit.n.set(0, 0, 1);
        hit.target = wall;
      }
    }
    const mx = (a.x + b.x) * 0.5,
      my = (a.y + b.y) * 0.5,
      mz = (a.z + b.z) * 0.5;
    const ex = Math.abs(a.x - b.x) * 0.5,
      ey = Math.abs(a.y - b.y) * 0.5,
      ez = Math.abs(a.z - b.z) * 0.5;
    outer: for (const s of solids) {
      if (!s.enabled) continue;
      const p = s.p,
        r = s.r;
      if (
        Math.abs(mz - p.z) > ez + (s.q ? s.radius : r.z) ||
        Math.abs(mx - p.x) > ex + (s.q ? s.radius : r.x) ||
        Math.abs(my - p.y) > ey + (s.q ? s.radius : r.y)
      )
        continue;
      start.subVectors(a, p);
      delta.subVectors(b, a);
      if (s.q) {
        inv.copy(s.q).invert();
        start.applyQuaternion(inv);
        delta.applyQuaternion(inv);
      }
      let near = -Infinity,
        far = 1,
        face = 'z';
      for (let i = 0; i < 3; i++) {
        const k = axes[i],
          u = delta[k],
          o = start[k];
        if (Math.abs(u) < 1e-9) {
          if (Math.abs(o) > r[k]) continue outer;
          continue;
        }
        const t1 = (-r[k] - o) / u,
          t2 = (r[k] - o) / u;
        if (Math.min(t1, t2) > near) {
          near = Math.min(t1, t2);
          face = k;
        }
        far = Math.min(far, Math.max(t1, t2));
        if (near > far || far < 0 || near >= hit.t) continue outer;
      }
      hit.t = Math.max(0, near);
      hit.target = s;
      hit.n.set(0, 0, 0)[face] = delta[face] > 0 ? -1 : 1;
      if (s.q) hit.n.applyQuaternion(s.q);
    }
    if (!hit.target) return null;
    hit.p.lerpVectors(a, b, hit.t);
    hit.v.copy(v);
    return hit;
  }
  return { box, cast, solids };
}

export function flight(scene, scale, impact) {
  const gravity = 9.81 / scale;
  const pool = Array.from({ length: CAP }, () => ({
    p: new Vector3(),
    v: new Vector3(),
    age: 0,
    strength: 0,
    active: false,
    end: false,
    serial: 0,
  }));
  const next = new Vector3(),
    previous = new Vector3(),
    aim = new Vector3();
  let clock = 0,
    cursor = -1,
    serial = 0,
    flowing = false,
    pressure = 0;
  const at = (i) => pool[(cursor - i + CAP) % CAP];
  function advance(dt, open, mouth, dir) {
    if (open !== flowing) {
      serial++;
      previous.copy(mouth);
      aim.copy(dir);
      flowing = open;
    }
    clock += dt;
    while (clock >= DT) {
      clock -= DT;
      for (const s of pool) {
        if (!s.active) continue;
        if (s.end || s.age > 0.73) {
          s.active = false;
          continue;
        }
        next.copy(s.p).addScaledVector(s.v, DT);
        next.y -= 0.5 * gravity * DT * DT;
        s.v.y -= gravity * DT;
        s.age += DT;
        const h = scene.cast(s.p, next, s.v);
        if (h) {
          s.p.copy(h.p);
          s.end = true;
          const speed = s.v.length() * scale;
          const impulse = DT * s.strength * clamp(speed / 7, 0.35, 1.3);
          impact(h, impulse);
        } else s.p.copy(next);
      }
      pressure += ((open ? 1 : 0) - pressure) * (open ? 0.087 : 0.16);
      if (!open) continue;
      cursor = (cursor + 1) % CAP;
      const s = pool[cursor],
        u = clamp(1 - clock / dt);
      s.p.lerpVectors(previous, mouth, u);
      s.v
        .lerpVectors(aim, dir, u)
        .normalize()
        .multiplyScalar((4.15 + 3.5 * pressure) / scale);
      s.strength = 0.35 + 0.65 * pressure;
      s.active = true;
      s.end = false;
      s.age = 0;
      s.serial = ++serial;
    }
    previous.copy(mouth);
    aim.copy(dir);
  }
  return {
    advance,
    pool,
    at,
    get pressure() {
      return pressure;
    },
    get serial() {
      return serial;
    },
  };
}
