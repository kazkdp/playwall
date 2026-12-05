// Flumpkin Catch: what the wall shows before the game is opened (loaded at startup).
// The game itself is in game.js and is only loaded when its portal opens.
import * as THREE from '@iwsdk/core';
import { fluffkinKit } from './fluffkin-model.js';
import { VOID_GEO, voidMaterial } from './space-hole.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// The live preview in the game's portal: a hole in deep space, and a Flumpkin
// that hops out, bounces about and hops back in.
const preview = {
  back(g, w, h) {
    const gr = g.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w * .7);
    gr.addColorStop(0, '#3b2380'); gr.addColorStop(1, '#0c0620'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff'; for (let i = 0; i < 70; i++) { g.globalAlpha = .3 + (i % 5) * .12; g.fillRect((i * 97) % w, (i * 57) % h, 2, 2); } g.globalAlpha = 1;
  },
  build(group, { r, depth }) {
    const kit = fluffkinKit({ pool: 'preview' });
    const hole = new THREE.Mesh(VOID_GEO, voidMaterial()); hole.scale.setScalar(r * .32); hole.position.set(-r * .35, r * .3, .002); group.add(hole);
    const f = kit.makeFluffkin(2, r * .2); group.add(f.root);
    const vel = V();
    return { update(dt, t) {
      kit.time.value = t; hole.material.uniforms.uTime.value = t;
      const k = (t % 3) / 3, hop = Math.abs(Math.sin(k * Math.PI * 4));
      f.root.position.set(-r * .35 + k * r * .7, -r * .45 + hop * r * .35 + (1 - Math.min(1, k * 4)) * r * .6, depth * .5);
      f.root.rotation.y = .5 - k;
      vel.set(0, Math.cos(k * Math.PI * 4) * 2, 0);
      kit.animateFluffkin(f, dt, vel, { air: hop > .2, wiggle: hop > .8 });
    } };
  },
};

export default {
  id: 'fluff', title: 'Flumpkin Catch', color: 0x9466ff, room: true, tool: 'glove', order: 80,
  icon(g, w, h) {
    g.fillStyle = '#9466ff'; g.beginPath(); g.ellipse(w * .5, h * .58, w * .3, h * .27, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff'; for (const s of [-1, 1]) { g.beginPath(); g.arc(w * (.5 + s * .11), h * .54, w * .07, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#2e1430'; for (const s of [-1, 1]) { g.beginPath(); g.arc(w * (.5 + s * .11), h * .55, w * .04, 0, Math.PI * 2); g.fill(); }
    g.strokeStyle = '#c5b0ff'; g.lineWidth = w * .03; g.beginPath(); g.moveTo(w * .5, h * .32); g.quadraticCurveTo(w * .56, h * .18, w * .52, h * .12); g.stroke();
  },
  preview,
  load: () => import('./game.js'),
};
