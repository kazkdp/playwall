import {distant} from './daylight.js';
import * as T from 'three';
import {group,kit,pane as windowMask} from './art.js';

const {sin,cos,PI}=Math;
const ease=T.MathUtils.smoothstep;
// Full-height traveller in halt.js, from the platform to the top of the hat.
// The original models use different local units. Fit their measured heights
// to the same reference before placing them in the landscape.
const passenger=.1125;
const boatScale=passenger*.68/.205;
const eweScale=passenger*.64/.149;
const foxScale=passenger*.51/.187;
const ink=0x29203a,cedar=0x804030,cream=0xffefcc,brass=0xffb238;
function paint(parent){
 const k=kit(parent,true);
 k.oval=(color,x,y,z,a,b,c,angle=0,detail=0)=>
   k.add(new T.IcosahedronGeometry(1,detail).scale(a,b,c),color,x,y,z,angle);
 k.done=name=>{
   const o=k.finish(true);
   o.name=name;
   Object.assign(o.material,windowMask);
   return distant(o);
 };
 return k;
}

// Fold both wings about the spine in the same draw.
function wingspan(mesh){
 const angle={value:0};
 mesh.material.onBeforeCompile=shader=>{
   shader.uniforms.flap=angle;
   shader.vertexShader='uniform float flap;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     vec3 transformed=position;
     transformed.y+=abs(position.z)*sin(flap);
     transformed.z*=cos(flap);
   `);
 };
 return angle;
}

// One small neighbouring island. The clothes are pinned at the top,
// so the wind moves the hems but never pulls them off the line.
// In platform coordinates, so the path stays attached even on a grade.
export const cottageX=-.83,cottageZ=-.64;
export function washday(land){
 const isle=group(land),home=paint(isle);
 home.cyl(0x524058,0,-.115,0,.066,.21,.294,0,9);
 home.cyl(0x83a653,0,-.012,0,.295,.05,.28,0,9);
 for(let i=0;i<10;i++){
   const a=i*2.4;
   home.oval(i%2?0x458458:0xabc64d,.25*cos(a),.013,.21*sin(a),.062,.046,.048);
 }
 home.cyl(brass,0,-.23,0,.046,.04,.069,0,8);
 home.oval(0xffcc62,0,-.28,0,.032,.066,.032);
 home.box(cream,-.094,.099,-.047,.21,.184,.19);
 for(const s of [-1,1]){
   home.box(0xbb4935,-.094+s*.068,.233,-.047,.171,.037,.257,-s*.64);
   home.box(cedar,-.094+s*.092,.092,.055,.017,.18,.018);
 }
 for(let i=0;i<5;i++)home.box(cream,-.094,.19+i*.014,-.047,.19-i*.036,.016,.19);
 home.box(cedar,-.091,.094,.057,.118,.107,.016);
 for(const s of [-1,1])home.box(0xffcb50,-.091+s*.026,.096,.067,.043,.082,.009);
 home.box(cedar,-.159,.284,-.079,.046,.143,.045);
 home.box(0xda7351,-.159,.351,-.079,.058,.021,.057);
 for(const x of [-.117,.214])home.cyl(cedar,x,.095,.15,.007,.195,.006,0,6);
 home.box(ink,.048,.166,.15,.338,.004,.004);
 const hearth={value:0};
 distant(home.done('Windroot neighbour'),(x,y,z)=>z>.061&&z<.073&&x<-.03&&y>.05&&y<.141,hearth);
 isle.position.set(cottageX,.043,cottageZ);
 const walk=paint(land);
 // Short plank walk between the platform and the cottage garden.
 for(let i=0;i<19;i++){
   const u=i/18;
   walk.box(i%3?cedar:0x9b6248,-.32-.46*u,.035,-.194-.31*u,.033,.017,.138,0,0,-.59);
 }
 walk.box(cedar,-.55,.115,-.42,.58,.009,.008,0,0,-.59);
 for(let i=0;i<4;i++)walk.box(cedar,-.32-.153*i,.068,-.266-.103*i,.011,.11,.011);
 walk.done('Garden path');
 // On the next visit a window box has flowered beneath the sill.
 const flowers=paint(isle);
 flowers.box(0x9b4934,-.091,.043,.082,.145,.025,.033);
 for(let i=0;i<8;i++){
   const x=-.15+.017*i;
   flowers.oval(0x679456,x,.061,.085,.016,.011,.013);
   flowers.oval(i%2?0xffb342:0xf88082,x,.073+.009*sin(7*i),.09,.012,.013,.011);
 }
 const garden=flowers.done('Cottage marigolds');
 garden.visible=false;
 const linen=paint(isle);
 for(const [i,c] of [0xfe6040,cream,0x39acc2,0xffcc4b].entries()){
   const x=-.064+.074*i;
   const cloth=new T.PlaneGeometry(.05,i===1?.095:.064,2,4);
   linen.add(cloth,c,x,i===1?.1185:.134,.151);
   if(i!==1)linen.box(c,x,.15,.151,.072,.021,.003);
 }
 const cloth=linen.done('Washing line'),clock={value:0};
 cloth.material.side=T.DoubleSide;
 cloth.material.onBeforeCompile=shader=>{
   shader.uniforms.day=clock;
   shader.vertexShader='uniform float day;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     vec3 transformed=position;
     float hem=max(0.,.166-position.y);
     float ripple=sin(7.*day-position.x*26.+hem*35.);
     transformed.z+=hem*(.35+.27*ripple);
     transformed.y+=hem*.12*(1.+ripple);
   `);
 };
 const world=v=>v.applyQuaternion(land.quaternion).add(land.position);
 const at=(x,y,z)=>world(new T.Vector3(x,y,z).add(isle.position));
 const chimney=at(-.159,.37,-.079),pane=at(-.091,.096,.081),keel=at(0,-.28,0);
 return (t,dt,glow,puff,dusk,moment)=>{
   const {call,visit}=moment;
   clock.value=t;
   garden.visible=!!moment.gardenHome;
   hearth.value=call.kind==='home'?call.light??0:ease(dusk,garden.visible?.38:.69,garden.visible?.57:.84);
   glow(keel.x,keel.y,keel.z,.066);
   glow(pane.x,pane.y,pane.z,.174*hearth.value);
   if(visit&&Math.floor(t*1.3)!==Math.floor((t-dt)*1.3))puff(chimney,0,true);
 };
}

// Both hulls share the same dimensions. The skiff is tied to the east
// end of the landing, so it can share the jetty and reflection batches.
function hull(k,x=0,y=0,z=0,scale=1){
 const add=(g,c,u,v,w,angle)=>k.add(g.scale(scale,scale,scale),
   c,x+u*scale,y+v*scale,z+w*scale,angle);
 const box=(c,u,v,w,a,b,d,angle)=>add(new T.BoxGeometry(a,b,d),c,u,v,w,angle);
 add(new T.CylinderGeometry(.094,.062,.067,12).scale(3,1,.83),cedar,0,.021,0);
 add(new T.CylinderGeometry(.092,.095,.013,12).scale(3,1,.83),brass,0,.054,0);
 add(new T.CylinderGeometry(.085,.085,.007,12).scale(3,1,.83),ink,0,.062,0);
 for(const s of [-1,1]){
   box(0xb44d32,s*.214,.067,0,.129,.027,.072,s*.22);
   box(0xb66937,.035,.071,s*.052,.148,.022,.032);
 }
}

export function skiff(jetty,water){
 const x=.414,z=-2.46;
 hull(jetty,x,water,z,boatScale);
 jetty.box(0xad7143,x,water+.028,z,.153,.005,.006,0,0,.21);
 jetty.box(cedar,x-.072,water+.028,z+.016,.036,.006,.016,0,0,.21);
 // Rope leading up to the existing landing pile.
 jetty.box(ink,.305,water+.05,z+.05,.003,.003,.117,0,-.46,-.29);
}

// The fisherman drifts through the moon path. Measure the boat, rod,
// float and lantern in the same coordinates, including when it rocks.
export function angler(land,water,reflect){
 const k=paint(land);
 hull(k);
 k.cyl(ink,.186,.15,0,.005,.17,.005,0,6);
 k.box(ink,.165,.231,0,.066,.009,.01);
 k.cyl(0xff8426,.14,.192,0,.025,.062,.025,0,8);
 k.cyl(0xffe686,.14,.194,0,.026,.038,.026,0,8);
 k.cyl(ink,.14,.225,0,.021,.013,.021,0,8);
 k.cyl(0x237781,-.045,.131,0,.052,.104,.035,0,8);
 k.oval(0xeda660,-.062,.202,0,.032,.039,.031,0,1);
 k.oval(ink,-.051,.218,0,.041,.035,.041);
 k.cyl(0xdd9841,-.064,.245,0,.085,.047,.013,-.11,10);
 k.cyl(0xffd16d,-.064,.224,0,.085,.006,.085,-.11,10);
 for(const s of [-1,1]){
   k.oval(0x428294,-.084,.154,s*.032,.05,.018,.021,.15);
   k.oval(0xeb9456,-.127,.148,s*.014,.015,.014,.014);
 }
 const punt=distant(k.done('Firefly fisherman'),(x,y)=>x>.11&&x<.17&&y>.155&&y<.225);
 const reflection=reflect(punt);
 punt.scale.setScalar(boatScale);
 reflection.scale.set(boatScale,-boatScale,boatScale);
 const pole=paint(punt);
 pole.box(0xcc9149,-.153,0,0,.32,.005,.005);
 const rod=pole.done('Bamboo rod');
 rod.position.set(-.127,.148,0);
 const string=paint(land);
 string.box(0xfad577,0,.5,0,.0016,1,.0016);
 const line=string.done('Silk thread');
 const drop={age:10,x:0,z:0,radius:.048,life:2.72};
 const tip=new T.Vector3(),lamp=new T.Vector3();
 const aboard=v=>v.multiplyScalar(boatScale).applyQuaternion(punt.quaternion).add(punt.position);
 line.scale.x=line.scale.z=boatScale;
 return (t,dt,glow,visit,rain=0,drops)=>{
   punt.visible=reflection.visible=line.visible=visit;
   if(!visit)return;
   const u=(t+.54*sin(.61*t))%43;
   const tug=Math.exp(-55*(u-3)**2)+Math.exp(-48*(u-3.65)**2);
   let lift=Math.max(rain,ease(u,4,4.85)*(1-ease(u,5.3,6.9)));
   const x=1.66+.37*cos(t*.066)+.19*rain,z=-5.61+.16*cos(t*.112)-.86*rain;
   for(const ring of drops){
     if(ring.age<4&&Math.hypot(ring.x-x,ring.z-z)<1.3){
       lift=Math.max(lift,ease(ring.age,.24,1)*(1-ease(ring.age,2.3,4)));
     }
   }
   punt.position.set(x,water+.002*sin(1.7*t),z);
   punt.rotation.z=.028*sin(1.28*t);
   reflection.position.set(x,2*water-punt.position.y,z);
   reflection.rotation.z=-punt.rotation.z;
   rod.rotation.z=-.23+.17*tug-.59*lift;
   aboard(tip.set(-.313,0,0).applyQuaternion(rod.quaternion).add(rod.position));
   aboard(lamp.set(.14,.192,0));
   const y=water+boatScale*(.009+.128*lift-.009*tug);
   line.position.set(tip.x,y,tip.z);
   line.scale.y=tip.y-y;
   glow(tip.x,y,tip.z,.012+.018*lift);
   glow(lamp.x,lamp.y,lamp.z+.011,.062+.005*sin(3*t));
   for(let i=0;i<5;i++)glow(lamp.x+.005*sin(i+t*3),water+.002,z+.039+.013*i,.018-.002*i);
   drop.age+=dt;
   if(drop.age>1.4&&(tug>.65||u>6.83&&u<7.08)){
     drop.x=tip.x;drop.z=tip.z;drop.age=0;
   }
   return drop;
 };
}

// The lamb swings its feet in opposite pairs.
// Each pair fits in one mesh, including the dark tips of the paws.
function paws(parent,color){
 const legs=[];
 for(const sign of [-1,1]){
   const k=paint(parent);
   for(const s of [-1,1]){
     const x=s*.041,z=s*sign*.019;
     k.cyl(color,x,-.019,z,.007,.042,.012,0,5);
     k.oval(ink,x+.003,-.039,z,.012,.009,.009);
   }
   const pair=k.done('Paws');
   pair.position.y=.046;
   legs.push(pair);
 }
 return (angle,lift)=>{
   for(let i=0;i<2;i++){
     const a=i?angle:-angle;
     legs[i].position.x=.044*sin(a);
     legs[i].position.y=.046+.012*Math.max(0,(i?1:-1)*lift);
   }
 };
}

// A brief dash through the strip of grass between the orchard and lane.
// One kit occasionally follows, half a bound behind the adult.
export function fieldHares(land,ground){
 const k=paint(land);
 k.oval(0x855137,0,.022,0,.032,.021,.018);
 k.oval(cream,-.029,.029,0,.009,.009,.009);
 k.oval(0xa96638,.027,.034,0,.015,.015,.014);
 for(const side of [-1,1]){
   k.oval(0x643432,.018,.053,side*.006,.005,.021,.005,.44+side*.22);
   k.oval(ink,.032,.038,side*.011,.0025,.0025,.0025);
   k.oval(0xb17847,side*.018,.008,side*.006,.015,.007,.007);
 }
 const shape=k.finish(true),pose=new T.Object3D();
 land.remove(shape);
 const hares=distant(new T.InstancedMesh(shape.geometry,shape.material,2));
 hares.name='Orchard hares';hares.visible=false;hares.frustumCulled=false;
 land.add(hares);
 return (age,side)=>{
   hares.visible=age>0&&age<3.9;
   if(!hares.visible)return;
   hares.count=side>0?2:1;
   for(let i=0;i<hares.count;i++){
     const u=T.MathUtils.clamp((age-.39*i)/3.5,0,1);
     const step=(u*(i?10:8))%1;
     const leap=sin(PI*step)**2;
     const x=.79+side*(u-.5)*1.1,z=-3.32+.051*sin(PI*u)+.043*i;
     pose.position.set(x,ground(x,z)+(.062-.012*i)*leap,z);
     pose.rotation.set(0,side>0?0:PI,.27*sin(2*PI*step),'YXZ');
     pose.scale.setScalar((i?.73:1)*ease(u,0,.07)*(1-ease(u,.93,1)));
     pose.updateMatrix();hares.setMatrixAt(i,pose.matrix);
   }
   hares.instanceMatrix.needsUpdate=true;
 };
}

export function grazing(land,ground){
 const flock=group(land);
 function sheep(x,z,size,yaw,young){
   const pose=group(flock);
   pose.scale.setScalar(size);
   const wool=paint(pose);
   wool.oval(cream,0,.082,0,.086,.056,.054,0,1);
   for(let j=0;j<8;j++){
     const a=j*2.4;
     wool.oval(j%2?0xffe7b5:0xfff4df,.054*cos(a),.094+.017*sin(j*3),.033*sin(a),.036,.037,.034);
   }
   wool.oval(cream,-.081,.077,0,.019,.022,.017);
   wool.cyl(young?0xe34726:0x148986,.063,.089,0,.041,.019,.041,-1,8);
   wool.oval(brass,.08,.061,.014,.011,.012,.011);
   if(!young)for(const s of [-1,1])for(const f of [-1,1])
     wool.cyl(ink,s*.041,.028,f*.019,.008,.059,.013,0,5);
   wool.done('Wool');
   const face=paint(pose);
   face.oval(0x493444,.029,0,0,.039,.033,.03,-.31,1);
   face.oval(cream,.017,.026,0,.031,.019,.036);
   for(const s of [-1,1]){
     face.oval(ink,.012,.009,s*.036,.019,.01,.021);
     face.oval(0xffdda5,.044,.006,s*.026,.004,.005,.004);
   }
   const head=face.done('Grazing');
   head.position.set(.057,.098,0);
   pose.position.set(x,ground(x,z),z);
   pose.rotation.y=yaw;
   return {pose,head};
 }
 // The open strip between the orchard and the mill remains visible
 // above the cutting. A lamb follows one butterfly back to the ewe.
 const ewe=sheep(-.148,-5.049,eweScale,-.61,false);
 const lamb=sheep(-.03,-5.01,eweScale*.72,-PI/2,true);
 const stride=paws(lamb.pose,ink);
 const b=paint(flock);
 for(const s of [-1,1]){
   b.oval(0x135196,0,0,s*.021,.025,.006,.024);
   b.oval(0x4cf1ff,.003,.004,s*.018,.019,.005,.018);
 }
 const fly=b.done('Blue butterfly'),flap=wingspan(fly);
 return (t,gust,visit,distance)=>{
   flock.visible=visit;
   if(!visit)return;
   const progress=ease(distance,1,6.6),a=PI*2*progress;
   const run=sin(PI*progress),beat=progress*PI*18;
   const x=.18-.21*cos(a),z=-5.01+.104*sin(a);
   const hop=.028*sin(PI*ease(progress,.19,.35));
   lamb.pose.position.set(x,ground(x,z)+hop,z);
   lamb.pose.rotation.y=Math.atan2(-.104*cos(a),.21*sin(a));
   lamb.head.rotation.z=-.82+run+.12*sin(1.6*t);
   stride(run*.54*sin(beat),run*cos(beat));
   fly.visible=distance>.34&&distance<7.3;
   if(fly.visible){
     const f=a+.58;
     fly.position.set(.18-.21*cos(f),ground(x,z)+.086+.027*sin(beat*.48),-5.01+.104*sin(f));
     fly.scale.setScalar(.38*ease(distance,.34,1)*(1-ease(distance,6.6,7.3)));
     fly.rotation.y=lamb.pose.rotation.y;
     flap.value=.83*sin(17*t);
   }
   ewe.head.rotation.z=-1.15+1.38*Math.max(gust,ease(sin(t*1.1),.38,.96));
   ewe.head.rotation.y=.34*sin(t*.9);
 };
}

// One winter coat, four runners. Each crosses in a different clear bay.
// Keep the whole family and its mirror to two draws.
export function foxes(land,reflection,ice){
 const k=paint(new T.Group()),white=0xe7f5ff,shadow=0xacc8eb;
 k.oval(white,0,.076,0,.081,.043,.037,.08,1);
 k.oval(white,.043,.072,0,.032,.039,.038);
 k.oval(white,-.109,.079,0,.079,.032,.036,-.12,1);
 k.oval(shadow,-.176,.091,0,.034,.022,.024,-.22);
 k.oval(white,.067,.109,0,.048,.047,.044,0,1);
 k.oval(white,.095,.096,0,.039,.024,.037);
 k.oval(ink,.129,.10,0,.01,.008,.01);
 for(const side of [-1,1]){
   k.cyl(shadow,.061,.159,side*.023,.021,.056,.001,.14,4);
   k.oval(ink,.095,.119,side*.029,.006,.007,.006);
   for(const end of [-1,1]){
     const x=end*.041,z=side*.019;
     k.cyl(white,x,.027,z,.007,.042,.012,0,5);
     k.oval(shadow,x+.003,.008,z,.012,.009,.009);
   }
 }
 const {geometry,material}=k.finish(true);
 const gait={value:new Float32Array(4)};
 function pack(parent,coat){
   coat.onBeforeCompile=shader=>{
     shader.uniforms.gait=gait;
     shader.vertexShader='uniform float gait[4];\n'+shader.vertexShader.replace('#include <begin_vertex>',`
       vec3 transformed=position;
       float stepPhase=gait[gl_InstanceID];
       float paw=(1.-smoothstep(.014,.056,position.y))*sign(position.z);
       transformed.x+=paw*.033*cos(stepPhase);
       transformed.y+=.023*max(0.,-paw*sin(stepPhase));
       transformed.y+=.036*sin(.5*stepPhase)*smoothstep(.068,.19,-position.x);
     `);
   };
   const animals=new T.InstancedMesh(geometry,coat,4);
   animals.name='Arctic foxes';animals.frustumCulled=false;animals.visible=false;
   parent.add(animals);
   return animals;
 }
 const family=pack(land,material);
 const echo=pack(reflection,new T.MeshBasicMaterial({
   color:0x88acdc,opacity:.31,transparent:true,depthWrite:false
 }));
 echo.renderOrder=2;
 const pose=new T.Object3D();
 // Each path bends slightly. The kits bound to catch the leaders.
 // The far bank remembers one trail. Rebuild it only when the family
 // changes direction. A single instanced draw lies just above the ice.
 const prints=new T.InstancedMesh(new T.CircleGeometry(1,6).rotateX(-PI/2),
   new T.MeshBasicMaterial({color:0xb1dded,transparent:true,opacity:.38,depthWrite:false}),68);
 prints.name='Pawprints';prints.frustumCulled=false;prints.visible=false;
 land.add(prints);
 let previous=0;
 function trail(dir){
   prints.visible=!!dir;
   if(!dir||dir===previous)return;
   previous=dir;
   for(let i=0;i<prints.count;i++){
     const run=2.95+.08*i;
     pose.position.set(dir*(run-5.65),ice+.003,-6.26+.156*sin(2.42*run)+(i%2?.017:-.017));
     pose.rotation.y=Math.atan2(-.378*cos(2.42*run),dir);
     pose.scale.set(.022,1,.012);
     pose.updateMatrix();prints.setMatrixAt(i,pose.matrix);
   }
   prints.instanceMatrix.needsUpdate=true;
 }
 const paths=[[-6.26,0,.369,1],[-6.96,1.07,.395,.88],[-5.56,3.93,.409,.79],[-7.66,6.17,.382,.92]];
 return (age,moment)=>{
   trail(moment?.tracks);
   if(moment?.visit&&moment.outing&&age>=37)moment.crossed=true;
   family.visible=echo.visible=!!moment?.visit&&moment.outing&&age>0&&age<37;
   if(!family.visible)return;
   const dir=moment.side??1;
   for(let i=0;i<paths.length;i++){
     const [lane,delay,speed,size]=paths[i],t=age-delay;
     const run=speed*t+.103*sin(t*.87+i);
     const x=dir*(run-5.65),arc=2.42*run+i;
     const fade=1-ease(Math.abs(x),4.29,5.55);
     const scale=foxScale*size;
     const beat=gait.value[i]=run/(scale*.049);
     const bound=size<.9?.018:.009;
     pose.position.set(x,ice+bound*Math.max(0,sin(beat*.5)),lane+.156*sin(arc));
     pose.rotation.y=Math.atan2(-.378*cos(arc),dir);
     pose.scale.setScalar(scale*fade);
     pose.updateMatrix();
     family.setMatrixAt(i,pose.matrix);echo.setMatrixAt(i,pose.matrix);
   }
   family.instanceMatrix.needsUpdate=echo.instanceMatrix.needsUpdate=true;
 };
}

// Keep clear of the causeway, the moving punt and its float. Change
// anchorages behind the shutter only, never during a pair of crossings.
export function flotilla(land,water){
 const berths=[[-2.24,-5.14],[-1.78,-7.48],[-3.49,-6.54],
   [3.31,-5.81],[2.64,-9.65],[-.69,-9.31],[.72,-7.44]];
 const k=paint(land);
 k.add(new T.CylinderGeometry(.104,.062,.06,8).scale(2.83,1,.79),cedar,0,.027,0);
 k.box(ink,0,.057,0,.49,.012,.12);
 k.cyl(0x3a7580,-.06,.12,0,.057,.115,.04,0,6);
 k.oval(0xe29859,-.065,.198,0,.033,.039,.035);
 k.cyl(0xc78a47,-.065,.244,0,.091,.052,.008,0,7);
 k.box(ink,-.255,.22,0,.377,.008,.008,-.39);
 k.box(ink,.17,.13,0,.009,.18,.009);
 k.box(0xffbf49,.148,.179,0,.042,.059,.042);
 const shape=k.done('Fishing lights');
 land.remove(shape);
 const boats=distant(new T.InstancedMesh(shape.geometry,shape.material,3),
   (x,y)=>x>.12&&x<.17&&y>.14&&y<.21);
 boats.name=shape.name;
 boats.frustumCulled=false;
 land.add(boats);
 const pose=new T.Object3D(),sites=[];
 let last;
 return (t,pair,glow,rain)=>{
   if(pair!==last){
     last=pair;
     const options=berths.slice();
     sites.length=0;
     const n=pair===1?3:1+Math.floor(Math.random()*3);
     for(let i=0;i<n;i++){
       const [x,z]=options.splice(Math.floor(Math.random()*options.length),1)[0];
       sites.push({x,z,phase:Math.random()*2*PI,yaw:x<0?PI:0});
     }
   }
   boats.count=sites.length;
   for(let i=0;i<sites.length;i++){
     const {x,z,phase,yaw}=sites[i],a=phase+t*.104;
     // One boat slowly works shoreward. The others swing on short lines.
     const drift=i===0?.23*sin(.069*t+phase):0;
     pose.position.set(x+.16*cos(a)+drift,water+.002*sin(t*1.5+phase),z+.09*sin(a));
     pose.rotation.set(0,yaw+.36*sin(a),.028*sin(t*1.3+phase));
     pose.scale.setScalar(boatScale);
     pose.updateMatrix();
     boats.setMatrixAt(i,pose.matrix);
     const bulbX=pose.position.x+.148*boatScale*cos(pose.rotation.y);
     const bulbZ=pose.position.z-.148*boatScale*sin(pose.rotation.y);
     glow(bulbX,water+.067,bulbZ,.054+.015*rain);
     for(let j=0;j<3;j++)glow(bulbX+.006*sin(j+t*2),water,bulbZ+.05+.026*j,.021-.004*j);
   }
   boats.instanceMatrix.needsUpdate=true;
 };
}
