import {
  BoxGeometry, Color, CylinderGeometry, DynamicDrawUsage, EqualStencilFunc, InstancedMesh,
  Matrix4, MeshBasicMaterial, MeshStandardMaterial, Quaternion, Shape, ShapeGeometry,
  SphereGeometry, TorusGeometry, Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const PINK = 0xff2779, MINT = 0x20ffdc, GOLD = 0xffb92e, BLUE = 0x428bff;
export const INK = 0x170e3b, PLUM = 0x512168, CREAM = 0xffefbd, RED = 0xe02250;
export const colors = [PINK, MINT, GOLD, 0xc148ff, 0x55ceff];
export const inside = { stencilWrite: true, stencilRef: 128, stencilFunc: EqualStencilFunc, stencilWriteMask: 0 };
export const flat = (world = false) => new MeshBasicMaterial({ toneMapped: false, ...(world && inside) });
export const wood = (world = false) => new MeshStandardMaterial({ roughness: .93, ...(world && inside) });

export function jelly(world, rainbow = false) {
  const m = new MeshStandardMaterial({ roughness: .22, ...(world && inside) });
  m.customProgramCacheKey = () => rainbow ? 'jelly-spectrum' : 'jelly';
  m.onBeforeCompile = shader => {
    if (rainbow) {
      shader.vertexShader = 'varying vec3 candy;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\ncandy = position;');
      shader.fragmentShader = 'varying vec3 candy;\n' + shader.fragmentShader.replace(
        '#include <color_fragment>', `#include <color_fragment>
        vec3 bands = .5 + .5*cos(4.3*(candy.x + .45*candy.y + .3*candy.z) + vec3(0., 4.19, 2.09));
        diffuseColor.rgb *= .045 + bands*bands;`);
    }
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float rim = pow(1.0 - clamp(dot(normal,normalize(vViewPosition)),0.,1.), 3.);
      float glint = smoothstep(.965,.99,dot(normal,normalize(vec3(-.42,.58,.72))));
      outgoingLight += diffuseColor.rgb * (.32 + 1.5*rim) + vec3(.45*rim + .85*glint);
      #include <opaque_fragment>`);
  };
  return m;
}

function star() {
  const shape = new Shape();
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI / 5, r = i % 2 ? .53 : 1;
    const x = Math.sin(a) * r, y = Math.cos(a) * r;
    if (i) shape.lineTo(x, y); else shape.moveTo(x, y);
  }
  shape.closePath();
  return new ShapeGeometry(shape);
}

// Geometry and scratch storage belong to a batch. All colours and poses
// (including rods between arbitrary endpoints) go directly into its buffers.
export function batch(root, geometry, material, capacity, hinge) {
  const mesh = new InstancedMesh(geometry, material, capacity);
  const matrix = new Matrix4(), color = new Color(), quat = new Quaternion();
  const up = new Vector3(0, 1, 0), axis = new Vector3(), pos = new Vector3(), size = new Vector3();
  root.add(mesh);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.setColorAt(0, color);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.instanceColor.setUsage(DynamicDrawUsage);
  function write(x, y, z, w, h, d, c) {
    matrix.compose(pos.set(x, y, z), quat, size.set(w, h, d));
    if (hinge?.active) matrix.premultiply(hinge);
    mesh.setMatrixAt(mesh.count, matrix);
    mesh.setColorAt(mesh.count++, color.set(c));
  }
  return {
    mesh,
    put(x, y, z, w, h, d, c, roll = 0, pitch = 0) {
      const a = roll / 2, b = pitch / 2;
      quat.set(Math.cos(a)*Math.sin(b), Math.sin(a)*Math.sin(b), Math.sin(a)*Math.cos(b), Math.cos(a)*Math.cos(b));
      write(x, y, z, w, h, d, c);
    },
    link(x, y, z, X, Y, Z, r, c) {
      axis.set(X-x, Y-y, Z-z);
      const length = axis.length();
      if (length < .00001) return;
      quat.setFromUnitVectors(up, axis.multiplyScalar(1 / length));
      write((x+X)/2, (y+Y)/2, (z+Z)/2, r, length, r, c);
    },
    flush() {
      if (mesh.count > capacity) throw new Error('Jelly instance capacity exceeded');
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    },
  };
}

export function paints(root, world, hinge) {
  const matte = wood(world), light = flat(world);
  const box = batch(root, new RoundedBoxGeometry(1, 1, 1, 1, .12), matte, 96, hinge);
  const bulb = batch(root, new SphereGeometry(1, 10, 7), light, 180, hinge);
  const ball = batch(root, new SphereGeometry(1, 16, 12), matte, 80, hinge);
  const rod = batch(root, new CylinderGeometry(1, 1, 1, 10), light, 96, hinge);
  const line = batch(root, new BoxGeometry(), light, 120, hinge);
  const ring = batch(root, new TorusGeometry(1, .058, 6, 48), light, 36, hinge);
  const badge = batch(root, star(), light, 36, hinge);
  const all = [box, bulb, ball, rod, line, ring, badge];
  return {
    box, bulb, ball, rod, line, ring, badge,
    begin() { for (let i = 0; i < all.length; i++) all[i].mesh.count = 0; },
    flush() { for (let i = 0; i < all.length; i++) all[i].flush(); },
  };
}
