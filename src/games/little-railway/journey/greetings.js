import {MathUtils} from 'three';

// IWSDK's grip or open palm in wall metres. A short sideways stroke and
// reversal work from the chest. Never ask the player to reach for a car.
export function wave(){
 const strokes=new Map();
 let time=0;
 return (hands,dt)=>{
   time+=dt;
   for(const [id,s] of strokes)if(time-s.last>.12||time-s.start>1.35)strokes.delete(id);
   for(const h of hands){
     const p=h.shape?.palm??(h.hand===false?h:null);
     if(!p||h.assist||h.shape?.curl>.53||h.active){
       strokes.delete(h.id);
       continue;
     }
     const {x,y,z}=p,s=strokes.get(h.id);
     if(!s||Math.hypot(x-s.x,y-s.y,z-s.z)>.115||Math.abs(s.height-y)>.16){
       strokes.set(h.id,{x,y,z,origin:x,height:y,dir:0,start:time,last:time});
       continue;
     }
     s.x=x;s.y=y;s.z=z;s.last=time;
     if(!s.dir&&Math.abs(x-s.origin)>.055){
       s.dir=Math.sign(x-s.origin);
       s.edge=x;
     }
     if(!s.dir)continue;
     const back=(s.edge-x)*s.dir;
     if(back<0)s.edge=x;
     if(back>.052&&time-s.start>.14){
       strokes.clear();
       return p;
     }
   }
 };
}

export function greeting(riders,root){
 const detect=wave();
 let friend,age=0;
 return (hands,dt)=>{
   if(!friend){
     const palm=detect(hands,dt);
     if(!palm)return false;
     let nearest=Infinity;
     for(const {frame,seats} of riders.cars){
       const p=frame.position;
       if(p.z<.04)continue;
       const range=Math.hypot(root.scale.x*p.x+root.position.x-palm.x,root.scale.z*p.z+root.position.z-palm.z);
       if(range>=nearest)continue;
       const awake=seats.find(s=>s.occupied&&(s.role===0||s.role===1));
       if(awake){
         nearest=range;
         friend=awake;
       }
     }
     if(!friend)return false;
   }
   age+=dt;
   friend.greet=MathUtils.smoothstep(age,.08,.37)*(1-MathUtils.smoothstep(age,1.41,1.76));
   return true;
 };
}

// Steam only responds to a nearby open hand on the room side. Advect
// the existing puffs so the curl lingers after the hand has moved away.
export function stirSteam(cloud,centre,hands,root,dt){
 const scale=root.scale.x;
 let firstX,firstZ,dx=0,dz=0,lift=0;
 for(const hand of hands){
   const palm=hand.shape?.palm;
   if(!palm||hand.assist||hand.shape.curl>.53)continue;
   const x=centre.x*scale+root.position.x-palm.x;
   const y=centre.y*scale+root.position.y-palm.y;
   const z=centre.z*scale+root.position.z-palm.z;
   const r=x*x+y*y+z*z;
   if(r>=.011)continue;
   // Between two cupped hands the plume collects briefly, then curls
   // upwards through the gap. Each puff keeps its normal lifetime.
   if(firstX!==undefined&&firstX*x+firstZ*z<0){
     cloud.p.y-=Math.min(dt,.05)*.12;
     cloud.p.x-=Math.min(dt,.05)*(firstX+x)/scale;
     cloud.p.z-=Math.min(dt,.05)*(firstZ+z)/scale;
     return;
   }
   firstX=x;firstZ=z;
   const wind=Math.min(dt,.05)*4*(1-r/.011)/scale;
   dx+=(x+.45*z)*wind;
   dz+=(z-.45*x)*wind;
   lift+=.039*wind;
 }
 cloud.p.x+=dx;
 cloud.p.z+=dz;
 cloud.p.y+=lift;
}
