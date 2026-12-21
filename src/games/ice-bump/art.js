import {
  AlwaysStencilFunc, BufferGeometry, BoxGeometry, Color, CylinderGeometry, EqualStencilFunc,
  Euler, Float32BufferAttribute, Matrix3, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry,
  Quaternion, ReplaceStencilOp, Shape, ShapeGeometry, SphereGeometry, Vector3,
} from '@iwsdk/core';

export function randomStream(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

const REF = 0x80;
export function windowMask(root, width, height) {
  const x = width / 2 - .004, y = height / 2 - .004;
  const c = Math.min(.05, Math.min(width, height) * .08);
  const outline = new Shape();
  outline.moveTo(-x + c, -y);
  outline.lineTo(x - c, -y); outline.quadraticCurveTo(x, -y, x, -y + c);
  outline.lineTo(x, y - c); outline.quadraticCurveTo(x, y, x - c, y);
  outline.lineTo(-x + c, y); outline.quadraticCurveTo(-x, y, -x, y - c);
  outline.lineTo(-x, -y + c); outline.quadraticCurveTo(-x, -y, -x + c, -y);
  const mask = new Mesh(new ShapeGeometry(outline, 6), new MeshBasicMaterial({
    colorWrite: false, depthWrite: false, depthTest: false,
    stencilWrite: true, stencilRef: REF, stencilFunc: AlwaysStencilFunc,
    stencilFail: ReplaceStencilOp, stencilZFail: ReplaceStencilOp, stencilZPass: ReplaceStencilOp,
  }));
  mask.renderOrder = -90;
  root.add(mask);

  // The hub trim renders over everything, including the room-side ice.
  // Give the window its own depth-tested icy rim so the slab occludes it.
  const rim = painter();
  for (const side of [-1, 1]) {
    rim.box(0x204165, 0, side * (y + .007), -.012, 2*x, .021, .02);
    rim.box(0xbdeffc, 0, side * (y + .003), 0, 2*x, .006, .007);
    rim.box(0x204165, side * (x + .007), 0, -.012, .021, 2*y, .02);
    rim.box(0xbdeffc, side * (x + .003), 0, 0, .006, 2*y, .007);
    for (const sign of [-1, 1]) {
      rim.box(0x204165, side * (x - .007), sign * (y - .007), -.004, .036, .036, .008, Math.PI / 4);
      rim.box(0xffc974, side * (x - .007), sign * (y - .007), .003, .019, .019, .005, Math.PI / 4);
    }
  }
  root.add(new Mesh(rim.geometry(), new MeshBasicMaterial({ vertexColors: true })));
}

export function recessed(m) {
  m.stencilWrite = true; m.stencilRef = REF; m.stencilFunc = EqualStencilFunc;
  return m;
}

// Objects straddling the glass have one continuous coordinate system. The
// near pass owns fragments in front of the pane. Only the complementary far
// pass tests the window stencil. No popping or clipping of a passing nose.
export function across(rink, make, order = 0) {
  const pair = [];
  for (const far of [false, true]) {
    const mesh = make(far);
    const m = mesh.material;
    if (far) recessed(m);
    m.uniforms.seam = { value: rink.userData.seam };
    m.uniforms.farPass = { value: far };
    mesh.renderOrder = order;
    rink.add(mesh);
    pair.push(mesh);
  }
  return pair;
}
export const clip = `
  uniform float seam;
  uniform bool farPass;
  varying float depth;
  void cut() { if ((depth > seam) != farPass) discard; }
`;
export const output = `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

// Batch static painted shapes into one indexed mesh. Bake cool bounce
// light and warm top light once in linear space, without scene lights.
export function painter() {
  const pos = [], colors = [], indices = [], col = new Color();
  const unit = new Vector3(), n = new Vector3(), q = new Quaternion(), rot = new Euler();
  const m = new Matrix4(), normal = new Matrix3(), scratch = new Vector3();
  const cube = new BoxGeometry(), ball = new SphereGeometry(1, 10, 6);
  const cone = new CylinderGeometry(.03, 1, 1, 9), rod = new CylinderGeometry(1, 1, 1, 10);
  const plane = new PlaneGeometry();
  function shape(geo, color, x, y, z, sx, sy = sx, sz = sx, rz = 0, ry = 0, rx = 0, unlit = false) {
    const start = pos.length / 3;
    col.set(color);
    m.compose(unit.set(x, y, z), q.setFromEuler(rot.set(rx, ry, rz, 'YXZ')), scratch.set(sx, sy, sz));
    normal.getNormalMatrix(m);
    const { position, normal: norms } = geo.attributes;
    for (let i = 0; i < position.count; i++) {
      unit.fromBufferAttribute(position, i).applyMatrix4(m);
      pos.push(unit.x, unit.y, unit.z);
      n.fromBufferAttribute(norms, i).applyNormalMatrix(normal);
      const key = Math.max(0, -.45 * n.x + .78 * n.y + .42 * n.z);
      const k = .57 + .52 * key + .09 * n.y;
      if (unlit) colors.push(col.r, col.g, col.b);
      else colors.push(col.r * k, col.g * (k + .047), col.b * (k + .17 - key * .16));
    }
    if (geo.index) for (const i of geo.index.array) indices.push(start + i);
    else for (let i = 0; i < position.count; i++) indices.push(start + i);
  }
  return {
    shape, box: shape.bind(null, cube), egg: shape.bind(null, ball), cone: shape.bind(null, cone),
    rod: shape.bind(null, rod), face: shape.bind(null, plane),
    geometry() {
      const geo = new BufferGeometry();
      geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
      geo.setAttribute('color', new Float32BufferAttribute(colors, 3));
      geo.setIndex(indices);
      return geo;
    },
  };
}
