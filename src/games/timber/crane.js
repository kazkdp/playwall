import * as T from 'three';
import { tension } from './tension.js';
import { paint, pool, mesh, gloss, PAT } from './art.js';
import { trophies } from './charms.js';
import { CHARMS } from './progress.js';
import { RADIUS } from './pendulum.js';
import { rope, NODES } from './rope.js';

const BRASS = 0xf6af37, GLEAM = 0xffdc77, IRON = 0x34323f, CANDY = 0xff5fa8;
const H = Math.PI / 2;

// Escutcheons are bolted to the outer wall edges, outside the portal. A
// forged cantilever reaches inboard to the exact bell and dial hit zones.
function sconce(art, edge, target, lift) {
  const { x, y, z } = target, side = Math.sign(edge);
  art.state.pattern = PAT.iron;
  art.soft(IRON, edge, y + .02, .011, .05, .23, .02);
  art.state.pattern = PAT.gold;
  for (const s of [-1, 1]) art.drum(GLEAM, edge, y + .02 + s * .085, .024, .014, .01, .014, H);
  art.soft(BRASS, edge, y + .02, .023, .03, .16, .008);
  art.state.pattern = PAT.iron;
  const arm = new T.CatmullRomCurve3([
    new T.Vector3(edge, y + .06, .02), new T.Vector3(edge, y + lift, .09),
    new T.Vector3(edge + (x - edge) * .45, y + lift + .04, z * .75),
    new T.Vector3(x + side * .02, y + lift, z), new T.Vector3(x, y + lift - .03, z),
  ]);
  art.add(new T.TubeGeometry(arm, 32, .009, 8), IRON, 0, 0, 0);
  // A diagonal strut braces the arm back to the plate.
  const strut = new T.CatmullRomCurve3([
    new T.Vector3(edge, y - .06, .02), new T.Vector3(edge + (x - edge) * .25, y + .02, z * .4),
    new T.Vector3(edge + (x - edge) * .45, y + lift + .03, z * .75),
  ]);
  art.add(new T.TubeGeometry(strut, 16, .006, 6), IRON, 0, 0, 0);
  art.state.pattern = PAT.gold;
  art.oval(BRASS, x, y + lift - .03, z, .022, .022, .022);
}

function bell(art, b) {
  art.state.part = 2;
  art.state.pattern = PAT.gold;
  const profile = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    profile.push(new T.Vector2(.018 + .056 * t ** 1.6 + .012 * Math.sin(t * Math.PI), .1 - .14 * t));
  }
  profile.push(new T.Vector2(.086, -.045), new T.Vector2(.07, -.042));
  art.add(new T.LatheGeometry(profile, 20), BRASS, b.x, b.y + .02, b.z);
  art.add(new T.TorusGeometry(.012, .004, 6, 12), IRON, b.x, b.y + .125, b.z);
  art.state.pattern = PAT.plain;
  art.oval(CANDY, b.x, b.y - .035, b.z, .03, .03, .03);
  art.state.part = 0;
}

function sundial(art, d) {
  art.state.part = 1;
  art.state.pattern = PAT.gold;
  art.add(new T.TorusGeometry(.078, .011, 8, 32), BRASS, d.x, d.y, d.z);
  art.state.pattern = PAT.plain;
  // Sun face forward, moon face back: the medallion flips like a coin.
  art.drum(0x4fb8ff, d.x, d.y, d.z + .004, .15, .006, .15, H);
  art.drum(0x2a1a66, d.x, d.y, d.z - .004, .15, .006, .15, H);
  art.oval(0xffd84a, d.x, d.y, d.z + .01, .06, .06, .02);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    art.add(new T.ConeGeometry(.008, .022, 4), 0xffb02e, d.x + .045 * Math.cos(a), d.y + .045 * Math.sin(a),
      d.z + .01, 1, 1, 1, 0, 0, a - H);
  }
  const moon = new T.Shape();
  moon.moveTo(-.015, .035);
  moon.bezierCurveTo(.045, .035, .045, -.035, -.015, -.035);
  moon.bezierCurveTo(.015, -.02, .015, .02, -.015, .035);
  art.add(new T.ExtrudeGeometry(moon, { depth: .004, bevelEnabled: false }), 0xfff6c8,
    d.x, d.y, d.z - .012, 1, 1, 1, 0, Math.PI, 0);
  art.state.part = 0;
}

export function crane(root, width, height, p, bell0, dial, mood, progress, glass) {
  const art = paint();
  const edge = width * .5 + .015;
  sconce(art, edge, bell0, .13);
  sconce(art, -edge, dial, .13);
  bell(art, bell0);
  sundial(art, dial);
  const rackY = dial.y + .131;
  art.state.pattern = PAT.iron;
  art.soft(IRON, dial.x, rackY, .2, .19, .045, .028);
  art.state.pattern = PAT.gold;
  for (let i = 0; i < 6; i++) art.drum(BRASS, dial.x + (i - 2.5) * .026, rackY, .216, .02, .008, .02, H);
  const rack = trophies(art, width, height, progress.charms);
  const turn = new T.Vector2(1, 0), swing = { value: 0 };
  const hardware = mesh(root, art.geometry(), gloss(mood, glass, { recessed: false, hardware: {
    uTurn: { value: turn }, uSwing: swing, uDialAt: { value: dial.clone() },
    uBellAt: { value: new T.Vector3(bell0.x, bell0.y + .125, bell0.z) }, uMedals: { value: rack.medals },
  } }));
  hardware.name = 'WallHardware';
  hardware.frustumCulled = false;

  // The hammered gold ball: one geometry, a room half and a recessed half.
  const ballArt = paint();
  ballArt.state.pattern = PAT.gold;
  ballArt.add(new T.IcosahedronGeometry(RADIUS, 4), BRASS, 0, 0, 0);
  ballArt.state.pattern = PAT.iron;
  ballArt.add(new T.TorusGeometry(RADIUS * 1.005, .011, 8, 40), IRON, 0, 0, 0, 1, 1, 1, H);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    ballArt.oval(GLEAM, RADIUS * Math.cos(a), 0, RADIUS * Math.sin(a), .016, .016, .016);
  }
  ballArt.add(new T.CylinderGeometry(.03, .045, .04, 12), IRON, 0, RADIUS - .005, 0);
  ballArt.add(new T.TorusGeometry(.022, .008, 6, 14), IRON, 0, RADIUS + .035, 0);
  const ballGeo = ballArt.geometry();
  const flash = { value: 0 }, coat = { color: { value: new T.Color(0) }, k: { value: 0 } };
  const room = mesh(root, ballGeo, gloss(mood, glass, { recessed: false, clipSide: 'near', flash, coat }));
  const quarry = mesh(root, ballGeo, gloss(mood, glass, { clipSide: 'far', flash, coat }));
  room.name = 'WreckingBall'; quarry.name = 'WreckingBallRecessed';
  room.frustumCulled = quarry.frustumCulled = false;
  const rim = height * .5 - .004;
  const sheath = tension(root, glass, rim, flash);

  const linkGeo = new T.TorusGeometry(.016, .0046, 6, 16).scale(1, 2.32, 1);
  const links = 36;
  const near = pool(root, linkGeo, gloss(mood, glass, { recessed: false, clipSide: 'rim', rim, vertexColors: false }), links);
  const far = pool(root, linkGeo.clone(), gloss(mood, glass, { clipSide: 'far', vertexColors: false }), links);
  near.mesh.name = far.mesh.name = 'SkyChain';
  const up = new T.Vector3(0, 1, 0), direction = new T.Vector3();
  const chain = new T.Object3D(), spin = new T.Quaternion();
  const links3 = rope(), pivot = new T.Vector3(p.pivotX, p.pivotY, p.pivotZ);
  const seg = new T.Vector3(), at = new T.Vector3(), turn90 = new T.Quaternion().setFromAxisAngle(up, H);
  const linkQ = new T.Quaternion(), linkM = new T.Matrix4(), linkS = new T.Vector3(1, 1, 1);
  const iron = new T.Color(0x6a6878), warm = new T.Color(0xffb347), glint = new T.Color(0xfff3c4), tint = new T.Color();
  let tickAge = 1, tickPower = 0;
  const COATS = { slime: 0xff4fd8, gong: 0xff5a10, crystal: 0xd8ff2a };
  let bounce = 0, pulse = 0, shake = 0, strength = 1, ring = 0, clears = 0;
  let last = mood.index, start = 0, end = 0, angle = 0, age = 1;
  return {
    hardware, room, quarry,
    unlock: rack.unlock,
    clear() { clears++; pulse = .68; },
    recoil(meteor = false) { strength = meteor ? 2 : 1; shake = .12; links3.kick(meteor ? .014 : .008); },
    slack(amount) { links3.kick(amount); },
    // A ratchet notch: a bright pulse runs up the chain from the ball.
    tick(notch) { tickAge = 0; tickPower = .5 + .05 * notch; },
    chain: links3,
    ring() { ring = .72; },
    boing() { bounce = .16; },
    update(dt, t, lights, tip) {
      // Medallion flip on a dial change, bell swing on a ring.
      if (mood.index !== last) {
        start = angle;
        end += last === 3 || mood.index === 3 ? Math.PI * 3 : Math.PI * 2;
        last = mood.index;
        age = 0;
      }
      if (age < 1) {
        age = Math.min(1, age + dt / .52);
        angle = end + (start - end) * (1 - age) ** 3 + .11 * Math.sin(19 * age) * (1 - age);
        turn.set(Math.cos(angle), Math.sin(angle));
      }
      rack.tick(dt);
      pulse = Math.max(0, pulse - dt);
      ring = Math.max(0, ring - dt);
      shake = Math.max(0, shake - dt);
      const wobble = strength * shake / .12 * Math.sin((.12 - shake) * 139);
      hardware.position.set(.003 * wobble, 0, .004 * wobble);
      swing.value = .49 * ring * Math.sin((.72 - ring) * 31) + .07 * wobble;
      const count = clears ? (clears - 1) % 6 + 1 : 0;
      const pop = 1 + pulse * Math.abs(Math.sin(pulse * 15));
      for (let i = 0; i < count; i++) {
        const r = .019 * pop;
        lights.put(dial.x + (i - 2.5) * .026, rackY, .224, r, r, r, pulse > .2 ? 0xfff7b3 : 0xff5fa8);
      }

      bounce = Math.max(0, bounce - dt);
      const squash = bounce * Math.cos((.16 - bounce) * 48);
      const jitter = .004 * p.prog * Math.sin(135 * t);
      flash.value = p.flash;
      p.flash *= Math.exp(-14 * dt);
      const power = p.mutation && p.phase !== 'held' ? COATS[p.mutation] ?? 0 : 0;
      coat.k.value += ((power ? .55 + .25 * Math.sin(t * 9) : 0) +
        (progress.charms & CHARMS.citadel ? .12 : 0) - coat.k.value) * (1 - Math.exp(-10 * dt));
      if (power) coat.color.value.setHex(power);
      else if (progress.charms & CHARMS.citadel) coat.color.value.setHex(0xff9ee0);
      if (p.mutation === 'slime') coat.color.value.setHSL((t * .6) % 1, 1, .6);
      room.visible = p.z > -.23;
      quarry.visible = p.z < .23;
      room.position.set(p.x + jitter, p.y - p.weightDip, p.z);
      direction.set(p.pivotX, p.pivotY, p.pivotZ).sub(room.position);
      const length = direction.length(), shackle = .146 * (1 - squash);
      direction.normalize();
      chain.quaternion.setFromUnitVectors(up, direction);
      chain.position.copy(room.position).addScaledVector(direction, shackle);
      chain.updateMatrix();
      tip.copy(chain.position);
      room.quaternion.copy(chain.quaternion).multiply(spin.setFromAxisAngle(up, p.spin));
      room.scale.set(1 + squash, 1 - squash, 1 + squash);
      quarry.position.copy(room.position);
      quarry.quaternion.copy(room.quaternion);
      quarry.scale.copy(room.scale);
      sheath(p, t, chain.position, direction, length - shackle);
      near.clear(); far.clear();
      // Lay the links along the verlet rope, shackle end first.
      links3.update(dt, pivot, chain.position);
      tickAge += dt;
      const total = links3.length(), pitch = total / links, held = p.phase === 'held' ? p.prog : 0;
      let node = NODES, walked = 0, segLen = 0;
      for (let i = 0; i < links; i++) {
        const d = (i + .5) * pitch;
        while (node > 0) {
          segLen = links3.pos[node].distanceTo(links3.pos[node - 1]);
          if (walked + segLen >= d || node === 1) break;
          walked += segLen;
          node--;
        }
        const u = segLen > 1e-6 ? Math.min(1, (d - walked) / segLen) : 0;
        at.lerpVectors(links3.pos[node], links3.pos[node - 1], u);
        seg.subVectors(links3.pos[node - 1], links3.pos[node]);
        if (seg.lengthSq() < 1e-12) seg.copy(direction); else seg.normalize();
        linkQ.setFromUnitVectors(up, seg);
        if (i % 2) linkQ.multiply(turn90);
        linkS.set(1, pitch / .078, 1);
        linkM.compose(at, linkQ, linkS);
        // Loaded links warm towards brass; ratchet pulses travel upwards.
        const wave = tickAge < .5 ? tickPower * (1 - 2 * tickAge) * Math.exp(-((d - tickAge * 7) ** 2) / .03) : 0;
        tint.copy(iron).lerp(warm, .55 * held * held).lerp(glint, Math.min(1, wave));
        if (at.z > -.06) near.putMatrix(linkM, tint, PAT.iron);
        if (at.z < .06) far.putMatrix(linkM, tint, PAT.iron);
      }
      near.flush(); far.flush();
    },
  };
}
