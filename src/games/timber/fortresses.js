// Layouts describe only the resting pose. The collapse engine derives the
// bearing surfaces, including the underside of each gong's suspension beam.
export function fortresses(PW, floor) {
  const span = Math.min(PW, 1.85);
  const ochre = 0xda823c, honey = 0xffb751, red = 0xc43c31, slate = 0x315268;
  const sand = 0xf0c68b, stone = 0xcb9369, gold = 0xffca43, teal = 0x1ba5a2;
  const paint = [teal, red, honey, 0x487dc2, 0xd34f70];
  const sets = [];
  let blocks, seats;
  function begin(name) {
    blocks = []; seats = [];
    sets.push({ name, blocks, seats });
  }
  // X positions and widths are fractions of the usable span, Y is the base.
  function add(kind, x, y, z, w, h, d, color) {
    const id = blocks.length;
    blocks.push({ kind, x: x * span, y: floor + y + h / 2, z, w: w * span, h, d, color });
    return id;
  }
  function perch(id, offset = 0) { seats.push({ id, offset: offset * span, rest: blocks[id] }); }
  function keg(x, y, z) {
    return add('keg', x, y, z, .135, .17, .165, 0xe7462b);
  }

  begin('Domino Viaduct');
  for (let i = 0; i < 6; i++) {
    add('domino', 0, 0, -.65 - i * .135, .135, .24, .055, paint[i % paint.length]);
  }
  keg(0, 0, -1.49);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      add('stone', s * .389, .098 * i, -1.8, .098, .098, .21, i % 2 ? stone : sand);
      add('timber', s * .118, .098 * i, -1.8, .084, .098, .18, ochre);
    }
    const arch = add('timber', s * .25, .294, -1.8, .39, .068, .23, red);
    perch(arch, s * .108);
    add('stone', s * .174, .362, -1.8, .15, .078, .19, sand);
    for (let j = 0; j < 3; j++) {
      add('domino', s * .303, 0, -1.09 - .152 * j, .116, .26, .052, paint[j + 1]);
    }
  }
  add('timber', 0, .44, -1.8, .43, .06, .23, honey);
  for (const s of [-1, 1]) add('timber', s * .11, .50, -1.8, .052, .16, .14, ochre);
  const lookout = add('timber', 0, .66, -1.8, .39, .055, .21, red);
  perch(lookout, -.148); perch(lookout, .148);
  add('roof', 0, .715, -1.8, .22, .102, .225, teal);

  begin('Bell-Tower Pagoda');
  for (const s of [-1, 1]) {
    for (const x of [.068, .382]) {
      add('stone', s * x, 0, -1.36, .111, .09, .24, sand);
      add('timber', s * x, .09, -1.36, .067, .285, .15, red);
      add('timber', s * x, .375, -1.36, .102, .043, .19, gold);
    }
    add('gong', s * .223, .112, -1.36, .212, .306, .082, gold);
    const eave = add('timber', s * .222, .418, -1.36, .44, .052, .25, red);
    perch(eave, s * .17);
    add('roof', s * .278, .47, -1.36, .135, .078, .25, slate);
    add('timber', s * .117, .47, -1.36, .065, .118, .137, red);
    for (let i = 0; i < 3; i++) {
      add('stone', s * .315, i * .105, -1.94, .16, .105, .22, i === 1 ? sand : stone);
    }
    add('roof', s * .315, .315, -1.94, .216, .1, .26, red);
  }
  const terrace = add('timber', 0, .588, -1.36, .5, .043, .22, gold);
  perch(terrace, -.195); perch(terrace, .195);
  add('timber', 0, .631, -1.36, .135, .078, .138, red);
  add('roof', 0, .709, -1.36, .29, .107, .224, slate);

  begin('Fizz-Keg Brewery');
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      for (const x of [.205, .352]) {
        add('stone', s * x, i * .11, -1.69, .144, .11, .30, (x < .3) === !!(i % 2) ? sand : stone);
      }
    }
    const deck = add('timber', s * .28, .44, -1.69, .336, .056, .345, ochre);
    perch(deck, s * .126);
    add('timber', s * .27, .496, -1.69, .131, .122, .19, teal);
    add('roof', s * .27, .618, -1.69, .221, .105, .24, red);
    keg(s * .273, 0, -1.235);
    const stand = add('timber', s * .281, 0, -2.18, .241, .32, .21, honey);
    perch(stand);
    keg(s * .077, 0, -1.34);
  }
  keg(0, .17, -1.34);
  add('timber', 0, .34, -1.34, .33, .048, .165, ochre);
  for (const s of [-1, 1]) keg(s * .077, .388, -1.34);
  add('timber', 0, .496, -1.68, .383, .059, .23, honey);
  keg(0, .555, -1.68);
  add('roof', 0, .725, -1.68, .156, .095, .185, ochre);
  return sets;
}
