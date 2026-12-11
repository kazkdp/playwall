// Sky Rescue (Flumpkin Sky Rescue): light metadata & live portal preview loaded at startup.
// The game itself (game.js and its modules) loads lazily when the portal opens.
import { Mesh, SphereGeometry, Group } from '@iwsdk/core';
import { toy, sky } from '../preview-kit.js';

export default {
  id: 'sky-rescue',
  title: 'Sky Rescue',
  color: 0x38bdf8,
  order: 150,
  icon(g, w, h) {
    // Vibrant sky gradient + sunlit meadow below
    sky(g, w, h * 0.74, '#2f9bff', '#b8ecff');
    g.fillStyle = '#52b862';
    g.beginPath();
    g.ellipse(w * 0.5, h * 0.92, w * 0.68, h * 0.32, 0, 0, Math.PI * 2);
    g.fill();

    // Taut balloon strings
    g.strokeStyle = 'rgba(255,255,255,0.85)';
    g.lineWidth = Math.max(1.5, w * 0.015);
    const bPts = [
      [0.34, 0.28, '#ff4d6d'],
      [0.50, 0.20, '#ffd43b'],
      [0.66, 0.28, '#51cf66'],
      [0.42, 0.34, '#b197fc'],
      [0.58, 0.34, '#38bdf8'],
    ];
    for (const [bx, by] of bPts) {
      g.beginPath();
      g.moveTo(w * 0.5, h * 0.62);
      g.lineTo(w * bx, h * by);
      g.stroke();
    }

    // Colorful glossy balloon bouquet
    for (const [bx, by, col] of bPts) {
      g.fillStyle = col;
      g.beginPath();
      g.ellipse(w * bx, h * by, w * 0.09, h * 0.11, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.5)';
      g.beginPath();
      g.arc(w * (bx - 0.03), h * (by - 0.035), w * 0.025, 0, Math.PI * 2);
      g.fill();
    }

    // Cute hanging Flumpkin with wide O O eyes
    g.fillStyle = '#251a38';
    g.beginPath();
    g.arc(w * 0.5, h * 0.68, w * 0.13, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#ff77b7';
    g.lineWidth = Math.max(2, w * 0.025);
    g.stroke();

    for (const s of [-1, 1]) {
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(w * (0.5 + s * 0.048), h * 0.67, w * 0.036, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#140c24';
      g.beginPath();
      g.arc(w * (0.5 + s * 0.048), h * 0.67, w * 0.014, 0, Math.PI * 2);
      g.fill();
    }
  },
  preview: {
    back(g, w, h) {
      sky(g, w, h, '#2f9bff', '#c4f0ff');
      g.fillStyle = '#52b862';
      g.fillRect(0, h * 0.74, w, h * 0.26);
      g.fillStyle = 'rgba(255,255,255,0.85)';
      for (const [x, y, s] of [[0.24, 0.22, 1.0], [0.72, 0.18, 1.2], [0.55, 0.34, 0.8]]) {
        g.beginPath();
        g.ellipse(w * x, h * y, w * 0.09 * s, h * 0.04 * s, 0, 0, Math.PI * 2);
        g.fill();
      }
    },
    build(group, { r, depth }) {
      const rig = new Group();
      const bGeo = new SphereGeometry(r * 0.13, 10, 8);
      const cols = [0xff4d6d, 0xffd43b, 0x51cf66, 0xb197fc];
      cols.forEach((c, i) => {
        const a = (i / cols.length) * Math.PI * 2;
        const m = new Mesh(bGeo, toy(c, 0.3));
        m.position.set(Math.cos(a) * r * 0.12, r * 0.22 + (i % 2) * r * 0.07, Math.sin(a) * r * 0.06);
        m.scale.set(0.9, 1.15, 0.9);
        rig.add(m);
      });
      const fluff = new Mesh(new SphereGeometry(r * 0.14, 10, 8), toy(0xff77b7, 0.6));
      fluff.position.set(0, -r * 0.14, 0);
      rig.add(fluff);
      rig.position.set(0, 0, depth * 0.42);
      group.add(rig);

      return {
        update(_dt, t) {
          rig.position.x = Math.sin(t * 0.9) * r * 0.22;
          rig.position.y = Math.sin(t * 1.6) * r * 0.14;
          rig.rotation.z = Math.sin(t * 1.4) * 0.15;
        },
      };
    },
  },
  load: () => import('./game.js'),
};
