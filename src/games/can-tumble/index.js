// Can Tumble: light startup metadata and Carnival stall preview.
// game.js is loaded lazily only when the player opens the booth.
import { Group, Mesh, BoxGeometry, CylinderGeometry, SphereGeometry, CanvasTexture, SRGBColorSpace } from 'three';
import { toy } from '../preview-kit.js';

function stripes(g, w, h) {
  const n = 8, sw = w / n;
  for (let i = 0; i < n; i++) {
    const gr = g.createLinearGradient(i * sw, 0, (i + 1) * sw, 0);
    if (i % 2 === 0) {
      gr.addColorStop(0, '#b81d2c');
      gr.addColorStop(0.5, '#e62b3b');
      gr.addColorStop(1, '#b01826');
    } else {
      gr.addColorStop(0, '#ead8bc');
      gr.addColorStop(0.5, '#fff7e8');
      gr.addColorStop(1, '#e6d3b5');
    }
    g.fillStyle = gr;
    g.fillRect(i * sw, 0, sw + 1, h);
  }
  // Warm boardwalk spotlight vignette.
  const spot = g.createRadialGradient(w * 0.5, h * 0.45, w * 0.08, w * 0.5, h * 0.5, w * 0.7);
  spot.addColorStop(0, 'rgba(255,244,200,0.18)');
  spot.addColorStop(1, 'rgba(24,6,12,0.42)');
  g.fillStyle = spot;
  g.fillRect(0, 0, w, h);

  // Scalloped carnival awning valance with gold braided trim.
  const sc = 6, r = w / (sc * 2);
  for (let i = 0; i < sc; i++) {
    g.fillStyle = i % 2 === 0 ? '#e62b3b' : '#fff7eb';
    g.beginPath();
    g.rect(i * 2 * r, 0, 2 * r + 0.5, h * 0.13);
    g.arc(i * 2 * r + r, h * 0.13, r, 0, Math.PI);
    g.fill();
    g.strokeStyle = '#ffd24a';
    g.lineWidth = Math.max(2, w * 0.014);
    g.beginPath();
    g.arc(i * 2 * r + r, h * 0.13, r - 2, 0, Math.PI);
    g.stroke();
  }
}

function previewBallTex() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 64;
  const g = c.getContext('2d');
  for (let i = 0; i < 6; i++) {
    g.fillStyle = i % 2 === 0 ? '#e62b3b' : '#fff8eb';
    g.fillRect((i * 128) / 6, 0, 128 / 6 + 1, 64);
  }
  g.fillStyle = '#ffd24a';
  g.fillRect(0, 28, 128, 8);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

export default {
  id: 'can-tumble',
  title: 'Can Tumble',
  color: 0xe62b3b,
  order: 211,
  board: 'carnival',
  room: true,
  hideWallOutline: true,
  icon(g, w, h) {
    stripes(g, w, h);
    g.save();
    g.scale(w / 200, h / 200);
    // Warm lacquered wooden shelf with gold trim.
    g.fillStyle = '#cf843d';
    g.fillRect(20, 152, 160, 18);
    g.fillStyle = '#f2be3d';
    g.fillRect(20, 152, 160, 4);
    g.fillStyle = '#7d3e16';
    g.fillRect(20, 166, 160, 6);

    // 6-can pyramid with silver rims, heavy striped center base, and gleaming gold star top.
    const rows = [
      [{ x: 64, c: '#2f8cff' }, { x: 100, c: '#202630', heavy: true }, { x: 136, c: '#2ed47a' }],
      [{ x: 82, c: '#ff7a1a' }, { x: 118, c: '#b05cff' }],
      [{ x: 100, c: '#ffd43b', gold: true }],
    ];
    rows.forEach((row, ri) => {
      const y = 114 - ri * 38;
      for (const c of row) {
        g.fillStyle = c.c;
        g.fillRect(c.x - 14, y, 28, 36);
        g.fillStyle = c.gold ? '#fff7c2' : c.heavy ? '#5a6473' : '#e4eaf0';
        g.fillRect(c.x - 15, y, 30, 5);
        g.fillRect(c.x - 15, y + 31, 30, 5);
        if (c.heavy) {
          g.fillStyle = '#f8be14';
          g.fillRect(c.x - 14, y + 13, 28, 10);
        } else if (c.gold) {
          g.fillStyle = '#ffffff';
          g.beginPath();
          for (let i = 0; i < 10; i++) {
            const a = -Math.PI / 2 + (i * Math.PI) / 5;
            const rr = i % 2 ? 4.5 : 10;
            if (i === 0) g.moveTo(c.x + Math.cos(a) * rr, y + 18 + Math.sin(a) * rr);
            else g.lineTo(c.x + Math.cos(a) * rr, y + 18 + Math.sin(a) * rr);
          }
          g.closePath();
          g.fill();
        } else {
          g.fillStyle = 'rgba(255,255,255,0.85)';
          g.fillRect(c.x - 14, y + 13, 28, 10);
        }
      }
    });

    // Stitched red-and-cream carnival ball flying in from lower-left.
    g.fillStyle = '#e62b3b';
    g.beginPath(); g.arc(44, 86, 21, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff8eb';
    g.beginPath(); g.arc(44, 86, 21, -0.52, 0.52); g.lineTo(44, 86); g.closePath(); g.fill();
    g.beginPath(); g.arc(44, 86, 21, Math.PI - 0.52, Math.PI + 0.52); g.lineTo(44, 86); g.closePath(); g.fill();
    g.strokeStyle = '#f2be3d'; g.lineWidth = 3;
    g.beginPath(); g.arc(44, 86, 20, 0, Math.PI * 2); g.stroke();
    g.restore();
  },
  preview: {
    back: stripes,
    build(group, { r, depth }) {
      const rig = new Group();
      const shelf = new Mesh(new BoxGeometry(r * 1.15, r * 0.11, r * 0.36), toy(0xcf843d, 0.52));
      shelf.position.set(0, -r * 0.44, depth * 0.24);
      const trim = new Mesh(new BoxGeometry(r * 1.18, r * 0.035, r * 0.38), toy(0xf2be3d, 0.3));
      trim.position.set(0, -r * 0.40, depth * 0.24);
      rig.add(shelf, trim);

      const canGeo = new CylinderGeometry(r * 0.108, r * 0.108, r * 0.27, 14);
      const rimGeo = new CylinderGeometry(r * 0.116, r * 0.116, r * 0.032, 14);
      const rimMat = toy(0xe2e8f0, 0.25);
      const specs = [
        [-0.25, -0.24, 0x2f8cff],
        [0, -0.24, 0x2a303c],
        [0.25, -0.24, 0x2ed47a],
        [-0.125, 0.04, 0xff7a1a],
        [0.125, 0.04, 0xb05cff],
        [0, 0.32, 0xffd23f],
      ];
      const cans = specs.map(([x, y, col], i) => {
        const gCan = new Group();
        const body = new Mesh(canGeo, toy(col, i === 5 ? 0.22 : 0.42));
        const topRim = new Mesh(rimGeo, i === 5 ? toy(0xfff2a8, 0.2) : rimMat);
        topRim.position.y = r * 0.125;
        const botRim = new Mesh(rimGeo, i === 5 ? toy(0xfff2a8, 0.2) : rimMat);
        botRim.position.y = -r * 0.125;
        gCan.add(body, topRim, botRim);
        gCan.position.set(x * r, y * r, depth * 0.24);
        rig.add(gCan);
        return { m: gCan, bx: x * r, by: y * r };
      });

      const ballMat = toy(0xffffff, 0.38);
      ballMat.map = previewBallTex();
      const ball = new Mesh(new SphereGeometry(r * 0.145, 16, 12), ballMat);
      rig.add(ball);
      group.add(rig);

      return {
        update(_dt, t) {
          const cycle = (t * 0.72) % 1;
          const hit = cycle > 0.42;
          const f = Math.min(1, cycle / 0.42);
          ball.position.set(
            r * (-0.56 + 0.56 * f),
            r * (-0.3 + 0.48 * Math.sin(f * Math.PI)),
            depth * (0.86 - 0.56 * f),
          );
          ball.rotation.y = t * 4.2;
          ball.rotation.z = -t * 3.1;
          if (hit) {
            const u = (cycle - 0.42) / 0.58;
            ball.position.z = depth * (0.3 + 0.3 * u);
            ball.position.y -= r * 0.52 * u * u;
            cans.forEach((c, i) => {
              const s = i === 5 ? 1 : i < 3 ? 0.45 : 0.75;
              const dir = (i % 2 ? 1 : -1) * (i === 5 ? 0.3 : 1);
              c.m.position.x = c.bx + dir * r * 0.36 * s * u;
              c.m.position.y = c.by + r * (0.22 * s * u - 0.56 * u * u);
              c.m.rotation.z = -dir * 2.3 * s * u;
            });
          } else {
            cans.forEach(c => {
              c.m.position.set(c.bx, c.by, depth * 0.24);
              c.m.rotation.z = 0;
            });
          }
        },
      };
    },
  },
  load: () => import('./game.js'),
};
