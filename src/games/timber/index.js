import { Color, Group, Mesh, IcosahedronGeometry, InstancedMesh, CylinderGeometry, SphereGeometry,
  TorusGeometry, Object3D } from 'three';
import { sky, toy } from '../preview-kit.js';

// Bubblegum sky, a butcher-block counter and candy-striped lip.
function counter(g, w, h) {
  sky(g, w, h, '#ff8fd6', '#fff0b8');
  g.save();
  g.scale(w, h);
  g.fillStyle = '#fff8e6';
  for (const [x, y, r] of [[.18, .2, .07], [.27, .17, .09], [.36, .21, .06], [.72, .28, .05], [.8, .25, .07]]) {
    g.beginPath(); g.arc(x, y, r, 0, 2 * Math.PI); g.fill();
  }
  g.fillStyle = '#f0b27a';
  g.fillRect(0, .82, 1, .05);
  for (let i = 0; i < 12; i++) {
    g.fillStyle = ['#ff5fa8', '#fff7fb', '#4fe3c9', '#fff7fb'][i % 4];
    g.fillRect(i / 12, .87, 1 / 12, .13);
  }
  g.restore();
}

export default {
  id: 'timber', title: 'SNACK SMASH!', color: 0xff5fa8, order: 171, room: true,
  icon(g, w, h) {
    counter(g, w, h);
    g.save();
    g.scale(w, h);
    // A jelly face peeks out from behind a towering neon pancake stack.
    g.fillStyle = '#b45cff';
    g.beginPath(); g.ellipse(.8, .74, .13, .16, 0, 0, 2 * Math.PI); g.fill();
    g.fillStyle = '#fff';
    for (const x of [.76, .84]) { g.beginPath(); g.ellipse(x, .68, .022, .03, 0, 0, 2 * Math.PI); g.fill(); }
    g.fillStyle = '#2a0b2e';
    for (const x of [.765, .845]) { g.beginPath(); g.arc(x, .69, .012, 0, 2 * Math.PI); g.fill(); }
    g.beginPath(); g.ellipse(.8, .77, .03, .02, 0, 0, Math.PI); g.fill();
    for (let i = 0; i < 7; i++) {
      const y = .8 - i * .068, x = .58 + .01 * i;
      g.fillStyle = i % 3 === 2 ? '#c8641c' : '#f7c35c';
      g.beginPath(); g.ellipse(x, y, .14, .036, 0, 0, 2 * Math.PI); g.fill();
      g.fillStyle = '#ffe9a8';
      g.beginPath(); g.ellipse(x - .02, y - .012, .09, .012, 0, 0, 2 * Math.PI); g.fill();
    }
    g.fillStyle = '#fff09a'; g.fillRect(.6, .3, .08, .045);
    g.fillStyle = '#ff2a4a'; g.beginPath(); g.arc(.55, .32, .035, 0, 2 * Math.PI); g.fill();
    // A streak from the edge leads the eye to the incoming ball.
    g.translate(.3, .48);
    g.rotate(.26);
    g.fillStyle = '#23efff';
    g.beginPath(); g.moveTo(-.36, 0); g.lineTo(0, -.09); g.lineTo(0, .09); g.fill();
    g.strokeStyle = '#492844';
    g.lineWidth = .018;
    g.scale(.78, .78);
    const gold = g.createRadialGradient(-.08, -.1, .02, -.05, -.08, .3);
    gold.addColorStop(0, '#fffabb'); gold.addColorStop(.49, '#ffbf33'); gold.addColorStop(1, '#b14916');
    g.fillStyle = gold;
    g.beginPath(); g.arc(0, 0, .2, 0, 2 * Math.PI); g.fill(); g.stroke();
    g.fillStyle = '#0bdfee'; g.fillRect(-.2, -.018, .4, .036);
    g.fillStyle = '#e3ffff'; g.fillRect(-.2, -.007, .4, .014);
    g.restore();
  },
  preview: {
    back: counter,
    build(group, { r, depth }) {
      const shot = new Group(), glow = toy(0x21f7ff), brass = toy(0xffbc32, .3);
      glow.emissive.setHex(0x009baa);
      const ball = new Mesh(new IcosahedronGeometry(r * .135, 2), brass);
      const band = new Mesh(new TorusGeometry(r * .134, r * .014, 6, 20), glow);
      band.rotation.x = Math.PI / 2;
      ball.add(band);
      const trail = new Mesh(new CylinderGeometry(r * .055, 0, r * .3, 8), glow);
      trail.position.x = -.24 * r;
      trail.rotation.z = -Math.PI / 2;
      shot.rotation.z = .26;
      shot.add(ball, trail);
      const stack = new InstancedMesh(new CylinderGeometry(.5, .5, 1, 18), toy(0xffffff, .35), 7);
      stack.geometry.addEventListener('dispose', () => stack.dispose());
      const pose = new Object3D(), c = new Color();
      for (let i = 0; i < 7; i++) {
        pose.position.set(.01 * i * r, (.05 + .1 * i) * r, 0);
        pose.scale.set(.44 * r, (i % 3 === 2 ? .05 : .09) * r, .44 * r);
        pose.updateMatrix();
        stack.setMatrixAt(i, pose.matrix);
        stack.setColorAt(i, c.setHex(i % 3 === 2 ? 0xc8641c : 0xf7c35c));
      }
      const jelly = new Mesh(new SphereGeometry(r * .2, 20, 14), toy(0xb45cff, .2));
      jelly.scale.set(1, 1.15, .9);
      jelly.position.set(.32 * r, -.42 * r, -depth * .05);
      const eyes = new InstancedMesh(new SphereGeometry(r * .035, 10, 8), toy(0x1a0b1e, .2), 2);
      eyes.geometry.addEventListener('dispose', () => eyes.dispose());
      for (let i = 0; i < 2; i++) {
        pose.position.set(.27 * r + .1 * r * i, -.35 * r, depth * .1 + r * .12);
        pose.scale.setScalar(1);
        pose.updateMatrix();
        eyes.setMatrixAt(i, pose.matrix);
      }
      const snack = new Group();
      snack.add(stack);
      snack.position.set(.05 * r, -.6 * r, depth * .12);
      group.add(shot, snack, jelly, eyes);
      return { update(_dt, t) {
        const u = Math.min(1, (t % 1.6) / .9);
        shot.position.set((-.67 + .64 * u) * r, (-.42 + .17 * u) * r, depth * (.67 - .45 * u));
        shot.scale.setScalar(Math.max(.001, Math.min(1, u * 8, (1 - u) * 10)));
        ball.rotation.z = -t * 8;
        snack.rotation.z = .12 * Math.sin(t * 2.3 - .5);
        jelly.scale.y = 1.15 + .08 * Math.sin(t * 5);
        ball.rotation.y = t * .7;
      } };
    },
  },
  load: () => import('./game.js'),
};
