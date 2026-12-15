import {platformStaff} from './platform.js';
import {exchange,colours} from './service.js';
import {cottageX,cottageZ} from './neighbours.js';
import {distant} from './daylight.js';
import * as T from 'three';
import {kit,group} from './art.js';
import {hillsRoute,summitRoute} from './hills-route.js';
import {skyRoute,marshRoute} from './valley-route.js';
import {hitch,parked} from './route.js';
import {travel,throughMotion,speedFor} from './traction.js';

const pane={stencilWrite:true,stencilRef:128,stencilFunc:T.EqualStencilFunc};
const ease=T.MathUtils.smoothstep;
const hold=2.65;

// The platform is centred on the passenger door. Set the little huts behind the
// rail so the door and the car stay visible from the room.
export function halt(land,line){
 const wet=line===marshRoute,mill=line===hillsRoute,lake=line===summitRoute;
 const seat=lake?line.platform:mill?line.berth:line.ridge+(wet?.19:2.77);
 const p=line.at(seat),base=group(land);
 base.name='Passenger halt';
 base.position.copy(p);
 const dir=line.at(seat-.04).sub(line.at(seat+.04));
 base.rotation.z=Math.atan2(dir.y,dir.x);
 const k=kit(base),{box,cyl}=k;
 const roof=wet?0x196574:0xbd4033,oak=0x60313a,cream=0xffe6aa;
 const door=mill?-.30:-.27;
 box(oak,0,.009,-.227,.68,.052,.261);
 for(let j=0;j<13;j++)box(j%2?0xaa5738:0xdc8644,0,.039,-.108-j*.019,.68,.009,.018);
 box(cream,0,.044,-.105,.68,.008,.013);
 for(const x of [-.29,.29]){
   box(oak,x,-.048,-.143,.026,.031,.334);
   if(lake)cyl(oak,x,-.091,-.25,.019,.18,.019,0,6);
   else box(oak,x,-.118,-.17,.029,.025,.285,0,-.57);
 }
 if(!mill&&!lake){
   box(cream,0,.166,-.396,.39,.25,.228);
   box(oak,0,.137,door,.104,.19,.019);
   box(0x172037,0,.127,door+.011,.085,.167,.01);
   for(const s of [-1,1]){
     const x=.126*s;
     box(oak,x,.179,door,.108,.118,.023);
     box(0xffb335,x,.181,door+.015,.084,.096,.009);
     box(0xfff7b7,x,.185,door+.021,.073,.081,.005);
     box(oak,x,.18,door+.025,.009,.095,.006);
     box(oak,x,.18,door+.025,.092,.009,.006);
     box(roof,0,.326,-.38+s*.097,.501,.036,.256,0,s*.52);
     box(0xfeb258,0,.273,-.38+s*.208,.513,.014,.02);
     if(wet)cyl(oak,.263*s,-.126,-.237,.023,.26);
     else{
       cyl(roof,.24*s,-.084,-.268,.084,.163,.117);
       cyl(0xf9a039,.24*s,-.174,-.268,.026,.04);
     }
   }
   box(oak,0,.394,-.38,.525,.022,.032);
   box(oak,-.137,.399,-.45,.057,.127,.056);
 }
 const stop=distant(k.finish(true),(x,y,z)=>Math.abs(x)>.077&&Math.abs(x)<.174&&z>door+.01&&y>.121&&y<.24);
 stop.name='Far platform';
 Object.assign(stop.material,pane);
 // Warm rectangle across the platform while the door is open. Use the
 // same geometry as the boarding step, including under the winter haze.
 const spill={value:0};
 stop.material.customProgramCacheKey=()=>'platform-door';
 stop.material.onBeforeCompile=shader=>{
   shader.uniforms.lrDoor=spill;
   shader.vertexShader='varying vec2 lrBoards;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     lrBoards=position.xz;`);
   shader.fragmentShader='uniform float lrDoor; varying vec2 lrBoards;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
     float edge=abs(lrBoards.x)+.28*lrBoards.y;
     float pool=(1.-smoothstep(.006,.06,edge))*smoothstep(-.27,-.11,lrBoards.y);
     outgoingLight+=vec3(.48,.23,.052)*pool*lrDoor;
     #include <opaque_fragment>`);
 };
 const guest=traveller(base,'Alighting passenger');
 const friend=line===skyRoute?traveller(base,'Waiting at the halt'):null;
 const glowPos=new T.Vector3(lake?0:.125,.178,door+.031).applyQuaternion(base.quaternion).add(p);
 const staff=platformStaff(base,pane,wet?0x387c83:mill?0xae5237:lake?0xcb5838:0x344b65,wet||mill);
 let call;
 function book(next){
   call=next;
   guest.dress(call.profile);
   friend?.dress(call.companion);
 }
 return {base,seat,book,animate(age,s,glow){
   if(call)call.stationAge=age;
   staff(age,call,glow);
   if(call&&age>=0)call.age=age;
   spill.value=ease(age,0,.36)*(1-ease(age,2.04,2.46));
   const arrival=ease(s,seat-1.75,seat-.16)*(1-ease(age,2,4));
   glow(glowPos.x,glowPos.y,glowPos.z,.054+.092*arrival);
   if(call?.kind==='quiet')return;
   exchange(call,age);
   if(call?.kind==='home'){
     // Wait together until the rear coach has cleared the little path.
     const step=ease(age,.38,.94),cross=ease(age,.94,2.45);
     const path=(actor,t,x,z)=>{
       const a=ease(t,3.2,4.27),b=ease(t,4.27,7.11),c=ease(t,7.11,7.99);
       actor.walk(x+(-.32-x)*a-.46*b+(cottageX-.094+.78)*c,
         z+(-.194-z)*a-.31*b+(cottageZ+.06+.504)*c,
         1-ease(t,7.84,8.09),t,0);
     };
     if(age<3.2)guest.walk(-.14*cross,-.066-.092*step,ease(age,.37,.56),age,1-step);
     else path(guest,age,-.14,-.158);
     const t=age+.39;
     if(t<3.2)friend.walk(-.237,-.18,1,0,0);
     else path(friend,t,-.237,-.18);
     return;
   }
   // Reverse the same short platform walk when a passenger boards.
   age-=call?.delay??0;
   const board=call?.kind==='board';
   const u=board?1.73-age:age;
   const step=ease(u,.37,.95),walk=ease(u,.95,board?5.2:2.85);
   guest.walk(.074*Math.sin(Math.PI*walk),-.066-.082*step+(door+.145)*walk,
     ease(u,.37,.53)*(1-ease(walk,.89,1)),u,1-step);
 }};
}

// Coat, headwear and stature match the small ink figure in the window.
// Change the vertex palette only on booking. No new meshes per stop.
function traveller(base,name){
 const k=kit(base);
 k.cyl(0x262039,0,.022,0,.012,.042,.012,0,6);
 k.cyl(0xff0000,0,.049,0,.024,.044,.015,0,7);
 k.add(new T.IcosahedronGeometry(.017,1),0xf6b775,0,.086,0);
 k.cyl(0x352234,0,.096,0,.019,.014,.013,0,7);
 k.cyl(0x00ff00,0,.099,0,.028,.006,.028,0,8);
 k.cyl(0x00ff00,0,.106,0,.019,.013,.015,0,7);
 k.box(0xff0000,.011,.069,.009,.053,.009,.012,-.17);
 const actor=distant(k.finish(true));
 actor.name=name;actor.visible=false;
 Object.assign(actor.material,pane);
 const {position:p,color:c}=actor.geometry.attributes;
 const vertex=p.array.slice(),baked=c.array.slice();
 let size=1;
 return {dress(profile){
   actor.visible=false;
   if(!profile)return;
   size=profile.size;
   const dye=new T.Color(colours[profile.coat]);
   for(let i=0;i<c.count;i++){
     const j=3*i;
     const hat=baked[j+1]>0&&baked[j]===0;
     if(!hat&&baked[j+1]!==0)continue;
     const shade=hat?baked[j+1]:baked[j];
     c.setXYZ(i,dye.r*shade,dye.g*shade,dye.b*shade);
     if(hat){
       const width=[1,.56,.81,.01][profile.role];
       p.setXYZ(i,vertex[j]*width,.096+(vertex[j+1]-.096)*width,vertex[j+2]*width);
     }
   }
   c.needsUpdate=p.needsUpdate=true;
 },walk(x,z,amount,t,step){
   actor.visible=amount>.001;
   if(!actor.visible)return;
   const stride=Math.sin(t*13);
   actor.position.set(x,.054+step*.009+.004*Math.abs(stride),z);
   actor.rotation.z=.084*stride;
   actor.scale.setScalar(amount*size);
 }};
}

// Reuse the integrated drive curve on both sides of a real station stop.
// No timer reset during the change from lap to return.
export function localService(path,origin,station,offset=hitch,platform=null,launch=1.35){
 const end=path.length+parked;
 const range=station?path.room+station.seat+offset:end;
 const curve=throughMotion(range-origin,path.room+skyRoute.berth+hitch-origin,launch);
 let arrival;
 return {
   at(t){
     const s=origin+curve(t);
     if(!station||s<range-1e-9)return s;
     if(arrival===undefined){
       arrival=t;
       platform?.(0);
     }
     return range+travel(t-arrival-hold,end-range,speedFor('return')*.5,launch);
   },
   draw(t,distance,glow){
     if(!station)return;
     if(arrival!==undefined&&t>arrival)platform?.(t-arrival);
     const s=distance-path.room-offset;
     station.animate(arrival===undefined?(s-station.seat)/.33:t-arrival,s,glow,offset!==hitch);
   }
 };
}
