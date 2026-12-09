import { Mesh, SphereGeometry, MeshStandardMaterial } from '@iwsdk/core';

export default {
  id: 'seal-volleyball', title: 'Seal Volleyball', color: 0x26c8c4, order: 130, room: true,
  icon(g, w, h) {
    g.fillStyle = '#147a8c'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#42494d';
    g.beginPath(); g.ellipse(w * .5, h * .78, w * .24, h * .34, 0, 0, 7); g.fill();
    g.fillStyle = '#bbbcb1';
    g.beginPath(); g.ellipse(w * .5, h * .61, w * .15, h * .08, 0, 0, 7); g.fill();
    g.fillStyle = '#1d2326';
    g.beginPath(); g.arc(w * .5, h * .57, w * .035, 0, 7); g.fill();
    g.fillStyle = '#ffbb54';
    g.beginPath(); g.arc(w * .5, h * .33, w * .16, 0, 7); g.fill();
  },
  preview: {
    back(g, w, h) {
      const sky = g.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#c7e5e5'); sky.addColorStop(.52, '#8bbdcb');
      sky.addColorStop(.53, '#259ca0'); sky.addColorStop(1, '#075267');
      g.fillStyle = sky; g.fillRect(0, 0, w, h);
    },
    build(group, { r, depth }) {
      const ball = new Mesh(new SphereGeometry(r * .22, 20, 12),
        new MeshStandardMaterial({ color: 0xffbb54, roughness: .65 }));
      ball.position.z = depth * .4; group.add(ball);
      return { update(dt, t) { ball.position.y = (Math.abs(Math.sin(t * 1.5)) * .65 - .3) * r; } };
    },
  },
  load: () => import('./game.js'),
};
