// Slingshot Smash windmill wheels (windmill_sail.glb, origin at the hub on the wheel's back face).
// A wheel is mounted flush on the front face of an open timber crossbeam and turns lazily (~0.5 rad/s)
// round its axle, riding along with the beam. A shot that clips it, or its beam breaking / tipping over,
// tears it loose: it cartwheels away as a visual tumble (no physics body: zero colliders, like debris),
// skips once or twice on the deck and drops off the floating island.
import { Object3D, Matrix4, Vector3, Quaternion, Euler } from '@iwsdk/core';

const G = 9.81;
const _m = new Matrix4();
const _v = new Vector3();
const _w = new Vector3();
const _q = new Quaternion();
const _qs = new Quaternion();
const _e = new Euler();
const _s = new Vector3(1, 1, 1);
const _z = new Vector3(0, 0, 1);
const _up = new Vector3();

export function createWindmills({ layer }) {
  const wheels = [];

  /** def: windmill piece; hub: wall-local hub point (on the beam's front face); support: block record */
  function add(def, hub, support) {
    const proxy = new Object3D();
    proxy.position.copy(hub);
    let local = null; let localQ = null;
    if (support) {
      const p = support.mesh;
      _m.compose(p.position, p.quaternion, _s).invert();
      local = hub.clone().applyMatrix4(_m);
      localQ = p.quaternion.clone().invert();
    }
    const handle = layer.add(proxy, new Matrix4(), def.s);
    const w = {
      def, proxy, handle, support, local, localQ, s: def.s, r: def.w * 0.5,
      angle: Math.random() * 6.28, spin: 0.5 * (def.dir ?? 1),
      state: 'turning', // turning | loose | gone
      prev: hub.clone(), vel: new Vector3(), tumble: new Vector3(), bounces: 0,
      center: hub.clone(),
    };
    wheels.push(w);
    return w;
  }

  /** tear a wheel loose (kick: extra velocity) */
  function release(w, kx = 0, ky = 0, kz = 0) {
    if (w.state !== 'turning') return false;
    w.state = 'loose';
    w.vel.add(_v.set(kx, ky + 0.6, kz + 0.5));
    w.tumble.set((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 3, w.spin * 8 + (Math.random() - 0.5) * 6);
    return true;
  }

  /** a shot at p with radius r: wheels it clips come loose */
  function hitBy(px, py, pz, pr, vx, vy, vz, onLoose) {
    for (const w of wheels) {
      if (w.state !== 'turning') continue;
      const d = Math.hypot(w.center.x - px, w.center.y - py, (w.center.z + 0.02) - pz);
      if (d < pr + w.r * 0.9 && release(w, vx * 0.25, vy * 0.25 + 0.4, vz * 0.15)) onLoose?.(w);
    }
  }

  /** deck: { y, x0, x1, z0, z1 }; voidY: below this a falling wheel is gone */
  function update(dt, deck, voidY, onLoose, onLand) {
    for (const w of wheels) {
      if (w.state === 'gone') continue;
      if (w.state === 'turning') {
        const sup = w.support;
        if (sup) {
          if (sup.broken) { if (release(w)) onLoose?.(w); } else {
            const p = sup.mesh;
            _w.copy(w.local).applyQuaternion(p.quaternion).add(p.position);
            _up.set(0, 1, 0).applyQuaternion(p.quaternion);
            // the beam tipped over or is flying off: the wheel tears loose
            const inv = dt > 1e-4 ? 1 / dt : 0;
            _v.copy(_w).sub(w.prev).multiplyScalar(inv);
            w.vel.copy(_v).clampLength(0, 6);
            w.prev.copy(_w);
            if (_up.y < 0.8 || _v.length() > 1.6) { if (release(w)) onLoose?.(w); }
            if (w.state === 'turning') {
              w.proxy.position.copy(_w);
              _q.copy(p.quaternion).multiply(w.localQ);
            }
          }
        } else _q.identity();
        if (w.state === 'turning') {
          w.angle += w.spin * dt;
          _qs.setFromAxisAngle(_z, w.angle);
          w.proxy.quaternion.copy(_q).multiply(_qs);
        }
      }
      if (w.state === 'loose') {
        w.vel.y -= G * dt;
        w.proxy.position.addScaledVector(w.vel, dt);
        _e.set(w.tumble.x * dt, w.tumble.y * dt, w.tumble.z * dt);
        _q.setFromEuler(_e);
        w.proxy.quaternion.multiply(_q);
        const p = w.proxy.position;
        const onDeck = p.x > deck.x0 && p.x < deck.x1 && p.z > deck.z0 && p.z < deck.z1;
        // the wheel's rim skips on the deck a couple of times, then rolls off the edge
        if (onDeck && w.vel.y < 0 && p.y - w.r * 0.6 <= deck.y && p.y > deck.y - 0.05) {
          p.y = deck.y + w.r * 0.6;
          w.vel.y = -w.vel.y * 0.38;
          w.vel.x = w.vel.x * 0.8 + Math.sign(w.vel.x || p.x || 1) * (0.35 + w.bounces * 0.3);
          w.vel.z += 0.25;
          w.tumble.multiplyScalar(0.7);
          w.bounces++;
          onLand?.(w);
        }
        if (p.y < voidY) { w.state = 'gone'; w.handle.removed = true; continue; }
      }
      w.center.copy(w.proxy.position);
    }
  }

  function clear() { wheels.length = 0; }

  return { wheels, add, release, hitBy, update, clear };
}
