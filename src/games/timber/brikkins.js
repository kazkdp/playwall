import * as T from 'three';
import { pool, windowed } from './art.js';
import { gear } from './gear.js';
import { BUILD, rise } from './blocks.js';

const NAMES = ['Foreman Cog', 'Pip', 'Bramble', 'Tumble'];
const SCALE = [1.09, .90, 1.04, .96];
const RATE = [3.8, 8.3, 2.7, 5.2];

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
        if (look.x < .5) {
          sd = (length(d / vec2(.157,.246 * look.y)) - 1.) * .18;
        } else if (look.x < 1.5) {
          sd = abs(length(d * vec2(1.16,1.)) - .264) - .061;
        } else if (look.x < 2.5) {
          sd = abs(d.y - .13 + abs(d.x) * .94) - .07;
          sd = max(sd, abs(d.x) - .24);
        } else if (look.x < 3.5) {
          sd = max(abs(d.x + .125 - abs(d.y) * .95) - .079, abs(d.y) - .265);
        } else if (look.x < 4.5) {
          vec2 q = abs(d);
          sd = max(min(min(q.x,q.y) - .063, abs(q.x-q.y) - .058), length(q) - .321);
        } else if (look.x < 5.5) {
          sd = length(vec2(max(0.,abs(d.x) - .185), d.y)) - .056;
        } else if (look.x < 6.5) {
          vec2 q = vec2(abs(d.x),d.y);
          sd = min(length(q - vec2(.124,.108)) - .158,
                   max(q.y - .052, (q.x - q.y - .291) * .707));
        } else {
          float radius = length(d), winding = atan(d.y,d.x + .00001) * .033;
          sd = max(abs(mod(radius - winding + .104,.208) - .104) - .052, radius - .325);
        }
        float aa = clamp(fwidth(sd),.018,.13);
        float light = 1. - smoothstep(-aa,aa,sd);
        vec3 hue = abs(look.x - 6.) < .5 ? vec3(1.,.25,.39) : abs(look.x - 4.) < .5 ? vec3(1.,.87,.29) : vec3(.56,.99,.92);
        vec3 rgb = vec3(.0034,.0048,.009) + hue * (light + .33 * exp(-max(sd,0.)*12.));
        if (sd > .18) discard;
        gl_FragColor = vec4(rgb,1.);
        #include <colorspace_fragment>
      }`,
  }));
  const screen = pool(root, geo, mat, 4);
  return { screen, face };
}

export function brikkins(root, floor, width, audio, kit, mood) {
  const suit = kit.part('BrikkinBody', true), helmet = kit.part('BrikkinHat', true);
  const body = pool(root, suit.geometry, suit.material, 4), hat = pool(root, helmet.geometry, helmet.material, 4);
  const { screen, face } = visors(root);
  const props = gear(root, mood), pose = new T.Object3D(), matrix = pose.matrix;
  const size = Math.min(1.25, width / .85);
  const workers = NAMES.map((name, i) => ({
    name, wrench: i === 0, mode: 0, flight: 0, flip: 0, inspecting: false, flag: false,
    visible: false, lampX: 0, lampY: 0, lampZ: 0,
  }));
  let building = false, inspection = 0, awe = 0, flinch = 0, giggle = 0, cheer = 0;
  let pulling = false, spin = 0, chorus = false;

  function react(event) {
    if (event === 'nudge' || event === 'dial') {
      flinch = .30;
      giggle = event === 'nudge' ? .90 : 0;
      awe = 0;
    } else if (event === 'cheer') {
      cheer = .86;
      chorus = true;
    } else if (event === 'ooh' || event === 'charge') {
      if (event === 'ooh') awe = 2.2;
      audio.play('ooh');
    } else if (event === 'spin' || event === 'boing') spin = .5;
  }

  return {
    workers, react,
    reset() {
      for (let i = 0; i < 4; i++) workers[i].flight = 0;
      building = true;
      pulling = chorus = false;
      inspection = flinch = giggle = cheer = spin = 0;
    },
    update(dt, t, idle, p, eye, scene, seats, age, encore = -1) {
      body.clear(); hat.clear(); screen.clear(); props.clear();
      suit.material.color.setHex(0xffffff).lerp(mood.rock, .65);
      helmet.material.color.copy(suit.material.color);
      const pull = p.tension > .035, active = p.phase === 'held' || p.phase === 'out';
      if (pull && !pulling) {
        flinch = .3;
        audio.play('gasp');
      }
      pulling = pull;
      if (building && age >= BUILD) {
        building = false;
        if (!active) {
          inspection = .95;
          audio.play('whistle');
        }
      }
      if (active) inspection = giggle = 0;
      if (p.phase === 'held' || (p.phase === 'out' && !cheer)) awe = 0;
      if (giggle > 0 && flinch > 0 && flinch <= dt) audio.play('giggle');
      const alarm = pull || flinch > 0, charge = p.overcharged;
      const laughing = giggle > 0 && !alarm;
      for (let i = 0; i < 4; i++) {
        const w = workers[i], seat = seats[i], b = scene.blocks[seat.id];
        const scale = rise(b, floor, age);
        let x = b.x + seat.offset, y = b.y + b.hy * (2 * scale - 1), z = b.z;
        if (encore >= 0) {
          // Bring even long-departed fliers back into the proscenium.
          w.flight = .25 + encore * .34;
          x = (i - 1.5) * Math.min(.32, width * .206);
          y = floor + .68 + .064 * Math.sin(8 * encore + i * 1.65);
          z = -1.17 - .11 * Math.abs(i - 1.5);
        } else if (b.awake) {
          if (!w.flight) audio.play('whee', i);
          w.flight += dt;
          const start = seat.rest;
          x = start.x + seat.offset + Math.sin(w.flight * 5 + i) * .1;
          z = start.z;
          y = start.y + b.hy + w.flight * .88;
        }
        const up = w.flight, salute = w.inspecting = inspection > 0 && !up;
        const resting = !up && !building && !salute && !active && !alarm && !giggle && !awe && !cheer;
        const peek = resting && i === 1 && eye.z < .80;
        const doze = resting && i === 2 && idle >= 5.5;
        const turn = (idle + 2.8) % 6.4;
        const flip = w.flip = resting && i === 3 && turn < .75 ? turn / .75 : 0;
        const flag = w.flag = resting && i === 3 && idle >= 9;
        const dizzy = i === 3 && (up || spin > 0);
        w.mode = encore >= 0 ? 6 : dizzy ? 7 : up && (!cheer || up < .15) ? 2 : cheer ? 6 :
          charge ? ((Math.floor(t * 5) + i) % 2 ? 4 : 1) :
          pull && i === 0 ? 3 : awe || peek ? 4 : alarm ? 1 : laughing ? 2 :
          doze ? 5 : building && i === 0 ? 3 : flip ? 2 : 0;

        const k = size * SCALE[i] * scale * Math.max(0, Math.min(1, (1.65 - up) * 3));
        w.visible = k > .001;
        if (!w.visible) continue;
        const yaw = Math.atan2(eye.x - x, eye.z - z);
        const pitch = Math.atan2(eye.y - y - .124 * k, Math.hypot(eye.x - x, eye.z - z));
        const phase = t * RATE[i] + i * 2.4;
        const proud = salute ? .085 * Math.sin(inspection * 3.3) :
          resting && i === 0 ? .09 * Math.max(0, Math.sin(phase * .39)) ** 7 : 0;
        const bob = alarm || up ? 0 : doze ? .004 * (1 + Math.cos(t * 2.1)) :
          (peek || cheer ? .022 : i === 1 ? .013 : .007) * Math.abs(Math.sin(phase));
        const tilt = doze ? .27 + .09 * Math.sin(t * 2.1) : awe ? -.47 : peek ? .25 : -pitch * .54 - proud;
        // Rotate about the waist while following a parabolic jump.
        const a = flip * Math.PI * 2, dz = -.096 * k * Math.sin(a);
        pose.position.set(x + dz * Math.sin(yaw), y + bob + .096 * k * (1 - Math.cos(a)) +
          .92 * flip * (1 - flip), z + dz * Math.cos(yaw));
        pose.rotation.set(tilt + a, yaw * .87, flag ? -.25 : up ? .16 * Math.sin(phase) : 0, 'YXZ');
        const wide = i === 2 ? 1.07 * k : k;
        pose.scale.set(wide, k, wide);
        pose.updateMatrix();
        body.put(0, 0, 0, 1 + proud, 1, 1 + proud, 0xffffff, 0, 0, 0, matrix);
        const hop = .044 * Math.sin(flinch * Math.PI / .30) + (charge ? .006 * Math.sin(t * 65) : 0);
        hat.put(0, .164 + hop, 0, 1, 1, 1, 0xffffff, 0, 0, charge ? .09 * Math.sin(t * 62) : 0, matrix);
        const e = matrix.elements, bezel = .191 + hop;
        w.lampX = e[12] + bezel * e[4] + .063 * e[8];
        w.lampY = e[13] + bezel * e[5] + .063 * e[9];
        w.lampZ = e[14] + bezel * e[6] + .063 * e[10];
        const blink = 1 - .92 * Math.max(0, (Math.sin(phase * .51) - .983) / .017);
        face.setXYZW(screen.mesh.count, w.mode, blink, yaw * .076, pitch * .14);
        screen.put(0, .124, 0, 1, 1, 1 + proud, 0xffffff, 0, 0, 0, matrix);

        const wipe = salute && inspection > .46;
        const wave = charge ? .69 + .46 * Math.sin(t * 32 + i) : alarm ? .54 :
          doze ? 2.56 : (flag || salute ? .55 : .94) + .36 * Math.sin(phase * 2);
        const both = peek || alarm || up || laughing || salute || cheer || flip || doze;
        const left = wipe ? .65 + Math.sin(inspection * 14) * .39 : both ? wave : 2.26;
        props.wear(i, matrix, left, salute && !i ? .28 : wave, wipe, flag, up, phase);
      }
      // Let the launch yelps start before the squad sings over them.
      if (chorus && cheer <= .69) { audio.play('cheer'); chorus = false; }
      inspection = Math.max(0, inspection - dt);
      flinch = Math.max(0, flinch - dt);
      giggle = Math.max(0, giggle - dt);
      awe = Math.max(0, awe - dt);
      cheer = Math.max(0, cheer - dt);
      spin = Math.max(0, spin - dt);
      face.needsUpdate = true;
      body.flush(); hat.flush(); screen.flush();
    },
  };
}
