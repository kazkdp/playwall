import {furnitureBoxes} from './envelope.js';
import {roomPlan,hasRoomBounds} from './room-route.js';
import {Vector3} from 'three';
import {skyRoute as crossing} from './valley-route.js';
import {radius} from './valley-route.js';
export const lead=.36;
export const hitch=.2975, parked=-.30;
// 215 mm buffer-to-buffer wagons with a 40 mm straight drawbar gap.
export const coachHitch=hitch+.255;
export const journeys=[
 {name:'Meadow Loop',r:.36,left:.36,right:.36,height:0},
 {name:'Willow Bend',r:.31,left:.38,right:.62,height:0},
 {name:'Cedar Ridge',r:.36,left:.51,right:.51,height:.078,bridge:'timber',bays:7,span:.11},
 {name:'Suncrest Viaduct',r:.417,left:.65,right:.65,flare:.057,height:.128,bridge:'stone',bays:9,span:.122},
 {name:'Starlight Pass',r:.315,left:.71,right:.71,flare:.084,height:.161,bridge:'suspension',bays:9,span:.126},
 {name:'Flying Eight',shape:'eight',bridge:'timber',bays:7,span:.11},
 {name:'Twin Spirals',shape:'spiral',bridge:'stone',bays:9,span:.088},
 {name:'Summit Express',shape:'summit',bridge:'suspension',bays:9,span:.126}
];
export function route(index=0,context,interior=crossing){
 const spec=journeys[index];
 const plan=context&&roomPlan(index,spec,lead,context);
 // A rejected scan must never fall back to a larger loop. Retain the
 // bridge style on the shortest footprint when the extended layout fails.
 const blocked=!plan&&context?.space?.scanned&&Number.isFinite(context.space.x0);
 const {left,right,r,height,flare=0}=blocked?journeys[0]:spec.shape?journeys[4]:spec;
 // Two tangent arcs and a common tangent connect unequal approaches.
 const width=2*(radius+flare-r),angle=Math.atan2(width,right-left);
 const straight=Math.hypot(width,right-left);
 const flat=plan?.flat??left+Math.PI*r+straight+right;
 function side(sign,z,end){
   const t=Math.max(0,(z-lead)/(end-lead||1));
   // Opposing circular arcs give a horizontal tangent at both ends of the flare.
   const half=(end-lead)*.5,offset=flare*.5;
   let shift=0;
   if(flare&&t>0){
     const R=(half*half+offset*offset)/(2*offset),dz=Math.min(t,1-t)*2*half;
     shift=R-Math.sqrt(R*R-dz*dz);
     if(t>.5)shift=flare-shift;
   }
   return new Vector3(sign*(radius+shift),0,z);
 }
 function sample(s){
   if(s<=left)return side(-1,s,left);
   if(s>=flat-right)return side(1,flat-s,right);
   const t=s-left;
   const a=t<r*angle?t/r:Math.max(angle,(t-straight)/r);
   const line=Math.max(0,Math.min(straight,t-r*angle));
   return new Vector3(-width/2-r*Math.cos(a)+line*Math.sin(angle),0,left+r*Math.sin(a)+line*Math.cos(angle));
 }
 function classic(s){
   const p=sample(s);
   const t=Math.max(0,Math.min(1,(Math.min(s,flat-s)-lead)/(flat/2-lead-.09)));
   p.y=height*t*t*(3-2*t);
   return p;
 }
 const fitted=plan?{...spec,depth:plan.depth,width:plan.width,height:plan.height}:
   (blocked||spec.shape)?{...spec,height}:spec;
 const path=measure(fitted,plan??{flat,at:classic},interior);
 path.mineOffset=plan?.mineOffset??(blocked?.29:undefined);
 if(!plan&&!blocked)path.pickup-=spec.bridge==='suspension'?.055:.19;
 return path;
}

// All builders use the same 3D odometer, axle solver and world sockets.
export function measure(spec,plan,interior=crossing){
 const {flat}=plan;
 const n=Math.max(1800,Math.ceil(flat*480)),dist=new Float64Array(n+1),samples=[plan.at(0)];
 for(let i=1;i<=n;i++){
   const p=plan.at(flat*i/n);
   dist[i]=dist[i-1]+p.distanceTo(samples[i-1]);samples.push(p);
 }
 const room=dist[n],length=room+interior.length;
 function at(distance){
   let s=((distance%length)+length)%length;
   if(s<room){
     let a=0,b=n;
     while(b-a>1){const m=(a+b)>>1;if(dist[m]<=s)a=m;else b=m}
     return samples[a].clone().lerp(samples[b],(s-dist[a])/(dist[b]-dist[a]));
   }
   return interior.at(s-room);
 }
 function pose(o,s,base){
   let a,b,lo=base/2,hi=lo*1.02;
   for(let i=0;i<11;i++){
     const d=(lo+hi)/2;a=at(s-d);b=at(s+d);
     if(a.distanceTo(b)>base)hi=d;else lo=d;
   }
   o.position.copy(a).lerp(b,.5);
   o.rotation.set(-Math.atan2(b.y-a.y,Math.hypot(b.x-a.x,b.z-a.z)),Math.atan2(b.x-a.x,b.z-a.z),0,'YXZ');
 }
 // Reference distances are the engine centre. Spot the wagon, not the cab.
 // Park broadside to the player. On the suspension span load between towers.
 function chain(s){
   const f=s*n/flat,j=Math.floor(f);
   return dist[j]+(f-j)*(dist[j+1]-dist[j]);
 }
 const centre=plan.centre===undefined?room/2:chain(plan.centre);
 const spans=(plan?.spans??[]).map(chain);
 const pickup=centre+hitch,drop=room+interior.berth+hitch;
 return {at,pose,room,length,centre,spans,spec,pickup,drop,interior};
}
// Transform sensed world boxes into game coordinates. Never treat a missing
// scan as an empty room. Keep a short sweep option even on a generous scan.
export function layout(w,h,space,boxes,glass,eyeY){
  const k=Math.min(.8,w/1.05,h/.48);
  // The wall origin is its centre. Sample the starting pose once, never
  // move the railway in response to a lean, crouch or tracking interruption.
  const low=-h/2+.115*k,high=h/2-.287*k;
  const goal=Number.isFinite(eyeY)?eyeY-.50:-Math.min(.29,h*.32);
  const floor=Number.isFinite(space?.floorY)?space.floorY:-Infinity;
  const height=s=>Math.min(high,Math.max(low,goal,floor+.12*s));
  let scale=k;
  if(!space?.scanned||space.tooClose||!Number.isFinite(space.z1))scale=Math.min(scale,.8*Math.min(w/1.05,h/.48));
  else if(hasRoomBounds(space))scale=Math.min(scale,Math.max(.42,(space.z1-glass-.16)/1.25));
  const y=height(scale);
  for(const b of furnitureBoxes(boxes,space,glass,y)){
    // Only shrink for a solid blocking the central approach. Flanking
    // furniture is handled independently by the two wings.
    if(b.max.y<y-.045*scale||b.min.y>y+.195*scale||
       b.max.x<-.47*scale||b.min.x>.47*scale)continue;
    // Leave space for a local ramp when a low table starts beyond the lead.
    if(b.min.z-glass>.6*scale&&b.max.y<y+.065*scale)continue;
    if(b.min.x>0||b.max.x<0)continue;
    scale=Math.min(scale,Math.max(.32,(b.min.z-glass-.15)/1.25));
  }
  return {scale,y:height(scale)};
}
// Accept short segments swept through the guide. Neither a stationary pose
// nor a jump on tracking recovery draws a line across the room.
export function sweep(points,scale=1,assisted=false){
  const made=points.map(()=>false),prev=new Map();
  const delta=new Vector3(),offset=new Vector3();
  let count=0;
  function step(samples,dt){
    const ids=new Set(samples.map(s=>s.id));
    for(const id of prev.keys())if(!ids.has(id))prev.delete(id);
    for(const {id,p,tip} of samples){
      const a=prev.get(id);
      if(!a||!dt){prev.set(id,p.clone());continue}
      const d2=delta.subVectors(p,a).lengthSq();
      if(d2*scale*scale<(assisted?.012:.003)**2)continue;
      if(d2<=.20**2){
        const range=assisted?(tip?.079:.107)/scale:Math.min(.07,(tip?.028:.045)/scale);
        for(let i=0;i<points.length;i++){
          if(made[i])continue;
          offset.subVectors(points[i],a);
          const f=Math.min(1,Math.max(0,offset.dot(delta)/d2));
          if(offset.addScaledVector(delta,-f).lengthSq()<range*range){made[i]=true;count++}
        }
      }
      a.copy(p);
    }
    return count===made.length;
  }
  // Finish the smallest enclosed gap first. Otherwise extend a built edge
  // into the shorter unfinished end. Never jump to a disconnected section.
  function mend(limit){
    let start=0,length=Infinity,dir=1;
    for(let i=0;i<made.length;){
      if(made[i]){i++;continue}
      const a=i;
      while(i<made.length&&!made[i])i++;
      const cost=i-a+(!a||i===made.length?made.length:0);
      if(cost>=length)continue;
      length=cost;
      dir=a||i===made.length?1:-1;
      start=dir===1?a:i-1;
    }
    for(let i=start;limit>0&&made[i]===false;i+=dir,limit--){made[i]=true;count++}
  }
  return {made,get count(){return count},step,mend};
}

// Distances below are physical metres. Assistance cannot start an untouched
// blueprint. Each short repair needs a fresh pause after the last progress.
export function buildHelp(work,metres){
  let idle=0,previous=0;
  return dt=>{
    if(work.count===0||previous!==work.count)idle=0;
    else idle+=Math.min(dt,.1);
    if(idle>=3.5){
      work.mend(Math.max(1,Math.floor(.20/metres)));
      idle=0;
    }
    previous=work.count;
  };
}

// One deliberate sweep starts a continuous laying crew. Direct contact
// can still run ahead. Budget by time so narrow layouts aren't slower.
export function autoLay(work,metres){
  const rate=Math.max(.94/metres,work.made.length/5.5);
  let age=0,budget=0;
  return dt=>{
    if(!work.count||work.count===work.made.length)return;
    const step=Math.min(dt,.1);
    age+=step;
    if(age<.24)return;
    budget+=rate*step;
    if(budget>=1){
      work.mend(Math.floor(budget));
      budget%=1;
    }
  };
}
