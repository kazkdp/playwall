// Source geometry for the Blender alignment guides only.
import * as T from 'three';
import {kit,group} from '../journey/art.js';
import {charms,islandAnchor} from '../journey/sky.js';
import {skyRoute,stationRise,extension} from '../journey/valley-route.js';
const berthZ=skyRoute.at(skyRoute.berth).z+extension;

const brass=0xffbc58,teal=0x21535a,wood=0x643534;
function beam(k,a,b,r,color,end=r){
 const u=new T.Vector3(...a),v=new T.Vector3(...b),vec=v.clone().sub(u);
 const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),vec.clone().normalize());
 const g=new T.CylinderGeometry(end,r,vec.length(),6).applyQuaternion(q);
 k.add(g,color,...u.lerp(v,.5).toArray());
}
function pendant(k,x,y,z,r){
 k.cyl(0xffda76,x,y,z,r,2.04*r,r*.87,0,8);
 k.cyl(teal,x,y+1.33*r,z,1.39*r,.73*r,.42*r,0,8);
 k.cyl(brass,x,y-r,z,1.12*r,.32*r,1.12*r,0,8);
 k.cyl(wood,x,y-1.62*r,z,.16*r,r,.19*r,0,5);
}

export function island(parent){
 const anchor=islandAnchor(parent);
 const k=kit(anchor);
 let seed=821;
 const rand=()=>((seed=seed*16807%2147483647)/2147483647);
 const leafy=[0x1c3c4b,0x286256,0x729237,0xe8a53e,0xffce59];
 const rings=[
   [.02,-.48,0x312338],[.28,-.37,0x544053],[.69,-.24,0x6e4a4c],
   [.94,-.14,0xb57247],[1,-.069,0x4f6239],[.98,-.045,0x93a348],[.001,-.045,0x97a548]
 ];
 const vs=[],cs=[];
 let last;
 for(const [r,h,tint] of rings){
   const points=[];
   for(let i=0;i<40;i++){
     const a=i*Math.PI/20,rad=r*(.98+.027*Math.cos(5*a)+.024*Math.sin(a*11));
     points.push([-.028+.48*Math.cos(a)*rad,h+(h<-.08?.045*rand():0),-.051+.395*Math.sin(a)*rad]);
   }
   if(last)for(let i=0;i<40;i++){
     const j=(i+1)%40;
     const shade=.71+.28*rand()-.17*Math.cos(i*Math.PI/20);
     const c=new T.Color(tint).multiplyScalar(shade);
     for(const p of [last[i],points[i],points[j],last[i],points[j],last[j]]){
       vs.push(...p);cs.push(c.r,c.g,c.b);
     }
   }
   last=points;
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(vs,3));g.computeVertexNormals();
 k.add(g,0xffffff,0,0,0,0,0,0,cs);
 // A warm rim and trailing roots wrapping the shadowed underside.
 for(let i=0;i<36;i++){
   const a=i*Math.PI/18,x=Math.cos(a),z=Math.sin(a);
   beam(k,[-.028+x*.439,-.126,z*.361-.051],[x*.121,-.358,z*.09-.051],.017,wood,.004);
   const l=.05+rand()**2*.218;
   for(let j=0;j<6;j++){
     const leaf=new T.OctahedronGeometry(1).scale(.013,.023,.008);
     k.add(leaf,leafy[3-Math.floor(j*.49)],-.028+x*.47+.01*Math.cos(j*3),-.06-j*l/6,z*.387-.05,.52*Math.sin(j*3),0,-a);
   }
 }
 k.cyl(brass,-.028,-.395,-.051,.102,.015,.111,0,20);
 k.add(new T.OctahedronGeometry(1).scale(.046,.097,.046),0xffb443,-.028,-.476,-.051);
 // A wind-shaped crown on the far side, sheltering the little ticket office.
 const base=[-.178,-.043,-.256],fork=[-.21,.207,-.275];
 beam(k,base,fork,.064,wood,.042);
 for(let i=0;i<8;i++){
   const a=i*2.4;
   beam(k,base,[-.18+.147*Math.cos(a),-.037,-.26+.093*Math.sin(a)],.038,wood,.006);
   const b=[-.19+.171*Math.cos(a),.256+.059*rand(),-.29+.094*Math.sin(a)];
   const elbow=[(fork[0]+b[0])*.5,.226+rand()*.06,b[2]];
   beam(k,fork,elbow,.026,wood,.017);beam(k,elbow,b,.018,wood,.009);
   for(let j=0;j<7;j++){
     const s=.045+rand()*.035;
     const x=b[0]+.075*Math.cos(j*2.4),y=b[1]+j*.012,z=b[2]+.066*Math.sin(j*2.4);
     k.add(new T.SphereGeometry(1,8,5).scale(s*1.34,s*.79,s),
       leafy[Math.min(4,Math.floor(j*.57+rand()))],x,y,z,rand()*.35);
     // Dappled tips break up the silhouette, all in the same static mesh.
     for(let m=0;m<6;m++){
       const theta=m*2.4+j;
       k.add(new T.IcosahedronGeometry(.013+rand()*.013),
         leafy[Math.min(4,Math.floor(j*.52+rand()*1.6))],
         x+s*1.12*Math.sin(theta),y+s*(rand()-.26),z+s*Math.cos(theta));
     }
   }
 }
 for(const [x,y,z] of charms){
   beam(k,[x,y,z],[x,.304,z],.0016,wood);
   pendant(k,x,y,z,.014);
 }
 for(let i=0;i<56;i++){
   const x=rand()*.62-.36,z=-.14-rand()*.28;
   if(x>.061&&z>-.36)continue;
   k.add(new T.IcosahedronGeometry(.025+rand()*.016),leafy[1+i%3],x,-.023,z);
   if(i%2)k.add(new T.OctahedronGeometry(.008),i%3?0xffdb68:0xff927a,x,.014,z);
 }
 // Wrap rootlets into the underside and connect the island beacon to its socket.
 for(let j=0;j<6;j++){
   const t=j*1.047;
   beam(k,[-.028+.105*Math.sin(t),-.392,-.051+.105*Math.cos(t)],[-.028,-.478,-.051],.006,brass,.002);
 }
 const body=k.finish(true);
 body.name='Windroot • island study';
 return body;
}

const oak=0x673828,cream=0xffe5a8,gold=0xfcb740,ink=0x251929;
export function ticketOffice(world){
 const parent=group(world);
 parent.position.set(0,stationRise,-extension);
 const hall=group(parent),building=kit(hall);
 hall.position.set(.038,-.012,berthZ-.42);
 depot(building,1);
 building.finish(true).name='LR_TicketOfficeStudy';
}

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
   box(0x284154,u,.111,.12,.021,.036,.003);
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
 // Chimney, terracotta tile courses and hanging brass platform bell.
 box(0x91755e,x+.036,.193,.052,.016,.058,.017);
 box(oak,x+.036,.223,.052,.021,.006,.022);
 for(const sign of [-1,1])for(let j=0;j<6;j++)
   box(j%2?0xb85632:0xc06b3b,x+sign*(.007+j*.012),.205-.0072*j,.072,.017,.005,.115,-sign*.54);
 box(oak,.247,.12,.23,.009,.14,.009);
 box(oak,.226,.186,.23,.055,.008,.01);
 cyl(oak,.209,.171,.23,.002,.024);
 cyl(gold,.209,.149,.23,.015,.024,.006);
 cyl(0xaf6224,.209,.137,.23,.017,.004);
 cyl(gold,.209,.132,.23,.004,.009);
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
