// Floor is Lava: effects in the room, each one pool made once:
//   sparks (geysers, bursts, fireworks, heart shards),
//   hazards (one instanced mesh per hazard shape, the world's one shown),
//   shock rings (a ripple where you step off a stone, the shockwave round
//   your wrist when you grab a gem, the portal ring sweeping up at a world
//   shift),
//   the Sanctuary beacon (a golden beam up to the ceiling),
//   the Space Laser Ring (a glowing band racing out from the core at head
//   height) and
//   a soft warm-red glow round the edge of your view when you lose a heart
//   (it never moves the camera).
import {
  Mesh, InstancedMesh, OctahedronGeometry, SphereGeometry, RingGeometry, CylinderGeometry, PlaneGeometry, IcosahedronGeometry,
  MeshBasicMaterial, MeshStandardMaterial, ShaderMaterial, AdditiveBlending, DoubleSide, Matrix4, Vector3, Quaternion, Color, Euler,
} from '@iwsdk/core';

const SPARKS = 480, HAZARDS = 6, SHOCKS = 10;

function hazardGeometry(shape) {
  if (shape === 'jelly') { const g = new SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.6); g.scale(1, 0.8, 1); return g; }
  if (shape === 'shard') { const g = new OctahedronGeometry(1, 0); g.scale(0.55, 1.4, 0.55); return g; }
  if (shape === 'blob') return new IcosahedronGeometry(1, 2);
  return new SphereGeometry(1, 22, 14);
}

export function createFx(parent, worlds) {
  const disp = [];
  const keep = (...xs) => { disp.push(...xs); return xs[0]; };
  const _c = new Color(), _m = new Matrix4(), _q = new Quaternion(), _p = new Vector3(), _s = new Vector3(), _e = new Euler(), _x = new Vector3(1, 0, 0);

  // ---- sparks ----
  const sGeo = keep(new OctahedronGeometry(1, 0));
  const sMat = keep(new MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
  const sparks = new InstancedMesh(sGeo, sMat, SPARKS); sparks.frustumCulled = false; sparks.renderOrder = 6; parent.add(sparks);
  const S = new Float32Array(SPARKS * 10); // x y z vx vy vz life max size grav
  let sNext = 0, sLive = 0;
  for (let i = 0; i < SPARKS; i++) { sparks.setColorAt(i, _c.set(0xffffff)); sparks.setMatrixAt(i, _m.makeScale(0, 0, 0)); }
  function spark(x, y, z, vx, vy, vz, color, size, life, grav) {
    const i = sNext, o = i * 10; sNext = (sNext + 1) % SPARKS;
    S[o] = x; S[o + 1] = y; S[o + 2] = z; S[o + 3] = vx; S[o + 4] = vy; S[o + 5] = vz; S[o + 6] = life; S[o + 7] = life; S[o + 8] = size; S[o + 9] = grav;
    sparks.setColorAt(i, _c.set(color));
    sLive = 1;
  }
  // a burst: n sparks from p, speed sp, upward bias up
  function burst(x, y, z, n, colors, sp = 1, size = 0.014, life = 0.8, up = 0.5, grav = 3) {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * 6.283, b = Math.acos(2 * Math.random() - 1), v = sp * (0.4 + Math.random() * 0.6);
      spark(x, y, z, Math.sin(b) * Math.cos(a) * v, Math.cos(b) * v * 0.7 + up * sp, Math.sin(b) * Math.sin(a) * v, colors[k % colors.length], size * (0.6 + Math.random() * 0.8), life * (0.7 + Math.random() * 0.6), grav);
    }
  }
  // a geyser: a column shooting up from the floor point, well past knee height
  function geyser(x, y, z, n, colors) {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * 6.283, r = Math.random() * 0.14;
      spark(x + Math.cos(a) * r, y, z + Math.sin(a) * r, Math.cos(a) * 0.45 * Math.random(), 2.6 + Math.random() * 2.2, Math.sin(a) * 0.45 * Math.random(), colors[k % colors.length], 0.014 + Math.random() * 0.016, 0.8 + Math.random() * 0.5, 4.5);
    }
  }
  function firework(x, y, z, color) { burst(x, y, z, 46, [color, 0xffffff, color], 1.5, 0.012, 1.3, 0.1, 1.2); }

  // ---- hazards: one mesh per world, its own shape and colour ----
  const hz = worlds.map(w => {
    const h = w.hazardConfig;
    if (h.kind === 'ring') return null;
    const geo = keep(hazardGeometry(h.shape));
    const mat = keep(new MeshStandardMaterial({ color: h.color, emissive: h.emissive, emissiveIntensity: 0.9, roughness: 0.15, metalness: 0.1, transparent: true, opacity: h.shape === 'jelly' ? 0.8 : 0.92, side: h.shape === 'jelly' ? DoubleSide : 0 }));
    const m = new InstancedMesh(geo, mat, HAZARDS); m.frustumCulled = false; m.count = 0; m.visible = false; parent.add(m);
    return m;
  });

  // ---- shock rings (flat; each has its own axis) ----
  const rGeo = keep(new RingGeometry(0.86, 1, 48)); // in the xy plane: faces +z
  const rMat = keep(new MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, toneMapped: false }));
  const shocks = new InstancedMesh(rGeo, rMat, SHOCKS); shocks.frustumCulled = false; shocks.renderOrder = 6; parent.add(shocks);
  const R = [];
  for (let i = 0; i < SHOCKS; i++) { R.push({ on: false, x: 0, y: 0, z: 0, r0: 0, r1: 0, vy: 0, t: 0, life: 1, col: new Color(), up: true }); shocks.setColorAt(i, _c.set(0xffffff)); }
  let rNext = 0;
  // a ring at p growing from r0 to r1 over life s; flat on the floor (up) or
  // facing the wall; vy: rises (the portal ring)
  function shock(x, y, z, color, r0, r1, life, up = true, vy = 0) {
    const r = R[rNext]; rNext = (rNext + 1) % SHOCKS;
    Object.assign(r, { on: true, x, y, z, r0, r1, life, t: 0, up, vy }); r.col.set(color);
  }

  // ---- the Sanctuary beacon ----
  const bGeo = keep(new CylinderGeometry(0.16, 0.3, 1, 20, 1, true)); bGeo.translate(0, 0.5, 0);
  const bMat = keep(new ShaderMaterial({
    transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide,
    uniforms: { uT: { value: 0 }, uA: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uT, uA; varying vec2 vUv;
      void main() {
        float stripes = 0.65 + 0.35 * sin(vUv.y * 30.0 - uT * 6.0);
        float fade = (1.0 - vUv.y * 0.7) * (0.6 + 0.4 * sin(vUv.x * 6.283 * 3.0 + uT * 2.0));
        vec3 c = mix(vec3(1.0, 0.75, 0.2), vec3(1.0, 0.96, 0.78), stripes * 0.5);
        gl_FragColor = vec4(c * stripes * fade * uA, 1.0);
      }`,
  }));
  const beacon = new Mesh(bGeo, bMat); beacon.visible = false; beacon.renderOrder = 7; beacon.frustumCulled = false; parent.add(beacon);

  // ---- the Space Laser Ring: a band of light racing out from the core ----
  const lGeo = keep(new CylinderGeometry(1, 1, 0.035, 72, 1, true, -Math.PI / 2, Math.PI));
  const lMat = keep(new MeshBasicMaterial({ color: 0xff3ad8, transparent: true, opacity: 0.9, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, toneMapped: false }));
  const laser = new Mesh(lGeo, lMat); laser.visible = false; laser.renderOrder = 7; laser.frustumCulled = false; parent.add(laser);

  // ---- the warm-red edge glow, a little card just in front of the eyes ----
  const vMat = keep(new ShaderMaterial({
    transparent: true, blending: AdditiveBlending, depthWrite: false, depthTest: false,
    uniforms: { uA: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uA; varying vec2 vUv;
      void main() {
        float d = length((vUv - 0.5) * vec2(1.0, 1.15));
        float a = smoothstep(0.22, 0.5, d);
        gl_FragColor = vec4(vec3(1.0, 0.28, 0.12) * a * uA, 1.0);
      }`,
  }));
  const vignette = new Mesh(keep(new PlaneGeometry(0.62, 0.52)), vMat); vignette.visible = false; vignette.renderOrder = 999; vignette.frustumCulled = false; parent.add(vignette);
  let vigT = 9;

  let cur = 0, warm = 3;
  return {
    spark, burst, geyser, firework, shock,
    setWorld(i) { cur = i; hz.forEach((m, k) => { if (m) m.visible = false; }); },
    // hazards: list of {on, x, y, z, r, seed, spin}; drawn with the current world's mesh
    hazards(list, t) {
      const m = hz[cur];
      if (warm > 0) {
        warm--;
        hz.forEach((o, k) => { if (o && k !== cur) { o.visible = warm > 0; o.count = 1; o.setMatrixAt(0, _m.makeScale(1e-5, 1e-5, 1e-5)); o.instanceMatrix.needsUpdate = true; } });
      }
      if (!m) return;
      let n = 0;
      for (const b of list) {
        if (!b.on) continue;
        _p.set(b.x, b.y, b.z); const w = 1 + 0.07 * Math.sin(t * 7 + b.seed);
        _q.setFromEuler(_e.set(0, b.spin, Math.sin(t * 2 + b.seed) * 0.15));
        _s.set(b.r * w, b.r / w, b.r * w); m.setMatrixAt(n++, _m.compose(_p, _q, _s));
      }
      m.count = n; m.instanceMatrix.needsUpdate = true; m.visible = n > 0;
    },
    // the beacon at (x, z) on the floor (y), a: 0..1
    beacon(x, y, z, a, t) {
      beacon.visible = a > 0.01; if (!beacon.visible) return;
      beacon.position.set(x, y, z); beacon.scale.set(1, 2.8, 1); bMat.uniforms.uA.value = a; bMat.uniforms.uT.value = t;
    },
    // the laser ring: centre (x, y, z), radius r, a: brightness (0 hides)
    laser(x, y, z, r, a, color) {
      laser.visible = a > 0.01; if (!laser.visible) return;
      laser.position.set(x, y, z); laser.scale.set(Math.max(0.01, r), 1, Math.max(0.01, r)); lMat.opacity = a; lMat.color.set(color);
    },
    hurt() { vigT = 0; },
    // eye: position, q: head orientation (both in this group's frame)
    update(dt, t, eye, q) {
      vigT += dt;
      const va = vigT < 1.1 ? Math.sin(Math.min(1, vigT / 0.12) * Math.PI / 2) * (1 - Math.max(0, vigT - 0.12) / 0.98) : 0;
      vignette.visible = va > 0.01;
      if (vignette.visible) {
        vMat.uniforms.uA.value = va * 0.85;
        vignette.position.set(0, 0, -0.2).applyQuaternion(q).add(eye); vignette.quaternion.copy(q);
      }
      // sparks
      if (sLive) {
        let alive = 0;
        for (let i = 0; i < SPARKS; i++) {
          const o = i * 10;
          if (S[o + 6] <= 0) continue;
          S[o + 6] -= dt;
          if (S[o + 6] <= 0) { sparks.setMatrixAt(i, _m.makeScale(0, 0, 0)); continue; }
          alive++;
          S[o + 4] -= S[o + 9] * dt;
          const drag = Math.exp(-1.2 * dt); S[o + 3] *= drag; S[o + 5] *= drag;
          S[o] += S[o + 3] * dt; S[o + 1] += S[o + 4] * dt; S[o + 2] += S[o + 5] * dt;
          const k = S[o + 6] / S[o + 7];
          _p.set(S[o], S[o + 1], S[o + 2]); _q.identity(); _s.setScalar(S[o + 8] * Math.min(1, k * 2.2));
          sparks.setMatrixAt(i, _m.compose(_p, _q, _s));
        }
        sparks.instanceMatrix.needsUpdate = true; sparks.instanceColor.needsUpdate = true;
        sLive = alive;
      }
      sparks.visible = sLive > 0;
      // shock rings
      let n = 0;
      for (let i = 0; i < SHOCKS; i++) {
        const r = R[i];
        if (!r.on) continue;
        r.t += dt;
        const k = r.t / r.life;
        if (k >= 1) { r.on = false; continue; }
        const e = 1 - Math.pow(1 - k, 2.2), rad = r.r0 + (r.r1 - r.r0) * e;
        _p.set(r.x, r.y + r.vy * r.t, r.z);
        if (r.up) _q.setFromAxisAngle(_x, -Math.PI / 2); else _q.identity();
        _s.set(rad, rad, 1); shocks.setMatrixAt(n, _m.compose(_p, _q, _s));
        shocks.setColorAt(n, _c.copy(r.col).multiplyScalar((1 - k) * 1.2)); n++;
      }
      shocks.count = n; shocks.visible = n > 0;
      if (n) { shocks.instanceMatrix.needsUpdate = true; shocks.instanceColor.needsUpdate = true; }
      void t;
    },
    live() { let n = 0; for (let i = 0; i < SPARKS; i++) if (S[i * 10 + 6] > 0) n++; return n; },
    dispose() {
      for (const m of [sparks, shocks, ...hz.filter(Boolean)]) { m.removeFromParent(); m.dispose(); }
      for (const m of [beacon, laser, vignette]) m.removeFromParent();
      for (const d of disp) d.dispose();
    },
  };
}
