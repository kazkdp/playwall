// The sketchbook wall for Throw! (Kas, 2026-12-05 15:36: "Both: book, then
// portal"). The wall is an open sketchbook. For a lone toy (a plane, a pair of
// cranes) a pencil quickly draws it on the page, a wash of paper colour fills
// it, the drawing pops up off the page like a pop-up book and the folded toy
// flies out of it (flyers.js takes over). The pencil leaves a faint sketch on
// the page. Big waves (formations) rip a swirling portal open in the page
// instead (tear.js, `portal`). A toy that flies home lands on the page and
// turns back into a drawing that fades.
// Coordinates: the wall frame (x right, y up, z out), metres. Drawings live in
// `parent` (the unclipped group) just in front of the page, because the pop-up
// leans out of the wall.
import {
  Group, Mesh, PlaneGeometry, CylinderGeometry, ConeGeometry, MeshBasicMaterial, MeshStandardMaterial,
  CanvasTexture, SRGBColorSpace, DoubleSide, Color,
} from '@iwsdk/core';
import { rand, clamp01, easeOutBack, sfx } from '../kit.js';

// outlines in units of the toy's half size (x right = forward, y up); the
// first line of each is its body, closed, and gets the colour wash
const SKETCH = {
  plane: [
    [[-1, .3], [1, 0], [-1, -.1], [-.72, .1], [-1, .3]],
    [[-.72, .1], [1, 0]],
    [[-.6, -.02], [-.8, -.42], [.35, -.04]],
  ],
  crane: [
    [[-.38, 0], [0, .3], [.38, 0], [0, -.26], [-.38, 0]],
    [[.28, .06], [.74, .72], [.96, .56]],
    [[-.28, .06], [-.86, .66]],
    [[-.14, .2], [.08, 1], [.22, .18]],
  ],
  fish: [
    [[.92, 0], [.1, .46], [-.45, 0], [.1, -.46], [.92, 0]],
    [[-.45, 0], [-.95, .42], [-.8, 0], [-.95, -.42], [-.45, 0]],
    [[.52, .1], [.58, .16], [.64, .1], [.58, .04], [.52, .1]],
  ],
  butterfly: [
    [[0, .05], [-.9, .72], [-.72, -.02], [0, -.02], [-.6, -.62], [-.12, -.56], [0, -.1], [.12, -.56], [.6, -.62], [0, -.02], [.72, -.02], [.9, .72], [0, .05]],
    [[0, .38], [0, -.42]],
  ],
};
const SIZE = .085;              // half size of a drawing (m)
const DRAW_T = .55, WASH_T = .14, POP_T = .32;
export const DRAW_DELAY = .12 + DRAW_T + WASH_T + POP_T * .5;   // pen in, draw, wash, half the pop: the toy leaves
const GRAPHITE = 'rgba(52,48,62,0.92)';
const CPX = 192;                // drawing canvas size

// page: {ctx, tex, PX, PY, PW, PH} the wall's canvas, for the faint sketch the pencil leaves
export function createBook(parent, page) {
  const group = new Group(); parent.add(group);
  // the pencil: yellow hex body, wood cone, graphite tip, silver band, pink eraser; built tip down at the origin
  const pencilParts = [
    [new CylinderGeometry(.0055, .0055, .1, 6), new MeshStandardMaterial({ color: 0xffc928, roughness: .55, flatShading: true }), .02 + .05],
    [new ConeGeometry(.0055, .018, 6), new MeshStandardMaterial({ color: 0xe9c79a, roughness: .9, flatShading: true }), .009],
    [new ConeGeometry(.0022, .007, 6), new MeshStandardMaterial({ color: 0x2c2a33, roughness: .4 }), .0035],
    [new CylinderGeometry(.0058, .0058, .008, 10), new MeshStandardMaterial({ color: 0xc9ccd6, metalness: .7, roughness: .3 }), .124],
    [new CylinderGeometry(.0055, .0055, .01, 10), new MeshStandardMaterial({ color: 0xff8fa8, roughness: .8 }), .133],
  ];
  pencilParts[1][0].rotateX(Math.PI); pencilParts[2][0].rotateX(Math.PI);
  function pencil() {
    const root = new Group(), lean = new Group(); root.add(lean);
    for (const [g, m, y] of pencilParts) { const p = new Mesh(g, m); p.position.y = y; lean.add(p); }
    lean.rotation.set(.75, 0, -.45);          // top leans out towards the player and to the right, like a hand holding it
    group.add(root);
    return root;
  }
  const items = [];
  const k = page.PX / page.PW;
  const toPx = (x, y) => [(x / page.PW + .5) * page.PX, (.5 - y / page.PH) * page.PY];

  // stroke a sketch onto a 2D context; f (0..1) how much of the line is drawn; returns the pen's point
  function stroke(g, lines, f, map, len) {
    let left = f * len, pen = null;
    g.strokeStyle = GRAPHITE; g.lineCap = g.lineJoin = 'round';
    for (const L of lines) {
      if (left <= 0) break;
      g.beginPath(); g.moveTo(...map(L[0])); pen = L[0];
      for (let i = 1; i < L.length && left > 0; i++) {
        const [ax, ay] = L[i - 1], [bx, by] = L[i], d = Math.hypot(bx - ax, by - ay);
        const u = Math.min(1, left / d); left -= d;
        pen = [ax + (bx - ax) * u, ay + (by - ay) * u];
        g.lineTo(...map(pen));
      }
      g.stroke();
    }
    return pen;
  }
  const lengthOf = lines => lines.reduce((a, L) => a + L.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - L[i][0], p[1] - L[i][1]), 0), 0);

  // a drawing: a canvas on a plane hinged at its bottom edge (the pop-up)
  function sheet(x, y, kind, paper, flip) {
    const c = document.createElement('canvas'); c.width = c.height = CPX;
    const tex = new CanvasTexture(c); tex.colorSpace = SRGBColorSpace;
    const mat = new MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: DoubleSide, toneMapped: false });
    const hinge = new Group(); hinge.position.set(x, y - SIZE * 1.1, .003); group.add(hinge);
    const m = new Mesh(new PlaneGeometry(SIZE * 2.2, SIZE * 2.2), mat); m.position.y = SIZE * 1.1; m.renderOrder = 4; hinge.add(m);
    const lines = SKETCH[kind] ?? SKETCH.plane;
    const s = CPX / 2.2;
    const map = ([u, v]) => [CPX / 2 + u * s * flip, CPX / 2 - v * s];
    return { c, g: c.getContext('2d'), tex, mat, hinge, m, lines, map, len: lengthOf(lines), paper: '#' + new Color(paper).getHexString(), flip, x, y, kind };
  }
  function paintSheet(S, f, wash) {
    const g = S.g; g.clearRect(0, 0, CPX, CPX);
    if (wash > 0) {
      g.globalAlpha = .6 * wash; g.fillStyle = S.paper;
      g.beginPath(); S.lines[0].forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...S.map(p))); g.closePath(); g.fill();
      g.globalAlpha = 1;
    }
    g.lineWidth = 3.2;
    const pen = stroke(g, S.lines, f, S.map, S.len);
    S.tex.needsUpdate = true;
    return pen;
  }
  // the faint sketch left on the page
  function ghost(S) {
    const g = page.ctx; g.save(); g.globalAlpha = .16; g.lineWidth = 1.6;
    const map = ([u, v]) => toPx(S.x + u * SIZE * S.flip, S.y + v * SIZE);
    stroke(g, S.lines, 1, map, S.len); g.restore();
    page.tex.needsUpdate = true;
  }

  // draw a toy at (x, y) and pop it up; the toy should leave the page after DRAW_DELAY
  function draw(x, y, kind, paper, flip = 1) {
    const S = sheet(x, y, kind, paper, flip);
    const pen = pencil(); pen.position.set(x, y + .2, .12); pen.scale.setScalar(.001);
    items.push({ type: 'draw', S, pen, t: rand(-.05, 0), scratch: 0 });
    return DRAW_DELAY;
  }
  // a toy flew home: it lands on the page as a drawing and fades
  function land(x, y, kind, paper, flip = 1) {
    const S = sheet(x, y, kind, paper, flip);
    paintSheet(S, 1, 1);
    items.push({ type: 'land', S, t: 0 });
    sfx.noise({ type: 'bandpass', f: 2400, f2: 900, q: 1.2, a: .004, d: .12, peak: .06 });
  }
  function remove(it) {
    const i = items.indexOf(it); if (i >= 0) items.splice(i, 1);
    it.S.hinge.removeFromParent(); it.S.m.geometry.dispose(); it.S.mat.dispose(); it.S.tex.dispose();
    if (it.pen) it.pen.removeFromParent();
  }

  function update(dt) {
    for (const it of items.slice()) {
      it.t += dt;
      const S = it.S, t = it.t;
      if (it.type === 'land') {
        S.mat.opacity = 1 - clamp01((t - .25) / .6);
        S.hinge.rotation.x = Math.max(0, .5 - t * 3);      // settles flat
        if (t > .9) { ghost(S); remove(it); }
        continue;
      }
      // the pencil drops in, draws, washes, flies off
      const tIn = .12;
      if (t < tIn) {
        const e = easeOutBack(clamp01(t / tIn));
        it.pen.scale.setScalar(Math.max(.001, e)); it.pen.position.z = .12 - .115 * e;
        const [px, py] = S.map(S.lines[0][0]);
        it.pen.position.x = S.x + (px / CPX * 2.2 - 1.1) * SIZE; it.pen.position.y = S.y + (1.1 - py / CPX * 2.2) * SIZE;
        continue;
      }
      const f = clamp01((t - tIn) / DRAW_T), wash = clamp01((t - tIn - DRAW_T) / WASH_T);
      const popT = t - tIn - DRAW_T - WASH_T;
      if (popT < 0) {
        const pen = paintSheet(S, f, wash);
        if (pen) {
          const [px, py] = S.map(pen);
          it.pen.position.set(S.x + (px / CPX * 2.2 - 1.1) * SIZE, S.y + (1.1 - py / CPX * 2.2) * SIZE, .005 + Math.sin(t * 60) * .0008);
        }
        // scratchy pencil sound in short bursts
        it.scratch -= dt;
        if (f < 1 && it.scratch <= 0) { it.scratch = .09; sfx.noise({ type: 'bandpass', f: rand(3800, 5200), q: 2.5, a: .004, d: .07, peak: .045 }); }
      } else {
        if (!it.popped) {
          it.popped = true; paintSheet(S, 1, 1); ghost(S);
          // a paper flick
          sfx.noise({ type: 'bandpass', f: 1500, f2: 4200, q: 1.3, a: .003, d: .09, peak: .12 });
          sfx.tone({ type: 'triangle', f: 880, f2: 1320, a: .004, d: .12, peak: .05 });
        }
        // the pencil lifts away; the drawing pops up towards the room and fades as the toy leaves it
        it.pen.position.z += dt * .5; it.pen.position.y += dt * .4;
        it.pen.scale.setScalar(Math.max(.001, 1 - popT / .2));
        const k2 = clamp01(popT / POP_T);
        S.hinge.rotation.x = easeOutBack(k2) * 1.25;
        S.mat.opacity = 1 - clamp01((popT - POP_T * .4) / .3);
        if (popT > POP_T + .35) remove(it);
      }
    }
  }
  function clear() { for (const it of items.slice()) remove(it); }
  function dispose() {
    clear(); group.removeFromParent();
    for (const [g, m] of pencilParts) { g.dispose(); m.dispose(); }
  }
  return { draw, land, update, clear, dispose, get items() { return items; }, SIZE, k };
}
