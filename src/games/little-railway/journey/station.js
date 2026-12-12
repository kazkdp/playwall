import * as T from 'three';
import {signs,contacts} from './finish.js';
import {kit,group} from './art.js';

const ease=(t,a=0,b=1)=>T.MathUtils.smoothstep(t,a,b);
const mix=T.MathUtils.lerp;
const oak=0x673828,cream=0xffe5a8,gold=0xfcb740,ink=0x251929;
export const dwell=3.55,platform=.17,hitch=.2975;

function depot(k,side){
 const x=side*.133,roof=side<0?0x1b786d:0xb03b29;
 const {box,cyl}=k;
 // Timber platform, cream edge stripe and a gabled booking hall.
 box(oak,side*.174,.027,.166,.213,.041,.292);
 for(let i=0;i<21;i++){
   const z=.027+i*.0139;
   box([0xb7784c,0xbf8454,0xaf7144,0xc38652,0xb47747][i%5],side*.174,.049,z,.216,.006,.01365);
   for(const x of [.077,.264])cyl(0x724634,side*x,.05205,z,.00115,.00015,.00115,0,6);
   for(let j=0;j<3;j++){
     const dx=.174+.056*Math.sin(13*i+4*j);
     box(j===0?0xd49764:0x9f623e,side*dx,.05204,z+.0036*(j-1),.036+.054*Math.abs(Math.cos(i+j)),.00006,.0004);
   }
 }
 box(cream,side*.275,.052,.166,.007,.001,.29);
 for(const y of [.017,.039])box(0xf8b44c,side*.174,y,.313,.207,.003,.003);
 box(cream,x,.105,.068,.124,.106,.084);
 for(const dx of [-.058,0,.058])box(oak,x+dx,.105,.111,.007,.11,.006);
 box(oak,x,.101,.113,.044,.097,.007);
 box(0x292126,x,.093,.118,.036,.082,.005);
 for(const s of [-1,1]){
   const u=x+s*.043;
   box(roof,u,.111,.116,.027,.042,.006);
   box(0xffc659,u,.111,.12,.021,.036,.003);
   box(oak,u,.111,.122,.003,.036,.002);
   box(oak,u,.111,.122,.023,.003,.002);
   box(roof,x+s*.035,.178,.072,.086,.01,.112,-s*.54);
   box(gold,x+s*.035,.177,.128,.087,.005,.005,-s*.54);
   for(let j=0;j<5;j++)box(roof,x+s*.035,.182,.027+j*.022,.087,.006,.004,-s*.54);
 }
 for(let j=0;j<9;j++)box(cream,x,.158+j*.004,.071,.122-j*.013,.004,.085);
 box(oak,x,.198,.073,.012,.012,.117);
 box(roof,x,.145,.127,.129,.006,.031);
 for(let i=0;i<13;i++)box(i%2?cream:roof,x+(i-6)*.01,.138,.142,.01,.012,.005);
 const dial=(r,c,z)=>k.add(new T.CylinderGeometry(r,r,.004,24),c,x,.17,z,0,Math.PI/2);
 dial(.021,oak,.131);dial(.018,gold,.135);dial(.015,cream,.138);
 box(ink,x,.176,.141,.002,.014,.002);
 box(ink,x+.004,.17,.141,.009,.002,.002);
 // Lantern, luggage and garden tubs.
 for(let j=0;j<12;j++){
   const t=j*Math.PI/6;
   box(oak,x+.012*Math.sin(t),.17+.012*Math.cos(t),.1408,.0012,.0026,.001,-t);
 }
 k.add(new T.SphereGeometry(.002,8,5),gold,x,.17,.142);
 const pole=side*.084;
 cyl(oak,pole,.109,.210,.003,.115);
 cyl(gold,pole,.167,.210,.009,.004);
 cyl(0xffeb9a,pole,.179,.210,.007,.022,.008,0,6);
 cyl(roof,pole,.196,.210,.012,.013,.002,0,6);
 cyl(gold,pole,.056,.21,.007,.009,.006);
 cyl(roof,pole,.064,.21,.006,.012,.004);
 for(const sign of [-1,1])box(oak,pole+sign*.007,.179,.21,.0014,.022,.002);
 for(let j=0;j<2;j++){
   const u=side*(.112+j*.035);
   box(j?0x387a72:0xb74123,u,.065,.269,.032,.026,.02);
   for(const s of [-1,1])box(gold,u+s*.009,.065,.269,.003,.027,.021);
   box(oak,u,.079,.269,.013,.005,.006);
 }
 for(let j=0;j<2;j++){
   const u=side*(.093+j*.06);
   cyl(0xb44529,u,.062,.163,.011,.02,.016);
   cyl(0xe99454,u,.071,.163,.017,.004);
   for(let i=0;i<7;i++){
     const a=i*2.4,dx=u+.011*Math.cos(a),z=.163+.01*Math.sin(a),y=.082+.004*Math.sin(i*3);
     k.add(new T.IcosahedronGeometry(.007),i%2?0x387540:0x6d9d44,dx,y-.005,z);
     for(let n=0;n<5;n++)k.add(new T.OctahedronGeometry(.0031),[0xf55054,0xffe899,0xfe9649][i%3],dx+.0034*Math.cos(n*1.257),y+.003,z+.0034*Math.sin(n*1.257));
     k.add(new T.OctahedronGeometry(.0025),0xffc32c,dx,y+.005,z);
   }
 }
}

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

export function stations(parent,car){
 const buildings=kit(parent);
 depot(buildings,-1);depot(buildings,1);buildings.finish();
 signs(parent);
 const shade=contacts(parent);
 const guests=Array.from({length:4},(_,i)=>traveller(parent,i));
 const barrier=group(car),panel=kit(barrier);
 for(let i=0;i<4;i++){
   const z=(i-1.5)*.043;
   panel.box(0x087053,.05,.015,z,.005,.03,.036);
   for(const y of [.004,.029])panel.box(gold,.053,y,z,.002,.002,.036);
 }
 panel.finish();barrier.position.y=.052;
 return function update(state,time,clock,remaining){
   const boarding=state.phase==='boarding',exit=state.phase==='unloading';
   const open=boarding||exit;
   barrier.scale.y=open?1-.98*(ease(time,0,.32)-ease(time,3.16,3.52)):1;
   const returning=state.phase==='return';
   state.aboard=0;
   guests.forEach(({body,arm,legs},i)=>{
     // A slot on the right of the carriage faces the inside of both platforms.
     const z=(i-1.5)*.043;
     const step=boarding?ease(time,.4+i*.41,1.69+i*.41):
       exit?1-ease(time,.39+i*.29,1.37+i*.29):state.phase==='lap'?1:0;
     const seated=step===1;
     if(seated)state.aboard++;
     const seat=ease(step,.72,1);
     const side=exit?1:-1;
     const walk=exit?T.MathUtils.clamp((time-1.37-i*.29)/1.29,0,1):
       returning?T.MathUtils.clamp((remaining-.12-(3-i)*.18)/.75,0,1):0;
     body.visible=walk<1;
     if(!body.visible)return;
     const stride=Math.sin(19*clock+i);
     const walking=step>0&&step<1||walk>0;
     const hop=walking?.003*Math.abs(stride):.0008*Math.sin(clock*3+i);
     body.position.set(.032,.052+hop,z);
     body.rotation.set(0,Math.PI/2,0);
     if(seated){
       body.position.applyQuaternion(car.quaternion).add(car.position);
       body.quaternion.premultiply(car.quaternion);
     }else{
       const lane=platform-side*z;
       // Curve around the flower pots before turning into the doorway.
       const aisle=ease(walk,0,.4),door=ease(walk,.62,1);
       body.position.x=side*(mix(.232,.328,step)-.033*aisle-.066*ease(walk,.31,.73));
       body.position.z=mix(mix(lane,.207,aisle),.107,door);
       body.rotation.y=Math.PI/2*(2*seat-ease(step,0,.24)
         -ease(walk,0,.24)+(exit?-1:1)*ease(walk,.62,.84));
     }
     if(walking)body.rotation.z=.09*stride;
     body.scale.set(1-.12*seat,1+.08*seat,1);
     legs[0].rotation.x=walking?.48*stride:0;
     legs[1].rotation.x=-legs[0].rotation.x;
     const wave=!walking;
     arm.rotation.z=wave?2.58+.49*Math.sin(10*clock+i*2):.24;
   });
   shade(guests);
 };
}
