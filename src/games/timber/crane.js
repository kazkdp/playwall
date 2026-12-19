import * as T from 'three';
import { tension } from './tension.js';
import { paint, pool, mesh, gloss, PAT } from './art.js';
import { RADIUS } from './pendulum.js';
import { rope, NODES } from './rope.js';

const BRASS = 0xf6af37, GLEAM = 0xffdc77, IRON = 0x34323f;
const H = Math.PI / 2;

export function crane(root, height, p, mood, glass) {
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
  let bounce = 0, shake = 0, strength = 1;
  return {
    room, quarry,
    recoil(meteor = false) { strength = meteor ? 2 : 1; shake = .12; links3.kick(meteor ? .014 : .008); },
    slack(amount) { links3.kick(amount); },
    // A ratchet notch: a bright pulse runs up the chain from the ball.
    tick(notch) { tickAge = 0; tickPower = .5 + .05 * notch; },
    chain: links3,
    boing() { bounce = .16; },
    update(dt, t, tip) {
      shake = Math.max(0, shake - dt);
      const wobble = strength * shake / .12 * Math.sin((.12 - shake) * 139);
      bounce = Math.max(0, bounce - dt);
      const squash = bounce * Math.cos((.16 - bounce) * 48);
      const jitter = .004 * p.prog * Math.sin(135 * t) + .003 * wobble;
      flash.value = p.flash;
      p.flash *= Math.exp(-14 * dt);
      // A chili sets the ball on fire for two swings.
      const fire = p.mutation === 'gong' && p.phase !== 'held';
      coat.k.value += ((fire ? .55 + .25 * Math.sin(t * 9) : 0) - coat.k.value) * (1 - Math.exp(-10 * dt));
      coat.color.value.setHex(0xff5a10);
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
      // Orient the shackle to the last link as the chain kicks sideways.
      seg.subVectors(links3.pos[NODES - 1], chain.position).normalize();
      if (seg.dot(direction) > .7) {
        direction.lerp(seg, .24).normalize();
        room.quaternion.setFromUnitVectors(up, direction).multiply(spin);
        quarry.quaternion.copy(room.quaternion);
      }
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
        // Overlap adjacent rings so the alternating links stay interlocked.
        linkS.set(1, pitch / .060, 1);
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
