import { BoxGeometry, Color, InstancedMesh, Matrix4, Mesh, SphereGeometry } from 'three';
import { sky, toy } from '../preview-kit.js';

function arch(g, w, h) {
  sky(g, w, h, '#922f1f', '#ffb94c');
  g.save();
  g.scale(w / 200, h / 200);
  g.fillStyle = '#5f291c';
  g.beginPath();
  g.arc(100, 104, 77, Math.PI, Math.PI * 2);
  g.lineTo(177, 178); g.lineTo(23, 178); g.fill();
  for (let i = 0; i < 15; i++) {
    g.beginPath();
    g.arc(100, 104, 76, Math.PI * (1 + i / 15), Math.PI * (1 + (i + .94) / 15));
    g.strokeStyle = i % 2 ? '#ffb74a' : '#e66734';
    g.lineWidth = 22;
    g.stroke();
  }
  g.restore();
}

export default {
  id: 'tile-smash', title: 'Tile Smash', color: 0xff8232, order: 219,
  board: 'carnival', room: true, hideWallOutline: true,
  icon(g, w, h) {
    arch(g, w, h);
    g.save(); g.scale(w / 200, h / 200);
    for (let i = 0; i < 15; i++) {
      g.fillStyle = ['#32dacc', '#2862de', '#ffcc32', '#fff1be'][i % 4];
      g.fillRect(33 + (i % 5) * 27, 71 + Math.floor(i / 5) * 27, 24, 24);
    }
    g.fillStyle = '#fff4dc'; g.beginPath(); g.arc(68, 145, 24, 0, 2 * Math.PI); g.fill();
    g.restore();
  },
  preview: {
    back: arch,
    build(group, { r, depth }) {
      const tiles = new InstancedMesh(new BoxGeometry(.232 * r, .232 * r, .15 * depth), toy(0xffffff, .34), 10);
      const matrix = new Matrix4(), tint = new Color();
      for (let i = 0; i < 10; i++) {
        tiles.setMatrixAt(i, matrix.makeTranslation((i % 5 - 2) * r * .25, r * (i < 5 ? -.43 : -.18), depth * .33));
        tiles.setColorAt(i, tint.setHex([0x15caba, 0x205bdd, 0xffb429][i % 3]));
      }
      const geo = new SphereGeometry(1, 14, 10);
      const idol = new Mesh(geo, toy(0xffb423));
      idol.scale.set(r * .32, r * .32, depth * .14);
      for (const side of [-1, 1]) {
        const eye = new Mesh(geo, toy(0x13276a));
        eye.position.set(side * .34, .06, .9);
        eye.rotation.z = side * .24;
        eye.scale.set(.23, .33, .22);
        idol.add(eye);
      }
      const ball = new Mesh(geo, toy(0xfff6d8, .28));
      ball.scale.setScalar(Math.min(r * .15, depth * .18));
      group.add(tiles, idol, ball);
      return {
        update(_dt, t) {
          idol.position.set(r * .22 * Math.sin(2 * t), r * (.25 + .06 * Math.cos(t * 4)), depth * .34);
          idol.rotation.z = .18 * Math.sin(4 * t);
          ball.position.set(-.37 * r, r * (-.44 + .73 * Math.abs(Math.sin(3 * t))), depth * .72);
        },
      };
    },
  },
  load: () => import('./game.js'),
};
