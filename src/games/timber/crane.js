import * as T from 'three';
import { HOME, RADIUS, STOP } from './pendulum.js';
import { paint, finish, pool, mesh } from './art.js';

const BRASS = 0xf6af37, GLEAM = 0xffdc77, IRON = 0x313848, OAK = 0xab5229;
const H = Math.PI / 2;

function bob() {
  const a = paint(), g = new T.IcosahedronGeometry(1, 8);
  const v = g.attributes.position, p = new T.Vector3();
  for (let i = 0; i < v.count; i++) {
    p.fromBufferAttribute(v, i);
    const scale = .996 + .004 * Math.sin(34 * p.x + 11 * p.z) * Math.cos(39 * p.y - 17 * p.z);
    p.multiplyScalar(scale * RADIUS);
    v.setXYZ(i, p.x, p.y, p.z);
  }
  g.computeVertexNormals();
  a.add(g, 0xeda329, 0, 0, 0);
  for (const s of [-1, 1]) {
    a.add(new T.TorusGeometry(.107, .006, 8, 36), IRON, 0, s * .054, 0, 1, 1, 1.72, H);
    a.add(new T.TorusGeometry(.102, .002, 6, 36), GLEAM, 0, s * .067, 0, 1, 1, 1, H);
    for (let i = 0; i < 12; i++) {
      const t = i * Math.PI / 6;
      a.oval(GLEAM, Math.cos(t) * .112, s * .054, Math.sin(t) * .112, .01, .01, .01);
    }
  }
  a.drum(IRON, 0, .116, 0, .07, .024, .07);
  a.ring(IRON, 0, .139, 0, .056, .059, .10);
  return a.geometry();
}

function frame(root, width, y, base, bell) {
  const a = paint(), post = width * .46 - .038;
  const mount = Math.max(base + .029, bell.y + .119);
  for (const s of [-1, 1]) {
    const x = s * post;
    a.soft(OAK, x, (base + y) * .5, .072, .078, y - base, .106);
    a.soft(0xd98a44, x, y + .036, .20, .083, .097, .4);
    a.soft(OAK, x, y - .108, .221, .066, .355, .068, Math.PI / 4);
    const levels = [base + .029, y + .036];
    if (mount > base + .095) levels.push(mount);
    if (y - .23 > mount + .066) levels.push(y - .23);
    for (const level of levels) {
      a.soft(IRON, x, level, .077, .087, .058, .12);
      a.drum(BRASS, x, level, .14, .031, .016, .031, H);
    }
    a.drum(BRASS, x, y + .04, .396, .044, .008, .044, H);
  }
  a.soft(OAK, 0, y + .095, .343, width * .92, .088, .092);
  a.soft(BRASS, 0, y + .068, .386, width * .92, .031, .022);
  a.soft(GLEAM, 0, y + .118, .391, width * .92, .009, .012);
  a.soft(IRON, (post + bell.x) * .5, mount, .143, post - bell.x + .05, .044, .083);
  a.soft(BRASS, bell.x, mount, .222, .046, .04, .179);
  if (mount > bell.y + .119) {
    const drop = mount - bell.y - .119;
    a.drum(IRON, bell.x, mount - drop / 2, .28, .022, drop + .04, .022);
  }
  a.ring(IRON, bell.x, bell.y + .082, .28, .045, .059, .066);
  mesh(root, a.geometry(), finish(.27, false));

  const b = paint();
  b.add(new T.CylinderGeometry(.046, .071, .091, 24), BRASS, 0, .002, 0);
  b.oval(BRASS, 0, .044, 0, .091, .055, .091);
  b.drum(GLEAM, 0, -.046, 0, .164, .016, .164);
  b.drum(IRON, 0, -.056, 0, .128, .006, .128);
  b.oval(0xe34024, 0, -.071, 0, .045, .045, .045);
  // Inlaid return arrow on the front of the bell.
  b.add(new T.TorusGeometry(.024, .004, 6, 18, 5), 0x9e321c, 0, 0, .06, 1, 1, 1, -.26, 0, .31);
  b.add(new T.ConeGeometry(.012, .021, 5), 0x9e321c, .017, -.016, .066, 1, 1, 1, 0, 0, -.79);
  const chime = mesh(root, b.geometry(), finish(.64, false));
  chime.position.copy(bell);
  return chime;
}

// Shared geometry, separate materials on either side of the pane. Swap the
// moving part at the glass like a depth-window arrival.
function crossing(root, geometry, metal) {
  const near = mesh(root, geometry, finish(metal, false));
  const far = mesh(root, geometry, finish(metal));
  return (x, y, z) => {
    near.visible = z >= 0;
    far.visible = !near.visible;
    const m = near.visible ? near : far;
    m.position.set(x, y, z);
    return m;
  };
}

export function crane(root, width, height, floor, p, bell) {
  const y = p.pivotY;
  const chime = frame(root, width, y, Math.max(-height * .5 + .02, floor - .06), bell);
  const ball = crossing(root, bob(), .67);
  const cart = paint();
  cart.soft(IRON, 0, .018, 0, .113, .057, .083);
  cart.drum(BRASS, 0, -.006, 0, .048, .063, .048, H);
  cart.drum(GLEAM, 0, .018, .044, .041, .012, .041, H);
  const trolley = crossing(root, cart.geometry(), .54);
  function boom(end) {
    const a = paint(), span = Math.abs(end);
    a.soft(IRON, 0, y + .048, end / 2, .068, .045, span);
    for (const s of [-1, 1]) a.box(BRASS, s * .034, y + .052, end / 2, .008, .024, span);
    return mesh(root, a.geometry(), finish(.45, end < 0));
  }
  const arm = boom(HOME + .04), rail = boom(STOP);
  const link = paint();
  link.add(new T.TorusGeometry(.012, .0037, 5, 12), 0x424956, 0, 0, 0, 1, 1.65, 1);
  const linkGeo = link.geometry(), links = Math.round((p.chain - .142) / .034);
  const near = pool(root, linkGeo, finish(.56, false), links);
  const far = pool(root, linkGeo, finish(.56), links);
  let ring = 0;
  return {
    ring() { ring = 1; },
    update(dt) {
      ring = Math.max(0, ring - dt * 1.42);
      chime.rotation.z = .38 * ring * Math.sin(31 * ring);
      arm.position.x = rail.position.x = p.tx;
      trolley(p.tx, y, p.tz);
      const angle = Math.atan2(p.tz - p.z, y - p.y);
      ball(p.x, p.y, p.z).rotation.x = angle;
      const length = Math.hypot(p.tz - p.z, y - p.y);
      near.clear(); far.clear();
      for (let i = 0; i < links; i++) {
        const u = 1 - (1 - .142 / length) * (i + .5) / links;
        const z = p.z + u * (p.tz - p.z);
        const row = z >= 0 ? near : far;
        row.put(p.x, p.y + u * (y - p.y), z, 1, (length - .142) / (.034 * links), 1, 0xffffff, angle, (i % 2) * H);
      }
      near.flush(); far.flush();
    },
  };
}
