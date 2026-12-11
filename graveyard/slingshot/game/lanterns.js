// Slingshot Smash hanging brass lanterns (lantern_brass.glb, origin at the top ring).
// Each lantern hangs from the underside of a beam and swings on a damped pendulum driven by how its
// beam moves, so a hit on the fort sets it swaying. When its beam breaks or tips over, it drops and
// shatters into golden sparks on the deck; a shot that clips it shatters it at once.
// Light: no PointLights. Up to 3 lanterns write (world position, intensity) into the fort shaders'
// uLanterns uniform, so the warm glow on nearby wood and stone swings, falls and goes dark with them.
// A soft additive halo (one InstancedMesh) sits on each lantern's glass.
// Bells (bell_brass.glb) use the same hanging pendulum with `bell: true`: no light or halo, they never
// shatter; a shot, a jolt or a fall rings them (onRing -> a deep BONG in audio.js), and a dropped bell
// lands on the deck with a last BONG and lies there.
import {
  Object3D, Matrix4, Vector3, Quaternion, Euler, InstancedMesh, SphereGeometry, ShaderMaterial,
  AdditiveBlending, DynamicDrawUsage,
} from '@iwsdk/core';
import { lanternLength, LANTERN_LIGHT } from './fort-config.js';

const _m = new Matrix4();
const _v = new Vector3();
const _w = new Vector3();
const _q = new Quaternion();
const _e = new Euler();
const _s = new Vector3();
const _up = new Vector3();
const G = 9.81;

const HALO_VERT = /* glsl */`
  varying float vF;
  void main() {
    vec4 p = vec4(position, 1.0);
    vec3 n = normal;
    #ifdef USE_INSTANCING
      p = instanceMatrix * p;
      n = mat3(instanceMatrix) * n;
    #endif
    vec4 mv = modelViewMatrix * p;
    vec3 nv = normalize(normalMatrix * n);
    vF = abs(dot(nv, normalize(-mv.xyz)));
    gl_Position = projectionMatrix * mv;
  }
`;
const HALO_FRAG = /* glsl */`
  uniform float uFlicker;
  varying float vF;
  void main() {
    float a = pow(vF, 2.2) * 0.55 * uFlicker;
    gl_FragColor = vec4(vec3(1.0, 0.68, 0.3) * a, a);
  }
`;

export function createLanterns({ layer, parent, applyStencil, uniforms, renderOrder = 0, capacity = 4, bell = false, onRing = null }) {
  const lanterns = [];
  const haloGeo = new SphereGeometry(1, 12, 8);
  const haloMat = applyStencil(new ShaderMaterial({
    vertexShader: HALO_VERT, fragmentShader: HALO_FRAG,
    uniforms: { uFlicker: { value: 1 } },
    transparent: true, depthWrite: false, blending: AdditiveBlending,
  }));
  const halos = new InstancedMesh(haloGeo, haloMat, capacity);
  halos.instanceMatrix.setUsage(DynamicDrawUsage);
  halos.count = 0;
  halos.frustumCulled = false;
  halos.renderOrder = renderOrder + 2;
  parent.add(halos);

  /**
   * def: lantern piece (s, x, hangY, z in wall-local after placement); support: the block it hangs
   * from (game block record with .mesh proxy) or null. Returns the lantern record.
   */
  function add(def, hangPoint, support) {
    const proxy = new Object3D();
    proxy.position.copy(hangPoint);
    const s = def.s;
    const L = lanternLength(s, bell ? 'bell' : 'lantern');
    // the hang point in the support's local frame, so the lantern rides along when the beam moves
    let local = null;
    if (support) {
      const p = support.mesh;
      _m.compose(p.position, p.quaternion, _s.set(1, 1, 1)).invert();
      local = hangPoint.clone().applyMatrix4(_m);
    }
    const handle = layer.add(proxy, new Matrix4(), s);
    const l = {
      def, proxy, handle, support, local, s, L,
      ax: 0, az: 0, vax: 0, vaz: 0,
      prev: hangPoint.clone(), prevVel: new Vector3(), acc: new Vector3(),
      state: 'hanging', // hanging | falling | gone
      vel: new Vector3(), spin: new Vector3(),
      light: 1, flick: Math.random() * 6.28, ringCd: 0,
      core: hangPoint.clone(),
    };
    lanterns.push(l);
    return l;
  }

  /** a jolt near the fort: lanterns within reach swing */
  function kick(x, y, z, strength = 1) {
    for (const l of lanterns) {
      if (l.state !== 'hanging') continue;
      const d = Math.hypot(l.core.x - x, l.core.y - y, l.core.z - z);
      if (d > 0.8) continue;
      const k = strength * (1 - d / 0.8) * 3.2;
      l.vaz += (Math.random() - 0.5) * k + Math.sign(l.core.x - x || 1) * k * 0.4;
      l.vax += (Math.random() - 0.5) * k;
      if (bell && k > 1.1) ring(l, Math.min(1, k / 3));
    }
  }

  /** a bell rings (with a per-bell cooldown so it never clips) */
  function ring(l, strength = 1) {
    if (!bell || l.ringCd > 0) return;
    l.ringCd = 0.45;
    onRing?.(l, strength);
  }

  /** a shot or a block clips a bell: a big swing away from the hit and a BONG */
  function strike(l, fromX = 0, strength = 1) {
    if (l.state === 'gone') return;
    if (l.state === 'hanging') {
      l.vaz += Math.sign(l.core.x - fromX || 1) * 7 * strength;
      l.vax += -5 * strength;
    }
    ring(l, strength);
  }

  function drop(l) {
    if (l.state !== 'hanging') return;
    l.state = 'falling';
    l.vel.copy(l.prevVel);
    l.spin.set((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 6);
  }

  /** shatter: returns the lantern's core position for the effect (or null if already gone) */
  function shatter(l) {
    if (l.state === 'gone') return null;
    l.state = 'gone';
    l.handle.removed = true;
    return l.core;
  }

  /** a shot at p with radius r: the lanterns it clips */
  function hitBy(px, py, pz, r, out) {
    out.length = 0;
    for (const l of lanterns) {
      if (l.state === 'gone') continue;
      const d = Math.hypot(l.core.x - px, l.core.y - py, l.core.z - pz);
      if (d < r + l.s * 0.12) out.push(l);
    }
    return out;
  }

  /**
   * dt; deck: { y, x0, x1, z0, z1 } floating deck; voidY: below this a falling lantern is gone;
   * toWorld: wall-local -> world matrix (for the light uniform). onShatter(l, pos) for effects.
   */
  function update(dt, time, deck, voidY, toWorld, onShatter) {
    let slot = 0;
    const lights = uniforms.uLanterns.value;
    let anyHalo = 0;
    for (let i = 0; i < lanterns.length; i++) {
      const l = lanterns[i];
      if (l.state === 'gone') continue;
      if (l.ringCd > 0) l.ringCd -= dt;
      if (l.state === 'rest') continue;
      if (l.state === 'hanging') {
        const sup = l.support;
        let anchor = _w;
        if (sup) {
          if (sup.broken) { drop(l); } else {
            const p = sup.mesh;
            anchor = _w.copy(l.local).applyQuaternion(p.quaternion).add(p.position);
            // the beam tipped over: the lantern slides off
            _up.set(0, 1, 0).applyQuaternion(p.quaternion);
            if (_up.y < 0.55) drop(l);
          }
        } else anchor = _w.copy(l.proxy.position);
        if (l.state === 'hanging') {
          // anchor velocity / acceleration drive the pendulum (clamped against physics spikes)
          const inv = dt > 1e-4 ? 1 / dt : 0;
          _v.copy(anchor).sub(l.prev).multiplyScalar(inv);
          l.acc.copy(_v).sub(l.prevVel).multiplyScalar(inv).clampLength(0, 40);
          l.prevVel.copy(_v);
          l.prev.copy(anchor);
          const Lc = l.L * 0.6;
          const damp = 1.4;
          l.vax += (-(G / Lc) * Math.sin(l.ax) + l.acc.z / Lc - damp * l.vax) * dt;
          l.vaz += (-(G / Lc) * Math.sin(l.az) - l.acc.x / Lc - damp * l.vaz) * dt;
          l.vax = Math.max(-12, Math.min(12, l.vax));
          l.vaz = Math.max(-12, Math.min(12, l.vaz));
          l.ax = Math.max(-1.1, Math.min(1.1, l.ax + l.vax * dt));
          l.az = Math.max(-1.1, Math.min(1.1, l.az + l.vaz * dt));
          l.proxy.position.copy(anchor);
          _e.set(l.ax, 0, l.az);
          l.proxy.quaternion.setFromEuler(_e);
        }
      }
      if (l.state === 'falling') {
        l.vel.y -= G * dt;
        l.proxy.position.addScaledVector(l.vel, dt);
        _e.set(l.spin.x * dt, l.spin.y * dt, l.spin.z * dt);
        _q.setFromEuler(_e);
        l.proxy.quaternion.multiply(_q);
        const p = l.proxy.position;
        const onDeck = p.x > deck.x0 && p.x < deck.x1 && p.z > deck.z0 && p.z < deck.z1;
        if (onDeck && p.y - l.L * 0.8 <= deck.y && p.y > deck.y - 0.1) {
          if (bell) {
            // a bell lands on its side with a last BONG and stays
            l.state = 'rest';
            p.y = deck.y + l.L * 0.4;
            _e.set(0, Math.random() * 6.28, Math.PI / 2);
            l.proxy.quaternion.setFromEuler(_e);
            l.ringCd = 0;
            ring(l, 1);
            continue;
          }
          const at = shatter(l);
          if (at) onShatter?.(l, at);
          continue;
        }
        if (p.y < voidY) { l.state = 'gone'; l.handle.removed = true; continue; }
      }
      // glass core (centre of the lantern body, below the ring)
      _v.set(0, -l.L * 0.55, 0).applyQuaternion(l.proxy.quaternion);
      l.core.copy(l.proxy.position).add(_v);
      if (bell) continue; // bells: no light, no halo
      // light slot + halo
      const flick = 0.9 + 0.06 * Math.sin(time * 13 + l.flick) + 0.04 * Math.sin(time * 29 + l.flick * 2);
      if (slot < LANTERN_LIGHT.slots) {
        _v.copy(l.core).applyMatrix4(toWorld);
        lights[slot].set(_v.x, _v.y, _v.z, LANTERN_LIGHT.strength * flick * l.light);
        slot++;
      }
      if (anyHalo < capacity) {
        _m.compose(l.core, l.proxy.quaternion, _s.setScalar(l.s * 0.16));
        halos.setMatrixAt(anyHalo++, _m);
      }
    }
    if (!bell) for (let i = slot; i < lights.length; i++) lights[i].w = 0;
    halos.count = anyHalo;
    halos.visible = anyHalo > 0;
    if (anyHalo) halos.instanceMatrix.needsUpdate = true;
    haloMat.uniforms.uFlicker.value = 0.92 + 0.08 * Math.sin(time * 11);
  }

  function clear() {
    lanterns.length = 0;
    halos.count = 0; halos.visible = false;
    if (!bell) for (const l of uniforms.uLanterns.value) l.w = 0;
  }

  function dispose() {
    clear();
    halos.removeFromParent();
    haloGeo.dispose(); haloMat.dispose();
  }

  return { lanterns, add, kick, drop, shatter, strike, hitBy, update, clear, dispose, materials: [haloMat] };
}
