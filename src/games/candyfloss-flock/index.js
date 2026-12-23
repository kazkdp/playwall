import { Group, Mesh, SphereGeometry, CylinderGeometry, MeshBasicMaterial } from '@iwsdk/core';
import { sky, toy } from '../preview-kit.js';

function picture(g, w, h) {
  sky(g, w, h, '#42badf', '#fff4cd');
  g.save();
  g.scale(w, h);
  g.strokeStyle = '#fff5dd';
  g.lineWidth = 0.021;
  g.beginPath();
  g.arc(0.5, 0.53, 0.4, 0, Math.PI * 2);
  g.stroke();
  for (let i = 0; i < 12; i++) {
    const x = 0.5 + 0.4 * Math.cos((i * Math.PI) / 6),
      y = 0.53 + 0.4 * Math.sin((i * Math.PI) / 6);
    g.beginPath();
    g.moveTo(0.5, 0.53);
    g.lineTo(x, y);
    g.stroke();
    g.fillStyle = ['#f95270', '#ffaf21', '#11babc'][i % 3];
    g.fillRect(x - 0.043, y - 0.027, 0.086, 0.066);
  }
  g.restore();
}
export default {
  id: 'candyfloss-flock',
  title: 'Candyfloss Flock',
  color: 0xff5698,
  order: 210,
  board: 'carnival',
  room: true,
  hideWallOutline: true,
  icon(g, w, h) {
    picture(g, w, h);
    g.save();
    g.scale(w, h);
    function oval(c, x, y, a, b, r = 0) {
      g.fillStyle = c;
      g.beginPath();
      g.ellipse(x, y, a, b, r, 0, Math.PI * 2);
      g.fill();
    }
    for (let i = 0; i < 10; i++)
      oval('#ff8cbc', 0.5 + 0.226 * Math.cos(i * 0.628), 0.5 + 0.19 * Math.sin(i * 0.628), 0.15, 0.16);
    oval('#ffb7d6', 0.5, 0.46, 0.29, 0.24);
    for (const d of [-1, 1]) oval('#41273f', 0.5 + d * 0.22, 0.49, 0.11, 0.06, d * 0.34);
    oval('#41273f', 0.5, 0.55, 0.185, 0.185);
    for (const d of [-1, 1]) {
      oval('white', 0.5 + d * 0.08, 0.53, 0.036, 0.047);
      oval('#311f36', 0.5 + d * 0.08, 0.54, 0.024, 0.031);
      oval('#ff91ad', 0.5 + d * 0.116, 0.603, 0.029, 0.016);
    }
    oval('#ff7f92', 0.5, 0.64, 0.03, 0.039);
    for (let i = -1; i <= 1; i++) oval('#ffdfed', 0.5 + 0.081 * i, 0.398 - 0.021 * (1 - i * i), 0.065, 0.052);
    g.restore();
  },
  preview: {
    back: picture,
    build(group, { r, depth }) {
      const lamb = new Group(),
        ball = new SphereGeometry(1, 10, 7),
        wool = toy(0xff81b8),
        ink = toy(0x38213b),
        white = new MeshBasicMaterial({ color: 0xfff5e8 });
      group.add(lamb);
      lamb.scale.setScalar(r);
      lamb.position.z = 0.49 * depth;
      function dot(mat, x, y, z, a, b, c) {
        const o = new Mesh(ball, mat);
        lamb.add(o);
        o.scale.set(a, b, c);
        o.position.set(x, y, z);
        return o;
      }
      for (let i = 0; i < 7; i++)
        dot(wool, 0.327 * Math.cos(i * 0.898), 0.265 * Math.sin(i * 0.898), 0, 0.3, 0.29, 0.31);
      dot(ink, 0, -0.045, 0.27, 0.31, 0.31, 0.245);
      for (const d of [-1, 1]) {
        dot(ink, d * 0.36, 0.051, 0.28, 0.17, 0.088, 0.09).rotation.z = -d * 0.45;
        dot(white, d * 0.118, 0.02, 0.494, 0.048, 0.067, 0.03);
      }
      dot(wool, 0, 0.23, 0.35, 0.19, 0.107, 0.14);
      const stick = new Mesh(new CylinderGeometry(0.039, 0.039, 0.57, 7), white);
      stick.position.y = -0.594;
      lamb.add(stick);
      return {
        update(dt, t) {
          lamb.rotation.set(0.08, Math.sin(t * 2) * 0.44, 0.11 * Math.sin(3 * t));
          lamb.position.y = r * (0.08 + 0.074 * Math.sin(4 * t));
        },
      };
    },
  },
  load: () => import('./game.js'),
};
