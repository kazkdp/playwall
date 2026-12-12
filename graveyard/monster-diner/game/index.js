import { Mesh, MeshStandardMaterial, SphereGeometry, Group } from '@iwsdk/core';

export default {
  id: 'monster-diner',
  title: 'Monster Diner',
  order: 160,
  color: 0xff5266,
  icon(g, w, h) {
    g.save();
    g.scale(w, h);
    g.fillStyle = '#10384a';
    g.fillRect(0, 0, 1, 1);
    for (const [y, c, r] of [
      [0.74, '#ffb442', 0.11],
      [0.62, '#73313b', 0.09],
      [0.53, '#95f641', 0.06],
      [0.4, '#ff9140', 0.19],
    ]) {
      g.fillStyle = c;
      g.beginPath();
      g.ellipse(0.5, y, 0.34, r, 0, 0, 7);
      g.fill();
    }
    for (const x of [0.38, 0.62]) {
      g.fillStyle = '#fffada';
      g.beginPath();
      g.arc(x, 0.32, 0.102, 0, 7);
      g.fill();
      g.fillStyle = '#211937';
      g.beginPath();
      g.arc(x, 0.34, 0.052, 0, 7);
      g.fill();
    }
    g.restore();
  },
  preview: {
    back(g, w, h) {
      g.fillStyle = '#145666';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 10; i++) {
        g.fillStyle = i % 2 ? '#fff3bb' : '#ff5066';
        g.fillRect((i * w) / 10, 0, w / 10, h * 0.26);
      }
    },
    build(group, { r, depth }) {
      const bun = new Group();
      group.add(bun);
      bun.position.z = depth * 0.45;
      const geo = new SphereGeometry(1, 16, 10);
      function add(c, x, y, z, a, b, d) {
        const m = new Mesh(geo, new MeshStandardMaterial({ color: c, roughness: 0.38 }));
        m.position.set(x * r, y * r, z * r);
        m.scale.set(a * r, b * r, d * r);
        bun.add(m);
      }
      for (const [y, c, b] of [
        [-0.32, 0xffa136, 0.13],
        [-0.16, 0x802b23, 0.12],
        [-0.05, 0x96ee3e, 0.07],
        [0.1, 0xff9025, 0.23],
      ])
        add(c, 0, y, 0, 0.55, b, 0.45);
      for (const x of [-0.18, 0.18]) {
        add(0xfffbd6, x, 0.25, 0.29, 0.15, 0.17, 0.14);
        add(0x1e1935, x, 0.25, 0.41, 0.08, 0.095, 0.06);
      }
      return {
        update(dt, t) {
          bun.position.y = r * 0.09 * Math.sin(t * 4);
          bun.rotation.y = 0.45 * Math.sin(t * 2);
        },
      };
    },
  },
  load: () => import('./game.js'),
};
