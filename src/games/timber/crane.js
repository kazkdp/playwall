import * as T from 'three';
import { HOME, STOP } from './pendulum.js';
import { paint, finish, pool, mesh } from './art.js';
import { blockFinish } from './finishes.js';
import { trophies } from './charms.js';
import { CHARMS } from './progress.js';

const BRASS = 0xf6af37, GLEAM = 0xffdc77, IRON = 0x313848, OAK = 0xab5229;
const H = Math.PI / 2;

function baked(parent, kit, name, recessed = false) {
  const part = kit.part(name, recessed);
  const m = mesh(parent, part.geometry, part.material);
  m.name = name;
  return m;
}

function sundial(root, frame, dial, post, mood, grain) {
  const { x, y, z } = dial;
  frame.soft(IRON, (x - post) / 2, y, .139, x + post + .038, .05, .056);
  frame.drum(BRASS, x, y, .192, .042, .135, .042, H);
  frame.ring(OAK, x, y, z, .205, .205, .312);
  frame.ring(IRON, x, y, z + .01, .189, .189, .132);
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    frame.oval(GLEAM, x + .087 * Math.cos(a), y + .087 * Math.sin(a), z + .017, .011, .011, .01);
  }
  // Append the moving relief last, in hinge-local coordinates. A single
  // sine/cosine uniform turns only these vertices inside the bracket draw.
  const first = frame.vertexCount, disc = frame, silver = 0xe4f9ff;
  disc.drum(BRASS, 0, 0, 0, .151, .021, .151, H);
  for (const sign of [-1, 1]) disc.drum(sign > 0 ? 0x974919 : 0x272c67, 0, 0, sign * .011, .134, .004, .134, H);
  disc.oval(GLEAM, 0, 0, .013, .057, .057, .018);
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6, c = Math.cos(a), s = Math.sin(a);
    disc.add(new T.OctahedronGeometry(), i % 2 ? GLEAM : BRASS, .046 * c, .046 * s, .016,
      i % 2 ? .011 : .016, .007, .005, 0, 0, a);
  }
  const moon = new T.Shape();
  moon.moveTo(-.015, .047);
  moon.bezierCurveTo(.063, .047, .063, -.047, -.015, -.047);
  moon.bezierCurveTo(.025, -.027, .025, .027, -.015, .047);
  disc.add(new T.ExtrudeGeometry(moon, { depth: .006, bevelSize: .002, bevelThickness: .001,
    bevelSegments: 1 }), silver, -.004, 0, -.021);
  for (let i = 0; i < 3; i++) disc.add(new T.OctahedronGeometry(), silver,
    -.027 - .008 * (i % 2), .022 * (i - 1), -.016, .004, .008, .003);
  const geometry = frame.geometry(), position = geometry.attributes.position;
  const moving = new Float32Array(position.count);
  moving.fill(1, first);
  geometry.setAttribute('medallion', new T.BufferAttribute(moving, 1));
  for (let i = 0; i < first; i++) {
    position.setXYZ(i, position.getX(i) - x, position.getY(i) - y, position.getZ(i) - z);
  }
  const material = blockFinish('frame', mood, false, grain);
  const turn = new T.Vector2(1, 0), prepare = material.onBeforeCompile;
  material.onBeforeCompile = shader => {
    prepare(shader);
    shader.uniforms.uTurn = { value: turn };
    shader.vertexShader = 'attribute float medallion; uniform vec2 uTurn;\n' + shader.vertexShader
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        mat2 hinge = mat2(uTurn.x, -uTurn.y, uTurn.y, uTurn.x);
        if (medallion > .5) objectNormal.xz = hinge * objectNormal.xz;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        if (medallion > .5) transformed.xz = hinge * transformed.xz;`);
  };
  const coin = mesh(root, geometry, material);
  coin.position.copy(dial);
  coin.name = 'SunDial';
  let last = 0, start = 0, end = 0, angle = 0, age = 1;
  return dt => {
    if (mood.index !== last) {
      start = angle;
      end += last === 3 || mood.index === 3 ? Math.PI * 3 : Math.PI * 2;
      last = mood.index;
      age = 0;
    }
    if (age === 1) return;
    age = Math.min(1, age + dt / .52);
    angle = end + (start - end) * (1 - age) ** 3 + .11 * Math.sin(19 * age) * (1 - age);
    turn.set(Math.cos(angle), Math.sin(angle));
  };
}

function frame(root, kit, width, y, base, bell, dial, mood, grain) {
  const a = paint(), post = width * .46 - .0475;
  // The two uprights and crossbeam share the baked atlas and shudder as
  // one rigid assembly. Paint consumes buffers, so only pass it owned copies.
  const arch = paint();
  function timber(id, x, y, z, w, h) {
    const part = kit.part(id);
    const geo = kit.borrowed.has(part.geometry) ? part.geometry.clone() : part.geometry;
    arch.add(geo, 0xffffff, x, y, z, w, h);
    return part.material;
  }
  const mount = Math.max(base + .025, bell.y + .115);
  for (const s of [-1, 1]) {
    const x = s * post;
    timber(s < 0 ? 'PostLeft' : 'PostRight', x, base, 0, 1, y - base).dispose();
    a.soft(OAK, x, y + .015, .212, .087, .084, .36);
    a.soft(OAK, x, y - .104, .209, .064, .326, .06, Math.PI / 4);
    a.soft(IRON, x, y + .021, .136, .094, .096, .054);
    a.drum(BRASS, x, y + .016, .393, .044, .012, .044, H);
  }
  const atlas = timber('CrossBeam', 0, y + .105, .345, width * .92, 1);
  // The swinging bell shares this atlas. Rotate only its vertices around
  // the mounting pin, keeping the visible arch in a single opaque draw.
  const start = arch.vertexCount, pin = new T.Vector3(bell.x, bell.y + .085, bell.z);
  timber('ResetBell', pin.x, pin.y, pin.z, 1, 1).dispose();
  const geometry = arch.geometry(), moving = new Uint8Array(arch.vertexCount);
  moving.fill(1, start);
  geometry.setAttribute('bell', new T.BufferAttribute(moving, 1));
  const swing = new T.Vector2(1, 0);
  atlas.onBeforeCompile = shader => {
    shader.uniforms.uPivot = { value: pin };
    shader.uniforms.uSwing = { value: swing };
    shader.vertexShader = 'attribute float bell; uniform vec3 uPivot; uniform vec2 uSwing;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        if (bell > .5) transformed.xy = uPivot.xy + mat2(uSwing.x,uSwing.y,-uSwing.y,uSwing.x)
          * (transformed.xy - uPivot.xy);`);
  };
  mesh(root, geometry, atlas).name = 'TimberArch';
  a.soft(IRON, (post + bell.x) / 2, mount, .143, post - bell.x + .05, .04, .083);
  a.soft(BRASS, bell.x, mount, .222, .046, .04, .179);
  const drop = mount - bell.y - .085;
  a.drum(IRON, bell.x, mount - drop / 2, bell.z, .022, drop + .015, .022);

  const rackY = Math.max(base + .108, bell.y + .268);
  a.soft(OAK, -post, rackY, .153, .092, .251, .058);
  a.soft(BRASS, -post, rackY, .182, .073, .236, .009);
  for (let i = 0; i < 6; i++) a.drum(IRON, -post, rackY + (i - 2.5) * .037, .189, .031, .01, .031, H);
  const turn = sundial(root, a, dial, post, mood, grain);
  let pulse = 0, shake = 0, strength = 1, ring = 0, clears = 0;
  return {
    clear() { clears++; pulse = .68; },
    recoil(meteor = false) {
      strength = meteor ? 2 : 1;
      shake = .12;
    },
    ring() { ring = .72; },
    tick(dt, lights) {
      turn(dt);
      pulse = Math.max(0, pulse - dt);
      ring = Math.max(0, ring - dt);
      shake = Math.max(0, shake - dt);
      const wobble = strength * shake / .12 * Math.sin((.12 - shake) * 139);
      root.position.set(.003 * wobble, 0, .006 * wobble);
      const angle = .49 * ring * Math.sin((.72 - ring) * 31) + .07 * wobble;
      swing.set(Math.cos(angle), Math.sin(angle));
      const count = clears ? (clears - 1) % 6 + 1 : 0;
      const pop = 2 * (1 + pulse * Math.abs(Math.sin(pulse * 15)));
      if (count === 6) {
        for (let i = -1; i <= 1; i++) lights.put(-post + .024 * i, rackY + .137, .20,
          .014 * pop, (i ? .024 : .032) * pop, .012, i ? BRASS : GLEAM, 0, 0, -.4 * i);
        lights.put(-post, rackY + .123, .20, .039 * pop, .016, .016, GLEAM);
      }
      for (let i = 0; i < count; i++) {
        const r = .014 * pop;
        lights.put(-post, rackY + (i - 2.5) * .037, .20, r, r, r, pulse > .2 ? 0xfff7b3 : 0xffaf21);
      }
    },
  };
}

// Use the glass-local Z coordinate of each vertex, including the rotating
// and stretching decorations. Only draw both halves during the crossing.
function clip(mat, far, plane) {
  const prepare = mat.onBeforeCompile;
  const base = mat.customProgramCacheKey ? mat.customProgramCacheKey() : mat.type;
  mat.customProgramCacheKey = () => `${base}-${far ? 'in' : 'out'}`;
  mat.onBeforeCompile = (shader, renderer) => {
    prepare.call(mat, shader, renderer);
    shader.uniforms.uPlane = { value: plane };
    shader.vertexShader = 'uniform vec4 uPlane; varying float vGlass;\n' + shader.vertexShader.replace(
      '#include <project_vertex>', 'vGlass = dot(uPlane, modelMatrix * vec4(transformed,1.0));\n#include <project_vertex>');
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
    move(x, y, z, angle = 0, squash = 0, bank = 0, spin = 0) {
      near.visible = z > -reach; far.visible = z < reach;
      near.position.set(x, y, z); far.position.copy(near.position);
      near.rotation.set(angle, spin, bank, 'ZXY');
      far.rotation.copy(near.rotation);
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

function coating(parent, far, plane, shapes, mood) {
  const bright = clip(finish(0, far, true), far, plane);
  const slime = mesh(parent, shapes.goo, clip(blockFinish('coating', mood, far), far, plane));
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

export function crane(root, width, height, floor, p, bell, dial, kit, mood, grain, progress) {
  const y = p.pivotY;
  const wood = new T.Group();
  root.add(wood);
  const gantry = frame(wood, kit, width, y, Math.max(-height * .5 + .02, floor - .06), bell, dial, mood, grain);
  const rack = trophies(wood, width, y, progress.charms);
  const plane = new T.Vector4(), inverse = new T.Matrix4(), shapes = coatings();
  const ball = crossing(root, kit, 'WreckingBall', .22, plane);
  const trolley = crossing(root, kit, 'Trolley', .061, plane);
  const roomCoat = coating(ball.near, false, plane, shapes, mood);
  const quarryCoat = coating(ball.far, true, plane, shapes, mood);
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
  const chain = new T.Object3D();
  let bounce = 0, first = true;
  return {
    ...gantry,
    unlock: rack.unlock,
    boing() { bounce = .16; },
    update(dt, t, lights) {
      if (first) { root.updateMatrixWorld(true); first = false; }
      const m = inverse.copy(root.matrixWorld).invert().elements;
      plane.set(m[2], m[6], m[10], m[14]);
      gantry.tick(dt, lights);
      rack.tick(dt);
      bounce = Math.max(0, bounce - dt);
      arm.position.x = rail.position.x = p.tx;
      trolley.move(p.tx, y, p.tz);
      const angle = Math.atan2(p.tz - p.z, Math.hypot(p.tx - p.x, y - p.y));
      const jitter = p.overcharged ? .002 * Math.sin(135 * t) : 0;
      const royal = progress.charms & CHARMS.citadel;
      const tint = ball.near.material.color.setHex(0xffffff);
      if (royal) tint.setRGB(1.52, 1.13, .62);
      ball.far.material.color.copy(tint).lerp(mood.rock, .5);
      ball.move(p.x + jitter, p.y, p.z, angle, bounce * Math.cos((.16 - bounce) * 48), p.bank, p.spin);
      roomCoat(p.mutation, t);
      quarryCoat(p.mutation, t);
      const length = Math.hypot(p.tx - p.x, p.tz - p.z, y - p.y);
      chain.position.set(p.x, p.y, p.z);
      chain.rotation.set(angle, 0, p.bank, 'ZXY');
      chain.updateMatrix();
      near.clear(); far.clear();
      for (let i = 0; i < links; i++) {
        const u = 1 - (1 - .15 / length) * (i + .5) / links;
        const z = p.z + u * (p.tz - p.z);
        const row = z >= 0 ? near : far;
        row.put(0, length * u, 0, 1, (length - .15) / (.034 * links), 1,
          0xffffff, 0, (i % 2) * H, 0, chain.matrix);
      }
      near.flush(); far.flush();
    },
  };
}
