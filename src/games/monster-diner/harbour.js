import panorama from './harbour.webp';
import { T, Bake, mesh, canvas, sin, cos, output, ink } from './art.js';

// The bend keeps the piazza around the viewer at oblique angles. Only the
// distant buildings live on the painting. Everything crossing it has depth.
export function harbour(p, night, mat) {
  const ready = { value: 0 },
    clock = { value: 0 };
  const map = new T.TextureLoader().load(panorama, () => {
    ready.value = 1;
  });
  map.colorSpace = T.SRGBColorSpace;
  // Put the UV seam behind the diner. Project once on the CPU so neither
  // eye pays for inverse trig on every fragment of the sky.
  const dome = new T.SphereGeometry(8, 36, 16, Math.PI / 2);
  const st = dome.attributes.uv;
  for (let i = 0; i < st.count; i++)
    st.setXY(i, 0.5 + (0.5 - st.getX(i)) * Math.PI * 2 * 0.456, 0.51 + (st.getY(i) - 0.5) * Math.PI * 1.02);
  const sky = mesh(
    p,
    dome,
    new T.ShaderMaterial({
      side: T.BackSide,
      uniforms: { painting: { value: map }, night, ready, clock },
      vertexShader: `varying vec2 st;void main(){
      st=uv;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
      fragmentShader: `
      uniform sampler2D painting; uniform float night,clock,ready;varying vec2 st;
      void main(){

        vec2 q=1.-abs(mod(st,2.)-1.);
        q.y=clamp(st.y,.002,.998);
        vec3 pigment=texture2D(painting,q).rgb;
        float dusk=sin(3.14159*night);
        vec3 ambient=mix(vec3(.96,1.,.98),vec3(.078,.108,.27),night);
        ambient+=dusk*vec3(.29,-.094,-.17);
        float lamps=smoothstep(.42,.83,pigment.r)*smoothstep(.12,.38,pigment.r-pigment.b);
        float haze=smoothstep(.89,1.23,st.y);
        vec3 c=mix(pigment,vec3(.47,.49,.48),.14)*ambient+.015*vec3(.9,.75,1.);
        c+=lamps*vec3(1.,.48,.105)*(.08+.88*night)*(.94+.06*sin(clock*2.4+q.x*90.));
        c=mix(c,vec3(.15,.48,.76)*ambient,haze);
        c=mix(c,vec3(.17,.116,.097)*ambient,1.-smoothstep(-.19,.02,st.y));
        gl_FragColor=vec4(mix(vec3(.48,.57,.55)*ambient,c,ready),1.);
        ${output}
      }`,
    }),
    0,
    0.33,
    0,
  );
  sky.renderOrder = 12;
  // A cable tram with a passenger and the same winged parcel motif as the courier.
  const wire = new Bake();
  for (const y of [0.76, 0.81])
    wire.line(
      0x443730,
      [
        [-5, y + 0.5, -3.4],
        [0, y, -3.4],
        [5, y + 0.5, -3.4],
      ],
      0.008,
      0.2,
      24,
    );
  wire.finish(p, mat);
  const car = new Bake()
    .box(0x9d3326, 0, -0.386, 0, 0.59, 0.215, 0.31, 0.05)
    .box(0xeaac52, 0, -0.305, 0, 0.612, 0.041, 0.34, 0.018, 2)
    .box(0x225153, 0, -0.086, 0, 0.65, 0.084, 0.375, 0.038)
    .box(0x784628, 0, -0.044, 0, 0.092, 0.108, 0.063, 0)
    .ball(0xf4a442, 0, -0.263, 0, 0.106, 0.135, 0.088, 0.23, undefined, 10);
  for (const side of [-1, 1]) {
    car
      .box(0x543629, side * 0.257, -0.204, 0, 0.023, 0.205, 0.26, 0)
      .ball(ink, 0.038 * side, -0.227, 0.079, 0.018, 0.027, 0.014, 0.3, undefined, 7)
      .ball(0xffbf64, 0.208 * side, -0.39, 0.154, 0.034, 0.034, 0.011, -1, undefined, 8);
  }
  const tram = car.finish(p, mat);
  return (t) => {
    clock.value = t;
    const x = 5 * sin(t * 0.146 - 1.1);
    tram.position.set(x, 0.761 + 0.02 * x * x, -3.4);
    tram.rotation.z = 0.04 * x + 0.046 * sin(t * 3);
  };
}

// Cased oak reveal, patinated fittings, ribbed paper lamps and an old
// scalloped canvas valance. All the hardware is one opaque batch.
export function windowCase(root, w, h, mat) {
  const trim = new Bake(),
    oak = 0x753e26,
    edge = 0x3d2622,
    brass = 0xd29747,
    verde = 0x236660;
  const a = w * 0.5 - 0.01,
    b = h * 0.5 - 0.01;
  for (const k of [-1, 1]) {
    trim
      .box(edge, 0, k * (b - 0.025), -0.079, w, 0.075, 0.102, 0.01)
      .box(oak, 0, k * (b - 0.024), -0.037, w, 0.054, 0.037, 0.005)
      .box(brass, 0, k * (b - 0.047), -0.019, w, 0.005, 0.006, 0.002, 1.6)
      .box(edge, k * (a - 0.019), 0, -0.079, 0.065, h, 0.11, 0.007)
      .box(oak, k * (a - 0.019), 0, -0.041, 0.045, h, 0.044, 0.006)
      .box(brass, k * (a - 0.04), 0, -0.021, 0.005, h, 0.007, 0.002, 1.6);
    for (let j = 0; j < 4; j++) {
      const d = j * 0.009;
      trim.box(j % 2 ? 0x8d5332 : 0x5e2d1e, k * (a - 0.005 - d), 0, -0.018, 0.002, h, 0.002, 0);
      trim.box(j % 2 ? 0x8d5332 : 0x5e2d1e, 0, k * (b - 0.005 - d), -0.017, w, 0.002, 0.002, 0);
    }
    for (const l of [-1, 1]) {
      trim
        .box(verde, k * (a - 0.021), l * (b - 0.061), -0.015, 0.048, 0.124, 0.016, 0.005)
        .box(verde, k * (a - 0.07), l * (b - 0.019), -0.015, 0.145, 0.04, 0.016, 0.004)
        .box(0xb2793d, k * (a - 0.081), l * (b - 0.081), -0.088, 0.019, 0.144, 0.04, 0, 0.4, [
          0,
          0,
          -k * l * 0.785,
        ]);
      for (const [dx, dy] of [
        [0.02, 0.021],
        [0.021, 0.099],
        [0.116, 0.019],
      ]) {
        trim.ball(brass, k * (a - dx), l * (b - dy), -0.005, 0.007, 0.007, 0.004, 2, undefined, 8);
      }
    }
  }
  const panels = Math.round(w / 0.118),
    step = w / panels;
  for (let j = 0; j < panels; j++) {
    const x = (j + 0.5) * step - w / 2,
      c = j % 2 ? 0xe6c994 : 0xa43024;
    trim
      .box(c, x, b - 0.064, -0.131, step, 0.064, 0.018, 0, 0.15)
      .ball(c, x, b - 0.094, -0.13, step * 0.497, 0.028, 0.01, 0.15, undefined, 10);
  }
  const lamps = [];
  for (const k of [-1, 1]) {
    const x = k * (a - 0.117),
      y = b - 0.191;
    const lamp = new Bake()
      .drum(edge, 0, 0.076, 0, 0.002, 0.15, 0.002, 0.25, undefined, 6)
      .ball(0xff9b41, 0, 0, 0, 0.043, 0.063, 0.043, -1, undefined, 14);
    for (let j = -3; j <= 3; j++) {
      const r = 0.043 * Math.sqrt(1 - (j * 0.26) ** 2);
      lamp.ring(0xc65220, 0, j * 0.016, 0, r, 0.0016, 0.14, undefined, 12);
    }
    lamp
      .drum(brass, 0, 0.061, 0, 0.022, 0.014, 0.028, 2)
      .drum(edge, 0, -0.062, 0, 0.028, 0.014, 0.021)
      .drum(0xb82013, 0, -0.086, 0, 0.004, 0.039, 0.009, 0.32, undefined, 7);
    lamps.push(lamp.finish(root, mat, x, y, -0.18));
    for (let j = 0; j < 14; j++) {
      const v = j * 0.016;
      trim.ball(
        [0x2c5940, 0x60803b, 0x8a9d48][j % 3],
        k * (a - 0.06 + 0.021 * sin(j * 3)),
        b - 0.099 - v,
        -0.114,
        0.029,
        0.013,
        0.008,
        0.08,
        [0, 0, 0.58 * cos(j * 3)],
        7,
      );
    }
  }
  // Chips expose honey-coloured wood at the corners of the rails.
  for (let j = 0; j < 62; j++) {
    const x = 0.93 * a * sin(j * 4.11),
      y = (j % 2 ? 1 : -1) * (b - 0.017 - 0.014 * sin(j * 2));
    trim.box(
      j % 3 ? 0xb46b39 : 0x41251c,
      x,
      y,
      -0.015,
      0.004 + 0.012 * (1 + sin(j * 3)),
      0.0015,
      0.002,
      0,
      0.18,
    );
  }
  trim.finish(root, mat);
  const glow = canvas(96, 96, (g) => {
    const f = g.createRadialGradient(48, 48, 0, 48, 48, 48);
    f.addColorStop(0, '#fff69e');
    f.addColorStop(0.23, '#ff9b3277');
    f.addColorStop(1, '#ff532000');
    g.fillStyle = f;
    g.fillRect(0, 0, 96, 96);
  });
  const light = new T.MeshBasicMaterial({
    map: glow,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  lamps.forEach((l) => mesh(l, new T.PlaneGeometry(0.34, 0.34), light, 0, 0, 0.055));
  return (t, n) => {
    lamps.forEach((o, i) => (o.rotation.z = 0.075 * sin(2.2 * t + i * 3) + 0.019 * sin(4 * t)));
    light.opacity = 0.41 + 0.38 * n + 0.037 * sin(t * 8);
  };
}
