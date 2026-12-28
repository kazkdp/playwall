// Distance samples keep the pups in order through bends and pauses. Offset
// each pair along the local normal, never around the wolf's current heading.
import { Vector3 } from '@iwsdk/core';

const step = .05;
export function createWolfTrail(start, dir) {
  const points = Array.from({length:40}, (_,i) =>
    new Vector3(start.x-dir*.6*i*step, start.y, start.z+.8*i*step));
  let first = 0, remainder = 0;
  const at = i => points[(first+i)%points.length];
  const ahead = new Vector3(), behind = new Vector3();

  function record(pos) {
    let d = at(0).distanceTo(pos);
    while (d >= step) {
      const next = at(points.length-1);
      next.copy(at(0)).lerp(pos, step/d);
      first = (first+points.length-1)%points.length;
      d -= step;
    }
    remainder = d;
  }
  function sample(distance, out) {
    const n = (distance-remainder)/step;
    const i = Math.floor(n);
    return out.copy(at(i)).lerp(at(i+1),n-i);
  }
  function seat(index, out) {
    const distance = .50 + .43*Math.floor(index/2) + .07*(index%2);
    const side = index===4 ? 0 : index%2 ? .22 : -.22;
    sample(distance-.19,ahead);
    sample(distance+.19,behind);
    // Shorten the inside of a hairpin instead of flipping the two lanes.
    ahead.sub(behind).multiplyScalar(side/.38);
    sample(distance,out);
    out.x += ahead.z;
    out.z -= ahead.x;
    return out;
  }
  return {record,seat};
}
