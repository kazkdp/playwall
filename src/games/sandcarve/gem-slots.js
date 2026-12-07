// Sand Carve: gems and their locks (Kas 2026-12-07).
// Four kinds of gem (diamond, ruby, emerald, topaz), each with its own shape and colour. A gem
// dug free sinks back into the little cave behind the sand (cave.js) and waits there, glowing;
// the player reaches INTO the wall, pinches it (IWSDK OneHandGrabbable on an invisible proxy) and
// puts it into the lock of the same shape on the free wall beside the sand. Nothing can go
// wrong: a gem only fits its own lock, and let go anywhere else it floats back into the cave.
// game.js waits for the locks to be filled before the next level (with a 10 s idle timeout).
import {
  Group, Mesh, SphereGeometry, OctahedronGeometry, DodecahedronGeometry, CylinderGeometry, ConeGeometry,
  CircleGeometry, RingGeometry, MeshBasicMaterial, MeshStandardMaterial, AdditiveBlending, Vector3,
  EqualStencilFunc, KeepStencilOp,
  OneHandGrabbable, Grabbed, GrabSystem,
} from '@iwsdk/core';
import { slotPositions } from './layout.js';
import { CAVE_BIT } from './cave.js';

const SNAP_DIST = 0.075;  // a held gem this close to its empty lock clicks in
const DROP_DIST = 0.15;   // let go this close to its empty lock and it flies in
export const CAVE_Z = -0.07; // how deep in the cave a freed gem waits (reach into the wall)

// Gem shapes, shared with the buried gems in props.js.
export function gemGeometry(type, s = 1) {
  switch (type) {
    case 'ruby': return new DodecahedronGeometry(0.02 * s, 0);
    case 'emerald': return new CylinderGeometry(0.014 * s, 0.014 * s, 0.036 * s, 6);
    case 'topaz': return new ConeGeometry(0.024 * s, 0.036 * s, 3);
    default: return new OctahedronGeometry(0.022 * s, 0);   // diamond
  }
}
export const GEM_SCALE = { diamond: [1, 1.35, 1], ruby: [1, 1, 1], emerald: [1, 1, 1], topaz: [1, 1, 1] };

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

export function createGemSlots({ arGroup, world = null, freeEntity = null, layout, PW, onPlaced = null }) {
  const grabSystem = world?.getSystem?.(GrabSystem) ?? null;
  const root = new Group();
  arGroup.add(root);

  const geos = {};
  const geoFor = type => (geos[type] ??= gemGeometry(type));
  const proxyGeo = new SphereGeometry(0.06, 12, 10);
  const proxyMat = new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  const lockGeos = [];

  let slots = [];
  let gems = [];

  function clear() {
    for (const g of gems) dropGem(g);
    gems = [];
    for (const s of slots) {
      root.remove(s.group);
      s.socketMat.dispose(); s.rimMat.dispose(); s.glowMat.dispose(); s.ghostMat.dispose();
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
    root.remove(g.mesh);
    g.mesh.material.dispose();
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
      const rimMat = new MeshStandardMaterial({ color: 0xd8b56a, roughness: 0.3, metalness: 0.7 });
      const glowMat = new MeshBasicMaterial({ color: def.color, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
      const shape = new Group();
      shape.rotation.z = rot; shape.scale.set(sx, sy, 1);
      const socket = new Mesh(socketGeo, socketMat);
      const rim = new Mesh(rimGeo, rimMat); rim.position.z = 0.002;
      const glow = new Mesh(glowGeo, glowMat); glow.position.z = 0.003;
      shape.add(socket, rim, glow);
      // a faint ghost of the gem that belongs here
      const ghostMat = new MeshBasicMaterial({ color: def.color, transparent: true, opacity: 0.28, depthWrite: false, toneMapped: false });
      const ghost = new Mesh(geoFor(def.type), ghostMat);
      ghost.scale.set(...GEM_SCALE[def.type]).multiplyScalar(0.85);
      ghost.position.z = 0.012;
      group.add(shape, ghost);
      root.add(group);
      slots.push({ group, ghost, type: def.type, color: def.color, pos: new Vector3(p.x, p.y, 0.04), socketMat, rimMat, glowMat, ghostMat, gem: null, flash: 0 });
    });
  }

  // A gem was dug free at `pos` (wall-local, just behind the sand): it sinks into the cave.
  function free(pos, type, color) {
    const mesh = new Mesh(geoFor(type), new MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.6, roughness: 0.12, metalness: 0.2, flatShading: true }));
    mesh.position.copy(pos);
    mesh.scale.set(...GEM_SCALE[type]);
    mesh.renderOrder = -35;
    root.add(mesh);
    stencilToCave(mesh.material, true);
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
    const g = { mesh, proxy, entity, home, type, color, state: 'sinking', t: 0, from: pos.clone(), to: null, slot: null, phase: Math.random() * 6 };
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
    g.from = g.mesh.position.clone();
    g.to = s.pos.clone();
  }

  const isHeld = g => !!(g.entity && g.entity.hasComponent(Grabbed));

  function update(dt, time) {
    const waiting = gems.some(g => g.state !== 'placed' && g.state !== 'toSlot');
    for (const s of slots) {
      s.flash = Math.max(0, s.flash - dt * 1.5);
      // an empty lock breathes in its gem's colour while that gem is free to fetch
      const mine = gems.some(g => g.type === s.type && !g.slot);
      s.glowMat.opacity = s.gem ? 0.35 + s.flash * 0.65 : (waiting && mine ? 0.2 + 0.16 * Math.sin(time * 3) : 0);
      s.ghost.visible = !s.gem;
      s.ghost.rotation.y = time * 0.8;
    }
    for (const g of gems) {
      g.t += dt;
      const m = g.mesh;
      if (g.state === 'sinking') {
        const k = Math.min(1, g.t / 0.6);
        m.position.lerpVectors(g.from, g.home, 1 - (1 - k) * (1 - k));
        m.scale.set(...GEM_SCALE[g.type]).multiplyScalar(1 + 0.6 * k);
        if (k >= 1) { g.state = 'waiting'; g.t = 0; }
      } else if (g.state === 'waiting') {
        if (isHeld(g)) { g.state = 'held'; continue; }
        m.position.copy(g.home);
        m.position.y += Math.sin(time * 2.2 + g.phase) * 0.006;
        g.proxy.position.copy(g.home);
        m.material.emissiveIntensity = 0.55 + 0.35 * Math.sin(time * 3 + g.phase);
      } else if (g.state === 'held') {
        m.position.copy(g.proxy.position);
        m.material.emissiveIntensity = 0.9;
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
        const k = Math.min(1, g.t / 0.25);
        m.position.lerpVectors(g.from, g.to, k * k * (3 - 2 * k));
        if (k >= 1) {
          g.state = 'placed';
          g.slot.flash = 1;
          m.material.emissiveIntensity = 0.6;
          if (g.entity) { g.entity.dispose(); g.entity = null; }
          onPlaced?.(g, slots.every(s => s.gem && s.gem.state === 'placed'));
        }
      }
      // inside the wall it is only seen through the dug holes (cave stencil)
      stencilToCave(m.material, m.position.z < 0.004);
      m.rotation.y = time * (g.state === 'placed' ? 0.8 : 1.6) + g.phase;
    }
  }

  return {
    setLevel,
    free,
    update,
    get slots() { return slots; },
    get gems() { return gems; },
    get allPlaced() { return slots.every(s => s.gem && s.gem.state === 'placed'); },
    get anyHeld() { return gems.some(g => g.state === 'held' || g.state === 'toSlot'); },
    // dev/test: put every waiting gem into its lock
    placeAll() { for (const g of gems) if (g.state === 'waiting' || g.state === 'sinking') { const s = nearestLock(g, g.mesh.position, 99); if (s) sendToSlot(g, s); } },
    dispose() {
      clear();
      arGroup.remove(root);
      for (const k in geos) geos[k].dispose();
      proxyGeo.dispose(); proxyMat.dispose();
    },
  };
}
