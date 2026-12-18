import * as T from 'three';
import { mesh, paint, windowed } from './art.js';

const INK = 0x17263b, HONEY = 0xffbd37, CREAM = 0xfff7be;
const COATS = [0xffba36, 0x1edfec, 0xe77539, 0xff597a];

// One vertex-painted accessory mesh. Each vertex follows exactly one
// rigid transform, so a raised wrench costs the same as a lowered one.
export function gear(root, mood) {
  const art = paint(), ends = [];
  for (const coat of COATS) {
    for (let j = 0; j < 2; j++) {
      art.drum(INK, 0, .023, 0, .022, .046, .023);
      art.drum(coat, 0, .036, 0, .029, .016, .029);
      art.oval(HONEY, 0, .051, 0, .032, .034, .032);
      ends.push(art.vertexCount);
    }
    art.drum(coat, 0, .087, 0, .106, .014, .098);
    art.box(coat, .026, .068, .043, .019, .03, .009, 0, 0, .38);
    ends.push(art.vertexCount);
    art.drum(INK, 0, .014, 0, .011, .036, .011);
    for (let j = 0; j < 6; j++) {
      const a = j * Math.PI / 3;
      art.add(new T.IcosahedronGeometry(.5, 0), j % 2 ? CREAM : coat,
        .052 * Math.cos(a), .034, -.052 * Math.sin(a), .122, .021, .048, .25, a);
    }
    ends.push(art.vertexCount);
  }
  art.soft(HONEY, 0, .028, 0, .019, .105, .016);
  art.box(0x9f5019, 0, .046, .009, .007, .041, .002);
  art.add(new T.TorusGeometry(.021, .008, 6, 15, Math.PI * 1.49), HONEY,
    0, .092, 0, 1, 1, 1, 0, 0, Math.PI * .755);
  art.drum(CREAM, 0, -.02, 0, .024, .018, .024, Math.PI / 2);
  ends.push(art.vertexCount);
  art.drum(HONEY, 0, .036, 0, .008, .154, .008);
  art.box(0xe12d26, .067, .07, 0, .134, .091, .006);
  art.ring(CREAM, .067, .07, .004, .071, .071, .059);
  art.drum(CREAM, .067, .07, .007, .024, .006, .024, Math.PI / 2);
  ends.push(art.vertexCount);

  const geo = art.geometry(), joint = new Uint8Array(art.vertexCount);
  for (let i = 0; i < ends.length; i++) joint.fill(i, ends[i - 1] || 0, ends[i]);
  geo.setAttribute('joint', new T.BufferAttribute(joint, 1));
  const palette = new Float32Array(ends.length * 16);
  const material = windowed(new T.ShaderMaterial({
    uniforms: { parts: { value: palette }, uRock: mood.uniforms.uRock }, vertexColors: true, toneMapped: false,
    vertexShader: `
      attribute float joint;
      uniform mat4 parts[18];
      uniform vec3 uRock;
      varying vec3 paint;
      void main() {
        mat4 pose = parts[int(joint)];
        vec3 n = mat3(pose) * normal;
        float sun = dot(n, vec3(-.42,.73,.54)) / max(.001,length(n));
        paint = color * (.74 + .37 * sun) * mix(vec3(1.), uRock, .65);
        gl_Position = projectionMatrix * modelViewMatrix * pose * vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 paint;
      void main() {
        gl_FragColor = vec4(paint, 1.);
        #include <colorspace_fragment>
      }`,
  }));
  const batch = mesh(root, geo, material), local = new T.Object3D();
  batch.frustumCulled = false;
  function put(index, parent, x, y, z, rz, ry = 0, scale = 1) {
    local.position.set(x, y, z);
    local.rotation.set(0, ry, rz);
    local.scale.set(scale, 1, scale);
    local.updateMatrix();
    local.matrix.premultiply(parent).toArray(palette, 16 * index);
    batch.visible = true;
  }
  return {
    clear() {
      batch.visible = false;
      palette.fill(0);
      for (let i = 15; i < palette.length; i += 16) palette[i] = 1;
    },
    wear(i, parent, left, right, wipe, flag, up, phase) {
      const j = i * 4;
      // From the room, the worker's left hand is on the viewer's right.
      put(j, parent, -.045, wipe ? .092 : .076, wipe ? .05 : .002, wipe ? -left : left);
      put(j + 1, parent, .045, .076, .002, -right);
      put(j + 2, parent, 0, 0, 0, 0);
      if (i === 0 || flag) put(i === 0 ? 16 : 17, parent,
        .045 + .051 * Math.sin(right), .076 + .051 * Math.cos(right), .014,
        flag ? -.22 * Math.sin(phase) : -.24 - .32 * right);
      if (up) put(j + 3, parent, 0, .221, 0, 0, up * 19, Math.min(1, up * 8));
    },
  };
}
