// Stacks follow the rise of the pendulum. Distances along Z are in metres,
// lateral offsets are fractions of the usable span. A gold pin marks a real part
// of the structure. Removing it only affects food that relies on it.
const BUMBO = 0, WIGGLE = 1, PIP = 2;
const PINK = 0xff5cb3, AQUA = 0x23e5ff, LIME = 0x4fff9b, LEMON = 0xffdc4a;

const designs = [
  ['First Bite', 0, b => {
    b.stack(.08, -1.16, 7, PIP);
    b.add('strawberry', -.17, 0, -1.08, .065, .092, .085, 0xff2a4a);
    b.add('blueberry', -.09, 0, -.94, .038, .05, .05, 0x4b47c9);
    b.add('blueberry', .245, 0, -1.26, .04, .055, .055, 0x4b47c9);
  }],
  ['The Last Straw', 0, b => {
    const z = -1.08, h = .49;
    const left = b.add('wafer', -.085, 0, z, .115, h, .155);
    const right = b.add('wafer', .32, 0, z, .115, h, .155);
    const deck = b.add('waffle', .1175, h, z, .655, .058, .234, LEMON, 'hinge');
    const pink = b.add('scoop', -.085, h + .058, z, .161, .084, .16, PINK);
    const mint = b.add('scoop', .32, h + .058, z, .161, .084, .16, LIME);
    b.sit(BUMBO, pink);
    b.sit(WIGGLE, mint);
    b.pin(left);
    return { type: 'bridge', deck, left, right, pink, mint };
  }],
  ['Soda Run', 1, b => {
    // A peg through the chute holds the orange. The tall end is supported
    // separately so a direct hit on the peg doesn't take out the rail.
    const z = -1.14, run = .55 * b.span, rise = .18 * Math.min(b.span, 1);
    const high = .36 + rise, radius = Math.min(.116, .123 * b.span);
    const post = b.add('wafer', -.37, 0, z, .102, high - rise * .05 / .55, .17);
    const ramp = b.add('wafer', -.145, high - rise / 2, z,
      Math.hypot(run, rise) / b.span, .043, .192);
    const peg = b.add('wafer', -.079, 0, z, .084, high + .09, .128);
    const x = -.121 - radius / b.span;
    const orange = b.add('orange', x, high - rise * (x + .42) / .55 + .044, z,
      2 * radius / b.span, 2 * radius, 2 * radius, 0xff9b18);
    b.mount(ramp, post, -Math.atan2(rise, run));
    b.mount(orange, ramp);
    b.section(1);
    const can = b.add('soda', .31, 0, z, .141, .204, .16, AQUA, 'keg');
    b.stack(.335, -1.45, 9, PIP);
    // The can launches its neighbour only. Line up the peg with the
    // rear stack to get both a direct knockout and the rolling combo.
    b.section(2);
    b.stack(.098, -1.76, 12, BUMBO);
    b.pin(peg);
    return { type: 'roll', peg, ramp, orange, can };
  }],
  ['Double Dip', 2, b => {
    // The weight starts above the outbound arc. Removing the gate lets
    // the loaded end fall into the return lane. It stays there on a miss.
    const z = -1.015;
    const pivot = b.add('wafer', .365, 0, z, .10, .407, .166);
    const gate = b.add('wafer', -.092, 0, z, .106, .407, .145);
    const deck = b.add('waffle', .083, .407, z, .714, .05, .205, LEMON, 'hinge');
    const seat = b.add('scoop', -.117, .457, z, .15, .083, .15, LEMON);
    b.sit(PIP, seat);
    b.section(1);
    b.stack(.082, -1.53, 10, WIGGLE);
    b.pin(gate);
    return { type: 'dip', deck, gate, pivot, seat };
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
  }],
  ['Pop Parade', 1, b => {
    b.sit(WIGGLE, b.add('jello', -.089, 0, -1.04, .154, .24, .16, LIME));
    for (const side of [-1, 1]) {
      b.section(side);
      const z = (side < 0 ? -1.36 : -1.67) - .20 * b.compact;
      b.stack((.37 + .024 * b.compact) * side, z, side < 0 ? 8 : 11, side < 0 ? PIP : BUMBO);
      b.add('soda', (.34 + .073 * b.compact) * side, 0, z + .34, .09, .17, .13, AQUA, 'keg');
    }
  }],
  ['Maple Mountains', 1, b => {
    for (let i = -2; i <= 2; i++) {
      b.section(Math.sign(i));
      const row = Math.abs(i);
      b.stack(i ? i * .19 : .078, -.99 - row * .39, 6 + row * 3,
        row === 1 ? undefined : i < 0 ? WIGGLE : i > 0 ? PIP : BUMBO);
    }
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
  }],
  ['King of Cake', 3, b => {
    // Each wing rests on an outside stack and the same central pin. Losing
    // the pin drops both spans, while clipping a guard only tips its wing.
    const z = -1.32, h = b.height(10), x = .188 + .083 * b.compact;
    for (const side of [-1, 1]) b.stack(side * .37, z, 10);
    // A sliding prop carries a joint underneath the two waffles.
    b.pin(b.add('wafer', x, 0, z, .083, h - .047, .175));
    b.add('wafer', .096, h - .047, z, .39, .047, .18);
    for (const side of [-1, 1]) {
      const edge = .45 * side;
      b.add('waffle', (edge + x) / 2, h, z, Math.abs(edge - x), .046, .28);
      b.sit(side < 0 ? PIP : WIGGLE, b.add('scoop', .365 * side, h + .046, z,
        .15, .096, .13, side < 0 ? LIME : LEMON));
    }
    let y = h + .046;
    for (let i = 0; i < 3; i++) {
      const id = b.add('cake', .087, y, z, .416 - .09 * i, .06, .26 - .056 * i, [PINK, AQUA, LEMON][i]);
      if (i === 2) b.sit(BUMBO, id, .30);
      y += .06;
    }
  }],
];

export const BITES = designs.length;
export function bite(n, width, floor) {
  const index = n % BITES, [name, mood, build] = designs[index];
  const span = Math.min(width, 1.48), mirror = Math.floor(n / BITES) % 2 ? -1 : 1;
  const blocks = [], crew = [];
  let pin = -1, section = 0;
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
  function mount(id, on, tilt = 0) {
    blocks[id].mount = on;
    blocks[id].tilt = mirror * tilt;
  }
  function mark(id) { pin = id; }
  // The ball stays 24 cm across. On small counters spread the towers
  // in depth and move soda cans out of the centre lane.
  const compact = Math.max(0, Math.min(1, (.95 - span) / .35));
  const trick = build({ span, compact, section: setSection, add, sit, stack, height, mount, pin: mark });
  // Double Dip and Soda Run both have an intended one-swing solution.
  const par = trick && trick.type !== 'bridge' ? 1 : crew.length;
  return { blocks, crew, pin, trick, name, mood, par, boss: index === BITES - 1 };
}
