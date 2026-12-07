// Sand Carve: sand spills into the room (Kas, 2026-12-07, "idea two").
// Some of the sand you dig trickles off the wall, falls to whatever is below
// (the real floor, or a scanned table or couch top) and builds up soft little
// heaps there. Heaps keep growing through the session. Marbles that land or
// roll on a heap ride up its slope, slow down in the sand and roll off
// downhill; a hand swept through a heap sprays it about.
//
// Heap maths lives in heaps.js (pure, unit-tested). Everything
// is in wall-local metres, in the game's free (room) group. Heaps are plain
// three.js meshes: the SDK has no granular/sand system, and the marble
// physics are the game's own (physics.js asks `mounds.heightAt`).
import {
  InstancedMesh, LatheGeometry, DodecahedronGeometry, MeshStandardMaterial, Object3D, Vector2, Color, Matrix4,
} from '@iwsdk/core';

import { GRAIN_V, PILE_ASPECT, MAX_PILES, pileRadius, pileHeight, addGrain } from './heaps.js';

const MAX_GRAINS = 480;
const G = 9.8;

function heapGeometry() {
  const pts = [];
  const N = 14;
  for (let i = 0; i <= N; i++) {
    const d = i / N, k = 1 - d * d;
    pts.push(new Vector2(Math.max(1e-4, d), k * k));
  }
  pts.reverse();                       // top first, so faces point outwards
  const geo = new LatheGeometry(pts, 28);
  // a little lumpiness so it reads as poured sand, not a plastic dome
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const n = Math.sin(x * 17 + z * 5) * Math.cos(z * 13 - x * 3) * 0.06 * y;
    pos.setY(i, Math.max(0, y + n));
  }
  geo.computeVertexNormals();
  return geo;
}

// arGroup: the game's free group (wall frame). sim: MarbleSim (floorY,
// furniture, marbles). onLand(): a grain landed (for a soft patter sound).
export function createSpill({ arGroup, sim, onLand = null, onSpray = null }) {
  const piles = [];
  const tmpColor = new Color();
  const dummy = new Object3D();
  const hidden = new Matrix4().makeScale(0, 0, 0);

  // falling grains
  const grainGeo = new DodecahedronGeometry(0.0045, 0);
  const grainMat = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
  const grainMesh = new InstancedMesh(grainGeo, grainMat, MAX_GRAINS);
  grainMesh.frustumCulled = false; grainMesh.renderOrder = 4;
  for (let i = 0; i < MAX_GRAINS; i++) { grainMesh.setMatrixAt(i, hidden); grainMesh.setColorAt(i, tmpColor.setHex(0xd8a868)); }
  arGroup.add(grainMesh);
  const grains = Array.from({ length: MAX_GRAINS }, () => ({ on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 1, c: 0, rot: 0, bounce: false }));
  let head = 0;

  // heaps
  const heapGeo = heapGeometry();
  const heapMat = new MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 });
  const heapMesh = new InstancedMesh(heapGeo, heapMat, MAX_PILES);
  heapMesh.frustumCulled = false; heapMesh.renderOrder = 3;
  for (let i = 0; i < MAX_PILES; i++) { heapMesh.setMatrixAt(i, hidden); heapMesh.setColorAt(i, tmpColor.setHex(0xd8a868)); }
  arGroup.add(heapMesh);
  let heapsDirty = false;

  function spawn(x, y, z, vx, vy, vz, color, bounce = false) {
    const g = grains[head], i = head;
    head = (head + 1) % MAX_GRAINS;
    Object.assign(g, { on: true, x, y, z, vx, vy, vz, s: 0.6 + Math.random() * 0.8, c: color, rot: Math.random() * 6, bounce });
    grainMesh.setColorAt(i, tmpColor.setHex(color).multiplyScalar(0.85 + Math.random() * 0.25));
    grainMesh.instanceColor.needsUpdate = true;
  }

  // Sand dug at wall point (x, y) trickles off the wall.
  function pour(x, y, count, color) {
    for (let k = 0; k < count; k++) {
      spawn(x + (Math.random() - 0.5) * 0.03, y + (Math.random() - 0.5) * 0.02, 0.026 + Math.random() * 0.01,
        (Math.random() - 0.5) * 0.08, -0.05 - Math.random() * 0.1, 0.04 + Math.random() * 0.16, color);
    }
  }

  function land(g) {
    const base = sim._supportYBelow(g.x, g.y, g.z);
    const p = addGrain(piles, g.x, Math.max(0.04, g.z), base);
    if (p) {
      // heap colour drifts towards the sand landing on it
      tmpColor.setHex(g.c);
      if (!p.color) p.color = tmpColor.clone();
      else p.color.lerp(tmpColor, Math.min(0.5, GRAIN_V / p.v * 3));
      heapsDirty = true;
    }
    onLand?.();
  }

  // Marbles and hands vs heaps.
  const hOut = { h: 0, gx: 0, gz: 0 };
  let sprayCd = 0;
  function interact(dt, handPoints) {
    sprayCd = Math.max(0, sprayCd - dt);
    if (!handPoints || !piles.length) return;
    for (const hp of handPoints) {
      if (!hp || hp.speed < 0.25) continue;
      const base = sim._supportYBelow(hp.x, hp.y + 0.2, hp.z);
      pileHeight(piles, hp.x, hp.z, base, hOut);
      if (hOut.h <= 0 || hp.y > base + hOut.h + 0.04) continue;
      // swept through a heap: kick sand along the hand's way and take it off the heap
      for (const p of piles) {
        if (Math.abs(p.y - base) > 0.03 || Math.hypot(hp.x - p.x, hp.z - p.z) > p.r) continue;
        const n = 6, c = p.color ? p.color.getHex() : 0xd8a868;
        for (let k = 0; k < n; k++) {
          spawn(hp.x + (Math.random() - 0.5) * 0.04, base + hOut.h * 0.6 + 0.01, hp.z + (Math.random() - 0.5) * 0.04,
            hp.vx * 0.6 + (Math.random() - 0.5) * 0.4, 0.5 + Math.random() * 0.7, hp.vz * 0.6 + (Math.random() - 0.5) * 0.4, c, true);
        }
        p.v = Math.max(0, p.v - n * GRAIN_V * 1.5);
        p.r = p.v > 0 ? pileRadius(p.v) : 0;
        heapsDirty = true;
        if (sprayCd <= 0) { onSpray?.(); sprayCd = 0.12; }
        break;
      }
    }
  }

  function update(dt, handPoints) {
    interact(dt, handPoints);
    let any = false;
    for (let i = 0; i < MAX_GRAINS; i++) {
      const g = grains[i];
      if (!g.on) continue;
      any = true;
      g.vy -= G * dt;
      g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt;
      g.rot += dt * 9;
      const base = sim._supportYBelow(g.x, g.y, g.z);
      pileHeight(piles, g.x, g.z, base, hOut);
      if (g.y <= base + hOut.h + 0.002) {
        g.on = false;
        grainMesh.setMatrixAt(i, hidden);
        land(g);
        continue;
      }
      dummy.position.set(g.x, g.y, g.z);
      dummy.rotation.set(g.rot, g.rot * 0.7, 0);
      dummy.scale.setScalar(g.s);
      dummy.updateMatrix();
      grainMesh.setMatrixAt(i, dummy.matrix);
    }
    if (any) grainMesh.instanceMatrix.needsUpdate = true;

    if (heapsDirty) {
      heapsDirty = false;
      for (let i = 0; i < MAX_PILES; i++) {
        const p = piles[i];
        if (!p || p.r < 0.004) { heapMesh.setMatrixAt(i, hidden); continue; }
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(0, i * 1.3, 0);
        dummy.scale.set(p.r, p.r * PILE_ASPECT, p.r);
        dummy.updateMatrix();
        heapMesh.setMatrixAt(i, dummy.matrix);
        if (p.color) heapMesh.setColorAt(i, p.color);
      }
      heapMesh.instanceMatrix.needsUpdate = true;
      if (heapMesh.instanceColor) heapMesh.instanceColor.needsUpdate = true;
    }
  }

  // MarbleSim asks this for the sand height under a rolling marble.
  const mounds = { heightAt: (x, z, baseY, out) => pileHeight(piles, x, z, baseY, out) };

  return {
    piles, mounds, pour, update,
    get state() { return { piles: piles.filter(p => p.r > 0).length, falling: grains.filter(g => g.on).length, volume: piles.reduce((a, p) => a + p.v, 0) }; },
    dispose() {
      arGroup.remove(grainMesh, heapMesh);
      grainGeo.dispose(); grainMat.dispose(); heapGeo.dispose(); heapMat.dispose();
      grainMesh.dispose?.(); heapMesh.dispose?.();
    },
  };
}
