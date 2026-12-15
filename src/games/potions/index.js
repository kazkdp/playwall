// Potion Pour: light metadata & portal preview loaded at startup.
// The game itself is in game.js and loads lazily when its portal opens.
// Wall-integrated game (no `room: true`): PlayWall's Portal Unfold expands the
// apothecary backdrop directly across the full PW x PH wall surface, while 3D
// shelf ledges, bottles, pour streams, and floating corked bottles live in an
// unclipped room group (just like Throw!).
import { Group, Mesh, CylinderGeometry, BoxGeometry, MeshBasicMaterial } from '@iwsdk/core';
import { toy, sky, stars } from '../preview-kit.js';

export default {
  id: 'potions',
  title: 'Potion Pour',
  color: 0x00e5c8,
  accent: 0x493324, // Walnut around the portal and the open tree. Keep the potion colour for effects.
  hideWallOutline: true,
  order: 95,
  icon(g, w, h) {
    // Stylized tall apothecary tube with stacked glowing potion bands & brass collar
    const x = w * 0.34, bw = w * 0.32, topY = h * 0.28, bh = h * 0.56;
    g.fillStyle = '#0e122b';
    g.fillRect(x, topY, bw, bh);

    // Stacked glowing liquid bands
    g.fillStyle = '#00e5ff';
    g.fillRect(x + 4, topY + bh * 0.52, bw - 8, bh * 0.44);
    g.fillStyle = '#ff2e93';
    g.fillRect(x + 4, topY + bh * 0.18, bw - 8, bh * 0.34);

    // Crystal glass outline
    g.strokeStyle = '#c8f6ff';
    g.lineWidth = w * 0.035;
    g.strokeRect(x, topY, bw, bh);

    // Brass collar & cork
    g.fillStyle = '#d8a654';
    g.fillRect(w * 0.39, h * 0.22, w * 0.22, h * 0.07);
    g.fillStyle = '#c28346';
    g.fillRect(w * 0.43, h * 0.13, w * 0.14, h * 0.10);
  },
  preview: {
    back(g, w, h) {
      sky(g, w, h, '#191f4d', '#090b1e');
      stars(g, w, h, 42);
    },
    build(group, { r, depth }) {
      const shelf = new Group();
      shelf.position.set(0, -r * 0.30, depth * 0.45);
      group.add(shelf);

      const plank = new Mesh(new BoxGeometry(r * 1.15, r * 0.07, r * 0.30), toy(0x221b38, 0.5));
      plank.position.set(0, -r * 0.04, 0);
      shelf.add(plank);

      const makeMiniTube = (x, colBot, colTop) => {
        const b = new Group();
        b.position.set(x, r * 0.22, 0);
        const bot = new Mesh(new CylinderGeometry(r * 0.11, r * 0.11, r * 0.22, 16), toy(colBot, 0.25));
        bot.position.y = -r * 0.11;
        const top = new Mesh(new CylinderGeometry(r * 0.11, r * 0.11, r * 0.22, 16), toy(colTop, 0.25));
        top.position.y = r * 0.11;
        const collar = new Mesh(new CylinderGeometry(r * 0.09, r * 0.09, r * 0.05, 14), new MeshBasicMaterial({ color: 0xd8a654 }));
        collar.position.y = r * 0.25;
        const cork = new Mesh(new CylinderGeometry(r * 0.07, r * 0.06, r * 0.08, 12), new MeshBasicMaterial({ color: 0xc28346 }));
        cork.position.y = r * 0.32;
        b.add(bot, top, collar, cork);
        shelf.add(b);
        return b;
      };

      const left = makeMiniTube(-r * 0.24, 0x00e5ff, 0xff2e93);
      const right = makeMiniTube(r * 0.24, 0xffb300, 0x00e676);
      return {
        update(dt, t) {
          left.position.y = r * 0.22 + Math.sin(t * 2.1) * r * 0.035;
          left.rotation.z = Math.sin(t * 1.4) * 0.14;
          right.position.y = r * 0.22 + Math.cos(t * 1.9) * r * 0.035;
          right.rotation.z = -Math.sin(t * 1.6) * 0.11;
        },
      };
    },
  },
  load: () => import('./game.js'),
};
