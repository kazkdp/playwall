// Beat Flow: what the wall shows before the game opens (loaded at startup).
// The game itself is in game.js and only loads when its portal opens.
import { Mesh, SphereGeometry, MeshBasicMaterial } from '@iwsdk/core';
import { toy, sky, stars } from '../preview-kit.js';

export default {
  id: 'beatflow', title: 'Beat Flow', color: 0xb04dff, order: 120,
  icon(g, w, h) {
    // two silk ribbons (cyan and magenta) sweeping past a gold beat ball
    g.lineCap = 'round';
    for (const [c, y0, s] of [['#00f0ff', 0.7, 1], ['#ff2bd6', 0.3, -1]]) {
      for (const [lw, a] of [[w * 0.12, 0.25], [w * 0.05, 1]]) {
        g.strokeStyle = c; g.globalAlpha = a; g.lineWidth = lw;
        g.beginPath(); g.moveTo(w * 0.08, h * y0);
        g.bezierCurveTo(w * 0.35, h * (y0 - s * 0.55), w * 0.65, h * (y0 + s * 0.45), w * 0.92, h * (y0 - s * 0.1)); g.stroke();
      }
    }
    g.globalAlpha = 1;
    const gr = g.createRadialGradient(w * 0.5, h * 0.5, 2, w * 0.5, h * 0.5, w * 0.16);
    gr.addColorStop(0, '#fff6c8'); gr.addColorStop(0.6, '#ffc830'); gr.addColorStop(1, '#c97a00');
    g.fillStyle = gr; g.beginPath(); g.arc(w * 0.5, h * 0.5, w * 0.14, 0, 7); g.fill();
  },
  preview: {
    back(g, w, h) {
      sky(g, w, h, '#1d1450', '#05040f');
      stars(g, w, h, 40);
      g.strokeStyle = 'rgba(176,77,255,.5)'; g.lineWidth = 6;
      for (let i = 0; i < 24; i++) {
        const a = i / 24 * Math.PI * 2, r0 = Math.min(w, h) * 0.22, r1 = r0 + Math.min(w, h) * (0.04 + 0.06 * ((i * 7) % 5) / 5);
        g.beginPath(); g.moveTo(w / 2 + Math.cos(a) * r0, h / 2 + Math.sin(a) * r0); g.lineTo(w / 2 + Math.cos(a) * r1, h / 2 + Math.sin(a) * r1); g.stroke();
      }
    },
    build(group, { r, depth }) {
      // a cyan and a magenta orb dancing a figure-eight round a gold ball that beats at 112 BPM
      const ball = new Mesh(new SphereGeometry(r * 0.16, 20, 14), toy(0xffc830, 0.3));
      ball.position.z = depth * 0.5; group.add(ball);
      const orbs = [0x00f0ff, 0xff2bd6].map(c => { const m = new Mesh(new SphereGeometry(r * 0.07, 14, 10), new MeshBasicMaterial({ color: c })); group.add(m); return m; });
      return {
        update(dt, t) {
          const beat = (t * 112 / 60) % 1;
          ball.scale.setScalar(1 + 0.15 * Math.max(0, 1 - beat * 4));
          orbs.forEach((m, i) => {
            const a = t * 1.6 + i * Math.PI;
            m.position.set(Math.sin(a) * r * 0.55, Math.sin(a * 2) * r * 0.25, depth * 0.6);
          });
        },
      };
    },
  },
  load: () => import('./game.js'),
};
