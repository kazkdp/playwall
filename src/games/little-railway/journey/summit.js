import * as T from 'three';
import {group,kit,mesh} from './art.js';
import {ice,polarNight,whale} from './polar-night.js';
import {summitRoute} from './hills-route.js';
import {fox} from './neighbours.js';
import {emerald,bramble} from './fleet.js';

const {sin,cos}=Math;
const {smoothstep:ease}=T.MathUtils;

// The rail and its reflection meet at each pile. A narrow gap in
// the supports below the high crossing clears the outgoing train.
function causeway(land){
 const k=kit(land,true),lamps=[];
 const {at,length,seats,crossing}=summitRoute;
 for(let i=0;i<48;i++){
   const s=(i+.5)*length/48,p=at(s);
   if(Math.abs(s-crossing)<.36||seats.some(d=>Math.abs(s-d)<.16))continue;
   const top=p.y-.03;
   k.cyl(0x304365,p.x,(top+ice)*.5,p.z,.022,top-ice,.015,0,6);
   k.cyl(0x7887a0,p.x,top,p.z,.042,.016,.055,0,6);
   k.cyl(0x709aba,p.x,ice+.003,p.z,.058,.006,.041,0,7);
   // Occasional warm lights and their caps under the spans.
   if(i%5!==2||top-ice<.16)continue;
   k.cyl(0x523846,p.x,top-.025,p.z,.029,.009,.021,0,8);
   k.cyl(0xffca77,p.x,top-.051,p.z,.024,.043,.024,0,8);
   k.cyl(0x754032,p.x,top-.079,p.z,.011,.014,.027,0,8);
   lamps.push({p,s});
 }
 const piles=k.finish(true);
 piles.name='Lake trestles';
 // A continuous dark ribbon is enough to read the railway in the
 // glass. There are no duplicate sleepers, fasteners or rolling gear.
 const reflection=group(land);
 reflection.position.y=2*ice;
 reflection.scale.y=-1;
 const steps=Math.ceil(length/.075);
 const strip=new T.PlaneGeometry(1,1,1,steps);
 const points=strip.attributes.position;
 for(let i=0;i<=steps;i++){
   const s=length*i/steps,p=at(s);
   const tangent=at(Math.min(s+.01,length)).sub(at(Math.max(0,s-.01)));
   const side=new T.Vector3(tangent.z,0,-tangent.x).setLength(.056);
   points.setXYZ(2*i,p.x-side.x,p.y-.014,p.z-side.z);
   points.setXYZ(2*i+1,p.x+side.x,p.y-.014,p.z+side.z);
 }
 strip.deleteAttribute('normal');strip.deleteAttribute('uv');
 const ribbon=mesh(reflection,strip,new T.MeshBasicMaterial({
   color:0x16273e,side:T.DoubleSide,forceSinglePass:true,transparent:true,depthWrite:false,opacity:.62
 }));
 ribbon.name='Rail reflection';
 const legs=mesh(reflection,piles.geometry,new T.MeshBasicMaterial({
   vertexColors:true,transparent:true,depthWrite:false,opacity:.57
 }));
 legs.renderOrder=ribbon.renderOrder=1;
 return {lamps,reflection};
}

// Tiny colour blocks follow the active cars in one reflected batch.
// Parent scale mirrors the whole train, including its pitch and yaw.
function reflections(parent){
 const copies=new T.InstancedMesh(new T.BoxGeometry(1,1,1),
   new T.MeshBasicMaterial({transparent:true,opacity:.73,depthWrite:false}),24);
 copies.name='Lights on ice';copies.frustumCulled=false;copies.renderOrder=2;
 copies.count=0;parent.add(copies);
 const block=new T.Object3D(),colour=new T.Color();
 function put(frame,x,y,z,w,h,l,c,scale=1){
   block.position.set(x,y,z).multiplyScalar(scale).applyQuaternion(frame.quaternion).add(frame.position);
   block.quaternion.copy(frame.quaternion);
   block.scale.set(w,h,l).multiplyScalar(scale);block.updateMatrix();
   copies.setColorAt(copies.count,colour.setHex(c));
   copies.setMatrixAt(copies.count++,block.matrix);
 }
 return (vehicles,name,animal)=>{
   copies.count=0;
   for(let j=0;j<vehicles.length;j++){
     const car=vehicles[j];
     if(car.position.z>-.14)continue;
     const length=j?.196:.273;
     const steam=name===emerald;
     const low=steam&&j===1;
     put(car,0,.054,0,.111,.079,length,0x172a49);
     if(low)continue;
     const cab=steam&&!j;
     put(car,0,.137,cab?-.094:0,.116,.024,cab?.094:length,0x344463);
     for(let z=-1;z<=1;z++){
       if(cab&&z>=0)continue;
       put(car,0,.108,z*.32*length,.105,.032,length*.245,name===bramble?0x52596a:0x9a795c);
     }
     if(!j)put(car,0,steam?.093:name===bramble?.0785:.158,length*.5,.027,.023,.012,0xf5bf78);
   }
   if(animal.visible){
     put(animal,0,.076,0,.162,.083,.074,0x512d3f,animal.scale.x);
     put(animal,.073,.122,0,.081,.074,.066,0x693e43,animal.scale.x);
     put(animal,-.12,.073,0,.14,.059,.059,0x573546,animal.scale.x);
   }
   if(copies.count)copies.instanceMatrix.needsUpdate=copies.instanceColor.needsUpdate=true;
 };
}

export function starfall(root,beam=new T.Vector3(),sharedGrain,sfx){
 const land=group(root),clock={value:0},eclipse={value:0};
 land.name='Starfall Summit';land.visible=false;
 const grain=polarNight(land,clock,sharedGrain,eclipse,beam);
 const {lamps,reflection}=causeway(land);
 const reflect=reflections(reflection);
 const swim=whale(land,clock,grain);
 const crossing=fox(land,ice);
 // Keep the drift seeds on the GPU. The only changing inputs are the
 // sky clock and one wind vector, independent of the number of flakes.
 const wind={value:new T.Vector2()};
 const flakes=new T.InstancedBufferGeometry().copy(new T.TetrahedronGeometry(.01));
 flakes.deleteAttribute('uv');flakes.deleteAttribute('normal');
 const seeds=[],drift=[];
 flakes.instanceCount=52;
 for(let i=0;i<flakes.instanceCount;i++){
   seeds.push(4.9*sin(i*137),i*.618%1,-1.55-6.42*((i*.732)%1),.061+.018*sin(i*7));
   drift.push(cos(i),-sin(i),.86+.38*sin(i));
 }
 flakes.setAttribute('seed',new T.InstancedBufferAttribute(new Float32Array(seeds),4));
 flakes.setAttribute('drift',new T.InstancedBufferAttribute(new Float32Array(drift),3));
 const snow=mesh(land,flakes,new T.ShaderMaterial({
   uniforms:{clock,wind},
   vertexShader:`
     uniform float clock;
     uniform vec2 wind;
     attribute vec4 seed;
     attribute vec3 drift;
     void main(){
       float u=fract(seed.y+clock*seed.w);
       vec3 p=vec3(seed.x+dot(wind,drift.xy),2.21-2.34*u,seed.z);
       p+=position*drift.z*min(1.,min(8.*u,9.*(1.-u)));
       gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
     }`,
   fragmentShader:`
     void main(){
       gl_FragColor=vec4(.55,.77,.95,1.);
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
     }`
 }));
 snow.frustumCulled=false;
 land.traverse(o=>{if(o.material)Object.assign(o.material,{stencilWrite:true,stencilRef:128,stencilFunc:T.EqualStencilFunc})});
 return {land,dispose(){if(!sharedGrain)grain.dispose()},animate(dt,s,glow,moment,vehicles=[],name){
   const t=clock.value+=dt;
   const start=moment?.tide?moment.start+4:Infinity;
   const u=T.MathUtils.clamp((s-start)/11,0,1);
   swim(u,t,moment?.altitude);
   const align=T.MathUtils.smoothstep(s-start,-2,0)*(1-T.MathUtils.smoothstep(u,.84,1));
   eclipse.value=align;
   if(u>.23&&!moment.called){
     moment.called=true;
     sfx?.tone({f:142,f2:95,a:.83,d:4.1,peak:.048});
     sfx?.tone({f:212,f2:143,a:1.1,d:4.9,peak:.019,at:.24});
   }
   const animal=crossing(s,moment);
   reflect(vehicles,name,animal);
   wind.value.set(.24*cos(t),.24*sin(t));
   for(const {p,s:seat} of lamps){
     const d=s-seat;
     const r=.049+.075*(1-ease(Math.abs(d-.32),.0,1.72));
     glow(p.x,p.y-.08,p.z+.024,r);
     glow(p.x,2*ice-p.y+.08,p.z+.024,r*.65);
   }
 }};
}
