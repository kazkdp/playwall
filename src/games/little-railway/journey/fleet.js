import {BufferGeometry,Float32BufferAttribute,DynamicDrawUsage,Matrix4,MeshBasicMaterial,BoxGeometry,CircleGeometry,Group,MeshStandardMaterial,RingGeometry,Vector3} from 'three';
import {fitRunningGear} from '../model/motion.js';
import {driver,group,kit,mesh,passengerCoach,wagon} from './art.js';
import {carriage,suspension} from './carriage.js';
import {freight} from './freight.js';
import {followCoach} from './coach.js';
import {hitch,coachHitch} from './route.js';

export const emerald='Emerald Express',sunset='Sunset Local',bramble='Bramble';
// 25 mm of daylight between the 271 mm cab and 199 mm trailer shells.
const cabSpacing=.260,localSpacing=.224;
export const lastDoor=cabSpacing+2*localSpacing;

// Show each train on a separate blueprint first. After this introduction
// keep a train for a whole world, with no repeat at a shuffle boundary.
export function timetable(random=Math.random){
 const trips=[null,emerald,sunset,bramble,bramble];
 return round=>{
   while(round>=trips.length){
     const bag=[emerald,sunset,bramble];
     while(bag.length){
       const choices=bag.filter(x=>x!==trips.at(-1));
       const pick=choices[Math.floor(random()*choices.length)];
       bag.splice(bag.indexOf(pick),1);
       trips.push(pick,pick);
     }
   }
   return trips[round];
 };
}

// Both long Mk II bodies have a 156 mm wheelbase. Keep these centres in
// sync with the pose solver, sound and measured shell clearance tests.
export const poweredBase=.156;
const radius=.021;

// One rotating mesh per axle, shared by every car in the train. Keep
// the stationary journals outside the tyre faces, clear of the spokes.
function wheelset(tram){
 const axle=new Group(),k=kit(axle),metal=tram?0xb47b45:0x92908d;
 axle.name='Wheelset';
 axle.position.y=radius;
 k.cyl(0x302932,0,0,0,.004,.08,.004,Math.PI/2,8);
 for(const side of [-1,1]){
   k.cyl(0x373136,side*.04,0,0,radius,.009,radius,Math.PI/2,18);
   // Only the outer faces show. A ring and disc avoid hidden cylinder caps.
   k.add(new RingGeometry(.015,.0175,18),metal,side*.045,0,0,0,0,side*Math.PI/2);
   k.add(new CircleGeometry(.015,18),0x46393a,side*.045,0,0,0,0,side*Math.PI/2);
   for(let i=0;i<3;i++)k.box(metal,side*.0456,0,0,.0007,.031,.002,0,i*Math.PI/3);
 }
 k.finish();
 return axle;
}

function chassis(parent,body,wheel,kind,tail=false){
 const lead=kind!=='trailer',tram=kind==='tram';
 const frame=group(parent),k=kit(frame);
 const shell=body.getObjectByName(tram?'Bramble':lead?'SunsetCab':'SunsetTrailer');
 if(!shell.material.userData.enamel){
   shell.material.color.multiplyScalar(tram?.71:.68);
   shell.material.roughness=.74;
   shell.material.userData.enamel=true;
 }
 frame.name=tram?'Garden tram':lead?'Local cab':tail?'Local rear':'Local coach';
 frame.add(body);
 const span=lead?poweredBase/2:.0575;
 const iron=tram?0x443437:0x313947,metal=tram?0xd69440:0x85868a;
 // The baked skirt wraps the nose. Only the narrow jaw projects through
 // its pocket. The flexible gangways already carry the inner drawbars.
 for(const side of [-1,1]){
   if(tram||(lead&&side>0)||(tail&&side<0)){
     const end=tram?.138:lead?.133:.099;
     k.box(iron,0,.045,side*(end+.003),.009,.006,.012);
     k.box(0x332e35,0,.045,side*(end+.009),.013,.008,.005);
     k.box(metal,0,.048,side*(end+.009),.006,.002,.004);
   }
   k.box(iron,side*.031,.037,0,.006,.013,span*2+.03);
   k.box(0x2a262d,side*.037,.034,0,.01,.018,span*2-.058);
   k.box(iron,side*.042,.038,0,.002,.004,span*2-.055);
   for(const z of [-span,span]){
     // Arched leaf spring and a capped journal held by two hangers.
     k.box(iron,side*.048,.024,z,.004,.015,.014);
     k.box(metal,side*.0505,.022,z,.002,.008,.009);
     k.box(0x675250,side*.048,.030,z,.003,.003,.014);
     for(const dir of [-1,1]){
       k.box(iron,side*.048,.033,z+dir*.013,.003,.0035,.016,0,-dir*.40);
       k.box(iron,side*.048,.043,z+dir*.020,.004,.016,.004);
     }
   }
   if(tail)k.box(0x342431,side*.036,.067,-.099,.012,.012,.007);
 }
 k.finish();
 const axles=[-span,span].map(z=>{
   const copy=wheel.clone();
   copy.position.z=z;
   frame.add(copy);
   return copy;
 });
 return {frame,body,axles};
}

// The rail clip runs before this hook. Move only vertices belonging to the
// two door leaves and their inner linings. All three coaches share geometry.
function slidingDoors(shell,open){
 shell.traverse(o=>{
   if(!o.isMesh)return;
   const mat=o.material,clip=mat.onBeforeCompile;
   mat.customProgramCacheKey=()=>'sunset-door-'+o.name;
   mat.onBeforeCompile=shader=>{
     clip(shader);
     shader.uniforms.lrOpen=open;
     shader.vertexShader='uniform float lrOpen;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
       #include <begin_vertex>
       if(position.x<-.0516 && abs(position.z)<.0161 && position.y>.0537 && position.y<.1331){
         transformed.x-=.0039*smoothstep(0.,.22,lrOpen);
         transformed.z+=sign(position.z)*.0145*lrOpen;
       }`);
   };
 });
}

// Keep both wipers in the cab draw, rotating about their baked pivots.
function animateWipers(shell,angle){
 const mat=shell.material,clip=mat.onBeforeCompile;
 mat.customProgramCacheKey=()=>'fitting-'+shell.name;
 mat.onBeforeCompile=shader=>{
   clip(shader);
   shader.uniforms.fittingAngle=angle;
   shader.vertexShader='uniform float fittingAngle;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     vec3 mm=position*1000.;
     float x=abs(mm.x);
       if(mm.z>132.25 && ((x>29.6 && x<31.4 && mm.y>96. && mm.y<97.) ||
          (x>38.6 && x<40.4 && mm.y>108. && mm.y<118.5))){
         float c=cos(fittingAngle),s=sin(fittingAngle)*sign(mm.x);
         vec2 pin=vec2(.0305*sign(mm.x),.0965);
         transformed.xy=pin+mat2(c,s,-s,c)*(position.xy-pin);
       }
   `);
 };
}

// Reuse the two-axle solver. Carry the small extra spacing through the
// entire rake, so the next drawbar cannot eat up a previous extension.
export function sunsetFollowers(vehicles){
 const follow=vehicles.slice(1).map((o,i)=>followCoach(vehicles[i],o,i?localSpacing:cabSpacing,{length:i?.102:.14,height:.17}));
 return (path,distance,positions)=>{
   positions[0]=distance;
   for(let i=0;i<follow.length;i++){
     const d=positions[i];
     positions[i+1]=d-(i?localSpacing:cabSpacing)-follow[i](path,d);
   }
 };
}

// Pleats join corresponding corners on the two sprung end walls. Unlike
// a rotated box there is no ambiguous roll when the train reverses heading.
// All three bellows and their drawbars share one small dynamic vertex buffer.
function gangways(parent,units){
 const rgb=[],faces=[],vertices=[],frames=units.map(()=>new Matrix4());
 function tube(link,y,w,h,folds){
   for(let j=0;j<=folds;j++){
     const ridge=j%2?.002:0,shade=folds===1?.019:ridge?.093:.022;
     for(let c=0;c<4;c++){
       const x=(c===0||c===3?-1:1)*(w+ridge);
       const top=y+(c<2?-1:1)*(h+ridge);
       const a=vertices.length;
       vertices.push({link,x,y:top,t:j/folds});
       rgb.push(shade*.90,shade*.92,shade);
       if(j===folds)continue;
       const b=c===3?a-3:a+1;
       faces.push(a,a+4,b+4,a,b+4,b);
     }
   }
 }
 for(let i=0;i<units.length-1;i++){
   tube(i,.094,.016,.034,10);
   tube(i,.046,.0045,.0045,1);
 }
 const g=new BufferGeometry(),pos=new Float32BufferAttribute(vertices.length*3,3);
 pos.setUsage(DynamicDrawUsage);
 g.setAttribute('position',pos);
 g.setAttribute('color',new Float32BufferAttribute(rgb,3));
 g.setIndex(faces);
 const o=mesh(parent,g,new MeshBasicMaterial({vertexColors:true}));
 o.name='Sunset gangways';
 const a=new Vector3(),b=new Vector3();
 return ()=>{
   for(let i=0;i<units.length;i++){
     const {frame,body}=units[i];
     frame.updateMatrix();body.updateMatrix();
     frames[i].multiplyMatrices(frame.matrix,body.matrix);
   }
   for(let i=0;i<vertices.length;i++){
     const {link,x,y,t}=vertices[i];
     a.set(x,y,link?-.093:-.129).applyMatrix4(frames[link]);
     b.set(x,y,.093).applyMatrix4(frames[link+1]);
     a.lerp(b,t);
     pos.setXYZ(i,a.x,a.y,a.z);
   }
   pos.needsUpdate=true;
 };
}

function motorCar(parent,{bramble:tram,cab,trailer}){
 const open={value:0},wipers={value:0},wheel=wheelset(!!tram);
 const units=[chassis(parent,tram||cab,wheel,tram?'tram':'cab')];
 let signalAge=10,links,follow;
 if(!tram){
   for(let i=0;i<3;i++){
     const shell=i?trailer.clone():trailer;
     // Individual lamp relays share geometry, maps and shader programs.
     if(i)shell.traverse(o=>{if(o.isMesh)o.material=o.material.clone()});
     units.push(chassis(parent,shell,wheel,'trailer',i===2));
   }
   const k=kit(units[3].frame,true);
   for(const x of [-.036,.036])k.box(0xff2b18,x,.067,-.103,.009,.009,.002);
   k.finish(true).name='Local tail lights';
   links=gangways(parent,units);
   follow=sunsetFollowers(units.map(v=>v.frame));
 }
 const positions=new Float64Array(4),p=new Vector3(),cabin=carriage(!!tram);
 const springs=units.map(({body},i)=>suspension(body,!!tram,i));
 let bank=0;
 function run(path,distance,odometer,couple,release,dt=0,speed=0){
   path.pose(units[0].frame,distance,poweredBase);
   positions[0]=distance;
   follow?.(path,distance,positions);
   for(let i=0;i<units.length;i++){
     const {frame,axles}=units[i];
     const travel=odometer+(positions[i]-distance);
     for(const axle of axles)axle.rotation.x=travel/radius;
     const lean=springs[i](frame,travel,dt,speed);
     if(!i)bank=lean;
   }
   links?.();
 }
 function accents(time,night,glow,dt,speed,garden){
   if(!tram){
     signalAge+=dt;
     const sweep=signalAge%11;
     wipers.value=sweep<1.4?.41*(1-Math.cos(2*Math.PI*sweep/1.4)):0;
   }
   function point(frame,x,y,z,r){
     p.set(x,y,z).applyQuaternion(frame.quaternion).add(frame.position);
     glow(p.x,p.y,p.z,r);
   }
   const lead=units[0].frame;
   cabin.update(dt,speed,lead.rotation.x,bank);
   if(tram)cabin.garden(time,night,lead,point,garden);
   else if(open.value>0)point(units[3].frame,-.061,.088,0,.036*open.value);
   for(const side of [-1,1]){
     point(lead,side*(tram?.0312:.0355),tram?.068:.0655,tram?.134:.1336,.013);
     if(!tram)point(units[3].frame,.036*side,.067,-.104,.011+.006*night);
   }
 }
 return {name:tram?bramble:sunset,positions,vehicles:units.map(v=>v.frame),cabins:units.map(v=>v.body),open,
   receiver:units[tram?0:1].frame,door:tram?-.069:lastDoor,
   lamp:tram?new Vector3(0,.0785,.141):new Vector3(0,.158,.1315),
   run,accents,signal(){signalAge=0},
   installAnimations(){
     if(!tram){
       slidingDoors(units[3].body,open);
       animateWipers(cab.getObjectByName('SunsetCab'),wipers);
     }
     cabin.install(units);
   }};
}

function steam(parent,{engine,coachModel}){
 const drive=fitRunningGear(engine);
 parent.add(engine);
 driver(engine);
 const {car,wheels}=wagon(parent);
 const vehicles=[engine],cabins=[],axles=[],springs=[];
 if(coachModel){
   // The duplicate shares the coach shell, chassis, glazing and wheels.
   // The two bodies have their own suspension and assigned passengers.
   const first=passengerCoach(parent,coachModel,wheels);
   const second=first.coach.clone();
   parent.add(second);
   vehicles.push(first.coach,second);
   const twin=o=>second.children[first.coach.children.indexOf(o)];
   cabins.push(coachModel,twin(coachModel));
   axles.push(first.axles,first.axles.map(twin));
   for(const [i,cabin] of cabins.entries())springs.push(suspension(cabin,true,i+1));
   parent.add(car);
 }
 vehicles.push(car);
 axles.push(wheels);
 const positions=new Float64Array(vehicles.length);
 const bar=mesh(parent,new BoxGeometry(.009,.009,1),new MeshStandardMaterial({color:0x392b24}));
 const links=vehicles.slice(1).map((v,i)=>{
   const spacing=i?.255:hitch;
   const follow=followCoach(vehicles[i],v,spacing,{
     length:i?.105:.155,width:i?.064:.069,height:.171,frontWidth:.064,frontLength:.105
   });
   const link=i?bar.clone():bar;
   if(i)parent.add(link);
   return {follow,link,spacing};
 });
 return {name:emerald,positions,cabins,vehicles,receiver:car,loads:freight(car),
   lamp:engine.getObjectByName('Headlamp').position,door:coachModel?coachHitch:hitch,
   vent:engine.getObjectByName('Exhaust').position,pipe:engine.getObjectByName('Whistle').position,
   run(path,distance,odometer,couple,release,dt=0,speed=0){
     positions[0]=distance;
     path.pose(engine,distance,.086);
     drive(odometer,release);
     for(let i=0;i<links.length;i++){
       const {follow,link,spacing}=links[i],d=positions[i];
       positions[i+1]=d-spacing-follow(path,d);
       const travel=odometer+positions[i+1]-distance;
       springs[i]?.(vehicles[i+1],travel,dt,speed);
       for(const axle of axles[i])axle.rotation.x=travel/radius;
       couple(link,vehicles[i],i?.1075:.155,vehicles[i+1]);
     }
   }};
}

export function assembleTrain(models){
 const root=new Group();
 const stock=models.engine?steam(root,models):motorCar(root,models);
 root.name='Rolling stock';
 root.traverse(o=>{if(o.isMesh)o.frustumCulled=false});
 return {...stock,root};
}

// The three trailers and every axle share resources. Release each once
// when the whole train leaves the scene, including late loads after exit.
export function retireTrain(root){
 root.removeFromParent();
 const resources=new Set();
 root.traverse(o=>{
   if(!o.isMesh)return;
   if(o.isInstancedMesh)resources.add(o);
   resources.add(o.geometry);
   resources.add(o.material);
   if(o.material.map)resources.add(o.material.map);
 });
 for(const r of resources)r.dispose();
}
