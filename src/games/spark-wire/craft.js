// Small vertex-painted assemblies. Static parts sharing a finish become
// one geometry, moving pieces pivot independently.
import {
  Mesh, MeshStandardMaterial, MeshBasicMaterial, Color, Float32BufferAttribute,
  BoxGeometry, CylinderGeometry, SphereGeometry, TorusGeometry, ExtrudeGeometry, Shape,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const gold = 0xffb831, cream = 0xffefd2, red = 0xe61a30, navy = 0x101534, wood = 0x601e19;
export const metal = () => new MeshStandardMaterial({ vertexColors: true, metalness: .55, roughness: .235 });
export const lamp = color => new MeshBasicMaterial({ color, toneMapped: false });

export function place(parent, geo, mat, x = 0, y = 0, z = 0) {
  const obj = new Mesh(geo, mat);
  obj.position.set(x, y, z);
  parent.add(obj);
  return obj;
}

export function relief(points, depth, bevel = .001) {
  const shape = new Shape();
  shape.moveTo(...points[0]);
  for (let i = 1; i < points.length; i++) shape.lineTo(...points[i]);
  shape.closePath();
  return new ExtrudeGeometry(shape, { depth, bevelSegments: 1, bevelThickness: bevel, bevelSize: bevel });
}

export function batch() {
  const parts = [];
  function add(geo, hex, x, y, z) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (g !== geo) geo.dispose();
    const color = new Color(hex);
    const colors = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
    g.setAttribute('color', new Float32BufferAttribute(colors, 3));
    parts.push(g.translate(x, y, z));
  }
  return {
    add,
    box(c, x, y, z, w, h, d, tilt = 0) {
      add(new BoxGeometry(w, h, d).rotateX(tilt), c, x, y, z);
    },
    drum(c, x, y, z, r, h, top = r, angle = 0) {
      add(new CylinderGeometry(top, r, h, 24).rotateZ(angle), c, x, y, z);
    },
    disc(c, x, y, z, r, d) {
      add(new CylinderGeometry(r, r, d, 28).rotateX(Math.PI / 2), c, x, y, z);
    },
    bead(c, x, y, z, r) {
      add(new SphereGeometry(r, 10, 7), c, x, y, z);
    },
    rim(c, x, y, z, r, tube) {
      add(new TorusGeometry(r, tube, 6, 32), c, x, y, z);
    },
    build(parent, mat = new MeshStandardMaterial({ vertexColors: true, roughness: .39 })) {
      const geo = mergeGeometries(parts);
      for (const part of parts) part.dispose();
      parts.length = 0;
      return place(parent, geo, mat);
    },
  };
}

export function bolt(size) {
  return relief([[.23, 1], [-.72, -.1], [-.08, -.1], [-.36, -1], [.73, .12], [.06, .12], [.48, 1]]
    .map(([x, y]) => [x * size, y * size]), .002, .0006);
}
