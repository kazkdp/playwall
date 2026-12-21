import {
  BackSide, BufferGeometry, Float32BufferAttribute, Mesh, MeshBasicMaterial, PlaneGeometry,
  Points, ShaderMaterial, SphereGeometry,
} from '@iwsdk/core';
import { canvasTex } from '../kit.js';
import { output, painter, randomStream, recessed } from './art.js';

const pi = Math.PI;
const skies = {
  alpine: ['#101839', '#2a4382', '#878dc5', '#ffc498', '#685890', '#344d81', '#263f6d'],
  aurora: ['#0e133c', '#174469', '#35abaf', '#ffdca2', '#516891', '#284d74', '#17345a'],
  dawn: ['#483270', '#b25188', '#fa8c83', '#ffda95', '#9b6791', '#694a79', '#403d69'],
};

// A distant hand-painted sky on a dome. Its equator sits below eye level
// to leave space for the moon even in the shallow default wall.
function skyline(world, palette) {
  const random = randomStream(105);
  return canvasTex(3072, 1024, (g, w, h) => {
    const sky = g.createLinearGradient(0, 423, 0, 539);
    for (let j = 0; j < 4; j++) sky.addColorStop([0, .46, .79, 1][j], palette[j]);
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1800; i++) {
      const x = random() * w, y = random() * 510, r = random() ** 4 * 1.65 + .32;
      g.fillStyle = i % 6 ? '#fff6cfaa' : '#bceaff'; g.fillRect(x, y, r, r);
    }
    if (world === 'aurora') {
      for (let j = 0; j < 3; j++) for (let i = 0; i < w; i++) {
        const y = 420 + 20 * j + 35 * Math.sin(i * .012 + j * .7) + 6 * Math.sin(i * .039);
        const glow = g.createLinearGradient(0, y - 95, 0, y);
        glow.addColorStop(0, '#58ffc600'); glow.addColorStop(.9, j === 1 ? '#72efff72' : '#4bfcb65c');
        glow.addColorStop(1, '#8dffe500'); g.fillStyle = glow;
        g.fillRect(i, y - 95, 1, 95);
      }
    }
    const moon = w * .775, y = 486;
    const halo = g.createRadialGradient(moon, y, 12, moon, y, 123);
    halo.addColorStop(0, '#fff8ca'); halo.addColorStop(.27, '#ffdd8960'); halo.addColorStop(1, '#ffe09400');
    g.fillStyle = halo; g.fillRect(moon - 125, y - 125, 250, 250);
    g.fillStyle = '#fff6c8'; g.beginPath(); g.arc(moon, y, 12, 0, 7); g.fill();
    function polygon(points, color) {
      g.fillStyle = color; g.beginPath();
      for (const [x, y] of points) g.lineTo(x, y);
      g.closePath(); g.fill();
    }
    for (let i = 0; i < 52; i++) {
      const x = w * random(), y = 378 + random() * 160;
      polygon([[x - 130,y],[x - 50,y - 4],[x + 100,y - 6],[x + 140,y - 3]], '#ffe5df25');
    }
    for (let layer = 0; layer < 3; layer++) {
      for (let x = -90; x <= w + 240; x += 90 + random() * 95) {
        const sy = 466 + layer * 19 + random() * 21, rx = random() * 90 + 116;
        const peak = [x, sy];
        polygon([[x-rx,sy+142],[x-rx*.33,sy+35],peak,[x+rx*.18,sy+25],
          [x+rx*.27,sy+28],[x+rx,sy+142],[x+rx,860],[x-rx,860]], palette[4+layer]);
        polygon([peak,[x+rx*.19,sy+24],[x+rx*.26,sy+27],[x+rx*.48,sy+64],
          [x+rx*.32,sy+47],[x+rx*.19,sy+49],[x+rx*.18,sy+33],
          [x+rx*.09,sy+37],[x+rx*.04,sy+23],[x-rx*.16,sy+47]], layer ? '#91a8d5' : '#ffdec8');
        polygon([peak,[x-rx*.31,sy+32],[x-rx*.39,sy+49],[x-rx*.3,sy+43],
          [x-rx*.47,sy+81],[x-rx*.26,sy+48],[x-rx*.21,sy+49]], '#b4c6e9');
      }
    }
    g.fillStyle = palette[6]; g.fillRect(0, 820, w, h - 820);
  });
}

function snowfall(parent, random) {
  const coords = [];
  for (let i = 0; i < 700; i++) {
    const z = random() * 5.6 + .085;
    coords.push((random() - .5) * (2 + z * 2.6), random() * 4, -z);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(coords, 3));
  const mat = recessed(new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { clock: { value: 0 } },
    vertexShader: `
      uniform float clock;
      varying float alpha;
      void main() {
        vec3 p = position;
        p.y = mod(p.y - clock * (.13 + .055 * sin(35.*p.x)), 4.) - .18;
        p.x += .094 * sin(1.28 * clock + p.z * 5. + p.y * 2.);
        alpha = smoothstep(-.18,.12,p.y) * (.53 + .23 * sin(1.43*clock+p.x*12.));
        vec4 v = modelViewMatrix * vec4(p,1.);
        gl_Position = projectionMatrix * v;
        gl_PointSize = clamp(7. / max(.2,-v.z), 1., 9.);
      }`,
    fragmentShader: `
      varying float alpha;
      void main() {
        gl_FragColor = vec4(.91,.96,1.,alpha * (1.-smoothstep(.19,.5,length(gl_PointCoord-.5))));
      }`,
  }));
  const snow = new Points(geo, mat);
  snow.frustumCulled = false; snow.renderOrder = 4; parent.add(snow);
  return time => { mat.uniforms.clock.value = time; };
}

export function village(parent, world) {
  const palette = skies[world] ?? skies.alpine;
  const sky = new Mesh(new SphereGeometry(24, 64, 40), recessed(new MeshBasicMaterial({
    map: skyline(world, palette), side: BackSide, toneMapped: false,
  })));
  sky.position.y = -.8; parent.add(sky);
  const lake = new Mesh(new PlaneGeometry(46, 23).rotateX(-pi / 2), recessed(new ShaderMaterial({
    vertexShader: `
      varying vec2 water;
      void main() {
        water = vec2(position.x,position.z - 11.5);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec2 water;
      void main() {
        float ripple = sin(198.*water.y + 6.*sin(water.x*4.));
        float streak = sin(17.*water.y + 18.*water.x) * .018;
        vec3 base = mix(vec3(.072,.195,.32),vec3(.18,.35,.54), .5 + .4*sin(water.y*2.));
        float shine = pow(max(0.,cos(5.7*water.x+.12*ripple)), 18.);
        float bank = clamp(.3*abs(water.x)-.08-water.y*.09,0.,1.);
        vec3 gold = vec3(.69,.34,.12) * shine * (.6+.27*ripple) * bank;
        gl_FragColor = vec4(base + gold + streak + .013*ripple, 1.);
        ${output}
      }`,
  })));
  lake.position.set(0, -.185, -11.5); parent.add(lake);
  const p = painter(), random = randomStream(215);
  const snow = 0xb3d4ef, roof = 0x273d60, timber = 0x5c3236;
  const glow = [0xff9857, 0xffeff0, 0x72edff, 0xffdf71, 0xff5e61];
  const lights = [];
  function pine(x, y, z, h) {
    p.rod(timber, x, y + .15*h, z, .052*h, .3*h, .052*h);
    for (let j = 0; j < 3; j++) {
      const r = (.245 - .046*j) * h, yy = y + (.36 + .215*j) * h;
      p.cone(0x195068, x, yy, z, r, h*.41, r);
      p.cone(snow, x, yy + .057*h, z, .93*r, h*.39, .93*r);
    }
  }
  function lantern(x, y, z, r, color) {
    p.egg(color, x, y, z, r, r * 1.23, r, 0, 0, 0, true);
    for (const side of [-1, 1]) p.rod(timber, x, y + side*r*1.15, z, r*.51, r*.24, r*.51);
    p.egg(0xfff4be, x, y, z + r*.75, r*.52, r*.77, r*.26, 0, 0, 0, true);
    lights.push([x, y, z + r, r * 5.3, color]);
  }
  function cottage(x, y, z, k, i) {
    const paint = [0x964e45, 0xd0a070, 0x637a9e, 0x475575, 0xbc7855][i % 5];
    const block = (color, dx, dy, dz, a, b, c, rz = 0, lit = false) =>
      p.box(color, x + dx*k, y + dy*k, z + dz*k, a*k, b*k, c*k, rz, 0, 0, lit);
    block(paint, 0, .23, 0, .68, .46, .59);
    block(paint, 0, .428, 0, .474, .474, .575, pi / 4);
    block(timber, 0, .431, .305, .72, .043, .036);
    block(timber, 0, .205, .301, .131, .33, .021);
    block(0xffa34a, 0, .279, .317, .068, .075, .022, 0, true);
    block(roof, .208, .659, -.125, .092, .287, .102);
    block(snow, .208, .808, -.125, .123, .054, .131);
    for (const side of [-1, 1]) {
      block(timber, .314*side, .23, .305, .032, .46, .035);
      block(roof, .204*side, .592, 0, .602, .077, .793, -side*pi/4);
      block(snow, .204*side, .644, 0, .655, .088, .827, -side*pi/4);
      block(timber, .193*side, .261, .31, .165, .183, .034);
      block(i % 3 ? 0xffb447 : 0xffdb88, .193*side, .261, .333, .126, .142, .019, 0, true);
      block(timber, .193*side, .261, .346, .013, .155, .012);
      block(timber, .193*side, .261, .346, .152, .013, .012);
      block(snow, .193*side, .159, .349, .19, .028, .053);
      lights.push([x + side*.193*k, y+.26*k, z+.36*k, k*.35, 0xff9235]);
    }
    block(0xffcd65, 0, .557, .299, .085, .085, .018, pi/4, true);
    p.egg(snow, x, y, z, .65*k, .098*k, .59*k);
  }

  if (world === 'dawn') {
    // Painted silk balloons on the morning lake.
    for (let j = 0; j < 3; j++) {
      const x = -1.85 + j * .79, z = -5.6 - j * .32, y = .88 + .16 * Math.cos(j * 4);
      for (let k = 0; k < 10; k++) {
        const a = k * pi / 5;
        p.egg(k % 2 ? 0xffe4b0 : [0xcd4055, 0x2677a3, 0xe46a28][j],
          x + .16 * Math.sin(a), y, z + .16 * Math.cos(a), .085, .28, .108, 0, a);
      }
      p.egg(0xffcb71, x, y-.193, z, .166, .13, .166);
      for (const sign of [-1, 1]) p.rod(timber, x + .068*sign, y-.321, z, .007, .16, .007);
      p.box(0xa15e3e, x, y-.411, z, .171, .087, .136);
    }
  }

  for (let i = 0; i < 26; i++) {
    const x = (i-12.5)*.78, z = -5.25 - random()*.55, y = -.22 + .12 * Math.cos(2*x);
    p.egg(0x93aed6, x, y - .31, z, 1.32, .48, 1.08);
    pine(x-.28, y, z, .47+random()*.46);
    pine(x+.25, y, z-.4, .65+random()*.58);
    if (i % 3) cottage(x, y+.09, z+.48, .52+random()*.31, i);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const x = side * (1.31 + random()*.41 + i * .25), z = -.67 - i * .751;
      p.egg(0x96c2e3, x, -.256, z, .714, .203, .91);
      pine(x - side*.32, -.076, z, .44+random()*.31);
      if (i % 2) cottage(x + side * .04, -.056, z + .19, .85, i);
    }
    cottage(side * 1.18, -.154, -3.91, .87, side > 0 ? 2 : 4);
  }

  // Clock tower or hilltop observatory across the lake.
  const tower = world === 'aurora' ? -1.04 : .64;
  const spire = painter();
  spire.box(0xb6785e, tower, .39, -4.32, .445, 1.06, .45);
  spire.box(roof, tower, .93, -4.32, .572, .106, .561);
  spire.box(snow, tower, .99, -4.32, .585, .064, .572);
  if (world === 'aurora') {
    spire.egg(0x447f9c, tower, 1.04, -4.32, .27, .26, .27);
    spire.rod(0xffce7a, tower-.116, 1.229, -4.18, .053, .46, .053, .79);
  } else {
    spire.cone(0x2d5169, tower, 1.23, -4.32, .32, .61, .32);
    spire.egg(0xffce62, tower, 1.57, -4.32, .047);
  }
  spire.egg(0xffed9e, tower, .68, -4.076, .136, .136, .02, 0, 0, 0, true);
  spire.box(timber, tower, .723, -4.05, .014, .095, .012);
  spire.box(timber, tower + .028, .66, -4.05, .068, .014, .012, -.63);
  const steeple = new Mesh(spire.geometry(), recessed(new MeshBasicMaterial({ vertexColors: true })));
  steeple.scale.y = .72;
  steeple.position.y = -.072;
  parent.add(steeple);
  for (let i = -12; i <= 12; i++) {
    const x = i*.16, y = .065 - .041*x*x;
    const slope = -.082*x;
    p.box(timber, x, y, -3.32, .169, .084, .327, slope);
    p.box(snow, x, y+.051, -3.32, .172, .032, .34, slope);
    p.box(0xab4742, x, y+.184, -3.15, .174, .031, .03, slope);
    if (i % 2 === 0) {
      p.box(timber, x, y+.107, -3.15, .036, .246, .045);
      if (i % 4 === 0) {
        p.box(roof, x, -.096, -3.3, .115, .255, .254);
        lantern(x, y+.277, -3.15, .05, 0xffaf43);
      }
    }
  }
  // Catenaries hang beyond the throw lane, never in front of the button.
  for (const side of [-1, 1]) {
    for (let i = 0; i <= 12; i++) {
      const x = side * (.719 + i*.081), z = -.51 - i*.214;
      const y = .713 - .244 * Math.sin(pi*i/12);
      if (i % 2 === 0) lantern(x, y-.064, z, .043+i*.00093, glow[(i+3+side)%5]);
      if (i % 6 === 0) p.rod(timber, x, y*.5-.093, z, .016, y+.235, .016);
      if (i < 12) {
        const rise = .713 - .244 * Math.sin(pi*(i+1)/12) - y;
        p.box(timber, x + side*.0405, y + rise/2, z-.107, .009, .009, .238, 0, -side*.362, rise/.229);
      }
    }
  }
  parent.add(new Mesh(p.geometry(), recessed(new MeshBasicMaterial({ vertexColors: true, toneMapped: false }))));
  const glows = painter();
  for (const [x,y,z,r,color] of lights) glows.face(color, x, y, z, r, r, 1, 0, 0, 0, true);
  const haze = canvasTex(64, 64, g => {
    const gr = g.createRadialGradient(32,32,0,32,32,32);
    gr.addColorStop(0,'#ffffffac'); gr.addColorStop(.29,'#ffffff4f'); gr.addColorStop(1,'#ffffff00');
    g.fillStyle = gr; g.fillRect(0,0,64,64);
  });
  // The baked batch has no UVs. Each four-vertex plane uses the same halo.
  const geo = glows.geometry(), uv = [];
  for (const _ of lights) uv.push(0,1, 1,1, 0,0, 1,0);
  geo.setAttribute('uv', new Float32BufferAttribute(uv,2));
  const halos = new Mesh(geo, recessed(new MeshBasicMaterial({
    map: haze, vertexColors: true, transparent: true, depthWrite: false, toneMapped: false,
  })));
  halos.renderOrder = 2; parent.add(halos);
  return snowfall(parent, random);
}
