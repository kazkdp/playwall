// Stacks follow the rise of the pendulum. Distances along Z are in metres,
// lateral offsets are fractions of the usable span. The star is a separate
// strike plate so knocking off a layer never takes away the one-hit option.
const BUMBO = 0, WIGGLE = 1, PIP = 2;
const PINK = 0xff5cb3, AQUA = 0x23e5ff, LIME = 0x4fff9b, LEMON = 0xffdc4a;

const designs = [
  ['First Bite', 0, b => {
    b.stack(.107, -1.16, 7, PIP);
    b.add('strawberry', -.17, 0, -1.08, .065, .092, .085, 0xff2a4a);
    b.add('blueberry', -.09, 0, -.94, .038, .05, .05, 0x4b47c9);
    b.add('blueberry', .245, 0, -1.26, .04, .055, .055, 0x4b47c9);
    b.star(.107, -.996);
  }],
  ['Banana Split', 0, b => {
    for (const s of [-1, 1]) b.stack(s * .21, -1.26, 6);
    const y = b.height(6);
    b.add('waffle', 0, y, -1.26, .64, .056, .21);
    for (const s of [-1, 1]) {
      b.sit(s < 0 ? BUMBO : WIGGLE, b.add('scoop', s * .21, y + .056, -1.26, .166, .11, .14,
        s < 0 ? PINK : LEMON));
    }
    b.star(-.21, -1.10);
  }],
  ['Pop Parade', 1, b => {
    for (const s of [-1, 1]) {
      b.stack(.29 * s, -1.53, 9, s < 0 ? PIP : BUMBO);
      b.add('soda', .16 * s, 0, -1.14, .09, .17, .13, AQUA, 'keg');
    }
    b.sit(WIGGLE, b.add('jello', -.086, 0, -1.32, .154, .24, .16, LIME));
    b.star(.16, -.99);
  }],
  ['Maple Mountains', 1, b => {
    for (let i = -2; i <= 2; i++) {
      const row = Math.abs(i);
      b.stack(i ? i * .19 : .093, -.99 - row * .39, 6 + row * 3,
        row === 1 ? undefined : i < 0 ? WIGGLE : i > 0 ? PIP : BUMBO);
    }
    b.star(-.38, -1.6);
  }],
  ['Donut Bells', 2, b => {
    for (const s of [-1, 1]) {
      const x = s * .256, z = -1.28;
      for (const d of [-.113, .113]) b.add('wafer', x + d, 0, z, .05, .32, .15);
      b.add('wafer', x, .32, z, .31, .05, .16);
      b.add('donut', x, .148, z, .146, .172, .095, s < 0 ? PINK : AQUA, 'gong');
      b.stack(x, z, 3, s < 0 ? PIP : WIGGLE, .37);
    }
    b.star(.256, -1.16);
  }],
  ['Chocolate Express', 2, b => {
    for (let i = 0; i < 6; i++) {
      b.add('candybar', -.12 + i * .037, 0, -.94 - i * .136, .12, .26, .055,
        [PINK, AQUA, LEMON, LIME][i % 4], 'domino');
    }
    b.stack(.135, -1.84, 12, BUMBO);
    b.stack(-.31, -1.49, 8, PIP);
    b.stack(.32, -1.18, 6, WIGGLE);
    b.star(-.12, -.83);
  }],
  ['Jelly Palace', 3, b => {
    for (const s of [-1, 1]) {
      b.add('jello', s * .225, 0, -1.44, .156, .21, .19, s < 0 ? LIME : PINK);
      b.sit(s < 0 ? WIGGLE : PIP, b.add('scoop', s * .298, .26, -1.368, .14, .105, .14,
        s < 0 ? LEMON : PINK));
    }
    b.add('waffle', 0, .21, -1.44, .76, .05, .232);
    for (const s of [-1, 1]) b.add('jello', s * .08, .26, -1.44, .116, .17, .14, s < 0 ? AQUA : LEMON);
    b.sit(BUMBO, b.add('waffle', .072, .43, -1.494, .304, .05, .18));
    b.star(.225, -1.27);
  }],
  ['King of Cake', 3, b => {
    for (const s of [-1, 1]) {
      b.stack(s * .326, -1.26, 7, s < 0 ? PIP : WIGGLE);
      b.add('soda', s * .16, 0, -1.04, .085, .17, .11, AQUA, 'keg');
    }
    // A breakable wafer stand carries the three cake tiers.
    for (const x of [-.084, .12, .324]) b.add('wafer', x, 0, -1.74, .064, .182, .19);
    b.add('waffle', .12, .182, -1.74, .516, .046, .32);
    let y = .228;
    for (let i = 0; i < 3; i++) {
      const id = b.add('cake', .12, y, -1.74, .4 - .09 * i, .098, .31 - .066 * i, [PINK, AQUA, LEMON][i]);
      if (i === 2) b.sit(BUMBO, id, .39);
      y += .098;
    }
    b.star(-.326, -1.1);
  }],
];

export const BITES = designs.length;
export function bite(n, width, floor) {
  const index = n % BITES, [name, mood, build] = designs[index];
  const span = Math.min(width, 1.48), mirror = Math.floor(n / BITES) % 2 ? -1 : 1;
  const blocks = [], crew = [];
  let target;
  function add(food, x, y, z, w, h, d, color = 0xf3b653, kind = 'slab') {
    blocks.push({ x: x * span * mirror, y: floor + y + h / 2, z, w: w * span, h, d, color, kind, food,
      crisp: true });
    return blocks.length - 1;
  }
  function sit(kind, on, size = .244) {
    crew.push({ kind, on, size: Math.min(size, width * (size > .3 ? .5 : .32)), hp: 1 });
  }
  function height(count) { return count * .048 - Math.floor((count + 1) / 4) * .026; }
  function stack(x, z, count, kind, y = 0) {
    const width = Math.min(.143, .192 / span);
    let id;
    for (let i = 0; i < count; i++) {
      const jam = i % 4 === 2 && i !== count - 1;
      const w = width * (jam ? 1.035 : 1);
      id = add(jam ? 'syrup' : 'pancake', x, y, z, w, jam ? .022 : .048, w * span);
      y += blocks[id].h;
    }
    if (kind !== undefined) sit(kind, id);
  }
  function star(x, z) {
    const sx = span * x * mirror;
    target = { x: sx, y: floor + .148 + ((z + .68) ** 2 + sx * sx) / 6, z };
  }
  build({ add, sit, stack, height, star });
  return { blocks, crew, target, name, mood, boss: index === BITES - 1 };
}
