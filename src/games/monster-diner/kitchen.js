import { T, Bake, canvas, lacquer, clamp, tau, sin, cos, milk } from './art.js';

// Bake cross-section colours, toast gradients and self-shadow into the surface.
// The near field gets one small, repeatable microtexture for pores and flakes.
export function kitchenFinish() {
  const m = lacquer();
  const grain = canvas(256, 256, (g) => {
    let seed = 49613;
    const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
    g.fillStyle = '#818181';
    g.fillRect(0, 0, 256, 256);
    for (let j = 0; j < 11500; j++) {
      const x = rand() * 256,
        y = rand() * 256,
        r = 0.31 + rand() ** 4 * 2.3;
      g.fillStyle = j % 3 ? '#49281485' : '#ffefa186';
      g.beginPath();
      g.ellipse(x, y, r, r * 0.73, j, 0, tau);
      g.fill();
    }
  });
  grain.wrapS = grain.wrapT = T.RepeatWrapping;
  grain.colorSpace = T.NoColorSpace;
  m.uniforms.crumb = { value: grain };
  m.vertexShader =
    'varying vec3 surfaceN,crust;\n' +
    m.vertexShader.replace('N=normalMatrix', 'surfaceN=normal;crust=position; N=normalMatrix');
  m.fragmentShader =
    'uniform sampler2D crumb;varying vec3 surfaceN,crust;\n' +
    m.fragmentShader.replace(
      'float sunset=',
      `
    vec3 axes=abs(normalize(surfaceN));axes*=axes;axes*=axes;axes/=max(.001,axes.x+axes.y+axes.z);
    vec3 fleck=texture2D(crumb,crust.yz*8.).rgb*axes.x+texture2D(crumb,crust.xz*8.).rgb*axes.y+texture2D(crumb,crust.xy*8.).rgb*axes.z;
    float pore=fleck.r-.5;
    float coarse=1.-smoothstep(.18,.64,s);
    c*=1.+pore*(.21+.51*coarse);
    // Warm glaze on the toasted crust and broken highlights on the grill char.
    c+=vec3(.24,.105,.04)*pow(h,15.)*smoothstep(.24,.63,s);
    c*=1.-.29*coarse*smoothstep(.52,.69,fleck.r);
    c+=vec3(.24,.11,.034)*pow(max(0.,dot(n,normalize(v+vec3(.9,.19,.08)))),39.);
    c+=vec3(.14,.061,.019)*smoothstep(.63,.85,fleck.g);
    c+=vec3(.105,.039,.008)*pow(max(0.,dot(n,normalize(vec3(.7,.32,-.8)))),2.);
    float sunset=`,
    );
  return m;
}

// Closed ring loft. One vertex per meridian, shared all the way round,
// so the ends of a ruffle meet with a continuous normal.
function loft(b, profile, n, gloss, shape) {
  const positions = [],
    indices = [],
    colours = [];
  for (const [row, [radius, height, colour]] of profile.entries()) {
    for (let i = 0; i < n; i++) {
      const angle = (i * tau) / n;
      const [r, y, tint] = shape(angle, radius, height, row);
      positions.push(r * sin(angle), y, r * cos(angle));
      colours.push(colour, tint);
      if (!row) continue;
      const lo = (row - 1) * n + i,
        hi = (row - 1) * n + ((i + 1) % n);
      indices.push(lo, hi, hi + n, lo, hi + n, lo + n);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const start = b.ink.length;
  b.put(geo, 0, 0, 0, 0, gloss);
  for (let i = 0; i < colours.length; i += 2) {
    const c = colours[i],
      k = colours[i + 1] / 255;
    for (let j = 0; j < 3; j++) b.ink[start + i * 2 + j] = ((c >> (16 - 8 * j)) & 255) * k;
  }
}
export function food(i, mini = false) {
  const b = new Bake(),
    n = mini ? 24 : 56;
  if (i === 0 || i === 5) {
    const profile =
      i === 5
        ? [
            [0, 0, 0x7e3013],
            [0.059, 0, 0x9c3816],
            [0.071, 0.003, 0xc95614],
            [0.074, 0.008, 0xffb449],
            [0.075, 0.015, 0xffbc56],
            [0.074, 0.023, 0xfbaa3f],
            [0.07, 0.032, 0xf79123],
            [0.063, 0.041, 0xe9791d],
            [0.053, 0.049, 0xc5510d],
            [0.04, 0.055, 0xcd5312],
            [0.025, 0.059, 0xc45814],
            [0.012, 0.061, 0xa9400b],
            [0, 0.0615, 0xb34012],
          ]
        : [
            [0, 0, 0x7e3312],
            [0.061, 0, 0x893718],
            [0.069, 0.003, 0xbd4915],
            [0.074, 0.011, 0xe47b19],
            [0.075, 0.021, 0xffc15c],
            [0.073, 0.029, 0xffd789],
            [0.069, 0.034, 0xc96119],
            [0.065, 0.035, 0xfbb859],
            [0.056, 0.036, 0xffd68a],
            [0, 0.036, 0xffcd73],
          ];
    loft(b, profile, n, 0.5, (a, r, y, j) => {
      const k = r / 0.075;
      return [
        r * (1 + 0.016 * sin(5 * a) + 0.011 * cos(9 * a)),
        y + 0.00116 * k * sin(6 * a + j * 0.23),
        1 + 0.034 * sin(a * 7 + j * 0.63) * k + 0.022 * cos(a * 12) * k,
      ];
    });
    if (i === 5) {
      // A slice of beefsteak tomato, with a broken edge and glossy relish
      // squeezing out above it. The whole slice moves with the top bun.
      loft(
        b,
        [
          [0, -0.006, 0xad2113],
          [0.062, -0.006, 0xbf3611],
          [0.074, -0.005, 0xa30e0c],
          [0.077, -0.003, 0xef2110],
          [0.078, 0.003, 0xff4431],
          [0.075, 0.006, 0xe11809],
          [0.061, 0.006, 0xff994b],
          [0, 0.006, 0xce2411],
        ],
        n,
        0.86,
        (a, r, y) => [
          r * (1 + 0.026 * sin(5 * a) + 0.013 * cos(11 * a)),
          y + (0.0019 * cos(4 * a) * r) / 0.074,
          0.93 + 0.075 * cos(a * 12),
        ],
      );
      loft(
        b,
        [
          [0, 0.003, 0xae1908],
          [0.073, 0.003, 0xc32909],
          [0.077, 0.006, 0xf37a0b],
          [0.075, 0.008, 0xffc24a],
          [0, 0.008, 0xffb540],
        ],
        n,
        0.91,
        (a, r, y) => [
          r * (1 + 0.023 * cos(9 * a) + 0.034 * cos(6 * a + 0.54)),
          y - (0.006 * Math.max(0, cos(6 * a + 0.54)) ** 10 * r) / 0.077,
          1,
        ],
      );
    }
  } else if (i === 1) {
    loft(
      b,
      [
        [0, 0, 0x41160e],
        [0.064, 0.001, 0x562410],
        [0.072, 0.004, 0x4f160c],
        [0.077, 0.01, 0x793315],
        [0.074, 0.017, 0xa3481d],
        [0.07, 0.021, 0x622012],
        [0.06, 0.022, 0x923915],
        [0, 0.022, 0x76331a],
      ],
      mini ? 32 : 80,
      0.24,
      (a, r, y, j) => {
        const rough = sin(21 * a + 1.1 * j) * cos(13 * a - j);
        return [
          r * (1 + 0.038 * rough + 0.017 * cos(9 * a)),
          y + (0.002 * rough * r) / 0.074,
          0.91 + 0.24 * rough + 0.09 * sin(31 * a),
        ];
      },
    );
    for (let j = -3; j <= 3; j++) {
      const z = 0.062 - 0.006 * Math.abs(j);
      b.line(
        0x3c160c,
        [
          [j * 0.016, 0.022, -z],
          [j * 0.016 + 0.003, 0.022, 0],
          [j * 0.016, 0.022, z],
        ],
        0.0021,
        0.22,
        4,
      );
    }
    if (!mini)
      for (let j = 0; j < 34; j++) {
        const a = j * 2.4;
        b.ball(
          j % 3 ? 0xc07638 : 0x401005,
          0.075 * sin(a),
          0.011 + 0.005 * cos(5 * a),
          0.075 * cos(a),
          0.0024,
          0.0017,
          0.0026,
          0.53,
          undefined,
          6,
        );
      }
  } else if (i === 2) {
    // Warm cheddar: rounded square with four drooping corners and a long runnel.
    loft(
      b,
      [
        [0, 0.001, 0xa84c04],
        [0.067, 0.001, 0xdb6906],
        [0.071, 0.002, 0xf59005],
        [0.072, 0.004, 0xffb805],
        [0.071, 0.007, 0xffd33b],
        [0.065, 0.008, 0xffbf0b],
        [0.047, 0.009, 0xffd62f],
        [0, 0.009, 0xffba0e],
      ],
      mini ? 36 : 80,
      0.94,
      (a, r, y) => {
        const u = a - 0.34,
          q = r / 0.072;
        const edge = 1 / Math.pow(sin(u) ** 8 + cos(u) ** 8, 0.125);
        const drip = Math.max(0, cos(a - 0.05)) ** 56;
        const sag = (edge - 1) * 0.056 + 0.014 * drip;
        return [
          r * edge * (1.024 + 0.014 * cos(8 * a) + 0.178 * drip * q ** 2),
          y - sag * q ** 13,
          0.78 + 0.22 * q ** 3,
        ];
      },
    );
  } else if (i === 3) {
    loft(
      b,
      [
        [0, 0.002, 0x326015],
        [0.048, 0.002, 0x398919],
        [0.072, 0.002, 0x559d19],
        [0.082, 0.006, 0x65af14],
        [0.086, 0.008, 0xbbe837],
        [0.083, 0.01, 0x92d329],
        [0.073, 0.014, 0x75bc22],
        [0.058, 0.013, 0x4b9715],
        [0, 0.012, 0x2c7811],
      ],
      mini ? 44 : 96,
      0.38,
      (a, r, y) => {
        const k = (r / 0.084) ** 3;
        const axis = a + 0.069 * sin(5 * a) + 0.018 * sin(7 * a);
        return [
          r * (1 + 0.055 * sin(axis * 7) + 0.027 * cos(axis * 15)),
          y + k * (0.008 * sin(axis * 9) + 0.003 * cos(axis * 19) + 0.0018 * sin(29 * axis)),
          0.93 + 0.1 * sin(18 * axis),
        ];
      },
    );
  } else {
    for (let j = 0; j < 3; j++) {
      const x = sin((j * tau) / 3) * 0.041,
        z = cos((j * tau) / 3) * 0.041;
      b.drum(0x467610, x, 0.006, z, 0.036, 0.012, 0.035, 0.64, undefined, 16)
        .ring(0x8fbd25, x, 0.012, z, 0.033, 0.0024, 0.7, undefined, 16)
        .drum(0xbedb4b, x, 0.012, z, 0.031, 0.003, 0.031, 0.78, undefined, 18);
      for (let k = 0; k < 6; k++) {
        const a = (k * tau) / 6 + 0.56 * j;
        b.ball(
          0xfff19c,
          x + 0.016 * sin(a),
          0.014,
          z + 0.016 * cos(a),
          0.0023,
          0.001,
          0.005,
          0.57,
          [0, a, 0],
          6,
        );
      }
    }
  }
  return b;
}
export function seeds(parent, mini = false) {
  const n = mini ? 12 : 46;
  const m = new T.InstancedMesh(
    new T.SphereGeometry(1, 6, 3),
    new T.MeshStandardMaterial({ color: 0xffeec2, roughness: 0.55, emissive: 0xaa733a }),
    n,
  );
  const o = new T.Object3D();
  parent.add(m);
  for (let i = 0; i < n; i++) {
    const r = 0.066 * Math.sqrt((i + 0.5) / n),
      a = i * 2.4;
    const y = 0.0168 + 0.046 * Math.sqrt(1 - (r / 0.075) ** 2) + ((0.00116 * r) / 0.075) * sin(6 * a + 2.05);
    o.position.set(r * sin(a), y, r * cos(a));
    o.rotation.set(0, a, 0);
    o.rotateX(Math.atan((0.82 * r) / 0.075));
    o.rotateY(i * 1.23);
    o.scale.set(0.0018, 0.00133, 0.0042 + 0.001 * sin(i));
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
  }
}

// A garnish that comes up with the last few centimetres of soda.
export function garnish(parent, mat) {
  const b = new Bake();
  const x = 0.039,
    y = 0.009,
    z = 0.012;
  b.drum(0x78c727, x, y, z, 0.033, 0.009, 0.033, 0.52, [Math.PI / 2, 0, 0]).drum(
    0xfff5b4,
    x,
    y,
    z + 0.005,
    0.03,
    0.002,
    0.03,
    0.47,
    [Math.PI / 2, 0, 0],
  );
  for (let j = 0; j < 9; j++) {
    const shape = new T.Shape();
    const a = (j * tau) / 9;
    shape.moveTo(0.003 * cos(a + 0.36), 0.003 * sin(a + 0.36));
    shape.lineTo(0.027 * cos(a + 0.039), 0.027 * sin(a + 0.039));
    shape.absarc(0, 0, 0.027, a + 0.039, a + 0.64, false);
    shape.closePath();
    b.put(new T.ShapeGeometry(shape, 3), j % 2 ? 0x91bf0c : 0xb7db24, x, y, z + 0.007, 0.64);
    for (let k = 0; k < 3; k++) {
      const angle = a + 0.17 + k * 0.15,
        r = 0.016 + 0.003 * cos(13 * j + k);
      b.ball(
        k === 1 ? 0xfcff95 : 0xd5f245,
        x + r * cos(angle),
        y + r * sin(angle),
        z + 0.007,
        0.001,
        0.005,
        0.0007,
        0.44,
        [0, 0, angle - 1.57],
        6,
      );
    }
  }
  for (let j = 0; j < 12; j++) {
    const c = j % 2 ? 0xff3b58 : milk;
    b.drum(c, -0.022 - j * 0.002, 0.005 + j * 0.007, -0.014, 0.0047, 0.0075, 0.0047, 0.56, [0, 0, 0.28], 10);
  }
  b.ball(0x6b1e41, -0.045, 0.085, -0.014, 0.0035, 0.0007, 0.0035);
  for (let j = 0; j < 18; j++) {
    const a = (j * tau) / 18;
    b.ball(
      0xc6ffff,
      0.039 * sin(a),
      0.002 + 0.003 * sin(3 * a),
      0.039 * cos(a),
      0.006,
      0.004,
      0.006,
      0.9,
      undefined,
      6,
    );
  }
  for (let j = 0; j < 3; j++)
    b.box(0x80eeff, 0.024 * sin(j * 2), 0.003, 0.019 * cos(j * 2), 0.024, 0.019, 0.023, 0.005, 1.15, [
      0.24,
      j,
      0.3,
    ]);
  return b.finish(parent, mat);
}
