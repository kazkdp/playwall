// All scan data are converted once into stage-local metres. The town itself
// runs in toy units, so a late scan can refit a live round without respawning it.
import { Box3, Matrix4, Vector3, XRMesh, SceneUnderstandingSystem } from '@iwsdk/core';
import { readPlanes } from '../../wall/play-space.js';

export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const finite = Number.isFinite;

export function scanRoom(world, inverse, space) {
  const blocks = [],
    walls = [];
  let floor,
    floorY = finite(space?.floorY) ? space.floorY : -1.35;
  for (const p of readPlanes(world, inverse)) {
    const label = String(p.label).toLowerCase();
    const pts = p.pts.filter((q) => finite(q.x) && finite(q.z) && finite(q.y));
    if (!pts.length) continue;
    const box = new Box3().setFromPoints(pts);
    if (label === 'floor' && pts.length >= 3 && Math.abs(p.n.y) > 0.9 && box.max.y - box.min.y < 0.08) {
      if (!floor || box.min.y < floorY) {
        floor = pts;
        floorY = box.min.y;
      }
    } else if (p.vertical && /wall|door|window/.test(label)) {
      const n = Math.hypot(p.n.x, p.n.z);
      if (n > 0.8) walls.push({ x: pts[0].x, z: pts[0].z, nx: p.n.x / n, nz: p.n.z / n });
    } else if (
      /table|desk|storage|chair|couch|sofa|bed|shelf/.test(label) ||
      (!p.vertical && !/ceiling|floor/.test(label) && box.max.y > floorY + 0.16 && box.min.y < floorY + 1.2)
    ) {
      blocks.push(footprint(box, label));
    }
  }
  const su = world?.getSystem?.(SceneUnderstandingSystem);
  for (const e of su?.queries?.meshEntities?.entities ?? []) {
    try {
      if (!e.object3D || !e.getValue(XRMesh, 'isBounded3D')) continue;
      e.object3D.updateWorldMatrix(true, false);
      const frame = new Matrix4().multiplyMatrices(inverse, e.object3D.matrixWorld);
      const box = new Box3(
        new Vector3(...e.getValue(XRMesh, 'min')),
        new Vector3(...e.getValue(XRMesh, 'max')),
      ).applyMatrix4(frame);
      if (box.max.y > floorY + 0.04 && box.min.y < floorY + 1.25)
        blocks.push(footprint(box, e.getValue(XRMesh, 'semanticLabel') || ''));
    } catch {
      /* entity retired during the scan */
    }
  }
  return { ...space, floorY, floor, walls, blocks };
}

function footprint({ min, max }, label) {
  return { x0: min.x, x1: max.x, z0: min.z, z1: max.z, label };
}

function inFloor(poly, x, z, r) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[j],
      b = poly[i],
      dx = b.x - a.x,
      dz = b.z - a.z;
    if (a.z > z !== b.z > z && x < a.x + (dx * (z - a.z)) / dz) inside = !inside;
    const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    if ((x - a.x - t * dx) ** 2 + (z - a.z - t * dz) ** 2 < r * r) return false;
  }
  return inside;
}

export function roomBounds(s = {}) {
  const around = s.scanned && s.mode === 'around';
  const x0 = Math.max(-5, s.x0 ?? -1.65),
    x1 = Math.min(5, s.x1 ?? 1.65);
  const z0 = Math.max(around ? -4 : 0.16, s.z0 ?? 0.18),
    z1 = Math.min(6, s.z1 ?? 2.85);
  const blocks = [{ x0: -(s.width || 1.1) / 2, x1: (s.width || 1.1) / 2, z0: -0.27, z1: 0.27 }];
  for (const b of s.blocks ?? []) {
    if ([b.x0, b.x1, b.z0, b.z1].every(finite) && b.x0 <= b.x1 && b.z0 <= b.z1) blocks.push(b);
  }
  const walls = s.walls ?? [];
  // Orient room planes towards the locked wall. Keep actual concave floor
  // outlines where present rather than intersecting infinite wall extensions.
  function clear(x, z, r = 0) {
    if (!(x - r >= x0 && z - r >= z0 && x + r <= x1 && z + r <= z1)) return false;
    for (const b of blocks) if (x + r > b.x0 && x - r < b.x1 && z + r > b.z0 && z - r < b.z1) return false;
    if (s.floor) return inFloor(s.floor, x, z, r);
    for (const w of walls) {
      const d = w.nx * w.x + w.nz * w.z;
      if ((d - w.nx * x - w.nz * z) * Math.sign(d) < r) return false;
    }
    return true;
  }
  const key = JSON.stringify([blocks, walls, s.floor], (_, v) => (finite(v) ? Math.round(v * 40) : v));
  return { x0, x1, z0, z1, clear, blocks, key };
}

// Largest empty rectangle on a conservative clearance grid, in O(rows*cols).
// Score the short side highly and favour space in front of the player.
export function fitTown(room, head, previous) {
  const { x0, x1, z0, z1, clear } = room;
  if (!(x1 - x0 > 0.55 && z1 - z0 > 0.55)) return null;
  const cols = Math.ceil((x1 - x0) / 0.075),
    rows = Math.ceil((z1 - z0) / 0.075);
  const dx = (x1 - x0) / cols,
    dz = (z1 - z0) / rows,
    pad = Math.hypot(dx, dz) * 0.5 + 0.012;
  const h = new Int16Array(cols + 1),
    stack = [];
  let best = null,
    score = 0;
  const W = previous?.W ?? 3.35,
    D = previous?.D ?? 2.5;
  for (let j = 0; j < rows; j++) {
    stack.length = 0;
    for (let i = 0; i <= cols; i++) {
      if (i < cols) h[i] = clear(x0 + (i + 0.5) * dx, z0 + (j + 0.5) * dz, pad) ? h[i] + 1 : 0;
      while (stack.length && h[stack.at(-1)] > h[i]) {
        const n = h[stack.pop()],
          left = (stack.at(-1) ?? -1) + 1;
        const w = (i - left) * dx,
          d = n * dz;
        const turn = d > w,
          long = Math.max(w, d),
          short = Math.min(w, d);
        const scale = Math.min(1.28, long / W, short / D);
        if (scale < (previous?.W ? 0.15 : 0.215)) continue;
        const a = x0 + left * dx,
          b = z0 + (j + 1 - n) * dz;
        const x = clamp(head.x, a, a + w),
          z = clamp(head.z - 0.55, b, b + d);
        const value =
          (scale * (1 + 0.03 * Math.min(long, 5))) /
          (1 + 0.28 * Math.hypot(x - head.x, z - head.z + 0.55) + (b + d < 0 ? 0.75 : 0));
        if (value <= score) continue;
        score = value;
        const width = previous?.W ?? Math.min(5.1, long / scale);
        const depth = previous?.D ?? Math.min(3.5, short / scale);
        const hw = ((turn ? depth : width) * scale) / 2,
          hd = ((turn ? width : depth) * scale) / 2;
        best = {
          W: width,
          D: depth,
          scale,
          turn,
          x: clamp(head.x, a + hw, a + w - hw),
          z: clamp(head.z - 0.67, b + hd, b + d - hd),
        };
      }
      stack.push(i);
    }
  }
  return best;
}

export function toLocal(f, x, z, out) {
  out.x = (f.turn ? f.z - z : x - f.x) / f.scale;
  out.z = (f.turn ? x - f.x : z - f.z) / f.scale;
  return out;
}
export function toRoom(f, x, z, out) {
  out.x = f.x + f.scale * (f.turn ? z : x);
  out.z = f.z + f.scale * (f.turn ? -x : z);
  return out;
}

export function stillFits(f, room) {
  const w = (f.turn ? f.D : f.W) * f.scale,
    d = (f.turn ? f.W : f.D) * f.scale;
  for (const b of room.blocks)
    if (b.x0 < f.x + w / 2 && b.x1 > f.x - w / 2 && b.z0 < f.z + d / 2 && b.z1 > f.z - d / 2) return false;
  const n = Math.ceil(w / 0.09),
    m = Math.ceil(d / 0.09);
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= m; j++)
      if (!room.clear(f.x + w * (i / n - 0.5), f.z + d * (j / m - 0.5), 0.003)) return false;
  return true;
}
