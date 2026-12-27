import {
  Color,
  InstancedMesh,
  SphereGeometry,
  CylinderGeometry,
  MeshBasicMaterial,
  ShaderMaterial,
  Matrix4,
  Vector3,
  Quaternion,
} from '@iwsdk/core';

// Each twist is an ellipsoid in the same instanced batch. Model units are
// converted to metres once at the root, including during the flight home.
const ink = 0x271737,
  cream = 0xfff3cb,
  rose = 0xff6586,
  lemon = 0xffc329,
  apricot = 0xff8424;
const paired = [-1, 1];
function sculpt(id) {
  const parts = [];
  function bulb(c, x, y, w, h = w, z = 0, d = w, tilt = 0, wiggle = 0) {
    parts.push({ c: new Color(c), x, y, z, w, h, d, tilt, wiggle });
  }
  function eyes(x, y, z, size = 0.083) {
    for (const k of paired) {
      bulb(ink, k * x, y, size, size * 1.26, z, size * 0.68);
      bulb(cream, k * x - 0.022, y + 0.035, 0.022, 0.022, z + size * 0.62, 0.014);
    }
  }
  function cheeks(x, y, z) {
    for (const k of paired) bulb(rose, k * x, y, 0.097, 0.047, z, 0.044);
  }
  function paws(c) {
    for (const k of paired) {
      bulb(c, k * 0.37, -0.33, 0.145, 0.28, 0.11, 0.15, k * 0.43, k * 0.12);
      bulb(c, k * 0.22, -0.69, 0.19, 0.135, 0.17, 0.19, k * 0.15);
    }
  }
  switch (id) {
    case 0: {
      // long-eared rabbit
      const c = 0xff70b1;
      for (const k of paired) {
        bulb(c, k * 0.24, 0.72, 0.157, 0.46, 0, 0.16, -k * 0.23, 0.08 * k);
        bulb(0xffb9c9, k * 0.24, 0.73, 0.082, 0.32, 0.132, 0.057, -k * 0.23, 0.08 * k);
      }
      bulb(c, 0, -0.36, 0.367, 0.43);
      paws(c);
      bulb(c, 0, 0.16, 0.54, 0.45, 0, 0.425);
      for (const k of paired) bulb(cream, k * 0.116, 0.02, 0.147, 0.105, 0.38, 0.108);
      eyes(0.213, 0.21, 0.4);
      bulb(ink, 0, 0.094, 0.065, 0.044, 0.48);
      break;
    }
    case 1: {
      // butterfly
      for (const k of paired) {
        bulb(0x9f49ee, k * 0.48, 0.27, 0.344, 0.565, 0, 0.23, -k * 0.77, 0.17 * k);
        bulb(0x35d6ff, k * 0.575, 0.365, 0.178, 0.286, 0.19, 0.084, -k * 0.77, 0.17 * k);
        bulb(0xff4998, k * 0.42, -0.32, 0.31, 0.394, 0, 0.227, k * 0.75, 0.15 * k);
        bulb(lemon, k * 0.475, -0.357, 0.13, 0.15, 0.21, 0.05);
        bulb(ink, k * 0.14, 0.56, 0.035, 0.216, 0.05, 0.035, -k * 0.5);
        bulb(lemon, k * 0.24, 0.74, 0.081, 0.081, 0.05);
      }
      bulb(0x573288, 0, -0.21, 0.155, 0.46, 0.22);
      bulb(lemon, 0, 0.22, 0.274, 0.25, 0.27);
      eyes(0.103, 0.226, 0.504, 0.052);
      break;
    }
    case 2: {
      // teddy
      const c = 0xd87838;
      for (const k of paired) {
        bulb(c, k * 0.437, 0.55, 0.225);
        bulb(0xffbd71, k * 0.437, 0.55, 0.132, 0.132, 0.17);
      }
      bulb(c, 0, -0.39, 0.43, 0.47);
      paws(c);
      bulb(cream, 0, -0.43, 0.24, 0.27, 0.36, 0.11);
      bulb(c, 0, 0.19, 0.57, 0.49, 0, 0.45);
      bulb(0xffd298, 0, 0.07, 0.248, 0.176, 0.404, 0.138);
      bulb(ink, 0, 0.124, 0.104, 0.075, 0.536);
      eyes(0.239, 0.265, 0.415);
      break;
    }
    case 3: {
      // goldfish
      for (const k of paired) {
        bulb(0xff6239, -0.665, k * 0.19, 0.175, 0.357, 0, 0.156, k * 0.58, k * 0.21);
        bulb(0xff6845, -0.024, -0.03, 0.215, 0.116, k * 0.39, 0.112, 0.48, 0.17);
      }
      bulb(apricot, 0, 0.374, 0.25, 0.16);
      bulb(apricot, 0.112, 0, 0.58, 0.45, 0, 0.405);
      bulb(0xffb92e, 0.111, -0.19, 0.47, 0.262, 0, 0.349);
      for (const k of paired) {
        bulb(cream, 0.439, 0.106, 0.128, 0.147, k * 0.3, 0.092);
        bulb(ink, 0.475, 0.117, 0.078, 0.099, k * 0.365, 0.048);
        bulb(rose, 0.683, -0.059 + k * 0.049, 0.096, 0.056, 0, 0.113);
      }
      break;
    }
    case 4: {
      // frog
      const c = 0x44dc69;
      for (const k of paired) {
        bulb(c, k * 0.35, 0.36, 0.239);
        bulb(cream, k * 0.35, 0.392, 0.17, 0.185, 0.144);
        bulb(c, k * 0.445, -0.358, 0.202, 0.3, 0, 0.225, -k * 0.46);
        bulb(0x60ef7a, k * 0.344, -0.568, 0.3, 0.108, 0.213, 0.185, k * 0.1);
      }
      bulb(c, 0, -0.225, 0.458, 0.414);
      bulb(0xc4fa6b, 0, -0.37, 0.292, 0.23, 0.324, 0.143);
      bulb(c, 0, 0.079, 0.63, 0.328, 0, 0.435);
      eyes(0.35, 0.415, 0.296);
      cheeks(0.39, 0.063, 0.326);
      bulb(ink, 0, -0.012, 0.125, 0.053, 0.418, 0.032);
      break;
    }
    case 5: {
      // blue mouse
      const c = 0x689fff;
      for (const k of paired) {
        bulb(c, k * 0.511, 0.433, 0.32);
        bulb(0xff99bb, k * 0.511, 0.433, 0.223, 0.219, 0.257, 0.089);
      }
      bulb(c, 0, -0.394, 0.36, 0.4);
      paws(c);
      bulb(c, 0, 0.12, 0.535, 0.48, 0, 0.431);
      bulb(cream, 0, -0.03, 0.233, 0.17, 0.395, 0.206);
      bulb(rose, 0, 0.016, 0.093, 0.073, 0.593);
      eyes(0.21, 0.188, 0.403);
      break;
    }
    case 6: {
      // bee
      for (const k of paired) {
        bulb(0x9deaff, k * 0.352, 0.433, 0.226, 0.389, -0.05, 0.12, -k * 0.57, 0.24 * k);
        bulb(ink, k * 0.109, 0.492, 0.029, 0.202, 0.135, 0.03, -k * 0.46);
        bulb(ink, k * 0.2, 0.68, 0.07, 0.07, 0.135);
      }
      bulb(ink, 0, -0.609, 0.076, 0.158);
      for (let i = 0; i < 4; i++)
        bulb(
          i % 2 ? 0x442348 : lemon,
          0,
          -0.073 - i * 0.149,
          0.451 - i * i * 0.021,
          0.192,
          0,
          0.365 - i * i * 0.016,
        );
      bulb(lemon, 0, 0.19, 0.493, 0.386, 0.115, 0.38);
      eyes(0.19, 0.228, 0.461);
      cheeks(0.29, 0.125, 0.417);
      break;
    }
    case 7: {
      // octopus
      const c = 0xb06aff;
      for (let j = 0; j < 8; j++) {
        const a = (j * Math.PI) / 4;
        bulb(
          c,
          0.438 * Math.cos(a),
          -0.366,
          0.317,
          0.136,
          0.373 * Math.sin(a),
          0.148,
          Math.cos(a) * 0.23,
          0.3 * Math.cos(a),
        );
      }
      bulb(c, 0, 0.152, 0.566, 0.56, 0, 0.506);
      eyes(0.205, 0.115, 0.48);
      cheeks(0.32, 0, 0.394);
      bulb(0xff8cc4, 0, 0.009, 0.088, 0.087, 0.49, 0.037);
      bulb(ink, 0, 0.01, 0.045, 0.045, 0.525, 0.014);
      break;
    }
    case 8: {
      // floppy-eared puppy
      const c = 0xffad43;
      bulb(c, 0, -0.38, 0.37, 0.426);
      paws(c);
      bulb(c, 0, 0.19, 0.533, 0.467, 0, 0.449);
      for (const k of paired) {
        bulb(0x994027, k * 0.528, 0.126, 0.178, 0.423, 0.035, 0.161, k * 0.265, k * 0.12);
        bulb(cream, k * 0.134, 0.052, 0.179, 0.147, 0.4, 0.145);
      }
      bulb(ink, 0, 0.163, 0.112, 0.082, 0.541);
      eyes(0.228, 0.289, 0.406);
      bulb(rose, 0, -0.092, 0.09, 0.119, 0.471, 0.046);
      break;
    }
    case 9: {
      // chick
      for (const k of paired) {
        bulb(apricot, k * 0.218, -0.605, 0.19, 0.095, 0.121, 0.17);
        bulb(lemon, k * 0.438, -0.231, 0.146, 0.31, 0, 0.164, k * 0.53, k * 0.23);
        bulb(lemon, k * 0.07, 0.611, 0.081, 0.183, 0, 0.086, -k * 0.55);
      }
      bulb(lemon, 0, -0.245, 0.458, 0.41);
      bulb(lemon, 0, 0.186, 0.525, 0.44, 0, 0.44);
      eyes(0.201, 0.21, 0.414);
      cheeks(0.298, 0.087, 0.36);
      bulb(apricot, 0, 0.114, 0.165, 0.075, 0.468, 0.135);
      bulb(0xff6611, 0, 0.059, 0.125, 0.053, 0.456, 0.11);
      break;
    }
  }
  return parts;
}
const models = Array.from({ length: 10 }, (_, id) => sculpt(id));
const forward = new Vector3(0, 1, 0);
export function createAnimals(parent) {
  const rubber = new ShaderMaterial({
    vertexShader: `
 varying vec3 N,V,c;
 void main(){
 mat3 m=mat3(instanceMatrix);
 vec3 n=normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));
 N=normalMatrix*m*n;
 vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);
 V=-p.xyz;c=instanceColor;
 gl_Position=projectionMatrix*p;
 }`,
    fragmentShader: `
 varying vec3 N,V,c;
 void main(){
 vec3 n=normalize(N),v=normalize(V);
 float edge=1.-clamp(dot(n,v),0.,1.);
 float light=smoothstep(-.77,.82,dot(n,normalize(vec3(-.42,.76,.5))));
 float sheen=pow(max(0.,dot(n,normalize(v+vec3(-.55,.84,.38)))),9.);
 vec3 col=c*(.36+.74*light+.38*edge*edge)+(.095+.13*c)*sheen+.033*pow(edge,4.);
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`,
  });
  const body = new InstancedMesh(new SphereGeometry(1, 16, 12), rubber, models.flat().length + 10);
  const cords = new InstancedMesh(
    new CylinderGeometry(0.0035, 0.0035, 1, 6),
    new MeshBasicMaterial({ color: 0xffedb3 }),
    120,
  );
  body.setColorAt(0, new Color());
  for (const m of [body, cords]) {
    parent.add(m);
    m.frustumCulled = false;
    m.count = 0;
  }
  const root = new Matrix4(),
    piece = new Matrix4(),
    dir = new Vector3(),
    q = new Quaternion(),
    scale = new Vector3(),
    pos = new Vector3();
  const end = new Color(0xffb129);
  function update(animals, t, eye, celebration = 0) {
    body.count = cords.count = 0;
    for (const a of animals) {
      if (a.scale <= 0) continue;
      const home = a.mode === 'home',
        free = a.mode === 'held' || a.mode === 'free';
      const beat = Math.sin(3 * t + a.id);
      const turn = free ? Math.atan2(eye.x - a.x, eye.z - a.z) : 0;
      const liftOff = home ? Math.min(1, Math.max(0, celebration - 1.8 - a.id * 0.038) * 1.35) : 0;
      if (liftOff === 1) continue;
      const size = 0.189 * (1 - liftOff) * a.scale * (a.mode === 'held' ? 1.07 : 1);
      const rise = home ? (0.004 + 0.012 * celebration) * Math.sin(5 * t + a.id) : 0;
      root.makeRotationY(turn + (a.id === 3 ? -0.23 : 0) + 0.14 * beat);
      root.multiply(
        piece.makeRotationZ(0.08 * beat - (free ? Math.max(-0.25, Math.min(0.25, a.vx * 0.18)) : 0)),
      );
      root.scale(scale.setScalar(size)).setPosition(a.x, a.y + rise + liftOff * 0.33, a.z);
      for (const b of models[a.id]) {
        piece
          .makeRotationZ(b.tilt + b.wiggle * beat)
          .scale(scale.set(b.w, b.h, b.d))
          .setPosition(b.x, b.y, b.z);
        piece.premultiply(root);
        body.setColorAt(body.count, b.c);
        body.setMatrixAt(body.count++, piece);
      }
      if (!free) continue;
      for (let j = 1; j < a.line.length; j++) {
        const p = a.line[j - 1],
          r = a.line[j];
        dir.set(r.x - p.x, r.y - p.y, r.z - p.z);
        const length = dir.length();
        if (length < 0.0001) continue;
        q.setFromUnitVectors(forward, dir.normalize());
        pos.set((p.x + r.x) / 2, (p.y + r.y) / 2, (p.z + r.z) / 2);
        cords.setMatrixAt(cords.count++, piece.compose(pos, q, scale.set(1, length + 0.001, 1)));
      }
      const tip = a.line.at(-1);
      body.setColorAt(body.count, end);
      body.setMatrixAt(body.count++, piece.makeScale(0.014, 0.021, 0.014).setPosition(tip.x, tip.y, tip.z));
    }
    body.instanceMatrix.needsUpdate =
      cords.instanceMatrix.needsUpdate =
      body.instanceColor.needsUpdate =
        true;
  }
  return {
    update,
    dispose() {
      for (const m of [body, cords]) {
        m.removeFromParent();
        m.geometry.dispose();
        m.material.dispose();
        m.dispose();
      }
    },
  };
}
