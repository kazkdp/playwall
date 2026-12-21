import { Matrix4, Vector3 } from 'three';

// Both frames are children of the locked wall. Positive z is into the room.
// In the simulation, d = -z increases down the stairs.
export const clamp = (x, low = 0, high = 1) => Math.max(low, Math.min(high, x));
const chute = { half: .163, near: .195, gate: .55, end: .71 };
export const rampY = d => -.267 - .42 * (d - chute.near);
const pan = { half: .156, near: .206, pivot: .44, y: -.605 };
export const stock = [
  'marbles', 'soda', 'dice', 'spring',
  'egg', 'beads', 'ice', 'honey',
  'paint', 'melon', 'water', 'bottle',
  'cake', 'jelly', 'dye', 'flask',
];
export const shelfY = row => -.055 - row * .226;
export const limits = { left: -1.2, liftEdge:-.30, split: 0, right: 1.2, near: .72, far: 3.52 };
export const upper = -.88;
export const floorY = (L, lift) => L.bottom + (upper - L.bottom) * lift;

// Height is sampled once. Walking, turning and crouching never moves a
// fixture. The front row is parallel to the glass, one bottle deep.
export function plan({ PW, PH, eye, glassZ, space = {}, boxes = [] }) {
  const floor = space.floorY ?? -1.4;
  const height = clamp(eye.y-floor,.83,2.05);
  const scale = clamp(height*.25+.26,.53,.68);
  const shelfTop = floor+clamp(height*.83,.80,1.37);
  const origin = {x:0,y:shelfTop,z:glassZ+.71*scale};
  const half=PW/2;
  const ringX=half+.045, ringY=floor+clamp(-floor,.85,1.4);
  const leftEdge=clamp(half-.10,.36,.84);
  const columns=Array.from({length:4},(_,i)=>[-leftEdge/scale-.092-i*.176,-.54]);
  // The home pull ring owns a 22 cm cylinder through the right side.
  // Place the controls along the inside or outside edge of that cylinder.
  const inside=ringX-.29;
  const right=inside>.47 ? Math.min(inside,.78) : ringX+.29;
  const ramp={...chute,x:right/scale}, tray={...pan,x:right/scale};
  const rail=columns[0][0];
  const handles={
    gate:[ramp.x-.084,-.109,-.24], slow:[ramp.x+.133,-.106,-.23],
    tip:[tray.x-.045,tray.y+.066,-.178],
    lift:[rail,-.845,-.478], rinse:[rail-.288,-.845,-.478]
  };
  for(const p of Object.values(handles)){
    const x=p[0]*scale-ringX, y=p[1]*scale+origin.y-ringY;
    if(Math.hypot(x,y)<.254)
      p[0]=(ringX+Math.sign(x)*Math.sqrt(.254**2-y*y))/scale;
  }
  // Keep the station attached to the wall, even in a tight room. A scan
  // intersecting the stock is a reason to offer assisted grabs there.
  const blocked=boxes.some(b=>b.max.y>shelfTop-.94*scale && b.min.y<shelfTop+.16*scale &&
    b.max.x>-leftEdge-.72*scale && b.min.x<right+.21*scale &&
    b.min.z<origin.z && b.max.z>glassZ);

  // Extend the game's opening vertically to the floor and above the
  // vanishing line for low walls. It never extends towards the player's feet.
  const width=PW-.009;
  const sill=Math.max(floor+.018,Math.min(-PH/2+.0045,floor+.06));
  const lintel=Math.max(PH/2-.0045, floor+height*.97);
  const sections=[[0,lintel,-glassZ,width/2],[0,sill,-glassZ,width/2]];
  const count=9, start=limits.near, tread=.214, top=-.94;
  const lip=clamp(height*.2-.064,.10,.27);
  const rise=clamp((height-lip)*.075,.052,.102);
  const steps = Array.from({ length: count }, (_, i) => ({
    id: i, near: start + i * tread, far: start + (i + 1) * tread, y: top - i * rise,
  }));
  const landing={id:-1,y:top-rise*count,near:steps.at(-1).far,far:limits.far};
  // Set the lift back in its shaft, beyond the sightline over the sill.
  const deck={id:-2,y:landing.y,near:1.53,far:limits.far};
  // A rigid, level flight. The same number of real metres per simulation
  // metre on all three axes preserves both gravity and binocular disparity.
  const size=clamp(.41*PW,.36,.83);
  const matrix=new Matrix4().makeScale(size,size,size)
    .setPosition(0, floor+lip-top*size,glassZ-.046+start*size);
  return {origin,eye:{...eye},scale,sections,steps,handles,landing,deck,tread,rise,top,
    channel:{...deck,id:-3,near:start},bottom:landing.y,end:landing.near,glassZ,matrix,size,columns,ramp,tray,blocked};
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
  if (x < limits.liftEdge) {
    if (d<L.deck.near) return null;
    L.deck.y = floorY(L,lift);
    return L.deck;
  }
  if (x < 0) return L.channel;
  const i = Math.floor((d - limits.near) / L.tread);
  return L.steps[i] ?? L.landing;
}
