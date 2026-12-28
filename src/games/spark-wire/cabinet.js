import { Group, PlaneGeometry, MeshBasicMaterial, MeshStandardMaterial, SphereGeometry, CylinderGeometry, TorusGeometry, InstancedMesh, Object3D, Color } from 'three';
import { backdrop, addMat } from '../kit.js';
import { batch, bolt, gold, red, cream, navy, wood, relief, lamp, place } from './craft.js';

function velvet(g, w, h) {
  const sky = g.createRadialGradient(w / 2, h * .48, 0, w / 2, h / 2, w * .58);
  sky.addColorStop(0, '#203f6b');
  sky.addColorStop(.66, '#101f42');
  sky.addColorStop(1, '#080d27');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  g.save();
  g.translate(w / 2, h * .48);
  for (let i = 0; i < 24; i++) {
    g.rotate(Math.PI / 12);
    g.fillStyle = '#6399ea10';
    g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w, w * .13); g.fill();
  }
  g.restore();
  for (let i = 0; i < 25; i++) {
    for (let j = 0; j < 15; j++) {
      const x = (i + .5 * (j % 2)) * w / 24, y = j * h / 14;
      const big = (i * 14 + j * 17) % 13 === 0;
      const r = big ? 11 : 3;
      g.fillStyle = big ? '#98cbff77' : '#98cbff38';
      g.beginPath();
      for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4, d = k % 2 ? r * .28 : r;
        g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d * 1.5);
      }
      g.fill();
    }
  }
  for (let i = 0; i < 2; i++) {
    g.strokeStyle = i ? '#d3824355' : '#fcc969b0';
    g.lineWidth = i ? 2 : 5;
    const m = 20 + i * 11;
    g.beginPath(); g.roundRect(m, m, w - 2 * m, h - 2 * m, 60); g.stroke();
  }
}

// A shallow vaulted sign with a chased edge and porcelain lamp sockets.
function arch(trim, sockets, r, c, z) {
  const points = [[-r, .232]];
  for (let i = 0; i <= 36; i++) {
    const u = i / 18 - 1;
    const x = u * r, y = .425 - .11 * u * u - (.401 - r);
    points.push([x, y]);
    if (sockets && i % 2 === 0) sockets.push([x, y, -.022]);
  }
  points.push([r, .232]);
  trim.add(relief(points, .014, .002), c, 0, 0, z);
}

function badge(crown) {
  const b = batch();
  if (crown) {
    b.add(relief([[-.021, -.012], [-.028, .016], [-.012, .006], [0, .025],
      [.012, .006], [.028, .016], [.021, -.012]], .005), gold, 0, 0, 0);
    for (const x of [-.028, 0, .028]) b.bead(cream, x, x ? .017 : .026, .004, .003);
    b.box(gold, 0, -.018, .003, .042, .005, .005);
  } else {
    for (const x of [-.014, .014]) b.rim(gold, x, .007, 0, .008, .0026);
    b.drum(gold, 0, .006, 0, .007, .022, .016);
    b.drum(gold, 0, -.009, 0, .004, .016);
    b.box(gold, 0, -.018, 0, .024, .005, .013);
    b.drum(cream, 0, .017, 0, .017, .003);
  }
  return b;
}

export function cabinet(parent, scale) {
  const root = new Group();
  root.scale.setScalar(scale);
  parent.add(root);
  const panel = backdrop(1.046, .69, velvet, 1536);
  panel.position.set(0, -.024, -.139);
  root.add(panel);
  const b = batch(), bulbs = [];
  b.box(wood, 0, -.022, -.161, 1.065, .7, .041);
  for (const side of [-1, 1]) {
    const x = side * .511;
    b.box(wood, x, -.015, -.083, .074, .706, .143);
    b.drum(red, x, -.025, -.013, .033, .637);
    b.box(0x9e1023, x, -.025, .019, .034, .625, .008);
    for (const dx of [-.018, .018]) b.drum(gold, x + dx, -.025, .017, .0035, .622);
    for (const y of [-.325, .266]) {
      b.drum(gold, x, y, -.013, .046, .033);
      b.drum(cream, x, y + .023, -.013, .043, .011);
    }
    for (let k = 0; k < 9; k++) bulbs.push([x, -.263 + .061 * k, .024]);
    b.bead(gold, x, .344, -.038, .029);
  }
  // Sloped striped canvas, scalloped hem and a striped apron under the wooden sill.
  for (let i = 0; i < 13; i++) {
    const x = (i - 6) * .084, color = i % 2 ? cream : red;
    b.box(color, x, .287, -.09, .084, .018, .154, .47);
    b.add(new CylinderGeometry(.042, .042, .012, 16, 1, false, -Math.PI / 2, Math.PI)
      .rotateX(Math.PI / 2), color, x, .253, -.024);
    b.box(color, x, -.381, -.046, .084, .084, .091);
  }
  b.box(wood, 0, -.331, -.056, 1.13, .04, .21);
  b.box(gold, 0, -.319, .049, 1.14, .009, .011);
  b.box(red, 0, -.34, .05, 1.125, .01, .008);
  b.box(wood, 0, -.425, -.049, 1.12, .018, .129);
  b.box(gold, 0, -.415, .014, 1.118, .006, .012);
  for (let k = -7; k <= 7; k++) {
    if (k) bulbs.push([k * .07, -.381, .006]);
  }
  b.disc(gold, 0, -.377, .045, .058, .02);
  b.disc(navy, 0, -.377, .057, .05, .008);
  b.add(bolt(.038), gold, 0, -.377, .063);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const w = .069 - i * .014;
      b.box(gold, side * (.055 + w / 2), -.362 - i * .012, .053, w, .006, .006);
    }
  }

  arch(b, null, .399, wood, -.059);
  arch(b, null, .393, gold, -.052);
  arch(b, bulbs, .378, red, -.045);
  arch(b, null, .359, navy, -.038);
  // Enamel chase meter. Endpoint icons sit above a recessed brass rail.
  for (const [r, color, z] of [[.046, gold, -.019], [.041, navy, -.012]]) {
    b.box(color, 0, .237, z, .628, 2 * r, .012);
    for (const x of [-.314, .314]) b.disc(color, x, .237, z, r, .013);
  }
  b.box(0x97622b, 0, .237, -.002, .59, .006, .005);
  for (let k = -9; k <= 9; k++) b.box(cream, k * .029, .237, .002, .002, .011, .003);
  b.add(bolt(.019), red, -.316, .237, .002);
  b.add(relief([[-.018, -.01], [-.013, -.002], [-.011, .011], [0, .017],
    [.011, .011], [.013, -.002], [.018, -.01]], .003), gold, .315, .237, .002);
  b.bead(gold, .315, .222, .005, .004);
  const awards = [];
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * .093, y = .333 - x * x * .32;
    b.disc(0x442331, x, y, -.011, .039, .015);
    b.rim(gold, x, y, -.002, .037, .002);
    const award = badge(i === 3).build(root, new MeshBasicMaterial({ vertexColors: true }));
    award.position.set(x, y, .003);
    awards.push(award);
  }
  for (const [x, y, z] of bulbs) b.disc(0x76281e, x, y, z, .014, .009);
  b.build(root, new MeshStandardMaterial({ vertexColors: true, roughness: .74 }));

  const halos = new InstancedMesh(new PlaneGeometry(.078, .078), addMat(0xffb935, .43), bulbs.length);
  root.add(halos);

  const lights = new InstancedMesh(new SphereGeometry(.0103, 7, 5), lamp(0xffffff), bulbs.length);
  const dummy = new Object3D(), hot = new Color(0xfff9ca), warm = new Color(0xffb33e);
  for (let i = 0; i < bulbs.length; i++) {
    dummy.position.set(...bulbs[i]); dummy.position.z += .007;
    dummy.updateMatrix(); lights.setMatrixAt(i, dummy.matrix); lights.setColorAt(i, hot);
    dummy.position.z += .011;
    dummy.updateMatrix();
    halos.setMatrixAt(i, dummy.matrix);
  }
  root.add(lights);
  const glints = new InstancedMesh(new PlaneGeometry(.105, .105), addMat(0xffbc26, .58), 4);
  for (let i = 0; i < 4; i++) {
    dummy.position.copy(awards[i].position);
    dummy.position.z = .026;
    dummy.updateMatrix();
    glints.setMatrixAt(i, dummy.matrix);
  }
  glints.frustumCulled = false;
  root.add(glints);
  const runner = place(root, new TorusGeometry(.015, .0045, 8, 24), lamp(0xffcf3f), 0, .237, .012);
  const pursuer = place(root, bolt(.018), lamp(red), 0, .237, .018);
  let previous = -1;
  return (s, t) => {
    const win = s.phase === 'win', tick = Math.floor(t * (win ? 18 : 6));
    if (previous !== tick) {
      for (let i = 0; i < bulbs.length; i++) lights.setColorAt(i, (tick + i) % 3 ? hot : warm);
      lights.instanceColor.needsUpdate = true;
      previous = tick;
    }
    for (let i = 0; i < 4; i++) {
      const active = i < s.trophies;
      awards[i].material.color.setHex(active ? 0xffffff : 0x796986);
      awards[i].scale.setScalar(active && win && i === s.course ? 1.1 + .08 * Math.sin(18 * t) : 1);
    }
    glints.count = s.trophies;
    runner.position.x = -.274 + .548 * s.t;
    pursuer.visible = s.phase === 'race' || s.phase === 'shock';
    pursuer.position.x = -.274 + .548 * Math.max(-.065, s.spark);
    pursuer.material.color.setHex(s.freeze > 0 ? 0x59edff : 0xff303b);
  };
}
