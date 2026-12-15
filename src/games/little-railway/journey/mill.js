import {distant} from './daylight.js';
import {millStop} from './hills-route.js';
import * as T from 'three';
import {kit,group} from './art.js';

const {sin,cos,PI}=Math;
const timber=0x70352b,walnut=0x482836,cream=0xffe7b6,brick=0xd54527,amber=0xffb341;
const blue=0x237b83,glass=0x224159;

// The mill and its sails have separate pivots from the remote bakehouse.
export function bakery(land){
 const k=kit(land,true),{box,cyl,add}=k;
 const x=.657,z=-3.165;
 // Limewash over a slightly splayed stone tower, with a copper cap.
 cyl(cream,x,.472,z,.214,.57,.132,0,24);
 for(const [h,r,b,c] of [[.224,.221,.064,0xaf7251],[.273,.213,.012,timber],
   [.527,.18,.026,timber],[.548,.223,.016,0xcd8857],[.71,.164,.018,walnut],
   [.742,.188,.029,timber],[.768,.188,.011,amber]]){
   cyl(c,x,h,z,r,b,r,0,20);
 }
 for(let j=0;j<6;j++){
   const r=.188-j*.028;
   cyl(j%2?0xd94b2f:0xc53329,x,.78+j*.023,z,r,.026,r-.033,0,20);
 }
 cyl(amber,x,.934,z,.017,.079,.006);
 add(new T.SphereGeometry(.018,8,5),amber,x,.961,z);
 box(blue,x+.039,.95,z,.089,.034,.009,.07);
 // Balcony balustrade and the eight shuttered tower windows.
 for(let i=0;i<24;i++){
   const a=i*PI/12;
   box(timber,x+.213*sin(a),.584,z+.213*cos(a),.009,.071,.009);
   box(0xcb7142,x+.213*sin(a),.62,z+.213*cos(a),.058,.009,.012,0,0,a);
   if(i%3)continue;
   const window=(u,y,r,w,h,d,c)=>box(c,x+sin(a)*r+cos(a)*u,y,z+cos(a)*r-sin(a)*u,w,h,d,0,0,a);
   window(0,.425,.182,.064,.104,.022,timber);
   window(0,.429,.195,.048,.084,.007,glass);
   window(0,.433,.199,.05,.007,.006,cream);
   window(0,.43,.2,.004,.085,.005,cream);
   window(0,.373,.199,.086,.009,.028,cream);
   for(const sign of [-1,1])window(sign*.046,.426,.191,.027,.096,.009,blue);
 }
 const sails=group(land);sails.position.set(x,.712,z+.263);
 const s=kit(sails);
 s.add(new T.CylinderGeometry(.024,.024,.17,12).rotateX(PI/2),walnut,0,0,-.057);
 s.add(new T.CylinderGeometry(.045,.04,.062,12).rotateX(PI/2),brick,0,0,.011);
 s.add(new T.SphereGeometry(.027,10,6),amber,0,0,.044);
 for(let i=0;i<4;i++){
   const a=i*PI/2;
   const slat=(c,u,v,w,h,d,depth=0)=>s.box(c,u*cos(a)-v*sin(a),v*cos(a)+u*sin(a),depth,w,h,d,a);
   slat(timber,0,.194,.016,.371,.021);
   slat(amber,0,.079,.019,.012,.022);
   // Cloth between the ribs billows out a little at its free edge.
   for(let j=0;j<7;j++){
     const r=.121+.037*j,w=.054+.006*j;
     slat(j===5?0xb82d27:0xfff4ce,w*.5+.004,r,w,.038,.007,.005);
     slat(0xab6033,w*.5,r+.019,w+.019,.004,.008,.011);
   }
   slat(timber,.079,.233,.006,.268,.01,.009);
   slat(brick,0,.371,.02,.021,.022);
 }
 distant(s.finish(true)).name='Linen sails';

 buildBakery(land);
 distant(k.finish(true)).name='Windmill';
 return sails;
}

function buildBakery(land){
 const k=kit(land,true),{box,cyl,add}=k;
 // The bakery is cantilevered off the far side of the viaduct.
 box(0x733535,.02,.117,-2.595,.711,.071,.704);
 box(cream,.02,.157,-2.595,.726,.019,.71);
 for(const x of [-.21,.24]){
   box(timber,x,-.22,-2.632,.077,.75,.072);
   box(timber,x,-.082,-2.36,.058,.69,.057,0,.88);
 }

 const bx=.025,bz=-2.645;
 box(cream,bx,.282,bz,.502,.262,.315);
 for(let j=0;j<12;j++){
   box(0xffdfad,bx,.411+.01*j,bz,.498,.011,.311-j*.026);
 }
 for(const sign of [-1,1]){
   box(0x87302b,bx,.465,bz+sign*.096,.592,.023,.246,0,.59*sign);
   for(let j=0;j<8;j++){
     box(j%2?0xc34123:0xe95c31,bx,.54-j*.017,bz+sign*(.011+j*.025),.59,.014,.036,0,.52*sign);
   }
   for(let j=0;j<4;j++)box(timber,bx+sign*.245,.29,bz-.136+.091*j,.018,.247,.015);
 }
 box(0xff9a47,bx,.549,bz,.6,.015,.028);
 box(0xb04e30,-.135,.546,-2.69,.059,.212,.057);
 box(cream,-.135,.641,-2.69,.076,.021,.072);
 box(timber,-.135,.656,-2.69,.069,.012,.064);
 for(const dx of [-.24,-.073,.059,.24])box(timber,bx+dx,.283,-2.483,.016,.261,.016);
 for(const y of [.195,.379])box(timber,bx,y,-2.483,.503,.013,.019);
 box(blue,bx,.257,-2.468,.107,.197,.022);
 box(0x174554,bx,.253,-2.451,.076,.156,.012);
 cyl(amber,bx+.031,.25,-2.44,.006,.011);
 for(const side of [-1,1]){
   const u=bx+side*.156;
   box(walnut,u,.29,-2.47,.123,.124,.019);
   box(0xffb347,u,.295,-2.459,.101,.099,.006);
   box(cream,u,.301,-2.451,.11,.007,.009);
   for(const i of [-1,1])box(timber,u+i*.017,.297,-2.451,.006,.1,.009);
   box(0xbb4e26,u,.233,-2.446,.13,.038,.047);
   for(let j=0;j<9;j++){
     add(new T.IcosahedronGeometry(.016),j%3?0x35613b:0xffb836,u+.014*(j-4),.259+.006*sin(j*7),-2.436);
   }
 }
 for(let i=0;i<17;i++){
   const u=bx+(i-8)*.031,c=i%2?cream:blue;
   box(c,u,.377,-2.429,.031,.011,.131,0,.216);
   box(c,u,.348,-2.366,.031,.031,.008);
   add(new T.CylinderGeometry(.015,.015,.008,10).rotateX(PI/2),c,u,.336,-2.366);
 }
 // Round flour sign, wheat ears, tied sacks and doorstep.
 box(timber,bx,.193,-2.396,.147,.021,.143);
 box(0xcc8552,bx,.178,-2.306,.161,.017,.041);
 for(const [r,c,d] of [[.057,timber,0],[.052,amber,.009],[.046,blue,.014]]){
   add(new T.CylinderGeometry(r,r,.011,24).rotateX(PI/2),c,bx,.471,-2.474+d);
 }
 box(cream,bx,.466,-2.45,.004,.064,.006);
 for(let j=0;j<4;j++)for(const sign of [-1,1]){
   add(new T.OctahedronGeometry(1).scale(.006,.014,.004),cream,bx+.01*sign,.453+j*.012,-2.449,sign*.72);
 }
 for(let j=0;j<4;j++){
   const u=.208+.042*j,d=-2.351-.016*(j%2);
   add(new T.SphereGeometry(1,8,6).scale(.032,.051,.029),0xf2c781,u,.201,d);
   cyl(timber,u,.242,d,.016,.006);
   cyl(cream,u,.252,d,.008,.015,.019);
 }
 const shop=k.finish(true);
 shop.geometry.translate(millStop.x-.011,millStop.y-.18,millStop.z+2.15);
 shop.name='Honeywind Bakery';
 distant(shop,(x,y,z)=>Math.abs(z-millStop.z+.309)<.004&&Math.abs(y-millStop.y-.115)<.053);
}
