import { Group, Mesh, SphereGeometry, CylinderGeometry, TorusGeometry } from 'three';
import { sky, toy } from '../preview-kit.js';

function quarry(g, w, h) {
  sky(g, w, h, '#4bb7e9', '#ffe8ac');
  g.fillStyle = '#fff3be';
  g.beginPath(); g.arc(.28 * w, .29 * h, .12 * w, 0, 2 * Math.PI); g.fill();
  g.fillStyle = '#ca6140';
  g.fillRect(0, .45 * h, .21 * w, h * .55);
  g.fillRect(w * .72, .33 * h, .28 * w, h * .67);
  g.fillStyle = '#ffaf5a';
  g.fillRect(0, .45 * h, .21 * w, .055 * h);
  g.fillRect(w * .72, .33 * h, .28 * w, .055 * h);
  g.fillRect(0, .77 * h, w, .23 * h);
}

export default {
  id: 'timber', title: 'TIMBER!', color: 0xffa22e, order: 171, room: true,
  icon(g, w, h) {
    quarry(g, w, h);
    g.fillStyle = '#332e38'; g.fillRect(w * .47, 0, .06 * w, .48 * h);
    g.beginPath(); g.arc(.5 * w, .55 * h, .265 * w, 0, 2 * Math.PI); g.fill();
    g.fillStyle = '#ffb638';
    g.beginPath(); g.arc(.5 * w, .55 * h, .224 * w, 0, 2 * Math.PI); g.fill();
    g.fillStyle = '#332e38'; g.fillRect(w * .25, h * .55, w * .5, h * .066);
    g.fillStyle = '#fff1a8';
    g.beginPath(); g.arc(.414 * w, .436 * h, .049 * w, 0, 2 * Math.PI); g.fill();
  },
  preview: {
    back: quarry,
    build(group, { r, depth }) {
      const hook = new Group(), iron = toy(0x34323b);
      const chain = new Mesh(new CylinderGeometry(r * .03, r * .03, r * .73, 8), iron);
      const ball = new Mesh(new SphereGeometry(r * .27, 16, 12), toy(0xffb12b, .33));
      const band = new Mesh(new TorusGeometry(r * .26, r * .031, 6, 20), iron);
      chain.position.y = -.35 * r;
      ball.position.y = band.position.y = -.86 * r;
      band.rotation.x = Math.PI / 2;
      hook.position.set(0, .66 * r, depth * .49);
      hook.add(chain, ball, band);
      group.add(hook);
      return { update(_dt, t) { hook.rotation.z = Math.sin(t * 2.3) * .62; } };
    },
  },
  load: () => import('./game.js'),
};
