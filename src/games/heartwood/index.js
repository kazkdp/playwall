// Heartwood (2026-12-17): Kas's living-tree version of Potion Pour. No world
// through the wall: the wall becomes one magical tree standing in the room.
// Every potion poured makes the tree burst with its light, and the canopy and
// vines grow round the player level by level until they're inside the tree.
// Light metadata & portal preview loaded at startup; game.js loads lazily.
import { Group, Mesh, CylinderGeometry, SphereGeometry, MeshBasicMaterial } from '@iwsdk/core';
import { toy, sky, stars } from '../preview-kit.js';

export default {
  id: 'heartwood',
  title: 'Heartwood',
  color: 0xffb347,
  accent: 0x3a2412, // Old bark brown.
  hideWallOutline: true,
  order: 98,
  icon(g, w, h) {
    // A trunk with a glowing heart and light in its fissures.
    g.fillStyle = '#2a1a0e';
    g.beginPath();
    g.moveTo(w * .30, h * .92); g.quadraticCurveTo(w * .40, h * .70, w * .38, h * .30);
    g.lineTo(w * .22, h * .10); g.lineTo(w * .42, h * .22); g.lineTo(w * .50, h * .06);
    g.lineTo(w * .58, h * .22); g.lineTo(w * .78, h * .10); g.lineTo(w * .62, h * .30);
    g.quadraticCurveTo(w * .60, h * .70, w * .70, h * .92);
    g.closePath(); g.fill();
    g.strokeStyle = '#ffb347'; g.lineWidth = w * .018;
    for (const x of [.44, .5, .56]) {
      g.beginPath(); g.moveTo(w * x, h * .9); g.quadraticCurveTo(w * (x + .03), h * .6, w * x, h * .3); g.stroke();
    }
    g.fillStyle = '#ffd27a';
    g.beginPath(); g.ellipse(w * .5, h * .52, w * .07, h * .11, 0, 0, Math.PI * 2); g.fill();
  },
  preview: {
    back(g, w, h) {
      sky(g, w, h, '#2b1c10', '#0b0704');
      stars(g, w, h, 30);
    },
    build(group, { r, depth }) {
      const tree = new Group();
      tree.position.set(0, -r * .2, depth * .35);
      group.add(tree);
      const trunk = new Mesh(new CylinderGeometry(r * .2, r * .3, r * 1.1, 12), toy(0x4a3020, .1));
      tree.add(trunk);
      const heart = new Mesh(new SphereGeometry(r * .1, 14, 10), new MeshBasicMaterial({ color: 0xffb347 }));
      heart.position.set(0, r * .1, r * .17);
      tree.add(heart);
      const crown = new Mesh(new SphereGeometry(r * .45, 14, 10), toy(0x3f8f3a, .2));
      crown.position.y = r * .62;
      tree.add(crown);
      return {
        update(dt, t) {
          const k = .75 + .25 * Math.sin(t * 2.4);
          heart.scale.setScalar(k);
          crown.rotation.y = Math.sin(t * .5) * .15;
        },
      };
    },
  },
  load: () => import('./game.js'),
};
