// Slingshot Smash "Puffer Jelly Cube": a glossy amber-coral jelly cube (100% procedural, no transmission).
// On a hit: a quick squash, then the VISUAL mesh inflates to ~3.2x with a rubbery wobble while the game
// pushes the neighbouring bodies outward and a little upward (the collider is never scaled, so the
// solver never explodes), a comedic wobble at full size, then POP into jelly droplets and the cube's
// body is removed so everything it propped up collapses.
import { Mesh, ShaderMaterial, Matrix4, Vector3, Quaternion } from '@iwsdk/core';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { JELLY } from './fort-config.js';

const VERT = /* glsl */`
  uniform float uTime;
  uniform float uWobble;
  uniform float uPhase;
  varying vec3 vN;
  varying vec3 vV;
  varying vec3 vP;
  void main() {
    vec3 p = position;
    float w = sin(p.y * 55.0 + uTime * 11.0 + uPhase) * 0.5 + sin(p.x * 47.0 - uTime * 9.0) * 0.35 + sin(p.z * 51.0 + uTime * 13.0) * 0.3;
    // idle: a gentle breathing wobble; swelling: big rubbery waves
    p += normal * w * (0.0025 + uWobble * 0.012);
    p.y *= 1.0 + sin(uTime * 3.1 + uPhase) * 0.02 * (1.0 - uWobble);
    vP = position;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;
const FRAG = /* glsl */`
  uniform float uGlow;
  uniform float uSize;
  varying vec3 vN;
  varying vec3 vV;
  varying vec3 vP;
  void main() {
    vec3 n = normalize(vN);
    float ndv = clamp(dot(n, vV), 0.0, 1.0);
    float fres = pow(1.0 - ndv, 2.5);
    vec3 coral = vec3(1.0, 0.36, 0.24);
    vec3 amber = vec3(1.0, 0.66, 0.2);
    // bright inner core seen straight on, deeper coral towards the silhouette
    vec3 col = mix(coral, amber * 1.35, pow(ndv, 1.6) * (0.6 + 0.4 * uGlow));
    // a fixed key light from upper right (view space approximation): glossy highlight
    vec3 L = normalize(vec3(0.45, 0.8, 0.4));
    vec3 H = normalize(L + vV);
    float spec = pow(max(dot(n, H), 0.0), 60.0);
    col *= 0.55 + 0.45 * max(dot(n, L), 0.0);
    col += vec3(1.0, 0.95, 0.85) * spec * 0.9;
    col += vec3(1.0, 0.82, 0.6) * fres * 0.55;
    // little suspended bubbles
    float b = step(0.985, fract(sin(dot(floor(vP * 120.0), vec3(12.9, 78.2, 37.7))) * 43758.5));
    col += vec3(1.0, 0.9, 0.7) * b * 0.4;
    gl_FragColor = vec4(col, 1.0);
  }
`;

const _m = new Matrix4();
const _s = new Vector3();
const _q = new Quaternion();
const _p = new Vector3();

export function createJellies({ parent, applyStencil, renderOrder = 0 }) {
  const geo = new RoundedBoxGeometry(JELLY.size, JELLY.size, JELLY.size, 3, JELLY.size * 0.24);
  const baseRoom = new ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG,
    uniforms: { uTime: { value: 0 }, uWobble: { value: 0 }, uPhase: { value: 0 }, uGlow: { value: 0.5 }, uSize: { value: JELLY.size } },
  });
  const basePortal = applyStencil(baseRoom.clone());
  const jellies = [];

  function add(block) {
    const room = baseRoom.clone();
    const portal = applyStencil(basePortal.clone());
    const phase = Math.random() * 6.28;
    room.uniforms.uPhase.value = phase; portal.uniforms.uPhase.value = phase;
    const mesh = new Mesh(geo, portal);
    mesh.matrixAutoUpdate = false;
    mesh.frustumCulled = false;
    mesh.renderOrder = renderOrder;
    parent.add(mesh);
    const j = { block, mesh, room, portal, state: 'idle', t: 0, scale: 1, wobble: 0, popped: false, inRoom: false };
    jellies.push(j);
    return j;
  }

  /** start the swell (once) */
  function trigger(j) {
    if (j.state !== 'idle') return false;
    j.state = 'squash'; j.t = 0;
    return true;
  }

  function setRoom(j, v) {
    if (j.inRoom === v) return;
    j.inRoom = v;
    j.mesh.material = v ? j.room : j.portal;
  }

  /**
   * onPush(j, center, radius, speed): push neighbours this frame; onPop(j): remove the body + droplets.
   */
  function update(dt, time, onPush, onPop) {
    for (let i = jellies.length - 1; i >= 0; i--) {
      const j = jellies[i];
      if (j.popped) continue;
      j.t += dt;
      let sx = 1, sy = 1;
      if (j.state === 'squash') {
        const k = Math.min(1, j.t / JELLY.squash);
        sx = 1 + 0.14 * Math.sin(k * Math.PI * 0.5); sy = 1 - 0.22 * Math.sin(k * Math.PI * 0.5);
        j.wobble = 0.4;
        if (j.t >= JELLY.squash) { j.state = 'swell'; j.t = 0; }
      } else if (j.state === 'swell') {
        const k = Math.min(1, j.t / JELLY.swell);
        // ease out with a little overshoot, rubbery
        const e = 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2);
        j.scale = 1 + (JELLY.maxScale - 1) * Math.min(1.08, e);
        sx = sy = j.scale;
        sy *= 1 + Math.sin(j.t * 38) * 0.06;
        sx *= 1 - Math.sin(j.t * 38) * 0.04;
        j.wobble = 1;
        const p = j.block.mesh.position;
        onPush?.(j, p, JELLY.size * 0.5 * j.scale + 0.05, JELLY.pushSpeed * dt / JELLY.swell);
        if (j.t >= JELLY.swell) { j.state = 'peak'; j.t = 0; }
      } else if (j.state === 'peak') {
        sx = sy = JELLY.maxScale;
        sy *= 1 + Math.sin(j.t * 46) * 0.09;
        sx *= 1 - Math.sin(j.t * 46) * 0.06;
        j.wobble = 1;
        if (j.t >= JELLY.peak) {
          j.popped = true;
          j.mesh.removeFromParent();
          onPop?.(j);
          continue;
        }
      } else {
        j.wobble = 0;
      }
      for (const m of [j.room, j.portal]) {
        m.uniforms.uTime.value = time;
        m.uniforms.uWobble.value = j.wobble;
        m.uniforms.uGlow.value = j.state === 'idle' ? 0.5 + 0.2 * Math.sin(time * 2.4) : 1;
      }
      const bp = j.block.mesh;
      // the visual swells about the cube's bottom while it sits upright, so it heaves the fort up and out
      _p.copy(bp.position);
      if (j.state !== 'idle') _p.y += (sy - 1) * JELLY.size * 0.5;
      _q.copy(bp.quaternion);
      _m.compose(_p, _q, _s.set(sx, sy, sx));
      j.mesh.matrix.copy(_m);
      j.mesh.matrixWorldNeedsUpdate = true;
    }
  }

  function remove(j) {
    if (!j || j.popped) return;
    j.popped = true;
    j.mesh.removeFromParent();
  }

  function clear() {
    for (const j of jellies) { j.mesh.removeFromParent(); j.room.dispose(); j.portal.dispose(); }
    jellies.length = 0;
  }

  function dispose() {
    clear();
    geo.dispose(); baseRoom.dispose(); basePortal.dispose();
  }

  return { jellies, add, trigger, setRoom, update, remove, clear, dispose, materials: [basePortal, baseRoom] };
}
