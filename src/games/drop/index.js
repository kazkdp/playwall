// Terrarium Drop: light metadata and the portal's live mini diorama, loaded
// at startup. The game itself is in game.js and loads when its portal opens.
// A wall game (no `room: true`): the botanical backdrop and the merge wheel
// fill the wall, and the crystal bowl stands in the room in front of it.
import { Group, Mesh, CylinderGeometry, SphereGeometry, TorusGeometry, MeshBasicMaterial } from '@iwsdk/core';
import { toy, sky, stars } from '../preview-kit.js';

const MINI = [0x3d4fd6, 0xe0203c, 0xffe03a, 0xff8a1c, 0xff9a8a, 0x1f9d4c, 0xff2d95];

export default {
  id: 'drop',
  title: 'Terrarium Drop',
  color: 0x5be3a0,
  order: 105,
  leak: ['fireflies', 'paper'],
  icon(g, w, h) {
    // a glass bowl with stacked fruit and one falling in
    const cx = w * 0.5, top = h * 0.36, bot = h * 0.86, bw = w * 0.31;
    g.fillStyle = 'rgba(190,240,255,0.16)';
    g.fillRect(cx - bw, top, bw * 2, bot - top);
    const balls = [[-0.55, 0.12, 0.16, '#1f9d4c'], [0.45, 0.13, 0.15, '#ff8a1c'], [0.0, 0.1, 0.11, '#ffe03a'], [-0.2, 0.34, 0.1, '#e0203c'], [0.38, 0.38, 0.09, '#3d4fd6']];
    for (const [x, y, r, c] of balls) {
      g.fillStyle = c; g.beginPath(); g.arc(cx + x * bw, bot - y * h - r * w * 0.3, r * w * 0.6, 0, Math.PI * 2); g.fill();
    }
    g.strokeStyle = '#c8f6ff'; g.lineWidth = w * 0.03;
    g.beginPath(); g.moveTo(cx - bw, top); g.lineTo(cx - bw, bot); g.lineTo(cx + bw, bot); g.lineTo(cx + bw, top); g.stroke();
    g.fillStyle = '#ff2d95'; g.beginPath(); g.arc(cx + w * 0.05, h * 0.18, w * 0.07, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(190,255,240,0.7)'; g.setLineDash([w * 0.02, w * 0.02]);
    g.beginPath(); g.moveTo(cx + w * 0.05, h * 0.26); g.lineTo(cx + w * 0.05, h * 0.5); g.stroke(); g.setLineDash([]);
  },
  preview: {
    back(g, w, h) {
      sky(g, w, h, '#14302a', '#081412');
      stars(g, w, h, 30);
    },
    build(group, { r, depth }) {
      const root = new Group(); root.position.set(0, -r * 0.2, depth * 0.45); group.add(root);
      const glass = new Mesh(new CylinderGeometry(r * 0.42, r * 0.42, r * 0.7, 24, 1, true), new MeshBasicMaterial({ color: 0xbff0ff, transparent: true, opacity: 0.18, depthWrite: false }));
      glass.position.y = r * 0.1; root.add(glass);
      const rim = new Mesh(new TorusGeometry(r * 0.42, r * 0.02, 6, 32), new MeshBasicMaterial({ color: 0x9fe8ff }));
      rim.rotation.x = Math.PI / 2; rim.position.y = r * 0.45; root.add(rim);
      const base = new Mesh(new CylinderGeometry(r * 0.46, r * 0.4, r * 0.08, 24), toy(0xc89a4a, 0.35));
      base.position.y = -r * 0.27; root.add(base);
      const balls = [];
      const spots = [[-0.2, -0.13, 0.15], [0.17, -0.14, 0.13], [0.0, 0.02, 0.11], [-0.18, 0.1, 0.08], [0.2, 0.08, 0.09]];
      spots.forEach(([x, y, s], i) => {
        const m = new Mesh(new SphereGeometry(r * s, 14, 10), toy(MINI[i], 0.4));
        m.position.set(x * r, y * r, 0); root.add(m); balls.push(m);
      });
      const faller = new Mesh(new SphereGeometry(r * 0.08, 14, 10), toy(MINI[6], 0.4)); root.add(faller);
      return {
        update(dt, t) {
          const u = (t * 0.45) % 1;
          faller.position.set(Math.sin(t * 0.7) * r * 0.15, r * (0.75 - u * 0.55), 0);
          faller.scale.setScalar(u > 0.9 ? (1 - u) * 10 : 1);
          balls.forEach((b, i) => { b.position.y = spots[i][1] * r + Math.abs(Math.sin(t * 2 + i)) * r * 0.012; });
        },
      };
    },
  },
  load: () => import('./game.js'),
};
