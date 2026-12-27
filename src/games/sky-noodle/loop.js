import { Vector3 } from '@iwsdk/core';
import { gateSlot } from './courses.js';
import { clamp, ease } from './flight.js';
import { clearance } from './room.js';

// One lap is the circle a hand draws: push in, sweep across, pull out, sweep back.
// Sky rows: x and y are fractions of the window as seen from launch, z in metres
// behind the glass. Room rows: x, y and z are fractions of the room in front.
// yaw turns a ring's face from straight in (0) towards the direction of the sweep.
const sky=(x,y,z,yaw=0,size=1)=>({x,y,z,yaw,size});
const room=(x,y,z,yaw=0,size=1)=>({x,y,z,yaw,size,room:true});
const rows=[
  sky(.05,0,-.35), sky(.62,.55,-1.15), sky(.8,-.45,-2.05,.25),
  sky(0,.05,-2.75,.95,1.12), sky(-.8,.5,-2,2.8), sky(-.5,-.5,-1.05,Math.PI),
  room(-.22,-.05,.36,Math.PI), room(-.82,.45,.78,2.75),
  room(0,.72,.92,-1.05,1.1), room(.78,.12,.62,-.25),
];
rows[3].landmark=true;
export const lapRings=rows.length, worlds=4, seedsPerLeg=3;
export const deepest=3.05;
const vertical=new Vector3(0,1,0);

export function fitLoop(width,height,glass,from,area){
  const eye=from.clone();
  const distance=Math.max(.43,eye.z-glass);
  const px=width*.5-.065, py=height*.5-.065;
  let span=Math.min(1,distance/1.6), depth=Math.min(span,(distance-clearance)/.76);
  if(area){
    span=Math.min(span,area.x1/1.1,-area.x0/1.1,area.ceilY/.91,-area.floorY/.48);
    depth=Math.min(depth,(area.z1-glass)/.8);
    for(const {min,max} of area.obstacles??[]){
      if(max.x<-1.1 || min.x>1.1 || max.y<-.48 || min.y>.91 || max.z<glass)continue;
      const across=Math.max(min.x/1.1,-max.x/1.1,min.y/.91,-max.y/.48);
      const front=(min.z-glass-.06)/.75;
      if(across>=span || front>=depth)continue;
      if(front>.12 || front>across)depth=front;
      else span=across;
    }
  }
  span=clamp(span,.04,1); depth=clamp(depth,.05,span);
  const near=.75*depth, rx=.82*span, top=.66*span, bottom=-.36*span;
  const shift=clamp(eye.x,-.24,.24)*span;
  const roomMix=z=>ease((z-glass)/Math.max(.08,near*.7));
  // Steering happens on the plane of the glass. Behind it a held hand keeps Pip
  // on one line of sight, so rings ask for the same reach at every depth.
  const zoom=z=>z<glass?1+(glass-z)/distance:1;
  function toWorld(a,z,out){
    const t=zoom(z);
    return out.set(eye.x+(a.x-eye.x)*t,eye.y+(a.y-eye.y)*t,z);
  }
  function toPane(p,out){
    const t=zoom(p.z);
    return out.set(eye.x+(p.x-eye.x)/t,eye.y+(p.y-eye.y)/t,0);
  }
  // The room funnels into the window on the way in. Pip never meets the frame.
  function clampPane(a,z){
    const k=roomMix(z);
    a.x=clamp(a.x,-px+(shift-rx+px)*k,px+(shift+rx-px)*k);
    a.y=clamp(a.y,-py+(bottom+py)*k,py+(top-py)*k);
    return a;
  }
  const paneScale=Math.min(1,width/1.1,height/.66);
  const p=new Vector3();
  // Each world mirrors the lap or turns it upside down, four laps in all.
  function place(q,index){
    const lap=Math.floor(index/lapRings), row=rows[index%lapRings];
    const side=lap%2?-1:1, lift=lap%4>1?-1:1;
    const r=row.size*(row.room?.15*clamp(span/.75,.62,1.15):.118*paneScale);
    if(row.room){
      const w=Math.max(0,rx-r), y=row.y*lift;
      q.center.set(shift+side*row.x*w,y>0?y*(top-r):-y*(bottom+r),glass+row.z*near);
    }else{
      const z=glass+row.z;
      p.set(side*row.x*(width*.5-1.2*r-.02),lift*row.y*(height*.5-1.2*r-.02),0);
      toWorld(p,z,q.center);
    }
    q.radius=r*(row.room?1:zoom(q.center.z));
    q.normal.set(-side*Math.sin(row.yaw),0,-Math.cos(row.yaw));
    q.right.crossVectors(vertical,q.normal).normalize();
    q.up.crossVectors(q.normal,q.right);
    q.index=index; q.lap=lap; q.room=!!row.room; q.line=true;
    q.landmark=!!row.landmark; q.hit=-10; q.tailPending=false;
    return q;
  }
  const home=toWorld(clampPane(new Vector3(shift*.5,0,0),glass+near*.3),glass+near*.3,new Vector3());
  return {eye,place,toWorld,toPane,clampPane,zoom,home,near,span,make:gateSlot};
}

// A smooth line from a, leaving along da, that threads b along its axis.
const reach=new Vector3();
export function trail(a,da,b,db,u,out){
  const v=1-u, arm=reach.subVectors(b,a).length()*.85;
  return out.lerpVectors(a,b,u*u*(3-2*u))
    .addScaledVector(da,u*v*v*arm).addScaledVector(db,-v*u*u*arm);
}
