// Beach Catch: the beach companion. A little robot pal built from six static, unrigged GLB parts
// (torso, head, two mitten hands, two feet) floating in clean transform pivots, Rayman-style:
//   companionRoot -> body -> torsoPivot, headPivot, leftHandPivot, rightHandPivot,
//                            leftFootPivot, rightFootPivot
// Everything is procedural animation: cartoon strides, lean into the run, volume-preserving
// squash and stretch, and gesture poses for the hands (catch, scoop, overhead set, slap, wave,
// beckon, clap, lob, dive, sit). The face is a procedural visor screen (visorShader.js).
// The game (game.js) decides WHAT the companion does; this file only makes it look alive.
// Companion-local frame: +z faces the player, y up from the sand. Nothing allocates per frame.
import { Group, Mesh, SphereGeometry, Vector3, Quaternion, Euler, MathUtils } from '@iwsdk/core';
import { litMaterial } from './environment.js';
import { createVisor } from './visorShader.js';

// rest layout (m)
const FOOT_Y = 0.056, FOOT_X = 0.095;
const TORSO_Y = 0.39, HEAD_Y = 0.81;
const RUN_MAX = 3.1, ACCEL = 10;
const UP = new Vector3(0, 1, 0);

// hand poses in body space: [x (for the +x hand; mirrored), y, z, rotX, rotY(+x hand), rotZ]
const POSES = {
  rest:     [0.27, 0.37, 0.04, 0, -1.4, 0.15],
  hold:     [0.155, 0.43, 0.23, 0, -1.57, 0],
  present:  [0.155, 0.56, 0.33, -0.3, -1.57, 0],
  low:      [0.13, 0.13, 0.3, -1.45, 0, 0],      // scoop ready, palms up
  high:     [0.14, 1.12, 0.1, -1.1, 0, 0],       // overhead set, palms up-forward
  beckon:   [0.22, 0.58, 0.26, -1.2, 0, 0],
  clap:     [0.06, 0.68, 0.27, 0, -1.57, 0],
  cheer:    [0.3, 1.05, 0.02, 0, -0.4, 0.5],
  dive:     [0.15, 1.12, 0.08, -0.6, -1.0, 0],
  sit:      [0.3, 0.22, 0.1, -0.8, -0.6, 0],
};

export function createCompanion({ light, parts, sandHeight, sandY }) {
  const root = new Group();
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
    pivot.position.set(s * POSES.rest[0], POSES.rest[1], POSES.rest[2]);
    return { s, pivot, pose: POSES.rest, override: null, cur: new Vector3(), q: new Quaternion() };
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
  let runSpeed = RUN_MAX, arrived = true;
  let yaw = 0, spin = 0, spinV = 0;
  let stride = 0, strideAmp = 0;
  let squash = 0, squashV = 0;
  let hop = 0, hopV = 0;
  let lean = 0, extraLean = 0, sink = 0, sinkT = 0;
  let headTilt = 0, headTiltT = 0;
  let gesture = null, gT = 0, gDur = 0;  // timed gesture
  let pose = 'rest';
  let holding = false;
  const look = new Vector3(0, 1.4, 1.4); // world-ish (wall-local) point to look at
  const tmpV = new Vector3(), tmpE = new Euler(), tmpQ = new Quaternion();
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
    teleport(x, z) { pos.set(x, 0, z); target.set(x, 0, z); vel.set(0, 0, 0); arrived = true; place(); },
    runTo(x, z, speed = RUN_MAX) { target.set(x, 0, z); runSpeed = speed; arrived = false; },
    stop() { target.copy(pos); },
    lookAt(p) { look.set(p.x, p.y, p.z); },
    pose: setPose,
    // gestures: wave, bounce, catch, scoop, set, slap, windup, lob, dive, getup, twirl, clap, cheer, beckon, sit, tilt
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
    handPoint(side, o = out) { (side > 0 ? leftHand : rightHand).pivot.getWorldPosition(o); return root.parent ? root.parent.worldToLocal(o) : o; },
    update(dt, time) {
      // ---- locomotion: accelerate toward the target, arrive softly ----
      tmpV.subVectors(target, pos); tmpV.y = 0;
      const dist = tmpV.length();
      const want = dist > 0.02 ? Math.min(runSpeed, dist * 4.5) : 0;
      if (dist > 0.02) tmpV.multiplyScalar(want / dist); else tmpV.set(0, 0, 0);
      const dv = Math.min(1, ACCEL * dt / Math.max(0.001, tmpV.distanceTo(vel)));
      vel.lerp(tmpV, dv);
      pos.addScaledVector(vel, dt);
      if (dist < 0.05 && vel.length() < 0.2) arrived = true;
      const sp = Math.hypot(vel.x, vel.z);
      place();

      // facing: into the run when fast, otherwise toward what it looks at
      let wantYaw;
      if (sp > 0.6 && gesture !== 'dive') wantYaw = Math.atan2(vel.x, vel.z);
      else wantYaw = Math.atan2(look.x - pos.x, look.z - pos.z);
      let dy = wantYaw - yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      yaw += dy * Math.min(1, dt * 9);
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
        f.pivot.position.set(f.s * FOOT_X, FOOT_Y + Math.max(0, Math.sin(ph)) * 0.1 * strideAmp, Math.cos(ph) * 0.17 * strideAmp);
        f.pivot.rotation.x = -Math.sin(ph) * 0.5 * strideAmp;
      }

      // ---- body: bob, lean into the run, squash (volume preserving) ----
      const bob = Math.abs(Math.sin(stride)) * 0.045 * strideAmp;
      let leanT = Math.min(0.42, sp * 0.13) + extraLean;
      sinkT = 0;
      if (gesture === 'dive') { leanT = MathUtils.lerp(0.4, 1.38, Math.min(1, gk * 2.2)); sinkT = MathUtils.lerp(0, 0.42, Math.min(1, gk * 2.2)); }
      else if (gesture === 'getup') { leanT = 1.38 * (1 - gk); sinkT = 0.42 * (1 - gk); }
      else if (pose === 'low') { leanT = 0.32; sinkT = 0.12; }
      else if (gesture === 'windup') { sinkT = 0.08 * Math.sin(gk * Math.PI); }
      if (gesture === 'sit' || pose === 'sit') { sinkT = 0.24; leanT = -0.12; }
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
        let x = h.s * P[0], y = P[1], z = P[2], rx = P[3], ry = h.s * P[4], rz = h.s * P[5];
        if (!holding && pose === 'rest') { z += runSwing * h.s; y += Math.abs(runSwing) * 0.3; }
        if (gesture) {
          const ph = gk;
          switch (gesture) {
            case 'wave':
              if (h === rightHand) { x = -0.32; y = 0.98; z = 0.08; rx = 0; ry = 0; rz = Math.sin(gT * 11) * 0.45; }
              break;
            case 'bounce': // dribble the held ball once
              y -= Math.sin(ph * Math.PI) * 0.3;
              break;
            case 'windup': // underhand: dip the ball low, then swing it up and forward
              if (ph < 0.6) { const k = ph / 0.6; y = MathUtils.lerp(y, 0.2, k); z = MathUtils.lerp(z, 0.12, k); }
              else { const k = (ph - 0.6) / 0.4; y = MathUtils.lerp(0.2, 0.72, k); z = MathUtils.lerp(0.12, 0.4, k); }
              break;
            case 'lob':
              y = 0.75 + ph * 0.1; z = 0.42; rx = -0.8;
              break;
            case 'slap':
              if (h === rightHand) {
                if (ph < 0.45) { const k = ph / 0.45; x = -0.36; y = 0.62; z = MathUtils.lerp(0.05, -0.22, k); ry = 0.4; }
                else { const k = Math.min(1, (ph - 0.45) / 0.2); x = MathUtils.lerp(-0.36, -0.12, k); y = 0.62; z = MathUtils.lerp(-0.22, 0.42, k); rx = 0; ry = 0; }
              }
              break;
            case 'clap': {
              const c = Math.abs(Math.sin(gT * 12));
              x = h.s * (0.06 + c * 0.14); y = 0.7; z = 0.27; rx = 0; ry = -h.s * 1.57; rz = 0;
              break;
            }
            case 'cheer': case 'twirl':
              x = h.s * POSES.cheer[0]; y = POSES.cheer[1] + Math.sin(gT * 14 + h.s) * 0.05; z = POSES.cheer[2]; rx = 0; ry = h.s * POSES.cheer[4]; rz = h.s * POSES.cheer[5];
              break;
            case 'beckon':
              x = h.s * POSES.beckon[0]; y = POSES.beckon[1] + Math.max(0, Math.sin(gT * 9)) * 0.08; z = POSES.beckon[2] - Math.max(0, Math.sin(gT * 9)) * 0.1; rx = POSES.beckon[3]; ry = 0; rz = 0;
              break;
            case 'dive': case 'getup':
              x = h.s * POSES.dive[0]; y = POSES.dive[1]; z = POSES.dive[2]; rx = POSES.dive[3]; ry = h.s * POSES.dive[4]; rz = 0;
              break;
            case 'sit':
              x = h.s * POSES.sit[0]; y = POSES.sit[1] + Math.sin(time * 2 + h.s) * 0.02; z = POSES.sit[2]; rx = POSES.sit[3]; ry = h.s * POSES.sit[4]; rz = 0;
              break;
            default: break;
          }
        }
        const k = Math.min(1, dt * (gesture === 'slap' ? 30 : 16));
        h.pivot.position.x += (x - h.pivot.position.x) * k;
        h.pivot.position.y += (y - h.pivot.position.y) * k;
        h.pivot.position.z += (z - h.pivot.position.z) * k;
        tmpQ.setFromEuler(tmpE.set(rx, ry, rz));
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
