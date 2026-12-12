// Hijacked festival balloons (story, Kas 2026-12-11): the sky pirate's crew stole the festival's
// hot air balloons. Each one drifts across the sky with a red pirate Flumpkin
// (cheeky "nyah" taunt, no hat: Kas 2026-12-11) and a captured Flumpkin flailing beside him. One hit: the balloon
// sags and sinks, the captive parachutes home (targets.spawnParachuter), and the pirate
// floats off under a little umbrella, shaking his fists. Most stolen balloons also trail a drop line
// from the basket with up to 2 more captives hanging on (Kas 2026-12-12: lines belong to the hot air
// balloons, balloon bunches carry just one Flumpkin); one hit frees them all.
// Uses ally_hot_air_balloon.glb (shared geometry from models.js) and its own StarSoot kit from
// the stencilled 'sky-rescue' pool. Pool of 2, no per-frame allocation.
import {
  Group, Mesh, MeshStandardMaterial, CylinderGeometry, ConeGeometry, DoubleSide, Vector3,
} from '@iwsdk/core';
import { fluffkinKit } from './fluffkin-model.js';
import { FLUFF_COLOURS } from './flumpkins.js';
import { LANE_Z_MID, clamp } from './ballistics.js';

const MAX_HIJACKS = 2;
const HS = 2.3;                 // model scale: the 0.72 m GLB becomes ~1.65 m tall in the sky
const BASKET_FLOOR = -0.335;    // model space
const CAPTIVE_X = -0.06;
const PIRATE_X = 0.06;
const PIRATE_COL = 0xff4040;
const MAX_HANG = 2;
const LINE_TOP = BASKET_FLOOR - 0.05; // under the basket, model space
const HANG_GAP = 0.17;                // model space (~0.4 m in the sky)

const _zero = new Vector3();
// a hanger's body centre, below the line point it holds (model space)
const hangY = (k) => LINE_TOP - HANG_GAP * (k + 1) + 0.02;
const _look = new Vector3();
const _optsPirate = { lookAt: null, nyah: false, bang: null, air: false, kick: false };
const _optsCaptive = { lookAt: null, flail: true, kick: true };
const _optsHang = { lookAt: null, flail: true, kick: true };

export function createHijackSystem({ parent, stencilIn, models, vfx, audio }) {
  const geos = [];
  const mats = [];
  const kit = fluffkinKit({ pool: 'sky-rescue' });

  const balloonMat = stencilIn(new MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0 }));
  const stickMat = stencilIn(new MeshStandardMaterial({ color: 0x2a2233, roughness: 0.7, metalness: 0 }));
  const brollyMat = stencilIn(new MeshStandardMaterial({ color: 0xff4d6d, roughness: 0.5, side: DoubleSide }));
  mats.push(balloonMat, stickMat, brollyMat);

  // umbrella canopy + handle
  const canopyGeo = new ConeGeometry(0.13, 0.06, 8, 1, true);
  const stickGeo = new CylinderGeometry(0.004, 0.004, 0.16, 4);
  stickGeo.translate(0, -0.08, 0);
  // the drop line under the basket (scaled to the number of captives on it)
  const lineGeo = new CylinderGeometry(0.0035, 0.0035, 1, 4);
  lineGeo.translate(0, -0.5, 0);
  const lineMat = stencilIn(new MeshStandardMaterial({ color: 0xf8f1e0, roughness: 0.7 }));
  mats.push(lineMat);
  geos.push(canopyGeo, stickGeo, lineGeo);

  const pool = [];
  for (let i = 0; i < MAX_HIJACKS; i++) {
    const balloon = new Group(); // the stolen balloon (sinks when hit)
    balloon.visible = false;
    balloon.scale.setScalar(HS);
    parent.add(balloon);
    const body = new Mesh(undefined, balloonMat);
    body.visible = false;
    balloon.add(body);

    const captive = kit.makeFluffkin(i, 0.068);
    captive.soot.setDetailLevel(5);
    captive.root.position.set(CAPTIVE_X, BASKET_FLOOR, 0.02);
    stencilIn(captive.root);
    balloon.add(captive.root);

    const line = new Mesh(lineGeo, lineMat);
    line.position.set(0, LINE_TOP, 0.01);
    line.visible = false;
    balloon.add(line);
    const hangers = [];
    for (let k = 0; k < MAX_HANG; k++) {
      const hf = kit.makeFluffkin(i * 2 + k + 6, 0.06);
      hf.soot.setDetailLevel(5);
      hf.root.visible = false;
      stencilIn(hf.root);
      balloon.add(hf.root);
      hangers.push({ f: hf, colorHex: 0xffffff });
    }

    const pirateGroup = new Group(); // the pirate (rides along, then floats off on his umbrella)
    pirateGroup.visible = false;
    pirateGroup.scale.setScalar(HS);
    parent.add(pirateGroup);
    const pirate = kit.makeFluffkin(i + 3, 0.072);
    pirate.soot.setDetailLevel(5);
    pirate.soot.setColor(PIRATE_COL);
    pirate.glow.setHex(PIRATE_COL);
    pirate.glowK = 1.5;
    pirate.mood = 'cheeky';
    stencilIn(pirate.root);
    pirateGroup.add(pirate.root);
    const top = pirate.cy + pirate.r * 0.82;
    const brolly = new Group();
    brolly.position.set(0.02, top + 0.2, 0);
    brolly.add(new Mesh(canopyGeo, brollyMat), new Mesh(stickGeo, stickMat));
    brolly.visible = false;
    pirate.root.add(brolly);

    pool.push({
      active: false,
      state: 'drift', // 'drift' | 'sink'
      x: 0, y: 0, z: LANE_Z_MID,
      vx: 0, vy: 0,
      dir: 1,
      t: 0,
      phase: 0,
      radius: 0.75,
      colorHex: 0xffffff,
      px: 0, py: 0, pvx: 0, pvy: 0,
      balloon, body, captive, pirateGroup, pirate, brolly, line, hangers, nHang: 0,
    });
  }

  let ready = false;
  let disposed = false;
  models?.ready.then((m) => {
    if (disposed || !m.ally) return;
    balloonMat.map = m.ally.map;
    balloonMat.needsUpdate = true;
    for (const h of pool) { h.body.geometry = m.ally.geometry; h.body.visible = true; }
    ready = true;
  });

  function spawn(framing) {
    if (!ready) return null;
    const h = pool.find(e => !e.active);
    if (!h) return null;
    const d = Math.random() < 0.5 ? 1 : -1;
    h.active = true;
    h.state = 'drift';
    h.dir = d;
    h.x = -d * 6.6;
    h.y = framing.bandMinY + 1.0 + Math.random() * 0.6;
    h.z = LANE_Z_MID - 0.3 + (Math.random() - 0.5) * 0.4;
    h.vx = d * (0.55 + Math.random() * 0.15);
    h.vy = 0.05;
    h.t = 0;
    h.phase = Math.random() * Math.PI * 2;
    h.colorHex = FLUFF_COLOURS[Math.floor(Math.random() * FLUFF_COLOURS.length)];
    h.captive.soot.setColor(h.colorHex);
    h.captive.glow.setHex(h.colorHex);
    h.captive.glowK = 1.6;
    h.captive.mood = 'oh';
    h.captive.root.visible = true;
    // up to 2 more captives hanging on a line under the basket
    const u = Math.random();
    h.nHang = u < 0.3 ? 0 : (u < 0.7 ? 1 : 2);
    for (let k = 0; k < MAX_HANG; k++) {
      const hg = h.hangers[k];
      hg.f.root.visible = k < h.nHang;
      if (k >= h.nHang) continue;
      hg.colorHex = FLUFF_COLOURS[Math.floor(Math.random() * FLUFF_COLOURS.length)];
      hg.f.soot.setColor(hg.colorHex);
      hg.f.glow.setHex(hg.colorHex);
      hg.f.glowK = 1.6;
      hg.f.mood = 'oh';
    }
    h.line.visible = h.nHang > 0;
    h.line.scale.set(1, HANG_GAP * h.nHang, 1);
    h.balloon.visible = true;
    h.balloon.scale.setScalar(HS);
    h.balloon.rotation.set(0, 0, 0);
    h.pirateGroup.visible = true;
    h.pirateGroup.rotation.set(0, 0, 0);
    h.pirate.root.position.set(PIRATE_X, BASKET_FLOOR, 0.02);
    h.brolly.visible = false;
    audio.playFlumpkinChirp('panic', { x: h.x * 0.4, y: h.y, z: h.z });
    return h;
  }

  /** One hit frees the captive (and any on the line). Returns where they start their parachutes, or null. */
  function hit(h) {
    if (!h.active || h.state !== 'drift') return null;
    h.state = 'sink';
    h.t = 0;
    h.vy = -0.2;
    h.captive.root.visible = false;
    const extra = [];
    for (let k = 0; k < h.nHang; k++) {
      const hg = h.hangers[k];
      hg.f.root.visible = false;
      extra.push({ x: h.x + (k % 2 ? 0.3 : -0.3), y: h.y + hangY(k) * HS, colorHex: hg.colorHex });
    }
    h.nHang = 0;
    h.line.visible = false;
    // the pirate jumps out and pops his umbrella
    h.px = h.x + PIRATE_X * HS;
    h.py = h.y + BASKET_FLOOR * HS;
    h.pvx = h.dir * 0.9;
    h.pvy = 1.1;
    h.brolly.visible = true;
    h.pirate.root.position.set(0, 0, 0);
    const fx = h.x + CAPTIVE_X * HS;
    const fy = h.y + BASKET_FLOOR * HS + 0.15;
    vfx.burstConfetti(h.x, h.y, h.z, 26, h.colorHex);
    vfx.spawnShockwave(h.x, h.y - 0.3, h.z, 1.6);
    audio.playAirshipDeflate({ x: h.x, y: h.y, z: h.z });
    return { x: fx, y: fy, z: h.z + 0.1, colorHex: h.colorHex, extra };
  }

  function hide(h) {
    h.active = false;
    h.balloon.visible = false;
    h.pirateGroup.visible = false;
  }

  function update(dt, time, viewerWorld) {
    if (viewerWorld) kit.viewer.copy(viewerWorld);
    const look = viewerWorld ? _look.copy(viewerWorld) : null;
    for (const h of pool) {
      if (!h.active) continue;
      h.t += dt;
      if (h.state === 'drift') {
        h.x += h.vx * dt;
        h.y += h.vy * dt;
        const bob = Math.sin(time * 1.3 + h.phase) * 0.08;
        h.balloon.position.set(h.x, h.y + bob, h.z);
        h.balloon.rotation.z = Math.sin(time * 0.9 + h.phase) * 0.05;
        h.pirateGroup.position.set(h.x, h.y + bob, h.z);
        _optsCaptive.lookAt = look;
        kit.animateFluffkin(h.captive, dt, _zero, _optsCaptive);
        for (let k = 0; k < h.nHang; k++) {
          const hf = h.hangers[k].f;
          const sw = Math.sin(time * 2.1 + h.phase + k) * 0.03 * (k + 1);
          hf.root.position.set(sw, hangY(k), 0.02);
          hf.root.rotation.z = sw * 2;
          _optsHang.lookAt = look;
          kit.animateFluffkin(hf, dt, _zero, _optsHang);
        }
        _optsPirate.lookAt = look;
        _optsPirate.nyah = true;
        _optsPirate.bang = null;
        _optsPirate.air = false;
        _optsPirate.kick = false;
        kit.animateFluffkin(h.pirate, dt, _zero, _optsPirate);
        if (Math.abs(h.x) > 7.2) hide(h); // got away with it (no fail, it just leaves)
      } else {
        // the stolen balloon sags and sinks out of the sky
        h.vy -= 1.4 * dt;
        h.y += h.vy * dt;
        h.balloon.position.set(h.x, h.y, h.z);
        h.balloon.rotation.z = Math.sin(h.t * 7) * 0.12 * Math.min(1, h.t * 2);
        const sag = clamp(1 - h.t * 0.25, 0.55, 1);
        h.balloon.scale.set(HS * (1 + (1 - sag) * 0.4), HS * sag, HS * (1 + (1 - sag) * 0.4));
        if (Math.random() < 0.3) vfx.burstConfetti(h.x, h.y, h.z, 1, 0xf1f5f9);
        if (h.t > 2.6) h.balloon.visible = false;
        // the pirate drifts off under his umbrella, shaking his fists at you
        h.pvy += (-0.35 - h.pvy) * Math.min(1, dt * 2.5);
        h.px += h.pvx * dt;
        h.py += h.pvy * dt;
        h.pirateGroup.position.set(h.px, h.py, h.z);
        h.pirateGroup.rotation.z = Math.sin(time * 2.4 + h.phase) * 0.15;
        _optsPirate.lookAt = look;
        _optsPirate.nyah = false;
        _optsPirate.bang = time * 9;
        _optsPirate.air = false;
        _optsPirate.kick = true;
        kit.animateFluffkin(h.pirate, dt, _zero, _optsPirate);
        if (h.t > 6 || Math.abs(h.px) > 7.5) hide(h);
      }
    }
  }

  function reapplyStencils() {
    for (const m of mats) stencilIn(m);
    for (const h of pool) { stencilIn(h.captive.root); stencilIn(h.pirate.root); for (const hg of h.hangers) stencilIn(hg.f.root); }
  }

  function dispose() {
    disposed = true;
    for (const h of pool) {
      h.captive.dispose();
      for (const hg of h.hangers) hg.f.dispose();
      h.pirate.dispose();
      h.balloon.removeFromParent();
      h.pirateGroup.removeFromParent();
    }
    for (const g of geos) g.dispose();
    for (const m of mats) m.dispose();
  }

  return { pool, spawn, hit, update, reapplyStencils, dispose, get ready() { return ready; } };
}
