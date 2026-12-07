// Sand Carve: gems and their locks (Kas 2026-12-07).
// Four kinds of gem (diamond, ruby, emerald, topaz), each with its own shape and colour. A gem
// dug free sinks back into the little cave behind the sand (cave.js) and waits there, glowing;
// the player reaches INTO the wall, pinches it (IWSDK OneHandGrabbable on an invisible proxy) and
// puts it into the lock of the same shape on the free wall beside the sand. Nothing can go
// wrong: a gem only fits its own lock, and let go anywhere else it floats back into the cave.
// Locks are always lit and light up as their gem comes near; a gem locking in lines up with its
// lock, pushes in with a click, a flash and a ring of light. game.js waits for every lock.
import {
  Group, Mesh, SphereGeometry, OctahedronGeometry, DodecahedronGeometry, CylinderGeometry,
  CircleGeometry, RingGeometry, MeshBasicMaterial, MeshStandardMaterial, AdditiveBlending, Vector3,
  EqualStencilFunc, KeepStencilOp, PlaneGeometry,
  OneHandGrabbable, Grabbed, GrabSystem,
} from '@iwsdk/core';
import { slotPositions } from './layout.js';
import { CAVE_BIT } from './cave.js';
import { textures } from '../kit.js';

const SNAP_DIST = 0.075;  // a held gem this close to its empty lock clicks in
const DROP_DIST = 0.15;   // let go this close to its empty lock and it flies in
export const CAVE_Z = -0.07; // how deep in the cave a freed gem waits (reach into the wall)

// Gem shapes, shared with the buried gems in props.js.
export function gemGeometry(type, s = 1) {
  switch (type) {
    case 'ruby': return new DodecahedronGeometry(0.02 * s, 0);
    case 'emerald': return new CylinderGeometry(0.014 * s, 0.014 * s, 0.036 * s, 6);
    case 'topaz': return new CylinderGeometry(0.026 * s, 0.026 * s, 0.02 * s, 3).rotateX(Math.PI / 2).rotateZ(Math.PI); // a triangle, point up
    default: return new OctahedronGeometry(0.022 * s, 0);   // diamond
  }
}
export const GEM_SCALE = { diamond: [1, 1.35, 1], ruby: [1, 1, 1], emerald: [1, 1, 1], topaz: [1, 1, 1] };
// How big a gem is in its lock (fills the socket), and the turn that lines its outline up with it.
const FIT_SCALE = { diamond: 1.15, ruby: 1.35, emerald: 1.25, topaz: 1.2 };
const FIT_TURN = { diamond: 0, ruby: 0, emerald: Math.PI / 6, topaz: 0 };
const IN_CAVE_SCALE = 1.6;
const LOCK_T = 0.75;      // the lock-in animation (s)

// The lock outline for each gem, as seen from the front: [segments, rotation, scaleX, scaleY].
const LOCK_SHAPE = {
  diamond: [4, Math.PI / 2, 0.85, 1.15],
  ruby: [5, Math.PI / 2, 1, 1],
  emerald: [4, Math.PI / 4, 0.75, 1.2],
  topaz: [3, Math.PI / 2, 1.1, 1.1],
};

function stencilToCave(mat, on) {
  if (mat.userData.inCave === on) return;
  mat.userData.inCave = on;
  mat.stencilWrite = on;
  mat.stencilRef = CAVE_BIT; mat.stencilFunc = EqualStencilFunc; mat.stencilFuncMask = CAVE_BIT; mat.stencilWriteMask = 0;
  mat.stencilFail = mat.stencilZFail = mat.stencilZPass = KeepStencilOp;
  mat.needsUpdate = true;
}

const HINT_AFTER = 3;     // level 1: seconds a gem waits untouched before the hint starts
const HINT_EVERY = 4;     // ... and how often its voice calls
const GUIDE_DOTS = 9;

export function createGemSlots({ arGroup, world = null, freeEntity = null, layout, PW, onPlaced = null, onHint = null }) {
  const grabSystem = world?.getSystem?.(GrabSystem) ?? null;
  const root = new Group();
  arGroup.add(root);

  const geos = {};
  const geoFor = type => (geos[type] ??= gemGeometry(type));
  const proxyGeo = new SphereGeometry(0.06, 12, 10);
  const haloGeo = new PlaneGeometry(0.16, 0.16);
  const gemHaloGeo = new PlaneGeometry(0.11, 0.11);
  const proxyMat = new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  const lockGeos = [];

  let slots = [];
  let gems = [];
  let tutorial = false;

  // Level 1 hint (Kas 2026-12-07): if the child doesn't know to fetch the gem, the gem and its
  // lock both pulse bright, a trail of light dots flows from the gem to its lock, and the gem
  // softly calls with its own sound every few seconds.
  const dotGeo = new PlaneGeometry(0.03, 0.03);
  const guide = Array.from({ length: GUIDE_DOTS }, () => {
    const m = new Mesh(dotGeo, new MeshBasicMaterial({ map: textures().glow, color: 0xffffff, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
    m.visible = false; m.renderOrder = 12; root.add(m);
    return m;
  });
  const bez = (a, c, b, t, out) => out.set(
    (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * c.x + t * t * b.x,
    (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * c.y + t * t * b.y,
    (1 - t) * (1 - t) * a.z + 2 * (1 - t) * t * c.z + t * t * b.z);
  const hintA = new Vector3(), hintC = new Vector3();
  let hintCd = 0;

  function clear() {
    for (const g of gems) dropGem(g);
    gems = [];
    for (const s of slots) {
      root.remove(s.group);
      s.socketMat.dispose(); s.rimMat.dispose(); s.glowMat.dispose(); s.ghostMat.dispose(); s.waveMat.dispose(); s.haloMat.dispose();
    }
    slots = [];
    for (const g of lockGeos.splice(0)) g.dispose();
  }

  function dropGem(g) {
    if (g.entity) {
      if (g.entity.hasComponent?.(Grabbed)) grabSystem?.forceRelease?.(g.entity);
      g.entity.dispose();
      g.entity = null;
    } else if (g.proxy.parent) {
      g.proxy.parent.remove(g.proxy);
    }
    root.remove(g.mesh, g.halo);
    g.mesh.material.dispose(); g.haloMat.dispose();
  }

  // New level: one empty lock per buried gem, shaped for its kind. gemDefs: [{ type, color }]
  function setLevel(gemDefs = []) {
    clear();
    const pos = slotPositions(layout, PW, gemDefs.length);
    gemDefs.forEach((def, i) => {
      const p = pos[i];
      const [seg, rot, sx, sy] = LOCK_SHAPE[def.type] || LOCK_SHAPE.diamond;
      const socketGeo = new CircleGeometry(0.034, seg), rimGeo = new RingGeometry(0.034, 0.042, seg), glowGeo = new RingGeometry(0.042, 0.058, seg);
      lockGeos.push(socketGeo, rimGeo, glowGeo);
      const group = new Group();
      group.position.set(p.x, p.y, 0.024); // in front of the (faded) sand surface
      const socketMat = new MeshStandardMaterial({ color: 0x141c28, roughness: 0.6, metalness: 0.2 });
      const rimMat = new MeshStandardMaterial({ color: 0xd8b56a, emissive: def.color, emissiveIntensity: 0.35, roughness: 0.3, metalness: 0.7 });
      const glowMat = new MeshBasicMaterial({ color: def.color, transparent: true, opacity: 0.35, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
      const waveMat = new MeshBasicMaterial({ color: def.color, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
      const haloMat = new MeshBasicMaterial({ map: textures().glow, color: def.color, transparent: true, opacity: 0.25, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
      const shape = new Group();
      shape.rotation.z = rot; shape.scale.set(sx, sy, 1);
      const socket = new Mesh(socketGeo, socketMat);
      const rim = new Mesh(rimGeo, rimMat); rim.position.z = 0.002;
      const glow = new Mesh(glowGeo, glowMat); glow.position.z = 0.003;
      const wave = new Mesh(glowGeo, waveMat); wave.position.z = 0.004; wave.visible = false;
      shape.add(socket, rim, glow, wave);
      const halo = new Mesh(haloGeo, haloMat); halo.position.z = -0.002;
      // a faint ghost of the gem that belongs here
      const ghostMat = new MeshBasicMaterial({ color: def.color, transparent: true, opacity: 0.28, depthWrite: false, toneMapped: false });
      const ghost = new Mesh(geoFor(def.type), ghostMat);
      ghost.scale.set(...GEM_SCALE[def.type]).multiplyScalar(0.85);
      ghost.position.z = 0.012;
      group.add(halo, shape, ghost);
      root.add(group);
      slots.push({ group, ghost, wave, halo, type: def.type, color: def.color, pos: new Vector3(p.x, p.y, 0.03), socketMat, rimMat, glowMat, ghostMat, waveMat, haloMat, gem: null, flash: 0, near: 0 });
    });
  }

  // A gem was dug free at `pos` (wall-local, just behind the sand): it sinks into the cave.
  function free(pos, type, color) {
    const mesh = new Mesh(geoFor(type), new MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.0, roughness: 0.12, metalness: 0.2, flatShading: true }));
    mesh.position.copy(pos);
    mesh.scale.set(...GEM_SCALE[type]);
    mesh.renderOrder = -35;
    root.add(mesh);
    stencilToCave(mesh.material, true);
    // a soft glow round the gem (faces the wall's front, like the gem's light on the cave)
    const haloMat = new MeshBasicMaterial({ map: textures().glow, color, transparent: true, opacity: 0.7, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
    const halo = new Mesh(gemHaloGeo, haloMat);
    halo.renderOrder = -30;
    root.add(halo);
    stencilToCave(haloMat, true);
    const home = new Vector3(pos.x, pos.y, CAVE_Z);
    const proxy = new Mesh(proxyGeo, proxyMat);
    proxy.position.copy(home);
    let entity = null;
    if (world && freeEntity) {
      entity = world.createTransformEntity(proxy, { parent: freeEntity });
      entity.addComponent(OneHandGrabbable, { translate: true, rotate: false });
    } else {
      root.add(proxy);
    }
    const g = { mesh, halo, haloMat, proxy, entity, home, type, color, state: 'sinking', t: 0, from: pos.clone(), to: null, slot: null, phase: Math.random() * 6 };
    gems.push(g);
    return g;
  }

  function nearestLock(g, p, maxDist) {
    let best = null, bestD = maxDist;
    for (const s of slots) {
      if (s.gem || s.type !== g.type) continue;
      const d = p.distanceTo(s.pos);
      if (d < bestD) { bestD = d; best = s; }
    }
    return best;
  }

  function sendToSlot(g, s) {
    if (g.entity?.hasComponent?.(Grabbed)) grabSystem?.forceRelease?.(g.entity);
    s.gem = g;
    g.slot = s;
    g.state = 'toSlot';
    g.t = 0;
    g.clicked = false;
    g.from = g.mesh.position.clone();
    g.to = s.pos.clone();
    g.turn0 = g.mesh.rotation.y % (Math.PI * 2);
    g.scale0 = g.mesh.scale.x / GEM_SCALE[g.type][0];
  }

  const isHeld = g => !!(g.entity && g.entity.hasComponent(Grabbed));

  const easeOutBack = k => { const c = 1.9; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };

  function update(dt, time) {
    for (const s of slots) {
      s.flash = Math.max(0, s.flash - dt * 1.2);
      // how close this lock's own gem is while held: the lock lights up to call it in
      let near = 0;
      for (const g of gems) {
        if (g.type !== s.type || g.state !== 'held') continue;
        near = Math.max(near, 1 - Math.min(1, g.mesh.position.distanceTo(s.pos) / 0.35));
      }
      s.near += (near - s.near) * Math.min(1, dt * 8);
      const free = gems.some(g => g.type === s.type && !g.slot);
      const pulse = 0.5 + 0.5 * Math.sin(time * 3 + s.pos.x * 9);
      if (s.gem && s.gem.state === 'placed') {
        // filled: a steady glow in the gem's colour, flaring on the click
        s.glowMat.opacity = 0.55 + s.flash * 0.45;
        s.haloMat.opacity = 0.35 + s.flash * 0.6;
        s.rimMat.emissiveIntensity = 0.9 + s.flash;
      } else {
        // empty: always lit, breathing, brighter while its gem is free, brightest as it comes near
        s.glowMat.opacity = Math.min(1, 0.3 + (free ? 0.25 * pulse : 0.1 * pulse) + s.near * 0.6);
        s.haloMat.opacity = 0.18 + (free ? 0.15 * pulse : 0) + s.near * 0.5;
        s.rimMat.emissiveIntensity = 0.35 + (free ? 0.3 * pulse : 0) + s.near;
      }
      s.group.scale.setScalar(1 + s.near * 0.12 + s.flash * 0.1);
      // the shock ring of the click
      if (s.waveT !== undefined) {
        s.waveT += dt;
        const k = Math.min(1, s.waveT / 0.55);
        s.wave.visible = k < 1;
        s.wave.scale.setScalar(1 + k * 2.2);
        s.waveMat.opacity = (1 - k) * 0.9;
        if (k >= 1) s.waveT = undefined;
      }
      s.ghost.visible = !s.gem;
      s.ghost.rotation.y = time * 0.8;
    }
    for (const g of gems) {
      g.t += dt;
      const m = g.mesh;
      let spin = 1.6, glow = 0.7 + 0.3 * Math.sin(time * 3 + g.phase);
      if (g.state === 'sinking') {
        const k = Math.min(1, g.t / 0.6);
        m.position.lerpVectors(g.from, g.home, 1 - (1 - k) * (1 - k));
        m.scale.set(...GEM_SCALE[g.type]).multiplyScalar(1 + (IN_CAVE_SCALE - 1) * k);
        if (k >= 1) { g.state = 'waiting'; g.t = 0; }
      } else if (g.state === 'waiting') {
        if (isHeld(g)) { g.state = 'held'; continue; }
        m.position.copy(g.home);
        m.position.y += Math.sin(time * 2.2 + g.phase) * 0.006;
        g.proxy.position.copy(g.home);
      } else if (g.state === 'held') {
        m.position.copy(g.proxy.position);
        glow = 1.1;
        const s = nearestLock(g, m.position, SNAP_DIST);
        if (s) { sendToSlot(g, s); continue; }
        if (!isHeld(g)) {
          const near = nearestLock(g, m.position, DROP_DIST);
          if (near) sendToSlot(g, near);
          else { g.state = 'return'; g.t = 0; g.from = m.position.clone(); }
        }
      } else if (g.state === 'return') {
        if (isHeld(g)) { g.state = 'held'; continue; }
        const k = Math.min(1, g.t / 0.6);
        m.position.lerpVectors(g.from, g.home, k * k * (3 - 2 * k));
        g.proxy.position.copy(m.position);
        if (k >= 1) g.state = 'waiting';
      } else if (g.state === 'toSlot') {
        // the lock-in: glide up in front of the lock while turning to line up with it,
        // then push in with a little overshoot, click, flash and a ring of light
        if (g.entity) { g.entity.dispose(); g.entity = null; }
        const k = Math.min(1, g.t / LOCK_T);
        const front = g.to.clone(); front.z += 0.06;
        const fit = FIT_SCALE[g.type], base = GEM_SCALE[g.type];
        if (k < 0.55) {
          const a = k / 0.55, e = a * a * (3 - 2 * a);
          m.position.lerpVectors(g.from, front, e);
          g.turn = (g.turn0 ?? 0) + ((FIT_TURN[g.type] + Math.PI * 4) - (g.turn0 ?? 0)) * e;
          const sc = g.scale0 + (fit * 1.25 - g.scale0) * e;
          m.scale.set(base[0] * sc, base[1] * sc, base[2] * sc);
        } else {
          const a = (k - 0.55) / 0.45;
          m.position.lerpVectors(front, g.to, Math.min(1.15, easeOutBack(a)));
          const sq = Math.sin(Math.min(1, a * 1.6) * Math.PI) * 0.18;
          const sc = fit * (1.25 - 0.25 * Math.min(1, a * 1.3));
          m.scale.set(base[0] * sc * (1 + sq), base[1] * sc * (1 - sq * 0.6), base[2] * sc);
          g.turn = FIT_TURN[g.type] + Math.PI * 4;
          if (!g.clicked && a > 0.45) {
            g.clicked = true;
            g.slot.flash = 1;
            g.slot.waveT = 0;
            onPlaced?.(g, slots.every(s => s.gem && (s.gem.state === 'placed' || s.gem.clicked)));
          }
        }
        glow = 1.3;
        if (k >= 1) {
          g.state = 'placed';
          m.position.copy(g.to);
          m.scale.set(base[0] * fit, base[1] * fit, base[2] * fit);
        }
      } else if (g.state === 'placed') {
        glow = 0.75 + 0.25 * Math.sin(time * 2 + g.phase) + (g.slot?.flash ?? 0);
      }
      m.material.emissiveIntensity = glow;
      // inside the wall it is only seen through the dug holes (cave stencil)
      const inCave = m.position.z < 0.004;
      stencilToCave(m.material, inCave);
      stencilToCave(g.haloMat, inCave);
      // spin while free; sit still and lined up with the lock once in
      if (g.state === 'toSlot' || g.state === 'placed') m.rotation.y = g.turn ?? FIT_TURN[g.type];
      else { m.rotation.y = time * spin + g.phase; }
      g.halo.position.copy(m.position); g.halo.position.z -= 0.012;
      const big = g.state === 'placed' ? 0.8 : 1;
      g.halo.scale.setScalar(big * (0.9 + 0.25 * glow));
      g.haloMat.opacity = Math.min(1, 0.35 + 0.4 * glow);
    }
    updateHint(dt, time);
  }

  function updateHint(dt, time) {
    // the first gem that is out but not yet in its lock, and has waited long enough
    const g = tutorial ? gems.find(q => !q.slot && q.state !== 'sinking' && (q.state !== 'waiting' || q.t > HINT_AFTER)) : null;
    const lock = g ? slots.find(s => !s.gem && s.type === g.type) : null;
    if (!g || !lock) { for (const d of guide) d.visible = false; hintCd = 0; return; }
    const beat = 0.5 + 0.5 * Math.sin(time * 5);
    // gem and lock pulse together
    g.mesh.material.emissiveIntensity = 1.2 + 0.8 * beat;
    g.halo.scale.setScalar(1.2 + 0.6 * beat);
    g.haloMat.opacity = 1;
    lock.group.scale.setScalar(1.1 + 0.15 * beat);
    lock.glowMat.opacity = 0.7 + 0.3 * beat;
    lock.haloMat.opacity = 0.5 + 0.4 * beat;
    lock.rimMat.emissiveIntensity = 1.2 + beat;
    // a stream of light from just in front of the gem, out towards the player, into the lock
    hintA.copy(g.mesh.position); hintA.z = Math.max(hintA.z, 0) + 0.03;
    hintC.copy(hintA).lerp(lock.pos, 0.5); hintC.z += 0.12;
    for (let i = 0; i < GUIDE_DOTS; i++) {
      const d = guide[i];
      const t = ((time * 0.45) + i / GUIDE_DOTS) % 1;
      bez(hintA, hintC, lock.pos, t, d.position);
      d.visible = true;
      d.material.color.setHex(g.color);
      d.material.opacity = Math.sin(t * Math.PI) * 0.95;
      d.scale.setScalar(0.6 + 0.6 * Math.sin(t * Math.PI));
    }
    hintCd -= dt;
    if (g.state === 'waiting' && hintCd <= 0) { hintCd = HINT_EVERY; onHint?.(g); }
  }

  return {
    setTutorial(on) { tutorial = !!on; },
    setLevel,
    free,
    update,
    get slots() { return slots; },
    get gems() { return gems; },
    get allPlaced() { return slots.every(s => s.gem && s.gem.state === 'placed'); },
    get waiting() { return gems.filter(g => !g.slot).length; },
    get anyHeld() { return gems.some(g => g.state === 'held' || g.state === 'toSlot'); },
    // dev/test: put every waiting gem into its lock
    placeAll() { for (const g of gems) if (g.state === 'waiting' || g.state === 'sinking') { const s = nearestLock(g, g.mesh.position, 99); if (s) sendToSlot(g, s); } },
    dispose() {
      clear();
      arGroup.remove(root);
      for (const k in geos) geos[k].dispose();
      proxyGeo.dispose(); proxyMat.dispose(); haloGeo.dispose(); gemHaloGeo.dispose();
      dotGeo.dispose(); for (const d of guide) d.material.dispose();
    },
  };
}
