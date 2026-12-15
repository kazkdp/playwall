import * as T from 'three';
import {berthX,skyRoute,extension,stationRise} from './valley-route.js';
import {kit,group} from './art.js';

const ease=(t,a=0,b=1)=>T.MathUtils.smoothstep(t,a,b);

const oak=0x673828,cream=0xffe5a8,gold=0xfcb740,ink=0x251929;
export const berthZ=skyRoute.at(skyRoute.berth).z+extension;
export const chestX=.114,chestZ=berthZ+.245;

function traveller(parent,i){
 const body=group(parent),arm=group(body),legs=[];
 const k=kit(body),a=kit(arm);
 const coat=[0xd4372c,0x118b8c,0xe98816,0x714798][i];
 const skin=[0xffc184,0x995030,0xd88553,0xffcd95][i];
 const hat=[0xffba21,0xca2930,0x155c56,0xf76b52][i];
 const ball=(c,x,y,z,r)=>k.add(r<.0016?new T.OctahedronGeometry(r):new T.SphereGeometry(r,r<.006?6:12,r<.006?4:8),c,x,y,z);
 for(const s of [-1,1]){
   const leg=group(body),l=kit(leg);
   legs.push(leg);
   leg.position.set(s*.005,.017,0);
   l.cyl(0x263952,0,-.007,0,.004,.017);
   l.box(ink,0,-.014,.002,.009,.006,.013);l.finish();
   ball(skin,s*.013,.047,0,.003);
 }
 k.cyl(coat,0,.025,0,.012,.023,.009);
 k.cyl(hat,0,.036,0,.011,.004);
 ball(skin,0,.048,0,.013);
 ball(oak,0,.05,-.004,.012);
 for(const s of [-1,1]){
   ball(ink,s*.005,.049,.0118,.0019);
   ball(0xfff9dc,s*.005-.00042,.0497,.01335,.00065);
   ball(0xd87155,s*.007,.0455,.0101,.0015);
 }
 k.add(new T.TorusGeometry(.003,.00065,4,8,Math.PI),oak,0,.045,.0126,Math.PI);
 const hair=[0x823522,0x321d1b,0x4a271b,0x7b3923][i];
 for(let j=0;j<7;j++){
   const t=j*.49;
   ball(hair,.0114*Math.cos(t),.054+.0013*Math.cos(j+i),.010*Math.sin(t),.0034);
 }
 if(i===3)for(const s of [-1,1])ball(hair,s*.012,.047,-.007,.005);
 k.cyl(hat,0,.058,0,i%2?.014:.017,.003);
 k.cyl(hat,0,.062,0,.012,.007,i%2?.007:.011);
 k.cyl(coat,0,.0603,0,.0123,.0018,.012);
 ball(gold,.007,.0604,.010,.0019);
 k.cyl(cream,0,.035,0,.0114,.0012);
 k.box(hat,-.005,.031,.009,.004,.009,.002,-.24);
 if(i%2)ball(gold,0,.066,0,.003);
 k.cyl(coat,-.012,.027,0,.0035,.015,.004,-.25);
 ball(skin,-.014,.019,0,.004);
 for(const y of [.023,.03])ball(gold,0,y,.0105,.0014);
 k.finish();
 arm.position.set(.01,.033,.003);
 a.cyl(coat,0,-.007,0,.0035,.014);
 a.add(new T.SphereGeometry(.004,8,6),skin,0,-.016,0);
 a.finish();
 return {body,legs,arm};
}

// A two-sided wharf straddles the viaduct. Keep the rear station above
// the train silhouette and the workers on the viewer's side of the wagon.
export function station(parent,staffed=true){
 parent=group(parent);
 parent.position.set(0,stationRise,-extension);
 const dock=kit(parent),{box,cyl}=dock;
 // The inner edge follows the curve. Leave the centreline clear so a
 // player looking straight through the window can see into the wagon.
 for(const x of [-.08,.166])for(const z of [.171,.303]){
   cyl(oak,x,-.078,berthZ+z,.014,.284);
   cyl(gold,x,.064,berthZ+z,.015,.005);
 }
 for(let j=0;j<14;j++){
   const end=Math.min(.192,.104+j*.019);
   box(j%2?0xca814f:0xb77543,(end-.108)/2,.044,berthZ+.112+j*.015,end+.108,.016,.0144);
 }
 for(const s of [-1,1])box(oak,.043,-.085,berthZ+.296+s*.006,.015,.334,.012,s*.83);
 box(oak,.042,.022,berthZ+.303,.30,.029,.016);
 box(gold,.042,.027,berthZ+.312,.295,.004,.002);
 box(0x0e5149,chestX,.079,chestZ,.109,.054,.071);
 box(ink,chestX,.106,chestZ,.104,.002,.067);
 for(const s of [-1,1]){
   box(gold,chestX,.107,chestZ+s*.035,.118,.007,.006);
   box(gold,chestX+s*.055,.107,chestZ,.006,.007,.067);
   box(gold,chestX+s*.046,.079,chestZ+.036,.006,.052,.004);
 }
 box(gold,chestX,.08,chestZ+.037,.029,.029,.003,Math.PI/4);
 box(0xffefbc,chestX,.08,chestZ+.039,.016,.016,.003,Math.PI/4);
 // A sagging string of paper lights along the far platform.
 for(const x of [-.24,.036])box(oak,x,.076,berthZ-.135,.009,.314,.009);
 const sag=t=>.228-.038*Math.sin(Math.PI*t);
 for(let j=0;j<12;j++){
   const x=-.24+.023*j,y=sag(j/12),next=sag((j+1)/12),z=berthZ-.135;
   box(ink,x+.0115,(y+next)/2,z,.026,.002,.002,Math.atan2(next-y,.023));
   if(j%2){
     cyl(j%4===1?0xffb24c:0xffde8a,x,y-.016,z,.011,.025,.011,0,8);
     for(const dy of [-.003,-.029])cyl(oak,x,y+dy,z,.008,.004);
   }
 }
 dock.finish(true).name='LR_KeepDock';

 const workers=staffed?[traveller(parent,0),traveller(parent,1)]:[];
 const lights=kit(parent);
 for(const s of [-1,1]){
   lights.box(0xffde74,.171+s*.043,.099,berthZ-.298,.021,.035,.002);
   for(const x of [-.118,.118])
     lights.box(0xffde74,s*.36+x,.069-parent.position.y,.056-parent.position.z,.014,.021,.002);
 }
 const lit=lights.finish();
 const sockets=lit.geometry.attributes.position,rest=sockets.array.slice();
 lit.material.emissive.setHex(0xffaa35);
 lit.visible=false;
 // Carry the last crystal's light across the lake to both tunnel arches.
 const sparks=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:0xffdf63}),48);
 const matrix=new T.Matrix4();
 sparks.count=0;sparks.frustumCulled=false;parent.add(sparks);
 function lightRun(t,glow){
   sparks.count=0;
   for(const side of [-1,1]){
     for(let i=0;i<24;i++){
       const u=(t-i*.013)/.86;
       if(u<0||u>=1)continue;
       const spread=.002*i*Math.sin(Math.PI*u);
       const x=T.MathUtils.lerp(chestX,side*.242,u)+spread*Math.cos(i*4);
       const y=.12-(.05+parent.position.y)*u+.34*Math.sin(Math.PI*u)+spread*Math.sin(i*4);
       const z=T.MathUtils.lerp(chestZ,.073-parent.position.z,u);
       const r=.012*(1-i/24);
       matrix.makeScale(r,r*1.6,r).setPosition(x,y,z);
       sparks.setMatrixAt(sparks.count++,matrix);
       if(i===0)glow(x,y,z,.082);
     }
   }
   sparks.instanceMatrix.needsUpdate=true;
 }

 // The platform travels to the booked berth. The gate lights stay at
 // the wall sockets and keep the same material and draw call.
 let lastBerth;
 return function animate(state,time,clock,emit,berth){
   if(berth&&berth!==lastBerth){
     lastBerth=berth;
     parent.position.set(berth.x-berthX,berth.y,berth.z-berthZ);
     for(let i=0;i<sockets.count;i++){
       const x=rest[3*i],y=rest[3*i+1],z=rest[3*i+2];
       if(z>0)sockets.setXYZ(i,x-parent.position.x,y+stationRise-parent.position.y,z-extension-parent.position.z);
     }
     sockets.needsUpdate=true;
     lit.geometry.computeBoundingSphere();
   }
   const glow=(x,y,z,r)=>emit(x+parent.position.x,y+parent.position.y,z+parent.position.z,r);
   const receiving=state.phase==='unloading';
   const celebrate=state.phase==='celebrate';
   if(celebrate)lightRun(time,glow);
   else sparks.count=0;
   const power=state.deliveries===0?0:state.deliveries===1&&celebrate?ease(time,.76,1.05):1;
   lit.visible=power>0;
   lit.material.emissiveIntensity=power*1.8;
   if(power){
     for(const s of [-1,1]){
       glow(.171+s*.043,.099,berthZ-.29,.087*power);
       for(const x of [-.118,.118])emit(s*.36+x,.069,.06,.058*power);
     }
   }
   workers.forEach(({body,arm,legs},i)=>{
     const side=i?1:-1;
     const stride=Math.sin(clock*17+i);
     const meet=receiving?ease(time,0,.38):celebrate?1-ease(time,.18,.68):0;
     const jump=celebrate?Math.max(0,Math.sin((time-i*.11)*12))*(1-ease(time,.66,1.3))*.027:0;
     const walk=meet>0&&meet<1;
     body.position.set(side*(.052+.016*meet)+.018,.052+jump+(walk?.004*Math.abs(stride):.001*Math.sin(clock*3+i)),berthZ+.175-.046*meet);
     body.rotation.y=-side*(.51+meet*1.49);
     body.rotation.z=receiving?.16*Math.sin(time*10+i*3):0;
     legs[0].rotation.x=walk?.54*stride:0;
     legs[1].rotation.x=-legs[0].rotation.x;
     arm.rotation.z=receiving?2+.65*Math.sin(time*10+i*3):celebrate?2.8+.5*Math.sin(clock*14):.3;
   });
   return power;
 };
}
