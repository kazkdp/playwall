// Potion Pour: light metadata & portal preview loaded at startup.
// The game itself is in game.js and loads lazily when its portal opens.
import { Group, Mesh, CylinderGeometry, SphereGeometry, MeshBasicMaterial } from '@iwsdk/core';
import { toy, sky, stars } from '../preview-kit.js';

export default {
  id: 'potions',
  title: 'Potion Pour',
  color: 0x00e5c8,
  room: true,
  order: 95,
  icon(g, w, h) {
    // Stylized apothecary flask with stacked glowing potion bands & cork
    g.fillStyle = '#0e122b';
    g.beginPath();
    g.arc(w * 0.5, h * 0.62, w * 0.28, 0, Math.PI * 2);
    g.fill();

    // Stacked liquid bands clipped to flask belly
    g.save();
    g.beginPath();
    g.arc(w * 0.5, h * 0.62, w * 0.24, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = '#00e5ff';
    g.fillRect(w * 0.2, h * 0.62, w * 0.6, h * 0.3);
    g.fillStyle = '#ff2e93';
    g.fillRect(w * 0.2, h * 0.44, w * 0.6, h * 0.19);
    g.restore();

    // Glass rim & neck
    g.strokeStyle = '#b9f6ff';
    g.lineWidth = w * 0.04;
    g.beginPath();
    g.arc(w * 0.5, h * 0.62, w * 0.26, 0, Math.PI * 2);
    g.stroke();

    // Cork
    g.fillStyle = '#d49450';
    g.fillRect(w * 0.43, h * 0.22, w * 0.14, h * 0.13);
  },
  preview: {
    back(g, w, h) {
      sky(g, w, h, '#14193d', '#090b1e');
      stars(g, w, h, 36);
    },
    build(group, { r, depth }) {
      const shelf = new Group();
      shelf.position.set(0, -r * 0.22, depth * 0.45);
      group.add(shelf);

      const makeMini = (x, colA, colB) => {
        const b = new Group();
        b.position.set(x, 0, 0);
        const belly = new Mesh(new SphereGeometry(r * 0.16, 14, 10), toy(colA, 0.3));
        const top = new Mesh(new CylinderGeometry(r * 0.06, r * 0.08, r * 0.14, 12), toy(colB, 0.3));
        top.position.y = r * 0.15;
        const cap = new Mesh(new CylinderGeometry(r * 0.065, r * 0.055, r * 0.06, 12), new MeshBasicMaterial({ color: 0xd49450 }));
        cap.position.y = r * 0.24;
        b.add(belly, top, cap);
        shelf.add(b);
        return b;
      };

      const left = makeMini(-r * 0.24, 0x00e5ff, 0xff2e93);
      const right = makeMini(r * 0.24, 0xffb300, 0x00e676);
      return {
        update(dt, t) {
          left.position.y = Math.sin(t * 2.1) * r * 0.04;
          left.rotation.z = Math.sin(t * 1.4) * 0.12;
          right.position.y = Math.cos(t * 1.9) * r * 0.04;
          right.rotation.z = -Math.sin(t * 1.6) * 0.10;
        },
      };
    },
  },
  load: () => import('./game.js'),
};
