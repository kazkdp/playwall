import { cutout } from '../kit.js';

function badge(g, w, h) {
  g.save();
  g.scale(w / 200, h / 200);
  const dot = (x, y, r, c, ry = r) => {
    g.beginPath();
    g.ellipse(x, y, r, ry, 0, 0, Math.PI * 2);
    g.fillStyle = c;
    g.fill();
  };
  const ink = '#321636';
  for (const side of [-1, 1, 0]) {
    g.save();
    g.translate(100 + side * 44, 145 + Math.abs(side) * 11);
    g.rotate(side * 0.31);
    if (side) g.scale(0.82, 0.82);
    const paint = g.createLinearGradient(-31, 0, 31, 0);
    ['#ffcb80', '#fffef1', '#ffedc8', '#c47b64'].forEach((c, i) => paint.addColorStop(i / 3, c));
    g.beginPath();
    g.moveTo(-18, -1);
    g.bezierCurveTo(-55, -49, -4, -75, -18, -103);
    g.bezierCurveTo(-42, -156, 42, -156, 18, -103);
    g.bezierCurveTo(4, -75, 55, -49, 18, -1);
    g.closePath();
    g.lineWidth = 5;
    g.strokeStyle = ink;
    g.stroke();
    g.fillStyle = paint;
    g.fill();
    g.fillStyle = '#ec2440';
    g.fillRect(-16, -96, 32, 9);
    g.fillRect(-18, -83, 36, 6);
    for (const x of [-11, 11]) {
      dot(x, -51, 5, ink, 9);
      dot(x - 1, -55, 2, 'white');
      dot(x * 1.75, -40, 5, '#ff8975', 3);
    }
    dot(0, -34, 8, ink);
    dot(0, -31, 6, '#ff627b', 4);
    g.restore();
  }
  const ball = g.createRadialGradient(65, 122, 3, 85, 147, 48);
  ['#bafcfa', '#19bed0', '#0967a3', '#25174b'].forEach((c, i) => ball.addColorStop(i / 3, c));
  dot(85, 147, 47, ink);
  dot(85, 147, 43, ball);
  for (const [x, y] of [
    [86, 125],
    [104, 130],
    [91, 146],
  ])
    dot(x, y, 6, ink, 7);
  g.restore();
}

export default {
  id: 'pin-parade',
  title: 'PIN PARADE',
  order: 209,
  color: 0xe83546,
  board: 'carnival',
  room: true,
  tool: null,
  hideWallOutline: true,
  icon(g, w, h) {
    badge(g, w, h);
  },
  preview: {
    back(g, w, h) {
      g.save();
      g.translate(w / 2, h / 2);
      for (let i = 0; i < 24; i++) {
        g.rotate(Math.PI / 12);
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(w, -w * 0.134);
        g.lineTo(w, w * 0.134);
        g.fillStyle = i % 2 ? '#ffc63e' : '#ff973c';
        g.fill();
      }
      g.restore();
    },
    build(group, { r, depth }) {
      const cast = cutout(1.79 * r, 1.79 * r, badge);
      group.add(cast);
      return {
        update(dt, t) {
          cast.position.set(
            0.09 * r * Math.sin(t * 2),
            0.095 * r * Math.abs(Math.sin(t * 4)),
            depth * (0.63 + 0.15 * Math.sin(2 * t)),
          );
          cast.rotation.z = Math.sin(4 * t) * 0.12;
        },
      };
    },
  },
  load: () => import('./game.js'),
};
