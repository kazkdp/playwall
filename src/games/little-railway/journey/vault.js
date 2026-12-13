import * as T from 'three';

const tau=2*Math.PI;
const oak=0x995532,cedar=0xd18644,brass=0xf8ab42,jade=0x187878;

// The near end of the gallery opens onto a flooded geode. Continue the
// exact last ring of the tunnel so even oblique views have no open seam.
export function vault({face,solid,bar,vein,lantern},mouth){
 let prev=mouth;
 const stone=[0x272041,0x473557,0x282e53,0x433457,0x174157,0x293961];
 for(const [z,r] of [[-.70,1.08],[-.84,2.2],[-.53,2.98],[.46,3.44],[1.72,3.68],[2.84,3.2],[3.59,2.24],[4.16,1.28],[4.37,0]]){
   const loop=[];
   for(let i=0;i<24;i++){
     const a=i*tau/24+.064*Math.cos(z*11),s=r*(1+.105*Math.sin(i*57+z*12));
     loop.push([s*Math.cos(a),.08+s*Math.sin(a),z+.11*Math.cos(i*29+z)*Math.min(r,1)]);
   }
   for(let i=0;i<24;i++){
     const j=(i+1)%24;
     face(prev[i],prev[j],loop[i],stone[(5*i+2)%6]);
     face(loop[i],prev[j],loop[j],stone[(7*i+3)%6]);
   }
   prev=loop;
 }
 // A pool under the timber walk, with broken, pulsing bands of reflected light.
 for(let i=0;i<56;i++){
   const a=tau*i/56,b=tau*(i+1)/56;
   const pool=(a,r)=>[r*Math.cos(a),-1.19,1+r*Math.sin(a)];
   face(pool(a,0),pool(a,5),pool(b,5),i%3?0x115570:0x125066,.85);
   for(let j=1;j<9;j++){
     const r=.32*j+.14*Math.sin(i*57+j*12);
     if(Math.cos(i*22+j*47)<-.34)continue;
     const p=(u,d)=>[d*Math.cos(u),-1.18,1+d*Math.sin(u)];
     face(p(a,r),p(b,r+.01),p(a+.035,r+.034),j%3?0x1faabb:0x66e7df,.98);
   }
 }
 const post=(x,y,z,r,h,c,p=0)=>solid(new T.CylinderGeometry(r,r*1.07,h,10).translate(x,y,z),c,p);
 for(let i=0;i<18;i++){
   const a=i*Math.PI/17,r=2.34+.26*Math.sin(i*7);
   const x=r*Math.cos(a),z=.13+r*Math.sin(a);
   vein(x,-1.27,z,.64+.7*Math.cos(i*17)**2,i%3===0);
   if(i%2===0){
     solid(new T.ConeGeometry(.23,.65+.34*Math.sin(i*2),6).rotateZ(Math.PI).translate(.83*x,2.1,z),0x413050);
   }
 }
 // Elevated horseshoe gallery and alternating pools of lamplight.
 const rail=(i,r,y)=>[r*Math.cos(i*Math.PI/20),y,.04+r*Math.sin(i*Math.PI/20)];
 for(let i=0;i<20;i++){
   for(const r of [1.53,1.94]){
     bar(rail(i,r,-.48),rail(i+1,r,-.48),.085,oak);
     bar(rail(i,r,-.12),rail(i+1,r,-.12),.034,cedar);
     bar(rail(i,r,-.44),rail(i,r,-.12),.042,oak);
   }
   for(let j=0;j<4;j++){
     const u=i+(j+.5)/4;
     bar(rail(u,1.46,-.417),rail(u,2,-.417),.062,j%2?cedar:oak,.034);
   }
   if(i%2===0&&i!==10){
     const [x,,z]=rail(i,1.74,0);
     post(x,-.89,z,.071,.85,oak);
     bar([x,-1,z],rail(i+1,1.74,-.5),.065,cedar);
     post(x,.31,z,.052,1.46,oak);
     for(const y of [-.35,.88])post(x,y,z,.068,.055,brass);
     bar([x,1,z],rail(i,1.28,1),.059,cedar);
     const [lx,,lz]=rail(i,1.33,1);
     lantern(lx,1,lz,3.9);
   }
 }
 // Suspended sunstone in a brass astronomical instrument.
 const cy=.42,cz=1.87;
 for(const [r,w,c,angle] of [[.62,.031,jade,0],[.575,.013,brass,0],[.47,.014,brass,.92],[.45,.012,brass,-.92]]){
   solid(new T.TorusGeometry(r,w,6,48).rotateY(angle).translate(0,cy,cz),c);
 }
 for(let i=0;i<24;i++){
   const a=tau*i/24;
   solid(new T.OctahedronGeometry(i%3?.022:.052).translate(.62*Math.cos(a),cy+.62*Math.sin(a),cz-.025),i%3?brass:0x75ffe5,1.45);
 }
 for(const side of [-1,1]){
   bar([side*.31,.92,cz],[side*.83,3.3,cz],.023,brass);
   // Faceted buttresses bed the front crystal clusters into the rock.
   for(const [x,y,z,r] of [[.26,-.13,-.36,.117],[.36,-.33,-.39,.21],[.45,-.73,-.39,.36],[.46,-1.07,-.4,.41]]){
     solid(new T.DodecahedronGeometry(r).scale(1,1.25,1.14).rotateY(x*17).translate(side*x,y,z),0x483658);
   }
   vein(side*.85,-1.24,-.14,1.19,side<0);
   // Brace the tunnel threshold and tie the side walks into the rock.
   post(side*.19,-.52,-.395,.029,1.33,oak);
   post(side*.19,.118,-.395,.035,.045,brass);
   bar([side*.19,-.64,-.395],[side*.19,-.055,-.76],.05,cedar);
   for(let j=0;j<4;j++){
     vein(side*(1.3+.29*j),-1.3,-.48,.6+Math.sin(1+j*4)**2,j%2===0);
   }
   // Golden suspension chains and jewel finials mark both landing stages.
   for(const x of [1.53,1.94]){
     bar([side*x,-.46,.04],[side*x,2.7,.04],.024,brass);
     for(const y of [-.16,.56,1.3])post(side*x,y,.04,.043,.06,jade);
   }
   for(let j=0;j<6;j++){
     const a=.32+j*.45;
     solid(new T.DodecahedronGeometry(.41).translate(side*(.43+j*.17),2.92+.22*Math.cos(3*j),a),0x312544);
     solid(new T.ConeGeometry(.13,.65,5).rotateX(Math.PI).translate(side*(.43+j*.17),2.52+.22*Math.cos(3*j),a),j%2?0x239995:0x7a6cce,1.1);
   }
 }
 // Negative powers identify the moving heart and its orbiting sparks.
 for(let i=0;i<8;i++){
   const pt=(j,y,r)=>[r*Math.cos(tau*j/8),cy+y,cz+r*Math.sin(tau*j/8)];
   const a=pt(i,0,.257),b=pt(i+1,0,.257);
   face(a,b,pt(0,.403,0),[0xff8637,0xffda61,0xffb232,0xfff4b3][i%4],-1);
   face(b,a,pt(0,-.345,0),[0xe85429,0xff9723,0xffd53b][i%3],-1);
 }
 for(let i=0;i<220;i++){
   const a=i*2.4,r=.55+1.9*(.5+.5*Math.sin(i*35));
   solid(new T.OctahedronGeometry(.004+.004*Math.sin(i*7)**2).translate(r*Math.cos(a),.46+1.35*Math.cos(i*11),.65+r*Math.sin(a)),i%4?0xffcc68:0x42ffff,-2-i);
 }
}
