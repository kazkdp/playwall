// The fairground round and behind the stalls: a dusk world seen through the
// wall (docs/DEPTH-WINDOW.md), the lit frame, bunting and the Carnival sign.
import {
  Group, Mesh, InstancedMesh, MeshBasicMaterial, PlaneGeometry, BoxGeometry, CylinderGeometry, ConeGeometry, TorusGeometry, SphereGeometry, IcosahedronGeometry,
  Shape, ShapeGeometry, ExtrudeGeometry, Matrix4, Color, AlwaysStencilFunc, EqualStencilFunc, ReplaceStencilOp, MirroredRepeatWrapping,
} from '@iwsdk/core';
import { canvasTex } from '../kit.js';
import { paint, merge } from './craft.js';
import { SIGN } from './layout.js';

const REF = 0x80, GOLD = 0xffc83d, FLAGS = [0xff4d5e, 0xffd043, 0x35c9e8, 0x7ddc5a, 0xff8ac0];
const behind = m => { m.stencilWrite = true; m.stencilRef = REF; m.stencilFunc = EqualStencilFunc; return m; };
const flat = o => new MeshBasicMaterial({ toneMapped: false, ...o });

function rounded(w, h, r, path = new Shape()) {
  path.moveTo(-w + r, -h); path.lineTo(w - r, -h); path.quadraticCurveTo(w, -h, w, -h + r); path.lineTo(w, h - r); path.quadraticCurveTo(w, h, w - r, h);
  path.lineTo(-w + r, h); path.quadraticCurveTo(-w, h, -w, h - r); path.lineTo(-w, -h + r); path.quadraticCurveTo(-w, -h, -w + r, -h);
  return path;
}
function duskPicture(g, w, h) {
  const s = g.createLinearGradient(0, 0, 0, h * .62);
  [['0', '#1b1450'], ['.45', '#5a2a86'], ['.75', '#d9568a'], ['1', '#ffb070']].forEach(([k, c]) => s.addColorStop(+k, c));
  g.fillStyle = s; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 150; i++) { g.globalAlpha = .3 + (i % 5) * .14; g.fillStyle = '#fff6da'; g.fillRect(i * 397 % w, i * 211 % (h * .36), 1 + i % 3, 1 + i % 3); }
  g.globalAlpha = 1;
  const hill = (y, a, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 8) g.lineTo(x, h * (y - a * Math.sin(x * .011 + y * 40) - a * .5 * Math.sin(x * .027))); g.lineTo(w, h); g.fill(); };
  hill(.55, .025, '#8b3f86'); hill(.59, .018, '#5b2a6e');
  for (let i = 0; i < 26; i++) { const x = w * (i + .5) / 26, y = h * .59, k = 10 + i * 7 % 12; g.fillStyle = i % 2 ? '#3d1c58' : '#472062'; g.beginPath(); g.moveTo(x - k, y + k); g.lineTo(x, y - k); g.lineTo(x + k, y + k); g.fill(); g.fillStyle = '#ffcf6b'; g.fillRect(x - 2, y + k * .4, 4, k * .5); }
  hill(.625, .006, '#33184c');
}

export function fair(group, { PW, PH, glassZ }) {
  const w = PW / 2 - .004, h = PH / 2 - .004, r = Math.min(.05, .08 * Math.min(PW, PH));
  const mask = new Mesh(new ShapeGeometry(rounded(w, h, r), 6), flat({ colorWrite: false, depthWrite: false, depthTest: false, stencilWrite: true, stencilRef: REF, stencilFunc: AlwaysStencilFunc, stencilFail: ReplaceStencilOp, stencilZFail: ReplaceStencilOp, stencilZPass: ReplaceStencilOp }));
  mask.renderOrder = -90; mask.position.z = glassZ;
  const world = new Group(); world.position.z = glassZ;
  const dusk = canvasTex(2048, 1024, duskPicture); dusk.wrapS = MirroredRepeatWrapping; dusk.repeat.x = 2;
  const sky = new Mesh(new PlaneGeometry(PW + 26, 7), behind(flat({ map: dusk }))); // wide: seen at steep angles
  sky.position.set(0, .3, -3.6);

  // Everything still, in one mesh: the ground, two big tops, little tents and lamp posts.
  const parts = [], floor = -PH / 2 - .03, put = (g, col, x, y, z, o) => parts.push(paint(g, col, o).translate(x, y, z));
  put(new PlaneGeometry(PW + 26, 3.6).rotateX(-Math.PI / 2), 0x4a2560, 0, floor, -1.8);
  const tent = (x, z, k, a) => {
    for (let i = 0; i < 12; i++) {
      const from = i * Math.PI / 6, col = i % 2 ? 0xfff1d2 : a;
      parts.push(paint(new CylinderGeometry(k, k, k * .7, 2, 1, true, from, Math.PI / 6), col).translate(x, floor + k * .35, z));
      parts.push(paint(new ConeGeometry(k * 1.12, k * .75, 2, 1, true, from, Math.PI / 6), col).translate(x, floor + k * 1.07, z));
    }
    put(new CylinderGeometry(.008, .008, k * .3, 5), GOLD, x, floor + k * 1.58, z);
    put(new BoxGeometry(k * .22, k * .11, .004), FLAGS[2], x + k * .11, floor + k * 1.67, z);
  };
  tent(-PW * .62, -1.5, PH * .62, 0xf0364a); tent(PW * .12, -2.5, PH * .5, 0x2aa7d8); tent(-PW * 1.5, -2.6, PH * .6, 0xffb13d); tent(PW * 1.7, -2.3, PH * .6, 0xe0508a);
  const still = new Mesh(merge(parts), behind(flat({ vertexColors: true })));

  // The big wheel, turning, with cabins that hang level.
  const R = PH * .62, wheel = new Group(), bits = [paint(new TorusGeometry(R, .012, 5, 40), GOLD), paint(new TorusGeometry(R * .8, .007, 4, 32), 0xffe7b0), paint(new CylinderGeometry(.04, .04, .06, 12).rotateX(Math.PI / 2), 0xff4d5e)];
  for (let i = 0; i < 6; i++) bits.push(paint(new BoxGeometry(R * 2, .009, .009), 0xffe7b0).rotateZ(i * Math.PI / 6));
  const turning = new Mesh(merge(bits), behind(flat({ vertexColors: true })));
  const cabins = new InstancedMesh(merge([paint(new SphereGeometry(.052, 10, 6, 0, 7, Math.PI / 2, Math.PI / 2), 0xffffff), paint(new ConeGeometry(.06, .035, 10).translate(0, .06, 0), 0xffffff), paint(new CylinderGeometry(.004, .004, .06, 4).translate(0, .03, 0), 0xffffff)]), behind(flat({ vertexColors: true })), 12);
  for (let i = 0; i < 12; i++) cabins.setColorAt(i, new Color(FLAGS[i % 5]));
  cabins.frustumCulled = false;
  wheel.position.set(PW * .62, floor + R + .12, -1.5); wheel.add(turning, cabins);
  world.add(sky, still, wheel);

  // In the room: the frame, the bunting and the sign.
  const front = [], ring = rounded(w + .016, h + .016, r + .016); ring.holes.push(rounded(w - .004, h - .004, r));
  front.push(paint(new ExtrudeGeometry(ring, { depth: .02, bevelEnabled: false, curveSegments: 6 }), 0xc9283f));
  const sh = Math.min(.2, PH * SIGN * .78), sw = Math.min(PW * .5, sh * 4.6), sy = PH / 2 - PH * SIGN / 2 + .012;
  for (const side of [-1, 1]) {
    const x0 = side * w, x1 = side * sw * .5, y0 = h - .005, n = Math.max(4, Math.round(Math.abs(x0 - x1) / .05)), size = Math.min(.045, PH * .055);
    for (let i = 0; i < n; i++) {
      const u = (i + .5) / n, x = x0 + (x1 - x0) * u, y = y0 - PH * .07 * 4 * u * (1 - u) * .6;
      const flag = new Shape(); flag.moveTo(-size * .45, 0); flag.lineTo(size * .45, 0); flag.lineTo(0, -size);
      front.push(paint(new ShapeGeometry(flag), FLAGS[i % 5]).translate(x, y, .024));
    }
  }
  front.push(paint(new BoxGeometry(sw, sh, .03), GOLD).translate(0, sy, .045));
  const trim = new Mesh(merge(front.map(g => (g.clearGroups(), g))), flat({ vertexColors: true, side: 2 })); trim.position.z = glassZ;
  const name = new Mesh(new PlaneGeometry(sw - .016, sh - .016), flat({ map: canvasTex(1024, Math.round(1024 * sh / sw), (g, W, H) => {
    const p = g.createLinearGradient(0, 0, 0, H); p.addColorStop(0, '#e8304a'); p.addColorStop(1, '#8f1440'); g.fillStyle = p; g.fillRect(0, 0, W, H);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${Math.round(H * .66)}px "Arial Rounded MT Bold", "Trebuchet MS", sans-serif`;
    g.fillStyle = '#5c0a30'; g.fillText('CARNIVAL', W / 2, H * .57, W * .84); g.fillStyle = '#fff0c0'; g.fillText('CARNIVAL', W / 2, H * .53, W * .84);
  }) }));
  name.position.set(0, sy, glassZ + .061);
  group.add(mask, world, trim, name);

  const lamps = [], lamp = (x, y, z, rad = .006) => lamps.push({ x, y, z: glassZ + z, r: rad, stall: -1 });
  const nx = Math.round(PW / .09), ny = Math.round(PH / .09);
  for (let i = 0; i <= nx; i++) for (const y of [-1, 1]) lamp((i / nx - .5) * 2 * (w - r), y * (h + .006), .024);
  for (let i = 0; i <= ny; i++) for (const x of [-1, 1]) lamp(x * (w + .006), (i / ny - .5) * 2 * (h - r), .024);
  const m = Math.round(sw / .045);
  for (let i = 0; i <= m; i++) for (const y of [-1, 1]) lamp((i / m - .5) * (sw - .008), sy + y * (sh / 2 - .004), .064, .0045);

  const at = new Matrix4();
  return {
    lamps,
    update(t) {
      const a = t * .12; turning.rotation.z = a;
      for (let i = 0; i < 12; i++) { const b = a + i * Math.PI / 6; cabins.setMatrixAt(i, at.makeTranslation(Math.cos(b) * R, Math.sin(b) * R - .07, 0)); }
      cabins.instanceMatrix.needsUpdate = true;
    },
  };
}

// Every light bulb of the fair, one draw. They chase each other in steps, and
// a stall's own bulbs all light up when a hand reaches for it.
export function bulbs(group, lamps, stallList) {
  const mesh = new InstancedMesh(new IcosahedronGeometry(1, 1), flat({}), lamps.length), at = new Matrix4();
  const ON = new Color(0xfff0b8), HOT = new Color(0xffffff), OFF = new Color(0xe08a35);
  mesh.frustumCulled = false; group.add(mesh);
  let step = -1, grown = '';
  return t => {
    const size = stallList.map(s => s.k.toFixed(2)).join();
    if (size !== grown) {
      grown = size;
      lamps.forEach((l, i) => { const r = l.r * (l.stall < 0 ? 1 : Math.max(.001, stallList[l.stall].k)); mesh.setMatrixAt(i, at.makeScale(r, r, r).setPosition(l.x, l.y, l.z)); });
      mesh.instanceMatrix.needsUpdate = true;
    }
    const now = Math.floor(t * 6);
    if (now === step) return;
    step = now;
    lamps.forEach((l, i) => mesh.setColorAt(i, l.stall >= 0 && stallList[l.stall].near > .3 ? HOT : (i + now >> 1) % 3 ? ON : OFF));
    mesh.instanceColor.needsUpdate = true;
  };
}
