import {
  DataTexture,
  LinearFilter,
  InstancedMesh,
  DynamicDrawUsage,
  SphereGeometry,
  ShaderMaterial,
  Object3D,
  Color,
  MeshBasicMaterial,
  IcosahedronGeometry,
  RingGeometry,
  DoubleSide,
} from '@iwsdk/core';
import { vec, TAU } from './models.js';
import { flight, clamp } from './flight.js';
import { tube, surfaceVertex, surfaceFragment } from './tube.js';

// RG stores amount and depth on facades. BA is the corresponding xz
// projection for roads and sloping roofs. Dry and advect at only 12 Hz.
export function wetMap() {
  const N = 192,
    a = new Uint8Array(N * N * 4),
    texture = new DataTexture(a, N, N);
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  let next = 0,
    life = 0;
  function stamp(x, y, depth, ch, r) {
    const cx = Math.round(x * N),
      cy = Math.round(y * N);
    for (let j = Math.max(0, cy - r); j <= Math.min(N - 1, cy + r); j++) {
      for (let i = Math.max(0, cx - r); i <= Math.min(N - 1, cx + r); i++) {
        const d = ((cx - i) ** 2 + (cy - j) ** 2) / (r * r);
        if (d >= 1) continue;
        const k = (i + j * N) * 4 + ch;
        a[k] = Math.min(255, a[k] + 54 * (1 - d));
        a[k + 1] = Math.round(clamp(depth) * 255);
      }
    }
    life = 9;
  }
  function paint(p, n) {
    if (Math.abs(n.y) < 0.85) stamp(p.x / 3 + 0.5, (p.y + 0.6) / 1.5, -p.z / 2, 0, 5);
    if (Math.abs(n.y) > 0.3) {
      stamp(p.x / 3 + 0.5, -p.z / 2, (p.y + 0.6) / 1.5, 2, 6);
    } else if (p.y > -0.3 && p.z < -0.54) {
      // Run-off collects along the kerb below vertical contacts.
      stamp(p.x / 3 + 0.5, (-p.z - 0.045) / 2, 0.286 / 1.5, 2, 4);
    }
  }
  function update(dt) {
    if (life <= 0 || (next -= dt) > 0) return;
    next = 1 / 12;
    life -= next;
    for (let i = 0; i < a.length; i += 4) {
      if (a[i] > 0) {
        a[i] = Math.max(0, a[i] - 4);
        const j = i - 4 * N;
        if (j >= 0 && a[i] > 105 && a[j] < a[i] - 6 && ((i / 4) % N) % 4 === 1) {
          a[j] = a[i] - 6;
          a[j + 1] = a[i + 1];
        }
      }
      if (a[i + 2] > 0) a[i + 2] = Math.max(0, a[i + 2] - 4);
    }
    texture.needsUpdate = true;
  }
  return { texture, paint, update };
}

function instances(root, geo, material, n) {
  const mesh = new InstancedMesh(geo, material, n);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = 0;
  root.add(mesh);
  return mesh;
}

export function effects(root, inside, uniforms, scale) {
  const water = new ShaderMaterial({
    uniforms,
    vertexShader: surfaceVertex,
    fragmentShader: surfaceFragment,
    transparent: true,
    depthWrite: true,
  });
  const rain = instances(root, new SphereGeometry(1, 6, 4), water, 192);
  rain.renderOrder = 4;
  const mist = instances(
    inside,
    new IcosahedronGeometry(1, 1),
    new MeshBasicMaterial({ transparent: true, opacity: 0.52, depthWrite: false }),
    64,
  );
  mist.renderOrder = 6;
  const crown = instances(
    inside,
    new RingGeometry(0.13, 1, 21, 3),
    new ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      forceSinglePass: true,
      vertexShader: `
    uniform float time;
    varying float s;
    void main(){
      s=length(position.xy);
      float a=atan(position.y,position.x);
      float peak=.5+.25*sin(7.*a+time*31.)+.25*cos(11.*a-time*18.);
      vec3 p=vec3(position.xy*(.62+peak*.55),s*s*(.11+.54*peak));
      gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);
    }`,
      fragmentShader: `
    varying float s;
    void main(){
      gl_FragColor=vec4(.55+.4*s,.91,1.,.74-.45*s+.5*smoothstep(.85,1.,s));
      #include <colorspace_fragment>
    }`,
    }),
    12,
  );
  crown.renderOrder = 5;
  const obj = new Object3D(),
    up = vec(0, 1, 0),
    out = vec(0, 0, 1),
    temp = vec(),
    color = new Color();
  const slots = (n) => Array.from({ length: n }, () => ({ p: vec(), v: vec(), ttl: 0, max: 1, r: 0, c: 0 }));
  const drops = slots(192),
    puffs = slots(64),
    fans = slots(12);
  let di = 0,
    pi = 0,
    fi = 0,
    cooldown = 0,
    drip = 0,
    ripple = 0;
  const rng = Math.random;
  function drop(p, v, r, ttl) {
    const a = drops[di++ % drops.length];
    a.p.copy(p);
    a.v.copy(v);
    a.r = r;
    a.max = a.ttl = ttl;
  }
  function puff(p, c = 0xe1efff, r = 0.027, vy = 0.32) {
    const a = puffs[pi++ % puffs.length];
    a.p.copy(p);
    a.v.set((rng() - 0.5) * 0.14, vy * (0.7 + rng() * 0.6), rng() * 0.08);
    a.r = r;
    a.c = c;
    a.max = a.ttl = 0.42 + rng() * 0.47;
  }
  function splash(h, power) {
    if (cooldown > 0) return;
    cooldown = 0.021;
    const canal = h.target.material === 'canal',
      metal = h.target.material === 'metal';
    const hard = h.target.material === 'glass' || h.target.material === 'stone';
    const soft = h.target.material === 'cloth' || h.target.material === 'wood';
    const rebound = metal ? 1.6 : canal ? 1.25 : hard ? 0.99 : soft ? 0.44 : 0.76;
    const a = fans[fi++ % fans.length];
    a.p.copy(h.p).addScaledVector(h.n, 0.003);
    a.v.copy(h.n);
    a.r = (canal ? 0.089 : metal ? 0.045 : 0.062) * power;
    a.max = a.ttl = 0.105;
    if (canal) {
      uniforms.ripples.value[ripple++ % 4].set(h.p.x, h.p.z, uniforms.time.value);
    }
    const vn = h.v.dot(h.n);
    for (let i = 0; i < (canal ? 10 : 7); i++) {
      temp.set(rng() - 0.5, rng() - 0.5, rng() - 0.5);
      temp
        .addScaledVector(h.n, -temp.dot(h.n))
        .normalize()
        .multiplyScalar((0.3 + rng() * 0.95) * power);
      temp.addScaledVector(h.v, 0.098).addScaledVector(h.n, -vn * 0.098 + 0.15 + rng() * rebound);
      drop(a.p, temp, 0.0017 + 0.005 * rng(), 0.12 + rng() * 0.27);
    }
    if (h.target.material === 'roof' && drip <= 0) {
      drip = 0.11;
      temp.set(0.01, -0.1, 0.025);
      const e = h.target.eave;
      if (e) {
        e.x = clamp(h.p.x, h.target.p.x - h.target.r.x, h.target.p.x + h.target.r.x);
        drop(e, temp, 0.006, 0.32);
      }
    }
  }
  function update(dt) {
    cooldown -= dt;
    drip -= dt;
    rain.count = mist.count = crown.count = 0;
    for (const a of drops) {
      if ((a.ttl -= dt) <= 0) continue;
      a.v.y -= (dt * 9.81) / scale;
      a.p.addScaledVector(a.v, dt);
      if (a.p.y < -0.422 && a.p.z < 0) {
        a.ttl = 0;
        continue;
      }
      const r = a.r * Math.min(1, a.ttl * 15);
      obj.position.copy(a.p);
      obj.quaternion.setFromUnitVectors(up, temp.copy(a.v).normalize());
      obj.scale.set(r, r * (1 + Math.min(3, a.v.length() * 0.54)), r);
      obj.updateMatrix();
      rain.setMatrixAt(rain.count++, obj.matrix);
    }
    for (const a of puffs) {
      if ((a.ttl -= dt) <= 0) continue;
      obj.position.copy(a.p.addScaledVector(a.v, dt));
      obj.scale.setScalar(a.r * Math.sin(Math.PI * (0.16 + 0.84 * (1 - a.ttl / a.max))));
      obj.updateMatrix();
      mist.setColorAt(mist.count, color.setHex(a.c));
      mist.setMatrixAt(mist.count++, obj.matrix);
    }
    for (const a of fans) {
      if ((a.ttl -= dt) <= 0) continue;
      obj.position.copy(a.p);
      obj.quaternion.setFromUnitVectors(out, a.v);
      const f = a.ttl / a.max,
        r = a.r * (1.25 - f);
      obj.scale.set(r, r, r * f);
      obj.updateMatrix();
      crown.setMatrixAt(crown.count++, obj.matrix);
    }
    if (mist.instanceColor) mist.instanceColor.needsUpdate = true;
    mist.instanceMatrix.needsUpdate = rain.instanceMatrix.needsUpdate = crown.instanceMatrix.needsUpdate = true;
  }
  // Establish instance color before prewarming.
  mist.setColorAt(0, color);
  return { splash, puff, drop, update };
}

export function jet(root, uniforms, scale, scene, hit, fx) {
  const flow = flight(scene, scale, hit);
  const skin = tube(root, uniforms, flow.pool.length * 3 + 3, 10);
  const mouth = vec(),
    v = vec(),
    p = vec(),
    a = vec(),
    b = vec(),
    y = vec(0, 1, 0);
  let scatter = 0;
  function update(dt, t, open, lip, dir) {
    mouth.copy(lip).divideScalar(scale);
    flow.advance(dt, open, mouth, dir);
    const radius = 0.0136 / scale;
    let k = 0;
    scatter -= dt;
    for (let strand = 0; strand < 3; strand++) {
      let last = null;
      if (open && !strand) {
        const r = skin.rings[k++];
        r.first = true;
        r.r = radius;
        r.u = 0;
        r.p.copy(mouth);
      }
      for (let i = 0; i < flow.pool.length; i++) {
        const s = flow.at(i);
        if (!s.active || (strand && s.age < 0.045)) {
          last = null;
          continue;
        }
        const r = skin.rings[k++],
          u = s.age,
          chaos = clamp((u - 0.045) * 6.1);
        r.u = u;
        r.first = last
          ? last.serial !== s.serial + 1 || last.end || last.p.distanceToSquared(s.p) > 0.049
          : !!(strand || !open || i || flow.serial !== s.serial);
        r.r =
          radius *
          s.strength *
          (1 - 0.41 * chaos) *
          (0.98 + 0.095 * Math.sin(u * 91 - t * 24) + chaos * 0.23 * Math.sin(s.serial * 0.54));
        r.p.copy(s.p);
        if (strand) {
          a.crossVectors(s.v, y).normalize();
          b.crossVectors(a, s.v).normalize();
          const phase = s.serial * 0.17 + strand * 2.9 + t * 5;
          const offset = radius * (0.61 + chaos * (1.96 + 0.57 * Math.sin(phase)));
          r.p.addScaledVector(a, Math.cos(phase) * offset).addScaledVector(b, Math.sin(phase) * offset);
          r.r *= 0.255 + 0.16 * Math.cos(phase);
        } else if (scatter <= 0 && u > 0.04 && !s.end && Math.random() < 0.21) {
          scatter = 0.012;
          for (let j = 0; j < 3; j++) {
            const angle = Math.random() * TAU;
            p.set(Math.cos(angle), Math.sin(angle), Math.random() - 0.5);
            v.copy(s.v)
              .multiplyScalar(0.81 + 0.17 * Math.random())
              .addScaledVector(p, 0.25 + Math.random() * 0.53);
            fx.drop(s.p, v, (0.0012 + Math.random() * 0.0027) / scale, 0.04 + Math.random() * 0.064);
          }
        }
        last = s;
      }
    }
    skin.draw(k, t);
  }
  return { update, flow, mouth, mesh: skin.mesh };
}
