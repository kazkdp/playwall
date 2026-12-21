import { Matrix4, Vector3 } from 'three';

// Two frames share the same physics units. The controls use reach space.
// Everything after release lands in the fixed wall diorama. d is -z.
export const clamp = (x, low = 0, high = 1) => Math.max(low, Math.min(high, x));
export const ramp = { x: .435, half: .163, near: .195, gate: .55, end: .71 };
export const rampY = d => -.267 - .42 * (d - ramp.near);
export const tray = { x: .165, half: .156, near: .206, pivot: .44, y: -.605 };
export const knobs = {
  gate: [.233, -.195, -.39], tip: [.12, -.538, -.178],
  slow: [.251, -.367, -.21], lift: [-.184, -.485, -.264], rinse: [-.176, -.275, -.205],
};
export const stock = [
  'marbles', 'soda', 'dice', 'spring',
  'egg', 'beads', 'ice', 'honey',
  'paint', 'melon', 'water', 'bottle',
  'cake', 'jelly', 'dye', 'flask',
];
export const columns = [[-.394, -.132], [-.404, -.304], [-.358, -.472], [-.374, -.623]];
export const shelfY = row => -.055 - row * .213;
export const limits = { left: -1.2, split: 0, right: 1.2, near: .72, far: 3.52 };
export const upper = -.88;
export const floorY = (L, lift) => L.bottom + (upper - L.bottom) * lift;

export function benchYaw(eye,glassZ) {
  return clamp(Math.atan2(eye.x,Math.max(.22,eye.z-glassZ)),-.94,.94);
}

export function plan({ PW, PH, eye, glassZ, space = {}, boxes = [] }) {
  const height = eye.y - (space.floorY ?? -1.4);
  const gap = Math.max(.05, eye.z - glassZ);
  const side = Math.min(eye.x - (space.x0 ?? -2), (space.x1 ?? 2) - eye.x);
  let scale = clamp(Math.min(.59 + height * .23, gap / .78, side / .63), .66, 1);
  // Respect solid scanned objects near the controls by shortening the reach.
  for (const box of boxes) {
    if (box.max.y < eye.y - .73 * scale || box.min.y > eye.y + .14 * scale ||
        box.min.x > eye.x + .6 * scale || box.max.x < eye.x - .5 * scale ||
        box.min.z > eye.z) continue;
    scale = Math.min(scale, clamp((eye.z - box.max.z - .08) / .61, .62, 1));
  }
  // The only opening is on the locked glass. A wide short wall may extend
  // straight down, leaving clearance above the floor. No edge runs towards
  // the face, and there is no dependence on which hex was touched.
  const width=PW-.009;
  const sill=-PH/2+.0045;
  const extra=clamp(.58*width-PH,0,Math.min(.38,Math.max(0,sill-(space.floorY??-1.4)-.22)));
  const h=PH-.009+extra;
  const centreY=-extra/2;
  const sections=[[0,centreY+h/2,-glassZ,width/2],[0,centreY-h/2,-glassZ,width/2]];
  const count = 9, start = limits.near;
  const tread = .214;
  const top = -.94;
  const rise = Math.min(.127, tread * (-top - .14) / (start + .73));
  const steps = Array.from({ length: count }, (_, i) => ({
    id: i, near: start + i * tread, far: start + (i + 1) * tread, y: top - i * rise,
  }));
  // PlaySystem reserves a .22 m cylinder for the home ring, independent
  // of depth. Shorten the crank arm or bring it inboard on narrow walls.
  const centre = -(space.floorY ?? -1.4);
  const yaw=benchYaw(eye,glassZ);
  const ringX = (PW / 2 + .045 - eye.x) / scale;
  const ringY = (clamp(centre,.85,1.4) - centre - eye.y) / scale;
  // Looking down at a low wall puts the tipper directly in front of the
  // stairs. Slide the entire assembly under the outside of the chute.
  const low=(eye.y-centreY)/gap>.69;
  const slide=low ? .23:0;
  const pan={...tray,x:tray.x+slide};
  const handles = {};
  for (const [key,[base,y,z]] of Object.entries(knobs)) {
    const x=base+(key==='tip' ? slide:key==='lift' && low ? -.067:0);
    const keep = .252 / scale;
    const reach = Math.sqrt(Math.max(0,keep*keep-(ringY-y)**2));
    const dx=x*Math.cos(yaw)+z*Math.sin(yaw)-ringX;
    const safe = Math.abs(dx)<reach ? x-(dx+reach)/Math.cos(yaw):x;
    handles[key] = [safe,y,z];
  }
  const landing = { id: -1, y: top-rise*count, near: steps.at(-1).far, far: limits.far };
  const deck = { id: -2, y: landing.y, near: limits.near, far: limits.far };
  const bottom=landing.y;

  // Model a cutaway viewed from above. At 55 degrees every tread exposes
  // its top beyond the previous nosing. Limit the depth of the model to
  // keep the far landing readable in stereo. Mirror the vertical sightline
  // into the model so a low wall also shows the run from top to bottom.
  const size=Math.min(.389*h,.289*width,Math.max(.36,.74*gap));
  const tilt=55*Math.PI/180;
  // A launch from the left edge usually precedes a step back to centre.
  // Limit the lateral displacement per metre of relief at both positions,
  // so the raised lift and the staircase cannot screen each other.
  const sideways=clamp(eye.x/(3*gap),-.52,.52);
  const maxDepth=Math.min(.44,.098/(.22+Math.abs(sideways)),.58*gap/Math.max(.05,Math.abs(eye.y-centreY)));
  const depth=clamp(.28*gap/size,.11,maxDepth);
  const slope=clamp((eye.y-centreY)/gap,-1.65,2.45);
  const mid=centreY+clamp(eye.y,-1,1)*Math.max(0,h-2.6*size)*.34;
  const matrix=new Matrix4().makeTranslation(0,mid-.565*size,glassZ-.008)
    .multiply(new Matrix4().set(size,0,size*depth*sideways,0, 0,size,size*depth*slope,0,
                                  0,0,size*depth,0, 0,0,0,1))
    .multiply(new Matrix4().makeRotationX(tilt))
    .multiply(new Matrix4().makeTranslation(0,-top,start));
  return { origin:{...eye},scale,sections,steps,handles,landing,deck,tread,rise,top,
    bottom,end:landing.near,glassZ,matrix,size,tray:pan };
}

// Project a court point onto the actual glass from a wall-local eye.
export function project(L,eye,x,y,d) {
  const p=new Vector3(x,y,-d).applyMatrix4(L.matrix);
  const t=(eye.z-L.glassZ)/(eye.z-p.z);
  return {x:eye.x+t*(p.x-eye.x),y:eye.y+t*(p.y-eye.y),t};
}
export function through(L,eye,target) {
  const p=project(L,eye,...target);
  return p.t>0 && Math.abs(p.x)<L.sections[0][3] && p.y<L.sections[0][1] && p.y>L.sections[1][1];
}

export function surface(L, x, d, lift) {
  if (x < limits.left || x > limits.right || d < limits.near || d > limits.far) return null;
  if (x < 0) {
    L.deck.y = floorY(L,lift);
    return L.deck;
  }
  const i = Math.floor((d - limits.near) / L.tread);
  return L.steps[i] ?? L.landing;
}
