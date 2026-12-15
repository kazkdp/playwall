import {TorusGeometry,Vector3} from 'three';
import {group,kit} from './art.js';
import {followCoach} from './coach.js';
import {hitch,coachHitch} from './route.js';

export const emerald='Emerald Express',sunset='Sunset Local',bramble='Bramble';
const lastDoor=coachHitch+.255;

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

function chassis(parent,body,wheels,kind,tail=false){
 const lead=kind!=='trailer',tram=kind==='tram';
 const frame=group(parent),k=kit(frame);
 // Retain cream highlights in the wall environment. The unlit window
 // layer keeps the original warm atlas values.
 const shell=body.getObjectByName(tram?'Bramble':lead?'SunsetCab':'SunsetTrailer');
 if(!shell.material.userData.enamel){
   shell.material.color.multiplyScalar(tram?.71:.68);
   shell.material.roughness=.74;
   shell.material.userData.enamel=true;
 }
 frame.name=tram?'Garden tram':lead?'Local cab':tail?'Local rear':'Local coach';
 frame.add(body);
 const half=lead?.138:.098,span=lead?.043:.0575,end=lead?.155:.1075;
 const enamel=tram?0x276057:0x643630,metal=tram?0xbd8241:0x9e9280;
 k.box(0x252430,0,.045,0,.104,.010,half*2);
 for(const side of [-1,1]){
   k.box(enamel,0,.043,side*half,lead?.095:.101,.014,.01);
   if(lead){
     // Enamel valance, brass bolts, black air lines and a steel jaw.
     k.box(metal,0,.048,side*(half+.005),.095,.002,.0015);
     k.box(0x251f27,0,.039,side*.15,.021,.012,.01);
     k.box(0x927867,0,.043,side*.151,.017,.003,.009);
     k.box(0x181722,0,.038,side*.155,.011,.005,.001);
     for(const s of [-1,1]){
       k.box(enamel,s*.047,.043,side*(half-.002),.012,.014,.011,0,0,-side*s*.42);
       k.box(0x463d39,s*.032,.04,side*.144,.012,.01,.006);
       k.box(metal,s*.032,.04,side*.147,.006,.005,.001);
       k.add(new TorusGeometry(.009,.00155,4,9,Math.PI),0x28232b,
         s*.024,.037,side*.145,Math.PI);
       k.box(metal,s*.042,.042,side*.144,.002,.003,.002);
     }
   }
   k.box(0x332934,0,.046,side*(half+end)/2,.018,.011,end-half);
   k.box(metal,side*.052,.046,0,.002,.003,half*1.94);
   k.box(0x453b39,side*.035,.031,0,.014,.021,span*1.03);
   for(const z of [-span,span]){
     k.box(0x383238,side*.048,.032,z,.006,.021,.015);
     k.cyl(metal,side*.052,.023,z,.004,.004,.004,Math.PI/2,8);
   }
   if(lead){
     k.box(0x383238,side*.034,.03,-.098,.024,.021,.039);
     k.box(metal,side*.039,.034,.087,.026,.005,.042);
   }
   if(tail){
     k.box(0x342431,side*.036,.067,-.099,.012,.012,.007);
   }
 }
 k.finish();
 const axles=wheels.map(w=>{
   const copy=w.clone();
   copy.position.z=Math.sign(w.position.z)*span;
   frame.add(copy);
   return copy;
 });
 frame.traverse(o=>{if(o.isMesh)o.frustumCulled=false});
 return {frame,body,axles};
}

// The rail clip runs before this hook. Move only vertices belonging to the
// two door leaves and their inset glass. All three coaches share geometry.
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

// The exported bell and wipers are baked into the shell. Rotate those
// islands around their actual pivots, keeping both in the base draw.
function animateFitting(shell,angle,tram){
 const mat=shell.material,clip=mat.onBeforeCompile;
 mat.customProgramCacheKey=()=>'fitting-'+shell.name;
 mat.onBeforeCompile=shader=>{
   clip(shader);
   shader.uniforms.fittingAngle=angle;
   shader.vertexShader='uniform float fittingAngle;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     vec3 mm=position*1000.;
     ${tram?`
       if(abs(mm.x)<7. && abs(mm.z-58.)<7. && mm.y>153. && mm.y<165.9){
         float c=cos(fittingAngle),s=sin(fittingAngle);
         vec2 pin=vec2(.1657,.058);
         transformed.yz=pin+mat2(c,s,-s,c)*(position.yz-pin);
       }`:`
       float x=abs(mm.x);
       if(mm.z>132.25 && ((x>29.6 && x<31.4 && mm.y>96. && mm.y<97.) ||
          (x>38.6 && x<40.4 && mm.y>108. && mm.y<118.5))){
         float c=cos(fittingAngle),s=sin(fittingAngle)*sign(mm.x);
         vec2 pin=vec2(.0305*sign(mm.x),.0965);
         transformed.xy=pin+mat2(c,s,-s,c)*(position.xy-pin);
       }`}
   `);
 };
}

// Reuse the two-axle solver. Carry the small extra spacing through the
// entire rake, so the next drawbar cannot eat up a previous extension.
export function sunsetFollowers(vehicles){
 const follow=vehicles.slice(1).map((o,i)=>followCoach(vehicles[i],o,i?.255:hitch,i?.102:.14,.17));
 return (path,distance,positions)=>{
   positions[0]=distance;
   for(let i=0;i<follow.length;i++){
     const d=positions[i];
     positions[i+1]=d-(i?.255:hitch)-follow[i](path,d);
   }
 };
}

// One flexible vestibule per coupling. The folds and drawbar share the
// same geometry and draw call, stretching between the two end doors.
function gangways(parent){
 const k=kit(parent);
 k.box(0x242632,0,0,0,.033,.071,1);
 k.box(0x302930,0,-.048,0,.009,.009,1);
 for(let i=-3;i<=3;i++)k.box(0x554f52,0,0,i*.122,.038,.076,.045);
 const first=k.finish();
 first.name='Sunset gangway';
 const links=[first,first.clone(),first.clone()];
 parent.add(links[1],links[2]);
 return links;
}

export function alternates(parent,models,wheels){
 const sets={},open={value:0},bell={value:0},wipers={value:0};
 let signalAge=10;
 if(models?.bramble){
   const tram=chassis(parent,models.bramble,wheels,'tram');
   sets[bramble]={units:[tram],links:[],lamp:new Vector3(0,.0795,.1404),door:-.069};
 }
 if(models?.cab&&models?.trailer){
   const units=[chassis(parent,models.cab,wheels,'cab')];
   for(let i=0;i<3;i++){
     const shell=i?models.trailer.clone():models.trailer;
     if(i===2)shell.traverse(o=>{if(o.isMesh)o.material=o.material.clone()});
     units.push(chassis(parent,shell,wheels,'trailer',i===2));
   }
   const rear=units.at(-1);
   const k=kit(rear.frame,true);
   k.box(0x231825,-.05358,.0935,0,.0001,.079,.032);
   for(const x of [-.036,.036])k.box(0xff2b18,x,.067,-.103,.009,.009,.002);
   k.finish(true).name='Local tail lights';
   const links=gangways(parent);
   sets[sunset]={units,links,follow:sunsetFollowers(units.map(v=>v.frame)),lamp:new Vector3(0,.158,.1315),door:lastDoor};
 }
 const vehicles=Object.values(sets).flatMap(s=>s.units.map(u=>u.frame));
 const positions=new Float64Array(4),p=new Vector3();
 let active;
 function select(name){
   active=sets[name];
   open.value=0;signalAge=10;
   for(const s of Object.values(sets)){
     for(const u of s.units)u.frame.visible=s===active;
     for(const bar of s.links)bar.visible=s===active;
   }
   return active;
 }
 function run(path,distance,odometer,couple,motion){
   const {units,links,follow}=active;
   path.pose(units[0].frame,distance,.086);
   positions[0]=distance;
   follow?.(path,distance,positions);
   for(let i=0;i<units.length;i++){
     const {frame,body,axles}=units[i];
     const travel=odometer+(positions[i]-distance);
     for(const axle of axles)axle.rotation.x=travel/.021;
     // Slight spring travel above the chassis. Wheels stay on the rail.
     body.rotation.z=motion*(follow?.006:.014)*Math.sin(19*travel);
     body.position.y=.00055*motion*Math.sin(47*travel);
     if(i)couple(links[i-1],units[i-1].frame,i===1?.132:.096,frame,.096,.094,.025);
   }
 }
 function accents(time,night,glow,dt){
   const tram=!active.follow;
   signalAge+=dt;
   if(tram){
     bell.value=.62*Math.sin(18*signalAge)*Math.exp(-signalAge*2.1)+.065*Math.sin(5*time);
     // A little spray of pollen escapes with each ring.
     for(let i=0;i<9;i++){
       const u=(signalAge-i*.058)/1.27;
       if(u>0&&u<1)point(active.units[0].frame,.065*u*Math.sin(7*i+u*3),.164+.099*u,.058-.23*u,.011*Math.sin(u*Math.PI));
     }
   }else{
     const sweep=signalAge%11;
     wipers.value=sweep<1.4?.41*(1-Math.cos(2*Math.PI*sweep/1.4)):0;
   }
   function point(frame,x,y,z,r){
     p.set(x,y,z).applyQuaternion(frame.quaternion).add(frame.position);
     glow(p.x,p.y,p.z,r);
   }
   const lead=active.units[0].frame;
   for(const side of [-1,1]){
     point(lead,side*(tram?.0305:.0355),tram?.0685:.0655,.136,.013);
     if(tram){
       for(const z of [-.121,.121])point(lead,.055*side,.125,z,.017+.008*night+.002*Math.sin(time*4+side));
     }else{
       point(active.units[3].frame,.036*side,.067,-.104,.011+.006*night);
     }
   }
 }
 return {sets,vehicles,select,run,accents,open,
   signal(){signalAge=0},
   installAnimations(){
     if(sets[sunset]){
       slidingDoors(sets[sunset].units[3].body,open);
       animateFitting(models.cab.getObjectByName('SunsetCab'),wipers,false);
     }
     if(sets[bramble])animateFitting(models.bramble.getObjectByName('Bramble'),bell,true);
   }};
}
