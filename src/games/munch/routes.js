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
    points.push(new Vector3(a * edge(x), 0, b * edge(z) + bend * x * x * z * 0.054));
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
