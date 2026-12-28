import { Group, Mesh, TubeGeometry, CatmullRomCurve3, Vector3, TorusGeometry, CylinderGeometry, MeshBasicMaterial, OctahedronGeometry } from 'three';
import { toy } from '../preview-kit.js';

function back(g, w, h) {
  const sky = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * .62);
  sky.addColorStop(0, '#2365a2');
  sky.addColorStop(1, '#100e36');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#ffffff12';
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8;
    g.beginPath();
    g.moveTo(w / 2, h / 2);
    g.lineTo(w * (.5 + Math.cos(a)), h * (.5 + Math.sin(a)));
    g.lineTo(w * (.5 + Math.cos(a + .09)), h * (.5 + Math.sin(a + .09)));
    g.fill();
  }
}

export default {
  id: 'spark-wire', title: 'Spark Wire', order: 215, color: 0xf03241,
  board: 'carnival', room: true, hideWallOutline: true,
  icon(g, w, h) {
    back(g, w, h);
    g.lineCap = 'round';
    g.lineWidth = w * .065;
    g.strokeStyle = '#ff9855';
    g.beginPath();
    g.moveTo(0, h * .5);
    g.bezierCurveTo(w * .38, -h * .15, w * .62, h, w, h * .26);
    g.stroke();
    g.lineWidth = w * .105;
    g.strokeStyle = '#ff263c';
    g.beginPath(); g.moveTo(w * .5, h * .6); g.lineTo(w * .5, h * .88); g.stroke();
    g.lineWidth = w * .055;
    g.strokeStyle = '#ffe171';
    g.beginPath(); g.arc(w * .5, h * .39, w * .21, 0, Math.PI * 2); g.stroke();
  },
  preview: {
    back,
    build(group, { r, depth }) {
      const rig = new Group();
      rig.position.z = depth * .59;
      rig.scale.setScalar(r);
      group.add(rig);
      const wire = new CatmullRomCurve3([
        new Vector3(-1, 0, 0), new Vector3(-.62, .43, 0), new Vector3(.5, .01, 0), new Vector3(1, .32, 0),
      ]);
      const tool = new Group();
      const hoop = new Mesh(new TorusGeometry(.34, .071, 8, 30), toy(0xffce3f, .24));
      hoop.rotation.y = .64;
      const handle = new Mesh(new CylinderGeometry(.104, .117, .54, 12), toy(0xff1632, .29));
      handle.position.set(0, -.57, .08);
      tool.add(hoop, handle);
      const spark = new Mesh(new OctahedronGeometry(.135), new MeshBasicMaterial({ color: 0xff3037 }));
      rig.add(new Mesh(new TubeGeometry(wire, 32, .052, 8), toy(0xff8643, .23)), tool, spark);
      return {
        update(_, t) {
          const u = .56 + .16 * Math.sin(t * 2.7);
          wire.getPoint(u, tool.position);
          wire.getPoint(u - .33, spark.position);
          spark.rotation.z = t * 6;
        },
      };
    },
  },
  load: () => import('./game.js'),
};
