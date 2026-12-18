import { BoxGeometry, Color, Group, Mesh, IcosahedronGeometry, InstancedMesh,
  CylinderGeometry, TorusGeometry, Object3D } from 'three';
import { sky, toy } from '../preview-kit.js';

function quarry(g, w, h) {
  sky(g, w, h, '#35a8d6', '#fff2be');
  g.save();
  g.scale(w, h);
  g.fillStyle = '#fff5bc';
  g.beginPath(); g.arc(.32, .34, .156, 0, 2 * Math.PI); g.fill();
  for (const x of [.12, .62]) {
    g.fillStyle = '#fff6db';
    for (let j = 0; j < 3; j++) {
      g.beginPath();
      g.ellipse(x + .062 * j, .33 - .13 * x, .081, j === 1 ? .054 : .029, 0, 0, 2 * Math.PI);
      g.fill();
    }
  }
  for (let i = 0; i < 3; i++) {
    const ink = ['#db8864', '#ad4e3b', '#603347'][i];
    for (let j = 0; j < 7; j++) {
      const x = j * .166 - .113;
      const y = .68 + .159 * i - .76 * Math.abs(x - .4) + .085 * Math.sin(j * 5 + i);
      g.fillStyle = ink;
      g.fillRect(x, y, .213, 1);
      g.fillStyle = i === 2 ? '#d16c41' : '#ffbb65';
      g.fillRect(x - .014, y, .237, .038);
      g.fillRect(x + .029, y + .074, .067, .014);
    }
  }
  g.restore();
}

export default {
  id: 'timber', title: 'TIMBER!', color: 0xffa22e, order: 171, room: true,
  icon(g, w, h) {
    quarry(g, w, h);
    g.save();
    g.scale(w, h);
    for (let i = 0; i < 3; i++) {
      g.fillStyle = ['#108e94', '#ffbd47', '#dc4730'][i];
      g.fillRect(.583, .673 - .107 * i, .186, .1);
    }
    g.translate(.55, -.045);
    g.rotate(.19);
    g.strokeStyle = '#352a35';
    g.lineWidth = .033;
    for (let i = 0; i < 4; i++) {
      g.beginPath(); g.ellipse(0, i * .109, .032, .071, 0, 0, 2 * Math.PI); g.stroke();
    }
    g.translate(0, .602);
    const gold = g.createRadialGradient(-.096, -.116, .02, -.066, -.1, .33);
    gold.addColorStop(0, '#fffabb'); gold.addColorStop(.49, '#ffbf33'); gold.addColorStop(1, '#b14916');
    g.fillStyle = gold;
    g.beginPath(); g.arc(0, 0, .253, 0, 2 * Math.PI); g.fill(); g.stroke();
    g.fillStyle = '#352a35'; g.fillRect(-.266, -.013, .532, .069);
    g.fillStyle = '#fff6ab';
    for (let i = -1; i <= 1; i++) {
      g.beginPath(); g.arc(i * .168, .019, .016, 0, 2 * Math.PI); g.fill();
    }
    g.restore();
  },
  preview: {
    back: quarry,
    build(group, { r, depth }) {
      const hook = new Group(), iron = toy(0x34323b), brass = toy(0xffbc32, .32);
      brass.flatShading = true;
      const chain = new Mesh(new CylinderGeometry(r * .03, r * .03, r * .73, 8), iron);
      const ball = new Mesh(new IcosahedronGeometry(r * .284, 2), brass);
      const band = new Mesh(new TorusGeometry(r * .272, r * .035, 6, 20), iron);
      chain.position.y = -.35 * r;
      ball.position.y = band.position.y = -.86 * r;
      band.rotation.x = Math.PI / 2;
      hook.position.set(0, .66 * r, depth * .62);
      hook.add(chain, ball, band);
      const stack = new InstancedMesh(new BoxGeometry(.47 * r, .21 * r, depth * .22), toy(0xffffff), 4);
      stack.geometry.addEventListener('dispose', () => stack.dispose());
      const pose = new Object3D(), colors = [0x20bbbb, 0xf55438, 0xffbc30, 0x23a3b9];
      for (let i = 0; i < 4; i++) {
        pose.position.y = (.11 + .224 * i) * r;
        pose.rotation.y = (i % 2 - .5) * .24;
        pose.updateMatrix();
        stack.setMatrixAt(i, pose.matrix);
        stack.setColorAt(i, new Color(colors[i]));
      }
      stack.position.set(.18 * r, -.55 * r, depth * .183);
      group.add(hook, stack);
      return { update(_dt, t) {
        hook.rotation.z = Math.sin(t * 2.3) * .65;
        stack.rotation.z = .134 * Math.sin(t * 2.3 - .51);
        ball.rotation.y = t * .7;
      } };
    },
  },
  load: () => import('./game.js'),
};
