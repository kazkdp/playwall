import * as T from 'three';
import {kit,pane} from './art.js';
import {distant} from './daylight.js';
import {cyclist} from './honeywind.js';
import {colours} from './service.js';

const {sin,cos,PI}=Math;
const {smoothstep:ease,lerp}=T.MathUtils;
const ink=0x292439;

// A single opaque batch for the entire destination. Feet use the same
// coordinate system as the platform, field or ice beneath them.
export function population(land,base,ground){
 const k=kit(land,true);
 for(const side of [-1,1])k.box(ink,0,.017,side*.007,.012,.034,.01);
 k.cyl(0xffffff,0,.049,0,.022,.046,.014,0,6);
 k.add(new T.IcosahedronGeometry(.016),0xffb27a,0,.085,0);
 k.cyl(ink,0,.098,0,.021,.014,.012,0,6);
 k.cyl(0xf1b04c,0,.094,0,.028,.004,.026,0,7);
 k.box(0xba6a37,.021,.043,0,.025,.024,.027);
 const shape=k.finish(true);
 land.remove(shape);
 const {geometry,material}=shape;
 const mesh=distant(new T.InstancedMesh(geometry,material,20));
 mesh.name='Local travellers';
 mesh.frustumCulled=false;
 land.add(mesh);
 Object.assign(material,pane);
 // Tag each baked part once. No per-frame geometry changes.
 const p=geometry.attributes.position,parts=new Float32Array(p.count);
 for(let i=0;i<p.count;i++){
   parts[i]=i>=p.count-36?3:p.getY(i)<.036&&Math.abs(p.getX(i))<.007?1:
     p.getY(i)>.091&&p.getY(i)<.097?2:0;
 }
 geometry.setAttribute('garment',new T.BufferAttribute(parts,1));
 const gait=new T.InstancedBufferAttribute(new Float32Array(20*3),3);
 geometry.setAttribute('stride',gait);
 material.customProgramCacheKey=()=>'country-walk';
 material.onBeforeCompile=shader=>{
   shader.vertexShader='attribute float garment;attribute vec3 stride;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     if(garment==1.){
       transformed.x+=sign(position.z)*stride.x*.016*(1.-smoothstep(.0,.034,position.y));
     }
     if(garment==2.)
       transformed.xz*=stride.y;
     if(garment==3.)
       transformed=mix(vec3(0.,.045,0.),position,stride.z);
   `).replace('#include <color_vertex>',`
     #include <color_vertex>
     if(garment>0. || position.y>.073)
       vColor.rgb=color;
   `);
 };
 const pose=new T.Object3D(),tint=new T.Color();
 base.updateMatrix();
 function walker(x,y,z,coat,size,beat,motion=1,basket=false,platform=false){
   if(size<.01)return;
   const i=mesh.count++,step=sin(beat)*motion;
   pose.position.set(x,y+.003*Math.abs(step),z);
   pose.rotation.z=.053*step;
   pose.scale.setScalar(size);
   pose.updateMatrix();
   if(platform)pose.matrix.premultiply(base.matrix);
   mesh.setMatrixAt(i,pose.matrix);
   mesh.setColorAt(i,tint.setHex(colours[coat]));
   gait.setXYZ(i,step,coat%2?.64:1,+basket);
 }
 const wind=land.name==='Windroot',snow=land.name==='Starfall Summit';
 const village=wind?villagers(land):null;
 const cart=ground?handcart(land):null;
 const sled=snow?sleigh(land):null;
 return (age,moment,glow,dusk)=>{
   const {call,passage=0,start,visit,tide}=moment;
   mesh.count=0;
   // A few are waiting for another train. The last arrival misses this
   // one and stays on the boards as the other travellers disperse.
   for(let i=0;i<(call.waiting??0);i++){
     const late=i===2,at=late?2.1:-8+i*.97;
     const walk=ease(age,at,at+2.32);
     const back=ease(age,4.4+i*1.62,7.2+i*1.62);
     const u=walk-back;
     walker((-.28+.063*i)*u,.044,-.276+.061*u,(i*2+3)%6,
       (i===1?.69:.92)*ease(u,0,.22),age*12+i,4*u*(1-u),false,true);
   }
   if(call.party)for(let i=0;i<call.party.length;i++){
     const rider=call.party[i],{profile,delay}=rider;
     const board=rider.kind==='board';
     const t=board?1.73-age+delay:age-delay;
     const out=ease(t,.37,.87),away=ease(t,.87,2.05+i*.42);
     const inside=board?ease(t,5.4+i,7+i):ease(t,2.05+i*.42,4+i*.45);
     const size=profile.size*ease(t,.37,.5)*(1-ease(inside,.78,1));
     walker((i?.14:-.095)*(away-inside),.044,-.062-.074*out-.03*away-.11*inside,
       profile.coat,size,t*13,1-(away-inside)*(board?1:0),false,true);
   }
   const t=passage-start;
   village?.(t,walker,dusk,moment);
   cart?.(t,ground,walker,moment);
   if(sled)sled.visible=false;
   if(snow&&visit&&!tide){
     // Follow the bank between two snow shelters. Keep the lake empty.
     for(let i=0;i<(moment.discovery?1:2);i++){
       const u=ease(t-i,1,16),x=-3.27+1.01*u,z=-15.98+1.28*u;
       const size=.94*ease(u,0,.09)*(1-ease(u,.91,1));
       if(!size)continue;
       const y=bank(u);
       walker(x,y,z,i?4:0,size,t*10+i);
       if(!i)glow(x+.035,y+.068,z,.088*size);
       if(moment.discovery){
         const behind=u-.084*size,foot=bank(behind);
         sled.visible=true;
         sled.position.set(-3.27+1.01*behind,foot,-15.98+1.28*behind);
         sled.rotation.set(0,-Math.atan2(1.28,1.01),Math.atan2(y-foot,.137*size),'YXZ');
         sled.scale.setScalar(size);
       }
     }
   }
   // A shape crosses the gap in the waiting tent after the pair arrives.
   if(snow&&visit&&!tide&&t>17&&t<20){
     const u=(t-17)/3;
     walker(.078*(u-.5),.096,-14.306,4,.82*sin(PI*u),t*10,.32);
   }
   mesh.visible=mesh.count>0;
   if(mesh.visible)mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=gait.needsUpdate=true;
 };
}

// The same ellipsoid as the west drift in winterCamp.
function bank(u){
 return -.13+.13*Math.sqrt(Math.max(0,1-((1.01*u-1.42)/2.28)**2-((1.28*u-.19)/1.34)**2));
}

// Sometimes the second traveller is bundled up on a little wooden sled.
function sleigh(land){
 const k=kit(land,true);
 for(const s of [-1,1]){
   k.box(0xe9b457,0,.005,s*.018,.123,.008,.005);
   k.box(0x954738,0,.012,s*.018,.077,.012,.006);
 }
 k.box(0xc55f39,0,.018,0,.104,.009,.051);
 k.box(0xd5a656,.093,.032,0,.078,.003,.003,.27);
 k.box(ink,.019,.029,0,.039,.015,.023);
 k.cyl(0xe54022,-.009,.043,0,.021,.042,.015,0,7);
 k.add(new T.IcosahedronGeometry(.017),0xffb57e,-.006,.074,0);
 k.cyl(0xffce44,-.007,.086,0,.021,.019,.013,0,7);
 k.add(new T.IcosahedronGeometry(.009),0xfff9e6,-.007,.1,0);
 const sled=distant(k.finish(true));
 sled.name='West bank sled';sled.visible=false;
 Object.assign(sled.material,pane);
 return sled;
}

// Small terraces on one flank, with a gap between the two outcrops.
// Use the windows' vertex positions to stage dusk in a single draw.
function villagers(land){
 const k=kit(land,true),road=-13.42,y=1.63;
 for(const [x,r] of [[-4.92,.92],[-2.99,.66]]){
   k.cyl(0x52567b,x,y-.38,road-.38,r*.28,.72,r,0,11);
   k.cyl(0x678864,x,y-.046,road-.38,r,.078,r*.97,0,11);
   for(let j=0;j<6;j++){
     const h=.31+.29*cos(2.3*j)**2;
     k.add(new T.ConeGeometry(.098,h,6),j%2?0x315960:0x467364,
       x+r*(j*.3-.75),y+h*.5,road-.69);
   }
 }
 for(const [i,x] of [-5.47,-5.1,-4.66,-4.34,-3.28,-2.91,-2.6].entries()){
   const z=road-.22-.14*sin(i*4)**2,h=.156+.06*(i%2);
   k.box(0xe5b883,x,y+h*.5,z,.26,h,.22);
   for(const s of [-1,1]){
     k.box(i%3?0x394468:0x963e37,x+s*.078,y+h+.021,z,.193,.026,.288,-s*.5);
     k.box(0xffba50,x+s*.057,y+.085,z+.114,.046,.055,.009);
   }
 }
 k.box(0x884c3c,-4,y-.024,road,2.68,.046,.126);
 k.box(ink,-3.84,y+.054,road-.057,1.65,.009,.009);
 for(let i=0;i<10;i++)k.box(ink,-4.64+i*.18,y+.024,road-.057,.012,.064,.012);
 const cycle=cyclist(land,()=>y,-4.96,1.98,road);
 const town=k.finish(true),twilight={value:0};
 town.name='Windroot west bank';
 Object.assign(town.material,pane);
 distant(town);
 const p=town.geometry.attributes.position,lit=new Float32Array(p.count);
 for(let i=0;i<p.count;i++){
   if(Math.abs(p.getY(i)-y-.085)<.029&&p.getZ(i)>road-.26)
     lit[i]=.41+.32*sin(Math.round(p.getX(i)*2)*4)**2;
 }
 town.geometry.setAttribute('duskAt',new T.BufferAttribute(lit,1));
 town.material.customProgramCacheKey=()=>'west-bank';
 town.material.onBeforeCompile=shader=>{
   shader.uniforms.evening=twilight;
   shader.vertexShader='attribute float duskAt; uniform float evening;\n'+
     shader.vertexShader.replace('#include <project_vertex>',`
       #include <project_vertex>
       if(duskAt>0.)vColor.rgb=mix(vColor.rgb,vec3(1.,.51,.13),smoothstep(duskAt,duskAt+.08,evening));
     `);
 };
 return (t,walker,dusk,{side,visit,call})=>{
   twilight.value=dusk;
   cycle(visit&&side<0?t-14:0);
   if(!visit)return;
   for(let i=0;i<(side===1?3:1);i++){
     const u=ease(t-i*.88,-1,15);
     const f=side===1?u:1-u;
     const size=(i===1?.71:.96)*ease(u,0,.07)*(1-ease(u,.92,1));
     walker(lerp(-5.1,-2.91,f),y,road-.149*Math.abs(2*f-1)**9,
       (i+2)%6,size,t*11+i,1,i===0);
   }
   if(call.kind!=='home'){
     const u=ease(t,3,10);
     walker(-.32-.53*u,.044,-.194-.324*u,0,.89*ease(u,0,.14)*(1-ease(u,.85,1)),t*12,1,true,true);
   }
 };
}

function handcart(land){
 const k=kit(land,true);
 k.box(0x935032,0,.044,0,.113,.026,.061);
 k.box(0xce8a37,0,.069,0,.086,.024,.05);
 for(const side of [-1,1]){
   k.add(new T.CylinderGeometry(.028,.028,.008,9).rotateX(PI/2),ink,0,.028,side*.035);
   k.box(0x693c37,.068,.046,side*.023,.12,.007,.007,.19);
 }
 const cart=distant(k.finish(true));
 cart.name='Orchard cart';
 Object.assign(cart.material,pane);
 return (t,ground,walker,{visit,outing,fieldSide,call})=>{
   cart.visible=false;
   if(!visit)return;
   // A baker goes to meet the delivery after the post clears the door.
   if(call.mail==='receive'){
     const age=call.stationAge;
     const u=ease(age,6.2,8.4)-ease(age,9.1,11.3);
     walker(.097*u,.044,-.31+.115*u,2,.91*ease(u,0,.3),age*11,4*u*(1-u),true,true);
   }
   const u=ease(t,1,17);
   if(outing&&u>0&&u<1){
     const x=-.84+1.37*u,z=-3.53;
     const scale=ease(u,0,.08)*(1-ease(u,.92,1));
     cart.visible=true;
     cart.scale.setScalar(scale);
     cart.position.set(x,ground(x,z),z);
     cart.rotation.z=Math.atan2(ground(x+.04,z)-ground(x-.04,z),.08);
     walker(x+.12,ground(x+.12,z),z,4,.96*scale,t*12);
   }
   for(let i=0;i<3;i++){
     const x=fieldSide*(.78+.13*i),z=-5.48+.1*i+.16*(outing?u:1-u);
     walker(x,ground(x,z),z,i+1,.91,t*3+i,.18,true);
   }
 };
}
