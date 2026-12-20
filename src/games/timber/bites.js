// Stacks follow the rise of the pendulum. Distances along Z are in metres,
// lateral offsets are fractions of the usable span. The star is a separate
// strike plate so knocking off a layer never takes away the one-hit option.
const BUMBO = 0, WIGGLE = 1, PIP = 2;
const PINK = 0xff5cb3, AQUA = 0x23e5ff, LIME = 0x4fff9b, LEMON = 0xffdc4a;

const designs = [
  ['First Bite', 0, b => {
    b.stack(.08, -1.16, 7, PIP);
    b.add('strawberry', -.17, 0, -1.08, .065, .092, .085, 0xff2a4a);
    b.add('blueberry', -.09, 0, -.94, .038, .05, .05, 0x4b47c9);
    b.add('blueberry', .245, 0, -1.26, .04, .055, .055, 0x4b47c9);
    b.star(.17, -.996);
  }],
  ['Banana Split', 0, b => {
    // Two separate trays. A straight push takes the near sundae.
    for (const side of [-1, 1]) {
      b.section(side);
      const near = side < 0, x = near ? -.072 : .33, z = near ? -1.08 : -1.5 - .44 * b.compact;
      const layers = near ? 5 : 8, y = b.height(layers);
      b.stack(x, z, layers);
      b.add('waffle', x, y, z, .245, .056, .21);
      b.sit(near ? BUMBO : WIGGLE, b.add('scoop', x, y + .056, z, .166, .11, .14,
        near ? PINK : LEMON));
    }
    b.star(-.224, -.89);
  }],
  ['Pop Parade', 1, b => {
    b.sit(WIGGLE, b.add('jello', -.089, 0, -1.04, .154, .24, .16, LIME));
    for (const side of [-1, 1]) {
      b.section(side);
      const z = (side < 0 ? -1.36 : -1.67) - .20 * b.compact;
      b.stack((.37 + .024 * b.compact) * side, z, side < 0 ? 8 : 11, side < 0 ? PIP : BUMBO);
      b.add('soda', (.34 + .073 * b.compact) * side, 0, z + .34, .09, .17, .13, AQUA, 'keg');
    }
    b.star(.29, -1.14);
  }],
  ['Maple Mountains', 1, b => {
    for (let i = -2; i <= 2; i++) {
      b.section(Math.sign(i));
      const row = Math.abs(i);
      b.stack(i ? i * .19 : .078, -.99 - row * .39, 6 + row * 3,
        row === 1 ? undefined : i < 0 ? WIGGLE : i > 0 ? PIP : BUMBO);
    }
    b.star(-.31, -1.55);
  }],
  ['Donut Bells', 2, b => {
    b.stack(-.092, -.93, 4, BUMBO);
    for (const side of [-1, 1]) {
      b.section(side);
      const x = side * .35, z = side < 0 ? -1.66 : -1.32;
      for (const d of [-.101, .101]) b.add('wafer', x + d, 0, z, .046, .32, .15);
      b.add('wafer', x, .32, z, .25, .05, .16);
      b.add('donut', x, .148, z, .146, .172, .095, side < 0 ? PINK : AQUA, 'gong');
      b.stack(x, z, 3, side < 0 ? PIP : WIGGLE, .37);
    }
    b.star(.275, -1.11);
  }],
  ['Chocolate Express', 2, b => {
    // Keep the entire train and its terminus connected.
    for (let i = 0; i < 6; i++) {
      b.add('candybar', -.06 + i * .03, 0, -.89 - i * .129, .12, .26, .055,
        [PINK, AQUA, LEMON, LIME][i % 4], 'domino');
    }
    b.stack(.135, -1.71, 10, BUMBO);
    b.section(-1);
    b.stack(-.35, -1.49, 8, PIP);
    b.section(1);
    b.stack(.34, -1.18, 6, WIGGLE);
    b.star(-.28, -1.26);
  }],
  ['Jelly Palace', 3, b => {
    // Separate balconies flank a taller, two-column keep.
    for (const side of [-1, 1]) {
      b.section(side);
      const x = side * .38, z = (side < 0 ? -1.12 : -1.28) - .22 * b.compact;
      b.add('jello', x, 0, z, .135, .28, .19, side < 0 ? LIME : PINK);
      b.add('waffle', x, .28, z, .19, .05, .232);
      b.sit(side < 0 ? WIGGLE : PIP, b.add('scoop', x, .33, z, .14, .105, .14,
        side < 0 ? LEMON : PINK));
    }
    b.section(0);
    for (const side of [-1, 1]) {
      b.add('jello', side * .08 - .095, 0, -1.84, .116, .21, .14, side < 0 ? AQUA : LEMON);
      b.add('jello', side * .08 - .095, .21, -1.84, .116, .22, .14, side < 0 ? PINK : LIME);
    }
    b.sit(BUMBO, b.add('waffle', -.095, .43, -1.84, .304, .05, .18));
    b.star(.30, -1.09);
  }],
  ['King of Cake', 3, b => {
    for (const side of [-1, 1]) {
      b.section(side);
      b.stack(side * (.37 + .024 * b.compact), -1.33 - .14 * b.compact, 9, side < 0 ? PIP : WIGGLE);
      b.add('soda', side * (.32 + .093 * b.compact), 0, -1.04 - .14 * b.compact, .085, .17, .11, AQUA, 'keg');
    }
    b.section(0);
    // A breakable wafer stand carries the three cake tiers.
    for (const x of [-.084, .12, .324]) b.add('wafer', x, 0, -1.74, .064, .182, .19);
    b.add('waffle', .12, .182, -1.74, .516, .046, .32);
    let y = .228;
    for (let i = 0; i < 3; i++) {
      const id = b.add('cake', .12, y, -1.74, .4 - .09 * i, .098, .31 - .066 * i, [PINK, AQUA, LEMON][i]);
      if (i === 2) b.sit(BUMBO, id, .39);
      y += .098;
    }
    b.star(-.30, -.90);
  }],
];

export const BITES = designs.length;
export function bite(n, width, floor) {
  const index = n % BITES, [name, mood, build] = designs[index];
  const span = Math.min(width, 1.48), mirror = Math.floor(n / BITES) % 2 ? -1 : 1;
  const blocks = [], crew = [];
  let target, section = 0;
  // A section shares supports, debris impacts and power-up effects.
  function setSection(id) { section = id; }
  function add(food, x, y, z, w, h, d, color = 0xf3b653, kind = 'slab') {
    blocks.push({ x: x * span * mirror, y: floor + y + h / 2, z, w: w * span, h, d, color, kind, food,
      section, crisp: true });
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
  // The ball stays 24 cm across. On small counters spread the towers
  // in depth and move soda cans out of the centre lane.
  const compact = Math.max(0, Math.min(1, (.95 - span) / .35));
  build({ compact, section: setSection, add, sit, stack, height, star });
  return { blocks, crew, target, name, mood, boss: index === BITES - 1 };
}
