// The stalls: a little striped booth per ride. The ride's own portal preview
// (its index.js) lives inside, so a new ride brings its own picture. Each
// booth is one mesh; all of them share one painted atlas and one material.
import { Group, Mesh, MeshBasicMaterial, PlaneGeometry, BoxGeometry, CircleGeometry, CylinderGeometry, Shape, Path, ExtrudeGeometry, Color } from '@iwsdk/core';
import { canvasTex } from '../kit.js';
import { paint, merge } from './craft.js';
import { HOLE, FRONT, COUNTER } from './layout.js';

const IN = .1; // the character stands well forward, so a tall player looking down still sees it
const PIC = 256, SIGN_H = 80, CREAM = 0xfff1d2;

// One picture for every booth: the ride's back wall, with its name under it.
function atlas(rides) {
  const cols = Math.min(4, rides.length), rows = Math.ceil(rides.length / cols), W = cols * PIC + 8, H = rows * (PIC + SIGN_H) + 8;
  const at = i => [8 + (i % cols) * PIC, Math.floor(i / cols) * (PIC + SIGN_H)];
  const map = canvasTex(W, H, g => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); // the bottom-left corner stays white
    rides.forEach((ride, i) => {
      const [x, y] = at(i);
      g.save(); g.beginPath(); g.rect(x, y, PIC, PIC); g.clip(); g.translate(x, y);
      if (ride.preview?.back) ride.preview.back(g, PIC, PIC);
      else { g.fillStyle = '#' + new Color(ride.color).getHexString(); g.fillRect(0, 0, PIC, PIC); }
      g.restore();
      g.fillStyle = '#4a1238'; g.fillRect(x, y + PIC, PIC, SIGN_H);
      g.fillStyle = '#ffe9ae'; g.textAlign = 'center'; g.textBaseline = 'middle';
      let px = 48; const name = ride.title.toUpperCase(), font = () => { g.font = `900 ${px}px "Arial Rounded MT Bold", "Trebuchet MS", sans-serif`; };
      font(); while (px > 16 && g.measureText(name).width > PIC - 24) { px--; font(); }
      g.fillText(name, x + PIC / 2, y + PIC + SIGN_H / 2 + 2);
    });
  });
  const uv = (i, dy, h) => { const [x, y] = at(i); return [(x + 1) / W, 1 - (y + dy + h - 1) / H, (PIC - 2) / W, (h - 2) / H]; };
  return { map, picture: i => uv(i, 0, PIC), sign: i => uv(i, PIC, SIGN_H) };
}

function booth(color, pic, sign) {
  const parts = [], add = (g, col, x, y, z, o) => parts.push(paint(g, col, o).translate(x, y, z));
  const dark = new Color(color).multiplyScalar(.55).getHex();
  add(new PlaneGeometry(.88, .88), 0xffffff, 0, HOLE.y, .01, { lit: false, uv: pic });
  // the front, with its round window
  const face = new Shape();
  face.moveTo(-.44, COUNTER); face.lineTo(.44, COUNTER); face.lineTo(.44, .46); face.lineTo(-.44, .46); face.closePath();
  const hole = new Path(); hole.absarc(0, HOLE.y, HOLE.r, 0, Math.PI * 2, true); face.holes.push(hole);
  add(new ExtrudeGeometry(face, { depth: .03, bevelEnabled: false, curveSegments: 20 }), CREAM, 0, 0, FRONT - .03);
  for (const x of [-.44, .44]) { add(new BoxGeometry(.02, .88, FRONT), color, x, .02, FRONT / 2); add(new CylinderGeometry(.022, .022, .98, 8), 0xffc83d, x * 1.02, .0, FRONT + .12); }
  // the counter, striped
  add(new BoxGeometry(.98, .045, FRONT + .17), 0xffc83d, 0, COUNTER, (FRONT + .17) / 2);
  for (let i = 0; i < 7; i++) add(new BoxGeometry(.135, .17, FRONT + .1), i % 2 ? CREAM : color, (i - 3) * .135, COUNTER - .105, (FRONT + .1) / 2);
  // the awning: sloping stripes with round ends
  for (let i = 0; i < 8; i++) {
    const x = (i - 3.5) * .125, col = i % 2 ? CREAM : color;
    parts.push(paint(new BoxGeometry(.125, .012, .16).rotateX(.5), col).translate(x, .405, FRONT + .07));
    add(new CylinderGeometry(.0625, .0625, .012, 14, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2), i % 2 ? 0xe9d6b2 : dark, x, .368, FRONT + .14);
  }
  // its name, on a board above
  add(new BoxGeometry(.86, .19, .03), 0xffc83d, 0, .535, FRONT + .03);
  add(new PlaneGeometry(.82, .15), 0xffffff, 0, .535, FRONT + .047, { lit: false, uv: sign });
  return merge(parts);
}

// Bulbs round a booth's window and on its name board, in units of s.
const BULBS = [
  ...Array.from({ length: 14 }, (_, k) => { const a = k / 14 * Math.PI * 2; return [Math.sin(a) * (HOLE.r + .035), HOLE.y + Math.cos(a) * (HOLE.r + .035), FRONT + .012]; }).filter(p => p[1] < .24),
  ...[-.4, .4].flatMap(x => [.46, .61].map(y => [x, y, FRONT + .055])),
];

export function stalls(group, rides, { s, stalls: spots }, glassZ) {
  const art = atlas(rides), material = new MeshBasicMaterial({ map: art.map, vertexColors: true, toneMapped: false });
  const list = rides.map((ride, i) => {
    const root = new Group(), { x, y } = spots[i];
    root.name = ride.id; root.position.set(x, y, glassZ);
    root.add(new Mesh(booth(ride.color, art.picture(i), art.sign(i)), material));
    const toy = new Group(); toy.position.set(0, HOLE.y, IN); root.add(toy);
    let live = null;
    try { live = ride.preview?.build?.(toy, { r: HOLE.r * .88, depth: .25 }); } catch (error) { console.warn(`Carnival: no preview for ${ride.id}`, error); }
    if (!live) {
      const pic = new Mesh(new CircleGeometry(HOLE.r * .85, 32), new MeshBasicMaterial({ map: canvasTex(256, 256, (g, w, h) => ride.icon(g, w, h)), transparent: true, depthWrite: false, toneMapped: false }));
      pic.position.z = .15; toy.add(pic);
    }
    group.add(root);
    return { ride, x, y, root, toy, live, k: 0, near: 0, hop: 0 };
  });
  const lamps = list.flatMap((st, i) => BULBS.map(([bx, by, bz]) => ({ x: st.x + bx * s, y: st.y + by * s, z: glassZ + bz * s, r: .013 * s, stall: i })));
  return {
    list, lamps,
    // k: how far each stall has popped up; near: a hand is reaching for it
    update(dt, t) {
      for (const st of list) {
        st.hop = Math.max(0, st.hop - dt * 1.4);
        const jump = Math.abs(Math.sin(st.hop * Math.PI * 2)) * st.hop;
        st.root.scale.set(s, s * Math.max(.001, st.k), s * Math.max(.001, st.k));
        st.toy.position.z = IN + .12 * st.near; // leans out over the counter
        st.toy.position.y = HOLE.y + .05 * jump + .02 * st.near * Math.abs(Math.sin(t * 6));
        st.toy.scale.setScalar(1 + .1 * st.near);
        st.live?.update(dt, t);
      }
    },
  };
}
