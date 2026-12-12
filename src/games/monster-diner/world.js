import {
  T,
  mesh,
  group,
  Bake,
  lacquer,
  canvas,
  sin,
  cos,
  clamp,
  output,
  red,
  ink,
  gold,
  milk,
  mint,
} from './art.js';

export function street(root, w, h, y) {
  const bit = 0x80,
    night = { value: 0 },
    mat = lacquer(night, true);
  const s = new T.Shape(),
    a = w / 2 - 0.006,
    b = h / 2 - 0.006,
    r = Math.min(a, b, 0.053);
  s.moveTo(-a + r, -b);
  s.lineTo(a - r, -b);
  s.quadraticCurveTo(a, -b, a, -b + r);
  s.lineTo(a, b - r);
  s.quadraticCurveTo(a, b, a - r, b);
  s.lineTo(-a + r, b);
  s.quadraticCurveTo(-a, b, -a, b - r);
  s.lineTo(-a, -b + r);
  s.quadraticCurveTo(-a, -b, -a + r, -b);
  const mask = mesh(
    root,
    new T.ShapeGeometry(s),
    new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false }),
    0,
    0,
    -0.014,
  );
  mask.renderOrder = -90;
  const avenue = group(root, 0, y, 0);
  const sky = mesh(
    avenue,
    new T.SphereGeometry(14, 32, 16),
    new T.ShaderMaterial({
      side: T.BackSide,
      uniforms: { night },
      vertexShader: `varying vec3 p;void main(){
      p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
      fragmentShader: `varying vec3 p;uniform float night;
      void main(){
        vec3 d=normalize(p); float v=smoothstep(-.1,.64,d.y);
        vec3 day=mix(vec3(1.,.88,.56),vec3(.055,.62,1.),v);
        vec3 dusk=mix(vec3(1.,.31,.079),vec3(.39,.135,.68),v);
        vec3 c=mix(day,dusk,smoothstep(0.,.53,night));
        c=mix(c,mix(vec3(.32,.07,.47),vec3(.015,.012,.105),v),smoothstep(.5,1.,night));
        float sun=length(d-normalize(vec3(-.26,.26,-1.)));
        c+=vec3(1.,.76,.3)*(.6*exp(-sun*6.)+1.-smoothstep(.084,.088,sun));
        gl_FragColor=vec4(c,1.);
        ${output}
      }`,
    }),
  );
  sky.renderOrder = -18;
  const tex = canvas(512, 512, (g) => {
    g.fillStyle = '#544675';
    g.fillRect(0, 0, 512, 512);
    for (let j = 0; j < 12; j++)
      for (let i = -1; i < 7; i++) {
        const x = i * 80 + (j % 2) * 40,
          z = j * 43;
        g.fillStyle = ['#bc8e87', '#d19f84', '#b68c92', '#ac8189'][(i + 9 + j * j) % 4];
        g.beginPath();
        g.roundRect(x, z, 77, 40, 9);
        g.fill();
        g.strokeStyle = '#f7c59b';
        g.stroke();
      }
  });
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(8, 6);
  const road = mesh(avenue, new T.PlaneGeometry(19, 14), new T.MeshBasicMaterial({ map: tex }), 0, -1.08, -7);
  road.rotation.x = -Math.PI / 2;
  const town = new Bake();
  for (const side of [-1, 1])
    for (let i = 0; i < 6; i++) {
      const x = side * (2.65 + i * 0.16),
        z = -1.9 - i * 1.84,
        H = 2.75 + 0.64 * sin(i * 7 + side),
        c = [0xc74456, 0xffaa47, 0x218b96, 0xa459a0][(i + (side + 1)) % 4];
      town
        .box(c, x, H / 2 - 1.08, z, 2.4, H, 1.78, 0.085)
        .drum(0x373060, x, H - 0.73, z, 0.42, 0.89, 1.58, 0.4, [0, 0.785, 0], 4)
        .box(ink, x - side * 1.21, -0.27, z, 0.1, 1.44, 1.56, 0)
        .box(0xffb85a, x - side * 1.27, -0.25, z, 0.036, 1.1, 1.4, 0, -1)
        .box(milk, x - side * 1.27, 0.99, z, 0.05, 0.72, 0.61, 0.023)
        .box(0x43234e, x - side * 1.3, 1, z, 0.04, 0.62, 0.51, 0)
        .box(0xffdf72, x - side * 1.33, 1, z, 0.034, 0.53, 0.42, 0, -1);
      for (let k = -1; k <= 1; k++) town.box(ink, x - side * 1.31, -0.27, z + k * 0.39, 0.043, 1.22, 0.043, 0);
      for (let k = 0; k < 8; k++) {
        const u = z - 0.77 + k * 0.22;
        town
          .box(k % 2 ? milk : c, x - side * 1.45, 0.48, u, 0.67, 0.055, 0.22, 0, 0.4, [0, 0, side * 0.31])
          .ball(k % 2 ? milk : c, x - side * 1.75, 0.355, u, 0.07, 0.119, 0.111, 0.3, undefined, 8);
      }
      town.box(0x987280, x - side * 0.86, -1.04, z, 1.83, 0.16, 1.86, 0.045);
      for (let k = 0; k < 3; k++)
        town.ball(
          0x217574,
          x - side * 1.62,
          -0.81,
          z + 0.73 - 0.1 * k,
          0.2,
          0.24 + 0.08 * k,
          0.18,
          0.2,
          undefined,
          8,
        );
    }
  for (let j = -9; j <= 9; j++) {
    const H = 1.8 + 1.24 * cos(j * 5);
    town
      .box(0x50437b, j * 0.65, H / 2 - 1, -11, 0.68, H, 1, 0)
      .drum(0x3c346b, j * 0.65, H - 0.55, -11, 0.04, 0.99, 0.54, 0.3, undefined, 6);
    for (let k = 0; k < 3; k++) town.box(0xffbf6a, j * 0.65, H - 1.25 - k * 0.27, -10.48, 0.12, 0.15, 0.01, 0, -1);
  }
  for (let i = 0; i < 3; i++) {
    const z = -2.1 - i * 3.1,
      Y = 1.19 + i * 0.42;
    town.line(
      ink,
      [
        [-2, Y + 0.76, z],
        [0, Y, z],
        [2, Y + 0.76, z],
      ],
      0.014,
    );
    for (let j = -5; j <= 5; j++) {
      const x = j * 0.34,
        y = Y + 0.19 * x * x;
      town
        .drum(ink, x, y - 0.054, z, 0.037, 0.109)
        .ball([red, 0xffc13b, mint][(j + 6 + i) % 3], x, y - 0.16, z, 0.082, 0.112, 0.082, -1, undefined, 10)
        .ring(gold, x, y - 0.227, z, 0.061, 0.012, 0.5, undefined, 10);
    }
  }
  town.finish(avenue, mat);
  const crowd = Array.from({ length: 7 }, (_, i) => {
    const p = new Bake()
      .ball([0x5d3569, 0x163854, 0x325273][i % 3], 0, 0.37, 0, 0.212, 0.31, 0.17)
      .ball(ink, 0, 0.43, 0.12, 0.14, 0.09, 0.065);
    for (const j of [-1, 1])
      p.ball(milk, j * 0.055, 0.44, 0.185, 0.024, 0.034, 0.018, -1)
        .drum(gold, 0.113 * j, 0.67, 0, 0, 0.18, 0.057)
        .ball(ink, j * 0.082, 0.07, 0, 0.086, 0.071, 0.123);
    return p.finish(avenue, mat);
  });
  const blind = new Bake();
  for (let i = 0; i < 16; i++)
    blind.box(i % 2 ? 0xa8c5d3 : 0x839fb5, 0, (i * h) / 16 + h / 32, 0, w - 0.02, h / 16, 0.034, 0.009, 2);
  blind.box(red, 0, 0.024, 0, w - 0.02, 0.052, 0.048, 0.012);
  const shutter = blind.finish(root, mat, 0, -h / 2, -0.036);
  // PlaySystem may reset the game clip on transition. Restore only our bit.
  const materials = new Set();
  function seal() {
    root.traverse((o) => {
      if (o.material) materials.add(o.material);
    });
    apply();
  }
  function apply() {
    for (const m of materials) {
      if (m.stencilWrite && m.stencilRef === bit) continue;
      const write = m === mask.material;
      m.stencilWrite = true;
      m.stencilRef = m.stencilFuncMask = bit;
      m.stencilWriteMask = write ? bit : 0;
      m.stencilFunc = write ? T.AlwaysStencilFunc : T.EqualStencilFunc;
      m.stencilFail = m.stencilZFail = T.KeepStencilOp;
      m.stencilZPass = write ? T.ReplaceStencilOp : T.KeepStencilOp;
      m.userData.pwClip = true;
    }
  }
  return {
    seal,
    update(t, n, dt) {
      apply();
      night.value += (clamp((n - 2) / 6) - night.value) * dt * 0.58;
      road.material.color.setRGB(1 - night.value * 0.75, 1 - night.value * 0.73, 1 - night.value * 0.42);
      shutter.visible = t < 1.14;
      shutter.position.y = h * (0.52 - 1.02 * (1 - clamp(t / 1.14)) ** 2) + 0.003 * sin(t * 56);
      crowd.forEach((o, i) => {
        o.position.set(
          (((i * 3.73 + t * 0.58) % 4) - 2) * (i % 2 ? 1 : -1),
          -1.08 + 0.059 * Math.abs(sin(6 * t + i)),
          -2.25 - i * 0.8,
        );
        o.rotation.z = 0.13 * sin(6 * t + i);
      });
    },
  };
}
