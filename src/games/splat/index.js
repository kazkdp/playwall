// Splat Attack: what the wall shows before the game is opened (loaded at startup).
// The game itself is in game.js and is only loaded when its portal opens.
import { Group, Mesh, SphereGeometry } from '@iwsdk/core';
import { toy, sky } from '../preview-kit.js';
import { drawBug } from './bug-art.js';

export default {
  id: 'splat', title: 'Splat Attack', color: 0x76ff03, order: 20,
  // what slips out of this world into the room (see src/play/leaks.js)
  leak: ['butterflies', 'paper'],
  icon(g, w, h) { g.save(); g.translate(0, h * .04); drawBug(g, w, '#69f0ae', '#00a152'); g.restore(); },
  preview: {
    back(g, w, h) {
      sky(g, w, h, '#a8e07a', '#5fb35a');
      g.fillStyle = 'rgba(40,110,50,.35)';
      for (let i = 0; i < 14; i++) { g.save(); g.translate((i * 71) % w, (i * 43) % h); g.rotate(i); g.beginPath(); g.ellipse(0, 0, 22, 9, 0, 0, 7); g.fill(); g.restore(); }
    },
    build(group, { r, depth }) {
      const bug = new Group();
      const shell = new Mesh(new SphereGeometry(r * .2, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), toy(0xe8362c, .4)); shell.rotation.x = Math.PI / 2; shell.scale.set(1, 1, .75);
      const head = new Mesh(new SphereGeometry(r * .09, 12, 10), toy(0x222222)); head.position.set(r * .2, 0, r * .03);
      bug.add(shell, head);
      for (const [x, y] of [[.05, .09], [-.07, .1], [.05, -.09], [-.07, -.1], [-.12, 0]]) { const d = new Mesh(new SphereGeometry(r * .035, 8, 6), toy(0x222222)); d.position.set(x * r * 1.4, y * r * 1.4, r * .13); bug.add(d); }
      for (const e of [-1, 1]) { const eye = new Mesh(new SphereGeometry(r * .025, 8, 6), toy(0xffffff)); eye.position.set(r * .26, e * r * .04, r * .08); bug.add(eye); }
      bug.position.z = .01; group.add(bug);
      const leaf = (x, y, z, s, a) => { const l = new Mesh(new SphereGeometry(r * .2, 12, 8), toy(0x3fa34d, .7)); l.scale.set(s * 1.6, s * .6, .25); l.position.set(x * r, y * r, z * depth); l.rotation.z = a; group.add(l); };
      leaf(-.55, -.5, .55, 1, .5); leaf(.6, .55, .4, .8, -.4);
      return { update(dt, t) {
        const a = t * .9; bug.position.x = Math.cos(a) * r * .45; bug.position.y = Math.sin(a * 1.0) * r * .35;
        bug.rotation.z = a + Math.PI / 2 + Math.sin(t * 9) * .08;
      } };
    },
  },
  load: () => import('./game.js'),
};
