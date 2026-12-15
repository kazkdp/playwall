import {MathUtils,Vector3,IcosahedronGeometry} from 'three';
import {kit} from './art.js';
import {distant} from './daylight.js';

const {smoothstep:ease,lerp}=MathUtils;

// The stationmaster walks from the waiting room to the open end of
// the platform. The hand and its signal lamp turn on the same shoulder.
export function platformStaff(base,pane,coat,mailStop){
 const k=kit(base,true),cap=0x233349,gold=0xffbf54;
 for(const side of [-1,1])k.box(cap,side*.009,.022,0,.013,.044,.017);
 k.cyl(coat,0,.05,0,.022,.045,.016,0,7);
 k.add(new IcosahedronGeometry(.016,1),0xffb174,0,.085,0);
 k.cyl(cap,0,.101,0,.021,.015,.018,0,8);
 k.cyl(gold,0,.096,0,.021,.003,.021,0,8);
 k.box(cap,0,.095,.014,.036,.004,.021);
 k.box(coat,-.022,.056,0,.012,.036,.013,-.27);
 const fixed=k.finish(true),arm=kit(fixed,true);
 arm.box(coat,.018,0,0,.043,.012,.014);
 arm.box(gold,.041,0,0,.012,.012,.012);
 arm.box(cap,.054,0,0,.02,.036,.019);
 arm.box(0xffdc81,.054,0,.005,.022,.022,.018);
 const lamp=distant(arm.finish(true),(x,y,z)=>x>.042&&Math.abs(y)<.012&&z>.01);
 lamp.position.set(.015,.065,0);
 fixed.name='Stationmaster';fixed.visible=false;
 distant(fixed);
 for(const obj of [fixed,lamp])Object.assign(obj.material,pane);
 const wick=new Vector3();
 let parcel;
 if(mailStop){
   const post=kit(base,true);
   post.box(0xc43926,0,0,0,.048,.036,.034);
   post.box(0xffcd61,0,0,0,.006,.037,.035);
   post.box(0xffcd61,0,0,0,.049,.005,.035);
   parcel=distant(post.finish(true));
   parcel.name='Red parcel';parcel.visible=false;
   Object.assign(parcel.material,pane);
 }
 return (age,call,glow)=>{
   const send=call?.mail==='send',receive=call?.mail==='receive';
   const enter=ease(age,-5.6,-2.2),retire=ease(age,3.73,6.84);
   const walk=enter-retire,approach=ease(age,-1.82,-.36)*(1-ease(age,1.67,2.9));
   const active=send||receive||call?.waved||call?.kind!=='quiet';
   const visible=active?ease(age,-5.6,-5.07)*(1-ease(age,6.16,6.84)):0;
   fixed.visible=visible>0;
   const resting=call?.mail==='shelf'||receive&&age>=5.64;
   if(parcel)parcel.visible=resting||receive&&age>=1.13||send&&visible>0&&age<=1.62;
   if(parcel&&resting){
     parcel.position.set(.096,.062,-.238);parcel.scale.setScalar(1);
   }
   if(!fixed.visible)return;
   const moving=4*walk*(1-walk)+4*approach*(1-approach);
   const stride=Math.sin(age*11);
   const handoff=(send||receive)?approach:0;
   fixed.position.set(.215*walk-.158*handoff,.044+.004*moving*Math.abs(stride),-.27+.114*walk+.042*handoff);
   fixed.scale.setScalar(visible);
   fixed.rotation.z=.063*stride*moving;
   const lift=ease(age,1.84,2.32)*(1-ease(age,3.23,3.81));
   const late=age-(call?.reply??-10);
   const answer=ease(late,0,.24)*(1-ease(late,.91,1.3));
   const reply=call?.waved?.35*Math.sin(age*9)*lift:0;
   lamp.rotation.z=-1.1+2.27*Math.max(lift,answer)+reply;
   wick.set(.054,0,.017).applyQuaternion(lamp.quaternion).add(lamp.position)
     .multiplyScalar(visible).applyQuaternion(fixed.quaternion).add(fixed.position)
     .applyQuaternion(base.quaternion).add(base.position);
   glow(wick.x,wick.y,wick.z,(.039+.046*lift)*visible);
   if(!parcel?.visible||resting)return;
   const pass=send?ease(age,1.07,1.62):1-ease(age,1.13,1.64);
   const put=receive?ease(age,5,5.64):0;
   parcel.position.copy(fixed.position);
   parcel.position.x=lerp(parcel.position.x-.029-.027*pass,.096,put);
   parcel.position.y=lerp(parcel.position.y+.052,.062,put);
   parcel.position.z=lerp(parcel.position.z+.02+.048*pass,-.238,put);
   parcel.scale.setScalar(visible*(1-ease(pass,.75,1)));
 };
}
