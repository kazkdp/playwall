// Beat Flow: what the wall shows before the game opens (loaded at startup).
// The game itself is in game.js and only loads when its portal opens.
import { Mesh, SphereGeometry, TorusGeometry, MeshBasicMaterial } from '@iwsdk/core';
import { toy, sky, stars } from '../preview-kit.js';

export default {
  id: 'beatflow', title: 'Beat Flow', color: 0xb04dff, order: 120,
  icon(g, w, h) {
    // Two glowing silk ribbons (cyan and magenta) sweeping past a radiant golden beat orb
    g.lineCap = 'round';
    for (const [c, y0, s] of [['#00f0ff', 0.7, 1], ['#ff2bd6', 0.3, -1]]) {
      for (const [lw, a] of [[w * 0.12, 0.25], [w * 0.05, 1]]) {
        g.strokeStyle = c; g.globalAlpha = a; g.lineWidth = lw;
        g.beginPath(); g.moveTo(w * 0.08, h * y0);
        g.bezierCurveTo(w * 0.35, h * (y0 - s * 0.55), w * 0.65, h * (y0 + s * 0.45), w * 0.92, h * (y0 - s * 0.1)); g.stroke();
      }
    }
    g.globalAlpha = 1;
    // Delicate golden halo around the center beat orb
    g.strokeStyle = 'rgba(255,226,120,0.85)'; g.lineWidth = Math.max(2, w * 0.025);
    g.beginPath(); g.arc(w * 0.5, h * 0.5, w * 0.20, 0, Math.PI * 2); g.stroke();
    const gr = g.createRadialGradient(w * 0.47, h * 0.46, 2, w * 0.5, h * 0.5, w * 0.15);
    gr.addColorStop(0, '#fff9d8'); gr.addColorStop(0.55, '#ffd040'); gr.addColorStop(1, '#c97800');
    g.fillStyle = gr; g.beginPath(); g.arc(w * 0.5, h * 0.5, w * 0.14, 0, Math.PI * 2); g.fill();
  },
  preview: {
    back(g, w, h) {
      sky(g, w, h, '#0e1538', '#040612');
      stars(g, w, h, 48);
      // Clean thin architectural horizon Sound Halo ring + crisp radial ticks
      const cx = w / 2, cy = h / 2, r0 = Math.min(w, h) * 0.24;
      g.strokeStyle = 'rgba(138,123,255,0.65)'; g.lineWidth = 3;
      g.beginPath(); g.arc(cx, cy, r0, 0, Math.PI * 2); g.stroke();
      g.lineCap = 'round';
      for (let i = 0; i < 32; i++) {
        const a = (i / 32) * Math.PI * 2;
        const k = 0.03 + 0.055 * (0.5 + 0.5 * Math.sin(i * 1.9));
        const r1 = r0 + Math.min(w, h) * k;
        g.strokeStyle = i % 2 === 0 ? 'rgba(0,240,255,0.52)' : 'rgba(255,43,214,0.44)';
        g.lineWidth = 4;
        g.beginPath();
        g.moveTo(cx + Math.cos(a) * (r0 + 4), cy + Math.sin(a) * (r0 + 4));
        g.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        g.stroke();
      }
    },
    build(group, { r, depth }) {
      // Radiant Gold Beat Orb + single slender golden halo + glossy Cyan & Magenta orbs with flowing silk trails!
      const ball = new Mesh(new SphereGeometry(r * 0.155, 22, 16), toy(0xffd23f, 0.18));
      ball.position.z = depth * 0.5;
      group.add(ball);

      const halo = new Mesh(
        new TorusGeometry(r * 0.21, r * 0.009, 10, 40),
        new MeshBasicMaterial({ color: 0xffe68a, transparent: true, opacity: 0.85 }),
      );
      halo.position.z = depth * 0.5;
      group.add(halo);

      const orbGeo = new SphereGeometry(r * 0.072, 18, 14);
      const trailGeo = new SphereGeometry(r * 0.044, 10, 8);
      const TRAIL = 5;
      const dancers = [0x00f0ff, 0xff2bd6].map((c, idx) => {
        const head = new Mesh(orbGeo, toy(c, 0.16));
        group.add(head);
        const beads = [];
        for (let k = 0; k < TRAIL; k++) {
          const frac = 1 - (k + 1) / (TRAIL + 1);
          const b = new Mesh(trailGeo, new MeshBasicMaterial({ color: c, transparent: true, opacity: frac * 0.65 }));
          b.scale.setScalar(frac);
          group.add(b);
          beads.push(b);
        }
        return { head, beads, phase: idx * Math.PI };
      });

      return {
        update(dt, t) {
          const beat = (t * 112 / 60) % 1;
          const kick = Math.max(0, 1 - beat * 4);
          ball.scale.setScalar(1 + 0.14 * kick);
          halo.scale.setScalar(1.06 - 0.06 * kick);
          halo.rotation.set(0.32, Math.sin(t * 1.4) * 0.25, t * 0.9);
          for (const d of dancers) {
            const a = t * 1.7 + d.phase;
            d.head.position.set(Math.sin(a) * r * 0.54, Math.sin(a * 2) * r * 0.24, depth * 0.62 + Math.cos(a) * r * 0.08);
            for (let k = 0; k < d.beads.length; k++) {
              const ta = a - (k + 1) * 0.15;
              d.beads[k].position.set(Math.sin(ta) * r * 0.54, Math.sin(ta * 2) * r * 0.24, depth * 0.62 + Math.cos(ta) * r * 0.08);
            }
          }
        },
      };
    },
  },
  load: () => import('./game.js'),
};
