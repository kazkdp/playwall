import * as T from 'three';
import { mesh, paint, windowed } from './art.js';

function opening(root, PW, PH) {
  const inset = .004, x = PW / 2 - inset, y = PH / 2 - inset;
  const r = Math.min(.05, Math.min(PW, PH) * .08) - inset;
  const s = new T.Shape();
  s.moveTo(-x + r, -y);
  s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0);
  s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2);
  s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI);
  s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, 1.5 * Math.PI);
  const mask = mesh(root, new T.ShapeGeometry(s, 6), new T.MeshBasicMaterial({
    colorWrite: false, depthWrite: false, depthTest: false,
    stencilWrite: true, stencilRef: 128, stencilWriteMask: 0x80,
    stencilFunc: T.AlwaysStencilFunc, stencilZPass: T.ReplaceStencilOp,
  }));
  mask.renderOrder = -90;
}

const vertex = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }`;

function sky(root, eye, kit, mood) {
  // Continue the 168° painting to both sides and close the cylinder above
  // and below. One draw, no seam through the mist at steep viewing angles.
  const arc = new T.PlaneGeometry(1, 1, 60, 3), { position, uv } = arc.attributes;
  const radius = 10.5, sweep = 168 * Math.PI / 180;
  for (let i = 0; i < position.count; i++) {
    const angle = position.getX(i) * Math.PI;
    const row = Math.floor(i / 61), cap = row === 0 || row === 3;
    const v = row < 2 ? 1 : 0, r = cap ? 0 : radius;
    position.setXYZ(i, r * Math.sin(angle), eye + (v - kit.horizon) * radius * sweep * 9 / 16,
      -r * Math.cos(angle));
    uv.setXY(i, .5 + angle / sweep, v);
  }
  mesh(root, arc, windowed(new T.ShaderMaterial({
    toneMapped: false,
    uniforms: { ...mood.uniforms, painting: { value: kit.sky }, uCut: { value: kit.horizon - .19 } },
    vertexShader: vertex,
    fragmentShader: `
      uniform sampler2D painting;
      uniform float uCut, uTime, uNight;
      uniform vec3 uTint, uMist, uZenith;
      varying vec2 vUv;
      float hash(vec2 p) {
        vec3 q = fract(p.xyx * vec3(.1031,.103,.0973));
        q += dot(q, q.yzx + 33.33);
        return fract((q.x + q.y) * q.z);
      }
      void main() {
        vec3 paint = texture2D(painting, vUv).rgb;
        float height = smoothstep(uCut + .18, .89, vUv.y);
        float edge = smoothstep(0.,.052,min(vUv.x,1.-vUv.x)) * (1.-smoothstep(.93,1.,vUv.y));
        vec3 haze = mix(uMist, uZenith, height);
        vec3 daylight = paint * uTint;
        // Warm the bright horizon even where the blue painting has little red.
        daylight += uMist * (1. - height) * max(0., uTint.r - uTint.b) * .62;
        vec3 dusk = mix(vec3(.058,.038,.165), uZenith, height) + paint * vec3(.087,.089,.23);
        vec3 rgb = mix(haze, mix(daylight,dusk,uNight), edge * smoothstep(uCut, uCut+.18, vUv.y));
        if (uNight > .2 && vUv.y > .48) {
          vec2 p = vUv * vec2(102.,57.);
          vec2 id = floor(p);
          float seed = hash(id);
          vec2 d = fract(p) - .18 - .64 * vec2(hash(id+6.),hash(id-11.));
          float star = 1. - smoothstep(.012,.061,length(d));
          float pulse = .68 + .32 * sin(uTime * (1. + seed * 3.) + seed * 127.);
          rgb += vec3(.89,.94,1.) * star * pulse * step(.68,seed) * edge *
            smoothstep(.2,1.,uNight) * smoothstep(.48,.56,vUv.y);
        }
        gl_FragColor = vec4(rgb,1.);
        #include <colorspace_fragment>
      }`,
  })));
}

function waterfalls(root, half, floor, mood) {
  const falls = paint();
  for (const side of [-1, 1]) {
    const i = side < 0 ? 3 : 4;
    const top = floor + .34 + .17 * i + .56 * Math.cos(i * 1.8 + side);
    const strip = new T.PlaneGeometry(1, 1, 1, 14), p = strip.attributes.position;
    for (let j = 0; j < p.count; j++) {
      const t = .5 - p.getY(j), lip = 1 - Math.exp(-20 * t);
      const x = half + .99 + .49 * i - .68 - .51 * lip - .13 * t;
      p.setXYZ(j, side * x + p.getX(j) * (.47 + .24 * t), top + .045 - 4.8 * t,
        -.88 - .93 * i + .18 * lip + side * p.getX(j) * .48);
    }
    falls.add(strip, 0xffffff, 0, 0, 0);
  }
  mesh(root, falls.geometry(), windowed(new T.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false, side: T.DoubleSide, forceSinglePass: true,
    uniforms: mood.uniforms, vertexShader: vertex,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uTint, uMist;
      varying vec2 vUv;
      void main() {
        float x = vUv.x, y = vUv.y;
        float flow = y * 32. + uTime * 7.2 + sin(41. * x) + sin(12. * x);
        float strands = sin(65. * x + .46 * sin(flow)) + .47 * sin(flow * 1.81);
        float foam = smoothstep(.6,1.1,strands) + .45 * smoothstep(.84,1.,y);
        vec3 water = mix(vec3(.095,.61,.74), vec3(.87,1.,1.), min(1.,foam+.22)) * uTint;
        vec3 rgb = mix(uMist, water, .87 * smoothstep(.04,.57,y));
        float feather = smoothstep(0.,.15,min(x,1.-x)) * smoothstep(.0,.29,y) * (1.-smoothstep(.966,1.,y));
        gl_FragColor = vec4(rgb, feather * .94);
        #include <colorspace_fragment>
      }`,
  })));
}

// Three shafts, two lanterns and the swarm share one additive submission.
// Only the clock changes. All drift, breathing and twinkle run on the GPU.
function lightFields(root, scaleX, floor, mood) {
  const geometry = new T.PlaneGeometry(), amount = 45;
  const ids = new Float32Array(amount);
  for (let i = 0; i < amount; i++) ids[i] = i;
  geometry.setAttribute('effectId', new T.InstancedBufferAttribute(ids, 1));
  const material = windowed(new T.ShaderMaterial({
    transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false,
    uniforms: mood.uniforms,
    vertexShader: `
      uniform float uTime, uBeams, uNight;
      attribute float effectId;
      varying vec2 vUv;
      varying float id;
      void main() {
        vUv = uv;
        id = effectId;
        if ((id < 2.5 ? uBeams : uNight) <= 0.) {
          gl_Position = vec4(2.,2.,2.,1.);
          return;
        }
        vec4 p = vec4(position,1.);
        #ifdef USE_INSTANCING
          p = instanceMatrix * p;
        #endif
        if (id > 4.5) {
          p.xyz += vec3(.28*sin(id*7. + uTime*.41),.19*cos(id + uTime*.72),.17*sin(uTime*.52 + id));
        }
        gl_Position = projectionMatrix * modelViewMatrix * p;
      }`,
    fragmentShader: `
      uniform float uTime, uNight, uBeams;
      uniform vec3 uRim;
      varying vec2 vUv;
      varying float id;
      void main() {
        vec2 q = 2. * vUv - 1.;
        float pulse = .84 + .16 * sin(id * 13. + uTime * (id < 4.5 ? .85 : 3.));
        vec3 rgb;
        if (id < 2.5) {
          float shaft = 1. - smoothstep(.04, 1., abs(q.x) * (.83 + vUv.y * .54));
          rgb = mix(vec3(1.,.87,.52),uRim,.54) * shaft * (1.-q.y*q.y) * pulse * uBeams * .022;
        } else {
          float r = length(q);
          float light = .56 * pow(max(0.,1.-r),3.) + (1.-smoothstep(.055,.18,r));
          rgb = vec3(1.,.54,.098) * light * uNight * pulse;
        }
        gl_FragColor = vec4(rgb,1.);
        #include <colorspace_fragment>
      }`,
  }));
  const glow = new T.InstancedMesh(geometry, material, amount), pose = new T.Object3D();
  glow.frustumCulled = false;
  glow.renderOrder = 3;
  for (let i = 0; i < amount; i++) {
    if (i < 3) {
      pose.position.set((i - 1) * .68, floor + .57, -1.12 - i * .74);
      pose.rotation.z = .54;
      pose.scale.set(i === 1 ? .26 : .68, 4.5, 1);
    } else if (i < 5) {
      pose.position.set((i === 3 ? -1 : 1) * .86 * scaleX, floor + .11, -.61);
      pose.rotation.z = 0;
      pose.scale.setScalar(.36);
    } else {
      pose.position.set(2.6 * Math.sin(14.2 * i), floor - .96 + 1.84 * Math.sin(33.1 * i), -2.6 - i % 7 * .48);
      pose.scale.setScalar(.055 + .019 * (i % 4));
    }
    pose.updateMatrix();
    glow.setMatrixAt(i, pose.matrix);
  }
  root.add(glow);
}

export function canyon(root, PW, PH, eye, floor, kit, mood) {
  opening(root, PW, PH);
  sky(root, eye, kit, mood);
  const deck = kit.part('QuarryPlinth', true);
  const plinth = mesh(root, deck.geometry, deck.material);
  plinth.name = 'QuarryPlinth';
  plinth.position.set(0, floor, -1.5);
  plinth.scale.x = PW * .95 / 1.8;
  waterfalls(root, PW * .475, floor, mood);
  lightFields(root, plinth.scale.x, floor, mood);

  const rock = paint(), half = PW * .475;
  const layers = [0xffce88, 0xea8652, 0xfeb76a, 0xae4f38];
  for (const s of [-1, 1]) {
    rock.box(0xb36142, s * (half + 2.53), floor - 2.65, -4.03, .82, 5.87, 8.2, 0, -s * .42);
    for (let i = 0; i < 9; i++) {
      const z = -.88 - i * .93, x = s * (half + .99 + .49 * i);
      const top = floor + .34 + .17 * i + .56 * Math.cos(i * 1.8 + s);
      let y = top;
      for (let j = 0; j < 4; j++) {
        const height = [.12, .34, .18, 5.9][j];
        rock.add(new T.CylinderGeometry(.48, .55, 1, 7), layers[j], x, y - height / 2, z,
          1.25 + j * .055 + i * .09, height, 1.54, 0, i);
        y -= height;
      }
      for (let j = 0; j < 5; j++) {
        rock.add(new T.IcosahedronGeometry(.5), j % 2 ? 0x82994c : 0xabb950,
          x + .34 * Math.cos(j), top + .04, z + .29 * Math.sin(j), .37, .19 + j * .02, .35);
      }
    }
  }
  // Cloud vertices share the cliff draw. Negative U identifies the bank
  // and gives its drift phase, positive U stores the stone's haze weight.
  for (let i = 0; i < 8; i++) {
    const scale = .65 + (i % 4) * .24;
    for (let j = 0; j < 6; j++) {
      const puff = new T.SphereGeometry(.5, 9, 6), uv = puff.attributes.uv;
      for (let v = 0; v < uv.count; v++) uv.setX(v, -i - 1);
      rock.add(puff, j < 2 ? 0xe0d5cf : 0xffffff,
        .39 * Math.sin(j * 2) * scale, floor - 2.39 - (i % 3) * .36 + .08 * j * scale,
        -2.1 - .77 * i + .17 * Math.cos(j), (1.34 - .14 * j) * scale,
        (.34 + .026 * j) * scale, .78 * scale, 0, i);
    }
  }
  const cliffs = rock.geometry(), attr = cliffs.attributes;
  const c = new T.Color();
  for (let i = 0; i < attr.position.count; i++) {
    if (attr.uv.getX(i) < 0) continue;
    const depth = T.MathUtils.smoothstep(-attr.position.getZ(i), .7, 9);
    const below = T.MathUtils.smoothstep(floor - attr.position.getY(i), 1, 4.7);
    const sun = .75 + .24 * attr.normal.getY(i) - .11 * attr.normal.getX(i);
    c.fromBufferAttribute(attr.color, i).multiplyScalar(sun);
    attr.color.setXYZ(i, c.r, c.g, c.b);
    attr.uv.setX(i, Math.max(depth * .63, below));
  }
  mesh(root, cliffs, windowed(new T.ShaderMaterial({
    vertexColors: true, uniforms: mood.uniforms, toneMapped: false,
    vertexShader: `
      uniform vec3 uRock, uMist, uCloud;
      uniform float uTime;
      varying vec3 sandstone;
      void main() {
        vec3 p = position;
        if (uv.x < 0.) {
          float i = -1. - uv.x;
          p.x += sin(uTime * .051 + i * 2.4) * (1.45 + i * .36);
          p.y += .09 * cos(i + uTime * .4);
          sandstone = color * uCloud;
        } else {
          sandstone = mix(color * uRock, uMist, uv.x);
        }
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
      }`,
    fragmentShader: `
      varying vec3 sandstone;
      void main() {
        gl_FragColor = vec4(sandstone,1.);
        #include <colorspace_fragment>
      }`,
  })));

  return function drift() { plinth.material.color.copy(mood.rock); };
}
