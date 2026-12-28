// Skee-Roll: Carnival board entry metadata & live stall preview diorama.
// Auto-discovered by src/games/index.js and mounted automatically as a Carnival stall.

import {
  Mesh,
  Group,
  BoxGeometry,
  PlaneGeometry,
  SphereGeometry,
  TorusGeometry,
  MeshBasicMaterial,
  MeshStandardMaterial,
} from '@iwsdk/core';
import { toy } from '../preview-kit.js';

function drawIcon(g, w, h) {
  g.save();
  g.scale(w / 200, h / 200);

  // Warm carnival red & cream wooden alley background
  const bg = g.createLinearGradient(0, 12, 0, 190);
  bg.addColorStop(0, '#4f1730');
  bg.addColorStop(0.55, '#a85a26');
  bg.addColorStop(1, '#d9964e');
  g.fillStyle = bg;
  g.beginPath();
  g.roundRect(22, 16, 156, 168, 22);
  g.fill();
  g.lineWidth = 8;
  g.strokeStyle = '#d9383a';
  g.stroke();

  // Concentric scoring rings (10, 20, 30, 50) + corner 100s
  const ring = (x, y, r, col) => {
    g.fillStyle = '#180814';
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
    g.lineWidth = 5;
    g.strokeStyle = col;
    g.stroke();
  };
  ring(100, 128, 22, '#ffb347');
  ring(100, 96, 19, '#ff7043');
  ring(100, 68, 16, '#35d6e8');
  ring(100, 44, 13, '#ff4d8d');
  ring(52, 42, 13, '#ffd43b');
  ring(148, 42, 13, '#ffd43b');

  // Chunky wooden ball rolling up the alley
  const ballGrad = g.createRadialGradient(90, 154, 4, 100, 164, 24);
  ballGrad.addColorStop(0, '#ffe4a8');
  ballGrad.addColorStop(0.55, '#c97e38');
  ballGrad.addColorStop(1, '#6b3516');
  g.fillStyle = ballGrad;
  g.beginPath();
  g.arc(100, 164, 22, 0, Math.PI * 2);
  g.fill();
  g.lineWidth = 4;
  g.strokeStyle = '#d9383a';
  g.beginPath();
  g.arc(100, 164, 17, 0.2, Math.PI - 0.2);
  g.stroke();

  g.restore();
}

export default {
  id: 'skee-roll',
  title: 'Skee-Roll',
  color: 0xd9383a,
  order: 212,
  board: 'carnival',
  room: true,
  hideWallOutline: true,
  icon(g, w, h) {
    drawIcon(g, w, h);
  },
  preview: {
    back(g, w, h) {
      // Classic Carnival red-and-cream vertical awning stripes with warm sunset glow
      const n = 10;
      const sw = w / n;
      for (let i = 0; i < n; i++) {
        g.fillStyle = i % 2 === 0 ? '#b92638' : '#ffecc7';
        g.fillRect(i * sw, 0, sw + 1, h);
      }
      const shade = g.createLinearGradient(0, 0, 0, h);
      shade.addColorStop(0, 'rgba(42, 12, 44, 0.45)');
      shade.addColorStop(0.65, 'rgba(42, 12, 44, 0.08)');
      shade.addColorStop(1, 'rgba(36, 14, 24, 0.5)');
      g.fillStyle = shade;
      g.fillRect(0, 0, w, h);
    },
    build(group, { r, depth }) {
      const diorama = new Group();
      group.add(diorama);

      // Mini sloped warm-wood alley + red side guardrails
      const lane = new Mesh(new BoxGeometry(r * 0.96, r * 0.1, depth * 0.85), toy(0xc88240, 0.48));
      lane.position.set(0, -r * 0.45, depth * 0.42);
      lane.rotation.x = -0.18;
      diorama.add(lane);

      const railMat = toy(0xd9383a, 0.5);
      for (const side of [-1, 1]) {
        const rail = new Mesh(new BoxGeometry(r * 0.12, r * 0.18, depth * 0.85), railMat);
        rail.position.set(side * r * 0.52, -r * 0.37, depth * 0.42);
        rail.rotation.x = -0.18;
        diorama.add(rail);
      }

      // Angled target board with glowing concentric scoring rings
      const board = new Mesh(new PlaneGeometry(r * 1.15, r * 1.05), toy(0x9b5626, 0.5));
      board.position.set(0, r * 0.08, depth * 0.18);
      board.rotation.x = -0.35;
      diorama.add(board);

      const ringSpecs = [
        [0, -r * 0.18, r * 0.2, 0xffb347],
        [0, r * 0.05, r * 0.17, 0x35d6e8],
        [0, r * 0.27, r * 0.14, 0xff4d8d],
        [-r * 0.34, r * 0.3, r * 0.13, 0xffd43b],
        [r * 0.34, r * 0.3, r * 0.13, 0xffd43b],
      ];
      const glowRings = [];
      for (const [rx, ry, rad, col] of ringSpecs) {
        const m = new Mesh(
          new TorusGeometry(rad, r * 0.032, 6, 18),
          new MeshBasicMaterial({ color: col, toneMapped: false }),
        );
        m.position.set(rx, ry + r * 0.08, depth * 0.24 - ry * 0.35);
        m.rotation.x = -0.35;
        diorama.add(m);
        glowRings.push(m);
      }

      // Chunky wooden ball looping up the ramp and arcing into the rings
      const ball = new Mesh(
        new SphereGeometry(r * 0.18, 12, 10),
        new MeshStandardMaterial({ color: 0xe09d52, roughness: 0.38 }),
      );
      diorama.add(ball);

      return {
        update(dt, t) {
          const cycle = (t * 0.65) % 1;
          if (cycle < 0.52) {
            const u = cycle / 0.52;
            ball.position.set(0, -r * 0.36 + u * r * 0.22, depth * (0.85 - u * 0.45));
            ball.scale.setScalar(1);
          } else {
            const u = (cycle - 0.52) / 0.48;
            const arc = 4 * u * (1 - u);
            ball.position.set(0, -r * 0.14 + u * r * 0.4 + arc * r * 0.34, depth * (0.4 - u * 0.22));
            ball.scale.setScalar(u > 0.8 ? Math.max(0.05, 1 - (u - 0.8) * 5) : 1);
          }
          ball.rotation.x -= dt * 8;
          for (let i = 0; i < glowRings.length; i++) {
            const pulse = 1 + 0.06 * Math.sin(t * 4 + i * 0.9);
            glowRings[i].scale.setScalar(pulse);
          }
        },
      };
    },
  },
  load: () => import('./game.js'),
};
