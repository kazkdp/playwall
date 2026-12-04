// Brick Breaker: what the wall shows before the game is opened (loaded at startup).
// The game itself is in game.js and is only loaded when its portal opens.
import { Mesh, SphereGeometry, BoxGeometry } from '@iwsdk/core';
import { RAINBOW } from '../kit.js';
import { toy, sky, stars } from '../preview-kit.js';

export default {
  id: 'bricks', title: 'Brick Breaker', color: 0x00e676, order: 30,
  icon(g, w, h) {
    const cols = ['#ff4081', '#ffc400', '#00e5ff'];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) { g.fillStyle = cols[r]; g.fillRect(w * (.2 + c * .21), h * (.22 + r * .12), w * .19, h * .09); }
    g.fillStyle = '#b2ff59'; g.beginPath(); g.arc(w * .55, h * .72, w * .07, 0, Math.PI * 2); g.fill();
  },
  preview: {
    back(g, w, h) { sky(g, w, h, '#1d1747', '#0c0a26'); stars(g, w, h, 25); },
    build(group, { r, depth }) {
      const bw = r * .32, bh = r * .13;
      const bricks = [];
      for (let row = 0; row < 3; row++) for (let c = 0; c < 4; c++) {
        const b = new Mesh(new BoxGeometry(bw * .9, bh * .85, r * .1), toy(RAINBOW[(row * 2 + c) % RAINBOW.length], .5));
        b.position.set((c - 1.5) * bw, r * .55 - row * bh, r * .05); group.add(b); bricks.push(b);
      }
      const ball = new Mesh(new SphereGeometry(r * .07, 14, 10), toy(0xffffff, .3)); group.add(ball);
      const s = { x: 0, y: -r * .3, dx: r * .55, dy: r * .75 };
      return { update(dt, t) {
        s.x += s.dx * dt; s.y += s.dy * dt;
        if (Math.abs(s.x) > r * .6) { s.dx *= -1; s.x = Math.sign(s.x) * r * .6; }
        if (s.y > r * .2 || s.y < -r * .65) { s.dy *= -1; s.y = Math.max(-r * .65, Math.min(r * .2, s.y)); }
        ball.position.set(s.x, s.y, depth * .45);
        bricks.forEach((b, i) => { b.scale.setScalar(1 + .06 * Math.max(0, Math.sin(t * 3 - i))); });
      } };
    },
  },
  load: () => import('./game.js'),
};
