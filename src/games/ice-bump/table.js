import {
  CylinderGeometry, ExtrudeGeometry, Mesh, MeshBasicMaterial, PlaneGeometry, ShaderMaterial, Shape,
} from '@iwsdk/core';
import { canvasTex } from '../kit.js';
import { across, clip, output, painter, randomStream, recessed } from './art.js';
import { FAR, FISH, HALF, NEAR } from './rink.js';

const L = FAR - NEAR;
const pi = Math.PI;
const vertex = `
  varying float depth;
  varying vec3 ink;
  varying vec2 st;
  varying vec3 eye;
  varying vec3 localPoint;
  void main() {
    depth = -position.z;
    localPoint = position;
    ink = color;
    st = uv;
    vec4 v = modelViewMatrix * vec4(position, 1.);
    eye = normalize(cameraPosition - (modelMatrix * vec4(position, 1.)).xyz);
    gl_Position = projectionMatrix * v;
  }
`;

function paintIce(g, w, h) {
  const random = randomStream(146);
  const gradient = g.createLinearGradient(0, 0, w, h * .15);
  gradient.addColorStop(0, '#588ec2'); gradient.addColorStop(.29, '#8fc9e4');
  gradient.addColorStop(.63, '#bce8ee'); gradient.addColorStop(1, '#84c2e0');
  g.fillStyle = gradient; g.fillRect(0, 0, w, h);
  g.scale(w / (HALF * 2), h / L);
  g.translate(HALF, FAR);
  const line = (x, s, x2, s2, width, color) => {
    g.strokeStyle = color; g.lineWidth = width;
    g.beginPath(); g.moveTo(x, -s); g.lineTo(x2, -s2); g.stroke();
  };
  // Cross-cut skates and streaks trapped underneath the top layer.
  for (let i = 0; i < 1900; i++) {
    const x = (random() * 2 - 1) * HALF, s = NEAR + random() * L;
    g.globalAlpha = random() * .14;
    line(x, s, x + random() * .33 - .165, s + random() * .75 - .33,
      random() ** 5 * .024 + .001, i % 5 ? '#f5ffff' : '#185994');
  }
  g.globalAlpha = 1;
  for (const side of [-1, 1]) {
    line(side * .404, NEAR, side * .404, FAR, .006, '#dbffff');
    line(side * .397, NEAR, side * .397, FAR, .003, '#548db7');
    for (let i = 0; i < 18; i++) {
      const x = side * .373, s = .055 + i * .172;
      for (const a of [-1, 1]) line(x, s, x + a * .009, s - .014, .004, '#f2fcff');
    }
  }
  line(-HALF, FISH, HALF, FISH, .008, '#ffffff');
  line(0, .36, 0, FAR, .003, '#f8ffff88');
  line(-HALF, 1.94, HALF, 1.94, .016, '#317aa8aa');
  for (const [r, color] of [[.36,'#528cb2'],[.355,'#edffff'],[.345,'#1756ad'],
    [.268,'#f5fff8'],[.198,'#e73f50'],[.12,'#fff9da'],[.108,'#2a6187'],[.10,'#135885']]) {
    g.fillStyle = color;
    g.beginPath(); g.arc(0, -FISH, r, 0, 2 * pi); g.fill();
  }
  // A ring of small ice diamonds just inside the house.
  for (let i = 0; i < 36; i++) {
    g.save(); g.translate(0, -FISH); g.rotate(i * pi / 18); g.translate(0, .307);
    g.rotate(pi / 4); g.fillStyle = '#b8faff'; g.fillRect(-.006, -.006, .012, .012); g.restore();
  }
  for (let i = 0; i < 3; i++) {
    const s = .13 + i * .061;
    for (const side of [-1, 1]) line(0, s + .02, .038 * side, s, .009, '#f9ffff');
  }
  for (let i = 0; i < 360; i++) {
    g.strokeStyle = i % 4 ? '#ffffff32' : '#36649822';
    g.lineWidth = .0007 + random() * .0016;
    g.beginPath();
    g.arc(random() - .5, -random() * L, .1 + random(), random() + 1, random() * .95 + 1.5);
    g.stroke();
  }
}

export function bench(id) {
  return { x: id < 3 ? -.565 : .565, s: (id % 3) * .172 - .058 };
}

export function makeTable(rink, ice) {
  const map = canvasTex(512, 2048, paintIce);
  const plane = new PlaneGeometry(2 * HALF, L).rotateX(-pi / 2).translate(0, 0, -(NEAR + L / 2));
  const iceMaterial = () => new ShaderMaterial({
    uniforms: { paint: { value: map } },
    vertexShader: vertex.replace('ink = color;', 'ink = vec3(1.);'),
    fragmentShader: clip + `
      varying vec2 st;
      varying vec3 eye;
      uniform sampler2D paint;
      void main() {
        cut();
        vec3 base = texture2D(paint, st).rgb;
        float edge = smoothstep(0., .066, min(st.x, 1. - st.x));
        float reflection = pow(1. - abs(normalize(eye).y), 2.);
        float gleam = sin(19. * st.x + eye.x * 8. + 5. * st.y);
        vec3 sheen = mix(vec3(.52,.76,1.), vec3(1.,.87,.56), pow(max(0.,gleam), 8.));
        vec3 col = mix(base, sheen, (.035 + .18 * reflection) * (.68 + .32 * gleam));
        gl_FragColor = vec4(col * mix(vec3(.43,.59,.73), vec3(1.), edge), 1.);
        ${output}
      }`,
  });
  across(rink, () => new Mesh(plane, iceMaterial()));
  const p = painter();
  const wood = 0xaa573a, trim = 0xffc978, dark = 0x582d36;
  p.box(0x243754, 0, -.049, -(NEAR + L / 2), .947, .093, L + .088);
  const mid = -(NEAR + L / 2);
  for (const side of [-1, 1]) {
    const x = side * (HALF + .025);
    p.box(wood, x, -.012, mid, .05, .104, L);
    p.box(0xd8884e, x, .039, mid, .054, .012, L);
    p.box(dark, x, .046, mid, .022, .003, L);
    for (const off of [-.015, .015]) p.box(trim, x + off, .046, mid, .003, .003, L);
    for (let j = 0; j <= 20; j++) {
      const s = NEAR + j * L / 20;
      p.box(dark, x, -.003, -s, .052, .099, .012);
      p.box(trim, x, .047, -s, .032, .003, .032, 0, pi / 4);
      p.egg(0x3197a4, x, .05, -s, .009, .004, .009);
      if (j < 20) for (const dir of [-1, 1]) for (let i = 0; i < 3; i++) {
        p.box(0xeeb674, x + .004 * dir, .047, -s - .056 - i * .023, .004, .003, .017, 0, dir * .56);
      }
    }
    // Sled benches on the room side. Brass runners and quilted cushions.
    p.box(dark, .553 * side, -.046, -.118, .198, .056, .566);
    for (let i = 0; i < 3; i++) {
      const { x, s } = bench(i + (side > 0 ? 3 : 0));
      p.box(wood, x, -.016, -s, .16, .025, .168);
      p.egg(0xe7faff, x, -.009, -s, .085, .020, .082);
      p.box(side > 0 ? 0xc83a45 : 0x176ccd, x + side * .08, -.021, -s, .009, .034, .16);
    }
    p.box(trim, side * .651, -.056, -.118, .008, .008, .565);
  }
  for (const end of [NEAR - .023, FAR + .023]) {
    p.box(wood, 0, -.018, -end, .96, .113, .046);
    p.box(0xd8884e, 0, .04, -end, .957, .011, .048);
    p.box(trim, 0, .046, -end, .946, .002, .004);
    for (const side of [-1, 1]) {
      p.rod(dark, side * .45, 0, -end, .034, .136, .034);
      p.rod(trim, side * .45, .056, -end, .036, .013, .036);
      p.egg(0xe7fbff, side * .45, .071, -end, .038, .014, .038);
    }
  }
  for (let j = -13; j <= 13; j++) {
    p.box(j % 3 ? 0xf7ac59 : 0xffe9ad, j * .031, -.021, -NEAR + .047, .014, .014, .004, pi / 4);
  }
  p.rod(wood, .61, -.062, -.84, .164, .137, .164);
  p.rod(trim, .61, -.011, -.84, .168, .018, .168);
  p.egg(0xf5fbff, .61, -.002, -.84, .176, .036, .176);

  const spins = [];
  for (const post of ice.posts) {
    if (!post.spin) {
      // Only the playable segment of each bank protrudes from the wood.
      const side = Math.sign(post.x);
      const arc = Math.acos((Math.abs(post.x) - HALF) / post.r);
      const bank = new Shape();
      for (let i = 0; i <= 36; i++) {
        const a = (i / 18 - 1) * arc;
        const x = post.x - side * post.r * Math.cos(a);
        const s = post.s + post.r * Math.sin(a);
        if (i) bank.lineTo(x, s); else bank.moveTo(x, s);
      }
      bank.closePath();
      const section = new ExtrudeGeometry(bank, { depth: .046, bevelEnabled: false }).rotateX(-pi/2);
      p.shape(section, wood, 0, 0, 0, 1);
      p.shape(section, trim, 0, .046, 0, 1, .13, 1);
      for (let i = -3; i <= 3; i++) {
        p.box(0x89503b, side * .391, .053, -post.s + i * .096, .018, .003, .018, 0, pi/4);
      }
      continue;
    }
    for (const [radius, y, height, color] of [[post.r, .024, .047, wood], [post.r, .052, .01, trim],
      [post.r - .01, .06, .009, 0x214c75]]) {
      p.shape(new CylinderGeometry(1, 1, 1, 28), color, post.x, y, -post.s, radius, height, radius);
    }
    if (post.spin) {
      const fan = painter();
      for (let i = 0; i < 3; i++) fan.box(0xffc485, 0, .067, 0, .116, .004, .012, 0, i * pi / 3);
      fan.egg(0xfe5c4d, 0, .074, 0, .022, .02, .022);
      const m = new Mesh(fan.geometry(), recessed(new MeshBasicMaterial({ vertexColors: true })));
      m.position.set(post.x, 0, -post.s); rink.add(m);
      spins.push({ m, post });
    }
  }
  const geo = p.geometry();
  across(rink, () => new Mesh(geo, new ShaderMaterial({
    vertexColors: true, vertexShader: vertex,
    fragmentShader: clip + `
      varying vec3 ink;
      varying vec3 localPoint;
      void main() {
        cut();
        vec3 p = localPoint;
        float wood = smoothstep(.05, .23, ink.r - ink.b);
        float along = abs(p.x) > .426 && depth >= -.215 && depth < 3.14 ? p.z : p.x;
        float crossGrain = 720. * p.y + 4. * sin(18. * along + 32.*p.y) + sin(9. * along);
        float grain = sin(crossGrain) * .056 + sin(crossGrain * .35) * .078;
        grain *= 1. - smoothstep(.9, 2.6, fwidth(crossGrain));
        gl_FragColor = vec4(ink * (1. + wood * grain), 1.);
        ${output}
      }`,
  })));
  return {
    tick(dt) { for (const { m, post } of spins) m.rotation.y += dt * post.spin; },
    dispose() { map.dispose(); },
  };
}
