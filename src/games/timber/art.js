import * as T from 'three';

// Geometry and materials belong to the pod. One vertex-painted mesh for a
// rigid assembly, one instance stream for each repeating shape.
export function windowed(material) {
  material.stencilWrite = true;
  material.stencilRef = 128;
  material.stencilFunc = T.EqualStencilFunc;
  material.stencilFuncMask = 0x80;
  material.stencilWriteMask = 0;
  return material;
}

export function finish(metalness = 0, recessed = true, unlit = false) {
  const m = unlit ? new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false })
    : new T.MeshStandardMaterial({ vertexColors: true, metalness: Math.min(.30, metalness),
      roughness: Math.max(.34, .44 - .15 * metalness) });
  return recessed ? windowed(m) : m;
}

export function roundedBox(bevel = .055) {
  const g = new T.BoxGeometry(1, 1, 1, 3, 3, 3);
  const p = g.attributes.position, n = g.attributes.normal, v = new T.Vector3(), core = new T.Vector3();
  const inner = .5 - bevel;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    for (let j = 0; j < 3; j++) {
      const x = v.getComponent(j);
      v.setComponent(j, Math.sign(x) * (Math.abs(x) > .4 ? .5 : inner));
    }
    core.copy(v).clampScalar(-inner, inner);
    v.sub(core).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
    core.addScaledVector(v, bevel);
    p.setXYZ(i, core.x, core.y, core.z);
  }
  return g;
}

export function paint() {
  const pos = [], normals = [], colors = [], indices = [];
  const obj = new T.Object3D(), c = new T.Color();
  function add(g, color, x, y, z, w = 1, h = 1, d = 1, rx = 0, ry = 0, rz = 0) {
    obj.position.set(x, y, z);
    obj.scale.set(w, h, d);
    obj.rotation.set(rx, ry, rz);
    obj.updateMatrix();
    g.applyMatrix4(obj.matrix);
    const base = pos.length / 3, p = g.attributes.position, n = g.attributes.normal;
    c.setHex(color);
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      normals.push(n.getX(i), n.getY(i), n.getZ(i));
      colors.push(c.r, c.g, c.b);
    }
    if (g.index) {
      for (let i = 0; i < g.index.count; i++) indices.push(base + g.index.getX(i));
    } else for (let i = 0; i < p.count; i++) indices.push(base + i);
    g.dispose();
  }
  return {
    add,
    box(color, ...args) { add(new T.BoxGeometry(), color, ...args); },
    soft(color, ...args) { add(roundedBox(), color, ...args); },
    oval(color, ...args) { add(new T.SphereGeometry(.5, 12, 8), color, ...args); },
    drum(color, ...args) { add(new T.CylinderGeometry(.5, .5, 1, 16), color, ...args); },
    ring(color, ...args) { add(new T.TorusGeometry(.45, .05, 6, 24), color, ...args); },
    geometry() {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
      g.setIndex(indices);
      return g;
    },
  };
}

export function mesh(parent, geometry, material) {
  const m = new T.Mesh(geometry, material);
  parent.add(m);
  return m;
}

export function pool(parent, geo, material, count) {
  const m = new T.InstancedMesh(geo, material, count);
  m.frustumCulled = false;
  const c = new T.Color(), pose = new T.Object3D();
  m.setColorAt(0, c);
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  m.instanceColor.setUsage(T.DynamicDrawUsage);
  m.count = 0;
  m.visible = false;
  parent.add(m);
  return {
    mesh: m,
    clear() { m.count = 0; },
    put(x, y, z, w, h, d, color = 0xffffff, rx = 0, ry = 0, rz = 0, parentMatrix = null) {
      pose.position.set(x, y, z);
      pose.scale.set(w, h, d);
      pose.rotation.set(rx, ry, rz);
      pose.updateMatrix();
      if (parentMatrix) pose.matrix.premultiply(parentMatrix);
      m.setMatrixAt(m.count, pose.matrix);
      m.setColorAt(m.count++, c.setHex(color));
    },
    flush() {
      m.visible = m.count > 0;
      if (!m.visible) return;
      m.instanceMatrix.needsUpdate = true;
      m.instanceColor.needsUpdate = true;
    },
  };
}

export function disposeArt(root) {
  const owned = new Set();
  root.traverse(o => {
    if (o.isInstancedMesh) o.dispose();
    if (o.geometry) owned.add(o.geometry);
    if (o.material) owned.add(o.material);
  });
  for (const resource of owned) resource.dispose();
  root.removeFromParent();
}
