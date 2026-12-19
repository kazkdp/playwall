import { Vector3 } from '@iwsdk/core';

// Projected x/y, steering depth (or fraction of available room depth),
// plane normal and aperture size. Keep the opening push, then let
// the palm sweep left at the same height before climbing. The last
// sky gate lines up with the first room gate on the pull back.
export const start=new Vector3();
const layout=[
  [ 0,    0,   -.255, [0,0,-1],        .154],
  [-.06, .03, -.46,  [-.38,.11,-1],   .119],
  [-.34, .04, -.657, [-1.2,.04,-.80], .135],
  [-.61, .06, -.725, [-1.1,.80,-.78], .123],
  [-.44, .45, -.84,  [ .76,.80,-.91], .108],
  [ .06, .52, -.90,  [1,-.12,-.69],   .108],
  [ .55, .24, -.825, [ .52,-.21,1],   .111],
  [ .54,-.23, -.61,  [-.04,-.17,1],   .115],
  [ .60,-.29,  .31,  [ .30,.08,1],    .121],
  [1.12, .32,  .69,  [-.24,.53,1],    .142],
  [-.48, .54,  .88,  [-1,-.28,-.61],   .136],
  [-1.22,-.25, .36,  [ .14,-.58,-1],  .135],
];
export const gateCount=layout.length;
// The waist of the flared inner wall is the scoring circle, at z=0.
// All three dimensions below are fractions of the route's ring radius.
export const bore=.928, rim=1.08, halfDepth=.146;
export const relayTime=.32, passageTime=.43;
export const farDepth=.90;

// Preserve the launch exactly through ring two. Beyond it the projection
// eases off instead of multiplying every aiming correction by 5.6.
// Continue the opening parabola with the same depth and slope at the join.
const bend=.50, run=bend-.42;
const join=bend+4.6*run*run/.32, slope=1+4.6*run/.16, easeDepth=.35;
function stretch(z) {
  if(z>bend)return join+slope*(z-bend)/(1+easeDepth*(z-bend));
  const x=Math.max(0,z-.42);
  return z+4.6*(x*x/.32);
}
function unstretch(z) {
  if(z<=.42)return z;
  if(z>join)return bend+(z-join)/(slope-easeDepth*(z-join));
  const y=z-.42;
  return .42+2*y/(1+Math.sqrt(1+57.5*y));
}

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));

// Continue the launch sight line through the glass. Near the viewer the
// projection would converge to a point, so level off before the face guard.
function perspective(z,distance) {
  const extra=z-.32*distance;
  return extra<=0?z:.32*distance+extra/(1+extra/(.15*distance));
}

// Use the sky's angular response in the middle. Ease out the contraction
// over the outer sweep so the shoulders and wide room rings stay reachable.
function project(x,edge,k) {
  const t=clamp((Math.abs(x)/edge-.4)/.6,0,1);
  return x*(1-k*(1-t*t*(3-2*t)));
}

function unproject(x,edge,k) {
  if(Math.abs(x)>=edge)return x;
  if(Math.abs(x)<=edge*.4*(1-k))return x/(1-k);
  // Only the transition band needs inversion. It is strictly monotone.
  let lo=edge*.4, hi=edge;
  for(let i=0;i<32;i++) {
    const mid=(lo+hi)*.5;
    if(project(mid,edge,k)<Math.abs(x))lo=mid;
    else hi=mid;
  }
  return Math.sign(x)*(lo+hi)*.5;
}

export function airspace(width,height,glass=-.018) {
  const w=Math.min(width*.43,.5), h=Math.min(height*.41,.28);
  const scale=Math.min(1,width/.99,height/.67);
  const eye=new Vector3(), slope=new Vector3();
  const gates=layout.map((row,index)=>({
    index,pilot:new Vector3(),center:new Vector3(),normal:new Vector3(),
    radius:0,depth:0,hit:-10,stream:0,contact:new Vector3(),precision:0,
  }));
  let near,extent,turn,roomTurn;
  function expand(z) {
    if(z>turn)return 2*roomTurn-stretch(2*turn-z);
    return z<0?-stretch(-z):stretch(z);
  }
  function pilotDepth(z) {
    if(z>roomTurn)return 2*turn-unstretch(2*roomTurn-z);
    return z<0?-unstretch(-z):unstretch(z);
  }
  function toWorld(p,out) {
    const z=expand(p.z), distance=eye.z-glass;
    const d=perspective(z,distance), k=d/distance;
    const x=z>0?project(p.x,w,k):p.x*(1-k);
    const y=z>0?project(p.y,h,k):p.y*(1-k);
    return out.set(x+slope.x*d,y+slope.y*d,glass+z);
  }
  function toPilot(p,out) {
    const z=p.z-glass, distance=eye.z-glass;
    const d=perspective(z,distance), k=d/distance;
    const x=p.x-slope.x*d, y=p.y-slope.y*d;
    return out.set(z>0?unproject(x,w,k):x/(1-k),z>0?unproject(y,h,k):y/(1-k),pilotDepth(z));
  }
  function place(x,y,z) {
    eye.set(x,y,Math.max(.43,z));
    const distance=eye.z-glass;
    slope.set(clamp(x/distance,-.52,.52),clamp(y/distance,-.75,.75),0);
    extent=near=clamp(distance-.38,.112,.63);
    // Mirror the sky only as far as the last room ring needs it.
    // At a typical launch distance the whole room is linear. Freeze
    // this choice at launch so leaning never changes the hand gain.
    roomTurn=Math.max(.42,extent*.88+.007);
    turn=unstretch(roomTurn);
    update();
  }
  function update() {
    for(const q of gates) {
      const [x,y,z,normal,radius]=layout[q.index], room=z>0;
      q.pilot.set(x*w,y*h,room?z*near:z);
      if(room) {
        // Keep the course fixed in the room when correcting perspective.
        q.center.copy(q.pilot); q.center.z+=glass;
        toPilot(q.center,q.pilot);
      } else toWorld(q.pilot,q.center);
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
  return {gates,scale,glass,place,fit,toWorld,toPilot,pilotDepth,eye};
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
