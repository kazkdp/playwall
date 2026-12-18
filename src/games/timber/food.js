import * as T from 'three';
import { MAX_BLOCKS } from './collapse.js';
import { gloss, pool, puck, roundedBox, PAT } from './art.js';

// Five instance streams cover every snack: puck (axis Y), coin (axis Z),
// rounded box, ball and ring. Each piece picks a stream and a pattern.
const FOOD = {
  pancake: ['puck', PAT.pancake], syrup: ['puck', PAT.syrup], butter: ['box', PAT.butter],
  strawberry: ['ball', PAT.berry], blueberry: ['ball', PAT.blueberry], banana: ['coin', PAT.butter],
  bun: ['puck', PAT.sesame], dome: ['ball', PAT.sesame], patty: ['puck', PAT.patty],
  cheese: ['box', PAT.cheese], lettuce: ['puck', PAT.lettuce], tomato: ['puck', PAT.syrup],
  pickle: ['puck', PAT.lettuce], olive: ['ball', PAT.plain], ketchup: ['puck', PAT.can],
  mustard: ['puck', PAT.can], fries: ['box', PAT.butter], wafer: ['box', PAT.waffle],
  donut: ['ring', PAT.frosting], scoop: ['ball', PAT.plain], cherry: ['ball', PAT.berry],
  sprinkle: ['puck', PAT.cake], candybar: ['box', PAT.jello], soda: ['puck', PAT.can],
  stick: ['puck', PAT.plain], lollipop: ['coin', PAT.swirl], jawbreaker: ['ball', PAT.swirl],
  jello: ['box', PAT.jello], waffle: ['box', PAT.waffle], cookie: ['puck', PAT.pancake],
  cupcake: ['puck', PAT.waffle], frosting: ['ball', PAT.frosting], macaron: ['puck', PAT.butter],
  cake: ['puck', PAT.cake], candle: ['puck', PAT.rainbow], crown: ['ball', PAT.crown],
  goldbar: ['box', PAT.gold], chili: ['ball', PAT.chili], lemon: ['ball', PAT.lemon],
  rainbow: ['puck', PAT.rainbow],
};
export const FOODS = Object.keys(FOOD);
const SHAPES = ['puck', 'coin', 'box', 'ball', 'ring'];
export const BUILD = 1.4;

function geometry(shape) {
  switch (shape) {
    case 'puck': return puck(18);
    case 'coin': return puck(18).rotateX(Math.PI / 2);
    case 'box': return roundedBox(.12);
    case 'ball': return new T.SphereGeometry(.5, 16, 12);
    default: return new T.TorusGeometry(.33, .17, 10, 22);
  }
}

// Stack-drop order: every piece lands bottom to top, then springs.
export function landing(blocks) {
  const order = blocks.map((b, i) => i).sort((a, b) => (blocks[a].y - blocks[a].hy) -
    (blocks[b].y - blocks[b].hy) || a - b);
  const times = new Float32Array(blocks.length);
  order.forEach((id, rank) => { times[id] = .2 + 1.0 * rank / Math.max(1, blocks.length - 1); });
  return times;
}

// Painted contact shadows and syrup splats share one transparent stream.
export function stains(root, floor, mood, glass) {
  const mat = gloss(mood, glass, { transparent: true, vertexColors: false });
  const marks = pool(root, new T.PlaneGeometry(1, 1), mat, 24 + MAX_BLOCKS + 12);
  marks.mesh.renderOrder = 2;
  marks.mesh.name = 'Stains';
  const splats = Array.from({ length: 24 }, () => ({ x: 0, z: 0, r: 0, color: 0, a: 0 }));
  let cursor = 0, fading = 1;
  return {
    get count() { return marks.mesh.count; },
    splat(x, z, r, color) {
      const s = splats[cursor];
      cursor = (cursor + 1) % splats.length;
      s.x = x; s.z = z; s.r = r; s.color = color; s.a = cursor * 2.4;
      fading = 1;
    },
    reset() { fading = .999; },
    begin(dt) {
      marks.clear();
      if (fading < 1) {
        fading = Math.max(0, fading - dt / .5);
        if (!fading) {
          for (let i = 0; i < splats.length; i++) splats[i].r = 0;
          fading = 1;
        }
      }
      for (let i = 0; i < splats.length; i++) {
        const s = splats[i];
        if (s.r <= 0) continue;
        const r = s.r * 2 * fading;
        marks.put(s.x, floor + .003, s.z, r, r * .86, 1, s.color, -Math.PI / 2, 0, s.a, null, PAT.shadow);
      }
    },
    shadow(x, z, r) {
      marks.put(x, floor + .002, z, r * 2, r * 2, 1, 0x2a1630, -Math.PI / 2, 0, 0, null, PAT.shadow);
    },
    flush() { marks.flush(); },
  };
}

export function snacks(root, floor, mood, glass, marks) {
  const streams = {};
  for (const shape of SHAPES) {
    streams[shape] = pool(root, geometry(shape), gloss(mood, glass, { vertexColors: false }), MAX_BLOCKS);
    streams[shape].mesh.name = 'Food-' + shape;
  }
  const tint = new T.Color(), flash = new T.Color(0xffffff);
  const pose = new T.Object3D();
  return function draw(blocks, times, age, time, excite) {
    for (let i = 0; i < SHAPES.length; i++) streams[SHAPES[i]].clear();
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      if (b.gone) continue;
      const look = FOOD[b.food] ?? FOOD.pancake, pattern = look[1];
      const stream = streams[look[0]];
      const land = times ? times[i] : 0;
      let y = b.y, sy = 1, sxz = 1;
      if (age < BUILD + .6) {
        if (age < land - .26) continue;
        if (age < land) {
          const u = (age - land + .26) / .26;
          y += .95 * (1 - u * u);
          sy = 1.18; sxz = .9;
        } else {
          const k = age - land, e = Math.exp(-8 * k) * Math.cos(23 * k);
          sy = 1 - .34 * e; sxz = 1 + .2 * e;
        }
      }
      let x = b.x, rz = b.rz;
      if (!b.awake && age >= BUILD) {
        // Top-heavy living wobble: the higher the piece, the wider it sways.
        const lift = Math.max(0, b.y - floor), sway = (.018 + .03 * excite) * lift * lift;
        const phase = time * (2.2 + .4 * Math.sin(b.x * 3)) + b.z * 1.7 + b.x;
        x += sway * Math.sin(phase);
        rz -= sway * 1.6 * Math.cos(phase);
      }
      const k = b.eat > 0 ? Math.max(0, 1 - b.eat) : 1;
      if (k < .02) continue;
      if (b.kind === 'keg' && b.fuse > 0) {
        const u = 1 - b.fuse / .24, pulse = 1 + .16 * Math.sin(u * 24);
        sy *= pulse; sxz /= Math.sqrt(pulse);
        tint.setHex(b.color).lerp(flash, u * u);
      } else tint.setHex(b.color);
      if (b.kind === 'rotor') rz = b.rz;
      pose.position.set(x, y - (1 - sy) * b.hy, b.z);
      pose.rotation.set(b.rx, b.ry, rz);
      pose.scale.set(b.w * sxz * k, b.h * sy * k, b.d * sxz * k);
      pose.updateMatrix();
      stream.putMatrix(pose.matrix, tint, pattern);
      if (marks && y - b.hy < floor + .05 && b.z < -.6 && b.z > -2.4 && k > .5) {
        marks.shadow(x, b.z, Math.max(b.hx, b.hz) * 1.25);
      }
    }
    for (let i = 0; i < SHAPES.length; i++) streams[SHAPES[i]].flush();
  };
}
