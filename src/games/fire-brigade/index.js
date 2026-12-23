import { Group, Mesh, SphereGeometry, CylinderGeometry, MeshBasicMaterial } from '@iwsdk/core';
import { sky, stars, toy } from '../preview-kit.js';

function flame(g, w, h) {
  g.fillStyle = '#ff531c';
  g.beginPath();
  g.moveTo(w * 0.5, h * 0.89);
  g.bezierCurveTo(w * 0.01, h * 0.83, w * 0.47, h * 0.39, w * 0.37, h * 0.08);
  g.quadraticCurveTo(w * 0.59, h * 0.17, w * 0.62, h * 0.47);
  g.lineTo(w * 0.73, h * 0.29);
  g.bezierCurveTo(w * 0.83, h * 0.64, w * 0.8, h * 0.85, w * 0.5, h * 0.89);
  g.fill();
  g.fillStyle = '#ffed87';
  g.beginPath();
  g.moveTo(w * 0.49, h * 0.86);
  g.quadraticCurveTo(w * 0.31, h * 0.8, w * 0.48, h * 0.44);
  g.quadraticCurveTo(w * 0.75, h * 0.84, w * 0.49, h * 0.86);
  g.fill();
}
export default {
  id: 'fire-brigade',
  title: 'Fire Brigade',
  color: 0xff5626,
  order: 194, board: 'carnival',
  room: true,
  hideWallOutline: true,
  icon(g, w, h) {
    flame(g, w, h);
  },
  preview: {
    back(g, w, h) {
      sky(g, w, h, '#131445', '#6282c0');
      stars(g, w, h, 37);
      for (let i = 0; i < 6; i++) {
        const x = (i * w) / 6,
          y = h * (0.48 + 0.09 * Math.sin(i * 7.5));
        g.fillStyle = '#582e4b';
        g.fillRect(x, y, w / 6, h - y);
        g.fillStyle = '#df4c32';
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + w / 12, y - h * 0.11);
        g.lineTo(x + w / 6, y);
        g.fill();
        g.fillStyle = '#ffb948';
        for (let j = 0; j < 3; j++) g.fillRect(x + w * (0.027 + 0.045 * j), y + 0.028 * h, w * 0.024, h * 0.053);
      }
    },
    build(group, { r, depth }) {
      const root = new Group();
      root.position.set(0, -0.21 * r, 0.52 * depth);
      group.add(root);
      const cap = new Mesh(new SphereGeometry(0.44 * r, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), toy(0xf12c17, 0.24));
      const brim = new Mesh(new CylinderGeometry(0.57 * r, 0.61 * r, 0.089 * r, 16), toy(0xff992a, 0.31));
      const crest = new Mesh(new SphereGeometry(0.135 * r, 8, 6), new MeshBasicMaterial({ color: 0xffdb64 }));
      crest.position.set(0, 0.152 * r, 0.398 * r);
      root.add(cap, brim, crest);
      return {
        update(dt, t) {
          root.rotation.y = Math.sin(t) * 0.57;
          root.position.y = r * (-0.18 + 0.07 * Math.sin(2 * t));
        },
      };
    },
  },
  load: () => import('./game.js'),
};
