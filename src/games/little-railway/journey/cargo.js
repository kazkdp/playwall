import {grasp} from './grasp.js';
import * as T from 'three';
import {mine,lip,outlet,toMine,digPoint,surface} from './mine.js';
import {hitch} from './route.js';

export const capacity=6;
const notes=[523,587,659,784,880,1047];
const clamp=t=>Math.min(1,Math.max(0,t));
const ease=t=>T.MathUtils.smoothstep(t,0,1);
const stagger=.235, transit=.88, unloadStep=.216, transfer=.82;

// Count only motion, never time spent holding a hand still. A short return
// stroke near the player's chest can reach a mine beyond comfortable reach.
export function loader(trayCentre,onStroke){
 const last=new Map();
 let work=0;
 function reset(done=0){last.clear();work=done*.022}
 function step(samples,eye,scale,dt){
   let stroke=0;
   for(const id of last.keys())if(!samples.some(q=>q.id===id))last.delete(id);
   for(const {id,p,manual} of samples){
     const prev=last.get(id);
     const near=Math.abs(p.x-trayCentre.x)<.155 && Math.abs(p.y-trayCentre.y)<.11 &&
       Math.abs(p.z-trayCentre.z)<.145;
     const assist=eye && (!manual||p.distanceTo(trayCentre)>.24) && Math.abs(p.x-eye.x)*scale<.38 && (eye.z-p.z)*scale>.16 &&
       (eye.z-p.z)*scale<.55 && (eye.y-p.y)*scale>.14 && (eye.y-p.y)*scale<.58;
     if(!near&&!assist){last.delete(id);continue}
     if(prev && dt>0 && dt<.16 && prev.distanceTo(p)*scale<.17){
       const d=Math.hypot(p.x-prev.x,p.z-prev.z);
       // Accumulate a slow deliberate pass across frames without counting
       // the back-and-forth jitter of a resting tracked palm.
       if(d*scale<.006)continue;
       const amount=near?d:d*scale*.5;
       if(!manual||!near)stroke=Math.max(stroke,amount);
       onStroke?.(prev,p,amount,near);
     }
     last.set(id,p);
   }
   work+=stroke;
   return Math.min(capacity,Math.floor(work/.022));
 }
 return {step,reset,forgetHands(){last.clear()}};
}

function crystals(parent){
 // Flat facets in three rings with alternating honey and lemon cuts.
 const profile=[[0,-.024],[.018,-.006],[.017,.007],[.009,.016],[0,.025]];
 const geo=new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),7).toNonIndexed();
 geo.computeVertexNormals();
 const rgb=[],palette=[0xffaa0a,0xffef7c,0xffce19,0xfff6bf,0xff8a04];
 for(let i=0;i<geo.attributes.position.count;i+=3){
   const c=new T.Color(palette[(i/3*3+Math.floor(i/24))%palette.length]);
   for(let j=0;j<3;j++)rgb.push(c.r,c.g,c.b);
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
 const gems=new T.InstancedMesh(geo,new T.MeshBasicMaterial({vertexColors:true}),capacity);
 gems.name='Sun crystals';gems.frustumCulled=false;parent.add(gems);
 return gems;
}

export function cargo(parent,car,sfx){
 const pocket=mine(parent,sfx),pan=pocket.root,trayCentre=pan.position,gems=crystals(parent);
 const stones=Array.from({length:capacity},(_,i)=>{
   const x=(i%3-1)*.069+(i<3?-.009:.009),z=i<3?-.066:.006;
   return {x,z,base:toMine(new T.Vector3(),x,surface(x,z)-.014,z)};
 });
 const order=stones.slice(),entrance=new T.Vector3();
 const grip=grasp(parent,car,trayCentre,sfx);
 const touched=new Set();
 let contact;
 const sweep=loader(trayCentre,(prev,hand,amount,near)=>{
   const a=digPoint(prev,trayCentre),b=digPoint(hand,trayCentre);
   if(!near){
     const target=order.find((_,i)=>!Number.isFinite(releases[i]));
     if(!target)return;
     a.x=b.x=target.x;a.z=b.z=target.z;
   }
   // A broad palm sweeps the segment between valid samples. Repeated
   // passes at one end cannot extract crystals from the other end.
   const dx=b.x-a.x,dz=(b.z-a.z)*.48;
   for(const stone of stones){
     const x=stone.x-a.x,z=(stone.z-a.z)*.48;
     const u=clamp((x*dx+z*dz)/(dx*dx+dz*dz||1));
     if(Math.hypot(x-u*dx,z-u*dz)<.066)touched.add(stone);
   }
   contact=b;
   const steps=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.016)||1;
   for(let j=1;j<=steps;j++)pocket.dig(T.MathUtils.lerp(a.x,b.x,j/steps),
     T.MathUtils.lerp(a.z,b.z,j/steps),amount/steps,Math.sign(hand.x-prev.x));
 });
 const spot=new T.Object3D();
 const piece=new T.Object3D(),p=piece.position,seat=new T.Vector3();
 const releases=new Float64Array(capacity);
 let next=0;
 const ring=(i,octave=1)=>{
   const f=notes[i]*octave;
   sfx.tone({f,type:'sine',d:.47,peak:.084});
   sfx.tone({f:f*2.01,type:'sine',d:.19,peak:.036});
   sfx.noise({f:2500,f2:850,d:.055,peak:.032});
 };
 function reset(state,path){
   path.pose(spot,path.pickup-hitch,.115);
   trayCentre.copy(spot.position);
   trayCentre.x-=outlet.x;trayCentre.z-=outlet.z;
   trayCentre.y+=path.spec.bridge==='suspension'?.465:.365;
   entrance.copy(trayCentre).add(lip);
   pieceStart.copy(trayCentre).add(outlet);
   grip.reset();state.holding=state.aimed=false;state.pickup=null;
   for(const stone of stones){stone.lift=0;stone.drop=null}
   pocket.reset();touched.clear();contact=null;
   for(let i=0;i<capacity;i++)order[i]=stones[i];
   sweep.reset();next=0;releases.fill(Infinity);
   state.released=state.cargo=state.unloaded=0;
 }
 function load(state,time,samples,eye,scale,dt){
   const placed=grip.update(state,samples,order,dt,pocket);
   if(placed){
     const i=state.released++,j=order.indexOf(placed);
     [order[i],order[j]]=[order[j],order[i]];
     releases[i]=time+.28-transit;
     next=time+.28;
     sweep.reset(state.released);
   }
   // Keep the accessible chest gesture separate from a hand carrying a
   // crystal. Clear stale palm samples before the next reach.
   if(grip.held)sweep.reset(state.released);
   const open=samples.filter(h=>!h.grab&&!(h.pinch>.32));
   const requested=grip.held||placed?0:sweep.step(open,eye,scale,dt);
   for(const stone of touched)stone.lift=Math.min(.047,stone.lift+dt*.24);
   while(state.released<requested){
     const index=state.released;
     const dist=o=>touched.has(o)?Math.hypot(o.x-contact.x,o.z-contact.z):Infinity;
     let best=index;
     for(let i=index+1;i<capacity;i++)if(dist(order[i])<dist(order[best]))best=i;
     if(!touched.has(order[best]))break;
     [order[index],order[best]]=[order[best],order[index]];
     pocket.dig(order[index].x,order[index].z,.034,0);
     next=Math.max(time,next);
     releases[state.released++]=next;
     next+=stagger;
   }
   while(state.cargo<capacity && time>=releases[state.cargo]+transit){grip.land();ring(state.cargo++)}
   return state.cargo===capacity && time>=releases[capacity-1]+transit+.52;
 }
 function unload(state,time){
   while(state.cargo && time>=.4+state.unloaded*unloadStep+transfer){
     state.cargo--;
     ring(state.unloaded++,.5);
   }
   return state.unloaded===capacity;
 }
 function draw(state,time,clock,glow,dt,remaining){
   const loading=state.phase==='loading';
   const waiting=state.phase==='approach'||state.phase==='build'||state.phase==='bridge'||
     state.phase==='settle'||state.phase==='fasten'||state.phase==='gold';
   // Leave the crossing in view until the wagon rounds the final bend.
   const approach=state.route?.shape?ease((.82-remaining)/.34):ease((time-.38)/.58);
   const show=state.phase==='approach'?approach:loading?1:state.phase==='lap'?1-ease(time/.5):0;
   if(show)pocket.update(dt);
   pan.visible=show>0;pan.scale.setScalar(show);
   gems.count=0;
   for(let i=0;i<capacity;i++){
     if(i<state.unloaded || (waiting&&!show))continue;
     const row=i%3-1,side=i<3?-1:1;
     seat.set(side*.024,.079,row*.051).applyQuaternion(car.quaternion).add(car.position);
     p.copy(seat);
     let spin=0,tilt=.13*row,align=1;
     if(waiting||loading){
       const age=loading?time-releases[i]:-Infinity;
       align=ease((age-.53)/(transit-.53));
       const stone=order[i];
       p.copy(stone.base).add(trayCentre);
       if(stone===grip.held){
         p.copy(grip.point);spin=clock*1.45;
         glow(p.x,p.y,p.z,.055);
       }else if(age<0){
         p.y+=stone.lift;
         if(loading)glow(p.x,p.y+.028,p.z,.018+.009*Math.sin(clock*4+stone.x*29));
       }else if(stone.drop&&age<transit){
         const t=clamp(1-(transit-age)/.28);
         p.lerpVectors(stone.drop,seat,ease(t));
         p.y+=.045*Math.sin(Math.PI*t);
         spin=2*Math.PI*t;
       }else if(age<.25){
         p.y+=stone.lift;
         const u=age/.25;
         p.lerp(entrance,ease(u));
         p.y+=.078*Math.sin(Math.PI*u);
         spin=Math.PI*2*u;
       }else if(age<.53){
         const u=((age-.25)/.28)**1.52;
         p.lerpVectors(entrance,pieceStart,u);
         tilt+=u*Math.PI*4;
         p.y+=.005*Math.abs(Math.sin(u*Math.PI*3));
       }else if(age<transit){
         const u=(age-.53)/(transit-.53);
         p.lerpVectors(pieceStart,seat,u);
         p.y+=.107*u*(1-u);
         spin=(1-u)*Math.PI*2;
       }else{
         const u=clamp((age-transit)/.21);
         p.copy(seat);
         p.y+=.018*Math.sin(Math.PI*u);
       }
     }
     if(waiting){
       p.lerpVectors(trayCentre,p,show);
       piece.scale.setScalar(show);
     }else piece.scale.setScalar(1);
     piece.rotation.set(tilt,spin+order[i].x*9,.16*side);
     if(align>0)piece.quaternion.premultiply(orient.identity().slerp(car.quaternion,align));
     piece.updateMatrix();
     gems.setMatrixAt(gems.count++,piece.matrix);
     if(!waiting&&(!loading||time>=releases[i]))glow(p.x,p.y,p.z,.048*piece.scale.x);
   }
   // A travelling glint traces the gesture until the last stone is released.
   grip.guide(state,clock,glow,dt);
   if(loading&&!grip.held&&state.released<capacity){
     const u=(time*.76)%1;
     for(let i=0;i<5;i++){
       const a=u-i*.044;
       if(a>0)glow(trayCentre.x-.09+.179*a,trayCentre.y+.027,trayCentre.z+.008,
         (.033-i*.005)*Math.sin(Math.PI*a));
     }
   }
   gems.instanceMatrix.needsUpdate=true;
 }
 const pieceStart=new T.Vector3(),orient=new T.Quaternion();
 return {reset,load,unload,draw,trayCentre,forgetHands:sweep.forgetHands};
}
