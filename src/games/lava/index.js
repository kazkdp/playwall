// Floor is Lava: what the wall shows before the game opens (loaded at startup).
// The game itself is in game.js and only loads when its portal opens.
import { Mesh, CylinderGeometry, OctahedronGeometry, MeshStandardMaterial } from '@iwsdk/core';
import { toy, sky } from '../preview-kit.js';

export default {
  id: 'lava', title: 'Floor is Lava', color: 0xff5a14, order: 125,
  icon(g, w, h) {
    // a glowing lava pool, two stones and an ice crystal
    const lg = g.createRadialGradient(w * 0.5, h * 0.66, 4, w * 0.5, h * 0.66, w * 0.42);
    lg.addColorStop(0, '#ffe066'); lg.addColorStop(0.45, '#ff7a12'); lg.addColorStop(1, '#a81c00');
    g.fillStyle = lg; g.beginPath(); g.ellipse(w * 0.5, h * 0.68, w * 0.42, h * 0.22, 0, 0, 7); g.fill();
    g.fillStyle = '#4a4744';
    for (const [x, y, r] of [[0.32, 0.66, 0.1], [0.62, 0.74, 0.09]]) { g.beginPath(); g.ellipse(w * x, h * y, w * r, h * r * 0.45, 0, 0, 7); g.fill(); }
    g.fillStyle = '#7fe8ff'; g.beginPath(); g.moveTo(w * 0.56, h * 0.12); g.lineTo(w * 0.66, h * 0.3); g.lineTo(w * 0.56, h * 0.5); g.lineTo(w * 0.46, h * 0.3); g.closePath(); g.fill();
    g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(w * 0.56, h * 0.12); g.lineTo(w * 0.6, h * 0.3); g.lineTo(w * 0.56, h * 0.42); g.closePath(); g.fill();
  },
  preview: {
    back(g, w, h) {
      sky(g, w, h, '#1b1214', '#3a0f04');
      const lg = g.createRadialGradient(w / 2, h, 10, w / 2, h, w * 0.7);
      lg.addColorStop(0, 'rgba(255,140,20,.9)'); lg.addColorStop(1, 'rgba(255,60,0,0)');
      g.fillStyle = lg; g.fillRect(0, 0, w, h);
    },
    build(group, { r, depth }) {
      // stones bob in the lava and a crystal spins above the middle one
      const stoneMat = toy(0x4a4744, 0.9);
      const stones = [-1, 0, 1].map(i => { const m = new Mesh(new CylinderGeometry(r * 0.16, r * 0.17, r * 0.06, 8), stoneMat); m.rotation.x = 0.5; group.add(m); return { m, i }; });
      const crystal = new Mesh(new OctahedronGeometry(r * 0.1, 0), new MeshStandardMaterial({ color: 0x8ff4ff, emissive: 0x2a8090, roughness: 0.1, flatShading: true }));
      crystal.scale.y = 1.6; group.add(crystal);
      return {
        update(dt, t) {
          for (const s of stones) s.m.position.set(s.i * r * 0.38, -r * 0.45 + Math.sin(t * 2 + s.i) * r * 0.04, depth * 0.5);
          crystal.position.set(0, -r * 0.1 + Math.sin(t * 1.8) * r * 0.05, depth * 0.5); crystal.rotation.y = t * 1.5;
        },
      };
    },
  },
  load: () => import('./game.js'),
};
