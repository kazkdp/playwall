import {stationRise,extension} from './valley-route.js';
import {berthZ,chestX,chestZ} from './station.js';
import {grasp} from './grasp.js';
import * as T from 'three';
import {mine,recess,outlet,toMine,digPoint,surface} from './mine.js';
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
   for(const sample of samples){
     const {id,manual}=sample;
     const p=sample.tip??sample.p;
     if(manual&&!digPoint(p,trayCentre,true)){last.delete(id);continue}
     const prev=last.get(id);
     const near=Math.abs(p.x-trayCentre.x)<.155 && Math.abs(p.y-trayCentre.y)<.11 &&
       Math.abs(p.z-trayCentre.z)<.145;
     const assist=eye && !manual && Math.abs(p.x-eye.x)*scale<.38 && (eye.z-p.z)*scale>.16 &&
       (eye.z-p.z)*scale<.55 && (eye.y-p.y)*scale>.14 && (eye.y-p.y)*scale<.58;
     if(!near&&!assist){last.delete(id);continue}
     if(prev && dt>0 && dt<.16 && prev.distanceTo(p)*scale<.17){
       const d=Math.hypot(p.x-prev.x,p.z-prev.z);
       // Accumulate a slow deliberate pass across frames without counting
       // the back-and-forth jitter of a resting tracked palm.
       if(d*scale<.006)continue;
       const amount=near?d:d*scale*.5;
       if(!manual)stroke=Math.max(stroke,amount);
       onStroke?.(prev,p,amount,near,manual);
     }
     last.set(id,p);
   }
   work+=stroke;
   return Math.min(capacity,Math.floor(work/.022));
 }
 return {step,reset,forgetHands(){last.clear()}};
}

function crystals(parent){
 // Neutral facet values let each stone retain its own hue in one draw.
 const profile=[[0,-.024],[.018,-.006],[.017,.007],[.009,.016],[0,.025]];
 const geo=new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),7).toNonIndexed();
 geo.computeVertexNormals();
 const rgb=[],palette=[0xc5bace,0xfffdf3,0xece3fe,0xffffff,0x917f92];
 for(let i=0;i<geo.attributes.position.count;i+=3){
   const c=new T.Color(palette[(i/3*3+Math.floor(i/24))%palette.length]);
   for(let j=0;j<3;j++)rgb.push(c.r,c.g,c.b);
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
 const gems=new T.InstancedMesh(geo,new T.MeshBasicMaterial({vertexColors:true}),capacity);
 gems.name='Sun crystals';gems.frustumCulled=false;parent.add(gems);
 return gems;
}

// Amber lozenges, long aquamarine points and broad amethyst cushions.
const cuts=[
 {tint:new T.Color(0xffc131),scale:new T.Vector3(1,1,1)},
 {tint:new T.Color(0x4ef2dc),scale:new T.Vector3(.82,1.36,.82)},
 {tint:new T.Color(0xd396ff),scale:new T.Vector3(1.16,.77,1.07)}
];

export function cargo(parent,car,sfx){
 const pocket=mine(parent,sfx),pan=pocket.root,portalCentre=pan.position,trayCentre=new T.Vector3(),gems=crystals(parent);
 const stones=[[-.084,-.061],[-.011,-.083],[.072,-.054],[-.061,.001],[.015,-.016],[.083,.008]]
   .map(([x,z],i)=>({x,z,cut:cuts[[1,0,2,2,1,0][i]],base:toMine(new T.Vector3(),x,surface(x,z)-.031,z)}));
 const order=stones.slice();
 const grip=grasp(parent,car,trayCentre,sfx);
 const touched=new Set();
 let contact;
 const sweep=loader(trayCentre,(prev,hand,amount,near,manual)=>{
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
     if(!manual&&Math.hypot(x-u*dx,z-u*dz)<.066)touched.add(stone);
   }
   contact=b;
   const steps=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.016)||1;
   for(let j=1;j<=steps;j++)pocket.dig(T.MathUtils.lerp(a.x,b.x,j/steps),
     T.MathUtils.lerp(a.z,b.z,j/steps),amount/steps,Math.sign(hand.x-prev.x));
   for(const stone of stones){
     if(pocket.cleared(stone.x,stone.z))stone.exposed=true;
   }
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
 function reset(state,path,eyeHeight){
   path.pose(spot,path.pickup-hitch,.115);
   portalCentre.copy(spot.position).sub(outlet);
   portalCentre.x=spot.position.x-(path.mineOffset??outlet.x);
   // The raised railway no longer needs a long reach above the wagon.
   // Keep the lower lip clear of the wagon or the suspension towers.
   const tall=path.spec.bridge==='suspension';
   const preferred=Number.isFinite(eyeHeight)?eyeHeight-spot.position.y-.144:Infinity;
   portalCentre.y=spot.position.y+T.MathUtils.clamp(preferred,tall?.49:.36,tall?.591:.491);
   toMine(trayCentre,0,0,-recess).add(portalCentre);
   grip.reset();state.holding=state.aimed=false;state.pickup=null;
   for(const stone of stones){stone.exposed=false;stone.lift=0;stone.drop=null}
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
   for(const stone of stones)if(stone.exposed)stone.lift=Math.min(.032,stone.lift+dt*.24);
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
   const loading=state.phase==='loading',drop=state.phase==='unloading';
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
       }else if(stone.drop&&age<transit){
         const t=clamp(1-(transit-age)/.28);
         p.lerpVectors(stone.drop,seat,ease(t));
         p.y+=.045*Math.sin(Math.PI*t);
         spin=2*Math.PI*t;
       }else if(age<transit){
         const u=age/transit;
         p.y+=stone.lift;
         p.lerp(seat,ease(u));
         p.y+=.11*Math.sin(Math.PI*u);
       }else{
         const u=clamp((age-transit)/.21);
         p.copy(seat);
         p.y+=.018*Math.sin(Math.PI*u);
       }
     }else if(drop){
       // Lift from the actual wagon pose. Pass through a worker's raised
       // hands before each gem settles through the brass rim of the chest.
       const u=clamp((time-.4-i*unloadStep)/transfer);
       if(u>0){
         const toWorker=ease(u*2),toChest=ease(u*2-1);
         p.lerpVectors(seat,hands[i%2],toWorker).lerp(destination,toChest);
         p.y+=.054*Math.abs(Math.sin(u*2*Math.PI));
         spin=u*6.28;
       }
     }
     if(waiting){
       p.lerpVectors(trayCentre,p,show);
       piece.scale.setScalar(show);
     }else piece.scale.setScalar(1);
     if(waiting||(loading&&time<releases[i]&&!order[i].exposed))piece.scale.setScalar(0);
     piece.rotation.set(tilt,spin+order[i].x*9,.16*side);
     if(align>0)piece.quaternion.premultiply(orient.identity().slerp(car.quaternion,align));
     const cut=order[i].cut;
     piece.scale.multiply(cut.scale);
     gems.setColorAt(gems.count,cut.tint);
     piece.updateMatrix();
     gems.setMatrixAt(gems.count++,piece.matrix);
     if(!waiting&&(!loading||time>=releases[i]))glow(p.x,p.y,p.z,.048*piece.scale.x);
   }
   grip.guide(state,clock,glow,dt);
   gems.instanceMatrix.needsUpdate=true;
   if(gems.instanceColor)gems.instanceColor.needsUpdate=true;
 }
 const hands=[-1,1].map(s=>new T.Vector3(.018+s*.067,.123+stationRise,berthZ+.132-extension));
 const destination=new T.Vector3(chestX,.089+stationRise,chestZ-extension);
 const orient=new T.Quaternion();
 return {reset,load,unload,draw,trayCentre,portalCentre,forgetHands:sweep.forgetHands};
}
