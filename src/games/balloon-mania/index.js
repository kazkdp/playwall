import { Mesh, SphereGeometry, CylinderGeometry } from '@iwsdk/core';
import { toy, sky, wrap } from '../preview-kit.js';
const colors = ['#00ceff', '#ffbd19', '#ff325c', '#07db95', '#a873ff'];
function back(g, w, h) {
  sky(g, w, h, '#342391', '#08cde0');
}
export default {
  id: 'balloon-mania',
  title: 'Balloon Mania',
  color: 0xff4769,
  order: 15,
  icon(g, w, h) {
    back(g, w, h);
    for (const [i, x, y] of [
      [0, 0.28, 0.47],
      [1, 0.71, 0.39],
      [2, 0.49, 0.57],
    ]) {
      g.save();
      g.translate(w * x, h * y);
      g.scale(w, h);
      g.strokeStyle = 'white';
      g.lineWidth = 0.008;
      g.beginPath();
      g.moveTo(0, 0.2);
      g.quadraticCurveTo(-0.08, 0.36, 0.04, 0.53);
      g.stroke();
      const rubber = g.createRadialGradient(-0.07, -0.08, 0.01, 0, 0, 0.245);
      rubber.addColorStop(0, colors[i]);
      rubber.addColorStop(0.65, colors[i]);
      rubber.addColorStop(1, colors[i] + 'aa');
      g.fillStyle = rubber;
      g.beginPath();
      g.ellipse(0, 0, 0.2, 0.235, 0, 0, Math.PI * 2);
      g.fill();
      g.fillRect(-0.018, 0.22, 0.036, 0.04);
      g.restore();
    }
  },
  preview: {
    back,
    build(group, { r, depth }) {
      const sphere = new SphereGeometry(r * 0.205, 16, 12),
        knot = new CylinderGeometry(0.01 * r, 0.035 * r, 0.06 * r, 8);
      const items = colors.map((c) => {
        const m = new Mesh(sphere, toy(c, 0.37)),
          tie = new Mesh(knot, m.material);
        m.scale.y = 1.1;
        tie.position.y = -r * 0.21;
        m.add(tie);
        group.add(m);
        return m;
      });
      return {
        update(dt, t) {
          items.forEach((m, i) => {
            const y = wrap(i * 0.71 + t * 0.31, -1, 1);
            m.position.set(
              (0.51 * Math.sin(i * 2.3) + 0.08 * Math.sin(t + i)) * r,
              y * r,
              depth * (0.37 + i * 0.065),
            );
            m.scale.setScalar(Math.max(0.001, Math.min(1, (1 - Math.abs(y)) * 4)));
            m.scale.y *= 1.1;
          });
        },
      };
    },
  },
  load: () => import('./game.js'),
};
