import {
  AlwaysStencilFunc, EqualStencilFunc, ReplaceStencilOp, KeepStencilOp, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, Shape, ShapeGeometry, BoxGeometry, PlaneGeometry,
} from 'three';
import { canvasTex } from '../kit.js';
import { batchFactory } from './ceramics.js';
import { AQUA, COBALT, RUST, GOLD, IVORY, BACK, deck } from './stages.js';

export const inside = {
  stencilWrite: true, stencilRef: 128, stencilFunc: EqualStencilFunc, stencilFuncMask: 0xff,
  stencilFail: KeepStencilOp, stencilZFail: KeepStencilOp, stencilZPass: KeepStencilOp,
};

function mask(root, width, height) {
  const x = width / 2 - .004, y = height / 2 - .004;
  const c = Math.min(.05, Math.min(width, height) * .08) - .004;
  const shape = new Shape();
  shape.moveTo(-x + c, -y);
  shape.lineTo(x - c, -y); shape.quadraticCurveTo(x, -y, x, -y + c);
  shape.lineTo(x, y - c); shape.quadraticCurveTo(x, y, x - c, y);
  shape.lineTo(-x + c, y); shape.quadraticCurveTo(-x, y, -x, y - c);
  shape.lineTo(-x, -y + c); shape.quadraticCurveTo(-x, -y, -x + c, -y);
  const aperture = new Mesh(new ShapeGeometry(shape, 6), new MeshBasicMaterial({
    colorWrite: false, depthWrite: false, depthTest: false,
    stencilWrite: true, stencilRef: 128, stencilFunc: AlwaysStencilFunc,
    stencilZPass: ReplaceStencilOp, stencilZFail: ReplaceStencilOp, stencilFail: ReplaceStencilOp,
  }));
  aperture.renderOrder = -90;
  root.add(aperture);
}

function counters(root, w, h) {
  const map = canvasTex(768, 128, () => {});
  const board = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map, ...inside }));
  root.add(board);
  const g = map.image.getContext('2d');
  const values = [-1, -1, -1];
  function number(slot, value, color, glyph) {
    if (values[slot] === value) return;
    values[slot] = value;
    const x = slot * 256;
    g.fillStyle = '#88331c'; g.fillRect(x, 0, 256, 128);
    g.fillStyle = color; g.fillRect(x + 4, 4, 248, 120);
    g.strokeStyle = '#ffedba'; g.lineWidth = 4; g.strokeRect(x + 12, 12, 232, 104);
    g.fillStyle = '#ffca3a'; g.font = 'bold 60px sans-serif';
    g.textAlign = 'center'; g.fillText(glyph, x + 54, 84);
    g.font = 'bold 90px sans-serif'; g.fillStyle = '#fff6d9';
    g.fillText(value, x + 158, 96, 144);
    map.needsUpdate = true;
  }
  return function score(s) {
    board.position.set(0, s.height * .426, -.00025);
    number(0, s.number, '#1546a7', '◆');
    number(1, s.combo, '#006f72', '×');
    number(2, s.best, '#913819', '★');
  };
}

export function vault(root, s) {
  const w = s.width, h = s.height, d = s.size;
  mask(root, w, h);
  const { batch, frame } = batchFactory(root, inside);
  const brick = batch(new BoxGeometry(), new MeshStandardMaterial({ roughness: .9 }), 430);
  const sill = batch(new BoxGeometry(), new MeshStandardMaterial({ roughness: .35 }), 50, false);
  const sandstone = 0xf39957, umber = 0x77331f;
  // Closed sides and stepped courses, with room for the rear ricochets.
  const fw = Math.max(w * .53, d * 5.1), roof = Math.max(h * .56, d * 3);

  brick(umber, 0, 0, BACK - .05, fw * 2.2, roof * 2.5, .1);
  brick(0x9b4129, 0, roof, -1.9, 2 * fw, .1, 3.8);
  for (let i = 0; i < 12; i++) {
    const z = -(i + .5) * 3.8 / 12;
    for (let k = -1; k <= 1; k += 2) {
      brick(i % 2 ? 0xbb552c : 0xa04726, k * fw, 0, z, .05, 2.3 * roof, .32);
      brick(i % 3 ? RUST : sandstone, k * (fw - .035), 0, z, .04, roof * 2, .055);
    }
    const slope = Math.atan2(deck(s, z - 3.8 / 24) - deck(s, z + 3.8 / 24), 3.8 / 12);
    for (let j = -5; j <= 5; j++) {
      brick(Math.abs(j) === 4 ? AQUA : (i + j) % 2 ? 0xd57542 : 0xb65b33,
        j * fw * .182, deck(s, z) - .04, z, fw * .18, .08, .317 / Math.cos(slope), 0, 0, slope);
    }
  }
  // Repeated voussoirs and contrasting ceramic inlay around the inner edge.
  for (let layer = 0; layer < 2; layer++) {
    const z = layer ? -.33 : -.068;
    const radius = w * (layer ? .505 : .427);
    for (let i = -10; i <= 10; i++) {
      const a = i * Math.PI / 21, x = radius * Math.sin(a);
      const y = h * (.095 + .338 * Math.cos(a));
      const turn = -Math.atan2(.338 * h * Math.sin(a), radius * Math.cos(a));
      const span = Math.hypot(radius * Math.cos(a), .338 * h * Math.sin(a)) * .165;
      brick(i % 2 ? sandstone : 0xda6133, x, y, z, span, h * .138, .115, turn);
      brick(layer ? GOLD : COBALT, x, y, z + .059, span * .91, h * .048, .006, turn);
      brick(i % 2 ? IVORY : GOLD, x, y, z + .062, d * .1, d * .1, .007, .785);
    }
    for (let k = -1; k <= 1; k += 2) {
      for (let j = 0; j < 6; j++) {
        const y = h * (.062 - j * .089);
        brick(j % 2 ? RUST : sandstone, k * radius, y, z, w * .071, h * .087, .117);
        brick(j % 2 ? GOLD : AQUA, k * radius, y, z + .061, d * .14, d * .14, .009, .785);
      }
    }
  }
  sill(RUST, 0, s.floor - .038, .09, w * .92, .07, .18);
  for (let j = -7; j <= 7; j++) {
    const x = j * w * .061;
    sill(j % 2 ? COBALT : AQUA, x, s.floor - .016, .095, w * .06, .034, .19);
    sill(j % 2 ? IVORY : GOLD, x, s.floor + .002, .098, d * .15, .004, d * .15, 0, .785);
  }
  sill(GOLD, 0, s.floor - .042, .185, w * .918, .012, .01);
  frame(false);
  const cw = Math.min(w * .49, h * .66);
  return counters(root, cw, cw / 6);
}
