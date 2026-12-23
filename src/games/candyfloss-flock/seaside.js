import {
  AlwaysStencilFunc,
  ReplaceStencilOp,
  Mesh,
  MeshBasicMaterial,
  ShaderMaterial,
  PlaneGeometry,
  ShapeGeometry,
  Shape,
  Group,
  SphereGeometry,
  BackSide,
} from '@iwsdk/core';
import { finish, stencil, paints, red, teal, gold, cream } from './craft.js';

export function seaside(glass, w, h, batch, U, view) {
  const x = w * 0.5 - 0.004,
    y = h * 0.5 - 0.004,
    r = 0.035;
  const cut = new Shape();
  cut.moveTo(-x + r, -y);
  cut.lineTo(x - r, -y);
  cut.quadraticCurveTo(x, -y, x, -y + r);
  cut.lineTo(x, y - r);
  cut.quadraticCurveTo(x, y, x - r, y);
  cut.lineTo(-x + r, y);
  cut.quadraticCurveTo(-x, y, -x, y - r);
  cut.lineTo(-x, -y + r);
  cut.quadraticCurveTo(-x, -y, -x + r, -y);
  const mask = new Mesh(
    new ShapeGeometry(cut, 5),
    new MeshBasicMaterial({
      colorWrite: false,
      depthWrite: false,
      depthTest: false,
      stencilWrite: true,
      stencilRef: 128,
      stencilWriteMask: 128,
      stencilFunc: AlwaysStencilFunc,
      stencilZPass: ReplaceStencilOp,
    }),
  );
  mask.renderOrder = -90;
  glass.add(mask);
  const sky = new Mesh(
    new SphereGeometry(18, 32, 16),
    new ShaderMaterial({
      ...stencil,
      side: BackSide,
      vertexShader: `
      varying vec3 ray;
      void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
      fragmentShader: `
      varying vec3 ray;
      void main(){
        vec3 d=normalize(ray);
        vec3 c=mix(vec3(1.,.89,.64),vec3(.055,.56,1.),smoothstep(-.21,.23,d.y));
        c+=vec3(.41,.32,.13)*pow(max(0.,dot(d,normalize(vec3(-.6,.37,-1.)))),20.);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
    }),
  );
  glass.add(sky);
  const park = new Group();
  park.scale.setScalar(view.scale);
  glass.add(park);
  const sea = new Mesh(
    new PlaneGeometry(28, 15, 48, 26).rotateX(-Math.PI / 2),
    new ShaderMaterial({
      uniforms: U,
      ...stencil,
      vertexShader: `
      varying vec3 p;
      uniform float clock;
      void main(){
        p=position;
        p.y+=.014*sin(p.x*6.+p.z*16.+clock*2.)+.01*sin(p.z*9.-p.x*3.-clock*1.6);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
      fragmentShader: `
      varying vec3 p;
      uniform float clock;
      void main(){
        float a=sin(p.z*83.+sin(p.x*13.+clock)+clock*3.)+sin(p.x*20.+p.z*67.-clock*1.5);
        vec3 c=mix(vec3(.014,.57,.58),vec3(.04,.36,.72),(1.-smoothstep(2.,7.,p.z)));
        c+=.53*smoothstep(1.64,2.,a)+p.y*2.;
        gl_FragColor=vec4(mix(c,vec3(.99,.87,.69),(1.-smoothstep(-6.,4.,p.z))),1.);
        #include <colorspace_fragment>
      }`,
    }),
  );
  sea.position.set(0, -0.52, -7.5);
  park.add(sea);
  const mat = finish(U),
    shore = batch(),
    clouds = batch(),
    boats = batch(),
    flags = batch();
  const wood = 0x9a5043;
  for (let i = 0; i < 19; i++) {
    const X = (i - 9) * 0.87,
      Y = 0.455 + 0.34 * Math.sin(5 * i),
      Z = -4.8 - 1.1 * Math.cos(i * 2);
    for (let j = -2; j <= 2; j++) {
      const a = 1 - Math.abs(j) * 0.28;
      clouds.ball(0xfff9ed, X + j * 0.18, Y + a * 0.08, Z, 0.3 * a + 0.09, a * 0.22, a * 0.24, 8);
    }
  }
  const mist = clouds.mesh(park, mat);
  for (let i = -10; i <= 10; i++) {
    const X = i * 0.079;
    shore.box(i % 2 ? 0xcd7754 : 0xe69862, X, -0.37, -0.29, 0.078, 0.026, 0.365);
    if (i % 3 === 0) {
      shore.cyl(wood, X, -0.48, -0.145, 0.019, 0.34, 0.019, 7);
      shore.cyl(cream, X, -0.329, -0.145, 0.02, 0.034, 0.02, 7);
    }
  }
  shore.box(wood, 0, -0.402, -0.15, 1.68, 0.042, 0.031);
  for (let i = 0; i < 7; i++) {
    const X = (i - 3.4) * 0.72,
      Z = -1.35 - (i % 3) * 0.53;
    boats.ball(paints[i % 6], X, 0, Z, 0.141, 0.046, 0.052, 8);
    boats.rod(wood, X, 0, Z, X, 0.294, Z, 0.006);
    boats.cyl(cream, X - 0.064, 0.155, Z, 0.084, 0.216, 0.001, 3, 0, 0, -0.36);
    boats.cyl(i % 2 ? red : gold, X + 0.045, 0.137, Z, 0.055, 0.167, 0.001, 3, 0, 0, 0.34);
  }
  const flotilla = boats.mesh(park, mat);
  const X = -1.39,
    Z = -1.84;
  shore.ball(0x818297, X, -0.513, Z, 0.47, 0.147, 0.36, 12);
  for (let i = 0; i < 6; i++)
    shore.cyl(i % 2 ? red : cream, X, -0.35 + i * 0.093, Z, 0.124 - i * 0.009, 0.094, 0.115 - i * 0.009);
  shore.cyl(0x29466a, X, 0.165, Z, 0.117, 0.034);
  shore.cyl(0xffdf88, X, 0.238, Z, 0.07, 0.127);
  shore.cyl(red, X, 0.339, Z, 0.112, 0.087, 0.008);
  for (let i = 0; i < 6; i++)
    shore.cyl(0x235478, X + 0.071 * Math.cos(i * 1.047), 0.234, Z + 0.071 * Math.sin(i * 1.047), 0.007, 0.119);
  for (const sign of [-1, 1])
    for (let i = 0; i < 5; i++) {
      const x0 = sign * (0.65 + 0.164 * i),
        z = -0.72 - 0.16 * i;
      shore.box(wood, x0, -0.444, z, 0.18, 0.031, 0.205);
      for (const d of [-1, 1]) shore.cyl(wood, x0 + 0.055 * d, -0.51, z + 0.065, 0.011, 0.115);
      shore.box(paints[i + 1], x0, -0.302, z, 0.149, 0.26, 0.15);
      shore.box(cream, x0, -0.326, z + 0.08, 0.067, 0.184, 0.01);
      shore.box(teal, x0, -0.295, z + 0.088, 0.045, 0.05, 0.006);
      shore.ball(gold, x0 + 0.022, -0.346, z + 0.09, 0.006);
      shore.cyl(red, x0, -0.139, z, 0.145, 0.093, 0.005, 4, 0, 0.785);
      for (const d of [-1, 1]) shore.box(cream, x0 + 0.057 * d, -0.302, z + 0.081, 0.017, 0.25, 0.01);
    }
  shore.mesh(park, mat);
  const trim = batch(),
    jars = batch();
  const n = 2 * Math.ceil(w / 0.122);
  for (let i = 0; i < n; i++) {
    const a = w / n,
      X = -w / 2 + a * (i + 0.5),
      c = i % 2 ? cream : 0xff5487;
    trim.box(c, X, y - 0.014, 0.015, a + 0.0005, 0.012, 0.093, 0.39);
    trim.ball(c, X, y - 0.031, 0.056, a * 0.5, 0.023, 0.007, 10);
    trim.ball(0xffe392, X, y - 0.035, 0.062, 0.0045, 0.0045, 0.0045, 6);
  }
  trim.box(teal, 0, -y + 0.009, 0.008, w, 0.027, 0.05);
  trim.box(gold, 0, -y + 0.027, 0.025, w, 0.008, 0.018);
  for (const d of [-1, 1]) {
    const a = d * (x - 0.012);
    trim.cyl(red, a, 0, 0.008, 0.013, h);
    trim.cyl(gold, a, 0, 0.01, 0.014, h * 0.13);
    for (let i = 0; i < 10; i++) trim.ball(0xffe692, a, ((i - 4.5) * h) / 11, 0.021, 0.005, 0.005, 0.005, 6);
    const shelf = d * (x - 0.097),
      base = -y + 0.044;
    trim.box(wood, shelf, base - 0.01, 0.054, 0.187, 0.021, 0.132);
    for (let j = 0; j < 2; j++) {
      const J = shelf + (j - 0.5) * 0.083,
        H = j === 0 ? 0.136 : 0.098;
      jars.lathe(
        0x83edff,
        J,
        base,
        0.06,
        [
          [0.03, 0],
          [0.036, 0.009],
          [0.036, H - 0.02],
          [0.027, H - 0.008],
          [0.027, H],
        ],
        18,
      );
      trim.cyl(gold, J, base + H, 0.06, 0.031, 0.011);
      trim.ball(red, J, base + H + 0.012, 0.06, 0.012);
      trim.ring(cream, J, base + 0.007, 0.06, 0.034, 0.002, 14, Math.PI / 2);
      trim.rod(0xb9f6fd, J - 0.024, base + 0.025, 0.087, J - 0.024, base + H - 0.025, 0.087, 0.0015);
      for (let k = 0; k < 24; k++)
        trim.ball(
          paints[(k + j) % 6],
          J + 0.021 * Math.sin(k * 2.4),
          base + 0.013 + (k * (H - 0.041)) / 24,
          0.06 + 0.021 * Math.cos(k * 2.4),
          0.012,
          0.011,
          0.012,
          6,
        );
    }
    // Painted seaside plaques with a three-dimensional peppermint rosette.
    trim.box(wood, a, y - 0.115, 0.039, 0.079, 0.079, 0.012, 0, 0, 0.785);
    trim.cyl(teal, a, y - 0.115, 0.051, 0.036, 0.012, 0.036, 24, Math.PI / 2);
    for (let j = 0; j < 10; j++) {
      const angle = (j * Math.PI) / 5;
      trim.ball(
        j % 2 ? cream : red,
        a + 0.017 * Math.cos(angle),
        y - 0.115 + 0.017 * Math.sin(angle),
        0.059,
        0.014,
        0.006,
        0.004,
        6,
        0,
        0,
        angle + 0.32,
      );
    }
    for (let j = 0; j < 6; j++) {
      const X = d * x * (1 - j / 10),
        Y = y - 0.016 - 0.085 * Math.sin((j * Math.PI) / 6);
      flags.rod(
        wood,
        X,
        Y,
        -0.062,
        X - (d * x) / 10,
        y - 0.016 - 0.085 * Math.sin(((j + 1) * Math.PI) / 6),
        -0.062,
        0.0016,
      );
      flags.cyl(paints[(j + 2) % 6], X, -0.019 + Y, -0.061, 0.0003, 0.038, 0.021, 3, 0, 0, 0.12 * Math.cos(j));
    }
  }
  flags.mesh(glass, finish(U, 'inside', 'p.z+=.014*sin(clock*3.+p.x*26.+p.y*26.);'));
  trim.mesh(glass, finish(U, 'room'));
  jars.mesh(glass, finish(U, 'room', '', 'col+=pow(rim,3.);', 0.22));
  return (t) => {
    mist.position.x = 0.32 * Math.sin(t * 0.088);
    flotilla.position.set(0.25 * Math.sin(t * 0.23), -0.52 + 0.013 * Math.sin(t * 2), 0);
  };
}
