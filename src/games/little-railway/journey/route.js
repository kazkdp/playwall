import {furnitureBoxes} from './envelope.js';
import {hasRoomBounds} from './room-route.js';
import {Vector3} from 'three';
import {skyRoute as crossing} from './valley-route.js';
import {radius} from './valley-route.js';
export const lead=.36;
export const hitch=.2975, parked=-.30;
// 215 mm buffer-to-buffer wagons with a 40 mm straight drawbar gap.
export const coachHitch=hitch+.255;
// The unverified fallback uses two straight leads and one tangent semicircle.
export function meadowLoop(interior=crossing){
 const flat=lead*2+Math.PI*radius;
 return measure({name:'Meadow Loop',height:0},{
   flat,at(s){
     if(s<=lead)return new Vector3(-radius,0,s);
     if(s>=flat-lead)return new Vector3(radius,0,flat-s);
     const a=(s-lead)/radius;
     return new Vector3(-radius*Math.cos(a),0,lead+radius*Math.sin(a));
   }
 },interior);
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
 function chain(s){
   const f=s*n/flat,j=Math.floor(f);
   return dist[j]+(f-j)*(dist[j+1]-dist[j]);
 }
 const centre=plan.centre===undefined?room/2:chain(plan.centre);
 const spans=(plan?.spans??[]).map(chain);
 const drop=room+interior.berth+hitch;
 return {at,pose,room,length,centre,spans,spec,drop,interior};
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
export function sweep(points,scale=1){
  const made=points.map(()=>false),prev=new Map(),order=[],direction=[];
  const delta=new Vector3(),offset=new Vector3();
  const anchors=new Map();
  let focus=-1;
  function mark(i,dir){
    made[i]=true;
    direction[i]=dir;
    order.push(i);
  }
  function step(samples,dt){
    let closest=(.21/scale)**2,retraced=false;
    const before=order.length;
    focus=-1;
    const ids=new Set(samples.map(s=>s.id));
    for(const id of prev.keys())if(!ids.has(id)){prev.delete(id);anchors.delete(id)}
    for(const {id,p,tip} of samples){
      // Light the nearest unbuilt section even before the first stroke.
      for(let i=0;i<points.length;i++){
        if(made[i])continue;
        const d=points[i].distanceToSquared(p);
        if(d<closest){closest=d;focus=i}
      }
      const a=prev.get(id);
      if(!a||!dt){prev.set(id,p.clone());anchors.delete(id);continue}
      const d2=delta.subVectors(p,a).lengthSq();
      if(d2*scale*scale<.012**2)continue;
      if(d2<=.20**2){
        const range=(tip?.079:.107)/scale;
        // Keep the physical stroke order, including a right-to-left pass.
        const hits=[];
        let along=false;
        for(let i=0;i<points.length;i++){
          offset.subVectors(points[i],a);
          const f=Math.min(1,Math.max(0,offset.dot(delta)/d2));
          if(offset.addScaledVector(delta,-f).lengthSq()>=range*range)continue;
          if(made[i])along=true;
          else hits.push(i);
        }
        if(along){
          if(!anchors.has(id))anchors.set(id,a.clone());
          if(anchors.get(id).distanceTo(p)*scale>=.12)retraced=true;
        }else anchors.delete(id);
        if(hits.length){
          const i=hits[0];
          const tangent=offset.subVectors(points[Math.min(points.length-1,i+1)],points[Math.max(i-1,0)]);
          const dir=tangent.dot(delta)<0?-1:1;
          if(dir<0)hits.reverse();
          for(const j of hits)mark(j,dir);
        }
      }else anchors.delete(id);
      a.copy(p);
    }
    // Sweeping back along a finished stretch can feed the distant bends.
    // Count either fingertip or palm travel once. No progress while idle.
    if(retraced&&order.length===before)advance();
    if(order.length!==before)anchors.clear();
    // Join a missed sleeper or two on the final pass.
    if(order.length>before&&made.length-order.length<=2)advance();
    return order.length===made.length;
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
    for(let i=start;limit>0&&made[i]===false;i+=dir,limit--)mark(i,dir);
  }
  function advance(){
    // A short pass covers at most one eighth of the line, even on a
    // full-room plan. Spend the stroke on the nearest remaining gaps.
    let left=Math.ceil(made.length/8);
    while(left>0&&order.length<made.length){
      const before=order.length;
      mend(left);
      left-=order.length-before;
    }
  }
  return {made,order,direction,get count(){return order.length},get focus(){return focus},step,advance};
}
