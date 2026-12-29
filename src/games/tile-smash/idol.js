import { CylinderGeometry, Mesh, MeshStandardMaterial, ShaderMaterial, SphereGeometry, Vector2 } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { GOLD, AQUA, COBALT, RUST, IVORY, WALL } from './stages.js';

// A curved strip, u left to right across both eyes, v bottom to top.
function visor(root, inside) {
  const eyes = new Mesh(new CylinderGeometry(1, 1, 1, 32, 1, true, -.92, 1.84),
    new ShaderMaterial({
      ...inside, uniforms: { gaze: { value: new Vector2() }, open: { value: 1 } },
      vertexShader: `
        varying vec2 st;
        void main(){
          st = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }`,
      fragmentShader: `
        varying vec2 st;
        uniform vec2 gaze;
        uniform float open;
        void main(){
          vec2 q = st - .5;
          float edge = length(vec2(max(abs(q.x)-.33,0.)*3., q.y));
          if(edge > .50) discard;
          vec3 ink = vec3(.009,.018,.075);
          vec3 color = edge > .435 ? vec3(1.,.53,.04) : ink;
          q.x = (abs(q.x)-.215)*1.83*sign(q.x);
          q.y = (q.y + .33*abs(st.x-.5)-.066)/open;
          float lid = length(q);
          if(lid < .33) {
            vec2 p = q - gaze;
            color = vec3(1.,.94,.72);
            if(length(p)<.20) color=vec3(.0,.48,.53);
            if(length(p)<.155) color=ink;
            if(length(p-vec2(-.05,.065))<.063) color=vec3(1.);
          }
          gl_FragColor=vec4(color,1.);
          #include <colorspace_fragment>
        }`,
    }));
  root.add(eyes);
  return eyes;
}

export function guardian(root, inside, batch) {
  const eyes = visor(root, inside);
  const sphere = batch(new SphereGeometry(1, 20, 14), new MeshStandardMaterial({ roughness: .31 }), 12);
  const block = batch(new RoundedBoxGeometry(1, 1, 1, 1, .13), new MeshStandardMaterial({ roughness: .45 }), 64);
  return function draw(s, balls, lift) {
    const a = s.idol, d = s.size, boss = s.kind === 3;
    eyes.visible = !s.celebration;
    if (!eyes.visible) return;
    const wobble = a.shake * Math.sin(s.age * 70);
    const x = a.x + wobble * d * .35, y = a.y + lift, z = a.z;
    const flash = a.shake > .28 && wobble > 0;
    const scale = d * (boss ? 1.38 : 1);
    sphere(flash ? IVORY : GOLD, x, y, z, scale, scale * 1.08, .145);
    sphere(flash ? GOLD : RUST, x, y, z + .08, .74 * scale, .72 * scale, .09);
    for (let i = 0; i < 14 - a.hits * 2; i++) {
      const theta = i * Math.PI / 7;
      block(i % 2 ? GOLD : AQUA, x + Math.sin(theta) * scale, y + Math.cos(theta) * scale,
        z - .035, scale * .28, scale * .72, .085, -theta + .25);
    }
    block(GOLD, x, y, z + .18, .48 * scale, .48 * scale, .1, Math.PI / 4 + wobble);
    for (let i = -2; i <= 2; i++) {
      block(IVORY, x + i * scale * .15, y + (.035 * i * i - .47) * scale,
        z + .157, scale * .145, scale * .16, .04, i * .26);
    }
    let nearest = Infinity, lookX = 0, lookY = 0;
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      if (!b.active) continue;
      const dist = b.p.distanceToSquared(a);
      if (dist < nearest) {
        nearest = dist;
        lookX = Math.tanh((b.p.x - x) * 3);
        lookY = Math.tanh((b.p.y - y) * 3);
      }
    }
    const u = eyes.material.uniforms;
    u.gaze.value.set(lookX * .12, lookY * .1);
    u.open.value = a.shake > .17 ? .22 : a.nerves ? 1.22 : .86 + .12 * Math.sin(s.age * 4);
    // Peek round the lip of the mosaic while the nose remains behind it.
    const peek = Math.min(1, s.remaining / 8);
    const eyeY = y + scale * .53 + d * peek * (.27 + .14 * Math.sin(3 * s.age));
    const eyeZ = z + .16 + peek * (WALL + .135 - z - .16);
    const ew = scale * (boss ? 1.5 : 1.19);
    eyes.position.set(x, eyeY, eyeZ - .106);
    eyes.scale.set(ew, scale * .69, .145);
    eyes.rotation.z = wobble * .3;
    for (let i = 0; i < s.count; i++) {
      const q = s.shields[i], yy = q.y + lift;
      block(q.flash ? IVORY : 0xb57a35, q.x, yy, q.z, q.w, q.h, .08, 0, q.angle);
      block(q.flash ? GOLD : s.kind === 2 ? RUST : COBALT,
        q.x + .041 * Math.sin(q.angle), yy, q.z + .041 * Math.cos(q.angle),
        q.w * .9, q.h * .85, .023, 0, q.angle);
      if (boss) {
        for (let k = -1; k <= 1; k++) block(GOLD, q.x + k * q.w * .32, yy + q.h * .46,
          q.z, q.w * .29, q.h * (.49 - Math.abs(k) * .1), .079);
        sphere(AQUA, q.x, yy, q.z + .058, d * .34, d * .34, .055);
      }
    }
  };
}
