// Smooth closed loops sampled by travelled distance. X/Z in toy metres,
// heading measured from +Z. The chord endpoints also build the track mesh.
import { CatmullRomCurve3, Vector3 } from 'three';

export function loop(frame, rail, bend) {
  const a = frame.W / 2 - (rail ? 0.225 : 0.575),
    b = frame.D / 2 - (rail ? 0.225 : 0.56);
  const points = [];
  // Rounded, slightly asymmetric corners with a straight station approach.
  for (let i = 0; i < 16; i++) {
    const angle = (i * Math.PI) / 8,
      x = Math.cos(angle),
      z = Math.sin(angle);
    const edge = (v) => (Math.abs(v) < 0.001 ? 0 : Math.sign(v) * Math.sqrt(Math.abs(v)));
    // The road sweeps out beyond the railway at the back of town.
    // Keep a car-width shoulder and space for the two boom gates.
    if (i === 12) {
      const span = Math.min(0.92, a * 0.78);
      for (const sign of [-1, 0, 1]) {
        const depth = rail ? (sign === 0 ? 0.49 : 0.26) : sign === 0 ? 0.185 : 0.54;
        points.push(new Vector3(sign * span * 0.63, 0, -frame.D / 2 + depth));
      }
    } else points.push(new Vector3(a * edge(x), 0, b * edge(z) + bend * x * x * z * 0.054));
  }
  const curve = new CatmullRomCurve3(points, true);
  curve.arcLengthDivisions = 480;
  const length = curve.getLength(),
    samples = curve.getSpacedPoints(512);
  const count = Math.ceil(length / (rail ? 0.215 : 0.24)),
    segment = length / count;
  function at(distance, out = {}) {
    const u = ((((distance / length) % 1) + 1) % 1) * 512;
    const i = Math.floor(u) % 512,
      p = samples[i],
      q = samples[i + 1];
    out.x = p.x + (q.x - p.x) * (u - i);
    out.z = p.z + (q.z - p.z) * (u - i);
    out.yaw = Math.atan2(q.x - p.x, q.z - p.z);
    return out;
  }
  return { at, length, count, segment, parts: [], traffic: [], gap: new Uint8Array(count) };
}
export function gapAhead(route, s, look) {
  const i = Math.floor((s + look) / route.segment + 0.5);
  return route.gap[((i % route.count) + route.count) % route.count] !== 0;
}

// Intersect the two sampled paths once. Traffic light timings are then
// distances along the actual splines, including across the start seam.
export function crossings(rail, road) {
  const hits = [];
  const cross = (a, b, c, d) => a * d - b * c;
  for (let i = 0; i < rail.count * 3; i++) {
    const step = rail.segment / 3;
    const a = rail.at(i * step),
      b = rail.at((i + 1) * step);
    if (a.z > 0) continue;
    for (let j = 0; j < road.count * 3; j++) {
      const ds = road.segment / 3;
      const u = road.at(j * ds),
        v = road.at((j + 1) * ds);
      const dx = b.x - a.x,
        dz = b.z - a.z,
        du = v.x - u.x,
        dv = v.z - u.z;
      const det = cross(dx, dz, du, dv);
      if (Math.abs(det) < 1e-7) continue;
      const t = cross(u.x - a.x, u.z - a.z, du, dv) / det,
        k = cross(u.x - a.x, u.z - a.z, dx, dz) / det;
      if (t < 0 || t >= 1 || k < 0 || k >= 1) continue;
      hits.push({ railS: (i + t) * step, roadS: (j + k) * ds, closed: false, arm: 0 });
    }
  }
  return hits;
}
export function ahead(path, from, to) {
  return (((to - from) % path.length) + path.length) % path.length;
}
