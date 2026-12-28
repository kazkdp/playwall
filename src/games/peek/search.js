import { Vector3 } from 'three';
import { finite } from './hunt.js';
import { RECESS } from './placement.js';

// Centres of the three movable props, relative to the recessed landscape.
export const spots=[-.225,0,.225].map(x=>new Vector3(x,-.195,-.215));
const up=new Vector3(0,1,0);
export function inRoom(out,gate,spot){
  out.copy(spot);
  if(!gate.windowOnly)out.z-=RECESS;
  return out.applyAxisAngle(up,gate.yaw).add(gate);
}

// Test the centre ray against the visible opening. A hand behind the film
// cannot push through it. Once inside, the whole world is available.
export function exposed(eye,spot,gate,spread,inside){
  if(inside)return true;
  const z=spot.z-(gate.windowOnly?0:RECESS);
  const f=eye.z/Math.max(.001,eye.z-z);
  const x=eye.x+(spot.x-eye.x)*f,y=eye.y+(spot.y-eye.y)*f;
  return eye.z>0 && Math.abs(y)<gate.halfHeight*.8 &&
    Math.abs(x)<gate.halfWidth*spread*Math.pow(1-Math.abs(y)/gate.halfHeight,.37);
}

// PlayWall supplies tracked joints and select edges in wall space. These
// are pushes inside a stencil, not free-moving objects for the SDK to grab.
// Pick ONE closest prop, including when the palm spans two of them.
export function pushes(){
  const p=new Vector3(),v=new Vector3(),delta=new Vector3(),ray=new Vector3();
  const held=new Set(),near=new Set();
  function pick(gate,eye,hands,tips,canPush){
    let best=Infinity,index=-1,contact=null;
    near.clear();
    function consider(i,d,h){
      if((!held.has(h.id) || h.start) && d<best){index=i;best=d;contact=h;}
    }
    function touch(i,x,y,z,h){
      const d=Math.hypot(x-p.x,Math.max(0,Math.abs(y-p.y)-.055),z-p.z);
      if(d<.145)near.add(h.id);
      if(d<.109)consider(i,d,h);
    }
    for(let i=0;i<spots.length;i++){
      inRoom(p,gate,spots[i]);
      for(const h of hands){
        const palm=h.shape?.palm||h;
        if(!gate.windowOnly)touch(i,palm.x,palm.y,palm.z,h);
        else {
          v.copy(palm).sub(eye);
          if(v.length()>.26){
            near.add(h.id);
            // The reach which opened the window is already in progress.
            if(!canPush)held.add(h.id);
          }
          if(v.length()>.28){
            ray.copy(p).sub(eye).normalize();
            const miss=v.normalize().distanceTo(ray);
            if(miss<.13)consider(i,miss,h);
          }
        }
        if(h.start && finite(h.dir)){
          ray.copy(h.dir).normalize();
          delta.copy(p).sub(h);
          const depth=delta.dot(ray);
          const miss=delta.addScaledVector(ray,-depth).length();
          if(depth>0 && miss<.11)consider(i,miss,h);
        }
      }
      if(!gate.windowOnly)for(const t of tips)touch(i,t.x,t.y,t.d,t);
    }
    // Only latch after contact. A slow approach through the wider
    // release radius must still work, independent of the other hand.
    for(const id of held)if(!near.has(id))held.delete(id);
    if(contact)held.add(contact.id);
    pick.held=held.size>0;
    if(!canPush || !contact)return -1;
    contact.buzz?.(.14,36);
    return index;
  }
  return pick;
}
