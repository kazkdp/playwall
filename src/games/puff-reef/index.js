import { Mesh, MeshBasicMaterial, PlaneGeometry } from '@iwsdk/core';
import { canvasTex } from '../kit.js';
import { sky } from '../preview-kit.js';

function badge(g, w, h) {
  g.save();
  g.translate(w * 0.52, h * 0.5);
  g.scale(w / 200, h / 200);
  function oval(x, y, a, b, color, tilt = 0) {
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(x, y, a, b, tilt, 0, Math.PI * 2);
    g.fill();
  }
  for (let i = -1; i <= 1; i++) oval(-70, -i * 10, 26, 12, '#ff8541', i * 0.42);
  for (let i = 2; i < 11; i++) {
    const t = i * 0.52;
    oval(62 * Math.cos(t), 62 * Math.sin(t), 13, 6, '#ffdf6e', t);
  }
  const fill = g.createRadialGradient(17, -38, 12, 0, 0, 72);
  fill.addColorStop(0, '#ffec67');
  fill.addColorStop(0.64, '#ffba14');
  fill.addColorStop(1, '#ec6718');
  oval(0, 0, 67, 64, fill);
  oval(9, 33, 52, 29, '#fff0bc', -0.17);
  for (let i = 0; i < 6; i++) oval(-37 + 17 * Math.sin(i * 7), -45 + 7 * i, 5, 5, '#d36a20');
  oval(-35, 10, 24, 12, '#ff8432', -0.49);
  oval(18, 8, 15, 7, '#ff8149');
  oval(28, -17, 23, 25, '#fffeec');
  oval(34, -16, 16, 19, '#152448');
  oval(27, -24, 6, 6, 'white');
  oval(40, -11, 3, 3, '#73ffff');
  oval(64, 9, 11, 9, '#ff8646');
  oval(68, 8, 5, 4, '#982f34');
  g.restore();
}

export default {
  id: 'puff-reef',
  title: 'Puff Reef',
  order: 192, board: 'carnival',
  color: 0xffbf26,
  room: true,
  tool: null,
  icon(g, w, h) {
    badge(g, w, h);
  },
  preview: {
    back(g, w, h) {
      sky(g, w, h, '#4fffe5', '#053b77');
      g.fillStyle = 'rgba(255,255,210,.14)';
      for (let i = 0; i < 5; i++) {
        g.beginPath();
        g.moveTo(w * (0.39 + i * 0.12), 0);
        g.lineTo(w * (0.16 + i * 0.12), h);
        g.lineTo(w * (0.24 + i * 0.12), h);
        g.fill();
      }
      for (let j = 0; j < 19; j++) {
        g.beginPath();
        g.arc((j * 89) % w, (j * 177) % h, w * (0.012 + 0.005 * (j % 4)), 0, Math.PI * 2);
        g.lineWidth = w * 0.005;
        g.strokeStyle = '#a5f6f7';
        g.stroke();
      }
    },
    build(group, { r, depth }) {
      const fish = new Mesh(
        new PlaneGeometry(r * 1.7, r * 1.7),
        new MeshBasicMaterial({ map: canvasTex(256, 256, badge), transparent: true, depthWrite: false }),
      );
      fish.position.z = depth * 0.62;
      group.add(fish);
      return {
        update(dt, t) {
          fish.position.y = Math.sin(t * 2.7) * r * 0.1;
          fish.rotation.z = Math.cos(t * 2.7) * 0.13;
          fish.scale.setScalar(0.93 + 0.09 * Math.sin(t * 2));
        },
      };
    },
  },
  load: () => import('./game.js'),
};
