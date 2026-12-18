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
  function prize(kind, x, y, z) {
    const id = add(kind, x, y, z, .124, .156, .14, 0xffffff);
    blocks[id].core = kind === 'crystal';
    return id;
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
    // Pip bounces on the slime in clear view of a close-up player.
    if (s > 0) perch(prize('slime', .36, .362, -1.8));
    else perch(arch, -.108);
    add('stone', s * .174, .362, -1.8, .15, .078, .19, sand);
    for (let j = 0; j < 3; j++) {
      add('domino', s * .303, 0, -1.09 - .152 * j, .116, .26, .052, paint[j + 1]);
    }
  }
  add('stone', .39, 0, -2.14, .13, .26, .18, sand);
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
  prize('sunbell', 0, .631, -1.36);
  add('roof', 0, .787, -1.36, .24, .087, .224, slate);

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
    perch(add('roof', s * .27, .618, -1.69, .221, .105, .24, red));
    keg(s * .273, 0, -1.235);
    add('timber', s * .281, 0, -2.18, .241, .32, .21, honey);
    keg(s * .077, 0, -1.34);
  }
  keg(0, .17, -1.34);
  add('timber', 0, .34, -1.34, .33, .048, .165, ochre);
  for (const s of [-1, 1]) keg(s * .077, .388, -1.34);
  add('timber', 0, .496, -1.68, .383, .059, .23, honey);
  keg(0, .555, -1.68);
  add('roof', 0, .725, -1.68, .156, .095, .185, ochre);
  prize('slime', 0, 0, -1.69);

  begin('Windmill Pinwheel');
  for (let i = 0; i < 2; i++) add('stone', 0, i * .14, -1.44, .24, .14, .28, i ? sand : stone);
  add('timber', 0, .28, -1.44, .21, .16, .28, ochre);
  const diameter = Math.min(.68, span * .76);
  add('rotor', 0, .36 - diameter / 2, -1.255, diameter / span, diameter, .09, 0xffffff);
  add('timber', 0, .44, -1.44, .32, .064, .30, red);
  prize('crystal', 0, .504, -1.44);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      add('stone', s * .328, .11 * i, -1.55, .19, .11, .23, i % 2 ? ochre : sand);
      add('domino', s * .31, 0, -.72 - .15 * i, .104, .22, .05, paint[i]);
    }
    const deck = add('timber', s * .328, .33, -1.55, .25, .06, .24, teal);
    perch(deck, s * .066);
    add('domino', s * .258, .39, -1.55, .088, .21, .067, red);
    const loft = add('timber', s * .135, 0, -1.93, .16, .46, .19, honey);
    perch(loft);
  }

  begin('Crystal Domino Spire');
  add('stone', 0, 0, -1.58, .28, .126, .24, stone);
  add('timber', 0, .126, -1.58, .83, .07, .245, slate);
  for (const s of [-1, 1]) {
    for (const x of [.12, .313]) {
      add('crystal', s * x, .196, -1.58, .114, .26, .15, 0x83fff5);
    }
    const eave = add('timber', s * .222, .456, -1.58, .436, .054, .21, gold);
    perch(eave, s * .149);
    perch(prize('sunbell', s * .216, .51, -1.58));
    for (let j = 0; j < 4; j++) {
      add('domino', s * .266, 0, -.72 - .155 * j, .103, .25, .052, j % 2 ? teal : slate);
    }
    add('crystal', s * .355, 0, -2.03, .133, .307, .153, 0x89ffff);
  }
  add('crystal', 0, .51, -1.58, .16, .164, .15, 0x8fffee);
  prize('crystal', 0, .674, -1.58);

  begin('Sky-Galleon Drydock');
  for (const s of [-1, 1]) {
    for (const z of [-1.24, -1.65]) {
      add('stone', s * .232, 0, z, .125, .077, .152, sand);
      add('timber', s * .232, .077, z, .078, .195, .11, ochre);
    }
    add('timber', s * .232, .272, -1.445, .143, .052, .59, red);
    add('timber', s * .355, 0, -1.995, .142, .246, .172, teal);
  }
  for (let i = 0; i < 3; i++) {
    add('timber', 0, .324 + i * .052, -1.445, .59 + i * .14, .052, .44, [ochre, teal, honey][i]);
  }
  for (let i = -1; i <= 1; i++) {
    const barrel = keg(i * .155, .48, -1.33);
    if (i) perch(barrel);
  }
  for (const s of [-1, 1]) {
    add('stone', s * .35, .48, -1.56, .13, .093, .16, sand);
  }
  perch(prize('slime', .35, .48, -1.33));
  add('timber', -.35, .48, -1.33, .065, .151, .105, ochre);
  perch(prize('sunbell', -.35, .631, -1.33));
  add('timber', 0, .48, -1.56, .054, .396, .073, ochre);
  add('timber', 0, .876, -1.56, .42, .034, .06, red);
  // Canvas and crest are one carried piece, attached to the spar.
  add('sail', 0, .91, -1.56, .361, .203, .062, 0xffffff);
  return sets;
}

// A bell-only detour. Keep it out of the ordered six-set rotation.
export function goldenVault(PW, floor) {
  const blocks = [], seats = [], span = Math.min(PW, 1.85);
  const gold = 0xffce48, scarlet = 0xde4330, ivory = 0xffed98;
  function add(kind, x, bottom, z, w, h, d, color = 0xffffff) {
    const id = blocks.length;
    blocks.push({ kind, x: span * x, y: floor + bottom + h / 2, z, w: span * w, h, d, color });
    return id;
  }
  function seat(id) { seats.push({ id, offset: 0, rest: blocks[id] }); }
  // Each successive course straddles two joints. The open lower terrace
  // gives the three kegs an unobstructed fuse route through the treasury.
  for (let row = 0; row < 6; row++) {
    const n = 9 - row;
    for (let i = 0; i < n; i++) {
      const edge = i === 0 || i === n - 1;
      const id = add('stone', (i - (n - 1) / 2) * .096, row * .102, -1.64,
        .094, .102, .37, edge ? ivory : (i + row) % 3 === 1 ? scarlet : gold);
      if (row === 5 && edge) seat(id);
    }
  }
  for (const side of [-1, 1]) {
    add('crystal', side * .34, 0, -1.16, .139, .32, .17, 0x87ffff);
    add('stone', side * .34, .32, -1.16, .194, .065, .21, ivory);
    add('sunbell', side * .34, .385, -1.16, .15, .184, .15);
    seat(add('stone', side * .346, 0, -2.02, .174, .531, .22, gold));
  }
  for (let i = -1; i <= 1; i++) add('keg', i * .147, 0, -1.29, .135, .194, .165);
  add('vault', 0, .612, -1.64, .21, .212, .24);
  return { name: 'Golden Vault', blocks, seats };
}

// A separate curtain call, never an entry in the bell's six-set carousel.
export function skyKingCitadel(PW, floor) {
  const span = Math.min(PW, 1.85), blocks = [], seats = [];
  const gold = 0xffbd31, red = 0xd73830, brick = 0xa82438, white = 0xffdf80;
  function add(kind, x, bottom, z, w, h, d, color = 0xffffff) {
    const id = blocks.length;
    blocks.push({ kind, x: span * x, y: floor + bottom + h / 2, z, w: span * w, h, d, color });
    return id;
  }
  function seat(id) { seats.push({ id, offset: 0, rest: blocks[id] }); }
  const paint = [0x02cabe, red, gold, 0x468dee, 0xef6191];
  for (let i = 0; i < 5; i++) {
    add('domino', 0, 0, -.63 - i * .129, .124, .176 + .018 * i, .05, paint[i]);
  }
  for (const s of [-1, 1]) {
    add('keg', s * .069, 0, -1.34, .134, .19, .16);
    // Paired piers under a broad header. Gongs hang from its underside.
    for (let row = 0; row < 4; row++) {
      for (const x of [.217, .409]) {
        add('stone', s * x, row * .104, -1.69, .079, .104, .242,
          row === 0 || row === 3 ? gold : x < .3 ? red : brick);
      }
    }
    add('gong', s * .313, .106, -1.69, .112, .31, .093);
    add('stone', s * .313, .416, -1.69, .273, .066, .266, gold);
    add('stone', s * .313, .482, -1.69, .255, .065, .244, red);
    add(s < 0 ? 'slime' : 'sunbell', s * .26, .547, -1.69, .122, .156, .15);
    seat(add('stone', s * .387, .547, -1.69, .099, .091, .22, white));
    for (let i = 0; i < 2; i++) {
      add('stone', s * .086, i * .104, -1.73, .17, .104, .27, i ? red : gold);
    }
    add('crystal', s * .13, .208, -1.73, .087, .336, .25, 0x77fff8);
  }
  add('stone', 0, .208, -1.73, .154, .336, .27, brick);
  const spanRotor = Math.min(.566, span * .54);
  add('rotor', 0, .36 - spanRotor / 2, -1.55, spanRotor / span, spanRotor, .09);
  add('stone', 0, .544, -1.73, .351, .071, .292, gold);
  for (let i = -1; i <= 1; i++) add('stone', .112 * i, .615, -1.73, .11, .097, .243, red);
  add('stone', 0, .712, -1.73, .376, .055, .267, gold);
  for (const s of [-1, 1]) seat(add('stone', s * .146, .767, -1.73, .08, .06, .21, white));
  const crown = add('vault', 0, .767, -1.73, .183, .208, .212);
  blocks[crown].isCrownVault = true;
  return { name: 'Citadel of the Sky-King', blocks, seats };
}
