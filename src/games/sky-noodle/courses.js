import { Vector3 } from '@iwsdk/core';

// Pilot coordinates are metres across the glass and metres of depth.
// A straight push from neutral threads the first two rings. Turn up
// and right, come out through the window, bank left and return home.
export const start=new Vector3();
const layout=[
  // projected x, y, depth fraction, plane normal, clear size at glass
  [0,     0,   -.43, [0,0,-1],        .142],
  [-.07, .03, -1,   [.76,.52,-.49],  .135],
  [ .53, .46, -.53, [.25,.04,1],     .115],
  [ .61,-.34,  .35, [-.32,-.18,1],   .113],
  [-.04,-.49,  .73, [-1,.32,.72],    .115],
  [-.76, .12,  .34, [.06,.28,-1],    .118],
];

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function airspace(width,height,glass=-.018) {
  const w=Math.min(width*.43,.5), h=Math.min(height*.41,.28);
  const scale=Math.min(1,width/.99,height/.67);
  const eye=new Vector3(), slope=new Vector3();
  const gates=layout.map((row,index)=>({
    index,pilot:new Vector3(),center:new Vector3(),normal:new Vector3(),
    radius:0,hit:-10,contact:new Vector3(),precision:0,
  }));
  let deep,near,extent;
  function toWorld(p,out) {
    // The sky opens out along the original line of sight. Once in the
    // room, lateral and vertical movements are independent of depth.
    const d=Math.min(0,p.z), f=1-d/(eye.z-glass);
    return out.set(p.x*f+slope.x*d,p.y*f+slope.y*d,glass+p.z);
  }
  function toPilot(p,out) {
    const z=p.z-glass, d=Math.min(0,z), f=1-d/(eye.z-glass);
    return out.set((p.x-slope.x*d)/f,(p.y-slope.y*d)/f,z);
  }
  function place(x,y,z) {
    eye.set(x,y,Math.max(.43,z));
    const distance=eye.z-glass;
    slope.set(clamp(x/distance,-.52,.52),clamp(y/distance,-.75,.75),0);
    deep=clamp(distance*.86,.59,.71);
    extent=near=clamp(distance-.38,.102,.51);
    update();
  }
  function update() {
    for(const q of gates) {
      const [x,y,z,normal,radius]=layout[q.index], room=z>0;
      q.pilot.set(x*w,y*h,z*(room?near:deep));
      toWorld(q.pilot,q.center);
      const bank=room?clamp((near-.04)/.21,.12,1):1;
      const nx=normal[0]*bank, ny=normal[1]*bank;
      const nz=q.index===1?Math.max(normal[2],-width*.46):normal[2];
      q.normal.set(nx,ny,room?nz:nz-nx*slope.x-ny*slope.y).normalize();
      const f=1-q.pilot.z/(eye.z-glass);
      q.radius=scale*radius*(room?clamp(f,.77,1):f);
    }
  }
  function fit(eyeZ) {
    const limit=eyeZ-.36-glass;
    if(near<=limit && (near===extent || limit<near+.095))return false;
    const adjusted=clamp(limit-.035,.09,extent);
    if(adjusted===near)return false;
    near=adjusted; update();
    return true;
  }
  place(0,.23,.8);
  return {gates,scale,glass,place,fit,toWorld,toPilot,eye};
}

export function side(p,q) {
  return (p.x-q.center.x)*q.normal.x+(p.y-q.center.y)*q.normal.y+(p.z-q.center.z)*q.normal.z;
}

// The dragon's head must actually traverse the open disk. A lateral
// swipe, a near approach, a hover or a pass through the metal all miss.
// Either face works, so turning around after a miss is enough to recover.
export function passes(a,b,q,contact) {
  const before=side(a,q), after=side(b,q);
  if(before===0 || before*after>0) return false;
  const u=before/(before-after);
  const x=a.x+(b.x-a.x)*u-q.center.x;
  const y=a.y+(b.y-a.y)*u-q.center.y;
  const z=a.z+(b.z-a.z)*u-q.center.z;
  if(x*x+y*y+z*z >= (q.radius*.928)**2)return false;
  contact?.lerpVectors(a,b,u);
  return true;
}
