import * as T from 'three';
import {kit,group} from './art.js';
import {hillsRoute} from './hills-route.js';
import {skyRoute,marshRoute} from './valley-route.js';
import {hitch,parked} from './route.js';
import {travel,throughMotion,speedFor} from './traction.js';

const pane={stencilWrite:true,stencilRef:128,stencilFunc:T.EqualStencilFunc};
const ease=T.MathUtils.smoothstep;
const hold=2.65;

// The platform is centred on the passenger door. Set the little huts behind the
// rail so the door and the car stay visible from the room.
export function halt(land,line){
 const wet=line===marshRoute,mill=line===hillsRoute;
 const seat=mill?line.berth:line.ridge+(wet?.19:2.77);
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
   box(oak,x,-.118,-.17,.029,.025,.285,0,-.57);
 }
 if(!mill){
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
 const stop=k.finish(true);
 stop.name='Far platform';
 Object.assign(stop.material,pane);
 // A single batched traveller with a yellow raincoat and a bright scarf.
 const rider=kit(base);
 rider.cyl(0xe95624,0,.045,0,.024,.051,.016);
 rider.cyl(0x27304b,0,.014,0,.015,.029);
 rider.cyl(0xffe095,0,.081,0,.019,.028);
 rider.cyl(0xf0b522,0,.098,0,.031,.008);
 rider.cyl(0xffda47,0,.106,0,.022,.016,.016);
 rider.box(0x20adac,.018,.061,.008,.063,.008,.012,-.22);
 const guest=rider.finish(true);
 guest.name='Alighting passenger';guest.visible=false;
 Object.assign(guest.material,pane);
 const glowPos=new T.Vector3(.125,.178,door+.031).applyQuaternion(base.quaternion).add(p);
 return {seat,animate(age,s,glow,coach){
   const arrival=ease(s,seat-1.75,seat-.16)*(1-ease(age,2,4));
   glow(glowPos.x,glowPos.y,glowPos.z,.065+.14*arrival);
   guest.visible=age>(coach?0:-.94)&&age<2.36;
   if(!guest.visible)return;
   const jump=ease(age,.08,.81),walk=ease(age,.81,2.32);
   const edge=coach?-.066:0;
   guest.position.set(age<0?seat-s:0,.056-.011*jump+(coach?.023:.12)*Math.sin(Math.PI*jump)+.009*Math.abs(Math.sin(21*walk)),
     edge*(1-jump)-.132*jump+(door+.01+.132)*walk);
   guest.rotation.z=.13*Math.sin(walk*21);
   guest.scale.setScalar((coach?ease(age,0,.28):ease(age,-.94,-.27))*(1-ease(age,1.95,2.36)));
 }};
}

// Reuse the integrated drive curve on both sides of a real station stop.
// No timer reset during the change from lap to return.
export function localService(path,origin,station,offset=hitch,platform=null){
 const end=path.length+parked;
 const range=station?path.room+station.seat+offset:end;
 const curve=throughMotion(range-origin,path.room+skyRoute.berth+hitch-origin);
 let arrival;
 return {
   at(t){
     const s=origin+curve(t);
     if(!station||s<range-1e-9)return s;
     if(arrival===undefined){
       arrival=t;
       platform?.(0);
     }
     return range+travel(t-arrival-hold,end-range,speedFor('return')*.5);
   },
   draw(t,distance,glow){
     if(!station)return;
     if(arrival!==undefined&&t>arrival)platform?.(t-arrival);
     const s=distance-path.room-offset;
     station.animate(arrival===undefined?(s-station.seat)/.33:t-arrival,s,glow,offset!==hitch);
   }
 };
}
