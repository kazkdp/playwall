import * as T from 'three';
import { finish, mesh, paint, pool, windowed } from './art.js';

function opening(root, PW, PH) {
  const inset = .004, x = PW / 2 - inset, y = PH / 2 - inset;
  const r = Math.min(.05, Math.min(PW, PH) * .08) - inset;
  const s = new T.Shape();
  s.moveTo(-x + r, -y);
  s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0);
  s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2);
  s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI);
  s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, 1.5 * Math.PI);
  const mask = mesh(root, new T.ShapeGeometry(s, 6), new T.MeshBasicMaterial({
    colorWrite: false, depthWrite: false, depthTest: false,
    stencilWrite: true, stencilRef: 128, stencilWriteMask: 0x80,
    stencilFunc: T.AlwaysStencilFunc, stencilZPass: T.ReplaceStencilOp,
  }));
  mask.renderOrder = -90;
}

function sky(root, eye, kit) {
  // A continuous back shell also covers views above, below and past the arc.
  const g = new T.SphereGeometry(16, 36, 24, Math.PI, Math.PI);
  const p = g.attributes.position, colors = new Float32Array(p.count * 3);
  const c = new T.Color(), high = new T.Color(0x367eb2), mist = new T.Color(0xffdfab);
  for (let i = 0; i < p.count; i++) {
    c.copy(mist).lerp(high, T.MathUtils.smoothstep(p.getY(i), 0, 8));
    c.toArray(colors, i * 3);
  }
  g.setAttribute('color', new T.BufferAttribute(colors, 3));
  mesh(root, g, windowed(new T.MeshBasicMaterial({
    side: T.BackSide, vertexColors: true, toneMapped: false,
  }))).position.y = eye;
  if (!kit.sky) return;

  const arc = new T.PlaneGeometry(1, 1, 56, 1), pos = arc.attributes.position;
  const sweep = 168 * Math.PI / 180, radius = 10.5;
  for (let i = 0; i < pos.count; i++) {
    const a = pos.getX(i) * sweep;
    pos.setXYZ(i, radius * Math.sin(a), eye + (pos.getY(i) + .5 - kit.horizon) *
      radius * sweep * 9 / 16, -radius * Math.cos(a));
  }
  mesh(root, arc, windowed(new T.ShaderMaterial({
    toneMapped: false,
    uniforms: { painting: { value: kit.sky }, uCut: { value: kit.horizon - .19 }, mist: { value: mist } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform sampler2D painting;
      uniform float uCut;
      uniform vec3 mist;
      varying vec2 vUv;
      void main() {
        if (vUv.y < uCut) discard;
        vec3 rgb = texture2D(painting, vUv).rgb;
        float edge = smoothstep(0., .06, min(vUv.x, 1. - vUv.x));
        vec3 haze = mix(mist, vec3(.037,.209,.445), smoothstep(.46,.9,vUv.y));
        float weight = edge * smoothstep(uCut, uCut + .18, vUv.y) * (1. - smoothstep(.94,1.,vUv.y));
        gl_FragColor = vec4(mix(haze, rgb, weight), 1.);
        #include <colorspace_fragment>
      }`,
  })));
}

export function canyon(root, PW, PH, eye, floor, kit) {
  opening(root, PW, PH);
  sky(root, eye, kit);
  const deck = kit.part('QuarryPlinth', true);
  const plinth = mesh(root, deck.geometry, deck.material);
  plinth.name = 'QuarryPlinth';
  plinth.position.set(0, floor, -1.5);
  plinth.scale.x = PW * .95 / 1.8;

  const rock = paint(), half = PW * .475;
  const layers = [0xffce88, 0xea8652, 0xfeb76a, 0xae4f38];
  for (const s of [-1, 1]) {
    rock.box(0xb36142, s * (half + 2.53), floor - 2.65, -4.03, .82, 5.87, 8.2, 0, -s * .42);
    for (let i = 0; i < 9; i++) {
      const z = -.88 - i * .93, x = s * (half + .99 + .49 * i);
      const top = floor + .34 + .17 * i + .56 * Math.cos(i * 1.8 + s);
      let y = top;
      for (let j = 0; j < 4; j++) {
        const height = [.12, .34, .18, 5.9][j];
        rock.add(new T.CylinderGeometry(.48, .55, 1, 7), layers[j], x, y - height / 2, z,
          1.25 + j * .055 + i * .09, height, 1.54, 0, i);
        y -= height;
      }
      for (let j = 0; j < 5; j++) {
        rock.add(new T.IcosahedronGeometry(.5), j % 2 ? 0x82994c : 0xabb950,
          x + .34 * Math.cos(j), top + .04, z + .29 * Math.sin(j), .37, .19 + j * .02, .35);
      }
    }
  }
  const cliffs = rock.geometry(), attr = cliffs.attributes;
  const c = new T.Color(), gold = new T.Color(0xffdeb2);
  for (let i = 0; i < attr.position.count; i++) {
    const depth = T.MathUtils.smoothstep(-attr.position.getZ(i), .7, 9);
    const below = T.MathUtils.smoothstep(floor - attr.position.getY(i), 1, 4.7);
    const sun = .75 + .24 * attr.normal.getY(i) - .11 * attr.normal.getX(i);
    c.fromBufferAttribute(attr.color, i).multiplyScalar(sun).lerp(gold, Math.max(depth * .63, below));
    attr.color.setXYZ(i, c.r, c.g, c.b);
  }
  mesh(root, cliffs, finish(0, true, true));

  const puff = paint();
  for (let i = 0; i < 6; i++) {
    puff.oval(i < 2 ? 0xffdfb8 : 0xfff2d3, .39 * Math.sin(i * 2), .08 * i, .17 * Math.cos(i),
      1.34 - .14 * i, .34 + .026 * i, .78);
  }
  const clouds = pool(root, puff.geometry(), finish(0, true, true), 8);
  return function drift(t) {
    clouds.clear();
    for (let i = 0; i < 8; i++) {
      const scale = .65 + (i % 4) * .24;
      clouds.put(Math.sin(t * .051 + i * 2.4) * (1.45 + i * .36),
        floor - 2.39 - (i % 3) * .36 + .09 * Math.cos(i + t * .4),
        -2.1 - .77 * i, scale, scale, scale, 0xffffff, 0, i);
    }
    clouds.flush();
  };
}
