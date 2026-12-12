import { T, V, group, Bake, mesh, canvas, tau, sin, cos, clamp, output, red, milk, gold, ink } from './art.js';

export const flavours = [
  [0xfff3c1, 0xff4087],
  [0x61ffcc, 0x492056],
  [0xff9508, 0xc3ff23],
];
function waffle() {
  return canvas(512, 256, (g, w, h) => {
    g.fillStyle = '#d47724';
    g.fillRect(0, 0, w, h);
    for (let y = 0; y <= h; y += 16)
      for (let x = y % 32 ? 0 : 16; x <= w; x += 32) {
        for (const [dy, c, r] of [
          [1, '#9d4510', 16],
          [-1, '#ffce68', 15],
          [0, '#f49f36', 12],
          [0, '#cd6515', 10],
          [2, '#df8123', 8],
        ]) {
          g.fillStyle = c;
          g.beginPath();
          g.moveTo(x - r, y + dy);
          g.lineTo(x, y - r + dy);
          g.lineTo(x + r, y + dy);
          g.lineTo(x, y + r + dy);
          g.fill();
        }
      }
    for (let j = 0; j < 5100; j++) {
      g.fillStyle = j % 3 ? '#65270824' : '#ffefac57';
      g.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5);
    }
  });
}
export function cone(parent, mat) {
  const root = group(parent),
    tex = waffle();
  const profile = [
    [0.001, -0.09],
    [0.014, -0.062],
    [0.053, 0.064],
    [0.055, 0.082],
    [0.049, 0.082],
    [0.046, 0.063],
    [0, -0.075],
  ];
  const shell = new T.LatheGeometry(
    profile.map((p) => new T.Vector2(...p)),
    48,
  );
  // Lathe defaults space UV rows evenly, stretching one waffle diamond
  // over most of the cone. Parameterise the outside in metres instead.
  const uv = shell.attributes.uv;
  for (let j = 0; j < uv.count; j++) {
    const h = profile[j % profile.length][1];
    uv.setY(j, 0.02 + (0.94 * (h + 0.09)) / 0.172);
  }
  mesh(
    root,
    shell,
    new T.MeshStandardMaterial({
      map: tex,
      bumpMap: tex,
      bumpScale: 0.0021,
      roughness: 0.82,
      emissiveMap: tex,
      emissive: 0x775533,
    }),
  );
  const cuff = new Bake();
  // Two-colour candy-store piping and a tiny embossed monster seal.
  for (let i = 0; i < 24; i++) {
    const a = (tau * i) / 24;
    cuff.ball(
      i % 2 ? milk : red,
      0.032 * sin(a),
      -0.004,
      0.032 * cos(a),
      0.0047,
      0.006,
      0.0047,
      0.35,
      undefined,
      6,
    );
  }
  cuff
    .ball(ink, -0.003, -0.021, 0.033, 0.0015, 0.003, 0.001)
    .ball(ink, 0.003, -0.021, 0.033, 0.0015, 0.003, 0.001)
    .ring(0xffb447, 0, 0.082, 0, 0.053, 0.005)
    .ring(0xb85516, 0, 0.07, 0, 0.052, 0.002)
    .drum(red, 0, -0.032, 0, 0.036, 0.076, 0.013)
    .ring(milk, 0, 0.006, 0, 0.035, 0.003)
    .ring(milk, 0, -0.057, 0, 0.017, 0.002)
    .ball(milk, 0, -0.022, 0.027, 0.014, 0.014, 0.004)
    .ball(red, 0, -0.022, 0.031, 0.008, 0.008, 0.002)
    .finish(root, mat);
  return root;
}
function custard() {
  return new T.ShaderMaterial({
    uniforms: {
      a: { value: new T.Color() },
      b: { value: new T.Color() },
      dip: { value: 0 },
      bend: { value: new T.Vector2() },
    },
    vertexShader: `
      uniform vec2 bend;varying vec3 N,E;varying vec2 st;
      void main(){
        vec3 p=position;p.xz+=bend*uv.y*uv.y;
        vec4 q=modelViewMatrix*vec4(p,1.);E=-q.xyz;N=normalMatrix*normal;st=uv;
        gl_Position=projectionMatrix*q;
      }`,
    fragmentShader: `
      varying vec3 N,E;varying vec2 st;
      uniform vec3 a,b;uniform float dip;
      void main(){
        vec3 n=normalize(N),v=normalize(E),l=normalize(vec3(-.6,1.,.48));
        float ribbon=12.56637*st.x+st.y*32.+.19*sin(st.y*26.);
        float stripe=smoothstep(-.17,.17,sin(ribbon));
        float drip=.11*pow(max(0.,sin(st.y*92.+st.x*6.283)),4.);
        float glaze=smoothstep(1.02,1.045,st.y+.63*dip+drip*dip);
        vec3 base=mix(mix(a,b,stripe),vec3(.093,.019,.012),glaze);
        float h=max(0.,dot(n,normalize(l+v)));
        vec3 c=base*(.43+.65*max(0.,(dot(n,l)+.45)/1.45))+.04*base;
        c+=vec3(1.,.55,.36)*.09*max(0.,dot(-n,l))*(1.-glaze);
        c*=.88+.12*smoothstep(-.3,.94,cos(37.699*st.x+st.y*9.));
        c+=vec3(.17,.115,.09)*pow(max(0.,dot(n,normalize(v+vec3(.82,.18,.16)))),92.);
        c+=.16*pow(1.-clamp(abs(dot(n,v)),0.,1.),3.)+(.32+.68*glaze)*pow(h,55.)+.07*pow(h,8.);
        gl_FragColor=vec4(c,1.);
        ${output}
      }`,
  });
}
// Fixed-capacity tube. Radial and upright axes follow the helix. No per-frame
// geometry objects. Hand offsets are recorded as each section leaves the nozzle.
export function iceCream(parent, mat) {
  const root = cone(parent, mat),
    cream = group(root, 0, 0.078, 0);
  const rows = 144,
    sides = 24,
    stride = sides + 1,
    geo = new T.BufferGeometry(),
    idx = [];
  const pos = new T.BufferAttribute(new Float32Array((rows + 1) * stride * 3), 3).setUsage(T.DynamicDrawUsage);
  const uv = new T.BufferAttribute(new Float32Array((rows + 1) * stride * 2), 2);
  for (let i = 0; i <= rows; i++)
    for (let j = 0; j <= sides; j++) {
      const k = i * stride + j;
      uv.setXY(k, j / sides, i / rows);
      if (i < rows && j < sides) idx.push(k, k + stride + 1, k + stride, k, k + 1, k + stride + 1);
    }
  geo.setAttribute('position', pos);
  geo.setAttribute('uv', uv);
  geo.setIndex(idx);
  const shader = custard(),
    u = shader.uniforms,
    ribbon = mesh(cream, geo, shader);
  ribbon.frustumCulled = false;
  const base = mesh(
    cream,
    new T.LatheGeometry(
      [
        [0, -0.007],
        [0.051, -0.007],
        [0.052, 0.004],
        [0.048, 0.012],
        [0.034, 0.019],
        [0, 0.024],
      ].map((p) => new T.Vector2(...p)),
      32,
    ),
    shader,
  );
  const baseUV = base.geometry.attributes.uv;
  for (let i = 0; i < baseUV.count; i++) baseUV.setY(i, baseUV.getY(i) * 0.08);
  const garnish = group(cream),
    cherry = group(garnish);
  const detail = new Bake()
    .ball(0xe40c39, 0, 0, 0, 0.019, 0.018, 0.019, 1.2)
    .line(
      0x455924,
      [
        [0, 0.012, 0],
        [0.003, 0.034, 0],
        [0.022, 0.045, 0],
      ],
      0.002,
    )
    .ball(0x84d929, 0.012, 0.032, 0, 0.015, 0.006, 0.007, 0.3, [0, 0, -0.5]);
  detail.finish(cherry, mat);
  const sprinkles = new T.InstancedMesh(new T.CapsuleGeometry(0.0016, 0.006, 2, 5), new T.MeshBasicMaterial(), 64);
  garnish.add(sprinkles);
  sprinkles.frustumCulled = false;
  const piece = new T.Object3D(),
    candy = new Bake();
  for (let i = 0; i < 64; i++)
    sprinkles.setColorAt(i, new T.Color([red, 0x00d9ff, gold, milk, 0x68ff12, 0xff47ca][i % 6]));
  for (const side of [-1, 1]) {
    candy
      .ball(0xffffff, 0.015 * side, 0, 0, 0.013, 0.015, 0.008, 1)
      .ball(ink, 0.015 * side, 0.002, 0.006, 0.007, 0.009, 0.004, 1);
    const star = new T.Shape();
    for (let j = 0; j < 10; j++) {
      const r = j % 2 ? 0.005 : 0.011,
        a = (j * tau) / 10;
      star[j ? 'lineTo' : 'moveTo'](sin(a) * r, cos(a) * r);
    }
    candy.put(
      new T.ExtrudeGeometry(star, { depth: 0.003, bevelSize: 0.001, bevelThickness: 0.001, bevelSegments: 1 }),
      gold,
      0.034 * side,
      0.021,
      -0.009,
    );
  }
  const eyes = candy.finish(garnish, mat);
  const track = Array.from({ length: rows + 1 }, () => V()),
    velocity = V(),
    tip = V();
  let length = 0,
    sealed = false,
    coat = 0,
    topped = false,
    pop = 0,
    last = 0,
    giant = false;
  function draw() {
    const steps = Math.max(4, Math.ceil(length * rows)),
      height = giant ? 0.227 : 0.137;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps,
        q = i / rows,
        cap = sealed ? clamp((t - 0.78) / 0.22) : 0;
      const ang = q * tau * (giant ? 5.6 : 3.65) + 0.5 + cap * 0.95;
      const r = 0.034 * (1 - q * 0.74) * (1 - cap) + 0.016 * cap * cap;
      const radius = 0.028 * (1 - 0.24 * q) * (1 - cap * cap) * Math.min(1, i / 3) + 0.0001;
      const x = cos(ang),
        z = sin(ang),
        y = 0.009 + height * q + 0.026 * cap * cap;
      tip.set(x * r + track[i].x, y, z * r + track[i].z);
      for (let j = 0; j <= sides; j++) {
        const a = (j * tau) / sides,
          rr = radius * (1 + 0.153 * cos(6 * a + q * 9));
        pos.setXYZ(i * stride + j, tip.x + x * rr * cos(a), y + rr * sin(a), tip.z + z * rr * cos(a));
      }
    }
    // Fold the unused rows onto the last ring so stale normals from
    // the preceding order never contaminate the freshly extruded end.
    if (steps < rows) pos.array.copyWithin((steps + 1) * stride * 3, steps * stride * 3, (steps + 1) * stride * 3);
    geo.setDrawRange(0, steps * sides * 6);
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    cherry.position.copy(tip);
    // The glaze front uses relative length even for a short, pulled-away serving.
    if (sealed) {
      for (let i = 0; i <= steps; i++) for (let j = 0; j <= sides; j++) uv.setY(i * stride + j, i / steps);
      uv.needsUpdate = true;
    }
    eyes.position.set(0, 0.011 + height * length * 0.46, 0.046);
    for (let j = 0; j < 64; j++) {
      const k = (1 + Math.floor(((j * 0.618) % 1) * steps * 0.8)) * stride + ((j * 13) % 8);
      piece.position.fromBufferAttribute(pos, k);
      piece.rotation.set(j, j * 0.23, j * 0.87);
      piece.updateMatrix();
      sprinkles.setMatrixAt(j, piece.matrix);
    }
    sprinkles.instanceMatrix.needsUpdate = true;
  }
  function reset(big = false) {
    length = last = coat = pop = u.dip.value = 0;
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= sides; j++) uv.setY(i * stride + j, i / rows);
    uv.needsUpdate = true;
    giant = big;
    topped = sealed = false;
    velocity.setScalar(0);
    u.bend.value.setScalar(0);
    cream.visible = garnish.visible = false;
  }
  reset();
  return {
    root,
    reset,
    get fill() {
      return length;
    },
    get done() {
      return sealed;
    },
    get topping() {
      return topped;
    },
    get height() {
      return 0.09 + length * (giant ? 0.227 : 0.137) + (sealed ? 0.026 : 0);
    },
    pour(dt, f, dx, dz) {
      if (sealed) return;
      cream.visible = true;
      base.scale.setScalar(Math.min(1, 0.35 + length * 9));
      u.a.value.setHex(flavours[f][0]);
      u.b.value.setHex(flavours[f][1]);
      length = clamp(length + dt / (giant ? 2.45 : 1.75));
      for (; last <= Math.ceil(rows * length); last++)
        track[last]
          .set(-dx * 0.32, 0, -dz * 0.32)
          .clampLength(0, 0.018)
          .lerp(track[Math.max(0, last - 1)], 0.48);
      sealed = length >= 1;
      draw();
    },
    pull() {
      if (length && !sealed) {
        sealed = true;
        draw();
      }
    },
    dip(i) {
      if (i) garnish.visible = topped = true;
      else coat = 1;
    },
    update(dt, dx, dz) {
      u.dip.value = Math.min(coat, u.dip.value + dt * 3);
      const b = u.bend.value;
      velocity.x -= dx * 2;
      velocity.z -= dz * 2;
      velocity.x -= b.x * 126 * dt;
      velocity.z -= b.y * 126 * dt;
      velocity.multiplyScalar(Math.exp(-8 * dt));
      b.set(b.x + velocity.x * dt, b.y + velocity.z * dt).clampLength(0, 0.019);
      if (topped) {
        pop += dt;
        cherry.scale.setScalar(1 - Math.exp(-10 * pop) * cos(25 * pop));
        garnish.position.set(b.x, 0, b.y);
      }
    },
  };
}
