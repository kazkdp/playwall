// Potion Pour — pure layout & motion maths (no three.js, unit-tested in Node).
// Wall coordinates: x right, y up, z out of the wall towards the player (metres).

import { rackFit } from './wall-fit.js';
export { TIER_DROP, TIER_STEP, SLOT_STEP, BACK_Z } from './wall-fit.js';

// How many bottles sit on each tier (back, middle, front).
export function tierCounts(count) {
  const n = Math.max(1, Math.floor(count));
  const table = { 1: [0, 1, 0], 2: [1, 0, 1], 3: [1, 1, 1], 4: [1, 2, 1], 5: [2, 1, 2], 6: [2, 2, 2], 7: [2, 3, 2], 8: [3, 2, 3] };
  if (table[n]) return table[n];
  const front = Math.ceil(n / 3), mid = Math.ceil((n - front) / 2);
  return [n - front - mid, mid, front];
}

// Adapt the tier count before spacing the slots. Short, landscape walls
// use two staggered rows. The head biases height only inside the wall.
export function computeRackLayout(count,pw,ph,eyeY=.06) {
  const {rows,narrow,scale,lowest,highest,drop,step,pitch,pad,back}=rackFit(pw,ph);
  const counts=rows===2 ? [Math.floor(count/2),Math.ceil(count/2)] : tierCounts(count);
  // The lower plank is closest to the player and takes more of each
  // eye's view. Keep at most two glasses on it next to a narrow Home lane.
  if(narrow && count===8) counts.splice(0,3,3,3,2);
  const eye=Number.isFinite(eyeY) ? eyeY : .06;
  const target=.38*eye+.62*(rows-1)*drop*.5;
  const backY=Math.max(lowest,Math.min(highest,target));
  const slots=[],tiers=[];
  counts.forEach((n,t)=>{
    if(!n) return;
    const y=backY-t*drop, z=back+t*step;
    const half=(n-1)*pitch*.5;
    // Leave a larger margin on the Home side. Wider racks can stagger
    // further, without moving outer bottles beyond comfortable reach.
    const edge=pw*.5-pad-half-.009;
    const shift=narrow ? [.012,-.047,-.018][t]
      : rows===2 ? (.5-t)*pitch*.5 : (t-1)*pitch*.41;
    // Reserve the line of sight to the ring as well as its 3D socket.
    const homeEdge=(pw*.5+.045-.062)*(.88-z)/(.88-.055)-.04;
    const cx=Math.max(-edge,Math.min(edge-.027,homeEdge-half,shift));
    for(let i=0;i<n;i++) {
      const x=cx+i*pitch-half;
      slots.push({x,y,z,yaw:-x*.6,tier:t,scale});
    }
    tiers.push({tier:t,y,z,xMin:cx-half,xMax:cx+half,pad,scale});
  });
  return {slots,tiers};
}

// Pour speed from how far the bottle is tipped: a small tilt trickles, a big tip glugs.
export const POUR_START_DEG = 30;
export function pourRate(tiltDeg) {
  const k = Math.max(0, Math.min(1, (tiltDeg - POUR_START_DEG) / 80));
  return 0.55 + k * k * 0.6 + k * 2.1; // units per second: 0.55 .. 3.25
}

// Where the pouring lip may be, relative to the receiving bottle's lip
// (dx, dy, dz = source lip minus target lip, metres). Either close to it, or
// anywhere in a column above it (pouring from high up). Returns a score
// (higher = better match) or -1 when the target isn't in reach.
export const NEAR_RADIUS = 0.165;  // the old lip-to-lip assist zone
export const HIGH_FROM   = 0.09;   // above this the pour counts as "from high up"
export const HIGH_MAX    = 0.50;   // highest lip that still lands in the bottle
export function pourZone(dx, dy, dz, pouring = false) {
  const d = Math.hypot(dx, dy, dz);
  const horiz = Math.hypot(dx, dz);
  const slack = pouring ? 1.6 : 1;           // a running pour holds on a bit longer
  if (d < NEAR_RADIUS * slack) return 1 + (NEAR_RADIUS - Math.min(d, NEAR_RADIUS));
  const col = 0.07 * slack;
  if (dy >= 0.03 && dy <= HIGH_MAX * (pouring ? 1.15 : 1) && horiz < col) return 0.5 + (col - horiz);
  return -1;
}

// 0..1 how "high" a pour is from the lip height above the target's lip.
export function pourHeight01(dy) {
  return Math.max(0, Math.min(1, (dy - HIGH_FROM) / (HIGH_MAX - HIGH_FROM)));
}

// Ledges are this deep (z) and stick out this far past the outer bottles (x).
export const LEDGE_DEPTH = 0.13;
export const LEDGE_PAD = 0.085;
export const LEDGE_TOP = -0.118; // ledge top relative to a tier's bottle-centre y (bottle base)

// Highest ledge top under the point, or null if nothing is below it.
export function ledgeBelow(tiers, x, y, z) {
  let best = null;
  for (const t of tiers) {
    const top = t.y + LEDGE_TOP + .114*(1-(t.scale ?? 1));
    if (top > y) continue;
    if (x < t.xMin - (t.pad ?? LEDGE_PAD) || x > t.xMax + (t.pad ?? LEDGE_PAD)) continue;
    if (Math.abs(z - t.z) > LEDGE_DEPTH * 0.5 + 0.02) continue;
    if (best === null || top > best) best = top;
  }
  return best;
}
