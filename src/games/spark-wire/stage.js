import {
  Group, MeshStandardMaterial, TubeGeometry, TorusGeometry, CylinderGeometry,
  LatheGeometry, Quaternion, Vector2, Vector3, SphereGeometry, DoubleSide, Color,
} from 'three';
import { glowPlane } from '../kit.js';
import { GRIP_Y, GRIP_Z, WIRE, SEGMENTS, at, angle } from './race.js';
import { batch, bolt, gold, red, cream, navy, wood, relief, lamp, metal, place } from './craft.js';

function glow(parent, color, size, z) {
  const halo = glowPlane(size, color);
  halo.position.z = z;
  parent.add(halo);
  return halo;
}

function sockets(root, half) {
  const brass = batch(), green = batch();
  const x = half + .044;
  // Porcelain start insulator, projecting from a lacquered mounting plate.
  for (const side of [-1, 1]) {
    brass.disc(wood, side * x, 0, -.117, .068, .035);
    brass.rim(gold, side * x, 0, -.097, .056, .004);
    brass.disc(navy, side * x, 0, -.096, .05, .007);
  }
  brass.disc(gold, -x, 0, -.048, .023, .091);
  brass.drum(gold, -x, 0, 0, .029, .151);
  green.drum(0x05e67e, -x, 0, 0, .034, .113);
  for (const y of [-.068, .068]) {
    brass.drum(gold, -x, y, 0, .038, .014);
    green.drum(0x91ffb6, -x, y * .861, 0, .036, .005);
  }
  brass.disc(gold, -x, 0, .031, .032, .012);
  brass.disc(0x093f37, -x, 0, .039, .028, .006);
  green.add(relief([[-.011, .018], [.013, 0], [-.011, -.018]], .002), 0xabffb7, -x, 0, .043);
  brass.drum(0xe57537, -half - .011, 0, 0, WIRE, .025, WIRE, Math.PI / 2);
  const start = green.build(root, lamp(0xffffff));
  start.material.vertexColors = true;
  const power = glow(root, 0x21ff86, .25, .047);
  power.position.x = -x;

  // Bent bracket carries the bell by its top eyelet.
  brass.disc(gold, x, .158, -.081, .011, .16);
  brass.bead(gold, x, .158, 0, .015);
  brass.rim(gold, x, .14, 0, .017, .005);
  brass.drum(gold, half + .016, 0, 0, .01, .035, .01, Math.PI / 2);
  brass.build(root, metal());
  const pivot = new Group();
  pivot.position.set(x, .13, 0);
  root.add(pivot);
  const bell = batch();
  const profile = [[.001, -.006], [.017, -.009], [.032, -.021], [.041, -.041],
    [.046, -.075], [.055, -.091], [.07, -.1], [.071, -.106], [.066, -.11],
    [.059, -.105], [.041, -.077], [.027, -.032], [.001, -.019]];
  bell.add(new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), 36), gold, 0, 0, 0);
  bell.drum(gold, 0, -.007, 0, .015, .019);
  bell.drum(red, 0, -.072, 0, .047, .009, .046);
  bell.drum(cream, 0, -.081, 0, .05, .003, .05);
  const body = bell.build(pivot, metal());
  body.material.side = DoubleSide;
  body.material.emissive.setHex(0xffd34b);
  const tongue = batch();
  tongue.drum(wood, 0, -.068, 0, .005, .113);
  tongue.bead(gold, 0, -.129, 0, .019);
  const clapper = tongue.build(pivot, metal());
  const flash = glow(pivot, 0xffcd30, .38, .075);
  flash.position.y = -.078;
  return (s, t) => {
    const win = s.phase === 'win';
    power.material.opacity = s.phase === 'ready' ? .52 + .23 * Math.sin(5 * t) : .12;
    const ring = win ? Math.exp(-2.2 * s.time) : 0;
    pivot.rotation.z = -.72 * ring * Math.sin(s.time * 21);
    clapper.rotation.z = .62 * ring * Math.sin(s.time * 32);
    flash.material.opacity = body.material.emissiveIntensity = ring * (1 + .75 * Math.cos(29 * s.time));
  };
}

function wand(root) {
  const tool = new Group();
  root.add(tool);
  const grip = batch();
  grip.drum(red, 0, 0, 0, .024, .112, .022);
  for (const y of [-.053, .053]) {
    grip.drum(0xac0d23, 0, y, 0, .029, .012);
    grip.drum(gold, 0, y * 1.19, 0, .025, .009);
  }
  for (let i = -3; i <= 3; i++) grip.drum(0xff3241, 0, i * .012, 0, .0248, .006);
  grip.disc(0x971325, 0, 0, .022, .018, .008);
  grip.add(bolt(.014), cream, 0, 0, .027);
  grip.bead(gold, 0, .065, 0, .013);
  const handle = grip.build(tool);
  handle.position.set(0, GRIP_Y, GRIP_Z);
  const brass = new MeshStandardMaterial({ color: 0xffc641, metalness: .62, roughness: .19, emissive: 0xff6908 });
  const hoop = place(tool, new TorusGeometry(1, .145, 12, 56), brass);
  const neck = place(tool, new CylinderGeometry(.008, .01, 1, 12), brass);
  const bottom = new Vector3(0, GRIP_Y + .065, GRIP_Z);
  const inverse = new Quaternion(), anchor = new Vector3(), up = new Vector3(0, 1, 0);
  const amber = glow(tool, 0xff730e, .207, .061);
  const hint = glow(tool, 0xff3830, .17, GRIP_Z + .03);
  hint.position.y = GRIP_Y;
  return (s, t) => {
    tool.position.set(s.x, s.y, 0);
    // Oblique threading keeps the aperture legible head-on. The axis
    // projected onto XY follows the tangent. The grip always hangs down.
    const a = angle(s.track, s.t);
    const r = (s.track.clearance + WIRE) / (1 - .145);
    hoop.rotation.set(0, 1.01 - .32 * s.t, a, 'ZYX');
    hoop.scale.setScalar(r);
    // Find a point on the front lower rim, even on nearly vertical drops.
    anchor.copy(bottom).applyQuaternion(inverse.copy(hoop.quaternion).invert());
    anchor.z = 0;
    anchor.normalize().multiplyScalar(r).applyQuaternion(hoop.quaternion);
    neck.position.copy(bottom).lerp(anchor, .5);
    anchor.sub(bottom);
    neck.scale.y = anchor.length();
    neck.quaternion.setFromUnitVectors(up, anchor.normalize());
    const shock = s.phase === 'shock' ? 1 - s.time / .4 : 0;
    brass.emissiveIntensity = .13 + 1.3 * s.warning + 3 * shock;
    amber.material.opacity = .6 * s.warning + shock;
    hint.material.opacity = !s.held && (s.phase === 'ready' || s.phase === 'race')
      ? .28 + .22 * Math.sin(t * 5) : 0;
  };
}

function capacitor(root, track, t) {
  const node = new Group();
  root.add(node);
  at(track, t, node.position);
  node.rotation.z = angle(track, t);
  const band = batch();
  for (const x of [-.013, .013]) band.drum(gold, x, 0, 0, .022, .006, .022, Math.PI / 2);
  band.build(node, metal());
  place(node, new CylinderGeometry(.019, .019, .025, 16).rotateZ(Math.PI / 2), lamp(0x35eaff));
  place(node, bolt(.012), lamp(0xffffff), 0, 0, .021);
  const halo = glow(node, 0x14cfff, .163, .026);
  return { node, halo };
}

export function stage(root, fit, courses) {
  const posts = sockets(root, fit.span / 2);
  const guide = wand(root);
  const segments = SEGMENTS / 2;
  const copper = new MeshStandardMaterial({ color: 0xff853e, metalness: .58, roughness: .21, emissive: 0x552009 });
  const hot = lamp(0xff2939);
  const rails = courses.map(track => {
    const rail = new Group();
    root.add(rail);
    const geo = new TubeGeometry(track.curve, segments, WIRE, 10);
    place(rail, geo, copper);
    const charged = place(rail, new TubeGeometry(track.curve, segments, WIRE + .0005, 8), hot);
    const nodes = track.nodes.map(t => capacitor(rail, track, t));
    return { rail, charged, nodes };
  });
  const spark = new Group();
  root.add(spark);
  const core = place(spark, new SphereGeometry(.018, 12, 8), hot);
  place(spark, bolt(.024), lamp(0xfffaca), 0, 0, .019);
  const aura = glow(spark, red, .195, .021);
  const fire = new Color(0xff0b16), ice = new Color(0x14ceff);
  return (s, t) => {
    guide(s, t);
    posts(s, t);
    const win = s.phase === 'win';
    const turn = win ? Math.max(0, (s.time - 1.21) / .59) : 0;
    const index = turn > .5 ? Math.min(s.course + 1, 3) : s.course;
    for (let i = 0; i < rails.length; i++) rails[i].rail.visible = i === index;
    const { rail, charged, nodes } = rails[index];
    rail.scale.y = Math.max(.025, Math.abs(Math.cos(turn * Math.PI)));
    charged.geometry.setDrawRange(0, Math.floor(Math.max(0, s.spark) * segments) * 8 * 6);
    charged.visible = !win && s.phase !== 'caught' && s.spark > 0;
    for (let i = 0; i < nodes.length; i++) {
      nodes[i].node.visible = turn > .5 || !((s.spent | s.missed) & (1 << i));
      nodes[i].halo.material.opacity = .68 + .22 * Math.sin(7 * t);
    }
    spark.visible = s.phase === 'race' || s.phase === 'shock';
    at(s.track, s.spark, spark.position);
    // Charge at the green socket during the starting head start.
    if (s.spark < 0) {
      spark.position.x -= .044;
      spark.position.z = .058;
    }
    hot.color.copy(s.freeze > 0 ? ice : fire);
    aura.material.color.copy(hot.color);
    aura.material.opacity = .84 + .15 * Math.sin(31 * t);
    core.scale.setScalar(1.06 + .13 * Math.sin(37 * t));
  };
}
