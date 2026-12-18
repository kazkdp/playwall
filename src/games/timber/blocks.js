import * as T from 'three';
import { MAX_BLOCKS } from './collapse.js';
import { paint, finish, pool, mesh } from './art.js';
import { blockFinish } from './finishes.js';

const WHITE = 0xffffff, IRON = 0x413849, GOLD = 0xffd264;
const KINDS = ['timber', 'stone', 'roof', 'domino', 'keg', 'crystal', 'slime', 'sail'];
const FACE = Math.PI / 2;

function shape(kind, a = paint()) {
  switch (kind) {
    case 'timber':
      a.soft(WHITE, 0, 0, 0, 1, 1, 1);
      for (const s of [-1, 1]) {
        a.box(0xb9a795, s * .413, 0, 0, .055, 1.015, 1.012);
        a.box(0x76604a, s * .413, 0, .512, .031, .12, .02);
      }
      break;
    case 'stone':
      a.soft(WHITE, 0, 0, 0, .986, .977, .992);
      break;
    case 'roof': {
      const triangle = new T.Shape();
      triangle.moveTo(-.5, -.5); triangle.lineTo(.5, -.5);
      triangle.lineTo(0, .5); triangle.closePath();
      const wedge = new T.ExtrudeGeometry(triangle, { depth: .96, bevelThickness: .02,
        bevelSize: .012, bevelSegments: 1 });
      const { uv, normal } = wedge.attributes;
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, uv.getX(i) + .5, uv.getY(i) + (Math.abs(normal.getZ(i)) > .9 ? .5 : 0));
      }
      a.add(wedge, WHITE, 0, 0, -.48);
      a.box(0x9e816c, 0, -.45, 0, 1.05, .11, 1.03);
      break;
    }
    case 'domino':
      a.soft(WHITE, 0, 0, 0, 1, 1, 1);
      break;
    case 'crystal':
      a.add(new T.CylinderGeometry(.39, .5, .69, 6), WHITE, 0, -.02, 0);
      a.add(new T.ConeGeometry(.39, .175, 6), WHITE, 0, .4125, 0);
      a.add(new T.ConeGeometry(.5, .135, 6), 0x68cbff, 0, -.4325, 0, 1, 1, 1, Math.PI);
      break;
    case 'slime':
      a.add(new T.CylinderGeometry(.47, .38, .79, 12), 0xae592c, 0, -.1, 0);
      for (const h of [-.41, .18]) a.drum(GOLD, 0, h, 0, .89 + h * .2, .09, .89 + h * .2);
      a.oval(0x41eb70, 0, .291, 0, .97, .171, .97);
      for (let j = 0; j < 7; j++) {
        const t = j * 2.4;
        a.oval(0x19c950, .45 * Math.sin(t), .19, .45 * Math.cos(t), .15, .32 + .13 * (j % 3), .15);
        a.oval(0x99ff76, .26 * Math.sin(t), .37, .26 * Math.cos(t), .13, .17, .13);
      }
      break;
    case 'sunbell':
      a.soft(0x904222, 0, -.45, 0, 1, .10, .73);
      for (const s of [-1, 1]) a.soft(0xb75425, s * .43, -.105, 0, .095, .64, .25);
      a.add(new T.TorusGeometry(.43, .046, 6, 16, Math.PI), GOLD, 0, .02, 0);
      a.drum(GOLD, 0, .31, 0, .085, .24, .085);
      a.add(new T.CylinderGeometry(.17, .31, .43, 16), 0xffa323, 0, -.003, 0);
      a.drum(GOLD, 0, -.207, 0, .72, .078, .72);
      a.oval(0xda4921, 0, -.31, 0, .15, .17, .15);
      for (let j = 0; j < 4; j++) a.box(0xfff7ad, 0, 0, .25, .32, .029, .048, 0, 0, j * Math.PI / 4);
      a.drum(0xe24b18, 0, 0, .283, .14, .08, .14, FACE);
      break;
    case 'rotor':
      for (let i = 0; i < 4; i++) {
        const t = i * FACE, x = -Math.sin(t), y = Math.cos(t);
        a.soft(0x953c24, .25 * x, .25 * y, 0, .15, .49, .43, 0, 0, t);
        a.soft(i % 2 ? 0xe6602b : 0x1ca0ad, .305 * x, .305 * y, .232, .12, .354, .09, 0, 0, t);
        for (let j = 0; j < 4; j++) {
          const r = .18 + j * .084;
          a.box(0xffde89, r * x, r * y, .29, .134, .018, .062, 0, 0, t);
        }
      }
      a.drum(IRON, 0, 0, 0, .244, .78, .244, FACE);
      a.drum(GOLD, 0, 0, .39, .178, .19, .178, FACE);
      break;
    case 'sail':
      a.soft(0xffe7af, 0, 0, 0, .98, .97, .42);
      for (const s of [-1, 1]) a.box(0xe35635, 0, .39 * s, .225, .97, .088, .068);
      a.ring(0x1c8490, 0, 0, .24, .33, .53, .67);
      a.add(new T.OctahedronGeometry(.13), GOLD, 0, 0, .29, .79, 1.35, .9);
      break;
    case 'gong':
      for (const s of [-1, 1]) a.box(IRON, s * .24, .39, 0, .038, .24, .083);
      a.drum(0xd88823, 0, -.085, 0, .98, .45, .795, FACE);
      a.ring(GOLD, 0, -.085, .2, 1, .824, .83);
      a.ring(0x9f431f, 0, -.085, .243, .59, .49, .48);
      a.oval(GOLD, 0, -.085, .25, .36, .303, .5);
      break;
    case 'vault':
      a.soft(0xb1212f, 0, -.09, 0, .96, .78, .94);
      for (const s of [-1, 1]) {
        a.soft(GOLD, s * .407, -.09, 0, .11, .79, 1);
        a.soft(GOLD, 0, s * .34 - .09, 0, 1, .134, 1);
      }
      a.add(new T.CylinderGeometry(.32, .7, .188, 4), GOLD, 0, .403, 0, 1, 1, 1, 0, Math.PI / 4);
      a.drum(IRON, 0, -.09, .481, .55, .055, .55, FACE);
      a.ring(GOLD, 0, -.09, .52, .57, .57, .68);
      for (let i = 0; i < 4; i++) a.box(GOLD, 0, -.09, .535, .455, .039, .04, 0, 0, i * Math.PI / 4);
      a.add(new T.OctahedronGeometry(.138), 0x36ffff, 0, -.09, .57);
      break;
    case 'keg':
      a.drum(0xe34b28, 0, -.055, 0, .94, .875, .94);
      for (const s of [-1, 1]) a.drum(IRON, 0, -.055 + s * .297, 0, 1, .13, 1);
      a.drum(0xffca62, 0, .441, 0, .087, .13, .093, 0, 0, -.29);
      for (let i = 0; i < 3; i++) a.box(0xfff2b9, 0, -.045, .48, .41, .082, .035, 0, 0, i * Math.PI / 3);
      break;
  }
  return a;
}

// Keystone by keystone, from the footings to the roof. The same scale
// attaches a perched Brikkin to the rising platform.
export const BUILD = 1.4;
export function rise(b, floor, age) {
  if (age >= BUILD) return 1;
  const t = Math.min(1, Math.max(0, (age - (b.y - b.hy - floor) * .95 - (b.id % 5) * .029) / .41));
  return 1 + 2.3 * (t - 1) ** 3 + 1.3 * (t - 1) ** 2;
}

// At most two gongs, two sun bells, one rotor and one safe in a layout.
// They share one brass finish. A pose per piece keeps them independently
// destructible without paying four draws for the Citadel's hardware.
function fittings(root, mood) {
  const kinds = ['gong', 'gong', 'sunbell', 'sunbell', 'rotor', 'vault'];
  const art = paint(), ends = [];
  for (const kind of kinds) {
    shape(kind, art);
    ends.push(art.vertexCount);
  }
  const geo = art.geometry(), ids = new Uint8Array(art.vertexCount);
  for (let i = 0; i < ends.length; i++) ids.fill(i, ends[i - 1] || 0, ends[i]);
  geo.setAttribute('fitting', new T.BufferAttribute(ids, 1));
  const poses = new Float32Array(16 * kinds.length), pose = new T.Object3D();
  const mat = blockFinish('gong', mood), prepare = mat.onBeforeCompile;
  mat.customProgramCacheKey = () => 'timber-fittings';
  mat.onBeforeCompile = shader => {
    prepare(shader);
    shader.uniforms.uFittings = { value: poses };
    shader.vertexShader = 'attribute float fitting; uniform mat4 uFittings[6];\n' + shader.vertexShader
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        mat4 part = uFittings[int(fitting)];
        mat3 basis = mat3(part);
        vec3 sq = vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));
        objectNormal = basis * (objectNormal / max(sq, vec3(1.e-8)));`)
      .replace('#include <project_vertex>', `
        transformed = (part * vec4(transformed, 1.)).xyz;
        vQuarryDepth = -part[3].z;
        #include <project_vertex>`);
  };
  const batch = mesh(root, geo, mat);
  batch.frustumCulled = false;
  let gong = 0, bell = 2;
  return {
    clear() {
      batch.visible = false;
      poses.fill(0);
      gong = 0; bell = 2;
    },
    put(b, y, k) {
      const id = b.kind === 'gong' ? gong++ : b.kind === 'sunbell' ? bell++ : b.kind === 'rotor' ? 4 : 5;
      pose.position.set(b.x, y, b.z);
      pose.rotation.set(b.rx, b.ry, b.rz);
      pose.scale.set(b.w * k, b.h * k, b.d * k);
      pose.updateMatrix();
      pose.matrix.toArray(poses, 16 * id);
      batch.visible = true;
    },
  };
}

export function toys(root, floor, mood, grain) {
  const models = {};
  const hardware = fittings(root, mood);
  for (const kind of KINDS) models[kind] = pool(root, shape(kind).geometry(), blockFinish(kind, mood, true, grain), MAX_BLOCKS);
  const cradle = paint();
  cradle.ring(GOLD, 0, 0, 0, 1, 1, 1);
  cradle.soft(IRON, 0, -.46, 0, .67, .09, .51);
  const frames = pool(root, cradle.geometry(), blockFinish('gong', mood), 2);
  const contact = paint();
  contact.drum(0x925133, 0, 0, 0, 1, 1, 1);
  const shade = finish(0, true, true);
  shade.transparent = true; shade.opacity = .29; shade.depthWrite = false;
  const shadows = pool(root, contact.geometry(), shade, MAX_BLOCKS);
  const hot = new T.Color(), ember = new T.Color(0xff8722), flash = new T.Color(0xfff9cf);

  return function draw(blocks, age, time) {
    for (let i = 0; i < KINDS.length; i++) models[KINDS[i]].clear();
    frames.clear(); shadows.clear(); hardware.clear();
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      if (b.gone) continue;
      const k = rise(b, floor, age);
      if (k < .001) continue;
      const y = b.y - (1 - k) * b.hy;
      if (!models[b.kind]) {
        hardware.put(b, y, k);
      } else if (b.core) {
        frames.put(b.x, y, b.z, b.w * k, b.h * k, b.d * k, WHITE, b.rx, b.ry, b.rz);
        models.crystal.put(b.x, y + .01 * Math.sin(time * 4), b.z, b.w * k * .5, b.h * k * .61,
          b.d * k * .5, WHITE, b.rx, time * 1.7, b.rz);
      } else if (b.kind === 'keg' && b.fuse > 0) {
        const u = 1 - b.fuse / .24, pulse = 1 + .14 * Math.sin(u * 24);
        const width = k / Math.sqrt(pulse);
        models.keg.put(b.x, y, b.z, b.w * width, b.h * pulse * k, b.d * width, WHITE, b.rx, b.ry, b.rz);
        hot.lerpColors(ember, flash, u * u).multiplyScalar(1.35 + u * 2);
        models.keg.mesh.setColorAt(models.keg.mesh.count - 1, hot);
      } else {
        const tint = b.kind === 'keg' ? WHITE : b.color;
        models[b.kind].put(b.x, y, b.z, b.w * k, b.h * k, b.d * k, tint, b.rx, b.ry, b.rz);
      }
      if (y - b.hy < floor + .08 && y > floor && b.z < -.64 && b.z > -2.34 && !b.awake) {
        shadows.put(b.x, floor + .001, b.z, b.w * 1.3 * k, .001, b.d * 1.24 * k);
      }
    }
    for (let i = 0; i < KINDS.length; i++) models[KINDS[i]].flush();
    frames.flush(); shadows.flush();
  };
}
