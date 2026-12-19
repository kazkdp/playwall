import { Vector3 } from 'three';
import { contact, advance } from './touch.js';
import { collapse, HITSTOP } from './collapse.js';
import { RADIUS, protect, spin } from './pendulum.js';
import { disposeArt } from './art.js';

// The shortest stack is closest. The taller ones follow the ball's rising
// arc. Stagger in depth so that the back row is reachable on narrow walls.
export function towers(width, floor) {
  const span = Math.min(width, 1.72), blocks = [];
  for (let i = -2; i <= 2; i++) {
    const row = Math.abs(i), x = i * span * .192;
    const size = Math.min(.29, span * .163);
    let height = 0;
    for (let layer = 0; layer < 6 + row * 3; layer++) {
      const syrup = layer % 4 === 2;
      const h = syrup ? .018 : .056, w = size * (syrup ? 1.035 : 1);
      blocks.push({ food: syrup ? 'syrup' : 'pancake', kind: 'slab',
        x, y: floor + height + .5 * h, z: -.99 - row * .39,
        w, d: w, h, color: syrup ? 0xc8641c : 0xf7c35c });
      height += h;
    }
  }
  return blocks;
}

export function playground({ PW, root, room, p, eye, track, floor, glass, cutout, mood, audio, draw, marks, fx, rig }) {
  let time = 0, freeze = 0, age = 2, lastHit = 0, disposed = false, started = false;
  const prev = new Vector3();
  const scene = collapse(towers(PW, floor), PW * .475, floor, event);
  const times = new Float32Array(scene.blocks.length);
  const landing = scene.blocks.map(b => .08 + (b.y - floor) * .22 + .052 * (-b.z - .99));
  const touch = contact(root.position.z, power => {
    audio.play(power > 1 ? 'clang' : 'nudge');
    rig.slack(.003 + .002 * power);
    rig.tick(2);
    p.flash = .16 + Math.min(.35, power * .11);
  });
  const warmMaterials = [cutout.material];
  root.traverse(o => {
    if (o.material && !warmMaterials.includes(o.material)) warmMaterials.push(o.material);
  });

  function event(type, b, value) {
    if (type === 'wake') {
      draw.kick(b, time);
      fx.crumble(b, value);
    } else if (type === 'clatter') {
      draw.kick(b, time);
      fx.event(type, b, value);
      audio.play(type, value);
    }
  }

  function strike(vx, vz, returning) {
    lastHit = time;
    if (p.impactCooldown > 0) return;
    const primary = returning ? !p.struckBack : !p.hit;
    if (returning) p.struckBack = true;
    else p.hit = true;
    p.impactCooldown = .09;
    const speed = Math.hypot(vx, vz);
    p.vx *= .95; p.vz *= .95;
    spin(p, vx || -p.x || 1);
    fx.event('impact', p, speed, primary);
    audio.play('impact', speed);
    rig.recoil();
    if (primary) freeze = HITSTOP;
  }

  function simulate(dt) {
    let left = dt;
    while (left > 1e-7) {
      const h = Math.min(left, 1 / 120);
      left -= h;
      if (freeze > 0) { freeze = Math.max(0, freeze - h); continue; }
      touch.step(p, left / dt, h);
      const returning = p.phase === 'return', vx = p.vx, vz = p.vz;
      prev.copy(p);
      advance(p, h, eye);
      if (Math.min(prev.z, p.z) < -.52 && (scene.sweep(prev, p, RADIUS, vx, vz) & 1)) {
        strike(vx, vz, returning);
      }
      scene.step(h);
    }
  }

  function rebuild(dt) {
    age += dt;
    // A player can volley indefinitely without ever entering the cradle.
    // Refill when the ball is clear of the counter, even mid-volley.
    if (!scene.fallen || time - lastHit < 1.6 || p.z < -RADIUS) return;
    // Only missing layers plop back into place. Keep the ball live even
    // during rebuilding, with the nearest stack restored first.
    for (let i = 0; i < scene.blocks.length; i++) {
      const b = scene.blocks[i];
      times[i] = b.awake ? landing[i] : -1;
    }
    scene.reset();
    fx.reset();
    age = 0;
    audio.play('build', 3);
  }

  return {
    state: {
      ball: p, floor, blocks: scene.blocks, chain: rig.chain,
      get fallen() { return scene.fallen; },
      get rebuilding() { return age < .24; },
    },
    warmMaterials,
    get ready() { return !disposed; },
    update(dt, _t, tips = [], hands = []) {
      if (disposed) return;
      if (!started) {
        started = true;
        room?.setPortal?.(false);
        audio.update(0, 0);
      }
      time += dt;
      track();
      cutout.update();
      touch.begin(dt, tips, hands);
      simulate(Math.min(.08, dt));
      protect(p, eye);
      rebuild(dt);
      mood.update(dt);
      audio.update(dt, 0, Math.hypot(p.vx, p.vz), rig.chain.slack);
      root.updateWorldMatrix(true, false);
      glass.copy(root.matrixWorld).invert();
      marks.begin(dt);
      fx.dust.clear();
      rig.update(dt, time, fx.shackle);
      draw(scene.blocks, times, age, time, 0);
      marks.flush();
      fx.update(dt, time, p, scene, mood.night, -1);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      cutout.dispose();
      audio.dispose();
      disposeArt(root);
    },
  };
}
