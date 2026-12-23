import { CircleGeometry, Mesh, MeshBasicMaterial } from '@iwsdk/core';
import { canvasTex } from '../kit.js';
import { sky, stars } from '../preview-kit.js';

function icon(g, w, h) {
  g.save(); g.scale(w / 100, h / 100);
  function oval(x, y, rx, ry, color, angle = 0) {
    g.fillStyle = color; g.beginPath();
    g.ellipse(x, y, rx, ry, angle, 0, 2 * Math.PI); g.fill();
  }
  oval(50, 80, 42, 9, '#87efff');
  oval(50, 80, 37, 7, '#295fd8');
  oval(50, 80, 27, 5, '#fff');
  oval(50, 57, 33, 26, '#182d54');
  oval(50, 67, 26, 13, '#fffbeb');
  oval(50, 55, 32, 12, '#1075ff');
  oval(70, 61, 17, 5, '#36c5ff', .55);
  oval(50, 35, 31, 27, '#102143');
  for (const side of [-1, 1]) {
    oval(50 + side * 11, 41, 16, 18, '#fffbed');
    oval(50 + side * 18, 47, 5, 3, '#ffaea0');
    oval(50 + side * 10, 38, 4, 5.7, '#131329');
    oval(49 + side * 10, 36, 1.6, 1.9, 'white');
  }
  oval(50, 46, 7, 4.5, '#ff9e1b');
  g.restore();
}

export default {
  id: 'ice-bump', title: 'Ice Bump', color: 0x69dcff, order: 190, board: 'carnival', room: true, hideWallOutline: true,
  icon(g, w, h) { icon(g, w, h); },
  preview: {
    back(g, w, h) {
      sky(g, w, h, '#111444', '#68dbff'); stars(g, w, h, 94);
      g.fillStyle = '#ffe29b'; g.beginPath(); g.arc(.65 * w, .36 * h, w * .095, 0, 7); g.fill();
    },
    build(group, { r, depth }) {
      const chick = new Mesh(new CircleGeometry(r, 40), new MeshBasicMaterial({
        map: canvasTex(256, 256, icon), transparent: true, depthWrite: false, toneMapped: false,
      }));
      group.add(chick); chick.position.z = depth * .43;
      return { update(dt, t) {
        chick.position.x = r * .13 * Math.sin(2 * t);
        chick.rotation.z = Math.sin(4 * t) * .095;
      } };
    },
  },
  load: () => import('./game.js'),
};
