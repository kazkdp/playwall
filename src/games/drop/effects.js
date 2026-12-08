// Terrarium Drop: pooled effects with no per-frame allocation.
// - one InstancedMesh of small gems for merge sparkles, confetti, fireworks
//   and chain fireflies (one draw call);
// - bouncy text badges ("2x CHAIN!", "+64") as canvas sprites from a small pool;
// - soft blob shadows on the floor for fruit rolling about the room.
import {
  InstancedMesh, OctahedronGeometry, PlaneGeometry, MeshBasicMaterial, Sprite, SpriteMaterial, CanvasTexture,
  SRGBColorSpace, Matrix4, Vector3, Quaternion, Euler, Color, DynamicDrawUsage, AdditiveBlending,
} from '@iwsdk/core';
import { textures, RAINBOW, easeOutBack, clamp01 } from '../kit.js';

const SPARK = 0, CONFETTI = 1, FIREFLY = 2;

export function createParticles(parent, max = 420) {
  const geo = new OctahedronGeometry(1, 0);
  const mat = new MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const mesh = new InstancedMesh(geo, mat, max);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage); mesh.frustumCulled = false;
  const zero = new Matrix4().makeScale(0, 0, 0), white = new Color(1, 1, 1);
  for (let i = 0; i < max; i++) { mesh.setMatrixAt(i, zero); mesh.setColorAt(i, white); }
  mesh.instanceColor.setUsage(DynamicDrawUsage);
  parent.add(mesh);
  // per particle: x y z vx vy vz age life size grav drag kind spin
  const F = 13, d = new Float32Array(max * F);
  let cursor = 0, active = 0;
  const m = new Matrix4(), q = new Quaternion(), e = new Euler(), p = new Vector3(), s = new Vector3(), c = new Color();

  function spawn(x, y, z, vx, vy, vz, color, size, life, grav, drag, kind) {
    const i = cursor; cursor = (cursor + 1) % max;
    const o = i * F;
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = vx; d[o + 4] = vy; d[o + 5] = vz;
    d[o + 6] = 0; d[o + 7] = life; d[o + 8] = size; d[o + 9] = grav; d[o + 10] = drag; d[o + 11] = kind; d[o + 12] = Math.random() * 6;
    mesh.setColorAt(i, c.setHex(color));
    mesh.instanceColor.needsUpdate = true;
  }
  const api = {
    // a burst of sparkles in colour (and some white)
    burst(x, y, z, color, n = 18, speed = 0.5, size = 0.007) {
      for (let i = 0; i < n; i++) {
        const th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1), v = speed * (0.35 + Math.random() * 0.65);
        spawn(x, y, z, Math.sin(ph) * Math.cos(th) * v, Math.abs(Math.cos(ph)) * v * 0.8 + v * 0.3, Math.sin(ph) * Math.sin(th) * v,
          i % 4 === 0 ? 0xffffff : color, size * (0.6 + Math.random() * 0.8), 0.5 + Math.random() * 0.5, -1.6, 1.5, SPARK);
      }
    },
    // rainbow confetti (a new best score, the trophy, Play Again)
    confetti(x, y, z, n = 80, speed = 1.3) {
      for (let i = 0; i < n; i++) {
        const th = Math.random() * Math.PI * 2, v = speed * (0.4 + Math.random() * 0.6);
        spawn(x, y, z, Math.cos(th) * v * 0.6, v * (0.8 + Math.random() * 0.6), Math.sin(th) * v * 0.6,
          RAINBOW[i % RAINBOW.length], 0.009 + Math.random() * 0.006, 2.2 + Math.random() * 1.2, -1.3, 1.1, CONFETTI);
      }
    },
    // glowing fireflies drifting up towards the ceiling (chain combos)
    fireflies(x, y, z, n = 24) {
      for (let i = 0; i < n; i++) {
        const th = Math.random() * Math.PI * 2, v = 0.15 + Math.random() * 0.25;
        spawn(x + (Math.random() - 0.5) * 0.2, y, z + (Math.random() - 0.5) * 0.2, Math.cos(th) * v * 0.5, 0.35 + Math.random() * 0.45, Math.sin(th) * v * 0.5,
          i % 3 ? 0xfff3a0 : 0xb8ff8a, 0.006 + Math.random() * 0.004, 3.5 + Math.random() * 2.5, 0.02, 0.35, FIREFLY);
      }
    },
    // a firework: a ring of rainbow sparks plus a white flash core
    firework(x, y, z, n = 90) {
      for (let i = 0; i < n; i++) {
        const th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1), v = 0.9 + Math.random() * 0.5;
        spawn(x, y, z, Math.sin(ph) * Math.cos(th) * v, Math.cos(ph) * v + 0.4, Math.sin(ph) * Math.sin(th) * v,
          RAINBOW[i % RAINBOW.length], 0.008 + Math.random() * 0.006, 1.2 + Math.random() * 0.6, -0.9, 1.4, SPARK);
      }
    },
    get active() { return active; },
    update(dt, t) {
      active = 0;
      for (let i = 0; i < max; i++) {
        const o = i * F;
        if (d[o + 7] <= 0) continue;
        d[o + 6] += dt;
        const age = d[o + 6], life = d[o + 7];
        if (age >= life) { d[o + 7] = 0; mesh.setMatrixAt(i, zero); continue; }
        active++;
        const kind = d[o + 11], drag = Math.exp(-d[o + 10] * dt);
        d[o + 3] *= drag; d[o + 4] = d[o + 4] * drag + d[o + 9] * dt; d[o + 5] *= drag;
        if (kind === FIREFLY) { d[o + 3] += Math.sin(t * 2.3 + i) * 0.08 * dt; d[o + 5] += Math.cos(t * 1.9 + i) * 0.08 * dt; }
        d[o] += d[o + 3] * dt; d[o + 1] += d[o + 4] * dt; d[o + 2] += d[o + 5] * dt;
        const k = age / life;
        let sz = d[o + 8];
        if (kind === SPARK) sz *= 1 - k * 0.8;
        else if (kind === FIREFLY) sz *= Math.min(1, age * 3) * (1 - k * k) * (0.7 + 0.3 * Math.sin(t * 9 + i * 1.7));
        else sz *= k > 0.8 ? (1 - k) * 5 : 1;
        const sp = d[o + 12] + age * (kind === CONFETTI ? 7 : 3);
        e.set(sp, sp * 0.7, 0); q.setFromEuler(e);
        s.set(sz, kind === CONFETTI ? sz * 0.25 : sz, sz);
        m.compose(p.set(d[o], d[o + 1], d[o + 2]), q, s);
        mesh.setMatrixAt(i, m);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
    dispose() { geo.dispose(); mat.dispose(); mesh.dispose(); },
  };
  return api;
}

// Bouncy text badges in the air ("2x CHAIN!", "+64").
export function createBadges(parent, n = 4) {
  const pool = [];
  for (let i = 0; i < n; i++) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 192;
    const tex = new CanvasTexture(c); tex.colorSpace = SRGBColorSpace;
    const mat = new SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false, toneMapped: false });
    const sp = new Sprite(mat); sp.visible = false; sp.renderOrder = 20; parent.add(sp);
    pool.push({ c, tex, mat, sp, t: 0, life: 0, x: 0, y: 0, z: 0, w: 0.2, rise: 0.1 });
  }
  let next = 0;
  return {
    // text, position, width (m), colours
    show(text, x, y, z, { w = 0.2, color = '#ffffff', glow = '#7dffd0', life = 1.3, rise = 0.12 } = {}) {
      const b = pool[next]; next = (next + 1) % pool.length;
      const g = b.c.getContext('2d');
      g.clearRect(0, 0, 512, 192);
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 120px sans-serif';
      g.lineWidth = 14; g.strokeStyle = 'rgba(10,20,30,0.85)'; g.strokeText(text, 256, 100);
      g.shadowColor = glow; g.shadowBlur = 26; g.fillStyle = color; g.fillText(text, 256, 100);
      g.shadowBlur = 0;
      b.tex.needsUpdate = true;
      Object.assign(b, { t: 0, life, x, y, z, w, rise });
      b.sp.visible = true;
    },
    update(dt) {
      for (const b of pool) {
        if (!b.sp.visible) continue;
        b.t += dt;
        const k = b.t / b.life;
        if (k >= 1) { b.sp.visible = false; continue; }
        const s = b.w * easeOutBack(clamp01(b.t / 0.35));
        b.sp.scale.set(s, s * 0.375, 1);
        b.sp.position.set(b.x, b.y + b.rise * Math.sqrt(k), b.z);
        b.mat.opacity = k > 0.7 ? (1 - k) / 0.3 : 1;
      }
    },
    dispose() { for (const b of pool) { b.tex.dispose(); b.mat.dispose(); } },
  };
}

// Soft dark blobs on the floor under fruit rolling about the room.
export function createFloorShadows(parent, max = 64) {
  const geo = new PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
  const mat = new MeshBasicMaterial({ map: textures().glow, color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false });
  const mesh = new InstancedMesh(geo, mat, max);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage); mesh.frustumCulled = false; mesh.count = 0; mesh.renderOrder = 1;
  parent.add(mesh);
  const m = new Matrix4();
  let n = 0;
  return {
    begin() { n = 0; },
    add(x, y, z, size) { if (n >= max || size <= 0.001) return; m.makeScale(size, 1, size); m.setPosition(x, y, z); mesh.setMatrixAt(n++, m); },
    end() { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; },
    dispose() { geo.dispose(); mat.dispose(); mesh.dispose(); },
  };
}

export const addGlow = (color, opacity = 0.6) => new MeshBasicMaterial({ map: textures().glow, color, transparent: true, opacity, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
