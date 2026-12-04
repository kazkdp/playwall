// Window Wipe: what the wall shows before the game is opened (loaded at startup).
// The game itself is in game.js and is only loaded when its portal opens.
import { Mesh, BoxGeometry, MeshBasicMaterial } from '@iwsdk/core';
import { hexPlate } from '../kit.js';
import { toy, wrap, sky } from '../preview-kit.js';

const circle = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };

export default {
  id: 'wipe', title: 'Window Wipe', color: 0x81d4fa, order: 70,
  // what slips out of this world into the room (see src/play/leaks.js)
  leak: ['plane', 'paper'],
  icon(g, w, h) {
    g.fillStyle = '#4fc3f7'; g.fillRect(w * .2, h * .2, w * .6, h * .6);
    g.fillStyle = '#ffd54f'; circle(g, w * .62, h * .38, w * .08);
    g.fillStyle = 'rgba(226,238,246,.95)'; g.beginPath(); g.moveTo(w * .2, h * .2); g.lineTo(w * .8, h * .2); g.lineTo(w * .8, h * .3); g.quadraticCurveTo(w * .5, h * .5, w * .2, h * .72); g.closePath(); g.fill();
    g.strokeStyle = '#f5f0e6'; g.lineWidth = w * .04; g.strokeRect(w * .2, h * .2, w * .6, h * .6);
  },
  preview: {
    back(g, w, h) {
      sky(g, w, h, '#7cc8ff', '#d9f2ff');
      g.fillStyle = '#ffe066'; g.beginPath(); g.arc(w * .72, h * .28, 26, 0, 7); g.fill();
      g.fillStyle = '#5cc46a'; g.beginPath(); g.ellipse(w * .5, h * 1.05, w * .8, h * .35, 0, 0, 7); g.fill();
      g.fillStyle = '#ff8a65'; g.fillRect(w * .26, h * .58, 52, 40); g.fillStyle = '#c0504d'; g.beginPath(); g.moveTo(w * .23, h * .58); g.lineTo(w * .26 + 26, h * .45); g.lineTo(w * .26 + 58, h * .58); g.fill();
    },
    build(group, { r, depth }) {
      const fog = hexPlate(r * 1.02, new MeshBasicMaterial({ color: 0xeef4f8, transparent: true, opacity: .6, depthWrite: false, toneMapped: false }));
      fog.position.z = depth * .35; group.add(fog);
      const sponge = new Mesh(new BoxGeometry(r * .34, r * .2, r * .14), toy(0xffd54a, .9)); group.add(sponge);
      return { update(dt, t) {
        const k = wrap(t / 4, 0, 1);
        sponge.position.set(Math.sin(t * 2.6) * r * .45, Math.cos(t * 1.3) * r * .3, depth * .35 + r * .1);
        fog.material.opacity = k < .55 ? .6 - k * .9 : Math.min(.6, .1 + (k - .55) * 1.6);
      } };
    },
  },
  load: () => import('./game.js'),
};
