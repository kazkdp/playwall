import { createRing } from './home.js';
import { inside, windowSky, meadow, magneticRing } from './meadow.js';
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
  function bulb(c, x, y, w, h = w, z = 0, d = w, tilt = 0, wiggle = 0, joint = '') {
    parts.push({ c: new Color(c), x, y, z, w, h, d, tilt, wiggle, joint });
  }
  function eyes(x, y, z, size = 0.083) {
    for (const k of paired) {
      bulb(ink, k * x, y, size, size * 1.26, z, size * 0.68, 0, 0, 'eye');
      bulb(cream, k * x - 0.022, y + 0.035, 0.022, 0.022, z + size * 0.62, 0.014, 0, 0, 'pupil');
    }
  }
  function cheeks(x, y, z) {
    for (const k of paired) bulb(rose, k * x, y, 0.097, 0.047, z, 0.044);
  }
  function paws(c) {
    for (const k of paired) {
      bulb(c, k * 0.37, -0.33, 0.145, 0.28, 0.11, 0.15, k * 0.43, k * 0.12, 'arm');
      bulb(c, k * 0.22, -0.69, 0.19, 0.135, 0.17, 0.19, k * 0.15);
    }
  }
  switch (id) {
    case 0: {
      // long-eared rabbit
      const c = 0xff70b1;
      for (const k of paired) {
        bulb(c, k * 0.24, 0.72, 0.157, 0.46, 0, 0.16, -k * 0.23, 0.08 * k, 'ear');
        bulb(0xffb9c9, k * 0.24, 0.73, 0.082, 0.32, 0.132, 0.057, -k * 0.23, 0.08 * k, 'ear');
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
      // One tied balloon sculpture. The four lobes and their inlays stay rigid.
      for (const k of paired) {
        bulb(0x8642ec, k * 0.464, 0.265, 0.367, 0.589, 0, 0.257, -k * 0.81);
        bulb(0x3ae5f3, k * 0.516, 0.321, 0.204, 0.389, 0.18, 0.11, -k * 0.81);
        bulb(0xfe489b, k * 0.414, -0.313, 0.309, 0.426, 0, 0.236, k * 0.87);
        bulb(0xffc448, k * 0.443, -0.337, 0.153, 0.249, 0.167, 0.103, k * 0.87);
        bulb(0x472074, k * 0.135, 0.56, 0.039, 0.227, 0.128, 0.039, -k * 0.51);
        bulb(lemon, k * 0.242, 0.75, 0.081, 0.081, 0.128);
      }
      bulb(0x6635ad, 0, -0.218, 0.169, 0.457, 0.206);
      bulb(lemon, 0, 0.209, 0.302, 0.28, 0.289);
      eyes(0.119, 0.232, 0.547, 0.059);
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
        bulb(0xff6239, -0.614, k * 0.18, 0.19, 0.358, 0, 0.184, k * 0.68, k * 0.11, 'tail');
        bulb(0xff6845, -0.024, -0.03, 0.215, 0.116, k * 0.39, 0.112, 0.48, 0.17);
      }
      bulb(apricot, 0, 0.374, 0.25, 0.16);
      bulb(apricot, 0.112, 0, 0.58, 0.45, 0, 0.405);
      bulb(0xffb92e, 0.105, -0.192, 0.469, 0.272, 0, 0.358);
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
      bulb(0xc4fa6b, 0, -0.379, 0.275, 0.222, 0.363, 0.127);
      bulb(c, 0, 0.079, 0.63, 0.328, 0, 0.435);
      eyes(0.35, 0.415, 0.296);
      cheeks(0.386, 0.063, 0.344);
      bulb(ink, 0, -0.012, 0.125, 0.053, 0.418, 0.032);
      break;
    }
    case 5: {
      // blue mouse
      const c = 0x689fff;
      for (const k of paired) {
        bulb(c, k * 0.511, 0.433, 0.32, 0.32, 0, 0.32, 0, 0, 'ear');
        bulb(0xff99bb, k * 0.511, 0.433, 0.223, 0.219, 0.257, 0.089, 0, 0, 'ear');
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
      cheeks(0.303, 0.094, 0.405);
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
          'tentacle',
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
        bulb(0x994027, k * 0.528, 0.126, 0.178, 0.423, 0.035, 0.161, k * 0.265, k * 0.12, 'ear');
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
        bulb(lemon, k * 0.438, -0.231, 0.146, 0.31, 0, 0.164, k * 0.53, k * 0.23, 'chickWing');
        bulb(lemon, k * 0.07, 0.611, 0.081, 0.183, 0, 0.086, -k * 0.55);
      }
      bulb(lemon, 0, -0.245, 0.458, 0.41);
      bulb(lemon, 0, 0.186, 0.525, 0.44, 0, 0.44);
      eyes(0.201, 0.21, 0.414);
      cheeks(0.316, 0.064, 0.345);
      bulb(apricot, 0, 0.114, 0.165, 0.075, 0.468, 0.135);
      bulb(0xff6611, 0, 0.059, 0.125, 0.053, 0.456, 0.11);
      break;
    }
  }
  return parts;
}
const models = Array.from({ length: 10 }, (_, id) => sculpt(id));
const forward = new Vector3(0, 1, 0);
export function createAnimals(parent, w, h) {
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
 // A broad, tinted softbox reflection along the curved rubber.
 vec3 d=n-normalize(v+vec3(-.69,.82,.16));
 float sheen=max(0.,1.-dot(d*d,vec3(4.9,6.2,1.8))-4.7*d.x*d.y);
 float rim=edge*edge;
 vec3 col=c*(.20+.86*light+.42*rim)+(.087+.39*c)*sheen*sheen;
 col+=rim*(.039+.11*c)*max(0.,n.x-n.y);
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`,
  });
  const parts = models.flat().length;
  const body = new InstancedMesh(new SphereGeometry(1, 13, 8), rubber, parts + 10);
  const world = new InstancedMesh(new SphereGeometry(1, 10, 7), inside(rubber.clone()), parts + 200);
  const sky = windowSky(w, h);
  sky.visible = false;
  parent.add(sky);
  const ring = createRing(w, h),
    hoop = magneticRing(ring);
  hoop.visible = false;
  parent.add(hoop);
  world.setColorAt(0, new Color());
  const cords = new InstancedMesh(new CylinderGeometry(0.0035, 0.0035, 1, 6), new MeshBasicMaterial(), 220);
  body.setColorAt(0, new Color());
  for (const m of [body, world, cords]) {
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
  const thread = new Color(0xffedb3);
  const handles = [
    0xff4b92, 0x9b60ff, 0xef762a, 0x17c7f2, 0x5bcc36, 0x3778ff, 0xffbf12, 0xee4ac7, 0x00cba1, 0xff5040,
  ].map((c) => new Color(c));
  const loop = Array.from(
    { length: 11 },
    (_, i) => new Vector3(0.024 * Math.sin((i * Math.PI) / 5), 0.032 * (Math.cos((i * Math.PI) / 5) - 1), 0),
  );
  const p0 = new Vector3(),
    p1 = new Vector3();
  cords.setColorAt(0, thread);
  function link(p, r, color, thickness) {
    dir.subVectors(r, p);
    const length = dir.length();
    if (length < 0.0001) return;
    q.setFromUnitVectors(forward, dir.normalize());
    pos.addVectors(p, r).multiplyScalar(0.5);
    cords.setColorAt(cords.count, color);
    cords.setMatrixAt(
      cords.count++,
      piece.compose(pos, q, scale.set(thickness, length + 0.001 * thickness, thickness)),
    );
  }
  // Miniature scenery shares the animals' sphere batch and the same lighting.
  const colors = [
    0x82d743, 0x21b880, 0x75d551, 0x409653, 0xfffaf2, 0xff77ab, 0xffc92a, 0xc1f35d, 0xa55c36,
  ].map((c) => new Color(c));
  function mound(color, x, y, z, rx, ry, rz, tilt = 0) {
    piece
      .makeRotationZ(tilt)
      .scale(scale.set(rx * w, ry * h, rz))
      .setPosition(x * w, y * h, z);
    world.setColorAt(world.count, colors[color]);
    world.setMatrixAt(world.count++, piece);
  }
  function update(animals, t, eye, celebration = 0) {
    hoop.visible = sky.visible = animals.length > 0;
    body.count = world.count = cords.count = 0;
    if (!animals.length) return;
    let pull = 0;
    for (const a of animals) {
      if (a.scale <= 0) continue;
      const home = a.mode === 'home',
        free = a.mode === 'held' || a.mode === 'free';
      const near = free && (a.x - eye.x) ** 2 + (a.y - eye.y) ** 2 + (a.z - eye.z) ** 2 < 1.8;
      const wave = t * (near || celebration ? 1 : 0.66);
      const beat = Math.sin(3 * wave + a.id);
      const attention = a.attention || 0;
      const blink = a.id === 1 ? 0 : Math.max(0, 1 - Math.abs(((wave + a.id * 0.77) % 3.6) - 1.8) * 10);
      const flap = a.id === 9 ? Math.sin(wave * 10) : 0;
      const wag = free ? Math.max(-0.26, Math.min(0.26, a.vx * 0.18)) : 0;
      const squeeze = a.squeeze || 0;
      const turn = free ? Math.atan2(eye.x - a.x, eye.z - a.z) : 0;
      const size = 0.189 * a.scale * (1 + 0.036 * attention);
      const rise = home ? size * 0.08 * Math.sin(2 * t + a.id) : 0;
      const drift = home ? size * 0.09 * Math.sin(1.65 * t + a.id * 3) : 0;
      const batch = a.inside ? world : body;
      if (a.mode === 'held') pull = Math.max(pull, 0.5 + 0.5 * a.magnet);
      if (a.mode === 'return') pull = Math.max(pull, 1 - a.travel ** 4);
      const squash = 0.16 * squeeze + (a.bump || 0);
      const stretch = a.stretch || 0;
      root.makeRotationY(turn + (a.id === 3 ? -0.23 : 0) + 0.14 * beat);
      root.multiply(
        piece.makeRotationZ(0.08 * beat - wag + (a.id === 8 ? 0.23 * attention : 0.09 * attention)),
      );
      root
        .scale(
          scale.set(
            size * (1 + 0.5 * squash - 0.36 * stretch),
            size * (1 - squash - 0.31 * stretch),
            size * (1 + stretch + 0.4 * squash),
          ),
        )
        .setPosition(a.x + drift, a.y + rise, a.z);
      for (const b of models[a.id]) {
        let x = b.x,
          y = b.y,
          z = b.z,
          tilt = b.tilt + b.wiggle * beat,
          height = b.h;
        const side = Math.sign(b.x);
        switch (b.joint) {
          case 'eye':
          case 'pupil':
            height *= 1 - 0.93 * blink;
            if (b.joint === 'pupil') y -= 0.035 * blink;
            break;
          case 'ear':
            if (a.id === 5) y += 0.068 * Math.sin(19 * wave + side) * Math.max(0, beat);
            else {
              tilt += side * (wag + 0.14 * Math.sin(6 * wave + side));
              y += 0.055 * Math.cos(wave * 6 + side);
            }
            break;
          case 'arm':
            if (a.id === 2) {
              tilt += side * attention * 1.21;
              y += 0.2 * attention;
              x += side * 0.09 * attention;
            }
            break;
          case 'chickWing':
            tilt += side * (attention + 0.3) * (1 + 0.55 * flap);
            break;
          case 'tail':
            z += 0.092 * Math.sin(5 * wave);
            break;
          case 'tentacle':
            y += 0.09 * Math.sin(5 * wave + Math.atan2(b.z, b.x) * 2);
            break;
        }
        piece
          .makeRotationZ(tilt)
          .scale(scale.set(b.w, height, b.d))
          .setPosition(x, y, z);
        piece.premultiply(root);
        batch.setColorAt(batch.count, b.c);
        batch.setMatrixAt(batch.count++, piece);
      }
      const handle = handles[a.id];
      if (a.inside || (free && a.scale < 0.3)) continue;
      const k = free ? 1 : Math.max(0, 1 - a.travel / 0.32);
      for (let j = 1; j < a.line.length; j++)
        link(a.line[j - 1], a.line[j], thread, free ? 1 : 1 - a.travel / 0.55);
      if (!k) continue;
      const tip = a.line.at(-1);
      const co = Math.cos(turn),
        si = Math.sin(turn);
      p0.copy(tip);
      for (let i = 1; i < loop.length; i++) {
        const l = loop[i];
        p1.set(tip.x + l.x * k * co, tip.y + l.y * k, tip.z - l.x * k * si);
        // When held at the very end, let the loop itself reach for the ring.
        if (a.aim && a.magnet && a.grips.at(-1)?.slot === a.line.length - 1) {
          p1.lerp(a.aim, -l.y * 10 * a.magnet);
        }
        link(p0, p1, handle, 1.85 * k);
        p0.copy(p1);
      }
      body.setColorAt(body.count, handle);
      body.setMatrixAt(
        body.count++,
        piece.makeScale(0.012 * k, 0.012 * k, 0.012 * k).setPosition(tip.x, tip.y, tip.z),
      );
    }
    hoop.material.uniforms.time.value = t;
    hoop.material.uniforms.pull.value = pull;
    hoop.scale.setScalar(1 + 0.055 * pull + 0.019 * Math.sin(4 * t));
    meadow(mound, t, ring, pull);
    world.instanceMatrix.needsUpdate = world.instanceColor.needsUpdate = true;
    body.instanceMatrix.needsUpdate = body.instanceColor.needsUpdate = true;
    if (cords.count) cords.instanceMatrix.needsUpdate = cords.instanceColor.needsUpdate = true;
  }
  return {
    update,
    dispose() {
      for (const m of [sky, hoop]) {
        m.removeFromParent();
        m.geometry.dispose();
        m.material.dispose();
      }
      for (const m of [body, world, cords]) {
        m.removeFromParent();
        m.geometry.dispose();
        m.material.dispose();
        m.dispose();
      }
    },
  };
}
