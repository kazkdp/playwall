import {
  Group, MeshBasicMaterial, MeshStandardMaterial, SphereGeometry, TorusGeometry,
  Float32BufferAttribute, Color,
} from 'three';
import { disposeGame, ease } from '../kit.js';
import { batchFactory, ceramics } from './ceramics.js';
import { vault, inside } from './vault.js';
import { guardian } from './idol.js';
import { makeRally } from './rally.js';
import { debris } from './debris.js';
import { kilnAudio } from './audio.js';
import { PALM, FIRE, MEGA } from './physics.js';
import { GOLD, COBALT, IVORY, RUST } from './stages.js';

function marble() {
  const geo = new SphereGeometry(1, 24, 16);
  const pos = geo.attributes.position, color = new Color();
  const paint = new Float32Array(3 * pos.count);
  for (let i = 0; i < pos.count; i++) {
    const band = Math.abs(pos.getY(i) + .12 * Math.sin(pos.getX(i) * 5));
    color.setHex(band < .16 ? COBALT : band < .29 ? GOLD : IVORY).toArray(paint, i * 3);
  }
  geo.setAttribute('color', new Float32BufferAttribute(paint, 3));
  return geo;
}

function motion(pair) {
  const ball = pair(marble(), new MeshStandardMaterial({ vertexColors: true, roughness: .28 }), 5);
  const fire = pair(new SphereGeometry(1, 12, 8), new MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: .63, depthWrite: false }), 35);
  const ring = pair(new TorusGeometry(1, .038, 6, 40),
    new MeshBasicMaterial({ transparent: true, opacity: .78, depthWrite: false }), 32);
  const ripples = Array.from({ length: 10 }, () => ({ x: 0, y: 0, life: 0 }));
  let cursor = 0;
  function ripple(x, y) {
    const r = ripples[cursor];
    cursor = (cursor + 1) % ripples.length;
    r.x = x; r.y = y; r.life = .34;
  }
  function palm(h) {
    if (!h.open) return;
    const p = h.p, put = ring(p.z), k = h.recoil / .22;
    const r = PALM * (1 - .21 * k * Math.cos((1 - k) * 8));
    put(k > .59 ? 0xffffff : GOLD, p.x, p.y, p.z, r, r, r, 0, 0, 0, h.n);
    put(COBALT, p.x, p.y, p.z, .88 * r, .88 * r, r, 0, 0, 0, h.n);
  }
  function draw(state, dt) {
    palm(state.left);
    palm(state.right);
    for (let i = 0; i < ripples.length; i++) {
      const r = ripples[i];
      if ((r.life -= dt) <= 0) continue;
      const t = 1 - r.life / .34;
      const size = .055 + t * .22;
      ring(0)(GOLD, r.x, r.y, 0, size);
      ring(0)(RUST, r.x, r.y, 0, size * .86);
    }
    for (let i = 0; i < state.balls.length; i++) {
      const b = state.balls[i];
      if (!b.active) continue;
      const p = b.p, radius = b.r;
      if (b.mode === FIRE || b.mode === MEGA) {
        fire(p.z)(0xffb126, p.x, p.y, p.z, b.r * 1.08);
        for (let j = 1; j <= 6; j++) {
          const t = -.014 * j, z = p.z + t * b.v.z;
          fire(z)(j < 3 ? 0xffe064 : 0xff6824, p.x + t * b.v.x, p.y + t * b.v.y, z, b.r * (1 - j / 7));
        }
      }
      if (b.charge || b.mode === MEGA) ring(p.z)(GOLD, p.x, p.y, p.z, radius * 1.32);
      ball(p.z)(b.charge ? GOLD : 0xffffff, p.x, p.y, p.z, radius, radius, radius,
        p.z * 3, p.z * 6, p.z * 4);
    }
  }
  return { draw, ripple, emblem: ring(-1) };
}

export default {
  create({ PW, PH, room, group, head }) {
    const root = new Group();
    const glassZ = room?.glassZ ?? 0;
    root.position.z = glassZ;
    group.add(root);
    const audio = kilnAudio();
    const { batch, pair, frame } = batchFactory(root, inside);
    const moving = motion(pair), paint = ceramics(batch, moving.emblem);
    const drawIdol = guardian(root, inside, batch);
    const rally = makeRally(PW, PH, glassZ, {
      sound: audio.sound, ripple: moving.ripple, burst(p, c, n) { chips.burst(p, c, n); },
    });
    const { state } = rally, s = state.stage;
    const chips = debris(pair, audio.sound, s);
    const score = vault(root, s);
    function draw(dt) {
      frame(true);
      const lift = (ease(s.age / .56) - 1) * (PH + 3 * s.size);
      paint(s, lift);
      drawIdol(s, state.balls, lift);
      moving.draw(state, dt);
      chips.draw(dt);
      score(s);
      frame(false);
    }
    draw(0);
    let running = false;
    return {
      state,
      opened() {
        running = true;
        audio.open();
      },
      update(dt, _time, _touches, hands) {
        if (!running) return;
        if (head) root.worldToLocal(head.getWorldPosition(state.head));
        dt = Math.min(.08, dt);
        rally.update(dt, hands);
        draw(dt);
      },
      dispose() {
        running = false;
        audio.dispose();
        root.removeFromParent();
        disposeGame(root);
      },
    };
  },
};
