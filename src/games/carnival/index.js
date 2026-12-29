// Carnival Games: a second selection wall (a board, see ../index.js). Every
// game whose index.js names this board (its id) gets a stall here by itself.
import { cutout } from '../kit.js';
import { sky, stars } from '../preview-kit.js';

function bigTop(g, w, h) {
  g.save(); g.scale(w / 200, h / 200);
  const shape = (color, draw) => { g.fillStyle = color; g.beginPath(); draw(); g.fill(); };
  for (let i = 0; i < 8; i++) {
    const c = i % 2 ? '#fff3d6' : '#f0364a', a = 30 + i * 17.5, b = a + 17.6;
    shape(i % 2 ? '#e8d3b4' : '#c01f3c', () => { g.moveTo(a, 104); g.lineTo(b, 104); g.lineTo(b, 172); g.lineTo(a, 172); });
    shape(c, () => { g.moveTo(100, 38); g.lineTo(12 + i * 22, 100); g.lineTo(34 + i * 22, 100); });
    shape(c, () => g.arc(23 + i * 22, 99, 11, 0, Math.PI));
  }
  shape('#3a1840', () => { g.moveTo(80, 172); g.quadraticCurveTo(82, 124, 100, 116); g.quadraticCurveTo(118, 124, 120, 172); });
  shape('#ffc93d', () => { g.moveTo(88, 172); g.quadraticCurveTo(90, 138, 100, 130); g.quadraticCurveTo(110, 138, 112, 172); });
  shape('#ffc93d', () => { g.rect(98, 12, 4, 30); });
  shape('#35c9e8', () => { g.moveTo(102, 12); g.lineTo(136, 21); g.lineTo(102, 31); });
  g.restore();
}

export default {
  id: 'carnival', kind: 'board', title: 'Carnival Games', color: 0xff4d5e, accent: 0xffb83d, order: 184,
  places: 20, // most rides this board shows (Kas, 2026-12-29)
  room: true, hideWallOutline: true,
  icon(g, w, h) { bigTop(g, w, h); },
  preview: {
    back(g, w, h) { sky(g, w, h, '#2a1a5e', '#ff9a6b'); stars(g, w, h * .5, 40); },
    build(group, { r, depth }) {
      const wheel = cutout(r * 1.7, r * 1.7, (g, w, h) => {
        g.translate(w / 2, h / 2); g.strokeStyle = '#ffe0a0'; g.lineWidth = 5;
        g.beginPath(); g.arc(0, 0, w * .42, 0, 7); g.stroke();
        for (let i = 0; i < 10; i++) {
          g.rotate(Math.PI / 5); g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.lineTo(w * .42, 0); g.stroke();
          g.fillStyle = ['#ff5a6e', '#ffd043', '#4fd6e8'][i % 3]; g.beginPath(); g.arc(w * .42, 0, 13, 0, 7); g.fill();
        }
      });
      const tent = cutout(r * 1.45, r * 1.45, bigTop);
      wheel.position.set(r * .25, r * .28, depth * .2); tent.position.set(-r * .1, -r * .22, depth * .7);
      group.add(wheel, tent);
      return { update(dt, t) { wheel.rotation.z = -t * .4; tent.scale.setScalar(1 + .025 * Math.sin(t * 2.4)); } };
    },
  },
  load: () => import('./game.js'),
};
