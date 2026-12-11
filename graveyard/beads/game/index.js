// Bead Wall: light metadata & live miniature portal diorama loaded at startup.
// The full 6,500-bead sensory pod lives in game.js and loads lazily when its portal opens.

import {
  Mesh, SphereGeometry, BoxGeometry, MeshStandardMaterial, Group,
} from '@iwsdk/core';

export default {
  id: 'beads', title: 'Bead Wall', color: 0x7fdcd4, order: 140,
  icon(g, w, h) {
    // Soft deep slate backing so glossy beads read vividly
    const bg = g.createRadialGradient(w * 0.45, h * 0.4, w * 0.08, w * 0.5, h * 0.5, w * 0.65);
    bg.addColorStop(0, '#222b3a');
    bg.addColorStop(1, '#111620');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);

    // Lush cluster of plump 3D-shaded pearl, lavender, and sea-glass beads
    const beads = [
      [0.26, 0.30, 0.13, '#f3ece2', '#c8c0b8'],
      [0.50, 0.24, 0.14, '#cfc2ef', '#8f7ec2'],
      [0.74, 0.31, 0.125, '#8fd8d0', '#4d9c96'],
      [0.24, 0.56, 0.135, '#8fd8d0', '#4d9c96'],
      [0.49, 0.50, 0.155, '#f7f1e8', '#c6bfb4'],
      [0.75, 0.55, 0.135, '#d5c7f2', '#9281c4'],
      [0.32, 0.77, 0.125, '#d5c7f2', '#8e7cc0'],
      [0.55, 0.76, 0.135, '#8fd8d0', '#4c9993'],
      [0.75, 0.76, 0.11, '#f4eee4', '#c1b8ac'],
    ];
    for (const [bx, by, br, hi, lo] of beads) {
      const cx = w * bx, cy = h * by, rad = w * br;
      const grad = g.createRadialGradient(cx - rad * 0.32, cy - rad * 0.34, rad * 0.08, cx, cy, rad);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.28, hi);
      grad.addColorStop(0.85, lo);
      grad.addColorStop(1, 'rgba(18, 24, 34, 0.85)');
      g.fillStyle = grad;
      g.beginPath();
      g.arc(cx, cy, rad, 0, Math.PI * 2);
      g.fill();
      // Crisp wet specular dot
      g.fillStyle = 'rgba(255, 255, 255, 0.82)';
      g.beginPath();
      g.arc(cx - rad * 0.32, cy - rad * 0.34, rad * 0.2, 0, Math.PI * 2);
      g.fill();
    }
  },
  preview: {
    back(g, w, h) {
      const grad = g.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#18202c');
      grad.addColorStop(1, '#0e131b');
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
    },
    build(group, { r, depth }) {
      const root = new Group();
      group.add(root);

      // Minimal dark recessed frame inside the portal
      const fw = r * 1.18, fh = r * 1.12, bar = r * 0.06;
      const frameMat = new MeshStandardMaterial({ color: 0x263142, roughness: 0.42, metalness: 0.35 });
      const topBar = new Mesh(new BoxGeometry(fw, bar, depth * 0.28), frameMat);
      topBar.position.set(0, fh * 0.5, depth * 0.18);
      const botBar = new Mesh(new BoxGeometry(fw, bar, depth * 0.28), frameMat);
      botBar.position.set(0, -fh * 0.5, depth * 0.18);
      const leftBar = new Mesh(new BoxGeometry(bar, fh, depth * 0.28), frameMat);
      leftBar.position.set(-fw * 0.5, 0, depth * 0.18);
      const rightBar = new Mesh(new BoxGeometry(bar, fh, depth * 0.28), frameMat);
      rightBar.position.set(fw * 0.5, 0, depth * 0.18);
      root.add(topBar, botBar, leftBar, rightBar);

      // Miniature glossy bead cushion breathing softly in 3D depth
      const cols = [0xf4eee4, 0xd0c1ee, 0x89d4cc, 0x62d9e8];
      const mats = cols.map(c => new MeshStandardMaterial({
        color: c, roughness: 0.14, metalness: 0.08, emissive: c, emissiveIntensity: 0.08,
      }));
      const geo = new SphereGeometry(r * 0.085, 14, 10);
      const beads = [];
      const rows = 4, colsN = 4;
      for (let iy = 0; iy < rows; iy++) {
        for (let ix = 0; ix < colsN; ix++) {
          const u = (ix / (colsN - 1)) - 0.5;
          const v = (iy / (rows - 1)) - 0.5;
          const bx = u * fw * 0.72 + (iy % 2 ? r * 0.04 : -r * 0.04);
          const by = v * fh * 0.70;
          const bz = depth * (0.28 + ((ix + iy) % 3) * 0.09);
          const m = new Mesh(geo, mats[(ix + iy * 2) % mats.length]);
          m.position.set(bx, by, bz);
          const s = 0.85 + ((ix * 7 + iy * 13) % 5) * 0.07;
          m.scale.setScalar(s);
          root.add(m);
          beads.push({ m, bx, by, bz, phase: ix * 0.9 + iy * 1.15 });
        }
      }

      return {
        update(_dt, t) {
          for (let i = 0; i < beads.length; i++) {
            const b = beads[i];
            b.m.position.z = b.bz + Math.sin(t * 1.7 + b.phase) * depth * 0.10;
            b.m.position.y = b.by + Math.cos(t * 1.3 + b.phase) * r * 0.025;
          }
        },
      };
    },
  },
  load: () => import('./game.js'),
};
