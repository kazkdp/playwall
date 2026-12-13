import {Vector3,MathUtils,InstancedMesh,MeshBasicMaterial,OctahedronGeometry,Matrix4} from 'three';

// One crystal in flight. The SDK owns proximity grabs. The fingertip midpoint
// also supports gentle pinches on small railways where grab volumes overlap.
export function grasp(parent,car,tray,sfx){
 // One small batch for the moving guide and the burst on each landing.
 const stars=new InstancedMesh(new OctahedronGeometry(1),new MeshBasicMaterial({color:0xffed98}),32);
 const matrix=new Matrix4();
 stars.name='Sunstone sparks';stars.frustumCulled=false;stars.count=0;parent.add(stars);
 let burst=1;
 function star(x,y,z,r){
   matrix.makeScale(r,r*1.75,r).setPosition(x,y,z);
   stars.setMatrixAt(stars.count++,matrix);
 }
 const point=new Vector3(),home=new Vector3(),from=new Vector3(),delta=new Vector3();
 let held,owner,opened=0,lost=0,returning=0;
 const closed=new Set();
 function reset(){
   stars.count=0;burst=1;held=owner=null;closed.clear();opened=lost=returning=0;
 }
 function above(p){
   delta.copy(p).sub(car.position).applyQuaternion(inverse.copy(car.quaternion).invert());
   return Math.abs(delta.x)<.093 && Math.abs(delta.z)<.144 && delta.y>.036 && delta.y<.32;
 }
 const inverse=car.quaternion.clone(),pickup=new Vector3();
 function update(state,samples,order,dt,pocket){
   const first=state.released;
   let nearest=null,best=Infinity;
   for(const id of closed)if(!samples.some(h=>h.id===id))closed.delete(id);
   for(const h of samples){
     if(!h.tip)continue;
     const down=h.grab||h.pinch>=(closed.has(h.id)?.32:.69);
     const start=down&&!closed.has(h.id);
     if(down)closed.add(h.id);else closed.delete(h.id);
     if(held || first!==state.cargo)continue;
     let candidate=null,distance=Infinity;
     for(let i=first;i<order.length;i++){
       const stone=order[i];
       if(!stone.exposed)continue;
       home.copy(stone.base).add(tray);home.y+=stone.lift;
       const d=home.distanceTo(h.tip);
       if(d<distance){distance=d;candidate=stone}
     }
     if(distance<best&&distance<.15){best=distance;nearest=candidate}
     if(!start||distance>(h.grab?.105:.068))continue;
     held=candidate;owner=h.id;opened=lost=0;
     point.copy(h.tip);held.lift=.032;
     pocket.dig(held.x,held.z,.032,0);
     sfx.tone({f:660,f2:990,d:.14,peak:.055});
     h.buzz?.(.25,24);
   }
   state.pickup=nearest&&!held?pickup.copy(nearest.base).add(tray):null;
   if(state.pickup)state.pickup.y+=nearest.lift;
   if(!held)return null;
   const hand=samples.find(h=>h.id===owner&&h.tip);
   if(!returning){
     if(!hand){lost+=dt;opened=0}
     else{
       lost=0;
       if(closed.has(owner)){
         opened=0;
         point.lerp(hand.tip,1-Math.exp(-38*dt));
       }else opened+=dt;
     }
     state.holding=true;
     state.aimed=above(point);
     if(lost>.23||opened>.065){
       state.holding=state.aimed=false;
       if(hand&&lost===0&&above(point)){
         hand.buzz?.(.32,35);
         const stone=held;
         stone.drop=point.clone();
         held=null;
         sfx.tone({f:880,f2:540,d:.09,peak:.04});
         return stone;
       }
       returning=.001;from.copy(point);
       sfx.tone({f:490,f2:330,d:.22,peak:.033});
     }
   }
   if(returning){
     returning+=dt;
     const t=Math.min(1,returning/.43);
     home.copy(held.base).add(tray);home.y+=held.lift;
     point.lerpVectors(from,home,MathUtils.smoothstep(t,0,1));
     point.y+=.088*Math.sin(Math.PI*t);
     if(t>=1){held=null;returning=0}
   }
   return null;
 }
 function guide(state,clock,glow,dt){
   stars.count=0;
   if(state.phase!=='loading')return;
   const {x,y,z}=car.position;
   if(burst<1){
     burst=Math.min(1,burst+dt/.39);
     for(let i=0;i<10;i++){
       const a=i*Math.PI/5,r=.015+burst*.075;
       star(x+r*Math.cos(a),y+.096+(.09+.035*Math.sin(i*17))*4*burst*(1-burst),z+.62*r*Math.sin(a),.006*(1-burst));
     }
   }
   if(stars.count||state.holding)stars.instanceMatrix.needsUpdate=true;
   if(!state.holding)return;
   for(let i=0;i<12;i++){
     const a=i*Math.PI/6+clock*1.6;
     star(x+.095*Math.cos(a),y+.107+.006*Math.sin(3*clock),z+.056*Math.sin(a),state.aimed?.0055:.003);
     glow(x+.095*Math.cos(a),y+.107+.006*Math.sin(3*clock),z+.056*Math.sin(a),state.aimed?.031:.016);
   }
   for(let i=0;i<5;i++){
     const t=(clock*1.15+i*.2)%1;
     star(point.x*(1-t)+x*t,point.y*(1-t)+(y+.103)*t+.036*Math.sin(t*Math.PI),point.z*(1-t)+z*t,.0035);
   }
 }
 return {reset,update,guide,point,land(){burst=0},get held(){return held}};
}
