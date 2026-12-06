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

  // Grand, unmistakable mid-air gouache paint explosion when capturing an origami creature!
  function airSplash(pos, vel, color, { rainbow = false, big = 1 } = {}) {
    const acc = accentColorFor(color);
    _dir.set(0, 0, -1);
    if (vel && vel.lengthSq() > 0.04) _dir.copy(vel).normalize();

    // 1. Expanding solid-pigment shockwave ring
    const ring = new Mesh(plane, new MeshBasicMaterial({
      map: textures().ring, color: rainbow ? 0xffffff : acc, transparent: true,
      opacity: 0.95, depthWrite: false, side: DoubleSide, toneMapped: false,
    }));
    ring.position.copy(pos);
    ring.quaternion.setFromUnitVectors(_zAxis, _dir);
    ring.renderOrder = 9;
    ring.scale.setScalar(0.05);
    group.add(ring);

    // 2. Three layered opaque mid-air gouache splat decals (0.55 - 0.92 m across!)
    //    Solid pigment reads vividly against bright passthrough rooms!
    const splats = [];
    const splatCols = rainbow ? [pick(RAINBOW), pick(RAINBOW), 0xffffff] : [color, acc, color];
    for (let s = 0; s < 3; s++) {
      const shape = Math.floor(rand(0, 4));
      const m = new Mesh(plane, new MeshBasicMaterial({
        map: texs[shape], color: splatCols[s], transparent: true, opacity: 0.94,
        depthWrite: false, side: DoubleSide, toneMapped: false,
      }));
      m.position.copy(pos).addScaledVector(_dir, (s - 1) * 0.035);
      m.rotation.set(rand(-0.7, 0.7), rand(-0.7, 0.7), rand(0, Math.PI * 2));
      m.renderOrder = 8 + s;
      m.scale.setScalar(0.02);
      group.add(m);
      splats.push({ m, targetSize: rand(0.56, 0.88) * big, delay: s * 0.025 });
    }

    airLive.push({ ring, splats, big, t: 0 });

    // 3. 38+ chunky velocity-stretched paint globs (3.5 - 7.0 cm!) bursting wide into the room
    _u.crossVectors(_dir, _up);
    if (_u.lengthSq() < 1e-4) _u.set(1, 0, 0); else _u.normalize();
    _v.crossVectors(_u, _dir).normalize();

    const count = Math.round(38 * big);
    const carry = vel ? Math.min(2.6, vel.length() * 0.34) : 0.6;
    for (let i = 0; i < count && parts.length < MAX_DROPS; i++) {
      const a = (i / count) * Math.PI * 2 + rand(-0.22, 0.22);
      const radial = rand(1.1, 2.45) * big;
      const forward = rand(-0.4, 0.75) * carry;
      const vx = _u.x * Math.cos(a) * radial + _v.x * Math.sin(a) * radial + _dir.x * forward;
      const vy = _u.y * Math.cos(a) * radial + _v.y * Math.sin(a) * radial + _dir.y * forward + rand(0.35, 1.15);
      const vz = _u.z * Math.cos(a) * radial + _v.z * Math.sin(a) * radial + _dir.z * forward;
      const pCol = rainbow ? pick(RAINBOW) : (i % 3 === 0 ? acc : i % 7 === 0 ? 0xffffff : color);
      parts.push({
        x: pos.x + vx * 0.015, y: pos.y + vy * 0.015, z: pos.z + vz * 0.015,
        vx, vy, vz,
        t: 0, life: rand(0.55, 0.95), stick: false, shrink: true, stretch: 2.8, gravScale: 0.72,
        r: rand(0.014, 0.030) * Math.min(1.45, big), color: pCol,
      });
    }
  }

  // Harmless playful puff when a mismatched ball colour hits a creature
  function wrongPuff(pos, color) {
    for (let i = 0; i < 12 && parts.length < MAX_DROPS; i++) {
      const a = (i / 12) * Math.PI * 2;
      const sp = rand(0.45, 0.95);
      parts.push({
        x: pos.x, y: pos.y, z: pos.z,
        vx: Math.cos(a) * sp, vy: rand(0.15, 0.65), vz: Math.sin(a) * sp,
        t: 0, life: 0.36, stick: false, shrink: true, stretch: 1.0, gravScale: 0.35,
        r: rand(0.008, 0.014), color: i % 2 ? 0xffffff : color,
      });
    }
    sfx.noise({ type: 'bandpass', f: 620, f2: 260, q: 1.4, a: 0.004, d: 0.14, peak: 0.12 });
    sfx.tone({ type: 'sine', f: 240, f2: 165, a: 0.004, d: 0.12, peak: 0.06 });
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

    // Grand mid-air creature hit gouache bursts
    for (let i = airLive.length - 1; i >= 0; i--) {
      const a = airLive[i]; a.t += dt;
      const kr = clamp01(a.t / 0.34);
      if (a.ring) {
        a.ring.scale.setScalar((0.12 + 0.85 * kr) * a.big);
        a.ring.material.opacity = 0.95 * (1 - kr) * (1 - kr);
        if (kr >= 1) { dispose1(a.ring); a.ring = null; }
      }
      let anySplat = false;
      for (const sp of a.splats) {
        if (!sp.m) continue;
        const lt = a.t - sp.delay;
        if (lt < 0) { anySplat = true; continue; }
        const grow = easeOutBack(clamp01(lt / 0.14));
        sp.m.scale.setScalar(Math.max(0.005, sp.targetSize * grow));
        const fade = clamp01((lt - 0.30) / 0.38);
        sp.m.material.opacity = 0.94 * (1 - fade);
        if (fade >= 1) { dispose1(sp.m); sp.m = null; }
        else anySplat = true;
      }
      if (!a.ring && !anySplat) airLive.splice(i, 1);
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
      if (a.ring) dispose1(a.ring);
      for (const sp of a.splats ?? []) if (sp.m) dispose1(sp.m);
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
    splash, airSplash, wrongPuff, trailDrop, floorSplash, update, clear, dispose,
    get busy() { return live.length + floorLive.length + airLive.length + parts.length; },
  };
}
