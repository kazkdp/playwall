// Paint splashes for Throw! (round 3A, Kas 2026-12-05: "the splashing
// animation has to be very, very satisfying"). One splash is a short show:
// - a flash of the ball's colour and the ball squashing flat into the wall,
// - the splat growing out from it with an overshoot, stretched the way the
//   ball was going, with a wet shine that dries off,
// - droplets thrown out in a crown: most land back on the wall as dots (with
//   a tiny tick each), some fall away to the floor,
// - on a hard throw, drips that run down from the splat and slow to a stop,
// - a wet slap, a squelch and the pitter of the droplets.
// When it settles, the splat and its drips and dots are painted into the
// wall's canvas (`paint`) and the meshes go. Splats outside the wall's
// picture stay as meshes until clear() (a new round).
// Coordinates: the wall frame (x right, y up, z out of the wall, metres).
// Droplets are one InstancedMesh (one draw call) for Quest 3.
import {
  Group, Mesh, InstancedMesh, PlaneGeometry, SphereGeometry, MeshBasicMaterial, MeshStandardMaterial,
  CanvasTexture, SRGBColorSpace, Color, Object3D, AdditiveBlending, DynamicDrawUsage,
} from '@iwsdk/core';
import { rand, clamp01, easeOutBack, sfx, textures } from '../kit.js';

// white paint shapes on a transparent canvas, tinted by the material colour
let shapes = null;
export function splatCanvases() {
  if (shapes) return shapes;
  shapes = [0, 1, 2, 3].map(() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'); g.fillStyle = '#fff';
    const blob = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
    blob(64, 64, 30);
    for (let i = 0; i < 9; i++) { const a = rand(0, Math.PI * 2), d = rand(18, 34); blob(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, rand(8, 16)); }
    // fingers of paint thrown out, ending in a blob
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
  // a run of paint: thin at the top, a round bead at the bottom
  g.beginPath(); g.moveTo(10, 0); g.lineTo(22, 0); g.lineTo(19, 112); g.lineTo(13, 112); g.closePath(); g.fill();
  g.beginPath(); g.arc(16, 114, 9, 0, Math.PI * 2); g.fill();
  return c;
}

const MAX_DROPS = 240, MAX_STUCK = 40;
const G = 5.5;

// parent: the group splashes live in (wall frame, unclipped).
// paint(x, y, color, sx, sy, rot, shape): bake a splat into the wall; returns false outside the wall's picture.
// dot(x, y, color, r): bake a droplet; drip(x, y0, y1, color, w): bake a drip.
// inside(x, y): on the wall's picture; floor(): the floor's y.
export function createSplash({ parent, paint, dot, drip, inside, floor }) {
  const group = new Group(); parent.add(group);
  const texs = splatCanvases().map(c => { const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t; });
  const dripTex = new CanvasTexture(dripCanvas()); dripTex.colorSpace = SRGBColorSpace;
  const plane = new PlaneGeometry(1, 1);
  const dripGeo = new PlaneGeometry(1, 1).translate(0, -.5, 0);   // hangs down from its top
  const blobGeo = new SphereGeometry(1, 16, 10);
  // droplets: one instanced mesh
  const drops = new InstancedMesh(new SphereGeometry(1, 8, 6), new MeshBasicMaterial({ toneMapped: false }), MAX_DROPS);
  drops.instanceMatrix.setUsage(DynamicDrawUsage); drops.count = 0; drops.frustumCulled = false; drops.renderOrder = 7;
  drops.setColorAt(0, new Color()); group.add(drops);
  const live = [], parts = [], stuck = [];
  const dummy = new Object3D(), col = new Color();
  let layer = 0;

  function splash(x, y, color, speed, { dx = 0, dy = 0, big = 1, quiet = false } = {}) {
    const k = clamp01((speed - .3) / 4);   // 0 a lob .. 1 a fast throw
    const size = (.1 + .13 * k) * big;
    const rot = Math.atan2(dy, dx) || rand(0, Math.PI * 2);
    const stretch = 1 + .45 * k * Math.min(1, Math.hypot(dx, dy) / Math.max(.5, speed) * 2);
    const shape = Math.floor(rand(0, 4));
    const z = .003 + (layer = (layer + 1) % 400) * .00002;
    const isIn = inside(x, y);
    // flash
    const flash = new Mesh(plane, new MeshBasicMaterial({ map: textures().glow, color, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
    flash.position.set(x, y, z + .01); flash.renderOrder = 9; group.add(flash);
    // the ball squashing flat
    const blob = new Mesh(blobGeo, new MeshStandardMaterial({ color, emissive: color, emissiveIntensity: .3, roughness: .15, transparent: true }));
    blob.position.set(x, y, .01); blob.rotation.z = rot; group.add(blob);
    // the splat and its wet shine
    const decal = new Mesh(plane, new MeshBasicMaterial({ map: texs[shape], color, transparent: true, depthWrite: false, toneMapped: false }));
    decal.position.set(x, y, z); decal.rotation.z = rot; decal.renderOrder = 6; decal.scale.setScalar(.001); group.add(decal);
    const shine = new Mesh(plane, new MeshBasicMaterial({ map: texs[shape], color: 0xffffff, transparent: true, opacity: .4, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
    shine.position.set(-.004, .004, .0004); decal.add(shine);
    const s = { x, y, color, size, rot, stretch, shape, inside: isIn, t: 0, flash, blob, decal, shine, drips: [], baked: false };
    // drips on a good throw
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
    // the crown of droplets
    const n = Math.round(12 + 22 * k * big);
    let ticks = 0;
    for (let i = 0; i < n && parts.length < MAX_DROPS; i++) {
      const a = Math.random() < .55 && (dx || dy) ? rot + rand(-.9, .9) : rand(0, Math.PI * 2);
      const sp = rand(.35, .9) * (.6 + 1.1 * k);
      const stick = Math.random() < .68;
      const p = { x: x + Math.cos(a) * size * .25, y: y + Math.sin(a) * size * .25, z: .02, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp + rand(0, .4), vz: stick ? rand(.15, .5) : rand(.5, 1.3),
        t: 0, life: stick ? rand(.1, .32) : 3, stick, r: rand(.0035, .009) * (1 + .4 * k), color };
      p.h = p.vz * p.life * .25;
      parts.push(p);
      if (!quiet && stick && ticks < 6 && Math.random() < .5) { ticks++; sfx.tone({ type: 'sine', f: rand(2000, 3800), at: p.life, a: .001, d: .03, peak: .012 + .01 * k }); }
    }
    // a wet slap and a squelch
    if (!quiet) sfx.noise({ type: 'lowpass', f: 800 + 500 * k, f2: 110, q: 1, a: .001, d: .16, peak: .3 + .25 * k });
    if (!quiet) sfx.noise({ type: 'bandpass', f: 1800, f2: 380, q: 4, a: .004, d: .2, peak: .16 + .1 * k, at: .012 });
    if (!quiet) sfx.noise({ type: 'highpass', f: 3500, q: .7, a: .001, d: .05, peak: .05 + .06 * k });
    return s;
  }

  // Floor splash (no ball bounce): ball bursts flat on the floor with a quick crown of droplets and fades out.
  const floorLive = [];
  function floorSplash(x, y, z, color, big = 1) {
    const shape = Math.floor(rand(0, 4));
    const size = rand(.13, .17) * big;
    const decal = new Mesh(plane, new MeshBasicMaterial({ map: texs[shape], color, transparent: true, opacity: .9, depthWrite: false, toneMapped: false }));
    decal.rotation.set(-Math.PI / 2, 0, rand(0, Math.PI * 2));
    decal.position.set(x, y + .004, z);
    decal.renderOrder = 5;
    decal.scale.setScalar(.001);
    group.add(decal);
    floorLive.push({ m: decal, size, t: 0 });
    while (floorLive.length > 24) { const old = floorLive.shift(); dispose1(old.m); }
    const n = Math.round(10 * big);
    for (let i = 0; i < n && parts.length < MAX_DROPS; i++) {
      const a = rand(0, Math.PI * 2), sp = rand(.25, .65) * big;
      parts.push({ x, y: y + .015, z, vx: Math.cos(a) * sp, vy: rand(.45, 1.05), vz: Math.sin(a) * sp, t: 0, life: .65, stick: false, r: rand(.004, .009), color });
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
        s.shine.material.opacity = .45 * (1 - clamp01((t - .2) / 1.4));   // the wet paint dries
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
    // floor splats grow quickly then fade out after 2.4 s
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
    // droplets
    let n = 0;
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.t += dt;
      let gone = false;
      if (p.stick) {
        const u = p.t / p.life;
        if (u >= 1) { if (inside(p.x, p.y)) dot(p.x, p.y, p.color, p.r * 1.3); gone = true; }
        else { p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= G * dt; p.z = .004 + p.h * 4 * u * (1 - u); }
      } else {
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vy -= G * 1.4 * dt;
        p.vx *= Math.exp(-dt); p.vz *= Math.exp(-dt);
        if (p.y < floor() || p.t > p.life) gone = true;
      }
      if (gone) { parts.splice(i, 1); continue; }
      dummy.position.set(p.x, p.y, p.z); dummy.scale.setScalar(p.r); dummy.updateMatrix();
      drops.setMatrixAt(n, dummy.matrix); drops.setColorAt(n, col.set(p.color)); n++;
    }
    drops.count = n;
    if (n) { drops.instanceMatrix.needsUpdate = true; drops.instanceColor.needsUpdate = true; }
  }
  // a new round: the splats outside the wall go
  function clear() {
    for (const m of stuck) dispose1(m); stuck.length = 0;
    for (const f of floorLive) dispose1(f.m); floorLive.length = 0;
  }
  function dispose() {
    for (const s of live) for (const m of [s.flash, s.blob, s.decal, ...s.drips.map(d => d.m)]) if (m) dispose1(m);
    live.length = 0; clear(); parts.length = 0;
    group.removeFromParent();
    drops.geometry.dispose(); drops.material.dispose(); drops.dispose();
    plane.dispose(); dripGeo.dispose(); blobGeo.dispose(); dripTex.dispose(); for (const t of texs) t.dispose();
  }
  return { splash, floorSplash, update, clear, dispose, get busy() { return live.length + floorLive.length + parts.length; } };
}
