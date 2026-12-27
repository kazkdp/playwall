// Paint splashes & grand mid-air gouache explosions for Throw!.
// - Wall splash: flash, ball squash, wet shine splat, crown of droplets, drips on hard throws.
// - Floor splash: flat non-bouncing paint burst + droplet crown that fades cleanly after 2.4 s.
// - Mid-air creature impact (`airSplash`): 3 big opaque gouache splat decals (0.55-0.95 m
//   so they pop crisply against bright passthrough!), expanding pigment shockwave ring,
//   and 36-48 chunky velocity-stretched paint globs bursting outward!
// - Wrong-colour puff (`wrongPuff`): playful harmless powder puff when a mismatched ball hits.
// - Ballistic flight wake (`trailDrop`): chunky shrinking paint beads behind thrown balls
//   and returning coloured creatures.
import {
  Group, Mesh, InstancedMesh, PlaneGeometry, SphereGeometry, MeshBasicMaterial, MeshStandardMaterial,
  CanvasTexture, SRGBColorSpace, Color, Object3D, AdditiveBlending, DynamicDrawUsage, DoubleSide, Vector3,
} from '@iwsdk/core';
import { rand, pick, clamp01, easeOutBack, sfx, textures, RAINBOW } from '../kit.js';
import { accentColorFor } from './paper-roster.js';

let shapes = null;
export function splatCanvases() {
  if (shapes) return shapes;
  shapes = [0, 1, 2, 3].map(() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'); g.fillStyle = '#fff';
    const blob = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
    blob(64, 64, 30);
    for (let i = 0; i < 9; i++) { const a = rand(0, Math.PI * 2), d = rand(18, 34); blob(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, rand(8, 16)); }
    for (let i = 0; i < 5; i++) {
      const a = rand(0, Math.PI * 2), d0 = 26, d1 = rand(40, 54);
      g.lineWidth = rand(4, 7); g.strokeStyle = '#fff'; g.lineCap = 'round';
      g.beginPath(); g.moveTo(64 + Math.cos(a) * d0, 64 + Math.sin(a) * d0); g.lineTo(64 + Math.cos(a) * d1, 64 + Math.sin(a) * d1); g.stroke();
      blob(64 + Math.cos(a) * d1, 64 + Math.sin(a) * d1, rand(4, 6));
    }
    for (let i = 0; i < 7; i++) { const a = rand(0, Math.PI * 2), d = rand(42, 60); blob(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, rand(2, 4.5)); }
    return c;
  });
  return shapes;
}
function dripCanvas() {
  const c = document.createElement('canvas'); c.width = 32; c.height = 128;
  const g = c.getContext('2d'); g.fillStyle = '#fff';
  g.beginPath(); g.moveTo(10, 0); g.lineTo(22, 0); g.lineTo(19, 112); g.lineTo(13, 112); g.closePath(); g.fill();
  g.beginPath(); g.arc(16, 114, 9, 0, Math.PI * 2); g.fill();
  return c;
}

const MAX_DROPS = 440, MAX_STUCK = 40;
const G = 5.5;
const _up = new Vector3(0, 1, 0), _dir = new Vector3(), _u = new Vector3(), _v = new Vector3();
const _zAxis = new Vector3(0, 0, 1), _velDir = new Vector3();

export function createSplash({ parent, paint, dot, drip, inside, floor }) {
  const group = new Group(); parent.add(group);
  const texs = splatCanvases().map(c => { const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t; });
  const dripTex = new CanvasTexture(dripCanvas()); dripTex.colorSpace = SRGBColorSpace;
  const plane = new PlaneGeometry(1, 1);
  const dripGeo = new PlaneGeometry(1, 1).translate(0, -.5, 0);
  const blobGeo = new SphereGeometry(1, 16, 10);
  // Single instanced mesh for all 3D chunky paint globs & ballistic trail beads
  const drops = new InstancedMesh(new SphereGeometry(1, 8, 6), new MeshBasicMaterial({ toneMapped: false }), MAX_DROPS);
  drops.instanceMatrix.setUsage(DynamicDrawUsage); drops.count = 0; drops.frustumCulled = false; drops.renderOrder = 7;
  drops.setColorAt(0, new Color()); group.add(drops);
  const live = [], parts = [], stuck = [], airLive = [], floorLive = [];
  const dummy = new Object3D(), col = new Color();
  let layer = 0;

  function splash(x, y, color, speed, { dx = 0, dy = 0, big = 1, quiet = false } = {}) {
    const k = clamp01((speed - .3) / 4);
    const size = (.12 + .14 * k) * big;
    const rot = Math.atan2(dy, dx) || rand(0, Math.PI * 2);
    const stretch = 1 + .45 * k * Math.min(1, Math.hypot(dx, dy) / Math.max(.5, speed) * 2);
    const shape = Math.floor(rand(0, 4));
    const z = .003 + (layer = (layer + 1) % 400) * .00002;
    const isIn = inside(x, y);
    const flash = new Mesh(plane, new MeshBasicMaterial({ map: textures().glow, color, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
    flash.position.set(x, y, z + .01); flash.renderOrder = 9; group.add(flash);
    const blob = new Mesh(blobGeo, new MeshStandardMaterial({ color, emissive: color, emissiveIntensity: .3, roughness: .15, transparent: true }));
    blob.position.set(x, y, .01); blob.rotation.z = rot; group.add(blob);
    const decal = new Mesh(plane, new MeshBasicMaterial({ map: texs[shape], color, transparent: true, depthWrite: false, toneMapped: false }));
    decal.position.set(x, y, z); decal.rotation.z = rot; decal.renderOrder = 6; decal.scale.setScalar(.001); group.add(decal);
    const shine = new Mesh(plane, new MeshBasicMaterial({ map: texs[shape], color: 0xffffff, transparent: true, opacity: .4, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
    shine.position.set(-.004, .004, .0004); decal.add(shine);
    const s = { x, y, color, size, rot, stretch, shape, inside: isIn, t: 0, flash, blob, decal, shine, drips: [], baked: false };
    if (k > .25 && isIn) {
      const n = k > .7 ? 3 : k > .45 ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const m = new Mesh(dripGeo, new MeshBasicMaterial({ map: dripTex, color, transparent: true, depthWrite: false, toneMapped: false }));
        const ox = rand(-.3, .3) * size, oy = -rand(.12, .26) * size;
        m.position.set(x + ox, y + oy, z - .00001); m.renderOrder = 6; m.scale.set(rand(.007, .012), .001, 1); group.add(m);
        s.drips.push({ m, len: rand(.03, .05) + .07 * k, at: rand(.15, .45), w: m.scale.x });
      }
    }
    live.push(s);
    const n = Math.round(12 + 22 * k * big);
    let ticks = 0;
    for (let i = 0; i < n && parts.length < MAX_DROPS; i++) {
      const a = Math.random() < .55 && (dx || dy) ? rot + rand(-.9, .9) : rand(0, Math.PI * 2);
      const sp = rand(.35, .9) * (.6 + 1.1 * k);
      const stick = Math.random() < .68;
      const p = {
        x: x + Math.cos(a) * size * .25, y: y + Math.sin(a) * size * .25, z: .02,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp + rand(0, .4), vz: stick ? rand(.15, .5) : rand(.5, 1.3),
        t: 0, life: stick ? rand(.1, .32) : 2.2, stick, shrink: false, gravScale: 1.4,
        r: rand(.004, .010) * (1 + .4 * k), color,
      };
      p.h = p.vz * p.life * .25;
      parts.push(p);
      if (!quiet && stick && ticks < 6 && Math.random() < .5) { ticks++; sfx.tone({ type: 'sine', f: rand(2000, 3800), at: p.life, a: .001, d: .03, peak: .012 + .01 * k }); }
    }
    if (!quiet) sfx.noise({ type: 'lowpass', f: 800 + 500 * k, f2: 110, q: 1, a: .001, d: .16, peak: .3 + .25 * k });
    if (!quiet) sfx.noise({ type: 'bandpass', f: 1800, f2: 380, q: 4, a: .004, d: .2, peak: .16 + .1 * k, at: .012 });
    if (!quiet) sfx.noise({ type: 'highpass', f: 3500, q: .7, a: .001, d: .05, peak: .05 + .06 * k });
    return s;
  }

  // Crisp, unobstructed mid-air paint contact burst: frames the origami creature so you
  // clearly see the paint wash across its folds instead of hiding it behind giant billboards!
  function airSplash(pos, vel, color, { rainbow = false, big = 1, reaction } = {}) {
    const acc = accentColorFor(color);
    _dir.set(0, 0, -1);
    if (vel && vel.lengthSq() > 0.04) _dir.copy(vel).normalize();

    const rings = [];
    const ringCount = rainbow || reaction==='ripple' ? 2 : 1;
    const rbStart = Math.floor(rand(0, RAINBOW.length));
    for (let k = 0; k < ringCount; k++) {
      const rCol = rainbow ? RAINBOW[(rbStart + k * 2) % RAINBOW.length] : (k === 0 ? color : acc);
      const ring = new Mesh(plane, new MeshBasicMaterial({
        map: textures().ring, color: rCol, transparent: true,
        opacity: 0.92, depthWrite: false, side: DoubleSide, toneMapped: false,
      }));
      ring.position.copy(pos).addScaledVector(_dir, k * 0.02);
      ring.quaternion.setFromUnitVectors(_zAxis, _dir);
      ring.renderOrder = 9;
      ring.scale.setScalar(0.06);
      group.add(ring);
      rings.push({ m: ring, delay: k * 0.055, maxScale: (0.44 + k * 0.12) * big });
    }

    // Tiny, razor-fast contact pop right where the ball broke (vanishes in 0.11s so creature stays 100% visible!)
    const pop = new Mesh(plane, new MeshBasicMaterial({
      map: texs[Math.floor(rand(0, 4))], color: rainbow ? 0xffffff : color,
      transparent: true, opacity: 0.85, depthWrite: false, side: DoubleSide, toneMapped: false,
    }));
    pop.position.copy(pos);
    pop.quaternion.setFromUnitVectors(_zAxis, _dir);
    pop.rotation.z = rand(0, Math.PI * 2);
    pop.renderOrder = 8;
    pop.scale.setScalar(0.03);
    group.add(pop);

    airLive.push({ rings, pop, big, t: 0 });

    // Directional 3D paint spray: spawns around the perimeter and shoots OUTWARD & FORWARD
    // along the throw cone so the origami creature stays completely visible in the center!
    _u.crossVectors(_dir, _up);
    if (_u.lengthSq() < 1e-4) _u.set(1, 0, 0); else _u.normalize();
    _v.crossVectors(_u, _dir).normalize();

    const count = Math.round(42 * big);
    const carry = vel ? Math.min(2.8, Math.max(0.8, vel.length() * 0.42)) : 1.0;
    for (let i = 0; i < count && parts.length < MAX_DROPS; i++) {
      const a = (i / count) * Math.PI * 2 + rand(-0.20, 0.20);
      const ca = Math.cos(a), sa = Math.sin(a);
      // Shape the existing spray, keeping the same particle budget.
      let radial = rand(1.15, 2.35) * big;
      if (reaction==='bloom') radial *= .82+.46*Math.cos(6*a);
      if (reaction==='flutter') radial *= .55+.76*Math.abs(ca);
      if (reaction==='freeze') radial *= .63;
      if (reaction==='shake') radial *= i%2 ? 1.18 : .54;
      const forward = rand(0.15, 1.05) * carry;
      const ringOff = rand(0.055, 0.095);
      const vx = (_u.x * ca + _v.x * sa) * radial + _dir.x * forward;
      const vy = (_u.y * ca + _v.y * sa) * radial + _dir.y * forward + rand(0.20, 0.85);
      const vz = (_u.z * ca + _v.z * sa) * radial + _dir.z * forward;
      const pCol = rainbow ? RAINBOW[(rbStart + i) % RAINBOW.length] : (i % 3 === 0 ? acc : i % 8 === 0 ? 0xffffff : color);
      parts.push({
        x: pos.x + (_u.x * ca + _v.x * sa) * ringOff + _dir.x * 0.02,
        y: pos.y + (_u.y * ca + _v.y * sa) * ringOff + _dir.y * 0.02,
        z: pos.z + (_u.z * ca + _v.z * sa) * ringOff + _dir.z * 0.02,
        vx, vy, vz,
        t: 0, life: rand(0.45, 0.82), stick: false, shrink: true, stretch: 3.1, gravScale: 0.78,
        r: rand(0.011, 0.024) * Math.min(1.3, big), color: pCol,
      });
    }
  }

  // Chunky shrinking paint droplet for thrown-ball wake & returning coloured creatures
  function trailDrop(pos, vel, color, radius = 0.014, life = 0.28) {
    if (parts.length >= MAX_DROPS - 24) return;
    parts.push({
      x: pos.x + rand(-0.006, 0.006),
      y: pos.y + rand(-0.006, 0.006),
      z: pos.z + rand(-0.006, 0.006),
      vx: (vel ? vel.x * 0.05 : 0) + rand(-0.06, 0.06),
      vy: (vel ? vel.y * 0.05 : 0) + rand(-0.04, 0.08),
      vz: (vel ? vel.z * 0.05 : 0) + rand(-0.06, 0.06),
      t: 0, life, stick: false, shrink: true, stretch: 1.4, gravScale: 0.14,
      r: radius, color,
    });
  }

  // Floor splash (no ball bounce): ball bursts flat on the floor and fades out cleanly.
  function floorSplash(x, y, z, color, big = 1) {
    const shape = Math.floor(rand(0, 4));
    const size = rand(.16, .22) * big;
    const decal = new Mesh(plane, new MeshBasicMaterial({ map: texs[shape], color, transparent: true, opacity: .9, depthWrite: false, toneMapped: false }));
    decal.rotation.set(-Math.PI / 2, 0, rand(0, Math.PI * 2));
    decal.position.set(x, y + .004, z);
    decal.renderOrder = 5;
    decal.scale.setScalar(.001);
    group.add(decal);
    floorLive.push({ m: decal, size, t: 0 });
    while (floorLive.length > 24) { const old = floorLive.shift(); dispose1(old.m); }
    const n = Math.round(14 * big);
    for (let i = 0; i < n && parts.length < MAX_DROPS; i++) {
      const a = rand(0, Math.PI * 2), sp = rand(.35, .85) * big;
      parts.push({ x, y: y + .015, z, vx: Math.cos(a) * sp, vy: rand(.55, 1.2), vz: Math.sin(a) * sp, t: 0, life: .65, stick: false, shrink: true, stretch: 1.8, gravScale: 1.2, r: rand(.007, .014), color });
    }
    sfx.noise({ type: 'lowpass', f: 650, f2: 110, q: 1, a: .001, d: .14, peak: .26 });
    sfx.noise({ type: 'bandpass', f: 1600, f2: 420, q: 3.5, a: .004, d: .16, peak: .12, at: .01 });
  }

  function bake(s) {
    if (s.baked) return; s.baked = true;
    const sx = s.size * s.stretch, sy = s.size;
    if (s.inside && paint(s.x, s.y, s.color, sx, sy, s.rot, s.shape)) {
      dispose1(s.decal); s.decal = null;
    } else {
      s.decal.scale.set(sx, sy, 1); s.shine.visible = false;
      stuck.push(s.decal); s.decal = null;
      while (stuck.length > MAX_STUCK) dispose1(stuck.shift());
    }
  }
  function dispose1(m) { m.removeFromParent(); m.traverse(o => o.material?.dispose()); }

  function update(dt) {
    for (let i = live.length - 1; i >= 0; i--) {
      const s = live[i]; s.t += dt; const t = s.t;
      if (s.flash) {
        const k = clamp01(t / .2);
        s.flash.scale.setScalar(s.size * (.6 + 2 * k)); s.flash.material.opacity = .9 * (1 - k);
        if (k >= 1) { dispose1(s.flash); s.flash = null; }
      }
      if (s.blob) {
        const k = clamp01(t / .09);
        s.blob.scale.set(.034 * (1 + 1.6 * k) * (1 + .3 * (s.stretch - 1)), .034 * (1 + 1.6 * k), .034 * Math.max(.08, 1 - .92 * k));
        s.blob.position.z = .034 * Math.max(.08, 1 - .92 * k) + .002;
        s.blob.material.opacity = 1 - clamp01((t - .07) / .08);
        if (t > .15) { dispose1(s.blob); s.blob = null; }
      }
      if (s.decal) {
        const k = easeOutBack(clamp01((t - .02) / .16));
        s.decal.scale.set(Math.max(.001, s.size * s.stretch * k), Math.max(.001, s.size * k), 1);
        s.shine.material.opacity = .45 * (1 - clamp01((t - .2) / 1.4));
      }
      let running = false;
      for (const d of s.drips) {
        if (!d.m) continue;
        const u = Math.max(0, t - d.at);
        const L = d.len * (1 - Math.exp(-u * 1.8));
        d.m.scale.y = Math.max(.001, L);
        if (u < 2.2) running = true;
        else { drip(d.m.position.x, d.m.position.y, d.m.position.y - L, s.color, d.w); dispose1(d.m); d.m = null; }
      }
      if (!s.baked && t > 1.6) bake(s);
      if (s.baked && !running && !s.flash && !s.blob && s.drips.every(d => !d.m)) live.splice(i, 1);
    }

    // Crisp, unobstructed mid-air contact bursts (hollow framing ring + 110ms contact pop)
    for (let i = airLive.length - 1; i >= 0; i--) {
      const a = airLive[i]; a.t += dt;
      if (a.pop) {
        const kp = clamp01(a.t / 0.11);
        a.pop.scale.setScalar((0.04 + 0.10 * easeOutBack(kp)) * Math.min(1.25, a.big));
        a.pop.material.opacity = 0.85 * (1 - kp) * (1 - kp);
        if (kp >= 1) { dispose1(a.pop); a.pop = null; }
      }
      let anyRing = false;
      for (const r of a.rings) {
        if (!r.m) continue;
        const lt = a.t - r.delay;
        if (lt < 0) { anyRing = true; continue; }
        const kr = clamp01(lt / 0.30);
        const ease = 1 - Math.pow(1 - kr, 2.2);
        r.m.scale.setScalar(0.08 + (r.maxScale - 0.08) * ease);
        r.m.material.opacity = 0.92 * (1 - kr) * (1 - kr);
        if (kr >= 1) { dispose1(r.m); r.m = null; }
        else anyRing = true;
      }
      if (!a.pop && !anyRing) airLive.splice(i, 1);
    }

    // Floor splats grow quickly then fade out after 2.4 s
    for (let i = floorLive.length - 1; i >= 0; i--) {
      const f = floorLive[i]; f.t += dt;
      const grow = easeOutBack(clamp01(f.t / .16));
      f.m.scale.setScalar(Math.max(.001, f.size * grow));
      if (f.t > 2.4) {
        const out = clamp01((f.t - 2.4) / .6);
        f.m.material.opacity = .9 * (1 - out);
        if (out >= 1) { dispose1(f.m); floorLive.splice(i, 1); }
      }
    }

    // Instanced 3D droplets & velocity-stretched paint globs
    let n = 0;
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.t += dt;
      let gone = false;
      let s = p.r;
      if (p.stick) {
        const u = p.t / p.life;
        if (u >= 1) { if (inside(p.x, p.y)) dot(p.x, p.y, p.color, p.r * 1.3); gone = true; }
        else { p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= G * dt; p.z = .004 + p.h * 4 * u * (1 - u); }
      } else {
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        p.vy -= G * (p.gravScale ?? 1.4) * dt;
        p.vx *= Math.exp(-1.2 * dt); p.vz *= Math.exp(-1.2 * dt);
        if (p.shrink) s = p.r * Math.max(0.08, 1 - (p.t / p.life) * 0.85);
        if (p.y < floor() || p.t > p.life) gone = true;
      }
      if (gone) { parts.splice(i, 1); continue; }
      dummy.position.set(p.x, p.y, p.z);
      if (p.stretch > 1.05 && !p.stick) {
        _velDir.set(p.vx, p.vy, p.vz);
        if (_velDir.lengthSq() > 0.04) {
          _velDir.normalize();
          dummy.quaternion.setFromUnitVectors(_zAxis, _velDir);
          dummy.scale.set(s, s, s * p.stretch);
        } else {
          dummy.quaternion.identity();
          dummy.scale.setScalar(s);
        }
      } else {
        dummy.quaternion.identity();
        dummy.scale.setScalar(s);
      }
      dummy.updateMatrix();
      drops.setMatrixAt(n, dummy.matrix); drops.setColorAt(n, col.set(p.color)); n++;
    }
    drops.count = n;
    if (n) { drops.instanceMatrix.needsUpdate = true; drops.instanceColor.needsUpdate = true; }
  }

  function clear() {
    for (const m of stuck) dispose1(m); stuck.length = 0;
    for (const f of floorLive) dispose1(f.m); floorLive.length = 0;
    for (const a of airLive) {
      if (a.pop) dispose1(a.pop);
      for (const r of a.rings ?? []) if (r.m) dispose1(r.m);
    }
    airLive.length = 0;
  }

  function dispose() {
    for (const s of live) for (const m of [s.flash, s.blob, s.decal, ...s.drips.map(d => d.m)]) if (m) dispose1(m);
    live.length = 0; clear(); parts.length = 0;
    group.removeFromParent();
    drops.geometry.dispose(); drops.material.dispose(); drops.dispose();
    plane.dispose(); dripGeo.dispose(); blobGeo.dispose(); dripTex.dispose(); for (const t of texs) t.dispose();
  }

  return {
    splash, airSplash, trailDrop, floorSplash, update, clear, dispose,
    get busy() { return live.length + floorLive.length + airLive.length + parts.length; },
  };
}
