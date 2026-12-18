// Snack skyscrapers. Layouts describe only the resting pose; collapse.js
// derives the bearing surfaces. `kind` is the physical behaviour, `food`
// picks the look and the jelly gag. X and widths are fractions of the span.
//   slab: plain food      domino: tipping candy slab   keg: fizzy soda can
//   gong: hanging donut   rotor: lollipop pinwheel     vault: gummy crown
//   sunbell: chili        crystal: sour lemon          slime: rainbow cake
export const SPECIAL = { chili: 'sunbell', lemon: 'crystal', rainbow: 'slime', soda: 'keg' };

// Every set sits NEAR metres closer to the glass than its authored depth:
// bigger in view, and its low treats sit where the ball swings lowest.
const NEAR = .18;

export function towers(PW, floor) {
  const span = Math.min(PW, 1.85);
  const sets = [];
  let blocks;
  function begin(name, special) {
    blocks = [];
    sets.push({ name, blocks, special });
  }
  // Round foods are as deep as they are wide unless d is given.
  function add(kind, food, x, y, z, w, h, d = -1, color = 0xffffff) {
    const id = blocks.length;
    const width = w * span;
    blocks.push({ kind, food, x: x * span, y: floor + y + h / 2, z: z + NEAR, w: width, h,
      d: d < 0 ? width : d, color });
    return id;
  }
  // A stack of layers, bottom to top. Returns the height of the top.
  function stack(x, y, z, layers, lean = 0) {
    for (let i = 0; i < layers.length; i++) {
      const [kind, food, w, h, color, d] = layers[i];
      add(kind, food, x + lean * i, y, z, w, h, d ?? -1, color);
      y += h;
    }
    return y;
  }
  // Fat, fluffy Pancake Run slabs with thin syrup layers between.
  const P = ['slab', 'pancake', .22, .056, 0xf7c35c];
  const S = ['slab', 'syrup', .235, .018, 0xc8641c];
  const berry = (x, y, z) => add('slab', 'strawberry', x, y, z, .07, .085, -1, 0xff2a4a);
  const blue = (x, y, z) => add('slab', 'blueberry', x, y, z, .045, .045, -1, 0x3a4dff);
  const chili = (x, y, z) => add('sunbell', 'chili', x, y, z, .05, .13, .06, 0xff2a10);
  const lemon = (x, y, z) => add('crystal', 'lemon', x, y, z, .075, .07, -1, 0xfff23a);
  const rainbow = (x, y, z) => add('slime', 'rainbow', x, y, z, .11, .08, -1, 0xffffff);
  const soda = (x, y, z) => add('keg', 'soda', x, y, z, .07, .14, -1, 0x22d6ff);

  begin('Leaning Tower of Pancakes', 'chili');
  {
    const z = -1.28, layers = [];
    for (let i = 0; i < 15; i++) layers.push(i % 4 === 3 ? S : P);
    const top = stack(0, 0, z, layers, .008);
    add('slab', 'butter', .1, top, z, .085, .05, .08, 0xfff09a);
    berry(.04, top, z);
    for (const s of [-1, 1]) {
      const x = s * .33, zz = -1.68, side = [];
      for (let i = 0; i < 9; i++) side.push(i % 4 === 3 ? S : P);
      const t = stack(x, 0, zz, side, -s * .006);
      blue(x - .035, t, zz); blue(x + .035, t, zz);
      if (s < 0) chili(x - s * .002, t, zz - .002);
      else add('slab', 'banana', x, t, zz, .07, .07, .03, 0xfff07a);
      berry(x, 0, zz + .22);
    }
    lemon(.19, 0, -.95);
  }

  begin('12-Layer Mega-Burger', 'rainbow');
  {
    const z = -1.3;
    const top = stack(0, 0, z, [
      ['slab', 'bun', .26, .06, 0xf2a03c], ['slab', 'patty', .25, .06, 0x7a3b1c],
      ['slab', 'cheese', .27, .022, 0xffc21a, .2], ['slab', 'lettuce', .28, .03, 0x7dff3c],
      ['slab', 'tomato', .23, .03, 0xff3b2a], ['slab', 'patty', .25, .06, 0x7a3b1c],
      ['slab', 'cheese', .27, .022, 0xffc21a, .2], ['slab', 'pickle', .24, .02, 0x6fd93a],
      ['slab', 'lettuce', .28, .03, 0x7dff3c], ['slab', 'patty', .25, .06, 0x7a3b1c],
      ['slab', 'cheese', .27, .022, 0xffc21a, .2], ['slab', 'dome', .26, .11, 0xf5a33c],
    ]);
    add('slab', 'olive', 0, top, z, .05, .05, -1, 0x2fd36b);
    for (const s of [-1, 1]) {
      const x = s * .34;
      add('slab', s < 0 ? 'ketchup' : 'mustard', x, 0, -1.4, .09, .3, -1, s < 0 ? 0xff2020 : 0xffd400);
      soda(x * .8, 0, -1.85);
      for (let i = 0; i < 3; i++) add('slab', 'fries', x + s * (.03 * i - .03), .3, -1.4, .022, .1, .022, 0xffd54a);
    }
    rainbow(-.18, 0, -1.0);
    add('slab', 'cheese', .2, 0, -.98, .1, .03, .1, 0xffc21a);
  }

  begin('Donut & Sundae Pagoda', 'lemon');
  {
    const z = -1.42;
    for (const s of [-1, 1]) {
      for (const x of [.08, .38]) add('slab', 'wafer', s * x, 0, z, .05, .36, .1, 0xf2b860);
    }
    for (const s of [-1, 1]) {
      add('slab', 'wafer', s * .23, .36, z, .4, .05, .14, 0xf2b860);
      add('gong', 'donut', s * .23, .21, z, .19, .15, .07, s < 0 ? 0xff7ad9 : 0x3ee8d8);
    }
    const scoops = [0xffb3d9, 0xa8ffe0, 0xfff3a0, 0xc9a3ff, 0xff8fa3];
    let y = .41;
    for (let i = 0; i < 5; i++) {
      add('slab', 'scoop', 0, y, z, .17 - .018 * i, .1, -1, scoops[i]);
      y += .1;
    }
    add('slab', 'cherry', 0, y, z, .05, .05, -1, 0xff1744);
    for (const s of [-1, 1]) {
      let yy = .41;
      for (let i = 0; i < 3; i++) {
        add('slab', 'scoop', s * .3, yy, z, .1, .08, -1, scoops[(i + 2 + (s > 0 ? 1 : 0)) % 5]);
        yy += .08;
      }
    }
    lemon(-.3, 0, -1.0);
    add('slab', 'sprinkle', .25, 0, -1.0, .08, .04, .08, 0xff5fa8);
  }

  begin('Fizzy Candy Factory', 'soda');
  {
    for (let i = 0; i < 7; i++) {
      add('domino', 'candybar', 0, 0, -.78 - i * .125, .11, .23, .05, [0xff4f8b, 0x4fd2ff, 0xffd84f, 0x7dff6a][i % 4]);
    }
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) soda(s * (.16 + .09 * i), 0, -1.74);
      for (let i = 0; i < 3; i++) soda(s * (.16 + .09 * i), .14, -1.74);
      for (let i = 0; i < 3; i++) {
        add('domino', 'candybar', s * .32, 0, -1.0 - .14 * i, .1, .24, .05, [0x7dff6a, 0xff4f8b, 0x4fd2ff][i]);
      }
    }
    add('slab', 'stick', 0, 0, -2.08, .03, .62, .04, 0xfff8ff);
    add('rotor', 'lollipop', 0, .36, -2.035, .5, .5, .05, 0xff3d7f);
    chili(.16, .28, -1.74);
    add('slab', 'jawbreaker', -.38, 0, -2.2, .08, .08, -1, 0x9b5cff);
    add('slab', 'jawbreaker', .38, 0, -2.2, .08, .08, -1, 0xff8a3d);
  }

  begin('Waffle & Jello Skyscraper', 'rainbow');
  {
    const z = -1.45, jello = [0x3dff8a, 0xff3df0, 0xffe13d, 0x3dc8ff];
    let y = 0;
    for (let level = 0; level < 5; level++) {
      for (const s of [-1, 1]) add('slab', 'jello', s * .14, y, z, .12, .14, .15, jello[(level + (s > 0 ? 1 : 0)) % 4]);
      y += .14;
      add('slab', 'waffle', 0, y, z, .44 - .03 * level, .04, .22, 0xf0b050);
      y += .04;
    }
    add('slab', 'jello', 0, y, z, .14, .16, .14, 0xff3df0);
    rainbow(0, y + .16, z);
    for (const s of [-1, 1]) {
      let yy = 0;
      for (let i = 0; i < 3; i++) {
        add('slab', 'jello', s * .37, yy, -1.0, .09, .1, .1, jello[(i + 2) % 4]);
        yy += .1;
      }
    }
  }

  begin('Cupcake & Cookie Twin Towers', 'lemon');
  {
    const z = -1.35;
    for (const s of [-1, 1]) {
      const x = s * .2;
      let y = 0;
      for (let i = 0; i < 4; i++) {
        if (i === 3) y += .04;
        add('slab', 'cookie', x, y, z, .17, .03, -1, 0xd99a55);
        y += .03;
        add('slab', 'cupcake', x, y, z, .13, .08, -1, 0xff9ee0);
        y += .08;
        add('slab', 'frosting', x, y, z, .14, .06, -1, [0xff9ee0, 0x9ee8ff, 0xfff09e, 0xb7ff9e][i]);
        y += .06;
      }
      add('slab', 'cherry', x, y, z, .05, .05, -1, 0xff1744);
    }
    add('slab', 'waffle', 0, .51, z, .56, .04, .2, 0xf0b050);
    add('slab', 'macaron', 0, .55, z, .1, .06, -1, 0xb08cff);
    soda(0, 0, -1.7);
    lemon(.35, 0, -1.0);
    berry(-.35, 0, -1.0);
  }

  return sets;
}

// The two special sets keep every piece inside the ball's lateral reach.
export function candyVault(PW, floor) {
  const span = Math.min(PW, 1.1), blocks = [];
  const add = (kind, food, x, y, z, w, h, d, color) => blocks.push({ kind, food, x: x * span,
    y: floor + y + h / 2, z: z + NEAR, w: w * span, h, d: d < 0 ? w * span : d, color });
  for (const s of [-1, 1]) {
    for (let i = 0; i < 2; i++) add('slab', 'goldbar', s * .22, .1 * i, -1.5, .18, .1, .16, 0xffc93a);
    add('slime', 'rainbow', s * .38, 0, -1.1, .1, .08, -1, 0xffffff);
    add('keg', 'soda', s * .12, 0, -1.05, .07, .14, -1, 0x22d6ff);
  }
  add('vault', 'crown', 0, .3, -1.5, .2, .16, .16, 0xffe44f);
  add('slab', 'goldbar', 0, .2, -1.5, .62, .1, .2, 0xffc93a);
  add('slab', 'goldbar', 0, .1, -1.5, .12, .1, .16, 0xffc93a);
  add('slab', 'goldbar', 0, 0, -1.5, .12, .1, .16, 0xffc93a);
  add('sunbell', 'chili', -.06, 0, -1.0, .05, .13, .06, 0xff2a10);
  add('crystal', 'lemon', .06, 0, -1.0, .075, .07, -1, 0xfff23a);
  for (const s of [-1, 1]) add('slab', 'goldbar', s * .07, 0, -1.3, .07, .06, .1, 0xffc93a);
  return { name: 'Secret Candy Vault', blocks, special: 'rainbow' };
}

export function weddingCake(PW, floor) {
  const span = Math.min(PW, 1.1), blocks = [];
  const add = (kind, food, x, y, z, w, h, d, color) => blocks.push({ kind, food, x: x * span,
    y: floor + y + h / 2, z: z + NEAR, w: w * span, h, d: d < 0 ? w * span : d, color });
  const z = -1.75, tiers = [0xff8ad8, 0x8af0ff, 0xfff38a, 0xb68aff, 0x8affb0];
  let y = 0;
  for (let i = 0; i < 5; i++) {
    const w = .52 - .085 * i, h = .12 - .008 * i;
    add('slab', 'cake', 0, y, z, w, h, Math.min(.7, w * span), tiers[i]);
    if (i === 4) {
      for (const s of [-1, 1]) add('slab', 'candle', s * .065, y + h, z, .022, .12, .03, 0x6fe6ff);
      add('vault', 'crown', 0, y + h, z, .07, .09, .09, 0xffe44f);
    } else if (i === 2) {
      for (const s of [-1, 1]) add('slab', 'candle', s * .16, y + h, z, .024, .13, .03, 0xff6fd8);
    }
    y += h;
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) add('keg', 'soda', s * (.36 + .02 * i), 0, -1.12 - .22 * i, .07, .14, -1, 0x22d6ff);
    for (let i = 0; i < 4; i++) add('slab', 'macaron', s * (.15 + .09 * i), 0, -1.02, .07, .05, -1, tiers[i]);
    add('slab', 'scoop', s * .4, 0, -1.9, .12, .1, -1, tiers[(s + 3) % 5]);
  }
  add('slime', 'rainbow', 0, 0, -1.0, .1, .08, -1, 0xffffff);
  return { name: 'Grand Wedding-Cake Monolith', blocks, special: 'rainbow' };
}
