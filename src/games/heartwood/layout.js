// Heartwood — pure layout & motion maths (no three.js, unit-tested in Node).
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
  // The lower row is closest to the player and takes more of each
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
    const homeEdge=(pw*.5+.045-.062)*(.88-z)/(.88-.055)-(.038*scale+.002);
    const limit=Math.min(edge-.027,homeEdge-half);
    let cx=Math.max(-edge,Math.min(limit,shift));
    // The heart can sit behind any tier, depending on the real floor.
    // First slide each row to give both eyes a line to the centre.
    const gap=Math.min(.48*pitch,t===rows-1 ? .108 : .074);
    const near=cx+Math.round((half-cx)/pitch)*pitch-half;
    if(Math.abs(near)<gap) {
      const left=cx-near-gap,right=cx-near+gap;
      const a=Math.max(-edge,left),b=Math.min(limit,right);
      const validA=a<=left,validB=b>=right;
      if(validA && validB) cx=near>=0 ? b : a;
      else cx=validA || (!validB && cx-a>b-cx) ? a : b;
    }
    // When there's space, separate the two sides enough to see the
    // shoulders of the seed as well. Keep the pitch on either side,
    // the original depth and the existing limits at the edges and Home.
    const leftCount=Math.max(0,Math.min(n,Math.ceil((half-cx)/pitch)));
    const reveal=.145-.017*t;
    const moveLeft=Math.max(0,Math.min(cx+edge,cx+(leftCount-1)*pitch-half+reveal));
    const moveRight=Math.max(0,Math.min(limit-cx,reveal-(cx+leftCount*pitch-half)));
    const xMin=cx-half+(leftCount ? -moveLeft : moveRight);
    const xMax=cx+half+(leftCount===n ? -moveLeft : moveRight);
    for(let i=0;i<n;i++) {
      const x=cx+i*pitch-half+(i<leftCount ? -moveLeft : moveRight);
      slots.push({x,y,z,yaw:-x*.6,tier:t,scale});
    }
    tiers.push({tier:t,y,z,xMin,xMax,pad,scale});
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

// Keep the tilted shimmer below the glass, even at its highest edge.
export const rippleY=slot=>slot.y-.129*slot.scale;
