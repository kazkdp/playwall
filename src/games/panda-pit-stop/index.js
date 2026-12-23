import { cutout } from '../kit.js';
import { sky } from '../preview-kit.js';

const dark = '#132034',
  milk = '#fff8df',
  red = '#e92838',
  brass = '#ffbd43';
function racer(g, w, h) {
  g.save();
  g.scale(w / 200, h / 200);
  function oval(x, y, a, b, c, angle = 0) {
    g.fillStyle = c;
    g.beginPath();
    g.ellipse(x, y, a, b, angle, 0, Math.PI * 2);
    g.fill();
  }
  function enamel(y, depth, top, mid, base) {
    const tint = g.createLinearGradient(0, y, 0, y + depth);
    tint.addColorStop(0, top);
    tint.addColorStop(0.42, mid);
    tint.addColorStop(1, base);
    return tint;
  }
  const gold = enamel(37, 34, '#fff5bd', brass, '#b54a1d');
  const helmet = enamel(18, 53, '#ff8e60', red, '#a20d36');
  const wheels = enamel(123, 58, '#495470', dark, '#070d1d');
  oval(96, 171, 88, 11, '#18294a');
  oval(103, 137, 86, 29, red, -0.06);
  for (const s of [-1, 1]) oval(91 + 43 * s, 54, 23, 23, dark);
  oval(91, 82, 57, 49, milk);
  oval(91, 53, 54, 35, helmet);
  oval(65, 31, 9, 2, '#ffd8b9', -0.38);
  oval(91, 43, 8, 24, brass);
  oval(91, 63, 59, 8, dark);
  for (const s of [-1, 1]) {
    const x = 91 + s * 23;
    oval(x, 54, 22, 17, gold);
    oval(x, 54, 17, 12, enamel(42, 24, '#0d283b', '#176992', '#38dbe2'));
    oval(x - 3, 50, 10, 3, '#95edff', -0.45);
    oval(x, 89, 16, 19, dark, s * 0.43);
    oval(x - 3, 84, 4, 5, 'white');
    oval(x + 3, 93, 1.8, 1.8, milk);
    oval(91 + s * 39, 105, 7, 4, '#ff9392');
  }
  oval(91, 102, 8, 5, dark);
  oval(91, 113, 8, 5, dark);
  oval(91, 115, 5, 2, '#ff7886');
  oval(114, 134, 71, 19, milk);
  oval(117, 139, 77, 19, enamel(120, 38, '#ff8863', red, '#980e24'));
  oval(113, 137, 55, 3, brass);
  for (const x of [51, 155]) {
    oval(x, 152, 29, 29, wheels);
    oval(x, 152, 18, 18, milk);
    oval(x, 152, 13, 13, '#51627b');
    for (let i = 0; i < 5; i++) oval(x, 152, 1.5, 13, '#aacfdb', (i * Math.PI) / 5);
    oval(x, 152, 7, 7, brass);
    oval(x, 152, 3, 3, dark);
  }
  oval(103, 147, 17, 17, milk);
  g.beginPath();
  g.moveTo(95, 139);
  g.lineTo(110, 139);
  g.lineTo(101, 157);
  g.lineWidth = 5;
  g.strokeStyle = dark;
  g.stroke();
  g.restore();
}
export default {
  id: 'panda-pit-stop',
  title: 'Panda Pit Stop',
  color: 0xff3645,
  order: 204, board: 'carnival',
  room: true,
  hideWallOutline: true,
  icon(g, w, h) {
    racer(g, w, h);
  },
  preview: {
    back(g, w, h) {
      sky(g, w, h, '#168be2', '#9af2f8');
      g.fillStyle = '#259b74';
      g.beginPath();
      g.moveTo(0, 0.32 * h);
      g.lineTo(0.49 * w, 0.63 * h);
      g.lineTo(w, 0.21 * h);
      g.lineTo(w, h);
      g.lineTo(0, h);
      g.fill();
      for (let i = 0; i < 14; i++)
        for (let j = 0; j < 2; j++) {
          g.fillStyle = (i + j) % 2 ? dark : milk;
          g.fillRect((i * w) / 14, ((j + 1) * h) / 14, w / 14 + 1, h / 14 + 1);
        }
      g.fillStyle = '#425064';
      g.fillRect(0, 0.7 * h, w, 0.3 * h);
      for (let i = 0; i < 12; i++) {
        g.fillStyle = i % 2 ? red : milk;
        g.fillRect((i * w) / 12, 0.69 * h, w / 12 + 1, h * 0.056);
      }
    },
    build(group, { r, depth }) {
      const car = cutout(1.75 * r, 1.75 * r, racer);
      const lines = cutout(1.88 * r, 0.28 * r, (g, w, h) => {
        g.fillStyle = milk;
        for (let i = 0; i < 6; i++) g.fillRect((w * i) / 6, h * 0.56, w * 0.082, h * 0.13);
      });
      group.add(car, lines);
      return {
        update(dt, t) {
          car.position.set(0.14 * r * Math.sin(t * 2), r * (0.021 * Math.cos(21 * t) - 0.018), depth * 0.64);
          car.rotation.z = 0.055 * Math.cos(t * 2);
          lines.position.set(-((t * 2) % 1) * r * 0.313, -0.618 * r, depth * 0.26);
        },
      };
    },
  },
  load: () => import('./game.js'),
};
