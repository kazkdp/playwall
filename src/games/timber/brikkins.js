import * as T from 'three';
import { paint, finish, pool } from './art.js';
import { rise } from './blocks.js';

const INK = 0x17263b, HONEY = 0xffbd37, CREAM = 0xfff7be;
const COATS = [0x21b5ad, 0xf45642, 0x637adc, 0xef5795];

export function brikkins(root, floor, width, audio) {
  const matte = finish(), gold = finish(.49), bright = finish(0, true, true);
  const parts = [];
  function batch(art, material = matte) {
    const stream = pool(root, art.geometry(), material, 8);
    parts.push(stream);
    return stream;
  }
  const doll = paint();
  doll.soft(INK, 0, .036, 0, .058, .052, .05);
  doll.soft(0xc57033, 0, .082, 0, .081, .065, .067);
  doll.oval(INK, 0, .086, .018, .086, .057, .057);
  for (const s of [-1, 1]) {
    doll.soft(INK, s * .02, .009, .006, .031, .018, .042);
    doll.drum(HONEY, s * .041, .083, 0, .021, .012, .021, 0, 0, Math.PI / 2);
  }
  const body = batch(doll);
  const jacket = paint();
  jacket.soft(0xffffff, 0, .043, 0, .064, .039, .057);
  const coat = batch(jacket);
  const helmet = paint();
  helmet.oval(HONEY, 0, .115, 0, .092, .063, .085);
  helmet.drum(0xfba62a, 0, .108, .006, .102, .01, .102);
  helmet.soft(0xffde72, 0, .134, 0, .015, .032, .065);
  const hat = batch(helmet, gold);
  const e = paint();
  e.oval(CREAM, 0, 0, 0, 1, 1, 1);
  const eyes = batch(e, bright);
  const pupil = paint();
  pupil.oval(INK, 0, 0, 0, 1, 1, 1);
  const pupils = batch(pupil);
  const glove = paint();
  glove.soft(INK, 0, .016, 0, .016, .033, .017);
  glove.oval(HONEY, 0, .036, 0, .023, .025, .023);
  const arms = batch(glove);
  const rotor = paint();
  rotor.drum(INK, 0, .012, 0, .008, .032, .008);
  for (let j = 0; j < 6; j++) {
    const a = j * Math.PI / 3;
    rotor.oval(j % 2 ? 0xffffff : 0xffdc6d, .046 * Math.cos(a), .03, -.046 * Math.sin(a),
      .087, .013, .037, .25, a);
  }
  const prop = batch(rotor);
  const target = paint();
  target.drum(HONEY, 0, .026, 0, .006, .106, .006);
  target.box(0xe12d26, .047, .047, 0, .094, .061, .005);
  target.ring(CREAM, .047, .047, .003, .047, .047, .04);
  target.drum(CREAM, .047, .047, .005, .012, .006, .012, Math.PI / 2);
  const flag = batch(target);
  const pose = new T.Object3D(), matrix = pose.matrix;
  const size = Math.min(1, width / .97);
  const flight = new Float32Array(4);
  let panic = 0;
  return {
    reset() { flight.fill(0); },
    update(dt, t, idle, pulling, eye, scene, seats, age) {
      for (let i = 0; i < parts.length; i++) parts[i].clear();
      panic = pulling ? panic + dt : 0;
      let invite = idle >= 12 && !pulling;
      for (let i = 0; i < 4; i++) {
        const seat = seats[i], b = scene.blocks[seat.id];
        const phase = t * 3.8 + i * 2.4;
        let x = b.x + seat.offset, y = b.y + b.hy, z = b.z;
        if (b.awake) {
          if (!flight[i]) audio.play('whee', i);
          flight[i] += dt;
          // Leave the perch at its original coordinates even if it tumbles.
          const start = seats[i].rest;
          x = start.x + seat.offset + Math.sin(flight[i] * 5 + i) * .1;
          z = start.z;
          y = start.y + b.hy + flight[i] * .88;
        }
        const up = flight[i], alarm = pulling && !up, wave = invite && !up;
        if (wave) invite = false;
        const k = size * rise(b, floor, age) * Math.max(0, Math.min(1, (1.65 - up) * 3));
        if (k <= .001) continue;
        const yaw = Math.atan2(eye.x - x, eye.z - z);
        const pitch = Math.atan2(eye.y - y - .08, Math.hypot(eye.x - x, eye.z - z));
        pose.position.set(x, y + (alarm ? 0 : .006 * Math.abs(Math.sin(phase))), z);
        pose.rotation.set(-pitch * .54, yaw, wave ? -.29 : up ? .16 * Math.sin(phase) : 0, 'YXZ');
        pose.scale.setScalar(k);
        pose.updateMatrix();
        body.put(0, 0, 0, 1, 1, 1, 0xffffff, 0, 0, 0, matrix);
        coat.put(0, 0, 0, 1, 1, 1, COATS[i], 0, 0, 0, matrix);
        const hop = alarm ? .034 * Math.sin(Math.min(Math.PI, panic * 10)) : 0;
        hat.put(0, hop, 0, 1, 1, 1, 0xffffff, 0, 0, 0, matrix);
        const blink = Math.sin(phase * .51) > .992;
        const arm = alarm ? .54 : (wave ? .64 : .94) + .36 * Math.sin(phase * 2);
        for (let s = -1; s <= 1; s += 2) {
          const eyeH = alarm ? .023 : blink ? .003 : .015;
          eyes.put(s * .015, .084, .044, alarm ? .019 : .012, eyeH, .007, 0xffffff, 0, 0, 0, matrix);
          if (alarm || !blink) pupils.put(s * .015, .084 + pitch * .008, .048, .006, .008, .003, 0xffffff, 0, 0, 0, matrix);
          arms.put(.032 * s, .051, 0, 1, 1, 1, 0xffffff, 0, 0, -s * (s > 0 || alarm || up ? arm : 2.26), matrix);
        }
        if (wave) flag.put(.032 + .036 * Math.sin(arm), .051 + .036 * Math.cos(arm), 0, 1, 1, 1, 0xffffff, 0, 0, -.22 * Math.sin(phase), matrix);
        if (up) {
          const spread = Math.min(1, up * 8);
          prop.put(0, .145, 0, spread, 1, spread, COATS[i], 0, up * 19, 0, matrix);
        }
      }
      for (let i = 0; i < parts.length; i++) parts[i].flush();
    },
  };
}
