import { Vector3 } from '@iwsdk/core';

// Projected x/y, steering depth (or fraction of available room depth),
// plane normal and aperture size. Keep the two opening rings on the
// same push, then climb left into a broad arc behind the glass.
export const start=new Vector3();
const layout=[
  [ 0,    0,   -.255, [0,0,-1],        .154],
  [-.06, .03, -.46,  [-.38,.11,-1],   .119],
  [-.30, .29, -.56,  [-.49,.18,-1],   .113],
  [-.65, .25, -.70,  [-.17,.12,-1],   .099],
  [-.42, .55, -.845, [ .64,.23,-.91], .095],
  [ .09, .45, -.90,  [1,-.18,-.69],   .104],
  [ .63, .21, -.824, [ .48,-.19,1],   .102],
  [ .42,-.26, -.59,  [-.13,-.20,1],   .114],
  [ .60,-.43,  .31,  [ .30,.08,1],    .121],
  [1.12, .42,  .69,  [-.24,.53,1],    .142],
  [-.48, .72,  .88,  [-1,-.28,-.61],   .136],
  [-1.22,-.44, .36,  [ .14,-.58,-1],  .135],
];
export const gateCount=layout.length;
// The waist of the flared inner wall is the scoring circle, at z=0.
// All three dimensions below are fractions of the route's ring radius.
export const bore=.928, rim=1.08, halfDepth=.146;
export const relayTime=.32, passageTime=.43;
export const farDepth=.90;

// Preserve the near push, then gradually open up the sky. Mapping the
// pilot distance to world depth (and back) keeps hand reach independent
// of scenery scale. At 90 cm of pilot travel Pip is 2.74 m into the sky.
function expand(z) {
  const x=Math.max(0,-z-.42);
  return z-4.6*(x<.16?x*x/.32:x-.08);
}
function compress(z) {
  if(z>=-.42)return z;
  const y=-z-.42;
  const x=y<.528?2*y/(1+Math.sqrt(1+57.5*y)):(y+.368)/5.6;
  return -.42-x;
}

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function airspace(width,height,glass=-.018) {
  const w=Math.min(width*.43,.5), h=Math.min(height*.41,.28);
  const scale=Math.min(1,width/.99,height/.67);
  const eye=new Vector3(), slope=new Vector3();
  const gates=layout.map((row,index)=>({
    index,pilot:new Vector3(),center:new Vector3(),normal:new Vector3(),
    radius:0,depth:0,hit:-10,stream:0,contact:new Vector3(),precision:0,
  }));
  let near,extent;
  function toWorld(p,out) {
    // The sky opens out along the original line of sight. Once in the
    // room, lateral and vertical movements are independent of depth.
    const z=expand(p.z), d=Math.min(0,z), f=1-d/(eye.z-glass);
    return out.set(p.x*f+slope.x*d,p.y*f+slope.y*d,glass+z);
  }
  function toPilot(p,out) {
    const z=p.z-glass, d=Math.min(0,z), f=1-d/(eye.z-glass);
    return out.set((p.x-slope.x*d)/f,(p.y-slope.y*d)/f,compress(z));
  }
  function place(x,y,z) {
    eye.set(x,y,Math.max(.43,z));
    const distance=eye.z-glass;
    slope.set(clamp(x/distance,-.52,.52),clamp(y/distance,-.75,.75),0);
    extent=near=clamp(distance-.38,.112,.63);
    update();
  }
  function update() {
    for(const q of gates) {
      const [x,y,z,normal,radius]=layout[q.index], room=z>0;
      q.pilot.set(x*w,y*h,room?z*near:z);
      toWorld(q.pilot,q.center);
      const bank=room?clamp((near-.04)/.21,.12,1):1;
      const nx=normal[0]*bank, ny=normal[1]*bank;
      const distance=eye.z-glass;
      const sx=slope.x-q.pilot.x/distance, sy=slope.y-q.pilot.y/distance;
      q.normal.set(nx,ny,room?normal[2]:normal[2]-nx*sx-ny*sy).normalize();
      const f=1-(q.center.z-glass)/distance;
      // Leave part of the perspective falloff intact. The second gate
      // stays visible inside the first when looking down the launch line.
      const skySize=1+(q.index===0?1:.79)*(f-1);
      q.radius=scale*radius*(room?clamp(f,.85,1):skySize);
      // Fit both lips on the correct side of the glass even at short reach.
      const tilt=Math.hypot(q.normal.x,q.normal.y);
      const space=(Math.abs(q.center.z-glass)-.001)/q.radius-rim*tilt;
      q.depth=clamp(space/Math.max(.001,Math.abs(q.normal.z)),0,halfDepth);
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
  if(x*x+y*y+z*z >= (q.radius*bore)**2)return false;
  contact?.lerpVectors(a,b,u);
  return true;
}
