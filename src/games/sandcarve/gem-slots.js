// Sand Carve: gem slots (Kas 2026-12-07). A gem dug free pops a little way out of the wall and
// hovers there; the player plucks it with a pinch (IWSDK OneHandGrabbable) and puts it into a
// gem slot on the free wall space beside the sand. Nothing can go wrong: let go anywhere else and
// the gem floats back to where it was waiting; bring it near a slot and it clicks in by itself.
import {
  Group, Mesh, SphereGeometry, OctahedronGeometry, RingGeometry, CircleGeometry,
  MeshBasicMaterial, MeshStandardMaterial, AdditiveBlending, Vector3,
  OneHandGrabbable, Grabbed, GrabSystem,
} from '@iwsdk/core';
import { slotPositions } from './layout.js';

const SNAP_DIST = 0.075;  // a held gem this close to an empty slot clicks in
const DROP_DIST = 0.15;   // let go this close to an empty slot and it flies in
const HOVER_Z = 0.07;     // how far a freed gem floats out from the wall

export function createGemSlots({ arGroup, world = null, freeEntity = null, layout, PW, onPlaced = null }) {
  const grabSystem = world?.getSystem?.(GrabSystem) ?? null;
  const root = new Group();
  arGroup.add(root);

  const gemGeo = new OctahedronGeometry(0.022, 0);
  const proxyGeo = new SphereGeometry(0.055, 12, 10);
  const proxyMat = new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  const socketGeo = new CircleGeometry(0.032, 6);
  const rimGeo = new RingGeometry(0.032, 0.040, 6);
  const glowGeo = new RingGeometry(0.040, 0.056, 6);

  let slots = [];
  let gems = [];

  function clear() {
    for (const g of gems) dropGem(g);
    gems = [];
    for (const s of slots) {
      root.remove(s.group);
      s.socketMat.dispose(); s.rimMat.dispose(); s.glowMat.dispose();
    }
    slots = [];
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

  // New level: one empty slot per buried gem.
  function setLevel(count) {
    clear();
    for (const p of slotPositions(layout, PW, count)) {
      const group = new Group();
      group.position.set(p.x, p.y, 0.024); // in front of the (faded) sand surface
      const socketMat = new MeshStandardMaterial({ color: 0x141c28, roughness: 0.6, metalness: 0.2 });
      const rimMat = new MeshStandardMaterial({ color: 0xd8b56a, roughness: 0.3, metalness: 0.7 });
      const glowMat = new MeshBasicMaterial({ color: 0x7cf7ff, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
      const socket = new Mesh(socketGeo, socketMat);
      socket.rotation.z = Math.PI / 6;
      const rim = new Mesh(rimGeo, rimMat);
      rim.rotation.z = Math.PI / 6;
      rim.position.z = 0.002;
      const glow = new Mesh(glowGeo, glowMat);
      glow.rotation.z = Math.PI / 6;
      glow.position.z = 0.003;
      group.add(socket, rim, glow);
      root.add(group);
      slots.push({ group, pos: new Vector3(p.x, p.y, 0.04), socketMat, rimMat, glowMat, gem: null, flash: 0 });
    }
  }

  // A gem was dug free at `pos` (wall-local): it floats out and waits to be plucked.
  function free(pos, color) {
    const mesh = new Mesh(gemGeo, new MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.5, roughness: 0.12, metalness: 0.2 }));
    mesh.position.copy(pos);
    mesh.scale.set(1, 1.35, 1);
    root.add(mesh);
    const home = new Vector3(pos.x, pos.y, HOVER_Z);
    const proxy = new Mesh(proxyGeo, proxyMat);
    proxy.position.copy(home);
    let entity = null;
    if (world && freeEntity) {
      entity = world.createTransformEntity(proxy, { parent: freeEntity });
      entity.addComponent(OneHandGrabbable, { translate: true, rotate: false });
    } else {
      root.add(proxy);
    }
    const g = { mesh, proxy, entity, home, color, state: 'popping', t: 0, from: pos.clone(), to: null, slot: null, phase: Math.random() * 6 };
    gems.push(g);
    return g;
  }

  function nearestEmptySlot(p, maxDist) {
    let best = null, bestD = maxDist;
    for (const s of slots) {
      if (s.gem) continue;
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

  function isHeld(g) {
    return !!(g.entity && g.entity.hasComponent(Grabbed));
  }

  function update(dt, time) {
    for (const s of slots) {
      s.flash = Math.max(0, s.flash - dt * 1.5);
      const waiting = gems.some(g => g.state === 'hover' || g.state === 'held' || g.state === 'return');
      // empty slots breathe softly while a gem is waiting for a home
      s.glowMat.opacity = s.gem ? 0.35 + s.flash * 0.65 : (waiting ? 0.18 + 0.14 * Math.sin(time * 3) : 0);
      s.glowMat.color.setHex(s.gem ? s.gem.color : 0xffffff);
    }
    for (const g of gems) {
      g.t += dt;
      const m = g.mesh;
      if (g.state === 'popping') {
        const k = Math.min(1, g.t / 0.35);
        const e = 1 - (1 - k) * (1 - k);
        m.position.lerpVectors(g.from, g.home, e);
        m.position.z += Math.sin(k * Math.PI) * 0.03;
        m.scale.set(1 + e * 0.4, (1 + e * 0.4) * 1.35, 1 + e * 0.4);
        if (k >= 1) { g.state = 'hover'; g.t = 0; }
      } else if (g.state === 'hover') {
        if (isHeld(g)) { g.state = 'held'; continue; }
        m.position.copy(g.home);
        m.position.y += Math.sin(time * 2.2 + g.phase) * 0.008;
        g.proxy.position.copy(g.home);
      } else if (g.state === 'held') {
        m.position.copy(g.proxy.position);
        const s = nearestEmptySlot(m.position, SNAP_DIST);
        if (s) { sendToSlot(g, s); continue; }
        if (!isHeld(g)) {
          const near = nearestEmptySlot(m.position, DROP_DIST);
          if (near) sendToSlot(g, near);
          else { g.state = 'return'; g.t = 0; g.from = m.position.clone(); }
        }
      } else if (g.state === 'return') {
        if (isHeld(g)) { g.state = 'held'; continue; }
        const k = Math.min(1, g.t / 0.6);
        m.position.lerpVectors(g.from, g.home, k * k * (3 - 2 * k));
        g.proxy.position.copy(m.position);
        if (k >= 1) g.state = 'hover';
      } else if (g.state === 'toSlot') {
        const k = Math.min(1, g.t / 0.25);
        m.position.lerpVectors(g.from, g.to, k * k * (3 - 2 * k));
        if (k >= 1) {
          g.state = 'placed';
          g.slot.flash = 1;
          if (g.entity) { g.entity.dispose(); g.entity = null; }
          onPlaced?.(g, slots.every(s => s.gem && s.gem.state === 'placed'));
        }
      }
      m.rotation.y = time * (g.state === 'placed' ? 0.8 : 1.6) + g.phase;
    }
  }

  return {
    setLevel,
    free,
    update,
    get slots() { return slots; },
    get gems() { return gems; },
    // dev/test: put every waiting gem into a slot
    placeAll() { for (const g of gems) if (g.state === 'hover') { const s = nearestEmptySlot(g.mesh.position, 99); if (s) sendToSlot(g, s); } },
    dispose() {
      clear();
      arGroup.remove(root);
      gemGeo.dispose(); proxyGeo.dispose(); proxyMat.dispose();
      socketGeo.dispose(); rimGeo.dispose(); glowGeo.dispose();
    },
  };
}
