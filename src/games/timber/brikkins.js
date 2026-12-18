import * as T from 'three';
import { paint, finish, pool, windowed } from './art.js';
import { BUILD, rise } from './blocks.js';

const INK = 0x17263b, HONEY = 0xffbd37, CREAM = 0xfff7be;
const COATS = [0x21b5ad, 0xf45642, 0x637adc, 0xef5795];

// One curved emissive screen batch. The dark visor measures 44 mm at
// centre and about 37 mm at the edge of this patch in the baked body.
function visors(root) {
  const geo = new T.PlaneGeometry(.064, .032, 20, 2), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, .0454 - 7.8 * p.getX(i) ** 2);
  const face = new T.InstancedBufferAttribute(new Float32Array(16), 4);
  face.setUsage(T.DynamicDrawUsage);
  geo.setAttribute('expression', face);
  const mat = windowed(new T.ShaderMaterial({
    toneMapped: false,
    vertexShader: `
      attribute vec4 expression;
      varying vec4 look;
      varying vec2 coord;
      void main() {
        look = expression;
        coord = (uv - .5) * vec2(2.,1.);
        vec4 point = vec4(position,1.);
        #ifdef USE_INSTANCING
          point = instanceMatrix * point;
        #endif
        gl_Position = projectionMatrix * modelViewMatrix * point;
      }`,
    fragmentShader: `
      varying vec4 look;
      varying vec2 coord;
      void main() {
        vec2 d = coord - look.zw;
        d.x = abs(d.x) - .47;
        float sd;
        if (look.x > 1.5) {
          sd = abs(d.y - .13 + abs(d.x) * .94) - .07;
          sd = max(sd, abs(d.x) - .24);
        } else if (look.x > .5) {
          sd = abs(length(d * vec2(1.16,1.)) - .264) - .061;
        } else {
          sd = (length(d / vec2(.157,.246 * look.y)) - 1.) * .18;
        }
        float aa = clamp(fwidth(sd),.018,.13);
        float light = 1. - smoothstep(-aa,aa,sd);
        vec3 rgb = vec3(.0034,.0048,.009) + vec3(.56,.99,.92) * (light + .33 * exp(-max(sd,0.)*12.));
        if (sd > .18) discard;
        gl_FragColor = vec4(rgb,1.);
        #include <colorspace_fragment>
      }`,
  }));
  const screen = pool(root, geo, mat, 4);
  return { screen, face };
}

export function brikkins(root, floor, width, audio, kit) {
  const matte = finish(), bright = finish(0, true, true);
  const parts = [];
  function batch(geo, material = matte) {
    const stream = pool(root, geo, material, 8);
    parts.push(stream);
    return stream;
  }
  const suit = kit.part('BrikkinBody', true), helmet = kit.part('BrikkinHat', true);
  const body = batch(suit.geometry, suit.material), hat = batch(helmet.geometry, helmet.material);
  const { screen, face } = visors(root);
  parts.push(screen);
  const glove = paint();
  glove.soft(INK, 0, .023, 0, .022, .046, .023);
  glove.oval(HONEY, 0, .051, 0, .032, .034, .032);
  const arms = batch(glove.geometry());
  const rotor = paint();
  rotor.drum(INK, 0, .014, 0, .011, .036, .011);
  for (let j = 0; j < 6; j++) {
    const a = j * Math.PI / 3;
    rotor.oval(j % 2 ? 0xffffff : 0xffdc6d, .052 * Math.cos(a), .034, -.052 * Math.sin(a),
      .105, .018, .041, .25, a);
  }
  const prop = batch(rotor.geometry());
  const target = paint();
  target.drum(HONEY, 0, .036, 0, .008, .154, .008);
  target.box(0xe12d26, .067, .07, 0, .134, .091, .006);
  target.ring(CREAM, .067, .07, .004, .071, .071, .059);
  target.drum(CREAM, .067, .07, .007, .024, .006, .024, Math.PI / 2);
  const flag = batch(target.geometry(), bright);
  const pose = new T.Object3D(), matrix = pose.matrix;
  const size = Math.min(1.25, width / .85);
  const flight = new Float32Array(4);
  let panic = 0, salute = 0;
  return {
    reset() { flight.fill(0); salute = .86; },
    update(dt, t, idle, pulling, eye, scene, seats, age) {
      for (let i = 0; i < parts.length; i++) parts[i].clear();
      panic = pulling ? panic + dt : 0;
      if (age >= BUILD) salute = Math.max(0, salute - dt);
      let invite = idle >= 10 && !pulling;
      for (let i = 0; i < 4; i++) {
        const seat = seats[i], b = scene.blocks[seat.id];
        const phase = t * 3.8 + i * 2.4;
        const scale = rise(b, floor, age);
        let x = b.x + seat.offset, y = b.y + b.hy * (2 * scale - 1), z = b.z;
        if (b.awake) {
          if (!flight[i]) audio.play('whee', i);
          flight[i] += dt;
          const start = seat.rest;
          x = start.x + seat.offset + Math.sin(flight[i] * 5 + i) * .1;
          z = start.z;
          y = start.y + b.hy + flight[i] * .88;
        }
        const up = flight[i], alarm = pulling && !up, wave = invite && !up;
        if (wave) invite = false;
        const k = size * scale * Math.max(0, Math.min(1, (1.65 - up) * 3));
        if (k <= .001) continue;
        const yaw = Math.atan2(eye.x - x, eye.z - z);
        const pitch = Math.atan2(eye.y - y - .124 * k, Math.hypot(eye.x - x, eye.z - z));
        const proud = alarm || up ? 0 : .06 * Math.max(0, Math.sin(phase * .39)) ** 9;
        pose.position.set(x, y + (alarm ? 0 : .007 * Math.abs(Math.sin(phase))), z);
        pose.rotation.set(-pitch * .54 - proud, yaw * .87, wave ? -.29 : up ? .16 * Math.sin(phase) : 0, 'YXZ');
        pose.scale.setScalar(k);
        pose.updateMatrix();
        body.put(0, 0, 0, 1 + proud, 1, 1 + proud, 0xffffff, 0, 0, 0, matrix);
        const hop = alarm ? .045 * Math.sin(Math.min(Math.PI, panic * 10)) / k + .002 * Math.sin(t * 61) : 0;
        hat.put(0, .164 + hop, 0, 1, 1, 1, 0xffffff, 0, 0, alarm ? .048 * Math.sin(t * 62) : 0, matrix);
        const blink = 1 - .92 * Math.max(0, (Math.sin(phase * .51) - .983) / .017);
        face.setXYZW(screen.mesh.count, up ? 2 : alarm ? 1 : 0, blink, yaw * .076, pitch * .14);
        screen.put(0, .124, 0, 1, 1, 1 + proud, 0xffffff, 0, 0, 0, matrix);
        const arm = alarm ? .54 : (wave ? .64 : .94) + .36 * Math.sin(phase * 2);
        const wipe = !alarm && !up && age >= BUILD && salute > .34;
        for (let s = -1; s <= 1; s += 2) {
          const angle = s > 0 || alarm || up ? arm : 2.26;
          if (wipe && s > 0) {
            arms.put(.043, .092, .044, 1, 1, 1, 0xffffff, 0, 0, .65 + Math.sin(salute * 14) * .39, matrix);
          } else arms.put(.045 * s, .076, .002, 1, 1, 1, 0xffffff, 0, 0, -s * angle, matrix);
        }
        if (wave) flag.put(.045 + .051 * Math.sin(arm), .076 + .051 * Math.cos(arm), .01, 1, 1, 1, 0xffffff, 0, 0, -.22 * Math.sin(phase), matrix);
        if (up) {
          const spread = Math.min(1, up * 8);
          prop.put(0, .221, 0, spread, 1, spread, COATS[i], 0, up * 19, 0, matrix);
        }
      }
      face.needsUpdate = true;
      for (let i = 0; i < parts.length; i++) parts[i].flush();
    },
  };
}
