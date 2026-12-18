// Knockdown levels. Each one teaches a single idea. Layouts give only the
// resting pose; collapse.js derives the bearing surfaces. X and widths are
// fractions of the span, heights and depths are metres. Every jelly sits on
// a perch block: knock it off and it is out.
//   slab: plain food   rock: hard rock candy (never falls, the ball clonks off)
//   domino: tipping candy slab   keg: fizzy soda can   gong: hanging donut
//   sunbell: chili (fire ball)
export const LEVELS = 8;
// Jelly heights in metres. The boss is the only big one.
export const JELLY = .24, BOSS = .46;
const BUMBO = 0, WIGGLE = 1, PIP = 2;

const P = ['slab', 'pancake', .22, .056, 0xf7c35c];
const S = ['slab', 'syrup', .235, .018, 0xc8641c];
const ROCK = 0xb99cff, ROCK2 = 0x7fe3ff;

function builder(span, floor) {
  const blocks = [], crew = [];
  function add(kind, food, x, y, z, w, h, d = -1, color = 0xffffff) {
    const width = w * span;
    blocks.push({ kind, food, x: x * span, y: floor + y + h / 2, z, w: width, h, d: d < 0 ? width : d, color });
    return blocks.length - 1;
  }
  // A stack of layers, bottom to top. Returns [top height, top block id].
  function stack(x, y, z, layers) {
    let id = -1;
    for (let i = 0; i < layers.length; i++) {
      const [kind, food, w, h, color, d] = layers[i];
      id = add(kind, food, x, y, z, w, h, d ?? -1, color);
      y += h;
    }
    return [y, id];
  }
  function pancakes(x, y, z, n) {
    const layers = [];
    for (let i = 0; i < n; i++) layers.push(i % 4 === 3 ? S : P);
    layers.push(P);
    return stack(x, y, z, layers);
  }
  function rock(x, y, z, w, h, d = .16, color = ROCK) {
    add('rock', 'rockcandy', x, y, z, w, h, d, color);
    return y + h;
  }
  function jelly(kind, on, size = JELLY, hp = 1) { crew.push({ kind, on, size, hp }); }
  return { blocks, crew, add, stack, pancakes, rock, jelly };
}

const DESIGNS = [
  // 1. One jelly on one stack: any hit knocks it down.
  ['Pancake Stack', 1, 0, b => {
    // A touch right of centre, so the chain never hides the jelly.
    const [, top] = b.pancakes(.1, 0, -1.25, 5);
    b.jelly(PIP, top);
    b.add('slab', 'strawberry', -.25, 0, -1.05, .07, .085, -1, 0xff2a4a);
    b.add('slab', 'blueberry', .24, 0, -1.1, .045, .045, -1, 0x3a4dff);
  }],
  // 2. Up high: rock candy is too hard to break. Lift your hands to swing
  // over it and hit the pancake the jelly stands on.
  ['Up High', 1, 0, b => {
    const z = -1.5, y = b.rock(.09, 0, z, .17, .4, .17);
    const [, top] = b.stack(.09, y, z, [P, P]);
    b.jelly(WIGGLE, top);
  }],
  // 3. Side shot: a rock pillar guards the middle. Pull to one side and
  // the ball swings across to the other.
  ['Side Shot', 1, 1, b => {
    b.rock(0, 0, -1.45, .12, .34, .14, ROCK2);
    const [, right] = b.pancakes(.3, 0, -1.45, 5);
    b.jelly(BUMBO, right);
    const [top] = b.pancakes(-.3, 0, -1.45, 5);
    b.add('slab', 'butter', -.3, top, -1.45, .085, .05, .08, 0xfff09a);
  }],
  // 4. Two heights: a short stack in front, a tall one behind.
  ['Two Heights', 2, 1, b => {
    const [, low] = b.pancakes(-.24, 0, -1.08, 2);
    b.jelly(PIP, low);
    const [, high] = b.pancakes(.22, 0, -1.78, 8);
    b.jelly(WIGGLE, high);
  }],
  // 5. Soda pop: the jelly is safe on rock, but the soda cans fizz.
  ['Soda Pop', 1, 2, b => {
    const z = -1.62, y = b.rock(-.09, 0, z, .15, .44, .15);
    const [, top] = b.stack(-.09, y, z, [P]);
    b.jelly(BUMBO, top);
    for (const x of [-.16, 0, .16]) b.add('keg', 'soda', x, 0, -1.3, .07, .14, -1, 0x22d6ff);
  }],
  // 6. Domino run: knock the first candy bar and let the row do the rest.
  ['Domino Run', 1, 2, b => {
    const colors = [0xff4f8b, 0x4fd2ff, 0xffd84f, 0x7dff6a];
    for (let i = 0; i < 6; i++) b.add('domino', 'candybar', 0, 0, -.82 - i * .13, .12, .24, .05, colors[i % 4]);
    b.rock(-.3, 0, -1.2, .14, .3, .14, ROCK2);
    b.rock(.3, 0, -1.2, .14, .3, .14, ROCK2);
    const [, top] = b.pancakes(.07, 0, -1.72, 8);
    b.jelly(PIP, top);
  }],
  // 7. Jello fortress: two floors, two jellies, donut gongs that boom.
  ['Jello Fortress', 2, 3, b => {
    const z = -1.5, jello = [0x3dff8a, 0xff3df0, 0xffe13d, 0x3dc8ff];
    for (const s of [-1, 1]) b.add('slab', 'jello', s * .16, 0, z, .12, .16, .15, jello[s > 0 ? 1 : 0]);
    b.add('slab', 'waffle', 0, .16, z, .6, .04, .22, 0xf0b050);
    // Pip waits on the lower floor's overhang, Wiggle on the roof.
    b.jelly(PIP, b.add('slab', 'jello', -.25, .2, z, .08, .08, .1, 0xffe13d));
    for (const s of [-1, 1]) b.add('slab', 'jello', s * .08, .2, z, .09, .16, .13, jello[s > 0 ? 3 : 2]);
    b.jelly(WIGGLE, b.add('slab', 'waffle', 0, .36, z, .3, .04, .2, 0xf0b050));
    for (const s of [-1, 1]) {
      // A donut gong hangs under a wafer arch.
      for (const x of [.25, .41]) b.add('slab', 'wafer', s * x, 0, -1.2, .04, .34, .08, 0xf2b860);
      b.add('slab', 'wafer', s * .33, .34, -1.2, .22, .04, .1, 0xf2b860);
      b.add('gong', 'donut', s * .33, .2, -1.2, .1, .14, .06, s < 0 ? 0xff7ad9 : 0x3ee8d8);
    }
    b.add('sunbell', 'chili', .2, 0, -1.0, .05, .13, .06, 0xff2a10);
  }],
  // 8. Boss: King Bumbo on the wedding cake, with two guards.
  ['King Bumbo', 3, 3, b => {
    const z = -1.72, tiers = [0xff8ad8, 0x8af0ff, 0xfff38a];
    let y = b.rock(0, 0, z, .34, .2, .3, 0xffd6f0);
    let crown = -1;
    for (let i = 0; i < 3; i++) {
      const w = .3 - .07 * i, h = .1 - .01 * i;
      crown = b.add('slab', 'cake', 0, y, z, w, h, Math.min(.26, .3 - .05 * i), tiers[i]);
      y += h;
    }
    b.jelly(BUMBO, crown, BOSS, 2);
    const [, left] = b.pancakes(-.33, 0, -1.25, 3);
    b.jelly(PIP, left);
    const [, right] = b.stack(.33, 0, -1.25, [
      ['slab', 'scoop', .12, .1, 0xffb3d9], ['slab', 'scoop', .11, .1, 0xa8ffe0], ['slab', 'scoop', .1, .1, 0xfff3a0]]);
    b.jelly(WIGGLE, right);
    for (const s of [-1, 1]) b.add('keg', 'soda', s * .16, 0, -1.3, .07, .14, -1, 0x22d6ff);
  }],
];

// Level n (0-based) of an endless run. After the eighth level the layouts
// come round again, mirrored on every other lap.
export function level(n, PW, floor) {
  const i = n % LEVELS, lap = Math.floor(n / LEVELS);
  const [name, par, mood, build] = DESIGNS[i];
  const b = builder(Math.min(PW, 1.85), floor);
  build(b);
  if (lap % 2) for (const block of b.blocks) block.x = -block.x;
  return { n, name, par, mood, boss: i === LEVELS - 1, blocks: b.blocks, crew: b.crew };
}

// Stars for a cleared level: par or better earns three.
export function stars(swings, par) {
  return swings <= par ? 3 : swings <= par + 2 ? 2 : 1;
}
