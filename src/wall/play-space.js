// Play space (Kas, 2026-12-07): where games may put things, worked out from
// the SDK's room scan (SceneUnderstandingSystem XRPlane: Quest's room setup).
// Kas's placement rule: the adult sets the wall near the edge of the room, so
// the whole room is in play, but NEVER flat on a real wall, because children
// tap and slap the wall and must not hit the real one.
// - 'front': there is a real wall close behind the set wall (or no room scan
//   at all, so we can't tell: treat it conservatively). Games play in the room
//   in front of the wall, as before.
// - 'around': the wall stands free in the room. Games may use the whole
//   scanned room, behind the wall too.
// All coordinates are wall-local: origin at the wall's centre, +z out of the
// glass towards the player, +y up, floor at floorY.
// Custom on purpose: the SDK gives the planes, not a play area; this is only
// the arithmetic on them. Pure functions, so they are unit tested.
import { SceneUnderstandingSystem, XRPlane, Vector3 } from '@iwsdk/core';

export const BACKED_GAP = 1.5;   // a real wall this close behind the set wall: play in front only
export const TOO_CLOSE = 0.5;    // closer than this: warn the adult in setup (children could hit it)
const MARGIN = 0.25;             // keep things this far inside the real walls
const FRONT_Z0 = 0.15;           // nearest a game thing comes to the glass in 'front' mode

// planes: [{vertical, n: {x,y,z} (unit normal), pts: [{x,y,z}]}] in wall coordinates.
// Returns the distance (m) from the glass back to the nearest real wall that
// is parallel to it and behind it, or Infinity when there is none.
export function wallGapBehind(planes, width) {
  let gap = Infinity;
  const hw = width / 2;
  for (const p of planes ?? []) {
    if (!p.vertical || !p.pts?.length || Math.abs(p.n?.z ?? 0) < 0.85) continue;
    let zs = 0, x0 = Infinity, x1 = -Infinity;
    for (const q of p.pts) { zs += q.z; x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); }
    const z = zs / p.pts.length;
    if (z > 0.05 || z < -4) continue;                       // in front of the glass, or far away
    const overlap = Math.min(x1, hw) - Math.max(x0, -hw);
    if (overlap < Math.min(width, 0.6) * 0.5) continue;     // not behind the wall itself
    gap = Math.min(gap, Math.max(0, -z));
  }
  return gap;
}

// The play space. wall: {width, height, floorY}. Always returns a usable box.
export function playSpace(planes, { width, height, floorY }, force = null) {
  const list = planes ?? [];
  const floor = Number.isFinite(floorY) ? floorY : -1.4;
  const minCeiling = Math.max(0.35, floor + 1.4);
  const scanned = list.length > 0;
  const gap = wallGapBehind(list, width);
  let mode = !scanned || gap <= BACKED_GAP ? 'front' : 'around';
  if (force === 'front' || force === 'around') mode = force;
  // the room's extent from every plane corner (walls and floor)
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, ceilY = Infinity;
  for (const p of list) {
    for (const q of p.pts ?? []) {
      x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); z0 = Math.min(z0, q.z); z1 = Math.max(z1, q.z);
    }
    // A downward normal alone can describe a floor or furniture underside.
    // Validate each wall-local candidate after padding, before taking the minimum.
    const label = String(p.label ?? '').toLowerCase();
    if (!p.vertical && p.n?.y < -0.85 && p.pts?.length &&
        (!label || label === 'ceiling' || label === 'unknown')) {
      const candidate = p.pts[0].y - 0.12;
      if (Number.isFinite(candidate) && candidate > minCeiling) ceilY = Math.min(ceilY, candidate);
    }
  }
  const hw = width / 2;
  const box = {
    x0: Number.isFinite(x0) ? Math.min(x0 + MARGIN, -hw - 0.3) : -hw - 1.5,
    x1: Number.isFinite(x1) ? Math.max(x1 - MARGIN, hw + 0.3) : hw + 1.5,
    z0: Number.isFinite(z0) ? Math.min(z0 + MARGIN, -0.4) : -2.0,
    z1: Number.isFinite(z1) ? Math.max(z1 - MARGIN, 1.6) : 3.5,
  };
  if (mode === 'front') box.z0 = FRONT_Z0;
  else box.z0 = Math.max(box.z0, -4);
  box.x0 = Math.max(box.x0, -5); box.x1 = Math.min(box.x1, 5); box.z1 = Math.min(box.z1, 6);
  return {
    mode, scanned, gap, tooClose: gap < TOO_CLOSE,
    ...box,
    floorY: floor,
    ceilY: Number.isFinite(ceilY) && ceilY > minCeiling ? ceilY : Math.max(0.36, floor + 2.6),
    width, height,
  };
}

// Is p (wall coordinates) inside the wall's own pane, or within pad of it?
export function inPane(p, space, pad = 0.3) {
  return Math.abs(p.x) < space.width / 2 + pad && Math.abs(p.y) < space.height / 2 + pad && Math.abs(p.z) < pad;
}

// Read the SDK's detected planes into wall coordinates. toWall: Matrix4 from
// world to wall-local. Empty when the room has no setup, the person said no
// to spatial data, or the browser has no plane detection.
const _n = new Vector3();
export function readPlanes(world, toWall) {
  const out = [], sys = world?.getSystem?.(SceneUnderstandingSystem);
  for (const e of sys?.queries?.planeEntities?.entities ?? []) {
    try {
      const plane = e.getValue(XRPlane, '_plane'), obj = e.object3D;
      if (!plane || !obj || !plane.polygon?.length) continue;
      obj.updateWorldMatrix(true, false);
      // a plane's normal is its local +y; directions ignore the translation
      _n.set(0, 1, 0).transformDirection(obj.matrixWorld).transformDirection(toWall);
      const pts = plane.polygon.map(q => {
        const v = new Vector3(q.x, q.y ?? 0, q.z).applyMatrix4(obj.matrixWorld).applyMatrix4(toWall);
        return { x: v.x, y: v.y, z: v.z };
      });
      out.push({ vertical: plane.orientation === 'vertical', label: plane.semanticLabel ?? '', n: { x: _n.x, y: _n.y, z: _n.z }, pts });
    } catch { /* a plane that went away */ }
  }
  return out;
}
