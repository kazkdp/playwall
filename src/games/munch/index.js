// Hub only. The full toy workshop loads on entry.
import { Group, Mesh, BoxGeometry, CylinderGeometry, CircleGeometry, TorusGeometry } from '@iwsdk/core';
import { sky, toy } from '../preview-kit.js';

export default {
  id: 'munch',
  title: 'Monster Munch',
  color: 0xff4081,
  order: 110,
  icon(c, w, h) {
    sky(c, w, h, '#6ec8ff', '#ffedab');
    c.save();
    c.scale(w, h);
    c.fillStyle = '#161438';
    c.strokeStyle = '#55ffec';
    c.lineWidth = 0.04;
    c.beginPath();
    c.ellipse(0.5, 0.77, 0.34, 0.105, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.translate(0.49, 0.45);
    c.rotate(0.42);
    c.fillStyle = '#e54135';
    c.fillRect(-0.26, -0.11, 0.52, 0.23);
    c.fillRect(-0.26, -0.25, 0.22, 0.21);
    c.fillStyle = '#273255';
    c.fillRect(0.13, -0.24, 0.09, 0.16);
    c.fillRect(-0.3, -0.3, 0.3, 0.065);
    c.fillStyle = '#ffe68d';
    c.fillRect(-0.22, -0.21, 0.13, 0.12);
    for (const x of [-0.17, 0.015, 0.19]) {
      c.beginPath();
      c.arc(x, 0.12, 0.08, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  },
  preview: {
    back(c, w, h) {
      sky(c, w, h, '#4b96dd', '#ffeba7');
    },
    build(scene, { r, depth }) {
      const engine = new Group();
      scene.add(engine);
      engine.scale.setScalar(r);
      engine.position.z = 0.49 * depth;
      const red = toy(0xe83d31),
        brass = toy(0xffbf3d),
        coal = toy(0x1d2644),
        mint = toy(0x2be5cb);
      function piece(geo, m, x, y, z, rz = 0) {
        const o = new Mesh(geo, m);
        o.position.set(x, y, z);
        o.rotation.z = rz;
        engine.add(o);
        return o;
      }
      const bore = new CylinderGeometry(0.144, 0.144, 0.44, 12);
      piece(bore, red, 0.105, 0, 0, Math.PI / 2);
      piece(new BoxGeometry(0.27, 0.376, 0.32), red, -0.225, 0.064, 0);
      piece(new BoxGeometry(0.34, 0.056, 0.36), coal, -0.225, 0.266, 0);
      piece(new BoxGeometry(0.16, 0.133, 0.33), brass, -0.225, 0.136, 0);
      piece(new CylinderGeometry(0.083, 0.048, 0.2, 10), coal, 0.195, 0.196, 0);
      const wheel = new CylinderGeometry(0.101, 0.101, 0.38, 12);
      for (const x of [-0.216, 0.023, 0.236]) piece(wheel, brass, x, -0.134, 0).rotation.x = Math.PI / 2;
      for (const o of [
        new Mesh(new CircleGeometry(0.37 * r, 28), coal),
        new Mesh(new TorusGeometry(0.37 * r, 0.025 * r, 6, 28), mint),
      ]) {
        o.position.set(0.12 * r, -0.39 * r, 0.5 * depth);
        o.rotation.x = -1.12;
        scene.add(o);
      }
      return {
        update(dt, t) {
          const k = 0.5 + 0.5 * Math.sin(t * 2.7);
          engine.rotation.set(0.13, -0.28, -0.24 - 0.64 * k);
          engine.position.y = r * (0.19 - 0.222 * k);
        },
      };
    },
  },
  load: () => import('./game.js'),
};
