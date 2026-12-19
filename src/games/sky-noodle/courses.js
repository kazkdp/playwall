import { Vector3 } from '@iwsdk/core';

import { clearCore, showcase } from './tracks.js';

export const start=new Vector3();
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

// Also used to predict where a drifting opening will be at contact.
export function driftCenter(q,seconds,out){
  const drift=q.row.drift;
  const offset=drift.amp*q.radius*Math.sin(seconds*2*Math.PI*drift.freq+drift.phase);
  return out.copy(q.base).addScaledVector(q[drift.axis],offset);
}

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

export function airspace(width,height,glass=-.018,track=showcase) {
  const w=Math.min(width*.43,.5), h=Math.min(height*.41,.28);
  const scale=Math.min(1,width/.99,height/.67);
  const eye=new Vector3(), slope=new Vector3();
  const vertical=new Vector3(0,1,0);
  function build(row,index,ruby=false){
    return {
      index,row,ruby,pilot:new Vector3(),center:new Vector3(),normal:new Vector3(),
      base:new Vector3(),up:new Vector3(),right:new Vector3(),angle:0,
      radius:0,depth:0,hit:-10,stream:0,contact:new Vector3(),precision:0,
    };
  }
  const gates=track.rings.map((row,i)=>build(row,i));
  const shortcuts=track.shortcuts.map(row=>build(row,row.at,true));
  for(const q of shortcuts)gates[q.index].shortcut=q;
  const all=gates.concat(shortcuts);
  const beads=[];
  for(const link of track.beads){
    for(let i=0;i<link.count;i++)beads.push({
      link,note:i,u:(i+1)/(link.count+1),pos:new Vector3(),taken:false,hit:-10,
    });
  }
  const moving=all.filter(q=>q.row.drift || q.row.shutter);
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
    for(const q of all) {
      const {x,y,z,normal,radius}=q.row, room=z>0;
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
      q.right.crossVectors(vertical,q.normal).normalize();
      q.up.crossVectors(q.normal,q.right);
      q.base.copy(q.center);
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
  // Draw the curve in the same space as a hand sweep. Interpolating
  // world positions would pull the stars off line in the deep sky.
  // Limit the tangents when a long pull follows two close neighbours.
  const tangent=new Vector3();
  function arc(from,to,u,out){
    const step=Math.sign(to.index-from.index);
    const a=gates[from.index-step]?.pilot ?? start;
    const b=from.pilot, c=to.pilot;
    const d=gates[to.index+step]?.pilot ?? start;
    const span=b.distanceTo(c), v=1-u;
    out.lerpVectors(b,c,u*u*(3-2*u));
    out.addScaledVector(tangent.subVectors(c,a),u*v*v*span/(a.distanceTo(b)+span));
    out.addScaledVector(tangent.subVectors(d,b),-v*u*u*span/(c.distanceTo(d)+span));
    return toWorld(out,out);
  }
  function animate(seconds) {
    for(const q of moving){
      const {drift,shutter}=q.row;
      if(shutter)q.angle=shutter.phase+seconds*shutter.speed;
      if(drift){
        driftCenter(q,seconds,q.center);
        toPilot(q.center,q.pilot);
      }
    }
    for(const bead of beads){
      const {link,u,pos}=bead;
      arc(gates[link.from],gates[link.to],u,pos);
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
  // A ghost follows the launch projection at the current wall size.
  // Room landmarks use stage coordinates, just like the physical gates.
  function encode(p,out){
    if(p.z>glass)return out.set(p.x/w,p.y/h,(p.z-glass)/near);
    toPilot(p,out);
    return out.set(out.x/w,out.y/h,out.z);
  }
  function decode(p,out){
    if(p.z>0)return out.set(p.x*w,p.y*h,glass+p.z*near);
    return toWorld(out.set(p.x*w,p.y*h,p.z),out);
  }
  place(0,.23,.8);
  animate(0);
  return {gates,all,beads,arc,animate,encode,decode,scale,glass,place,fit,toWorld,toPilot,pilotDepth,eye};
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

// Use the exact same local basis, angular sector and open centre as the shader.
export function blocked(q,point,angle=q.angle) {
  const shutter=q.row.shutter;
  if(!shutter)return false;
  const x=point.dot(q.right)-q.center.dot(q.right);
  const y=point.dot(q.up)-q.center.dot(q.up);
  const r=Math.hypot(x,y);
  return r>clearCore*bore*q.radius &&
    x*Math.cos(angle)+y*Math.sin(angle)>r*Math.cos(.5*shutter.span);
}
