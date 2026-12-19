import * as T from 'three';
import { gloss, pool, PAT, windowed } from './art.js';
import { aim } from './hands.js';
import { CYAN, SHOTS, RADIUS } from './shots.js';

// The same two crossed ribbons and expanding palm wave as Crystal Rush.
// Batch both in one quad stream per side of the glass. The room stays
// unstencilled and each eye clips the recessed effects to the portal.
function glow(far) {
  const mat = new T.ShaderMaterial({
    transparent: true, depthWrite: false, forceSinglePass: true, toneMapped: false,
    blending: T.AdditiveBlending, side: T.DoubleSide,
    uniforms: { sideSign: { value: far ? -1 : 1 } },
    vertexShader: `
      attribute float pattern;
      varying vec2 tex;
      varying vec3 tint;
      varying float z, ribbon;
      void main() {
        vec4 point = vec4(position, 1.);
        tint = vec3(1.);
        #ifdef USE_INSTANCING
          point = instanceMatrix * point;
        #endif
        #ifdef USE_INSTANCING_COLOR
          tint = instanceColor;
        #endif
        z = point.z;
        tex = uv;
        ribbon = pattern;
        gl_Position = projectionMatrix * modelViewMatrix * point;
      }`,
    fragmentShader: `
      uniform float sideSign;
      varying vec2 tex;
      varying vec3 tint;
      varying float z, ribbon;
      void main() {
        if (sideSign > 0. ? z < 0. : z >= 0.) discard;
        float light, heat;
        if (ribbon > .5) {
          float u = tex.y;
          float d = abs(tex.x * 2. - 1.) / max(.01, pow(u, .72));
          if (d > 1.) discard;
          float core = exp(-6.5 * d*d);
          light = (core * .95 + pow(1. - d, 2.2) * .55)
            * pow(u, 1.65) * (1. - smoothstep(.88, 1., u));
          heat = core * u * .75;
        } else {
          float r = length(tex * 2. - 1.);
          float band = (r - .8) * 12.5, halo = (r - .64) * 5.5;
          heat = exp(-band*band);
          light = (heat + exp(-halo*halo)*.26) * (1. - smoothstep(.9, 1., r));
          heat *= .72;
        }
        float fade = max(max(tint.r, tint.g), tint.b);
        vec3 col = mix(tint, vec3(1.,.98,.92)*fade, heat);
        gl_FragColor = vec4(col * light, min(.88, light * .72));
      }`,
  });
  return far ? windowed(mat) : mat;
}

export function flight(root, height, mood, glass) {
  function half(far) {
    const mat = gloss(mood, glass, { recessed: far, clipSide: far ? 'far' : 'near', vertexColors: false });
    mat.defines.ORB = '';
    const balls = pool(root, new T.SphereGeometry(1, 22, 16), mat, SHOTS * 2);
    const light = pool(root, new T.PlaneGeometry(), glow(far), SHOTS * 5 + 2);
    balls.mesh.name = far ? 'ShotRecessed' : 'ShotRoom';
    light.mesh.name = far ? 'GlowRecessed' : 'GlowRoom';
    light.mesh.renderOrder = 15;
    return { balls, light };
  }
  const room = half(false), far = half(true);
  const pose = new T.Object3D(), color = new T.Color(), direction = new T.Vector3();
  const yAxis = new T.Vector3(0, 1, 0), zAxis = new T.Vector3(0, 0, 1);
  const end = new T.Vector3();

  function quad(ribbon, span) {
    pose.updateMatrix();
    if (pose.position.z + span >= 0) room.light.putMatrix(pose.matrix, color, ribbon);
    if (pose.position.z - span < 0) far.light.putMatrix(pose.matrix, color, ribbon);
  }

  function ring(center, axis, diameter, hex, fade) {
    pose.position.copy(center);
    pose.quaternion.setFromUnitVectors(zAxis, axis);
    pose.scale.setScalar(diameter);
    color.setHex(hex).multiplyScalar(fade);
    quad(0, diameter * .5);
  }

  function glint(a, scene, time) {
    if (!a.seen || !a.open || !aim(direction, a, scene.blocks)) return;
    end.copy(a).addScaledVector(direction, 5);
    const hit = scene.firstContact(a, end, RADIUS, 0);
    if (!hit) return;
    end.copy(a).addScaledVector(direction, (hit.z + hit.hz + .04 - a.z) / direction.z);
    ring(end, zAxis, .14 * (1 + .07 * Math.sin(time * 7.5)), CYAN, .8);
  }

  return function draw(dt, time, ammo, pads, scene, ready) {
    room.balls.clear(); far.balls.clear();
    room.light.clear(); far.light.clear();
    // Three tiny inlaid rounds on the bottom rail leave the view open.
    for (let i = 0; i < ammo.remaining; i++) {
      room.balls.put((i - 1) * .05, -.5 * height + .032, .032,
        .017, .017, .017, CYAN, 0, time * .8 + i, .4, null, PAT.gold);
    }
    if (ready) {
      glint(pads.left, scene, time);
      glint(pads.right, scene, time);
    }
    for (let i = 0; i < SHOTS; i++) {
      const p = ammo.balls[i];
      const life = p.meteor ? .42 : .28;
      if (p.ringAge < life) {
        const u = p.ringAge / life;
        const diameter = (p.meteor ? .68 : .34) - (p.meteor ? .54 : .275) * (1 - u) ** 2.8;
        ring(p.origin, p.direction, diameter, p.color, 1 - u * u);
        p.ringAge += dt;
      }
      if (p.phase !== 'out') continue;
      const r = p.radius;
      pose.position.copy(p);
      pose.rotation.set(-18 * p.elapsed, 4 * p.elapsed, .45 - 3 * p.elapsed);
      pose.scale.setScalar(r);
      pose.updateMatrix();
      color.setHex(p.color);
      if (p.z + r >= 0) room.balls.putMatrix(pose.matrix, color, PAT.gold);
      if (p.z - r < 0) far.balls.putMatrix(pose.matrix, color, PAT.gold);
      const length = (p.meteor ? 1.45 : .82) * Math.min(1, p.elapsed * 16);
      const width = r * (p.meteor ? 1.85 : 1.55);
      pose.position.addScaledVector(p.direction, -.5 * length);
      pose.quaternion.setFromUnitVectors(yAxis, p.direction);
      pose.scale.set(width, length, width);
      quad(1, .5 * length + width);
      pose.rotateY(Math.PI / 2);
      quad(1, .5 * length + width);
    }
    room.balls.flush(); far.balls.flush();
    room.light.flush(); far.light.flush();
  };
}
