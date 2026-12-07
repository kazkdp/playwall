// Beat Smash: what the wall shows before the game is opened (loaded at startup).
// The game itself is in game.js (with audio.js, songs.js, layout.js) and is
// only loaded when its portal opens.
import { Mesh, BoxGeometry, PlaneGeometry, MeshStandardMaterial, MeshBasicMaterial, AdditiveBlending } from '@iwsdk/core';
import { sky, stars, wrap } from '../preview-kit.js';

const CYAN = 0x00f0ff, MAGENTA = 0xff2a85;

export default {
  id: 'beatsmash', title: 'Beat Smash', color: 0xff2a85, order: 110,
  icon(g, w, h) {
    // equaliser bars behind two glowing blocks
    const bars = [.35, .6, .85, .55, .4, .7, .9, .5];
    bars.forEach((v, i) => { g.fillStyle = i % 2 ? '#7a5cff' : '#3fd8ff'; g.globalAlpha = .55; g.fillRect(w * (.12 + i * .1), h * (.86 - v * .5), w * .06, h * v * .5); });
    g.globalAlpha = 1;
    const cube = (x, y, s, c) => { g.fillStyle = c; g.shadowColor = c; g.shadowBlur = w * .06; g.beginPath(); g.roundRect(w * (x - s / 2), h * (y - s / 2), w * s, h * s, w * s * .22); g.fill(); g.shadowBlur = 0; g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(w * x, h * y, w * s * .18, 0, Math.PI * 2); g.fill(); };
    cube(.36, .42, .26, '#00f0ff'); cube(.66, .5, .26, '#ff2a85');
  },
  preview: {
    back(g, w, h) { sky(g, w, h, '#1c1650', '#05041a'); stars(g, w, h, 50); },
    build(group, { r, depth }) {
      const geo = new BoxGeometry(r * .2, r * .2, r * .2);
      const cubes = [CYAN, MAGENTA, CYAN, MAGENTA].map((c, i) => {
        const m = new Mesh(geo, new MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: .8, roughness: .3 }));
        group.add(m); return { m, x: (i - 1.5) * r * .38, ph: i * .27 };
      });
      const barMat = new MeshBasicMaterial({ color: 0x7a5cff, transparent: true, opacity: .7, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
      const bars = [];
      for (let i = 0; i < 7; i++) { const b = new Mesh(new PlaneGeometry(r * .1, r * .5), barMat); b.position.set((i - 3) * r * .15, -r * .62, r * .02); group.add(b); bars.push(b); }
      return { update(dt, t) {
        for (const c of cubes) {
          const k = wrap(t / 1.6 + c.ph, 0, 1);
          c.m.position.set(c.x, -r * .1 + Math.sin(k * Math.PI) * r * .15, depth * (.1 + .8 * k));
          c.m.rotation.set(t * 1.1 + c.ph * 5, t * .8, 0);
          c.m.scale.setScalar(k > .85 ? Math.max(.001, (1 - k) / .15) : Math.min(1, k * 6));
        }
        const beat = Math.exp(-wrap(t * 1.6, 0, 1) * 4);
        bars.forEach((b, i) => { b.scale.y = .3 + beat * (.9 - Math.abs(i - 3) * .18) + .1 * Math.sin(t * 5 + i); b.position.y = -r * .62 - r * .25 * (1 - b.scale.y); });
      } };
    },
  },
  load: () => import('./game.js'),
};
