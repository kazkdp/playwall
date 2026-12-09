// Beach Catch: light metadata and the portal's little preview, loaded at startup.
// The game itself (game.js and its files) loads lazily when the portal opens.
// A wall game (no `room: true`): the cove is a stencil window behind the wall, and the
// driftwood frame, ball and sparks live in the room.
import { Mesh, SphereGeometry, Group } from '@iwsdk/core';
import { toy } from '../preview-kit.js';

export default {
  id: 'beach', title: 'Beach Catch', color: 0x2fd6c8, order: 125,
  leak: ['butterflies', 'paper'],
  icon(g, w, h) {
    // sky, sea and sand
    const sky = g.createLinearGradient(0, 0, 0, h * 0.55);
    sky.addColorStop(0, '#6ec6ff'); sky.addColorStop(1, '#c9ecff');
    g.fillStyle = sky; g.fillRect(0, 0, w, h * 0.55);
    g.fillStyle = '#22c3c0'; g.fillRect(0, h * 0.5, w, h * 0.16);
    g.fillStyle = '#f3d79c'; g.fillRect(0, h * 0.64, w, h * 0.36);
    // the beach ball: six stripes
    const cx = w * 0.5, cy = h * 0.46, r = w * 0.24;
    const cols = ['#ff4f5e', '#ffffff', '#2f8cff', '#ffd23f', '#ffffff', '#2ed47a'];
    for (let i = 0; i < 6; i++) {
      g.fillStyle = cols[i];
      g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, r, -Math.PI / 2 + i * Math.PI / 3, -Math.PI / 2 + (i + 1) * Math.PI / 3); g.closePath(); g.fill();
    }
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(cx, cy, r * 0.18, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.55)'; g.beginPath(); g.arc(cx - r * 0.38, cy - r * 0.4, r * 0.16, 0, Math.PI * 2); g.fill();
  },
  preview: {
    back(g, w, h) {
      const sky = g.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#5fbfff'); sky.addColorStop(0.5, '#bfe8ff'); sky.addColorStop(0.52, '#1fb7b8'); sky.addColorStop(0.68, '#45d0c4');
      sky.addColorStop(0.7, '#f3d79c'); sky.addColorStop(1, '#e8c27f');
      g.fillStyle = sky; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,255,255,0.85)';
      for (const [x, y, s] of [[0.25, 0.2, 1], [0.7, 0.14, 1.3], [0.5, 0.3, 0.8]]) {
        g.beginPath(); g.ellipse(w * x, h * y, w * 0.08 * s, h * 0.035 * s, 0, 0, Math.PI * 2); g.fill();
      }
    },
    build(group, { r, depth }) {
      // a little beach ball bouncing back and forth
      const ballG = new Group();
      const cols = [0xff4f5e, 0xffffff, 0x2f8cff, 0xffd23f];
      cols.forEach((c, i) => {
        const m = new Mesh(new SphereGeometry(r * 0.2, 12, 8, i * Math.PI / 2, Math.PI / 2), toy(c, 0.4));
        ballG.add(m);
      });
      group.add(ballG);
      return {
        update(_dt, t) {
          const u = (t * 0.5) % 1, k = Math.sin(u * Math.PI);
          ballG.position.set(Math.cos(t * 0.5 * Math.PI) * r * 0.35, -r * 0.3 + k * r * 0.6, depth * (0.2 + 0.25 * k));
          ballG.rotation.set(t * 2, t * 1.3, 0);
        },
      };
    },
  },
  load: () => import('./game.js'),
};
