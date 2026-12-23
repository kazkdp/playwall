import { BackSide, Mesh, ShaderMaterial, SphereGeometry } from '@iwsdk/core';
import { ink, gold, brass, ivory, chrome, steel, scarlet, PI, TAU, half, lacquer, recessed } from './paint.js';

function atmosphere(root, common) {
  const sky = new Mesh(
    new SphereGeometry(28, 24, 12),
    new ShaderMaterial({
      ...recessed,
      side: BackSide,
      depthWrite: false,
      uniforms: common,
      vertexShader: `
      varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec3 ray;
      void main(){
        vec3 d=normalize(ray);
        vec3 c=mix(vec3(.74,.92,.97),vec3(.026,.39,.89),smoothstep(.01,.22,d.y));
        float r=distance(d,normalize(vec3(.34,.122,-1.)));
        c+=vec3(.4,.21,.02)*exp(-r*6.);
        c=mix(vec3(1.,.97,.74),c,smoothstep(.024,.028,r));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
    }),
  );
  sky.renderOrder = -85;
  root.add(sky);
}
function peak(b, x, y, z, r, rand) {
  const ring = [],
    snow = [],
    cap = [x + r * 0.11, y, z];
  for (let i = 0; i < 10; i++) {
    const a = (i * TAU) / 10,
      size = r * (0.8 + 0.4 * rand()),
      f = 0.19 + rand() * 0.26;
    const dx = size * Math.cos(a),
      dz = size * Math.sin(a) * 0.54;
    ring.push([x + dx, -0.14, z + dz]);
    snow.push([cap[0] + (dx - r * 0.11) * f, y * (1 - f), z + dz * f]);
  }
  for (let j = 0; j < 10; j++) {
    const i = (j + 1) % 10;
    b.face([0x7397ae, 0x49648c, 0x65769b, 0x89b2bc][j % 4], ring[j], snow[j], snow[i], ring[i]);
    b.face(j % 3 ? 0xfffbef : 0xbfe5ff, snow[j], cap, snow[i]);
  }
}
function pine(b, x, y, z, k) {
  b.cyl(0x684739, x, y + 0.22 * k, z, 0.049 * k, 0.44 * k, 5);
  for (let i = 0; i < 3; i++)
    b.cone([0x0b5349, 0x108368, 0x36a773][i], x, y + k * (0.37 + 0.223 * i), z, (0.286 - 0.049 * i) * k, 0.48 * k);
  b.cone(0x41875d, x, y + 0.002, z, 0.29 * k, 0.004, 8);
}
function stand(b, x, z, rows, rand) {
  const w = 0.59;
  b.box(scarlet, x, 0.048, z, w, 0.125, 0.28);
  b.box(ivory, x, 0.117, z, w + 0.02, 0.02, 0.305);
  for (let i = 0; i < 5; i++) {
    const dx = x + (i - 2) * 0.114;
    b.box(ink, dx, 0.054, z + 0.141, 0.091, 0.091, 0.007);
    b.box(0x4a7586, dx, 0.068, z + 0.145, 0.078, 0.045, 0.004);
    b.box(ivory, dx, 0.068, z + 0.148, 0.003, 0.045, 0.003);
    b.box(gold, dx, 0.102, z + 0.149, 0.088, 0.007, 0.011);
  }
  for (let i = -1; i <= 1; i++) b.cyl(steel, x + i * 0.277, 0.249, z - 0.113, 0.009, 0.264, 7);
  b.box(ink, x, 0.342, z - 0.015, w + 0.047, 0.02, 0.314, -0.12);
  for (let j = -6; j <= 6; j++) {
    b.box(j % 2 ? scarlet : ivory, x + j * 0.049, 0.355, z - 0.015, 0.049, 0.01, 0.315, -0.12);
    b.box(j % 2 ? scarlet : ivory, x + j * 0.049, 0.349, z + 0.14, 0.049, 0.036, 0.012);
  }
  for (let j = 0; j < 3; j++) {
    const y = 0.131 + j * 0.049,
      d = z + 0.097 - j * 0.076;
    b.box(0x47537a, x, y, d, w, 0.038, 0.081);
    for (let i = 0; i < 10; i++) {
      const a = x + (i - 4.5) * 0.054 + 0.009 * rand(),
        tint = [scarlet, 0xffbc32, ivory, 0x13ba97, 0x369cfa][Math.floor(rand() * 5)];
      rows.tag = 2;
      rows.rock(tint, a, y + 0.039, d, 0.022, 0.029, 0.021);
      rows.rock(0xffc28c, a, y + 0.065, d, 0.02, 0.02, 0.02);
      rows.rock(i % 2 ? tint : ink, a, y + 0.078, d, 0.022, 0.012, 0.024);
      rows.rod(ivory, [a, y + 0.043, d], [a + 0.027, y + 0.068, d + 0.015], 0.005, 4);
    }
  }
}
export function checks(b, x, y, z, width, height, cols = 8, rows = 4) {
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const w = width / cols,
        h = height / rows,
        a = x + w * i,
        d = y + h * j;
      b.face((i + j) % 2 ? ivory : ink, [a, d, z], [a + w, d, z], [a + w, d + h, z], [a, d + h, z]);
    }
}
function portal(b, s) {
  const x = s * 0.416;
  for (let j = -1; j <= 1; j += 2) {
    const a = x + 0.185 * j;
    b.box(ink, a, 0.131, -0.081, 0.042, 0.308, 0.111);
    b.box(scarlet, a, 0.135, -0.025, 0.038, 0.285, 0.014);
    b.box(brass, a, 0.146, -0.016, 0.009, 0.259, 0.006);
    for (let i = 0; i < 3; i++) b.box(ivory, a, 0.063 + i * 0.061, -0.011, 0.04, 0.013, 0.012);
  }
  b.box(ink, x, 0.312, -0.084, 0.415, 0.079, 0.117);
  b.box(scarlet, x, 0.342, -0.082, 0.424, 0.024, 0.134);
  b.box(gold, x, 0.273, -0.082, 0.41, 0.009, 0.122);
  checks(b, x - 0.197, 0.284, -0.024, 0.394, 0.044, 18, 2);
  for (let i = -5; i <= 5; i++) {
    const pos = x + i * 0.033;
    b.disc(gold, pos, 0.342, -0.011, 0.008, 0.008, 8);
    b.gloss = -1.36;
    b.oval(ivory, pos, 0.342, -0.006, 0.005, 0.005, 0.004, 7);
    b.gloss = 0.025;
  }
}
export function valley(root, batch, common) {
  const b = batch(),
    animated = batch();
  let seed = 6287;
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  atmosphere(root, common);
  b.gloss = 0.025;
  b.box(0x7fbc60, 0, -0.085, -8, 32, 0.145, 16);
  for (let j = 0; j < 19; j++) {
    const x = (j - 9) * 1.82;
    peak(
      b,
      x,
      (0.65 + rand() * 0.86) * (Math.abs(j - 9) < 2 ? 0.68 : 1),
      -7 - rand() * 2.5,
      1.7 + rand() * 0.7,
      rand,
    );
    b.rock(j % 2 ? 0x4a9483 : 0x459895, x, -0.43, -5.96, 2.18, 0.82 + rand() * 0.28, 1.33);
    for (let i = 0; i < 3; i++) {
      const a = x + 1.15 * rand();
      pine(b, a, -0.012, -4.19 - rand() * 0.38, 0.18 + 0.29 * rand());
    }
    const cloudY = 1.07 + 1.2 * rand();
    for (let i = 0; i < 4; i++)
      b.rock(0xfffbee, x + 0.37 * i, cloudY + rand() * 0.17, -10, 0.7, 0.17 + rand() * 0.32, 0.31);
  }
  for (let j = 0; j < 32; j++) {
    const x = (j % 2 ? 1 : -1) * (2.09 + rand() * 2.9),
      z = -0.28 - rand() * 4;
    b.rock(j % 2 ? 0x74b452 : 0x5da868, x, -0.164, z, 0.48, 0.29 + rand() * 0.6, 0.59);
    pine(b, x, 0.14, z, 0.29 + rand() * 0.41);
  }
  for (const [x, z, h] of [
    [-0.52, -2.7, 0.28],
    [-0.91, -2.83, 0.39],
    [-0.32, -3, 0.36],
    [0.09, -1.33, 0.21],
    [-0.04, -0.98, 0.28],
    [0.28, -1.32, 0.25],
    [-1.5, -1.21, 0.41],
    [0.99, -2.4, 0.5],
    [1.34, -2.28, 0.4],
    [1.28, -0.62, 0.39],
    [-1.23, -0.76, 0.32],
    [-1.6, -0.71, 0.38],
    [0.78, -0.31, 0.36],
    [-0.82, -0.34, 0.39],
  ]) {
    pine(b, x, -0.011, z, h);
  }
  for (let j = 0; j < 18; j++) {
    const x = (j - 9) * 0.183;
    b.box(j % 2 ? ivory : scarlet, x, 0.049, -3.89, 0.18, 0.108, 0.052);
    b.cyl(steel, x, 0.082, -3.9, 0.009, 0.21, 6);
  }
  stand(b, -0.949, -1.724, animated, rand);
  stand(b, 0.716, -1.371, animated, rand);
  for (let j = 0; j < 2; j++) {
    const s = j ? 1 : -1;
    portal(b, s);
    for (let j = 0; j < 4; j++) {
      b.box(j % 2 ? ivory : scarlet, s * (0.674 + j * 0.062), 0.024, -0.275, 0.061, 0.054, 0.043);
      b.cyl(steel, s * (0.674 + j * 0.062), 0.033, -0.275, 0.004, 0.072, 6);
    }
    b.cyl(steel, s * 0.509, 0.423, -0.085, 0.007, 0.171, 8);
    b.oval(gold, s * 0.509, 0.515, -0.085, 0.014, 0.014, 0.014, 8);
    const point = (u) => [s * (0.509 - 0.457 * u), 0.511 - 0.038 * u - 0.048 * u * (1 - u), -0.085 - 0.016 * u];
    for (let i = 0; i < 10; i++) {
      b.rod(steel, point(i / 10), point((i + 1) / 10), 0.0016, 4);
      if (i < 4) continue;
      const tip = point((i + 0.5) / 10);
      tip[1] -= 0.035;
      animated.tag = 4;
      animated.face([scarlet, ivory, gold, 0x16a7a7][i % 4], point((i + 0.1) / 10), point((i + 0.9) / 10), tip);
    }
    animated.tag = 1;
    checks(animated, s * 0.509, 0.416, -0.084, -s * 0.143, 0.068);
    b.box(0x275542, 0.61 * s, 0.042, -0.104, 0.047, 0.108, 0.206);
  }
  // Painted pit lodge below the brass clock bridge.
  b.box(scarlet, 0, 0.105, -0.16, 0.428, 0.22, 0.264);
  for (let j = -2; j <= 2; j++) {
    const x = j * 0.081;
    b.box(ivory, x, 0.105, -0.025, 0.075, 0.197, 0.017);
    b.box(ink, x, 0.061, -0.014, 0.061, 0.121, 0.011);
    b.box(0x417792, x, 0.162, -0.014, 0.061, 0.049, 0.009);
    b.box(ivory, x, 0.162, -0.006, 0.004, 0.05, 0.004);
    for (let k = 0; k < 4; k++) b.box(steel, x, 0.112 - 0.014 * k, -0.006, 0.06, 0.011, 0.004);
  }
  b.box(ink, 0, 0.213, -0.15, 0.466, 0.022, 0.294);
  b.box(gold, 0, 0.225, -0.15, 0.47, 0.005, 0.299);
  // A drifting striped airship, gondola and tail fins.
  animated.tag = 3;
  animated.oval(ivory, 0, 0.795, -5.16, 0.459, 0.143, 0.139, 17);
  animated.oval(scarlet, 0, 0.783, -5.16, 0.458, 0.042, 0.146, 16);
  animated.box(ink, 0.036, 0.639, -5.16, 0.198, 0.054, 0.084);
  animated.box(gold, 0.036, 0.647, -5.11, 0.157, 0.019, 0.01);
  animated.rock(scarlet, -0.41, 0.82, -5.16, 0.095, 0.151, 0.048);
  b.mesh(root, lacquer(common, true));
  const crowd = lacquer(
    common,
    true,
    {},
    `
    if(tag==1.) p.z+=.016*sin(p.x*55.+p.y*13.+clock*6.);
    if(tag==2.) p.y+=(.006+.024*cheer)*abs(sin(clock*6.+floor(p.x*16.)));
    if(tag==4.) p.z+=.013*sin(p.x*38.+clock*5.)*(1.-smoothstep(.425,.464,p.y));
    if(tag==3.) { p.x+=2.8*sin(clock*.095-.97); p.y+=.046*sin(clock); }
  `,
  );
  animated.mesh(root, crowd).frustumCulled = false;
}
