// Balloon Pop: what the wall shows before the game is opened (loaded at startup).
// The game itself is in game.js and is only loaded when its portal opens.
import { Group, Mesh, SphereGeometry, CylinderGeometry } from '@iwsdk/core';
import { toy, wrap, sky } from '../preview-kit.js';

export default {
  id: 'balloons', title: 'Balloon Pop', color: 0xff5fb0, order: 10,
  // what slips out of this world into the room (see src/play/leaks.js)
  leak: ['hotair', 'paper'],
  icon(g, w, h) {
    g.fillStyle = '#ff5fb0'; g.beginPath(); g.ellipse(w * .5, h * .42, w * .2, h * .25, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(w * .43, h * .33, w * .05, h * .08, -.5, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = w * .02; g.beginPath(); g.moveTo(w * .5, h * .67); g.quadraticCurveTo(w * .46, h * .78, w * .52, h * .9); g.stroke();
  },
  preview: {
    back(g, w, h) {
      sky(g, w, h, '#6ec3f5', '#d8f1ff');
      g.fillStyle = 'rgba(255,255,255,.9)';
      for (const [x, y, s] of [[.3, .62, 1], [.72, .3, .8]]) { g.beginPath(); g.arc(w * x, h * y, 20 * s, 0, 7); g.arc(w * x + 22 * s, h * y - 8 * s, 24 * s, 0, 7); g.arc(w * x + 46 * s, h * y, 18 * s, 0, 7); g.fill(); }
    },
    build(group, { r, depth }) {
      const cols = [0xff5d73, 0xffc93c, 0x5ad17c, 0x6aa8ff, 0xc38bff];
      const items = cols.map((c, i) => {
        const g = new Group();
        const b = new Mesh(new SphereGeometry(r * .17, 20, 16), toy(c, .35)); b.scale.set(1, 1.18, .95);
        const knot = new Mesh(new SphereGeometry(r * .03, 8, 6), toy(c, .35)); knot.position.y = -r * .2;
        const str = new Mesh(new CylinderGeometry(.0012, .0012, r * .35, 4), toy(0xffffff)); str.position.y = -r * .38;
        g.add(b, knot, str); group.add(g);
        return { g, x: (i / (cols.length - 1) - .5) * r * 1.1, z: depth * (.25 + (i % 3) * .22), sp: r * (.22 + (i % 2) * .08), ph: i * .37 * r * 2 };
      });
      return { update(dt, t) {
        for (const it of items) {
          const y = wrap(it.ph + t * it.sp, -r * 1.1, r * 1.1);
          it.g.position.set(it.x + Math.sin(t * 1.3 + it.ph * 9) * r * .05, y, it.z);
          const k = Math.max(0, Math.min(1, (r * 1.05 - Math.abs(y)) / (r * .3))); it.g.scale.setScalar(Math.max(.001, k));
        }
      } };
    },
  },
  load: () => import('./game.js'),
};
