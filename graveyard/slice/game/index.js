// Fruit Slice: what the wall shows before the game opens (loaded at startup).
// The game itself is in game.js and only loads when its portal opens.
import { Group, Mesh, SphereGeometry } from '@iwsdk/core';
import { toy, sky } from '../preview-kit.js';

export default {
  id: 'slice', title: 'Fruit Slice', color: 0xff2448, order: 115,
  icon(g, w, h) {
    // a watermelon slice with a cyan slash through it
    const cx = w * 0.5, cy = h * 0.42, r = w * 0.34;
    g.fillStyle = '#2f8a32'; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI); g.fill();
    g.fillStyle = '#c9f2a4'; g.beginPath(); g.arc(cx, cy, r * 0.86, 0, Math.PI); g.fill();
    g.fillStyle = '#ff2448'; g.beginPath(); g.arc(cx, cy, r * 0.78, 0, Math.PI); g.fill();
    g.fillStyle = '#1a0d10';
    for (const a of [0.5, 1.1, 1.7, 2.4]) { g.beginPath(); g.ellipse(cx + Math.cos(a) * r * 0.5, cy + Math.sin(a) * r * 0.5, w * 0.018, w * 0.03, a, 0, 7); g.fill(); }
    g.strokeStyle = '#00f0ff'; g.lineCap = 'round'; g.lineWidth = w * 0.05;
    g.beginPath(); g.moveTo(w * 0.12, h * 0.86); g.lineTo(w * 0.88, h * 0.16); g.stroke();
    g.strokeStyle = '#ffffff'; g.lineWidth = w * 0.018;
    g.beginPath(); g.moveTo(w * 0.16, h * 0.82); g.lineTo(w * 0.84, h * 0.2); g.stroke();
  },
  preview: {
    back(g, w, h) {
      sky(g, w, h, '#2a1a18', '#0e0908');
      g.strokeStyle = 'rgba(255,208,0,.35)'; g.lineWidth = 10; g.lineCap = 'round';
      g.beginPath(); g.moveTo(w * 0.15, h * 0.75); g.quadraticCurveTo(w * 0.5, h * 0.35, w * 0.85, h * 0.3); g.stroke();
    },
    build(group, { r, depth }) {
      // a melon that rises, splits in two and falls, over and over
      const halves = [0, 1].map(i => {
        const g = new Group();
        const rind = new Mesh(new SphereGeometry(r * 0.22, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), toy(0x2f8a32, 0.5));
        const flesh = new Mesh(new SphereGeometry(r * 0.2, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), toy(0xff2448, 0.4));
        flesh.scale.y = 0.02;
        g.add(rind, flesh);
        if (i) g.rotation.x = Math.PI;
        group.add(g);
        return g;
      });
      return {
        update(dt, t) {
          const k = (t % 2.4) / 2.4, y = -r * 0.55 + Math.sin(Math.min(1, k / 0.55) * Math.PI / 2) * r * 0.75;
          const sp = k > 0.55 ? (k - 0.55) / 0.45 : 0;
          halves.forEach((g, i) => {
            const s = i ? -1 : 1;
            g.position.set(s * sp * r * 0.45, y - sp * sp * r * 0.9 + s * sp * r * 0.05, depth * 0.55);
            g.rotation.z = s * sp * 1.4;
            g.scale.setScalar(sp > 0.85 ? Math.max(0.01, (1 - sp) / 0.15) : 1);
          });
        },
      };
    },
  },
  load: () => import('./game.js'),
};
