// Reaction Lights: what the wall shows before the game is opened (loaded at startup).
// The game itself is in game.js and is only loaded when its portal opens.
import { Mesh, CylinderGeometry, MeshStandardMaterial } from '@iwsdk/core';
import { sky } from '../preview-kit.js';

export default {
  id: 'lights', title: 'Reaction Lights', color: 0x00e5ff, order: 50,
  icon(g, w, h) {
    const pads = [[.3, .36, '#00e5ff'], [.7, .4, '#ff4081'], [.5, .66, '#ffc400']];
    for (const [x, y, c] of pads) {
      g.fillStyle = c; g.beginPath(); g.arc(w * x, h * y, w * .1, 0, Math.PI * 2); g.fill();
      g.strokeStyle = c; g.lineWidth = w * .02; g.beginPath(); g.arc(w * x, h * y, w * .15, 0, Math.PI * 2); g.stroke();
    }
  },
  preview: {
    back(g, w, h) { sky(g, w, h, '#0f2a40', '#040a12'); g.strokeStyle = 'rgba(120,200,255,.12)'; g.lineWidth = 2; for (let x = 0; x < w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } },
    build(group, { r, depth }) {
      const cols = [0x00e5ff, 0xff4fa3, 0xffd23c, 0x6cff6c, 0xb388ff];
      const pads = [[-.4, .3], [.4, .3], [0, 0], [-.4, -.35], [.4, -.35]].map(([x, y], i) => {
        const m = new Mesh(new CylinderGeometry(r * .17, r * .19, r * .06, 24).rotateX(Math.PI / 2), new MeshStandardMaterial({ color: 0x24324a, roughness: .6, emissive: cols[i], emissiveIntensity: 0 }));
        m.position.set(x * r, y * r, r * .03); group.add(m); return m;
      });
      return { update(dt, t) {
        const on = Math.floor(t * 1.6) % pads.length, k = (t * 1.6) % 1;
        pads.forEach((p, i) => { const lit = i === on ? Math.sin(Math.PI * Math.min(1, k * 1.4)) : 0; p.material.emissiveIntensity = lit * 1.6; p.position.z = r * .03 + lit * depth * .15; });
      } };
    },
  },
  load: () => import('./game.js'),
};
