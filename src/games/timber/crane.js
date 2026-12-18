import * as T from 'three';
import { HOME, STOP } from './pendulum.js';
import { paint, finish, pool, mesh } from './art.js';

const BRASS = 0xf6af37, GLEAM = 0xffdc77, IRON = 0x313848, OAK = 0xab5229;
const H = Math.PI / 2;

function baked(parent, kit, name, recessed = false) {
  const part = kit.part(name, recessed);
  const m = mesh(parent, part.geometry, part.material);
  m.name = name;
  return m;
}

function frame(root, kit, width, y, base, bell) {
  const a = paint(), post = width * .46 - .0475;
  const mount = Math.max(base + .025, bell.y + .115);
  for (const s of [-1, 1]) {
    const x = s * post;
    const leg = baked(root, kit, s < 0 ? 'PostLeft' : 'PostRight');
    leg.position.set(x, base, 0);
    leg.scale.y = y - base;
    a.soft(OAK, x, y + .015, .212, .087, .084, .36);
    a.soft(OAK, x, y - .104, .209, .064, .326, .06, Math.PI / 4);
    a.soft(IRON, x, y + .021, .136, .094, .096, .054);
    a.drum(BRASS, x, y + .016, .393, .044, .012, .044, H);
  }
  const beam = baked(root, kit, 'CrossBeam');
  beam.position.set(0, y + .105, .345);
  beam.scale.x = width * .92;
  a.soft(IRON, (post + bell.x) / 2, mount, .143, post - bell.x + .05, .04, .083);
  a.soft(BRASS, bell.x, mount, .222, .046, .04, .179);
  const drop = mount - bell.y - .085;
  a.drum(IRON, bell.x, mount - drop / 2, bell.z, .022, drop + .015, .022);
  const chime = baked(root, kit, 'ResetBell');
  chime.position.set(bell.x, bell.y + .085, bell.z);

  const rackY = Math.max(base + .085, bell.y + .064);
  a.soft(OAK, -post, rackY, .153, .092, .251, .058);
  a.soft(BRASS, -post, rackY, .182, .073, .236, .009);
  for (let i = 0; i < 6; i++) a.drum(IRON, -post, rackY + (i - 2.5) * .037, .189, .031, .01, .031, H);
  mesh(root, a.geometry(), finish(.28, false));
  const gold = finish(0, false, true), gem = paint();
  gem.add(new T.OctahedronGeometry(1), 0xffffff, 0, 0, 0);
  const lights = pool(root, gem.geometry(), gold, 6);
  const crown = paint();
  for (let i = -1; i <= 1; i++) {
    crown.add(new T.OctahedronGeometry(1), i ? BRASS : GLEAM, .024 * i, 0, 0, .014, i ? .024 : .032, .012, 0, 0, -.4 * i);
  }
  crown.soft(GLEAM, 0, -.014, 0, .065, .012, .017);
  const crest = mesh(root, crown.geometry(), gold);
  crest.position.set(-post, rackY + .137, .20);
  let pulse = 0, shake = 0, ring = 0, clears = 0;
  return {
    clear() { clears++; pulse = .68; },
    recoil() { shake = .12; },
    ring() { ring = .72; },
    tick(dt) {
      pulse = Math.max(0, pulse - dt);
      ring = Math.max(0, ring - dt);
      shake = Math.max(0, shake - dt);
      const wobble = shake / .12 * Math.sin((.12 - shake) * 139);
      root.position.set(.003 * wobble, 0, .006 * wobble);
      chime.rotation.z = .49 * ring * Math.sin((.72 - ring) * 31) + .07 * wobble;
      const count = clears ? (clears - 1) % 6 + 1 : 0;
      const pop = 1 + pulse * Math.abs(Math.sin(pulse * 15));
      crest.visible = count === 6;
      crest.scale.setScalar(pop);
      lights.clear();
      for (let i = 0; i < count; i++) {
        const r = .014 * pop;
        lights.put(-post, rackY + (i - 2.5) * .037, .20, r, r, r, pulse > .2 ? 0xfff7b3 : 0xffaf21);
      }
      lights.flush();
    },
  };
}

// Use the glass-local Z coordinate of each vertex, including the rotating
// and stretching decorations. Only draw both halves during the crossing.
function clip(mat, far, plane) {
  mat.customProgramCacheKey = () => far ? 'timber-in' : 'timber-out';
  mat.onBeforeCompile = shader => {
    shader.uniforms.uPlane = { value: plane };
    shader.vertexShader = 'uniform vec4 uPlane; varying float vGlass;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n vGlass = dot(uPlane, modelMatrix * vec4(position,1.0));');
    shader.fragmentShader = 'varying float vGlass;\n' + shader.fragmentShader.replace(
      '#include <clipping_planes_fragment>', far ? 'if(vGlass >= 0.0) discard;' : 'if(vGlass < 0.0) discard;');
  };
  return mat;
}

function crossing(parent, kit, name, reach, plane) {
  function half(far) {
    const m = baked(parent, kit, name, far);
    clip(m.material, far, plane);
    return m;
  }
  const near = half(false), far = half(true);
  return {
    near, far,
    move(x, y, z, angle = 0, squash = 0) {
      near.visible = z > -reach; far.visible = z < reach;
      near.position.set(x, y, z); far.position.copy(near.position);
      near.rotation.x = far.rotation.x = angle;
      near.scale.set(1 + squash, 1 - squash, 1);
      far.scale.copy(near.scale);
    },
  };
}

function coatings() {
  const goo = paint(), jewel = paint(), gong = paint();
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI / 5, c = Math.cos(a), s = Math.sin(a);
    goo.oval(i % 2 ? 0x58e76b : 0x17c874, .084 * c, .072, .084 * s, .079, .072, .079);
    goo.oval(0x31db78, .119 * c, .034 - .013 * (i % 3), .119 * s, .033, .104 + .031 * (i % 3), .033);
  }
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    jewel.add(new T.OctahedronGeometry(), i % 2 ? 0x40e9fc : 0xacfffb,
      .164 * Math.cos(a), .044 * Math.sin(2 * a), .164 * Math.sin(a), .022, .046, .022, 0, a, .32);
  }
  for (let i = 0; i < 3; i++) gong.add(new T.TorusGeometry(.146 + .012 * i, .0033, 5, 36),
    i === 1 ? 0xffffb0 : 0xffbd38, 0, 0, 0, 1, 1, 1, .45 * i, 0, .6 * i);
  return { goo: goo.geometry(), jewel: jewel.geometry(), gong: gong.geometry() };
}

function coating(parent, far, plane, shapes) {
  const bright = clip(finish(0, far, true), far, plane);
  const slime = mesh(parent, shapes.goo, clip(finish(.14, far), far, plane));
  const shards = mesh(parent, shapes.jewel, bright);
  const halo = mesh(parent, shapes.gong, bright);
  return (kind, t) => {
    slime.visible = kind === 'slime';
    shards.visible = kind === 'crystal';
    halo.visible = kind === 'gong';
    slime.scale.y = 1 + .075 * Math.sin(t * 9);
    shards.rotation.y = t * 6;
    halo.rotation.z = t * 2;
    halo.scale.setScalar(1 + .06 * Math.sin(t * 8));
  };
}

export function crane(root, width, height, floor, p, bell, kit) {
  const y = p.pivotY;
  const wood = new T.Group();
  root.add(wood);
  const gantry = frame(wood, kit, width, y, Math.max(-height * .5 + .02, floor - .06), bell);
  const plane = new T.Vector4(), inverse = new T.Matrix4(), shapes = coatings();
  const ball = crossing(root, kit, 'WreckingBall', .22, plane);
  const trolley = crossing(root, kit, 'Trolley', .061, plane);
  const roomCoat = coating(ball.near, false, plane, shapes);
  const quarryCoat = coating(ball.far, true, plane, shapes);
  function boom(end) {
    const a = paint(), span = Math.abs(end);
    a.soft(IRON, 0, y + .079, end / 2, .061, .034, span);
    for (const s of [-1, 1]) a.box(BRASS, s * .031, y + .082, end / 2, .008, .017, span);
    return mesh(root, a.geometry(), finish(.45, end < 0));
  }
  const arm = boom(HOME + .04), rail = boom(STOP);
  const link = paint();
  link.add(new T.TorusGeometry(.012, .0037, 5, 12), 0x424956, 0, 0, 0, 1, 1.65, 1);
  const linkGeo = link.geometry(), links = Math.round((p.chain - .15) / .034);
  const near = pool(root, linkGeo, finish(.56, false), links);
  const far = pool(root, linkGeo, finish(.56), links);
  let bounce = 0;
  return {
    ...gantry,
    boing() { bounce = .16; },
    update(dt, t) {
      const m = inverse.copy(root.matrixWorld).invert().elements;
      plane.set(m[2], m[6], m[10], m[14]);
      gantry.tick(dt);
      bounce = Math.max(0, bounce - dt);
      arm.position.x = rail.position.x = p.tx;
      trolley.move(p.tx, y, p.tz);
      const angle = Math.atan2(p.tz - p.z, y - p.y);
      ball.move(p.x, p.y, p.z, angle, bounce * Math.cos((.16 - bounce) * 48));
      roomCoat(p.mutation, t);
      quarryCoat(p.mutation, t);
      const length = Math.hypot(p.tz - p.z, y - p.y);
      near.clear(); far.clear();
      for (let i = 0; i < links; i++) {
        const u = 1 - (1 - .15 / length) * (i + .5) / links;
        const z = p.z + u * (p.tz - p.z);
        const row = z >= 0 ? near : far;
        row.put(p.x, p.y + u * (y - p.y), z, 1, (length - .15) / (.034 * links), 1, 0xffffff, angle, (i % 2) * H);
      }
      near.flush(); far.flush();
    },
  };
}
