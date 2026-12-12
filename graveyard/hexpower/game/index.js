// Hex Power: what the wall shows before the game is opened (loaded at startup).
// The game itself is in game.js and is only loaded when its portal opens.
import * as THREE from '@iwsdk/core';

const preview = {
  back(g, w, h) {
    const gr = g.createRadialGradient(w / 2, h / 2, 6, w / 2, h / 2, w * .62);
    gr.addColorStop(0, '#0f2530'); gr.addColorStop(1, '#060d12'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(64,196,255,0.25)'; g.lineWidth = 3;
    for (let i = 0; i < 14; i++) { let x = (i * 71) % w, y = (i * 43) % h; g.beginPath(); g.moveTo(x, y); x += 40; g.lineTo(x, y); y += 30; g.lineTo(x, y); g.stroke(); }
  },
  build(group, { r, depth }) {
    const cols = [0xd500f9, 0x00b0ff, 0xd500f9, 0xffc400, 0xd500f9, 0x00e676];
    const geo = new THREE.CylinderGeometry(r * .17, r * .17, r * .06, 6).rotateX(Math.PI / 2);
    const tiles = cols.map((c, i) => {
      const a = i / cols.length * Math.PI * 2;
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: .8, roughness: .2 }));
      m.position.set(Math.cos(a) * r * .58, Math.sin(a) * r * .58, depth * .35); group.add(m);
      return m;
    });
    const core = new THREE.Mesh(new THREE.CylinderGeometry(r * .26, r * .26, r * .08, 6).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x0a161c, emissive: 0xd500f9, emissiveIntensity: .3 }));
    core.position.z = depth * .3; group.add(core);
    return { update(dt, t) {
      tiles.forEach((m, i) => { const on = (Math.floor(t * 1.5) + i) % 3 === 0; m.scale.setScalar(on ? 1.15 + Math.sin(t * 8) * .05 : .9); m.material.emissiveIntensity = on ? 1.4 : .4; });
      core.material.emissiveIntensity = .3 + .3 * Math.sin(t * 3);
    } };
  },
};

export default {
  id: 'hexpower', title: 'Hex Power', color: 0x00e5ff, order: 90,
  icon(g, w, h) {
    g.fillStyle = '#0f2530'; g.fillRect(0, 0, w, h);
    const hx = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.fill(); };
    hx(w / 2, h / 2, w * .18, '#d500f9');
    [[.22, .3, '#d500f9'], [.78, .3, '#00b0ff'], [.22, .7, '#ffc400'], [.78, .7, '#d500f9']].forEach(([x, y, c]) => hx(w * x, h * y, w * .1, c));
  },
  preview,
  load: () => import('./game.js'),
};
