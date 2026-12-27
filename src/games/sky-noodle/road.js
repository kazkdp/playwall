import { CatmullRomCurve3, Vector3 } from '@iwsdk/core';
import { gateSlot } from './courses.js';
import { clamp, ease } from './flight.js';
import { clearance } from './room.js';

const w=(x,y,z)=>[x*(1-z/1.6),.22+(y-.22)*(1-z/1.6),z];
const road=new CatmullRomCurve3([
  [0,.05,.45],w(0,0,0),w(-.2,.02,-1),w(-.24,.05,-2.2),w(0,.06,-3),
  w(.24,.05,-2.2),w(.2,0,-1),w(0,.02,0),
  [.25,.10,.40],[.60,.25,.70],[.30,.42,.55],[-.30,.42,.55],[-.60,.20,.70],[-.30,.05,.60],
].map(p=>new Vector3(...p)),true);

// Arc fraction, lateral offset in steering metres, opening radius.
// Keeping the reference arc parameter avoids crowding the room on a small fit.
const layout=[
  [.075,-.156,.210,.17], [.223,-.159,-.224,.29],
  [.371,.322,.005,.40], [.519,-.037,.045,.29], [.667,-.142,-.216,.17],
  [.765,.30,.012,.20], [.865,-.166,.214,.22], [.965,-.154,-.18,.22],
];
const vertical=new Vector3(0,1,0);

export function fitRoad(width,height,glass,eye,area) {
  eye=eye.clone();
  const distance=Math.max(.4,eye.z-glass);
  const pane=Math.min(1,width/1.12,height/.84,distance/1.05);
  // Reserve the full steering envelope in front of furniture and the viewer.
  let room=Math.min(1,distance/1.6);
  let depth=Math.min(room,(distance-clearance)/.76);
  if(area){
    room=Math.min(room,area.x1/1.1,-area.x0/1.1,area.ceilY/.91,-area.floorY/.48);
    depth=Math.min(depth,(area.z1-glass)/.8);
    for(const {min,max} of area.obstacles??[]){
      if(max.x<-1.1 || min.x>1.1 || max.y<-.48 || min.y>.91 || max.z<glass)continue;
      const across=Math.max(min.x/1.1,-max.x/1.1,min.y/.91,-max.y/.48);
      const front=(min.z-glass-.06)/.75;
      if(across>=room || front>=depth)continue;
      if(front>.12 || front>across)depth=front;
      else room=across;
    }
  }
  room=clamp(room,.04,1);
  depth=clamp(depth,.02,room);
  // Ease the loop under the eyes for an off-centre launch.
  const shift=clamp(eye.x,-.24,.24)*room;
  room=Math.max(.04,room-Math.abs(shift)/1.1);
  function sample(u,p){
    road.getPointAt(u%1,p);
    const z=p.z;
    if(z<0){
      const t=1-z/distance;
      p.x=eye.x+(p.x*pane/(1-z/1.6)-eye.x)*t;
      p.y=eye.y+((.22+(p.y-.22)/(1-z/1.6))*pane-eye.y)*t;
      p.z=glass+z;
    }else{
      p.x=p.x*room+shift*ease(z/.42);
      p.y*=room;
      p.z=glass+z*depth;
    }
    return p;
  }
  const gates=layout.map(([u,x,y,r],index)=>{
    const q=gateSlot();
    sample(u,q.center);
    q.room=index>=5;
    q.index=index; q.u=u; q.line=true;
    q.radius=r*(q.room?room:pane);
    q.offset=new Vector3(x,y,0);
    q.center.addScaledVector(q.offset,q.radius/.22);
    q.normal.subVectors(eye,q.center).normalize();
    q.right.crossVectors(vertical,q.normal).normalize();
    q.up.crossVectors(q.normal,q.right);
    return q;
  });
  function size(u){
    const i=gates.findIndex(q=>q.u>u);
    const a=gates[i<=0?gates.length-1:i-1],b=gates[i<0?0:i];
    const t=ease((u-a.u+(i===0?1:0))/(b.u-a.u+(i<=0?1:0)));
    return (a.radius+(b.radius-a.radius)*t)/.22;
  }
  // Measure direction on the fitted loop, including the tight room bends.
  const before=new Vector3(),after=new Vector3();
  function inward(u){
    sample(u+1-.002,before);
    sample(u+.002,after);
    return after.sub(before).normalize().z;
  }
  return {gates,sample,size,inward,room,pane};
}
