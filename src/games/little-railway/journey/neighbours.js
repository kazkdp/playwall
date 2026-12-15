import {distant} from './daylight.js';
import * as T from 'three';
import {group,kit} from './art.js';

const {sin,cos,PI}=Math;
const ease=T.MathUtils.smoothstep;
const ink=0x29203a,cedar=0x804030,cream=0xffefcc,brass=0xffb238;
function paint(parent){
 const k=kit(parent,true);
 k.oval=(color,x,y,z,a,b,c,angle=0,detail=0)=>
   k.add(new T.IcosahedronGeometry(1,detail).scale(a,b,c),color,x,y,z,angle);
 k.done=name=>{
   const o=k.finish(true);
   o.name=name;
   Object.assign(o.material,{stencilWrite:true,stencilRef:128,stencilFunc:T.EqualStencilFunc});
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
 const bird=paint(isle);
 bird.oval(ink,0,0,0,.04,.021,.023);
 bird.oval(cream,.009,-.009,.005,.028,.015,.021);
 bird.oval(ink,.029,.014,0,.021,.02,.019);
 bird.oval(brass,.051,.011,0,.016,.007,.008);
 for(const s of [-1,1]){
   bird.oval(ink,-.045,.006,s*.009,.029,.007,.006,-.24);
   bird.oval(0x38507a,-.009,.003,s*.021,.044,.011,.01,-.15);
 }
 const swallow=bird.done('Clothes peg swallow');
 const wings=paint(swallow);
 for(const s of [-1,1])wings.oval(ink,0,0,s*.048,.031,.007,.062);
 const sail=wings.done('Open wings'),flap=wingspan(sail);
 const world=v=>v.applyQuaternion(land.quaternion).add(land.position);
 const at=(x,y,z)=>world(new T.Vector3(x,y,z).add(isle.position));
 const chimney=at(-.159,.37,-.079),pane=at(-.091,.096,.081),keel=at(0,-.28,0);
 return (t,dt,glow,puff,dusk,moment)=>{
   const {call,visit}=moment;
   clock.value=t;
   const u=visit?(t+2)%53:0;
   // Hop from the right post, loop above the roof and land again.
   const v=ease(u,5,12),a=v*PI*2;
   swallow.position.set(.214-.49*sin(a*.5),.21+.28*sin(a*.5)+.044*sin(3*a),.15+.21*sin(a));
   const yaw=Math.atan2(-.21*cos(a),-.245*cos(a*.5));
   swallow.rotation.y=yaw+(-PI-yaw)*ease(u,12,12.7)-.71*(1-ease(u,4.5,5));
   sail.visible=u>5.2&&u<11.8;
   flap.value=.77*sin(t*19);
   hearth.value=call.kind==='home'?call.light??0:ease(dusk,.69,.84);
   glow(keel.x,keel.y,keel.z,.066);
   glow(pane.x,pane.y,pane.z,.174*hearth.value);
   if(visit&&Math.floor(t*1.3)!==Math.floor((t-dt)*1.3))puff(chimney,0,true);
 };
}

// A punt with a paper lamp, a reed hat and a firefly for a float.
// The float tugs the rod twice, then lifts out of the pond in a gold arc.
export function angler(land,water,reflect){
 const k=paint(land);
 k.add(new T.CylinderGeometry(.094,.062,.067,12).scale(3,1,.83),cedar,0,.021,0);
 k.add(new T.CylinderGeometry(.092,.095,.013,12).scale(3,1,.83),brass,0,.054,0);
 k.add(new T.CylinderGeometry(.085,.085,.007,12).scale(3,1,.83),ink,0,.062,0);
 for(const s of [-1,1]){
   k.box(0xb44d32,s*.214,.067,0,.129,.027,.072,s*.22);
   k.box(0xb66937,.035,.071,s*.052,.148,.022,.032);
 }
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
 const pole=paint(punt);
 pole.box(0xcc9149,-.153,0,0,.32,.005,.005);
 const rod=pole.done('Bamboo rod');
 rod.position.set(-.127,.148,0);
 const string=paint(land);
 string.box(0xfad577,0,.5,0,.0016,1,.0016);
 const line=string.done('Silk thread');
 const drop={age:10,x:0,z:0};
 const tip=new T.Vector3();
 return (t,dt,glow,visit)=>{
   punt.visible=reflection.visible=line.visible=visit;
   if(!visit)return;
   const u=(t+.54*sin(.61*t))%38;
   const tug=Math.exp(-55*(u-3)**2)+Math.exp(-48*(u-3.65)**2);
   const lift=ease(u,4,4.85)*(1-ease(u,5.3,6.9));
   const x=-1.48+.22*sin(t*.087),z=-6.86+.21*cos(t*.12);
   punt.position.set(x,water+.006*sin(1.7*t),z);
   punt.rotation.z=.028*sin(1.28*t);
   reflection.position.set(x,2*water-punt.position.y,z);
   reflection.rotation.z=-punt.rotation.z;
   rod.rotation.z=-.23+.17*tug-.59*lift;
   tip.set(-.313,0,0).applyQuaternion(rod.quaternion).add(rod.position)
     .applyQuaternion(punt.quaternion).add(punt.position);
   const y=water+.009+.128*lift-.009*tug;
   line.position.set(tip.x,y,z);
   line.scale.y=tip.y-y;
   glow(tip.x,y,z,.036+.041*lift);
   glow(x+.14,water+.19,z+.029,.121+.01*sin(3*t));
   for(let i=0;i<6;i++)glow(x+.14+.01*sin(i+t*3),water+.002,z+.095+.031*i,.039-.004*i);
   drop.age+=dt;
   if(drop.age>1.4&&(tug>.65||u>6.83&&u<7.08)){
     drop.x=tip.x;drop.z=z;drop.age=0;
   }
   return drop;
 };
}

// Shared articulated gait, with the feet swinging in opposite pairs.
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
 const ewe=sheep(-1.64,-5.32,.88,-.68,false);
 const lamb=sheep(-1.3,-5.22,.61,0,true);
 const stride=paws(lamb.pose,ink);
 const b=paint(flock);
 for(const s of [-1,1]){
   b.oval(0x135196,0,0,s*.021,.025,.006,.024);
   b.oval(0x4cf1ff,.003,.004,s*.018,.019,.005,.018);
 }
 const fly=b.done('Blue butterfly'),flap=wingspan(fly);
 return (t,gust,visit)=>{
   flock.visible=visit;
   if(!visit)return;
   // Settle beside the ewe between short runs.
   const u=t%32,run=ease(u,9,11)*(1-ease(u,18,20));
   const a=PI*2*ease(u,9,20),x=-1.28+.19*sin(a),z=-5.32-.155*cos(a);
   fly.visible=run>0;
   const hop=run*Math.max(0,sin(7*t))*ease(cos(a-.76),.28,.92);
   lamb.pose.position.set(x,ground(x,z)+.051*hop,z);
   lamb.pose.rotation.y=Math.atan2(-.155*sin(a),.19*cos(a));
   lamb.head.rotation.z=.18+.23*sin(2*t)+.28*hop;
   stride(run*.41*sin(7*t),run*cos(7*t));
   const f=a+.79;
   fly.position.set(-1.28+.20*sin(f),ground(x,z)+.19+.044*sin(3*t),-5.32-.182*cos(f));
   fly.scale.setScalar(run);
   fly.rotation.y=lamb.pose.rotation.y;
   flap.value=.5+.84*sin(15*t);
   ewe.head.rotation.z=-1.15+1.38*Math.max(gust,ease(sin(t*1.1),.38,.96));
   ewe.head.rotation.y=.34*sin(t*.9);
 };
}

// A fox crosses the snow below the viaduct, pauses, then watches the whale.
export function fox(land,ground){
 const pose=group(land);
 pose.scale.setScalar(.74);
 const ginger=0xb45232;
 const body=paint(pose);
 body.oval(ginger,0,.076,0,.081,.043,.037,.08,1);
 body.oval(cream,.043,.072,0,.032,.039,.038);
 body.done('Fox coat');
 const brush=paint(pose);
 brush.oval(0xd7481e,-.057,0,0,.079,.032,.036,0,1);
 brush.oval(cream,-.125,0,0,.039,.024,.023);
 const tail=brush.done('White tipped brush');
 tail.position.set(-.053,.073,0);
 const face=paint(pose);
 face.oval(ginger,.019,.013,0,.048,.047,.044,0,1);
 face.oval(cream,.047,0,0,.039,.024,.037);
 face.oval(ink,.081,.004,0,.01,.008,.01);
 for(const s of [-1,1]){
   face.cyl(ink,.013,.063,s*.023,.021,.056,.001,.14,4);
   face.cyl(ginger,.016,.056,s*.023,.022,.053,.001,.14,4);
   face.oval(ink,.047,.023,s*.029,.006,.007,.006);
 }
 const head=face.done('Star gazer');
 head.position.set(.048,.096,0);
 const stride=paws(pose,ginger);
 return (t,whale,visit)=>{
   pose.visible=visit;
   if(!visit)return;
   const u=t%46;
   const pass=ease(u,1,5)-ease(u,10,14);
   const turn=ease(u,7,9)-ease(u,15,17);
   const x=2.11-.71*pass,z=-4.91+.36*pass;
   const run=sin(PI*pass),beat=t*9;
   pose.position.set(x,ground(x,z)+run*.036*Math.abs(sin(beat)),z);
   pose.rotation.y=-2.66+PI*turn;
   stride(run*.69*cos(beat),-run*sin(beat));
   tail.rotation.z=.14+.26*run*sin(beat)+.09*sin(t*3);
   tail.rotation.y=.24*sin(t*2);
   head.rotation.z=.08*sin(t*2.3)+.62*pass*(1-ease(Math.abs(whale.x),1.6,4.8));
   head.rotation.y=.36*pass*cos(.6*t);
 };
}
