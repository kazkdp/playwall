// Meteor Shower: what the wall shows before the game is opened (loaded at startup).
// The game itself is in game.js and is only loaded when its portal opens.
import { Group, Mesh, SphereGeometry, PlaneGeometry, MeshBasicMaterial, AdditiveBlending } from '@iwsdk/core';
import { textures } from '../kit.js';
import { toy, wrap, sky, stars } from '../preview-kit.js';

export default {
  id: 'meteors', title: 'Meteor Shower', color: 0xff6d00, order: 40,
  // what slips out of this world into the room (see src/play/leaks.js)
  leak: ['comet', 'comet', 'paper'],
  icon(g, w, h) {
    g.fillStyle = '#3b7d4f'; g.beginPath(); g.ellipse(w * .5, h * 1.05, w * .5, h * .3, 0, 0, Math.PI * 2); g.fill();
    for (const [x, y, s] of [[.38, .32, 1], [.66, .5, .75]]) {
      const gr = g.createLinearGradient(w * (x - .22 * s), h * (y - .22 * s), w * x, h * y);
      gr.addColorStop(0, 'rgba(255,145,0,0)'); gr.addColorStop(1, 'rgba(255,170,60,.95)');
      g.strokeStyle = gr; g.lineWidth = w * .07 * s; g.lineCap = 'round';
      g.beginPath(); g.moveTo(w * (x - .22 * s), h * (y - .22 * s)); g.lineTo(w * x, h * y); g.stroke();
      g.fillStyle = '#8d6e63'; g.beginPath(); g.arc(w * x, h * y, w * .07 * s, 0, Math.PI * 2); g.fill();
    }
  },
  preview: {
    back(g, w, h) {
      sky(g, w, h, '#120c3a', '#2d2470'); stars(g, w, h, 60);
      g.fillStyle = '#2fae5e'; g.beginPath(); g.ellipse(w * .5, h * 1.02, w * .7, h * .2, 0, 0, 7); g.fill();
      g.fillStyle = '#1b2a4a'; for (const [x, bw, bh] of [[.3, 18, 30], [.42, 14, 44], [.55, 20, 26], [.66, 12, 36]]) g.fillRect(w * x, h * .86 - bh, bw, bh);
      g.fillStyle = '#ffd86b'; for (const [x, y] of [[.31, .8], [.44, .76], [.57, .82], [.67, .78]]) g.fillRect(w * x, h * y, 4, 4);
    },
    build(group, { r, depth }) {
      const rock = new Mesh(new SphereGeometry(r * .13, 14, 10), toy(0xff7a3d, .7));
      const tail = new Mesh(new PlaneGeometry(r * .25, r * .9), new MeshBasicMaterial({ map: textures().glow, color: 0xffa25c, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
      tail.position.y = r * .42; rock.add(tail);
      const m = new Group(); m.add(rock); m.rotation.z = .6; group.add(m);
      return { update(dt, t) {
        const k = wrap(t / 2.4, 0, 1);
        m.position.set(r * (.7 - 1.3 * k), r * (.85 - 1.55 * k), depth * (.3 + .4 * k));
        rock.scale.setScalar(k > .9 ? Math.max(.001, (1 - k) * 10) : Math.min(1, k * 8));
      } };
    },
  },
  load: () => import('./game.js'),
};
