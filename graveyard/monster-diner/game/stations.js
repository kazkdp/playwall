import { food, seeds, kitchenFinish, garnish } from './kitchen.js';
import {
  T,
  Bake,
  V,
  mesh,
  group,
  canvas,
  tau,
  sin,
  cos,
  clamp,
  output,
  red,
  teal,
  chrome,
  ink,
  milk,
  gold,
  mint,
} from './art.js';
import { cone, flavours } from './iceCream.js';

function timber(p, width, depth, shadows) {
  const tex = canvas(512, 256, (g, w, h) => {
    g.fillStyle = '#cb6533';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 540; i++) {
      g.strokeStyle = i % 2 ? '#73271742' : '#ffaa604a';
      g.lineWidth = Math.random() * 2;
      const y = Math.random() * h,
        x = Math.random() * 560 - 80;
      g.beginPath();
      g.moveTo(x, y);
      g.bezierCurveTo(x + 40, y - 4, x + 90, y + 4, x + 160, y);
      g.stroke();
    }
    for (let i = 0; i < 4; i++) {
      g.fillStyle = '#723328';
      g.fillRect(0, i * 64, w, 2);
    }
    // Soft contact shadows under the fixed appliances and tableware.
    for (const [x, z, rx, rz] of shadows) {
      g.save();
      g.translate(w * (0.5 + x / (width - 0.026)), h * (0.5 + z / (depth - 0.023)));
      g.scale((w * rx) / width, (h * rz) / depth);
      const shade = g.createRadialGradient(0, 0, 0.38, 0, 0, 1);
      shade.addColorStop(0, '#25081bd9');
      shade.addColorStop(0.53, '#4010237a');
      shade.addColorStop(1, '#42142300');
      g.fillStyle = shade;
      g.fillRect(-1, -1, 2, 2);
      g.restore();
    }
  });
  const top = mesh(
    p,
    new T.PlaneGeometry(width - 0.026, depth - 0.023),
    new T.MeshBasicMaterial({ map: tex }),
    0,
    0.001,
    0,
  );
  top.rotation.x = -Math.PI / 2;
}
function bench(parent, mat, w, d, shadows) {
  timber(parent, w, d, shadows);
  new Bake()
    .box(0x9c4725, 0, -0.022, 0, w, 0.044, d, 0.014)
    .box(gold, 0, -0.049, 0, w - 0.008, 0.014, d - 0.01, 0.006, 2)
    .box(teal, 0, -0.083, 0, w - 0.026, 0.065, d - 0.032, 0.021)
    .box(mint, 0, -0.08, d / 2 - 0.015, w - 0.094, 0.006, 0.005, 0.002, -1)
    .finish(parent, mat);
}
export function counter(p, mat, sillZ) {
  const sill = group(p, 0, 0, sillZ);
  bench(sill, mat, 0.79, 0.32, [
    [0, 0.006, 0.331, 0.176],
    [-0.302, -0.032, 0.106, 0.103],
    [0.303, -0.007, 0.122, 0.109],
  ]);
  const lip = new Bake()
    .box(0x593228, 0, 0.036, 0.019, 0.556, 0.078, 0.046, 0.009)
    .box(0x995530, 0, 0.079, 0.02, 0.57, 0.016, 0.052, 0.006)
    .box(0xe0a955, 0, 0.069, 0.044, 0.544, 0.004, 0.004, 0.001, 1.7);
  for (const x of [-0.249, -0.176, 0, 0.176, 0.249])
    lip.ball(0xcd9a48, x, 0.044, 0.043, 0.004, 0.004, 0.002, 2, undefined, 6);
  lip.finish(p, mat);
  const tray = group(sill);
  new Bake()
    .box(ink, 0, 0.014, 0, 0.44, 0.028, 0.245, 0.014)
    .box(mint, 0, 0.029, 0, 0.431, 0.012, 0.237, 0.006, -1)
    .box(teal, 0, 0.037, 0, 0.422, 0.013, 0.228, 0.006)
    .box(0x135468, 0, 0.044, 0, 0.405, 0.004, 0.21, 0.002)
    .ring(0x5ad2c2, -0.127, 0.048, 0, 0.068, 0.003)
    .ring(0x5ad2c2, 0.128, 0.048, 0, 0.056, 0.003)
    .drum(ink, 0, 0.063, 0, 0.036, 0.039, 0.044)
    .ring(gold, 0, 0.084, 0, 0.033, 0.005, 2)
    .finish(tray, mat);
  // Printed oilcloth under the dishes. Baked-in soft contact shadows keep
  // each dish grounded without a shadow-map render.
  const liner = canvas(512, 256, (g, w, h) => {
    g.fillStyle = '#16465a';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 32; i++)
      for (let j = 0; j < 16; j++) {
        if ((i + j) % 2 === 0) {
          g.fillStyle = '#275668';
          g.fillRect(i * 16, j * 16, 16, 16);
        }
      }
    for (const x of [95, 256, 419]) {
      const fall = g.createRadialGradient(x, 134, 24, x, 134, 107);
      fall.addColorStop(0, '#041524cc');
      fall.addColorStop(1, '#04152400');
      g.fillStyle = fall;
      g.fillRect(0, 0, w, h);
    }
    g.setLineDash([8, 6]);
    g.lineWidth = 2;
    g.strokeStyle = '#e9cd90';
    g.strokeRect(6, 5, w - 12, h - 10);
  });
  const cloth = mesh(
    tray,
    new T.PlaneGeometry(0.399, 0.206),
    new T.MeshBasicMaterial({ map: liner }),
    0,
    0.0466,
    0,
  );
  cloth.rotation.x = -Math.PI / 2;
  const bell = group(sill, 0.303, 0, -0.01);
  new Bake()
    .drum(ink, 0, 0.015, 0, 0.073, 0.026, 0.08)
    .ring(red, 0, 0.026, 0, 0.068, 0.005, -1)
    .finish(bell, mat);
  const dome = new Bake()
    .spin(
      gold,
      0,
      0,
      0,
      [
        [0, 0.034],
        [0.07, 0.034],
        [0.07, 0.042],
        [0.063, 0.047],
        [0.058, 0.067],
        [0.046, 0.086],
        [0.03, 0.096],
        [0, 0.101],
      ],
      2,
    )
    .ring(0xa15e22, 0, 0.052, 0, 0.061, 0.0014, 2)
    .ring(0xffef8a, 0, 0.045, 0, 0.065, 0.002, 2)
    .drum(chrome, 0, 0.108, 0, 0.008, 0.026, 0.008, 2)
    .ball(red, 0, 0.126, 0, 0.028, 0.012, 0.028, 1)
    .finish(bell, mat);
  const jar = group(sill, -0.302, 0, -0.038);
  mesh(jar, new T.CylinderGeometry(0.056, 0.058, 0.141, 24, true), glass(false), 0, 0.083, 0);
  new Bake()
    .ring(gold, 0, 0.154, 0, 0.056, 0.006, 2)
    .drum(teal, 0, 0.01, 0, 0.064, 0.02)
    .ring(chrome, 0, 0.022, 0, 0.057, 0.004, 2)
    .finish(jar, mat);
  const coins = new T.InstancedMesh(
    new T.CylinderGeometry(0.024, 0.025, 0.006, 14),
    new T.MeshStandardMaterial({ color: gold, roughness: 0.38, metalness: 0.08, emissive: 0x783303 }),
    28,
  );
  jar.add(coins);
  coins.frustumCulled = false;
  coins.count = 0;
  const coin = new T.Object3D();
  for (let i = 0; i < 28; i++) coins.setColorAt(i, new T.Color(i % 2 ? 0xffda98 : 0xffae55));
  return {
    tray,
    dome,
    update(t, n) {
      coins.count = Math.min(28, n);
      for (let i = 0; i < coins.count; i++) {
        coin.position.set((i % 2 ? 1 : -1) * 0.024, 0.027 + Math.floor(i / 2) * 0.0076, 0.004 * sin(i));
        coin.rotation.set(0.03, i, i === coins.count - 1 ? 0.13 * sin(t * 4) : 0.04 * sin(i));
        coin.updateMatrix();
        coins.setMatrixAt(i, coin.matrix);
      }
      coins.instanceMatrix.needsUpdate = true;
    },
  };
}
export const heights = [0.036, 0.021, 0.011, 0.016, 0.014, 0.057];
export const colors = [0xffb438, 0xd85335, 0xffdd32, 0x68df53, 0x54fbc8, 0xff9041];
export function grill(p, mat) {
  const edible = kitchenFinish();
  bench(p, mat, 0.585, 0.31, [
    [0, 0.008, 0.255, 0.163],
    [0, -0.113, 0.487, 0.098],
  ]);
  const b = new Bake()
    .box(red, 0, 0.024, 0, 0.318, 0.048, 0.236, 0.022)
    .box(chrome, 0, 0.052, 0, 0.304, 0.02, 0.22, 0.009, 2)
    .box(ink, 0, 0.064, 0, 0.296, 0.014, 0.214)
    .box(0x16636a, 0, 0.252, -0.122, 0.58, 0.49, 0.066, 0.032)
    .box(ink, 0, 0.35, -0.077, 0.57, 0.232, 0.046, 0.021)
    .box(0xb82b38, 0, 0.489, -0.05, 0.59, 0.056, 0.157, 0.024, 0.69)
    .box(milk, 0, 0.475, 0.018, 0.578, 0.009, 0.021, 0.004)
    .box(gold, 0, 0.46, 0.012, 0.568, 0.007, 0.018, 0.003, 2)
    .box(0x243741, 0, 0.18, -0.08, 0.447, 0.084, 0.02, 0.01)
    .box(gold, 0, 0.221, -0.069, 0.43, 0.003, 0.003, 0, 2)
    .box(gold, 0, 0.14, -0.069, 0.43, 0.003, 0.003, 0, 2);
  for (let i = -6; i <= 6; i++)
    b.box(i % 2 ? 0x42415a : 0xff5631, i * 0.021, 0.071, 0, 0.005, 0.003, 0.193, 0, i % 2 ? 0.5 : -1);
  // Vent slots and rivets over the cast-iron backsplash.
  for (let k = -6; k <= 6; k++) {
    b.box(0x0a1822, k * 0.032, 0.181, -0.069, 0.017, 0.053, 0.006, 0.003).box(
      0x3d5962,
      k * 0.032,
      0.157,
      -0.066,
      0.014,
      0.003,
      0.003,
      0,
    );
  }
  for (const s of [-1, 1]) {
    for (const y of [0.153, 0.21]) b.ball(gold, s * 0.207, y, -0.068, 0.004, 0.004, 0.003, 2, undefined, 7);
    b.box(milk, s * 0.148, 0.03, 0.113, 0.017, 0.018, 0.008, 0.003);
  }
  for (const sign of [-1, 1]) {
    b.line(
      chrome,
      [
        [sign * 0.263, 0.025, -0.046],
        [sign * 0.263, 0.171, -0.046],
        [sign * 0.239, 0.222, -0.046],
      ],
      0.009,
      2,
    );
    b.ball(gold, sign * 0.239, 0.222, -0.046, 0.014, 0.014, 0.014, 2);
    b.box(0xffc646, sign * 0.116, 0.024, 0.119, 0.037, 0.013, 0.007, 0.003, -1);
  }
  const keys = [];
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 0.093;
    b.box(0x15525a, x, 0.366, -0.032, 0.092, 0.184, 0.068, 0.015)
      .box(0xe3b76c, x, 0.381, 0.003, 0.087, 0.128, 0.019, 0.009, 0.66)
      .box(0x10192b, x, 0.381, 0.009, 0.08, 0.12, 0.014, 0.007)
      .box(0x14373c, x, 0.266, -0.015, 0.09, 0.024, 0.092, 0.009)
      .box(gold, x, 0.267, 0.032, 0.086, 0.005, 0.003, 0, 2)
      .box(colors[i], x, 0.431, 0.018, 0.03, 0.004, 0.003, 0.001, -1);
    const key = group(p, x, 0.308, 0.027);
    keys.push(key);
    new Bake()
      .box(colors[i], 0, 0, 0, 0.082, 0.045, 0.065, 0.016, 0.69)
      .box(0x412837, 0, 0, 0.033, 0.043, 0.009, 0.003, 0.001)
      .box(milk, 0, 0.001, 0.035, 0.033, 0.004, 0.002, 0.001, -1)
      .finish(key, mat);
    const sample = food(i, true).finish(key, edible, 0, 0.066, 0);
    sample.scale.setScalar(0.51);
    sample.rotation.x = 0.67;
    if (i === 5) seeds(sample, true);
  }
  b.finish(p, mat);
  const burger = group(p, 0, 0.075, 0),
    parts = heights.map((_, i) => food(i).finish(burger, edible));
  seeds(parts[5]);
  parts.forEach((m) => (m.visible = false));
  return { keys, burger, parts };
}
// Glass and liquid use one forward render, three sorted surfaces, no scene copy.
function glass(liquid) {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: liquid,
    uniforms: { fluid: { value: +liquid } },
    vertexShader: `varying vec3 n,v;varying vec2 glassUV;void main(){
      glassUV=uv;vec4 q=modelViewMatrix*vec4(position,1.);v=-q.xyz;n=normalMatrix*normal;
      gl_Position=projectionMatrix*q;}`,
    fragmentShader: `varying vec3 n,v;varying vec2 glassUV;uniform float fluid;
      void main(){
        float k=abs(dot(normalize(n),normalize(v)));
        float f=pow(1.-k,3.);
        float y=glassUV.y;
        vec3 beer=exp(-vec3(5.6,1.05,.17)*(.41+.64*k));
        beer*=mix(vec3(.7,.013,.54),vec3(.8,1.5,1.),smoothstep(.13,.88,y));
        beer+=vec3(.27,.003,.18)*(1.-smoothstep(.01,.28,y));
        beer+=vec3(.025,.55,.32)*pow(1.-k,1.8);
        // Small beads of gas in the body of the liquid. The larger beads
        // nearer the surface use the existing instanced geometry.
        vec2 cell=glassUV*vec2(23.,11.);
        vec2 id=floor(cell);
        vec2 centre=.5+.25*sin(id.yx*4.61+id*.49);
        float bubbles=length(fract(cell)-centre);
        beer+=vec3(.16,.31,.32)*(1.-smoothstep(.02,.083,bubbles))*step(.1,sin(dot(id,vec2(9.1,6.5))));
        float panel=pow(.5+.5*cos(glassUV.x*18.85+1.9),21.);
        float stripe=smoothstep(.58,.66,k)*(1.-smoothstep(.72,.74,k));
        float gleam=panel*smoothstep(.14,.81,y)+.68*stripe*smoothstep(.25,.88,y);
        vec3 c=mix(vec3(.46,.83,1.),beer,fluid)+vec3(.36,.53,.6)*f;
        c+=.034*pow(.5+.5*cos(glassUV.x*113.097),8.)*(1.-fluid);
        c+=gleam*.49;
        c+=vec3(.1,.3,.24)*smoothstep(.82,.99,glassUV.y)*fluid;
        c+=.62*pow(max(0.,dot(normalize(n),normalize(vec3(-.55,.12,.83)))),100.);
        gl_FragColor=vec4(c,clamp(.067+fluid*.87+.68*f+.31*gleam,0.,1.));
        ${output}
      }`,
  });
}
export function cup(parent, mat) {
  const root = group(parent);
  const citrus = garnish(root, mat);
  const shell = mesh(root, new T.CylinderGeometry(0.052, 0.039, 0.148, 32, true), glass(false));
  shell.renderOrder = 6;
  const bezel = new Bake();
  for (let j = 0; j < 35; j++) {
    const a = j * 2.4,
      h = 0.052 * sin(j * 3.7),
      r = 0.046 + h * 0.086;
    const d = 0.00085 + 0.0011 * cos(j) ** 2;
    bezel.ball(0xc1f6ff, r * sin(a), h, r * cos(a), d, d * 1.42, d, 1.1, undefined, 6);
  }
  bezel
    .drum(milk, -0.009, 0.012, 0.05, 0.001, 0.01, 0.004, 0.5, [0, 0, 0.42], 8)
    .drum(milk, 0.009, 0.012, 0.05, 0.001, 0.01, 0.004, 0.5, [0, 0, -0.42], 8)
    .ball(0xcd3440, 0, -0.008, 0.049, 0.015, 0.019, 0.002, 0.4, undefined, 18)
    .ball(milk, -0.005, -0.006, 0.051, 0.003, 0.005, 0.001)
    .ball(milk, 0.005, -0.006, 0.051, 0.003, 0.005, 0.001)
    .ring(milk, 0, 0.074, 0, 0.052, 0.004)
    .ring(red, 0, 0.063, 0, 0.051, 0.003)
    .drum(teal, 0, -0.073, 0, 0.043, 0.013)
    .ring(mint, 0, -0.063, 0, 0.04, 0.003, -1)
    .ball(gold, 0, -0.008, 0.045, 0.019, 0.023, 0.004, 2, undefined, 18)
    .finish(root, mat);
  const water = mesh(root, new T.CylinderGeometry(0.047, 0.037, 0.14, 32), glass(true));
  water.renderOrder = 4;
  const top = mesh(
    root,
    new T.CylinderGeometry(0.048, 0.047, 0.006, 32),
    new T.MeshBasicMaterial({ color: 0x68fffa }),
  );
  top.renderOrder = 5;
  const bubbles = new T.InstancedMesh(
    new T.SphereGeometry(1, 6, 3),
    new T.MeshBasicMaterial({ color: 0xcaffff, transparent: true, opacity: 0.85 }),
    36,
  );
  bubbles.frustumCulled = false;
  bubbles.renderOrder = 5;
  root.add(bubbles);
  const o = new T.Object3D();
  function update(t, f, dx = 0) {
    citrus.visible = f > 0.81;
    if (citrus.visible) {
      citrus.position.y = 0.072 + 0.002 * sin(t * 5);
      citrus.rotation.z = top.rotation.z * 0.59;
      citrus.scale.setScalar(Math.min(1, (f - 0.81) * 6));
    }
    water.visible = top.visible = bubbles.visible = f > 0.001;
    water.position.y = -0.066 + 0.07 * f;
    water.scale.set(0.8 + 0.2 * f, f, 0.8 + 0.2 * f);
    top.position.y = -0.066 + 0.14 * f;
    top.scale.setScalar(0.8 + 0.2 * f);
    top.rotation.z = clamp(top.rotation.z * 0.87 + dx * 2, -0.21, 0.21) + 0.002 * sin(t * 7);
    if (!f) return;
    for (let i = 0; i < 36; i++) {
      const h = (i * 0.638 + t * (0.64 + (i % 4) * 0.09)) % 1;
      o.position.set(
        (0.036 + 0.009 * h * f) * sin(i * 2 + h),
        -0.065 + 0.14 * f * h,
        (0.036 + 0.009 * h * f) * cos(i * 2 + h),
      );
      o.scale.setScalar(0.0016 + 0.0018 * h);
      o.updateMatrix();
      bubbles.setMatrixAt(i, o.matrix);
    }
    bubbles.instanceMatrix.needsUpdate = true;
  }
  update(0, 0);
  return { root, update };
}
export function fountain(p, mat) {
  bench(p, mat, 0.66, 0.36, [
    [0, -0.076, 0.527, 0.236],
    ...[-0.242, -0.1, 0.046, 0.218].map((x) => [x, 0.119, 0.107, 0.104]),
  ]);
  const b = new Bake()
    .box(0x16636a, 0, 0.234, -0.132, 0.64, 0.473, 0.095, 0.041)
    .box(ink, -0.084, 0.224, -0.079, 0.41, 0.401, 0.025, 0.012)
    .box(0xb82b38, -0.085, 0.435, -0.027, 0.46, 0.157, 0.219, 0.046)
    .box(milk, -0.085, 0.385, -0.028, 0.458, 0.019, 0.22, 0.009)
    .box(gold, -0.085, 0.496, 0.065, 0.423, 0.005, 0.021, 0, 2)
    .box(gold, -0.085, 0.37, 0.069, 0.413, 0.005, 0.024, 0, 2)
    .box(chrome, -0.085, 0.018, -0.01, 0.403, 0.034, 0.16, 0.014, 2);
  for (let i = -7; i <= 7; i++) b.box(ink, -0.085 + i * 0.024, 0.036, -0.01, 0.012, 0.003, 0.13, 0);
  const keys = [];
  for (let i = 0; i < 3; i++) {
    const x = -0.217 + i * 0.132,
      [a, c] = flavours[i];
    b.ring(gold, x, 0.446, 0.084, 0.049, 0.005, 2, [0, 0, 0])
      .ball(0x173747, x, 0.446, 0.084, 0.046, 0.046, 0.014, 0.36)
      .drum(chrome, x, 0.352, 0.036, 0.033, 0.04, 0.023, 2)
      .drum(ink, x, 0.324, 0.036, 0.018, 0.018, 0.013);
    for (let j = 0; j < 4; j++)
      b.ball(j % 2 ? a : c, x, 0.427 + j * 0.012, 0.101, 0.034 - j * 0.006, 0.01, 0.01, 0.6, [
        0,
        0,
        j % 2 ? 0.15 : -0.15,
      ]);
    b.box(0x1b414a, x, 0.181, -0.064, 0.116, 0.233, 0.019, 0.009).box(
      c,
      x,
      0.229,
      -0.051,
      0.011,
      0.094,
      0.006,
      0.003,
      -1,
    );
    for (let j = 0; j < 3; j++) b.ball(a, x, 0.154 - j * 0.02, -0.05, 0.005, 0.005, 0.003, -1);
    const k = group(p, x, 0.318, 0.094);
    keys.push(k);
    new Bake()
      .box(chrome, 0, 0.021, 0, 0.019, 0.097, 0.015, 0.007, 2)
      .box(c, 0, -0.014, 0, 0.083, 0.046, 0.039, 0.017)
      .box(a, 0, -0.013, 0.02, 0.062, 0.015, 0.004, 0.002, -1)
      .finish(k, mat);
  }
  b.finish(p, mat);
  const soda = group(p, 0.218, 0, 0);
  new Bake()
    .box(ink, 0, 0.235, -0.07, 0.162, 0.421, 0.046, 0.022)
    .box(0x105663, 0, 0.382, 0, 0.174, 0.188, 0.187, 0.042)
    .ring(gold, 0, 0.388, 0.095, 0.056, 0.006, 2, [0, 0, 0])
    .ball(0x244699, 0, 0.388, 0.095, 0.05, 0.05, 0.013)
    .ring(mint, 0, 0.388, 0.097, 0.045, 0.002, -1, [0, 0, 0])
    .box(milk, 0, 0.32, 0.086, 0.155, 0.009, 0.014, 0.004)
    .drum(chrome, 0, 0.27, 0.034, 0.028, 0.049, 0.014, 2)
    .box(chrome, 0, 0.021, 0, 0.15, 0.042, 0.145, 0.015, 2)
    .box(gold, 0, 0.174, -0.024, 0.093, 0.124, 0.034, 0.016, 2)
    .box(0x199fc5, 0, 0.174, -0.017, 0.086, 0.115, 0.036, 0.016)
    .box(mint, 0, 0.174, 0.003, 0.055, 0.012, 0.004, 0.002, -1)
    .ball(milk, -0.015, 0.404, 0.107, 0.011)
    .ball(milk, 0.013, 0.377, 0.11, 0.014)
    .finish(soda, mat);
  const rack = cone(p, mat);
  rack.position.set(0.046, 0.099, 0.126);
  const cupRack = cup(soda, mat);
  cupRack.root.position.set(0, 0.088, 0.122);
  for (const x of [0.046, 0.218])
    new Bake()
      .drum(ink, x, 0.023, 0.126, 0.046, 0.046, 0.053)
      .ring(gold, x, 0.047, 0.126, 0.047, 0.004, 2)
      .finish(p, mat);
  for (let i = 0; i < 2; i++) {
    const x = -0.242 + i * 0.142;
    const bowl = new Bake()
      .spin(i ? red : teal, x, 0, 0.119, [
        [0, 0],
        [0.041, 0],
        [0.061, 0.025],
        [0.066, 0.068],
        [0.06, 0.069],
        [0.055, 0.03],
        [0, 0.012],
      ])
      .ring(milk, x, 0.068, 0.119, 0.064, 0.004)
      .ball(i ? 0xff80bd : 0x521b12, x, 0.056, 0.119, 0.06, 0.012, 0.06, 1.2);
    if (i)
      for (let j = 0; j < 40; j++)
        bowl.box(
          [gold, mint, milk, 0xbf1fff][j % 4],
          x + 0.048 * sin(j) * cos(j * 0.7),
          0.068,
          0.119 + 0.048 * cos(j),
          0.004,
          0.004,
          0.014,
          0,
          0.5,
          [0, j, 0],
        );
    bowl.finish(p, mat);
  }
  return { keys, soda, rack, cupRack: cupRack.root };
}

// One additive contact marker per possible next action. The soft falloff
// stays local to each control, without a screen-space bloom pass.
export function guides(room, left, right, sillZ) {
  const halo = canvas(128, 128, (g) => {
    const f = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [t, a] of [
      [0, 0],
      [0.44, 0.07],
      [0.54, 0.23],
      [0.57, 1],
      [0.6, 0.28],
      [1, 0],
    ])
      f.addColorStop(t, 'rgba(255,255,255,' + a + ')');
    g.fillStyle = f;
    g.fillRect(0, 0, 128, 128);
  });
  function mark(p, x, y, z, r, c, horizontal = false) {
    const m = mesh(
      p,
      new T.PlaneGeometry(r * 3.5, r * 3.5),
      new T.MeshBasicMaterial({
        map: halo,
        color: c,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
      x,
      y,
      z,
    );
    if (horizontal) m.rotation.x = -Math.PI / 2;
    return m;
  }
  const bun = mark(left, -0.2325, 0.373, 0.071, 0.041, gold);
  const bunTop = mark(left, 0.2325, 0.373, 0.071, 0.041, gold);
  const grill = mark(left, 0, 0.079, 0, 0.089, 0xff9933, true);
  const bell = mark(room, 0.303, 0.032, sillZ - 0.01, 0.077, gold, true);
  const scoop = mark(right, 0.046, 0.055, 0.126, 0.058, mint, true);
  const tap = mark(right, 0.218, 0.166, 0.002, 0.046, mint);
  const cup = mark(right, 0.218, 0.055, 0.126, 0.058, mint, true);
  const levers = flavours.map((f, i) => mark(right, -0.217 + 0.132 * i, 0.306, 0.124, 0.037, f[0]));
  const dip = mark(right, -0.1, 0.076, 0.119, 0.064, 0xffb8ef, true);
  const holder = mark(room, 0, 0.09, sillZ, 0.043, gold, true),
    coaster = mark(room, 0.128, 0.052, sillZ, 0.058, mint, true);
  const markers = [bun, bunTop, grill, bell, scoop, tap, cup, ...levers, dip, holder, coaster];
  return (t, want, tray, layers, cone, drink, ice, soda) => {
    const food = want.includes('B') && !tray.includes('B'),
      sweet = /[IT]/.test(want) && !/[IT]/.test(tray);
    const fizz = want.includes('S') && !tray.includes('S');
    bun.visible = food && !layers;
    bunTop.visible = food && layers > 0 && layers < 3;
    grill.visible = food && layers > 0;
    scoop.visible = sweet && !cone;
    cup.visible = fizz && !drink;
    tap.visible = drink && soda < 0.9;
    for (const k of levers) k.visible = cone && !ice.fill;
    dip.visible = cone && ice.done && want.includes('T') && !ice.topping;
    holder.visible = cone && ice.done && !dip.visible;
    coaster.visible = drink && soda > 0.5;
    bell.visible = !!tray;
    markers.forEach((m, i) => {
      if (!m.visible) return;
      const f = 0.5 + 0.5 * sin(t * 5 + i * 0.6);
      m.scale.setScalar(0.96 + f * 0.14);
      m.material.opacity = 0.36 + f * 0.57;
    });
  };
}
