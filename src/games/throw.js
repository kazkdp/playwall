// Throw! (ported from vrtest power-wall.html, reworked on the SDK, 0.17).
// Like the ball walls at play centres: targets sit on the wall and a ball
// waits in each hand. Close your hand round it (or pinch, or hold the
// controller trigger) and it is in your grip; swing and open your hand to
// throw it. Open your hand slowly and the ball just stays in your palm.
//
// Feel (Kas, 2026-12-04: holding "doesn't feel like part of my hand", the
// aim "seems off"):
// - The ball sits on your palm, in front of it (the SDK hand joints, through
//   hands[i].shape), and is drawn where your hand is this frame, without lag.
// - Flight, bounces and rolling are the SDK's Havok physics: on release the
//   ball becomes a dynamic PhysicsBody and leaves with the hand's velocity,
//   estimated the way the SDK's own PhysicsSystem does it for grabbed bodies
//   (smoothed over 50 ms, capped at 10 m/s). Balls bounce off the wall and
//   the floor (static bodies) and roll.
// - Custom on purpose: the SDK's grab (OneHandGrabbable) only holds on a
//   pinch or squeeze and needs the ball inside its 7 cm grab sphere, and its
//   release runs only for the SDK's own grabs; a ball that waits in the palm
//   and goes on a closing hand is not something it can do. So the hold is
//   ours and the throw hands the SDK physics the same smoothed velocity.
//   We also take the fastest smoothed velocity of the last 0.1 s: tracking
//   sees a hand open a few frames late, when the arm is already slowing.
// - Aim help is only a small nudge for near misses (it bends a throw that
//   would land within 15 cm of a target 35 % of the way). No more forced
//   speed or direction.
// Hits are found here, not by the physics (IWSDK 1.2.0 has no contact
// events): a ball arriving at the wall face over a target hits it. A hard hit
// bursts the ball; a soft one bounces off. Misses bounce.
// Balls held are drawn in wall coordinates (z out of the wall, -y down: the
// wall is always upright). Flying balls are top-level ECS entities in world
// space, as physics bodies are.
import {
  Group, Mesh, Object3D, CircleGeometry, SphereGeometry, MeshBasicMaterial, MeshStandardMaterial, Vector3, Quaternion, Matrix4,
  PhysicsBody, PhysicsShape, PhysicsManipulation, PhysicsState, PhysicsShapeType,
} from '@iwsdk/core';
import { rand, pick, easeOutBack, canvasTex, neonBackdrop, glowPlane, sfx } from './kit.js';

const BALL_COLS = [0xff4081, 0x00e5ff, 0xffc400, 0x76ff03, 0xd500f9];
const BALL_R = .034;        // about a tennis ball: big enough to feel held
const GRAV_FACTOR = .6;     // a little floaty: 0.6 g
const G = 9.81 * GRAV_FACTOR;
const SMOOTH = .05;         // s, the SDK's release smoothing (RELEASE_VELOCITY_SMOOTHING_SECONDS)
const PEAK_WINDOW = .1;     // s, take the fastest smoothed velocity in this window
const MAX_SPEED = 10;       // m/s, the SDK's release cap
const MIN_THROW = .7;       // m/s, slower than this the ball stays in the hand
const GRIP_ON = .6, GRIP_OFF = .38; // finger curl to grip / let go (hands[i].shape.curl)
const NUDGE_R = .15, NUDGE_K = .35;
const HARD = 1.6;           // m/s into the wall: a hard hit bursts the ball
const MAX_FLYING = 14;
const LIFE = 7;             // s a thrown ball lasts at most

export default {
  id: 'throw', title: 'Throw!', color: 0xff3d00,
  icon(g, w, h) {
    ['#ffffff', '#ff3d00', '#ffffff', '#ff3d00', '#ffd600'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(w * .56, h * .44, w * (.3 - i * .06), 0, Math.PI * 2); g.fill(); });
    g.fillStyle = '#00e5ff'; g.beginPath(); g.arc(w * .26, h * .74, w * .09, 0, Math.PI * 2); g.fill();
  },
  create({ PW, PH, group, fx, world }) {
    group.add(neonBackdrop(PW, PH, '#112040', '#040814', 'rgba(140,180,255,0.06)', 60));
    const targetTex = canvasTex(256, 256, (g, w) => {
      const rings = ['#ffffff', '#ff3d00', '#ffffff', '#ff3d00', '#ffd600'];
      rings.forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(w / 2, w / 2, 124 - i * 25, 0, Math.PI * 2); g.fill(); });
      g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 3; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(w / 2, w / 2, 124 - i * 25, 0, Math.PI * 2); g.stroke(); }
    });
    const TR = .085;
    const tGeo = new CircleGeometry(TR, 48);
    const targets = [];
    const state = { hits: 0, throws: 0, bounces: 0 };
    function placeTarget(tg) {
      for (let k = 0; k < 30; k++) {
        tg.x = rand(-PW / 2 + TR * 1.3, PW / 2 - TR * 1.3); tg.y = rand(-PH / 2 + TR * 1.6, PH / 2 - TR * 1.2);
        if (targets.every(o => o === tg || Math.hypot(o.x - tg.x, o.y - tg.y) > TR * 2.6)) break;
      }
      tg.grow = 0; tg.vx = state.hits > 6 && Math.random() < .5 ? rand(.04, .08) * (Math.random() < .5 ? -1 : 1) : 0;
    }
    const nT = PW > 1.4 ? 4 : 3;
    for (let i = 0; i < nT; i++) {
      const g = new Group();
      const face = new Mesh(tGeo, new MeshBasicMaterial({ map: targetTex, transparent: true, toneMapped: false }));
      face.position.z = .001;
      g.add(glowPlane(TR * 3.2, 0xff6e40, .35), face);
      group.add(g);
      const tg = { g, face, x: 0, y: 0, grow: 0, vx: 0, pop: 0 };
      targets.push(tg); placeTarget(tg);
    }

    // ---- wall <-> world ----
    group.updateWorldMatrix(true, false);
    const toWorld = new Matrix4().copy(group.matrixWorld), toWall = toWorld.clone().invert();
    const wallQ = new Quaternion(); toWorld.decompose(new Vector3(), wallQ, new Vector3());
    const wallQInv = wallQ.clone().invert();
    const _v = new Vector3(), _w = new Vector3();

    // ---- static colliders: the wall face (bigger than the wall: it is a real wall) and the floor ----
    const statics = [];
    function staticBox(pos, quat, dims, restitution) {
      const o = new Object3D(); o.position.copy(pos); o.quaternion.copy(quat);
      const e = world.createTransformEntity(o);
      e.addComponent(PhysicsShape, { shape: PhysicsShapeType.Box, dimensions: dims, restitution, friction: .6 });
      e.addComponent(PhysicsBody, { state: PhysicsState.Static });
      statics.push(e);
    }
    if (world) {
      staticBox(new Vector3(0, 0, -.05).applyMatrix4(toWorld), wallQ, [PW + 3, PH + 3, .1], .5);
      const c = new Vector3(0, 0, 1.2).applyMatrix4(toWorld);
      staticBox(new Vector3(c.x, -.05, c.z), new Quaternion(), [8, .1, 8], .45);
    }

    // ---- balls ----
    const ballGeo = new SphereGeometry(BALL_R, 24, 16);
    const halo = () => glowPlane(BALL_R * 4.2, 0xffffff, .22);
    const balls = [];          // flying (physics) balls
    const held = new Map();    // hand id -> ball waiting on / gripped in that hand
    const cool = new Map();    // hand id -> time when the next ball may appear
    let lastHands = [];
    function makeBall() {
      const col = pick(BALL_COLS);
      const m = new Mesh(ballGeo, new MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: .28, roughness: .38 }));
      const h = halo(); h.material.color.set(col); m.add(h);
      m.scale.setScalar(.001);
      return { m, halo: h, col, grip: false, born: 0, ema: new Vector3(), last: null, hist: [], entity: null, t: 0, pv: new Vector3(), pw: new Vector3(), touched: false, floorHit: false, onFloor: 0, still: 0, out: 0, hand: null };
    }
    function disposeBall(b) {
      if (b.entity) { try { b.entity.dispose({ disposeResources: false }); } catch { /* gone */ } b.entity = null; }
      b.m.removeFromParent(); b.m.material.dispose(); b.halo.material.dispose();
    }
    function removeBall(b) { const i = balls.indexOf(b); if (i >= 0) balls.splice(i, 1); disposeBall(b); }

    // Where the ball sits on a hand, in wall coordinates: in front of the palm
    // (a little deeper once gripped), else at the controller's grip point.
    function holdPoint(h, b, out) {
      const s = h.shape;
      if (s) return out.set(s.palm.x, s.palm.y, s.palm.z).addScaledVector(_w.set(s.normal.x, s.normal.y, s.normal.z), BALL_R * (b.grip ? .8 : 1.15));
      return out.set(h.x, h.y, h.z);
    }
    function wantsGrip(h, b) {
      if (h.active) return true;                       // pinch or trigger
      if (!h.shape) return false;
      return b.grip ? h.shape.curl > GRIP_OFF : h.shape.curl > GRIP_ON;
    }

    // Velocity at release, like the SDK: a 50 ms smoothed hand velocity; the
    // fastest one of the last 0.1 s, capped at 10 m/s. Wall coordinates.
    function releaseVelocity(b) {
      let best = b.ema;
      for (const s of b.hist) if (s.v.lengthSq() > best.lengthSq()) best = s.v;
      return best.clone().clampLength(0, MAX_SPEED);
    }
    // The small near-miss nudge (wall coordinates, gravity -y).
    function nudge(p0, vel) {
      if (vel.z > -.2) return;
      const tHit = (p0.z - BALL_R) / -vel.z;
      if (tHit <= 0 || tHit > 2) return;
      const lx = p0.x + vel.x * tHit, ly = p0.y + vel.y * tHit - .5 * G * tHit * tHit;
      let best = null;
      for (const tg of targets) { if (tg.pop > 0) continue; const d = Math.hypot(tg.x - lx, tg.y - ly); if (d < NUDGE_R && (!best || d < best.d)) best = { tg, d }; }
      if (best) { vel.x += (best.tg.x - lx) * NUDGE_K / tHit; vel.y += (best.tg.y - ly) * NUDGE_K / tHit; }
    }
    function launch(b, vel, h) {
      const p0 = b.m.position.clone();                 // wall coordinates
      nudge(p0, vel);
      const wp = p0.clone().applyMatrix4(toWorld);
      const wv = vel.clone().applyQuaternion(wallQ);
      group.remove(b.m);
      b.m.scale.setScalar(1);
      b.entity = world.createTransformEntity(b.m);
      (b.m.parent ?? group).worldToLocal(b.m.position.copy(wp));
      b.entity.addComponent(PhysicsShape, { shape: PhysicsShapeType.Sphere, dimensions: [BALL_R, 0, 0], restitution: .62, friction: .5, density: .6 });
      b.entity.addComponent(PhysicsBody, { state: PhysicsState.Dynamic, gravityFactor: GRAV_FACTOR, linearDamping: .05, angularDamping: .4 });
      // a little backspin-free roll along the throw; the sphere doesn't care much
      b.entity.addComponent(PhysicsManipulation, { linearVelocity: wv.toArray(), angularVelocity: [wv.z * 4, 0, -wv.x * 4] });
      b.t = 0; b.hand = h?.id ?? null; b.pv.copy(vel); b.pw.copy(wv);
      balls.push(b);
      state.throws++;
      sfx.noise({ type: 'bandpass', f: 700, f2: 1800, q: 1, a: .01, d: .15, peak: .12 });
      h?.buzz?.(.35, 25);
      while (balls.length > MAX_FLYING) removeBall(balls[0]);
    }
    function throwerBuzz(b, k, ms) { lastHands.find(h => h.id === b.hand)?.buzz?.(k, ms); }

    function hitWall(b, x, y, into) {
      const pos = new Vector3(x, y, .02);
      let hitT = null;
      for (const tg of targets) if (tg.pop <= 0 && Math.hypot(tg.x - x, tg.y - y) < TR * 1.12) hitT = tg;
      if (!hitT) {
        state.bounces++;
        const k = Math.min(1, into / 4);
        sfx.noise({ type: 'lowpass', f: 500 + 500 * k, f2: 150, q: 1, a: .001, d: .08, peak: .15 + .25 * k });
        fx.burst(pos, { n: 6, colors: [b.col, 0xffffff], tex: 'dot', speed: .25, grav: 1.4, life: .4, size: .01 });
        fx.ripple(x, y, b.col, .1 + .06 * k);
        return false;
      }
      const bull = Math.hypot(hitT.x - x, hitT.y - y) < TR * .3, hard = into > HARD;
      state.hits++; hitT.pop = .5;
      sfx.noise({ type: 'lowpass', f: 900, f2: 200, q: 1, a: .001, d: .12, peak: .45 });
      [1, 1.25, 1.5].concat(bull ? [2, 2.5] : []).forEach((m, i) => sfx.tone({ type: 'triangle', f: 523.25 * m, at: .05 + i * .06, a: .005, d: .35, peak: .1 }));
      fx.burst(pos, { n: 24, colors: [0xff3d00, 0xffd600, 0xffffff], tex: 'star', speed: .7, grav: .6, life: .8, size: .018, spin: 5 });
      fx.ripple(x, y, b.col, .22);
      if (bull) fx.confetti(pos, 30);
      throwerBuzz(b, hard ? 1 : .6, hard ? 70 : 40);
      if (hard) {
        // the ball bursts into its colour
        fx.burst(pos, { n: 26, colors: [b.col, b.col, 0xffffff], tex: 'dot', speed: .9, grav: 1.6, life: .7, size: .02 });
        return true;
      }
      return false;
    }

    let time = 0;
    const tmp = new Vector3();
    function update(dt, t, touches, hands = []) {
      time += dt; lastHands = hands;
      // ---- balls in hands ----
      for (const h of hands) {
        let b = held.get(h.id);
        if (!b) {
          // a new ball appears in a hand that is out in the room
          if (h.z < .12 || time < (cool.get(h.id) ?? 0)) continue;
          b = makeBall(); b.born = time; group.add(b.m); held.set(h.id, b);
          sfx.tone({ type: 'sine', f: 620, f2: 880, a: .004, d: .12, peak: .07 });
        }
        holdPoint(h, b, tmp);
        // velocity of the hold point, smoothed like the SDK (wall coordinates)
        if (b.last && dt > 0) {
          const inst = _v.subVectors(tmp, b.last).divideScalar(dt);
          b.ema.lerp(inst, 1 - Math.exp(-dt / SMOOTH));
          b.hist.push({ v: b.ema.clone(), t: time });
          while (b.hist.length && time - b.hist[0].t > PEAK_WINDOW) b.hist.shift();
        }
        b.last = (b.last ?? new Vector3()).copy(tmp);
        b.m.position.copy(tmp);
        const grow = Math.min(1, (time - b.born) / .25);
        const grip = wantsGrip(h, b);
        if (grip && !b.grip) { b.grip = true; sfx.tone({ type: 'sine', f: 330, a: .002, d: .06, peak: .06 }); h.buzz?.(.25, 18); }
        b.m.scale.setScalar(Math.max(.001, easeOutBack(grow)) * (b.grip ? .97 : 1 + Math.sin(time * 5) * .025));
        b.halo.material.opacity = b.grip ? .14 : .22;
        if (!grip && b.grip) {
          b.grip = false;
          const vel = releaseVelocity(b);
          if (vel.length() >= MIN_THROW && h.z > .1) {
            held.delete(h.id); cool.set(h.id, time + .35);
            launch(b, vel, h);
          }
          // a slow open: the ball stays resting in the hand
        }
      }
      // A hand that vanished (tracking lost) lets its ball fade away.
      for (const [id, b] of held) if (!hands.some(h => h.id === id)) { held.delete(id); disposeBall(b); }

      // ---- balls in flight (physics moves them) ----
      for (const b of balls.slice()) {
        b.t += dt;
        b.m.getWorldPosition(_w);
        const p = _v.copy(_w).applyMatrix4(toWall);
        const lv = b.entity?.getVectorView?.(PhysicsBody, '_linearVelocity');
        const wv = lv ? tmp.set(lv[0], lv[1], lv[2]) : tmp.copy(b.pw);
        const vLocal = wv.clone().applyQuaternion(wallQInv);
        // arriving at the wall face: use last frame's velocity (the bounce may already have happened)
        if (!b.touched && p.z < BALL_R + .03 && b.pv.z < -.25 && Math.abs(p.x) < PW / 2 + .02 && Math.abs(p.y) < PH / 2 + .02) {
          b.touched = true;
          const into = -b.pv.z;
          if (hitWall(b, p.x, p.y, into)) { removeBall(b); continue; }
        }
        if (b.touched && p.z > BALL_R + .08) b.touched = false;
        // the floor: a soft thud when it lands
        if (!b.floorHit && _w.y < BALL_R + .03 && b.pw.y < -.6) { b.floorHit = true; const k = Math.min(1, -b.pw.y / 4); sfx.noise({ type: 'lowpass', f: 260 + 300 * k, f2: 90, q: 1, a: .001, d: .09, peak: .12 + .25 * k }); }
        if (b.floorHit && _w.y > BALL_R + .1) b.floorHit = false;
        b.pv.copy(vLocal); b.pw.copy(wv);
        b.still = wv.length() < .08 ? b.still + dt : 0;
        b.onFloor = _w.y < BALL_R + .02 ? b.onFloor + dt : 0;   // rolling away on the floor: fade after 1.5 s
        if (b.t > LIFE || b.still > 1.2 || b.onFloor > 1.5 || _w.y < -1) b.out += dt;
        if (b.out > 0) { b.m.scale.setScalar(Math.max(.001, 1 - b.out / .35)); if (b.out > .35) removeBall(b); }
      }

      // ---- targets ----
      for (const tg of targets) {
        if (tg.pop > 0) {
          tg.pop -= dt;
          tg.g.scale.setScalar(tg.pop > 0 ? 1 + (.5 - tg.pop) * 1.5 : .001);
          tg.face.material.opacity = Math.max(0, tg.pop * 2);
          if (tg.pop <= 0) { tg.face.material.opacity = 1; placeTarget(tg); }
          continue;
        }
        tg.grow = Math.min(1, tg.grow + dt * 3);
        if (tg.vx) { tg.x += tg.vx * dt; if (Math.abs(tg.x) > PW / 2 - TR * 1.3) { tg.x = Math.sign(tg.x) * (PW / 2 - TR * 1.3); tg.vx = -tg.vx; } }
        tg.g.position.set(tg.x, tg.y, .003);
        tg.g.scale.setScalar(Math.max(.001, easeOutBack(tg.grow)) * (1 + Math.sin(t * 3 + tg.x * 7) * .03));
      }
    }
    function dispose() {
      for (const b of balls.slice()) removeBall(b);
      for (const b of held.values()) disposeBall(b);
      held.clear();
      for (const e of statics) { try { e.dispose({ disposeResources: false }); } catch { /* gone */ } }
      statics.length = 0;
      ballGeo.dispose();
    }
    const api = { update, dispose, state, targets, balls, held, toWorld, toWall };
    if (import.meta.env?.DEV) window.__throw = api;
    return api;
  },
};
