// Stacks follow the rise of the pendulum. Distances along Z are in metres,
// lateral offsets are fractions of the usable span. An internal pin identifies a part
// of the structure. Removing it only affects food that relies on it.
const BUMBO = 0, WIGGLE = 1, PIP = 2;
const PINK = 0xff5cb3, AQUA = 0x23e5ff, LIME = 0x4fff9b, LEMON = 0xffdc4a;

// These are visual substitutions. Keep the underlying piece, including
// its sounds, contacts, attachment points and release timing.
const bases = { twist:'wafer', shortcake:'pancake', smore:'brownie', melon:'pancake', cupcake:'pudding', coulis:'syrup' };

const designs = [
  ['First Bite', 0, b => {
    b.stack(.08, -1.16, 7, PIP);
    const berry = b.add('strawberry', -.29, 0, -1.08, .065, .092, .085, 0xff2a4a);
    b.add('blueberry', -.09, 0, -.94, .038, .05, .05, 0x4b47c9);
    b.add('blueberry', .245, 0, -1.26, .04, .055, .055, 0x4b47c9);
    return { type: 'intro', berry };
  }],
  ['The Last Straw', 0, b => {
    const z = -1.08, h = .49;
    const left = b.add('wafer', -.085, 0, z, .115, h, .155);
    const right = b.add('wafer', .32, 0, z, .115, h, .155);
    const deck = b.add('waffle', .1175, h, z, .655, .058, .234, LEMON, 'hinge');
    const pink = b.add('macaron', -.085, h + .058, z, .161, .084, .16, PINK);
    const mint = b.add('macaron', .32, h + .058, z, .161, .084, .16, LIME);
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
    const post = b.add('twist', -.37, 0, z, .102, high - rise * .05 / .55, .17);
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
    const seat = b.add('roll', -.117, .457, z, .15, .083, .15, LEMON);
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
      b.sit(near ? BUMBO : WIGGLE, b.add('sundae', x, y + .056, z, .166, .11, .14,
        near ? PINK : LEMON));
    }
  }],
  ['Pop Parade', 1, b => {
    const cans = [];
    b.sit(WIGGLE, b.add('jello', -.089, 0, -1.04, .154, .24, .16, LIME));
    for (const side of [-1, 1]) {
      b.section(side);
      const z = (side < 0 ? -1.36 : -1.67) - .20 * b.compact;
      b.stack((.37 + .024 * b.compact) * side, z, side < 0 ? 12 : 11, side < 0 ? PIP : BUMBO);
      cans.push(b.add('soda', (.34 + .073 * b.compact) * side, 0, z + .34, .09, .17, .13, AQUA, 'keg'));
    }
    // A spare can rides the left fuse. Its launch crosses over the front rider.
    b.section(3);
    const spacer = b.add('wafer', -.34 - .073*b.compact, .17, -1.02-.20*b.compact, .07,.19,.1);
    b.mount(spacer, cans[0]);
    const can = b.add('soda', -.34 - .073*b.compact, .36, -1.02-.20*b.compact, .09,.17,.13,PINK);
    b.mount(can, spacer);
    return { type: 'relay', routes: [[cans[0], can, cans[1]]], action: 'pop' };
  }],
  ['Maple Mountains', 1, b => {
    const towers = [];
    for (let i = -2; i <= 2; i++) {
      b.section(Math.sign(i));
      const row = Math.abs(i);
      towers.push(b.stack(i ? i * .19 : .078, -.99 - row * .39, 6 + row * 3,
        row === 1 ? undefined : i < 0 ? WIGGLE : i > 0 ? PIP : BUMBO));
    }
    const routes = [];
    for (const i of [1,3]) {
      // The syrup layer under the top pancake kicks it inward.
      routes.push([towers[i]-1, towers[i], towers[2]-3]);
    }
    return { type: 'relay', routes, action: 'maple' };
  }],
  ['Donut Bells', 2, b => {
    const center = b.stack(-.092, -.93, 4, BUMBO);
    const bells = [];
    for (const side of [-1, 1]) {
      b.section(side);
      const x = side * .35, z = side < 0 ? -1.66 : -1.32;
      for (const d of [-.101, .101]) b.add('twist', x + d, 0, z, .046, .32, .15);
      b.add('wafer', x, .32, z, .25, .05, .16);
      bells.push(b.add('donut', x, .148, z, .146, .172, .095, side < 0 ? PINK : AQUA, 'gong'));
      b.stack(x, z, 3, side < 0 ? PIP : WIGGLE, .37);
    }
    b.section(3);
    const foot = b.add('wafer', -.20, 0,-1.27,.055,.12,.112);
    const ramp = b.add('wafer', -.2,.12,-1.27,.17,.035,.52);
    const wheel = b.add('donut', -.26,.155,-1.47,.145,.18,.09,PINK);
    b.mount(ramp, foot);
    b.mount(wheel, ramp);
    return { type: 'bells', bells, wheel, ramp, center };
  }],
  ['Chocolate Express', 2, b => {
    // Keep the entire train and its terminus connected.
    for (let i = 0; i < 6; i++) {
      b.add('candybar', -.06 - i * .034, 0, -.89 - i * .135, .12, .26, .055,
        [PINK, AQUA, LEMON, LIME][i % 4], 'domino');
    }
    const end = b.stack(-.235, -1.78, 10, BUMBO);
    for (let i = 0; i < 5; i++) b.relay(i, i+1);
    b.relay(5, end - 7);
    b.section(-1);
    b.stack(-.38, -1.24, 8, PIP);
    b.section(1);
    b.stack(.34, -1.18, 6, WIGGLE);
  }],
  ['Jelly Palace', 3, b => {
    let balcony;
    // Separate balconies flank a taller, two-column keep.
    for (const side of [-1, 1]) {
      b.section(side);
      const x = side * .38, z = (side < 0 ? -1.12 : -1.28) - .22 * b.compact;
      const foot = b.add('jello', x, 0, z, .135, .28, .19, side < 0 ? LIME : PINK);
      if (side === 1) balcony = foot;
      b.add('waffle', x, .28, z, .19, .05, .232);
      b.sit(side < 0 ? WIGGLE : PIP, b.add(side < 0 ? 'pudding' : 'cupcake', x, .33, z, .14, .105, .14,
        side < 0 ? LEMON : PINK));
    }
    b.section(0);
    for (const side of [-1, 1]) {
      b.add('jello', side * .08 - .095, 0, -1.84, .116, .21, .14, side < 0 ? AQUA : LEMON);
      b.add('jello', side * .08 - .095, .21, -1.84, .116, .22, .14, side < 0 ? PINK : LIME);
    }
    const roof = b.add('waffle', -.095, .43, -1.84, .304, .05, .18);
    b.sit(BUMBO, roof);
    const ball = b.add('orange', .025,.48,-1.84,.098,.13,.13,0xff9b18);
    b.mount(ball, roof);
    return { type: 'relay', routes: [[roof, ball, balcony]], action: 'bounce' };
  }],
  ['Waffle Wave', 0, b => {
    // The toes of the bars are hinged across the counter, like a row of books.
    // The short end tower has no hinge. It has to take the last blow.
    const z = -1.16, bars = [];
    for (let i=0; i<3; i++) {
      b.section(i);
      const x = (i-1)*.345 + (i===1 ? .031*b.compact : 0), h = .57 - .024*i;
      const leg = b.add(i ? 'twist' : 'candybar', x, 0, z, .103, h, .15, PINK,
        i === 2 ? 'slab' : 'domino');
      bars.push(leg);
      b.add('waffle', x, h, z, .226, .046, .214);
      let y = h+.046, seat;
      for (let j=0; j<=i; j++) {
        seat = b.add('macaron', x, y, z, .157, .061, .15, [LIME, AQUA, LEMON][(i+j)%3]);
        y += .061;
      }
      b.sit(i, seat, .218);
    }
    b.relay(bars[0], bars[1]);
    b.relay(bars[1], bars[2]);
    b.pin(bars[0]);
    return { type:'wave', bars };
  }],
  ['Fizzy Fireworks', 2, b => {
    // Only the launcher shares its blast with the tray. The two oranges
    // have to cross the gaps and strike separate cans at the other towers.
    const x = .313, z = -.948, routes = [];
    const can = b.add('soda', x, 0, z, .14, .315, .16, PINK, 'keg');
    const tray = b.add('waffle', x, .315, z, .287, .046, .23);
    b.pin(can);
    for (let i=0; i<2; i++) {
      b.section(i+3);
      const size = Math.min(.125, .128*b.span);
      const fruit = b.add('orange', x+(i ? .07 : -.07), .361, z, size/b.span, size, size, 0xff9012);
      b.mount(fruit,tray);
      b.section(i+1);
      const tx = i ? -.052-.105*b.compact : -.35, tz = i ? -1.59 : -1.25;
      const keg = b.add('soda', tx, 0, tz, .136, .25, .16, AQUA, 'keg');
      const count = i ? 3 : 2;
      for (let j=0; j<count; j++) {
        b.add(j%2 ? 'brownie' : 'smore',tx,.25+j*.101,tz,.17,.049,.164);
        b.add('wafer',tx,.299+j*.101,tz,.232,.052,.207);
      }
      const seat = b.add('sundae',tx,.25+count*.101,tz,.213,.122,.17,i ? AQUA : PINK);
      b.sit(i ? PIP : BUMBO,seat);
      routes.push([can,fruit,keg]);
    }
    return { type:'relay', routes, action:'fireworks' };
  }],
  ['Donut Swing', 1, b => {
    // A doughnut on a biscuit arm rests on the front of the pink stand.
    // Its pivot is part of the other tower, so hitting that tower first
    // removes the arm but leaves the jelly behind the stand safe.
    const z = -1.09, x = -.34, axle = -.148, high = .754;
    const stop = b.add('candybar',x,0,z-.083,.124,.394,.34,PINK);
    b.add('waffle',x,.394,z-.12,.21,.043,.44);
    b.sit(WIGGLE,b.add('roll',x,.437,z-.256,.176,.087,.14,LEMON));
    b.pin(stop);
    b.section(1);
    const pier = b.add('wafer',.058,0,z,.105,high,.183);
    const boom = b.add('waffle',.065,high,z,.68,.056,.222);
    b.sit(BUMBO,b.add('cupcake',.013,high+.056,z,.16,.106,.147,AQUA),.226);
    b.sit(PIP,b.add('scoop',.31,high+.056,z,.166,.104,.154,PINK),.219);
    const r = Math.min(.102,.119*b.span);
    const dx = (x-axle)*b.span, dy = high-.437-r;
    const length = Math.hypot(dx,dy);
    const arm = b.add('wafer',(axle+x)/2,high-(dy+length)/2,z,.032,length,.043);
    b.mount(arm,boom,Math.atan2(dx,dy));
    const ring = b.add('donut',x,.437,z,2*r/b.span,2*r,.116,LEMON);
    b.mount(ring,arm);
    return { type:'swing', stop,pier,boom,arm,ring };
  }],
  ['Sugar Drawbridge', 3, b => {
    // Two independent hinged spans meet on a single narrow candy bar.
    // A low stack sits below the longer span, clear of both bearings.
    const z = -1.25, joint = .207+.086*b.compact, h = .495, leaves = [];
    const key = b.add('candybar',joint,0,z,.081,h,.154,PINK);
    b.pin(key);
    for (const side of [-1,1]) {
      b.section(side);
      const x = side*.414;
      const foot = b.add('jello',x,0,z,.107,.234,.163,side<0 ? AQUA : LIME);
      const post = b.add('twist',x,.234,z,.083,h-.234,.128);
      const deck = b.add('waffle',(joint+x)/2,h,z,Math.abs(joint-x),.057,.224);
      b.mount(deck,post);
      const sx = side<0 ? -.24 : .341;
      const seat = b.add('macaron',sx,h+.057,z,.161,.092,.163,side<0 ? PINK : AQUA);
      b.mount(seat,deck);
      b.sit(side<0 ? PIP : WIGGLE,seat,.214);
      leaves.push({ foot,post,deck,seat });
    }
    b.section(2);
    const mid = -.075-.025*b.compact;
    const base = b.add('jello',mid,0,z,.147,.234,.163,LEMON);
    b.add('wafer',mid,.234,z,.20,.041,.17);
    const cap = b.add('sundae',mid,.275,z,.138,.104,.145,PINK);
    return { type:'bridgeDrop', key,leaves,base,cap };
  }],
  ['King of Cake', 3, b => {
    // Each wing rests on an outside stack and the same central pin. Losing
    // the pin drops both spans, while clipping a guard only tips its wing.
    const z = -1.32, h = b.height(10), x = .188 + .083 * b.compact;
    const wings = [], crown = [];
    for (const side of [-1, 1]) {
      b.section(side);
      wings.push(b.stack(side * .37, z, 10));
    }
    b.section(0);
    // A sliding prop carries a joint underneath the two waffles.
    b.pin(b.add('wafer', x, 0, z, .083, h - .047, .175));
    const joint = b.add('wafer', .096, h - .047, z, .39, .047, .18);
    for (const side of [-1, 1]) {
      b.section(side);
      const edge = .45 * side;
      b.add('waffle', (edge + x) / 2, h, z, Math.abs(edge - x), .046, .28);
      b.sit(side < 0 ? PIP : WIGGLE, b.add('scoop', .365 * side, h + .046, z,
        .15, .096, .13, side < 0 ? LIME : LEMON));
    }
    b.section(0);
    const plinth = b.add('waffle', .087, h, z, .265, .046, .28);
    crown.push(plinth);
    let y = h + .046;
    for (let i = 0; i < 3; i++) {
      const id = b.add('cake', .087, y, z, .416 - .09 * i, .06, .26 - .056 * i, [PINK, AQUA, LEMON][i]);
      crown.push(id);
      if (i === 2) b.sit(BUMBO, id, .30);
      y += .06;
    }
    return { type: 'cake', wings, crown, joint };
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
  function add(skin, x, y, z, w, h, d, color = 0xf3b653, kind = 'slab') {
    blocks.push({ x: x * span * mirror, y: floor + y + h / 2, z, w: w * span, h, d, color, kind,
      food: bases[skin] ?? skin, skin: skin === 'coulis' ? 'jam' : skin, section, crisp: true });
    return blocks.length - 1;
  }
  function sit(kind, on, size = .244) {
    const guest = index >= [4, 5, 6][kind] && (index < 7 || index === 9 || index % 3 === kind);
    // Each sculpt keeps the same perch, hit volume and expression rig.
    const special = index === BITES-1 || (index >= 10 && kind === (index-10)%3) || index === [2,7,3][kind] || (index === 8 && kind === 0);
    crew.push({ kind, character: kind + (special ? 6 : guest ? 3 : 0), on, size: Math.min(size, width * (size > .3 ? .5 : .32)), hp: 1 });
  }
  function height(count) { return count * .048 - Math.floor((count + 1) / 4) * .026; }
  function stack(x, z, count, kind, y = 0) {
    const width = Math.min(.143, .192 / span);
    let id;
    for (let i = 0; i < count; i++) {
      const jam = i % 4 === 2 && i !== count - 1;
      const w = width * (jam ? 1.035 : 1);
      let layer = jam ? 'syrup' : 'pancake', color = 0xf3b653;
      if (index === 2 && section === 1) {
        layer = jam ? 'jam' : 'citrus';
        color = i % 2 ? 0xff9026 : 0xffd635;
      } else if (index === 2 || index === 4) {
        layer = jam ? 'coulis' : (index === 2 || section < 0 ? 'melon' : 'shortcake');
      } else if (index === 5 && section === 1) {
        layer = jam ? 'jam' : 'sandwich';
      } else if (index === 6 && section < 0 && jam) {
        layer = 'jam';
      } else if (index === 7) {
        layer = 'macaron';
        color = [PINK,LEMON,AQUA,LIME][i%4];
      } else if (index === 8) {
        layer = section === 0 ? (jam || i%2 ? 'brownie' : 'smore') : 'sandwich';
      } else if (index === BITES-1) {
        layer = jam ? 'jam' : i%4 === 1 ? 'shortcake' : 'pancake';
      }
      id = add(layer, x, y, z, w, jam ? .022 : .048, w * span, color);
      y += blocks[id].h;
    }
    if (kind !== undefined) sit(kind, id);
    return id;
  }
  function mount(id, on, tilt = 0) {
    blocks[id].mount = on;
    blocks[id].tilt = mirror * tilt;
  }
  function relay(id, target) { blocks[id].receiver = target; }
  function mark(id) { pin = id; }
  // The ball stays 24 cm across. On small counters spread the towers
  // in depth and move soda cans out of the centre lane.
  const compact = Math.max(0, Math.min(1, (.95 - span) / .35));
  const trick = build({ span, compact, section: setSection, add, sit, stack, height, mount, relay, pin: mark });
  // Allow a recovery swing on the four chain reactions. The trick still takes one.
  const par = index === 2 || index === 3 ? 1 : index >= 10 && index < BITES-1 ? 2 : crew.length;
  if (trick?.type === 'wave') {
    for (const id of trick.bars) if (blocks[id].receiver !== undefined) blocks[id].tipSide = mirror;
  }
  if (trick?.routes) for (const [, load, target] of trick.routes) relay(load, target);
  return { index, mirror, blocks, crew, pin, trick, name, mood, par, boss: index === BITES - 1 };
}

// Three optional party boards. Keep the original moving parts and add
// an independently supported third rider beyond the main structure.
export function partyBite(round, mirrored, width, floor) {
  const info = bite(round + 1 + (mirrored ? BITES : 0), width, floor);
  const span = Math.min(width, 1.48), x = -.355 * span * info.mirror;
  const z = -1.83;
  const food = ['candybar','jello','wafer'][round];
  const blocks = info.blocks;
  if (round === 0) {
    for (let i = 0; i < 4; i++) {
      blocks.push({ x, y: floor+.13, z: -1.12-i*.153, w: .105*span, h: .26, d: .055,
        food, kind: 'domino', section: 4, crisp: true, color: PINK, receiver: blocks.length+1 });
    }
  }
  for (let i = 0; i < 2; i++) {
    blocks.push({ x, y: floor+.14+i*.28, z, w:.143*span, h:.28, d:.14,
      food, kind:'slab', section:4, crisp:true, color:i ? AQUA : PINK });
  }
  const kind = 2-round;
  info.crew.push({kind, on:blocks.length-1, character:kind+6, hp:1, size:Math.min(.24,width*.32)});
  info.name = ['Chocolate Bridge','Fizzy Palace','Triple Dip'][round];
  return info;
}
