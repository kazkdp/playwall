// Sky Rescue's own ammo (Kas 2026-12-11: replace the old game's balls): a spiky seed burr,
// like a conker case, which is what you'd throw to pop a balloon. Unit radius (core 0.62 +
// spikes to 1.0), built once and shared by the loaded pouch visuals and the projectile pool.
import { IcosahedronGeometry, ConeGeometry, Vector3, Quaternion } from '@iwsdk/core';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const _up = new Vector3(0, 1, 0);
const _dir = new Vector3();
const _q = new Quaternion();

export function createBurrGeometry() {
  const core = new IcosahedronGeometry(0.62, 1);
  const parts = [core.index ? core.toNonIndexed() : core];
  // one spike out of every vertex of a coarse icosahedron + every face centre (32 spikes)
  const ico = new IcosahedronGeometry(1, 0);
  const pos = ico.getAttribute('position');
  const dirs = [];
  const seen = new Set();
  for (let i = 0; i < pos.count; i++) {
    const k = `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`;
    if (!seen.has(k)) { seen.add(k); dirs.push(new Vector3(pos.getX(i), pos.getY(i), pos.getZ(i)).normalize()); }
  }
  for (let i = 0; i < pos.count; i += 3) {
    dirs.push(new Vector3(
      pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2),
      pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2),
      pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2),
    ).normalize());
  }
  for (const d of dirs) {
    const spike = new ConeGeometry(0.11, 0.46, 5);
    spike.translate(0, 0.77, 0); // base sits inside the core, tip at r = 1.0
    _q.setFromUnitVectors(_up, _dir.copy(d));
    spike.applyQuaternion(_q);
    parts.push(spike.toNonIndexed());
    spike.dispose();
  }
  const g = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  core.dispose();
  ico.dispose();
  g.computeVertexNormals();
  return g;
}
