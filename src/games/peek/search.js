import { Vector3 } from 'three';
import { finite } from './hunt.js';
import { RECESS } from './placement.js';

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

// Tracked tips and palm centres share a hand id. Check the path between
// consecutive samples as well as the endpoint for light sideways brushes.
// Each contact is evaluated in the local frame of the open portal.
export function pushes(){
  const held=new Map(),near=new Set(),last=new Map();
  const p=new Vector3(),v=new Vector3(),delta=new Vector3(),ray=new Vector3();
  let frame=0;
  function pick(gate,eye,hands,tips,canPush,spots,available=(1<<spots.length)-1){
    let best=Infinity,index=-1,contact;
    frame++;near.clear();
    function consider(i,score,h){
      if(!canPush || !(available & 1<<i) || (held.has(h.id) && !h.start))return;
      if(score<best){index=i;best=score;contact=h;}
    }
    function touch(h,sample,z,key){
      v.set(sample.x,sample.y,z).sub(gate).applyAxisAngle(up,-gate.yaw);
      v.z+=RECESS;
      if(!finite(v))return;
      let prev=last.get(key);
      if(!prev){prev=new Vector3();last.set(key,prev);}
      const sweep=prev.ready && prev.frame===frame-1 && prev.distanceToSquared(v)<.30**2;
      for(let i=0;i<spots.length;i++){
        const spot=spots[i];
        // A padded box follows the entire stand of leaves, including its
        // front surface. Allow a little extra contact area around the hand.
        const w=spot.width+.019,y=spot.height*.5+.027,d=spot.depth+.032;
        const x0=v.x-spot.x,y0=v.y-spot.y-.009,z0=v.z-spot.z-.012;
        if(held.get(h.id)===i && Math.abs(x0)<w+.028 && Math.abs(y0)<y+.028 && Math.abs(z0)<d+.035)near.add(h.id);
        function distance(xa,ya,za){
          const a=Math.abs(xa)/w,b=Math.abs(ya)/y,c=Math.abs(za)/d;
          // Keep the corners of the crest touchable. Overlaps go to
          // the nearest centre after accounting for the different sizes.
          if(Math.max(a,b,c)>1)return Infinity;
          return (a*a+b*b+c*c)/3;
        }
        let score=distance(x0,y0,z0);
        if(score===Infinity && sweep){
          delta.copy(prev).sub(v);
          const f=Math.min(1,Math.max(0,-(delta.x*x0+delta.y*y0+delta.z*z0)/(delta.lengthSq()||1)));
          score=distance(x0+delta.x*f,y0+delta.y*f,z0+delta.z*f);
        }
        if(score!==Infinity)consider(i,score,h);
      }
      prev.copy(v);prev.frame=frame;prev.ready=canPush;
    }
    for(const h of hands){
      const palm=h.shape?.palm||h;
      if(!gate.windowOnly)touch(h,palm,palm.z,'p'+h.id);
      else{
        v.copy(palm).sub(eye);
        if(v.length()>.26){
          near.add(h.id);
          // A compact gate opens with a reach. Require a new gesture.
          if(!canPush)held.set(h.id,-1);
        }
        if(v.length()>.28){
          v.normalize();
          for(let i=0;i<spots.length;i++){
            inRoom(p,gate,spots[i]);
            ray.copy(p).sub(eye).normalize();
            const miss=v.distanceTo(ray);
            if(miss<.15)consider(i,miss,h);
          }
        }
      }
      if(h.start && finite(h.dir)){
        ray.copy(h.dir).normalize();
        for(let i=0;i<spots.length;i++){
          inRoom(p,gate,spots[i]);
          delta.copy(p).sub(h);
          const depth=delta.dot(ray);
          const miss=delta.addScaledVector(ray,-depth).length();
          if(depth>0 && miss<spots[i].width+.023)consider(i,miss,h);
        }
      }
    }
    if(!gate.windowOnly)for(const t of tips)touch(t,t,t.d,'t'+t.id);
    for(const id of held.keys())if(!near.has(id))held.delete(id);
    if(contact)held.set(contact.id,index);
    pick.held=held.size>0;
    if(!contact)return -1;
    contact.buzz?.(.14,36);
    return index;
  }
  pick.reset=()=>{held.clear();last.clear();pick.held=false;};
  return pick;
}
