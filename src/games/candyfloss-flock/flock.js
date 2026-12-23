import { Color, Matrix4, Object3D, SphereGeometry } from '@iwsdk/core';
import { finish, ink, cream } from './craft.js';
import { capacity } from './wheel.js';
import { TAU, FLIGHT, smooth, clamp } from './round.js';

const flavours = [0xff75b5, 0x60c5ff, 0xc38aff, 0xffdc50, 0xffffff].map((c) => new Color(c));
const sugar = `
  vec3 hue=dye;
  if(dye.r+dye.g+dye.b>2.92)
    hue=.56+.44*cos(4.8*p.y+2.5*p.x+clock*1.1+vec3(0.,4.19,2.09));
  tint=paint*hue;
  p+=n*.015*sin(8.*p.y+3.*clock+4.*p.x);
`;
const fibre = `
  float a=model.y*58.+model.x*11.+sin(model.x*12.+model.z*13.+clock*1.8)*2.;
  float wisp=sin(a)*sin(a*.39+model.z*22.);
  // Sweeping ribbons of lighter sugar along each ridge.
  float spun=sin(model.x*21.+sin(model.y*13.-clock)*3.+model.z*17.);
  col*=.99+.087*wisp;
  col+=.055*smoothstep(.61,1.,spun);
  col+=vec3(1.,.81,.8)*(.28*rim*rim+.078*max(0.,n.y));
`;

// Scallop one continuous fleece surface, keeping a smooth normal across
// the seam. Fold shorter locks over it and loft spun sugar around its waist.
function fleece(b) {
  const g = new SphereGeometry(1, 24, 18),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const r =
      1 +
      0.09 * Math.sin(7 * x + 2 * z) * Math.sin(7 * y - 4 * z) +
      0.047 * Math.cos(8 * z + 5 * y) +
      0.04 * Math.sin(12 * y - 5 * x);
    p.setXYZ(i, x * r, y * r, z * r);
  }
  g.computeVertexNormals();
  b.gloss = 0;
  b.add(g, 0xfff3f7, 0, 0, 0, 1, 0.83, 0.82);
  for (let i = 0; i < 14; i++) {
    const a = (i * TAU) / 14;
    const k = 0.165 + 0.048 * Math.cos(i * 4);
    b.ball(
      i % 2 ? 0xfff4ee : 0xffffff,
      0.86 * Math.cos(a),
      0.714 * Math.sin(a),
      0.128 * Math.cos(i * 4),
      k * 1.22,
      k,
      k * 1.46,
      6,
    );
  }
}
function spiral(b, n) {
  b.gloss = 0.03;
  for (let j = 0; j < n; j++) {
    let x, y, z;
    for (let i = 0; i <= 42; i++) {
      const a = i * 0.45 + j * 1.47,
        Y = (i / 42) * 1.6 - 0.8,
        r = (0.99 + 0.06 * Math.sin(a * 3 + j * 6)) * Math.sqrt(1 - Y * Y * 1.35);
      const X = r * Math.cos(a),
        Z = r * 0.88 * Math.sin(a);
      if (i) b.rod(0xffffff, x, y, z, X, Y, Z, 0.013 + 0.005 * Math.sin(j * 7), 3);
      x = X;
      y = Y;
      z = Z;
    }
  }
}

export function flock(glass, batch, U, s, u) {
  const dark = finish(U, 'cross'),
    candy = finish(U, 'cross', sugar, fibre);
  const pools = [],
    o = new Object3D(),
    body = new Matrix4(),
    head = new Matrix4();
  function part(build, mat = dark, n = 15) {
    const b = batch();
    build(b);
    const obj = b.mesh(glass, mat, n);
    if (mat !== dark) obj.setColorAt(0, flavours[0]);
    pools.push(obj);
    return obj;
  }
  const wool = part(fleece, candy);
  const threads = part((b) => spiral(b, 3), finish(U, 'cross', sugar, 'col+=.16;', 0.59), 2);
  const face = part((b) => {
    b.gloss = 0.035;
    b.ball(ink, 0, 0, 0, 0.548, 0.519, 0.42, 13);
    b.ball(0x51354c, 0, -0.16, 0.287, 0.35, 0.245, 0.161, 10);
    for (const d of [-1, 1]) {
      b.ball(0xf88e9b, d * 0.335, -0.108, 0.298, 0.092, 0.052, 0.046, 7);
      b.ball(0x1d1429, d * 0.057, -0.137, 0.45, 0.03, 0.021, 0.019, 6);
    }
  });
  const tuft = part((b) => {
    b.gloss = 0;
    for (let i = -1; i <= 1; i++) b.ball(0xfffced, i * 0.196, 0.426 - i * i * 0.056, 0.2, 0.192, 0.151, 0.19, 10);
  }, candy);
  const ear = part(
    (b) => {
      b.ball(ink, 0, 0, 0, 0.314, 0.155, 0.117, 8);
      b.ball(0xff9ea7, 0, -0.018, 0.051, 0.231, 0.098, 0.081, 7);
    },
    dark,
    30,
  );
  const eyes = part((b) => {
    for (const d of [-1, 1]) {
      b.ball(0xfff9ee, d * 0.208, 0.082, 0.373, 0.122, 0.154, 0.066, 12);
      b.ball(0x1e1428, d * 0.201, 0.075, 0.412, 0.097, 0.125, 0.063, 12);
      b.ball(0xffffff, d * 0.2 - 0.026, 0.12, 0.476, 0.034, 0.04, 0.019, 6);
    }
  });
  const lips = part((b) => {
    b.ball(0x210f29, 0, 0, 0, 0.107, 0.095, 0.049, 8);
    b.ball(0xff768e, 0, -0.041, 0.043, 0.067, 0.05, 0.022, 7);
  });
  const leg = part(
    (b) => {
      b.cyl(0x43304d, 0, -0.127, 0, 0.082, 0.28, 0.091, 6);
      b.ball(0x241935, 0, -0.267, 0.019, 0.109, 0.114, 0.127, 6);
      b.cyl(0xffc867, 0, -0.18, 0, 0.088, 0.038, 0.092, 6);
    },
    dark,
    60,
  );
  function transform(parent, x, y, z, k, rx = 0, ry = 0, rz = 0, sy = k, sz = k) {
    o.position.set(x, y, z);
    o.rotation.set(rx, ry, rz);
    o.scale.set(k, sy, sz);
    o.updateMatrix();
    if (parent) o.matrix.premultiply(parent);
    return o.matrix;
  }
  function put(mesh, m, color) {
    if (color) mesh.setColorAt(mesh.count, color);
    mesh.setMatrixAt(mesh.count++, m);
  }
  let time = 0;
  function lamb(x, y, z, k, turns, tint, id, roll = 0, stretch = 1, justFace = false) {
    const wave = time * 4.5 + id * 7.3,
      coat = flavours[tint];
    const party = s.phase === 'finish',
      held = id === 12;
    body.copy(
      transform(
        null,
        x,
        y,
        z,
        k,
        (held ? -0.18 : 0) + Math.sin(wave) * 0.049,
        0.12 * Math.sin(wave * 0.51),
        roll,
        k * stretch,
        k,
      ),
    );
    if (!justFace) {
      if (turns > 0.072)
        put(
          wool,
          transform(
            body,
            0,
            0,
            0,
            0.22 + 0.78 * smooth((turns - 0.07) * 1.89),
            0,
            0.12 * Math.sin(time * 4),
            0,
            0.18 + 0.82 * smooth((turns - 0.07) * 1.44),
            0.19 + 0.81 * smooth((turns - 0.07) * 1.8),
          ),
          coat,
        );
      if (held)
        put(
          threads,
          transform(
            body,
            0,
            0,
            0,
            0.19 + 0.87 * smooth(turns * 1.8),
            0,
            turns * TAU + time * 0.33,
            0,
            0.42 + 0.63 * smooth(turns * 1.5),
            0.19 + 0.87 * smooth(turns * 1.8),
          ),
          coat,
        );
    }
    if (turns < 0.32 && !justFace) return;
    const f = justFace ? 1 : smooth((turns - 0.485) * 4.4),
      pop = justFace ? 1 : smooth((turns - 0.32) * 6.1);
    head.copy(
      transform(
        body,
        0,
        0.013 + 0.033 * Math.sin(wave),
        justFace ? 0 : 0.55 + 0.165 * f,
        1,
        (held || (s.phase === 'prize' && id === s.special) ? -0.46 : -0.18) + 0.04 * Math.sin(wave),
        0.217 * Math.sin(0.53 * wave),
        0.077 * Math.sin(wave),
      ),
    );
    for (let d = -1; d <= 1; d += 2) {
      put(
        ear,
        transform(head, d * 0.62 * pop, 0.14, 0.034, pop, 0, -0.17 * d, d * (-0.28 + 0.18 * Math.sin(wave * 1.61))),
      );
      if (!justFace && turns > 0.685) {
        const l = smooth((turns - 0.685) * 5.75);
        for (let j = -1; j <= 1; j += 2)
          put(
            leg,
            transform(
              body,
              0.46 * d,
              -0.605,
              0.359 * j,
              l,
              d * j * (party ? 0.98 : 0.35) * Math.sin(wave * 2.71),
              0,
              d * (party ? 1.67 : id < 12 && j > 0 ? 1.1 : 0.22) + 0.36 * Math.cos(wave),
            ),
          );
      }
    }
    if (f > 0.001) {
      put(face, transform(head, 0, 0, 0, f));
      if (!justFace) put(tuft, transform(head, 0, 0, 0, f), coat);
      const gap = justFace ? 0.26 : 2.45 + id * 0.036,
        blink = Math.min(1, Math.abs(((time + id * 0.52) % gap) - gap * 0.5) * 14);
      put(eyes, transform(head, 0, 0, 0, f, 0, 0, 0, f * (0.056 + blink * 0.944)));
      put(
        lips,
        transform(
          head,
          0,
          -0.268 * f,
          0.424 * f,
          f,
          0,
          0,
          0,
          f * (0.46 + 0.34 * Math.sin(wave * 2.7) + (party || turns > 3.52 ? 0.87 : 0)),
        ),
      );
    }
  }
  return function draw(t, tip, turns) {
    time = t;
    for (let i = 0; i < pools.length; i++) pools[i].count = 0;
    for (let i = 0; i < 12; i++) {
      const c = s.seats[i];
      if (!c.sheep) continue;
      const scale = s.view.scale,
        k = capacity(c.size) * (c.final ? 1.09 : 1);
      const special = s.special === i,
        home = s.phase === 'prize' && special;
      const exit = s.phase === 'finish' && special ? smooth((s.age - 1.12) / 1.23) : home ? 1 : 0;
      const bounce = 0.03 * Math.abs(Math.sin(c.age * 13)) * Math.exp(-c.age * 3.7);
      const wave = s.phase === 'finish' ? 0.013 * Math.abs(Math.sin(t * 8 + i)) : 0;
      const p = c.pos,
        dest = home ? u.pet : s.view.prize;
      const size = scale * (0.023 + 0.004 * c.sheep) * k;
      const x = p.x + 0.053 * scale * k * Math.sin(c.swing),
        y = p.y + (0.01 * k + bounce + wave) * scale;
      lamb(
        x + (dest.x - x) * exit,
        y + (dest.y - y) * exit + 0.135 * Math.sin(exit * Math.PI),
        p.z + 0.024 * scale + (dest.z - p.z - 0.024 * scale) * exit,
        size + (0.09 - size) * exit,
        1,
        home ? u.petTint : c.tint,
        i,
        c.swing + 0.1 * Math.sin(i + t * 3),
        home && u.squeezed ? 0.65 : 1,
      );
    }
    const f = s.flight;
    if (f.id >= 0) {
      const p = f.from,
        c = s.seats[f.id],
        a = clamp(f.t / FLIGHT),
        arc = Math.sin(Math.PI * a);
      lamb(
        p.x + (c.pos.x - p.x) * a,
        p.y + (c.pos.y - p.y) * a + 0.196 * arc + 0.067 * (1 - a),
        p.z + (c.pos.z + 0.024 * s.view.scale - p.z) * a,
        (0.046 + f.turns * 0.014) * (1 - a) + 0.031 * s.view.scale * a,
        1,
        f.tint,
        13,
        arc * 0.45,
        1 + arc * 0.22,
      );
    }
    if (s.burst > 0) {
      const p = u.recycle;
      lamb(p.x, p.y + 0.072, p.z, 0.072 * smooth(s.burst * 4), 1, s.tint, 12, 0.42 * s.burst, 1, true);
    } else if (turns > 0.004) {
      const hot = clamp((turns - 3.38) * 1.5 + s.wind.hot * 0.6);
      const k = (0.027 + 0.033 * smooth(turns * 1.2) + 0.016 * clamp(turns - 1, 0, 2)) * (1 + 0.57 * hot);
      lamb(
        tip.x,
        tip.y + k * 0.86,
        tip.z,
        k,
        turns,
        s.tint,
        12,
        u.wobble + hot * 0.15 * Math.sin(60 * t),
        1 + hot * 0.11 * Math.cos(46 * t),
      );
    }
    for (let i = 0; i < pools.length; i++) {
      const mesh = pools[i];
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  };
}
