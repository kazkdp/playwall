// Throw!: what the wall shows before the game is opened (loaded at startup).
// The game itself is in game.js and is only loaded when its portal opens.
import { Mesh, SphereGeometry } from '@iwsdk/core';
import { toy, wrap, sky } from '../preview-kit.js';

export default {
  id: 'throw', title: 'Throw!', color: 0xff3d00, tool: 'ball', order: 60,
  // what slips out of this world into the room (see src/play/leaks.js)
  leak: ['paper'],
  icon(g, w, h) {
    // a paper crane with a splash of paint, and a ball
    g.fillStyle = '#ff3d00'; g.beginPath(); g.arc(w * .62, h * .42, w * .2, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff4e2';
    g.beginPath(); g.moveTo(w * .2, h * .5); g.lineTo(w * .5, h * .58); g.lineTo(w * .8, h * .5); g.lineTo(w * .5, h * .2); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(w * .75, h * .52); g.lineTo(w * .88, h * .26); g.lineTo(w * .82, h * .55); g.fill();
    g.fillStyle = '#00e5ff'; g.beginPath(); g.arc(w * .26, h * .78, w * .09, 0, Math.PI * 2); g.fill();
  },
  preview: {
    back(g, w, h) {
      sky(g, w, h, '#1b2b5c', '#0a1030');
      const cx = w / 2, cy = h / 2;
      // a paper crane with a splash of paint on it (Throw! round 2: origami targets)
      const poly = (pts, col) => { g.fillStyle = col; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(cx + x, cy + y) : g.moveTo(cx + x, cy + y)); g.closePath(); g.fill(); };
      poly([[-60, 10], [0, 26], [0, -14]], '#fff4e2'); poly([[0, 26], [60, 10], [0, -14]], '#efe2cc');
      poly([[-10, -6], [24, -6], [-4, -70]], '#ffe9d0'); poly([[40, 6], [52, 12], [78, -50]], '#fff4e2'); poly([[-40, 6], [-52, 12], [-80, -46]], '#efe2cc');
      g.fillStyle = '#ff3d7a'; for (const [x, y, r] of [[8, 6, 16], [22, 0, 7], [-6, 16, 6], [16, 20, 5], [-2, -6, 5]]) { g.beginPath(); g.arc(cx + x, cy + y, r, 0, 7); g.fill(); }
    },
    build(group, { r, depth }) {
      const ball = new Mesh(new SphereGeometry(r * .12, 16, 12), toy(0xff7a1a, .45)); group.add(ball);
      return { update(dt, t) {
        const k = wrap(t / 1.8, 0, 1), f = Math.min(1, k / .6);
        ball.position.set(r * .35 * (1 - f), -r * .45 * (1 - f) + Math.sin(f * Math.PI) * r * .3, depth * (1 - f) + r * .12);
        ball.scale.setScalar(k > .6 ? Math.max(.001, 1 - (k - .6) * 2.5) : Math.min(1, k * 10));
      } };
    },
  },
  load: () => import('./game.js'),
};
