import {
  AlwaysStencilFunc, BoxGeometry, BufferGeometry, Color, CylinderGeometry,
  DodecahedronGeometry, EqualStencilFunc, Euler, Float32BufferAttribute,
  Group, Matrix3, Matrix4, Mesh, MeshBasicMaterial, Quaternion, ReplaceStencilOp,
  Shape, ShapeGeometry, SphereGeometry, TorusGeometry, Vector3,
} from '@iwsdk/core';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export function recessed(material) {
  material.stencilWrite = true;
  material.stencilRef = 0x80;
  material.stencilFunc = EqualStencilFunc;
  return material;
}

export function openWindow(root, size, glass) {
  const { width, height, unit, bias } = size;
  const w = width / 2 - .004, h = height / 2 - .004;
  const r = Math.min(.05, .08 * Math.min(width, height));
  const path = new Shape();
  path.moveTo(-w + r, -h);
  path.lineTo(w - r, -h); path.quadraticCurveTo(w, -h, w, -h + r);
  path.lineTo(w, h - r); path.quadraticCurveTo(w, h, w - r, h);
  path.lineTo(-w + r, h); path.quadraticCurveTo(-w, h, -w, h - r);
  path.lineTo(-w, -h + r); path.quadraticCurveTo(-w, -h, -w + r, -h);
  const mask = new Mesh(new ShapeGeometry(path, 6), new MeshBasicMaterial({
    stencilWrite: true, stencilRef: 0x80, stencilFunc: AlwaysStencilFunc,
    stencilFail: ReplaceStencilOp, stencilZFail: ReplaceStencilOp, stencilZPass: ReplaceStencilOp,
    depthWrite: false, depthTest: false, colorWrite: false,
  }));
  mask.renderOrder = -90;
  mask.position.z = glass;
  const world = new Group();
  world.position.set(0, bias, glass);
  world.scale.setScalar(unit);
  root.add(mask, world);
  return world;
}

export function place(obj, layer) {
  obj.position.set(layer.x, layer.y, layer.z);
  obj.scale.setScalar(layer.scale);
  return obj;
}

// Compact indexed batches. Bake warm skylight and cool bounce into props.
// Articulated models instead keep normals and a rigid joint index per vertex.
export function workshop() {
  const cube = new BoxGeometry(), stone = new DodecahedronGeometry(),
    orb = new SphereGeometry(1, 12, 8), bud = new SphereGeometry(1, 7, 5);
  const shapes = new Map();
  const c = new Color(), v = new Vector3(), n = new Vector3(), up = new Vector3(0, 1, 0);
  const mat = new Matrix4(), nm = new Matrix3(), rot = new Euler(), q = new Quaternion();
  const size = new Vector3(), start = new Vector3(), end = new Vector3();
  function lathe(taper, segments) {
    const key = taper + '/' + segments;
    if (!shapes.has(key)) shapes.set(key, new CylinderGeometry(taper, 1, 1, segments));
    return shapes.get(key);
  }
  return function batch(rig = false) {
    const pos = [], colors = [], indices = [], normals = [], joints = [];
    let joint = 0;
    function vertex(x, y, z, color, normal, ao = 1) {
      c.set(color);
      if (rig) {
        normals.push(normal.x, normal.y, normal.z);
        joints.push(joint);
      } else if (normal) {
        const l = Math.max(0, normal.y * .77 - normal.x * .44 + normal.z * .46);
        c.r *= .52 + .64 * l; c.g *= .49 + .61 * l; c.b *= .56 + .47 * l;
      }
      colors.push(c.r * ao, c.g * ao, c.b * ao);
      pos.push(x, y, z);
      return pos.length / 3 - 1;
    }
    function stamp(geo, color, x, y, z, w, h, d, rz = 0, rx = 0, ry = 0, light = true) {
      if (rz !== null) q.setFromEuler(rot.set(rx, ry, rz));
      mat.compose(v.set(x, y, z), q, size.set(w, h, d));
      nm.getNormalMatrix(mat);
      const a = geo.attributes, base = pos.length / 3;
      for (let i = 0; i < a.position.count; i++) {
        v.fromBufferAttribute(a.position, i).applyMatrix4(mat);
        n.fromBufferAttribute(a.normal, i).applyNormalMatrix(nm);
        vertex(v.x, v.y, v.z, color, light || rig ? n : null);
      }
      if (geo.index) {
        const ix = geo.index.array;
        for (let i = 0; i < ix.length; i++) indices.push(base + ix[i]);
      } else for (let i = 0; i < a.position.count; i++) indices.push(base + i);
    }
    function geo() {
      const g = new BufferGeometry();
      g.setAttribute('position', new Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new Float32BufferAttribute(colors, 3));
      g.setIndex(indices);
      if (rig) {
        g.setAttribute('normal', new Float32BufferAttribute(normals, 3));
        g.setAttribute('joint', new Float32BufferAttribute(joints, 1));
      }
      return g;
    }
    return {
      vertex, stamp, geo,
      joint(i) { joint = i; },
      face(...ids) { indices.push(...ids); },
      box(...args) { stamp(cube, ...args); },
      round(color, x, y, z, w, h, d, r, rz = 0) {
        stamp(new RoundedBoxGeometry(w, h, d, 1, r), color, x, y, z, 1, 1, 1, rz);
      },
      oval(...args) { stamp(orb, ...args); },
      bud(...args) { stamp(bud, ...args); },
      stone(...args) { stamp(stone, ...args); },
      rod(color, x, y, z, radius, h, taper = 1, segments = 9, rz = 0, rx = 0) {
        stamp(lathe(taper, segments), color, x, y, z, radius, h, radius, rz, rx);
      },
      beam(color, a, b, r, taper = 1, segments = 6) {
        start.fromArray(a); end.fromArray(b);
        const h = end.distanceTo(start);
        q.setFromUnitVectors(up, n.subVectors(end, start).normalize());
        v.addVectors(start, end).multiplyScalar(.5);
        stamp(lathe(taper, segments), color, v.x, v.y, v.z, r, h, r, null);
      },
      ring(color, x, y, z, radius, wire, rx = Math.PI / 2, lit = true, seg = 44) {
        stamp(new TorusGeometry(radius, wire, 6, seg), color, x, y, z, 1, 1, 1, 0, rx, 0, lit);
      },
      mesh(parent, inside = false) {
        const m = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
        const obj = new Mesh(geo(), inside ? recessed(m) : m);
        parent.add(obj);
        return obj;
      },
    };
  };
}
