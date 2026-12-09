// Beach Catch: the beach companion. A little robot pal built from six static, unrigged GLB parts
// (torso, head, two mitten hands, two feet) floating in clean transform pivots, Rayman-style:
//   companionRoot -> body -> torsoPivot, headPivot, leftHandPivot, rightHandPivot,
//                            leftFootPivot, rightFootPivot
// Everything is procedural animation: cartoon strides, lean into the run, volume-preserving
// squash and stretch, and gesture poses for the hands (catch, scoop, overhead set, slap, wave,
// beckon, clap, lob, dive, sit). The face is a procedural visor screen (visorShader.js).
// The game (game.js) decides WHAT the companion does; this file only makes it look alive.
// Companion-local frame: +z faces the player, y up from the sand. Nothing allocates per frame.
import { Group, Mesh, SphereGeometry, Vector3, Quaternion, Matrix4, MathUtils } from '@iwsdk/core';
import { litMaterial } from './environment.js';
import { createVisor } from './visorShader.js';

// Round 3 (Kas 2026-12-09): 30% smaller (root scale 0.7), turns to face the ball for the last
// moment before a catch or hit (faceLock) even while side-stepping, and has a volley kick, a
// header and keepy-ups. Contact points (footPoint, headPoint) feed the game's ball magnet.
export const SCALE = 0.7;
// rest layout (m, before SCALE)
const FOOT_Y = 0.056, FOOT_X = 0.095;
const TORSO_Y = 0.39, HEAD_Y = 0.81;
const RUN_MAX = 3.1, ACCEL = 10;
const UP = new Vector3(0, 1, 0);

// Hand poses in body space (before SCALE), for the +x hand. Ball-holding poses sit the hands
// at the ball's sides: x = BALL_R / SCALE + a little (the -x hand mirrors x): position, the way the
// fingers point (the mitten's +Y) and the way the palm faces (its +Z). Kas 2026-12-09: fingers
// hang DOWN at rest.
const POSES = {
  rest:    { p: [0.27, 0.37, 0.04], f: [0.15, -1, 0.1], n: [-1, 0, 0] },
  hold:    { p: [0.23, 0.43, 0.3], f: [0, -0.35, 1], n: [-1, 0, 0] },      // hugging the ball's sides
  present: { p: [0.22, 0.52, 0.36], f: [-0.2, 0.1, 1], n: [-0.6, 1, 0] },    // ball held out on the palms
  low:     { p: [0.22, 0.13, 0.34], f: [0, -0.2, 1], n: [-0.3, 1, 0] },      // scoop: palms up, fingers forward
  high:    { p: [0.22, 1.1, 0.1], f: [0, 1, 0.15], n: [-0.2, 0.2, 1] },      // overhead set: palms to the ball
  beckon:  { p: [0.22, 0.58, 0.26], f: [0, 0.2, 1], n: [0, 1, 0] },
  clap:    { p: [0.06, 0.68, 0.27], f: [0, 1, 0.3], n: [-1, 0, 0] },
  cheer:   { p: [0.3, 1.05, 0.02], f: [0.4, 1, 0], n: [0, 0, 1] },
  dive:    { p: [0.22, 1.1, 0.12], f: [0, 1, 0.2], n: [0, -0.2, 1] },       // arms stretched out ahead
  sit:     { p: [0.26, 0.2, 0.12], f: [0, -0.3, 1], n: [0, -1, 0] },        // resting on the knees
  wave:    { p: [0.32, 0.98, 0.08], f: [0, 1, 0], n: [0, 0, 1] },
  slap:    { p: [0.36, 0.62, 0.05], f: [0.15, 1, 0.1], n: [0, 0.1, 1] },
  bump:    { p: [0.07, 0.4, 0.2], f: [0, -0.15, 1], n: [-0.3, 1, 0] },      // forearm bump: palms up, together
  push:    { p: [0.09, 0.7, 0.2], f: [0, 1, 0.15], n: [0, 0, 1] },          // two-hand push: palms forward
};
const _f = new Vector3(), _n = new Vector3(), _x = new Vector3(), _m = new Matrix4();
// orientation from finger and palm directions; s mirrors x for the -x hand
function handQuat(q, f, n, s, wiggle = 0) {
  _f.set(f[0] * s + wiggle, f[1], f[2]).normalize();
  _n.set(n[0] * s, n[1], n[2]);
  _n.addScaledVector(_f, -_n.dot(_f)).normalize();
  _x.crossVectors(_f, _n);
  return q.setFromRotationMatrix(_m.makeBasis(_x, _f, _n));
}

export function createCompanion({ light, parts, sandHeight, sandY }) {
  const root = new Group();
  root.scale.setScalar(SCALE);
  const body = new Group();
  root.add(body);
  const mats = [], own = [];
  const mat = (map, tint) => { const m = litMaterial(light, map, tint); mats.push(m); own.push(m); return m; };
  const mesh = (part, fallbackR, tint) => {
    if (part?.geometry) return new Mesh(part.geometry, mat(part.map, 0xffffff));
    const g = new SphereGeometry(fallbackR, 16, 12); own.push(g);
    return new Mesh(g, mat(null, tint));
  };

  const torsoPivot = new Group(); torsoPivot.position.y = TORSO_Y; body.add(torsoPivot);
  torsoPivot.add(mesh(parts?.torso, 0.2, 0xf2e6cf));
  const headPivot = new Group(); headPivot.position.y = HEAD_Y; body.add(headPivot);
  const headMesh = mesh(parts?.head, 0.2, 0xf2e6cf);
  headPivot.add(headMesh);
  const visor = createVisor(parts?.head ? headMesh : null);
  headPivot.add(visor.mesh);
  // +x hand (the companion's left as it faces you) is the mirrored mitten
  const hands = [-1, 1].map(s => {
    const pivot = new Group();
    const m = mesh(parts?.hand, 0.08, 0xff7a45);
    if (s > 0) m.scale.x = -1;
    pivot.add(m); body.add(pivot);
    pivot.position.set(s * POSES.rest.p[0], POSES.rest.p[1], POSES.rest.p[2]);
    return { s, pivot };
  });
  const feet = [-1, 1].map(s => {
    const pivot = new Group();
    pivot.add(mesh(parts?.foot, 0.06, 0x2bb3b8));
    body.add(pivot);
    pivot.position.set(s * FOOT_X, FOOT_Y, 0);
    return { s, pivot };
  });
  const [rightHand, leftHand] = hands; // right = -x side (unmirrored mitten), left = +x side
  const [rightFoot, leftFoot] = feet;

  // ---- state ----
  const pos = new Vector3(0, 0, -2.4);   // x, (unused), z on the sand
  const vel = new Vector3();
  const target = new Vector3(0, 0, -2.4);
  let runSpeed = RUN_MAX, arrived = true, dash = false;
  let yaw = 0, spin = 0, spinV = 0;
  let stride = 0, strideAmp = 0;
  let squash = 0, squashV = 0;
  let hop = 0, hopV = 0;
  let lean = 0, extraLean = 0, sink = 0, sinkT = 0, roll = 0;
  let headTilt = 0, headTiltT = 0;
  let gesture = null, gT = 0, gDur = 0;  // timed gesture
  let pose = 'rest';
  let holding = false;
  let faceLock = false, slapY = 0.62, facePt = null;
  const look = new Vector3(0, 1.4, 1.4); // world-ish (wall-local) point to look at
  const tmpV = new Vector3(), tmpQ = new Quaternion();
  const out = new Vector3();

  function place() {
    root.position.set(pos.x, sandY + sandHeight(pos.x, pos.z), pos.z);
  }
  place();

  function setPose(name) { pose = POSES[name] ? name : 'rest'; }

  const api = {
    root, visor, materials: mats,
    get x() { return pos.x; }, get z() { return pos.z; },
    get speed() { return Math.hypot(vel.x, vel.z); },
    get arrived() { return arrived; },
    get gesture() { return gesture; },
    set holding(v) { holding = v; },
    get holding() { return holding; },
    set faceLock(v) { faceLock = v; },
    // who he squares up to for a catch or hit, and faces while backpedalling (the player's eye)
    set facePoint(p) { facePt = p; },
    // height of the slapping palm above the sand (m, world): matched to the incoming ball
    set slapAt(h) { slapY = Math.max(0.3, Math.min(1.15, h / SCALE)); },
    teleport(x, z) { pos.set(x, 0, z); target.set(x, 0, z); vel.set(0, 0, 0); arrived = true; place(); },
    runTo(x, z, speed = RUN_MAX, burst = false) { target.set(x, 0, z); runSpeed = speed; arrived = false; dash = burst; },
    // how long a run to (x, z) takes from here (accelerate, cruise, arrive softly)
    runTime(x, z, speed = RUN_MAX) { const d = Math.hypot(x - pos.x, z - pos.z); return d < 0.03 ? 0 : d / speed + speed / ACCEL * 0.5 + 0.22; },
    stop() { target.copy(pos); },
    lookAt(p) { look.set(p.x, p.y, p.z); },
    pose: setPose,
    // gestures: wave, bounce, windup, lob, slap, kick, header, juggle, dive, getup, twirl, clap, cheer, beckon, sit,
    // flail, phew, dance, wiggle, stretch, lookaround, whoa, trip, bump, slump, shrug, facepalm, sob
    play(name, dur) { gesture = name; gT = 0; gDur = dur; if (name === 'twirl') { spinV = Math.PI * 2 / dur; } },
    squish(k = 0.25) { squashV -= k * 6; },
    jump(v = 2.6) { if (hop <= 0.001) hopV = v; },
    tilt(a) { headTiltT = a; },
    // where a held ball sits (wall-local), between the hands
    // (the companion's parent is the cove root, which sits in wall-local space)
    ballPoint(o = out) {
      leftHand.pivot.getWorldPosition(o);
      rightHand.pivot.getWorldPosition(tmpV);
      o.add(tmpV).multiplyScalar(0.5);
      return root.parent ? root.parent.worldToLocal(o) : o;
    },
    // the kicking foot's contact point (where the ball's centre meets the instep)
    footPoint(o = out) { o.set(0, 0.17, 0.12); rightFoot.pivot.localToWorld(o); return root.parent ? root.parent.worldToLocal(o) : o; },
    // the top of the head (a header), and a keepy-up spot above it
    headPoint(o = out, up = 0) { o.set(0, 0.42 + up / SCALE, 0.04); headPivot.localToWorld(o); return root.parent ? root.parent.worldToLocal(o) : o; },
    handPoint(side, o = out) { (side > 0 ? leftHand : rightHand).pivot.getWorldPosition(o); return root.parent ? root.parent.worldToLocal(o) : o; },
    update(dt, time) {
      // ---- locomotion: accelerate toward the target, arrive softly ----
      tmpV.subVectors(target, pos); tmpV.y = 0;
      const dist = tmpV.length();
      // (a dash, to reach a ball in time: full speed to the spot, a hard stop there)
      const want = dist > 0.02 ? (dash ? runSpeed : Math.min(runSpeed, dist * 4.5)) : 0;
      if (dist > 0.02) tmpV.multiplyScalar(want / dist); else tmpV.set(0, 0, 0);
      const dv = Math.min(1, ACCEL * (dash ? 2.5 : 1) * dt / Math.max(0.001, tmpV.distanceTo(vel)));
      vel.lerp(tmpV, dv);
      if (dash && dist <= vel.length() * dt + 0.01) { pos.copy(target); vel.multiplyScalar(0.3); dash = false; }
      else pos.addScaledVector(vel, dt);
      if (dist < 0.05 && vel.length() < 0.2) arrived = true;
      const sp = Math.hypot(vel.x, vel.z);
      place();

      // facing: into the run when fast, otherwise toward what it looks at
      let wantYaw;
      // (faceLock: square up to the ball for a catch or a hit, side-stepping if still moving)
      // (round 7, Kas: he turned his back to hit too often): he squares up to the player, not to
      // the ball (a ball at his side used to swing him round), and backpedals on short runs back
      const runDist = Math.hypot(target.x - pos.x, target.z - pos.z);
      if (faceLock && facePt) wantYaw = Math.atan2(facePt.x - pos.x, facePt.z - pos.z);
      else if (sp > 0.6 && gesture !== 'dive' && !faceLock) {
        wantYaw = facePt && vel.z < -0.25 && runDist < 2.2 ? Math.atan2(facePt.x - pos.x, facePt.z - pos.z) : Math.atan2(vel.x, vel.z);
      } else wantYaw = Math.atan2(look.x - pos.x, look.z - pos.z);
      let dy = wantYaw - yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      yaw += dy * Math.min(1, dt * (faceLock ? 16 : 9));
      if (spinV) { spin += spinV * dt; if (spin >= Math.PI * 2) { spin = 0; spinV = 0; } }
      root.rotation.y = yaw + spin;

      // ---- gesture timer ----
      let gk = 0;
      if (gesture) { gT += dt; gk = Math.min(1, gT / gDur); if (gT >= gDur && gesture !== 'dive' && gesture !== 'sit') gesture = null; }

      // ---- springs: squash and hop ----
      squashV += (-squash * 180 - squashV * 14) * dt; squash += squashV * dt;
      if (hop > 0 || hopV > 0) { hopV -= 9.8 * dt; hop += hopV * dt; if (hop <= 0) { hop = 0; hopV = 0; squashV -= 1.4; } }

      // ---- strides ----
      strideAmp += ((sp > 0.15 ? Math.min(1, sp / 2.2) : 0) - strideAmp) * Math.min(1, dt * 8);
      stride += dt * (6 + sp * 5.5);
      for (const f of feet) {
        const ph = stride + (f.s > 0 ? Math.PI : 0);
        if (gesture === 'kick' && f === rightFoot) {
          // volley: draw the foot back, then swing it up through the ball and follow through
          const k = Math.min(1, gT / gDur);
          let fz, fy, rx;
          if (k < 0.45) { const u = k / 0.45; fz = -0.22 * u; fy = FOOT_Y + 0.08 * u; rx = 0.5 * u; }
          else { const u = Math.min(1, (k - 0.45) / 0.25); fz = MathUtils.lerp(-0.22, 0.34, u); fy = FOOT_Y + MathUtils.lerp(0.08, 0.3, u); rx = MathUtils.lerp(0.5, -0.9, u); }
          f.pivot.position.set(f.s * FOOT_X * 0.6, fy, fz);
          f.pivot.rotation.x = rx;
          continue;
        }
        f.pivot.position.set(f.s * FOOT_X, FOOT_Y + Math.max(0, Math.sin(ph)) * 0.1 * strideAmp, Math.cos(ph) * 0.17 * strideAmp);
        f.pivot.rotation.x = -Math.sin(ph) * 0.5 * strideAmp;
      }

      // ---- body: bob, lean into the run, squash (volume preserving) ----
      const bob = Math.abs(Math.sin(stride)) * 0.045 * strideAmp;
      let leanT = Math.min(0.42, sp * 0.13) + extraLean;
      sinkT = 0;
      if (gesture === 'dive') {
        // a belly flop that stays ON the sand: the body pivots at the feet, so lift it as it tips
        // until the tummy (about 0.17 m deep) rests on the sand
        leanT = MathUtils.lerp(0.4, 1.32, Math.min(1, gk * 2.2));
        sinkT = -Math.max(0, 0.19 - TORSO_Y * Math.cos(leanT));
      } else if (gesture === 'getup') { leanT = 1.32 * (1 - gk); sinkT = -Math.max(0, 0.19 - TORSO_Y * Math.cos(leanT)); }
      else if (pose === 'low') { leanT = 0.32; sinkT = 0.12; }
      else if (gesture === 'windup') { sinkT = 0.08 * Math.sin(gk * Math.PI); }
      else if (gesture === 'kick') { leanT = -0.22 * Math.sin(gk * Math.PI); sinkT = 0.03; }
      else if (gesture === 'header') { leanT = gk < 0.5 ? -0.25 * gk * 2 : MathUtils.lerp(-0.25, 0.3, (gk - 0.5) * 2); }
      else if (gesture === 'juggle') { leanT = -0.08; }
      else if (gesture === 'flail') { leanT = -0.18 + Math.sin(gT * 18) * 0.06; }
      else if (gesture === 'whoa') { leanT = -0.3 * Math.sin(gk * Math.PI); }
      else if (gesture === 'stretch') { leanT = -0.22 * Math.sin(gk * Math.PI); }
      else if (gesture === 'trip') { leanT = gk < 0.35 ? 0.9 * gk / 0.35 : 0.9 * (1 - (gk - 0.35) / 0.65); }
      // dance and wiggle: hips sway side to side (body roll), little bounces
      let rollT = 0;
      if (gesture === 'dance') rollT = Math.sin(gT * 9) * 0.22;
      else if (gesture === 'wiggle') rollT = Math.sin(gT * 14) * 0.15;
      else if (gesture === 'lookaround') rollT = Math.sin(gT * 2.5) * 0.06;
      roll += (rollT - roll) * Math.min(1, dt * 12);
      body.rotation.z = roll;
      if (gesture === 'sit' || pose === 'sit') { sinkT = 0.24; leanT = -0.12; }
      if (gesture === 'slump') { leanT = 0.28; sinkT = 0.05; }
      else if (gesture === 'facepalm') { leanT = 0.12; }
      else if (gesture === 'sob') { sinkT = 0.26; leanT = 0.1 + Math.abs(Math.sin(gT * 8)) * 0.08; }
      lean += (leanT - lean) * Math.min(1, dt * 10);
      sink += (sinkT - sink) * Math.min(1, dt * 10);
      body.rotation.x = lean;
      body.position.y = bob + hop - sink;
      const sq = Math.max(-0.35, Math.min(0.35, squash));
      torsoPivot.scale.set(1 / Math.sqrt(1 + sq), 1 + sq, 1 / Math.sqrt(1 + sq));
      headPivot.position.y = HEAD_Y + sq * 0.2;

      // ---- hands: pose targets, plus gesture overrides ----
      const runSwing = Math.sin(stride) * 0.14 * strideAmp;
      for (const h of hands) {
        let P = POSES[pose] ?? POSES.rest;
        if (holding && pose !== 'present') P = POSES.hold;
        let x = h.s * P.p[0], y = P.p[1], z = P.p[2], wig = 0;
        if (!holding && pose === 'rest') { z += runSwing * h.s; y += Math.abs(runSwing) * 0.3; }
        const use = (Q, yy = Q.p[1], zz = Q.p[2], xx = h.s * Q.p[0]) => { P = Q; x = xx; y = yy; z = zz; };
        if (gesture) {
          const ph = gk;
          switch (gesture) {
            case 'wave':
              if (h === rightHand) { use(POSES.wave); wig = Math.sin(gT * 11) * 0.6; }
              break;
            case 'bounce': // dribble the held ball once
              y -= Math.sin(ph * Math.PI) * 0.3;
              break;
            case 'windup': // underhand: dip the ball low, then swing it up and forward
              if (ph < 0.6) { const k = ph / 0.6; y = MathUtils.lerp(y, 0.2, k); z = MathUtils.lerp(z, 0.12, k); }
              else { const k = (ph - 0.6) / 0.4; y = MathUtils.lerp(0.2, 0.72, k); z = MathUtils.lerp(0.12, 0.4, k); }
              break;
            case 'lob':
              use(POSES.present, 0.75 + ph * 0.1, 0.42);
              break;
            case 'slap':
              if (h === rightHand) {
                // (round 6: the palm swings at the ball's own height, flat and forward)
                if (ph < 0.45) { const k = ph / 0.45; use(POSES.slap, slapY, MathUtils.lerp(0.05, -0.18, k), -0.34); }
                else { const k = Math.min(1, (ph - 0.45) / 0.2); use(POSES.slap, slapY, MathUtils.lerp(-0.18, 0.36, k), MathUtils.lerp(-0.34, -0.16, k)); }
              }
              break;
            case 'bump': { // both hands meet the ball in front: a low bump or a chest-high push
              const Q = slapY < 0.55 ? POSES.bump : POSES.push;
              if (ph < 0.45) { const k = ph / 0.45; use(Q, slapY - 0.06 * k, MathUtils.lerp(0.2, 0.08, k), h.s * Q.p[0]); }
              else { const k = Math.min(1, (ph - 0.45) / 0.2); use(Q, slapY - 0.06 + 0.12 * k, MathUtils.lerp(0.08, 0.36, k), h.s * Q.p[0]); }
              break;
            }
            case 'slump': // arms hanging, a little limp swing
              use(POSES.rest, 0.24, 0.06, h.s * 0.2); wig = Math.sin(gT * 2 + h.s) * 0.1;
              break;
            case 'shrug': // palms up at the sides: "oh well"
              use(POSES.present, 0.5 + Math.sin(Math.min(1, gk * 2) * Math.PI) * 0.08, 0.16, h.s * 0.34);
              break;
            case 'facepalm':
              if (h === rightHand) use(POSES.wave, 0.92, 0.3, -0.05); else use(POSES.rest, 0.35, 0.02, 0.24);
              break;
            case 'sob': // flopped on the sand, hands over the visor, shoulders shaking
              use(POSES.clap, 0.78 + Math.sin(gT * 16) * 0.02, 0.3, h.s * 0.1); wig = Math.sin(gT * 16) * 0.15;
              break;
            case 'clap': {
              const c = Math.abs(Math.sin(gT * 12));
              use(POSES.clap, 0.7, 0.27, h.s * (0.06 + c * 0.14));
              break;
            }
            case 'flail': // both arms windmilling in a panic
              use(POSES.cheer, 0.75 + Math.sin(gT * 22 + h.s * 1.6) * 0.22, 0.1 + Math.cos(gT * 22 + h.s * 1.6) * 0.18, h.s * 0.34); wig = Math.sin(gT * 25) * 0.6;
              break;
            case 'phew': // wipe the brow with one hand, the other on the hip
              if (h === rightHand) use(POSES.wave, 0.98, 0.16, -0.1 - Math.sin(gT * 6) * 0.08);
              else use(POSES.rest, 0.4, -0.02, 0.3);
              break;
            case 'dance': { // arm pumps, alternating, on the beat
              const up = Math.sin(gT * 9 + (h.s > 0 ? Math.PI : 0)) > 0;
              use(POSES.cheer, up ? 1.08 : 0.62, 0.06, h.s * (up ? 0.3 : 0.38)); wig = Math.sin(gT * 18) * 0.4;
              break;
            }
            case 'wiggle':
              use(POSES.rest, 0.45 + Math.sin(gT * 14 + h.s) * 0.04, 0.05, h.s * 0.36);
              break;
            case 'stretch':
              use(POSES.cheer, 1.12, 0.0, h.s * 0.16);
              break;
            case 'lookaround': // hand shading the eyes, scanning the beach
              if (h === leftHand) use(POSES.wave, 0.9, 0.2, 0.08);
              break;
            case 'whoa': case 'trip':
              use(POSES.cheer, 0.8, 0.1, h.s * 0.4); wig = Math.sin(gT * 20) * 0.3;
              break;
            case 'cheer': case 'twirl':
              use(POSES.cheer, POSES.cheer.p[1] + Math.sin(gT * 14 + h.s) * 0.05); wig = Math.sin(gT * 14) * 0.3;
              break;
            case 'beckon':
              use(POSES.beckon, POSES.beckon.p[1] + Math.max(0, Math.sin(gT * 9)) * 0.08, POSES.beckon.p[2] - Math.max(0, Math.sin(gT * 9)) * 0.1);
              break;
            case 'kick': case 'header': case 'juggle': // arms out for balance
              use(POSES.cheer, 0.62 + Math.sin(gT * 9 + h.s) * 0.04, 0.02, h.s * 0.36);
              break;
            case 'dive': case 'getup':
              use(POSES.dive);
              break;
            case 'sit':
              use(POSES.sit, POSES.sit.p[1] + Math.sin(time * 2 + h.s) * 0.02);
              break;
            default: break;
          }
        }
        const k = Math.min(1, dt * (gesture === 'slap' || gesture === 'bump' ? 30 : 16));
        h.pivot.position.x += (x - h.pivot.position.x) * k;
        h.pivot.position.y += (y - h.pivot.position.y) * k;
        h.pivot.position.z += (z - h.pivot.position.z) * k;
        handQuat(tmpQ, P.f, P.n, h.s, wig);
        h.pivot.quaternion.slerp(tmpQ, k);
      }

      // ---- head: look at the target, tilt; the eyes take what the neck can't ----
      // look point in the companion's own frame (its parent is in wall-local space)
      tmpV.copy(look).sub(root.position).applyAxisAngle(UP, -root.rotation.y);
      tmpV.y -= HEAD_Y + body.position.y;
      let hy = Math.atan2(tmpV.x, Math.max(0.05, tmpV.z));
      let hp = -Math.atan2(tmpV.y, Math.hypot(tmpV.x, tmpV.z));
      const ny = Math.max(-0.7, Math.min(0.7, hy)), np = Math.max(-0.45, Math.min(0.45, hp));
      headTilt += (headTiltT - headTilt) * Math.min(1, dt * 6);
      headPivot.rotation.set(np - lean * 0.6, ny, headTilt + (visor.expr === 'dizzy' ? Math.sin(time * 9) * 0.12 : 0));
      visor.gaze((hy - ny) * 1.6, -(hp - np) * 1.6);
      visor.update(dt, time);
    },
    // a short contact-shadow description for the game: x, z, size factor
    shadowSize() { return Math.max(0.35, 1 - (hop + Math.max(0, body.position.y)) * 0.8); },
    dispose() { visor.dispose(); for (const o of own) o.dispose?.(); },
  };
  return api;
}
