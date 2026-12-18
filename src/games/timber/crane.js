import * as T from 'three';
import { tension } from './tension.js';
import { paint, finish, pool, mesh, clip } from './art.js';
import { blockFinish } from './finishes.js';
import { trophies } from './charms.js';
import { CHARMS } from './progress.js';

const BRASS = 0xf6af37, GLEAM = 0xffdc77, IRON = 0x313848, STONE = 0xc58962;
const H = Math.PI / 2;

function baked(parent, kit, name, recessed = false) {
  const part = kit.part(name, recessed);
  const m = mesh(parent, part.geometry, part.material);
  m.name = name;
  return m;
}

function sundial(root, frame, dial, mood) {
  const { x, y, z } = dial;
  frame.drum(IRON, x, y, .147, .043, .19, .043, H);
  frame.ring(BRASS, x, y, z, .205, .205, .312);
  frame.ring(IRON, x, y, z + .01, .189, .189, .132);
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    frame.oval(GLEAM, x + .087 * Math.cos(a), y + .087 * Math.sin(a), z + .017, .011, .011, .01);
  }
  // Append the moving relief last, in hinge-local coordinates. A single
  // sine/cosine uniform turns only these vertices inside the ironwork draw.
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
  const material = blockFinish('ironwork', mood, false);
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
  coin.frustumCulled = false;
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

function sconces(root, frame, kit, bell, dial, mood) {
  for (const { x, y } of [bell, dial]) {
    frame.soft(STONE, x, y, .036, .132, .21, .044);
    frame.soft(IRON, x, y, .061, .093, .176, .021);
    for (const s of [-1, 1]) frame.drum(GLEAM, x, y + s * .071, .075, .012, .01, .012, H);
  }
  // A forged swan neck reaches forward from the escutcheon and curls
  // around the bell's top eye. The baked bell pivots at its own origin.
  const hook = new T.CatmullRomCurve3([
    new T.Vector3(0, .02, .067), new T.Vector3(0, .037, .109),
    new T.Vector3(0, .113, .158), new T.Vector3(0, .144, .233),
    new T.Vector3(0, .126, .273), new T.Vector3(0, .088, .26),
    new T.Vector3(0, .098, .244),
  ]);
  frame.add(new T.TubeGeometry(hook, 24, .009, 8), IRON, bell.x, bell.y, 0);
  frame.oval(BRASS, bell.x, bell.y + .098, .244, .021, .021, .021);
  const chime = baked(root, kit, 'ResetBell');
  chime.position.set(bell.x, bell.y + .085, bell.z);

  const rackY = dial.y + .131;
  frame.soft(IRON, dial.x, rackY, .14, .024, .045, .16);
  frame.soft(STONE, dial.x, rackY, .225, .182, .043, .03);
  frame.soft(IRON, dial.x, rackY, .243, .169, .034, .014);
  for (let i = 0; i < 6; i++) {
    const x = dial.x + (i - 2.5) * .026;
    frame.drum(BRASS, x, rackY, .252, .021, .008, .021, H);
    frame.drum(0x171a25, x, rackY, .256, .017, .003, .017, H);
  }
  const turn = sundial(root, frame, dial, mood);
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
      chime.rotation.z = angle;
      const count = clears ? (clears - 1) % 6 + 1 : 0;
      const pop = 1 + pulse * Math.abs(Math.sin(pulse * 15));
      if (count === 6) {
        for (let i = -1; i <= 1; i++) lights.put(dial.x + .014 * i, rackY + .036, .26,
          .014 * pop, (i ? .024 : .032) * pop, .012, i ? BRASS : GLEAM, 0, 0, -.4 * i);
        lights.put(dial.x, rackY + .026, .26, .039 * pop, .01, .01, GLEAM);
      }
      for (let i = 0; i < count; i++) {
        const r = .021 * pop;
        lights.put(dial.x + (i - 2.5) * .026, rackY, .261, r, r, r, pulse > .2 ? 0xfff7b3 : 0xffaf21);
      }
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

export function crane(root, width, height, p, bell, dial, kit, mood, progress, glass) {
  const hardware = new T.Group(), frame = paint();
  root.add(hardware);
  const rack = trophies(hardware, frame, width, height, progress.charms);
  const mounts = sconces(hardware, frame, kit, bell, dial, mood);
  const shapes = coatings(), flash = { value: 0 };
  const rim = height * .5 - .004;
  const room = baked(root, kit, 'WreckingBall'), quarry = baked(root, kit, 'WreckingBall', true);
  clip(room.material, false, glass, flash);
  clip(quarry.material, true, glass, flash);
  const roomCoat = coating(room, false, glass, shapes, mood);
  const quarryCoat = coating(quarry, true, glass, shapes, mood);
  const sheath = tension(root, glass, rim, flash);

  const link = paint(), links = 36;
  link.add(new T.TorusGeometry(.016, .0046, 6, 16), 0x525866, 0, 0, 0, 1, 2.32, 1);
  const linkGeo = link.geometry();
  const near = pool(root, linkGeo, clip(finish(.56, false), false, glass, null, rim), links);
  const far = pool(root, linkGeo, clip(finish(.56), true, glass), links);
  near.mesh.name = far.mesh.name = 'SkyChain';
  const up = new T.Vector3(0, 1, 0), direction = new T.Vector3();
  const chain = new T.Object3D(), spin = new T.Quaternion();
  let bounce = 0;
  return {
    ...mounts,
    unlock: rack.unlock,
    boing() { bounce = .16; },
    update(dt, t, lights, tip) {
      mounts.tick(dt, lights);
      rack.tick(dt);
      bounce = Math.max(0, bounce - dt);
      const squash = bounce * Math.cos((.16 - bounce) * 48);
      const jitter = .004 * p.prog * Math.sin(135 * t);
      flash.value = p.flash;
      p.flash *= Math.exp(-14 * dt);
      const tint = room.material.color.setHex(0xffffff);
      if (progress.charms & CHARMS.citadel) tint.setRGB(1.52, 1.13, .62);
      quarry.material.color.copy(tint).lerp(mood.rock, .5);
      room.visible = p.z > -.23;
      quarry.visible = p.z < .23;
      room.position.set(p.x + jitter, p.y - p.weightDip, p.z);
      direction.set(p.pivotX, p.pivotY, p.pivotZ).sub(room.position);
      const length = direction.length(), shackle = .146 * (1 - squash);
      direction.normalize();
      chain.quaternion.setFromUnitVectors(up, direction);
      chain.position.copy(room.position).addScaledVector(direction, shackle);
      chain.updateMatrix();
      tip.copy(chain.position);
      room.quaternion.copy(chain.quaternion).multiply(spin.setFromAxisAngle(up, p.spin));
      room.scale.set(1 + squash, 1 - squash, 1);
      quarry.position.copy(room.position);
      quarry.quaternion.copy(room.quaternion);
      quarry.scale.copy(room.scale);
      roomCoat(p.mutation, t);
      quarryCoat(p.mutation, t);
      sheath(p, t, chain.position, direction, length - shackle);
      near.clear(); far.clear();
      const pitch = (length - shackle) / links;
      for (let i = 0; i < links; i++) {
        const d = (i + .5) * pitch, z = chain.position.z + direction.z * d;
        // Duplicate only links that can straddle the glass.
        if (z > -.06) near.put(0, d, 0, 1, pitch / .078, 1, 0xffffff, 0, (i % 2) * H, 0, chain.matrix);
        if (z < .06) far.put(0, d, 0, 1, pitch / .078, 1, 0xffffff, 0, (i % 2) * H, 0, chain.matrix);
      }
      near.flush(); far.flush();
    },
  };
}
