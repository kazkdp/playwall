import * as T from 'three';
import {group,kit,mesh} from './art.js';

const yaw=.44, cs=Math.cos(yaw), sn=Math.sin(yaw);
const gold=0xffc453,oak=0x834322,teal=0x135952;
const centre=.067;
const clamp=T.MathUtils.clamp;
export const lip=new T.Vector3(.021,-.018,.045);
export const outlet=new T.Vector3(.29,-.126,.065);
export function surface(x,z){
 return -.68*z+.004*Math.sin(57*x+23*z)+.003*Math.cos(62*z-20*x);
}
export function toMine(v,x,y,z){
 return v.set(x*cs+z*sn,y,z*cs-x*sn);
}

// Closed, tapered rock shell. Each loop is an actual cross section, from
// the back cap around the outside, across the rim and into the gallery.
function gallery(parent){
 const k=kit(parent),tau=Math.PI*2;
 const loop=(r,z,twist=0,rough=0)=>Array.from({length:8},(_,i)=>{
   const a=(i+.5)*tau/8+twist,d=r*(1+rough*Math.cos(i*33+z*18));
   return [Math.sin(a)*d,centre+Math.cos(a)*d,z+rough*.09*Math.sin(7*i)];
 });
 let last=loop(0,-.291);
 function band(r,z,c,twist=0,rough=0){
   const next=loop(r,z,twist,rough);
   for(let i=0;i<8;i++){
     const j=(i+1)%8,points=[last[i],last[j],next[i],last[j],next[j],next[i]];
     const g=new T.BufferGeometry();
     g.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));
     g.computeVertexNormals();
     k.add(g,Array.isArray(c)?c[i%c.length]:c,0,0,0);
   }
   last=next;
 }
 band(.124,-.236,0x483338,.28,.12);
 band(.181,-.108,[0x553a35,0x684738,0x413135],.14,.06);
 band(.199,-.057,oak);
 band(.209,-.041,0xb76a34);
 band(.209,-.031,gold);
 band(.209,.009,oak);
 band(.203,.022,0xd38340);
 band(.196,.024,0xffdb79);
 band(.192,.024,0x502619);
 band(.171,.024,[0xad5c2c,0xb96530,0x994421]);
 band(.166,.029,0x633115);
 band(.157,.029,gold);
 band(.153,.023,0xffe698);
 band(.153,.008,0xb66722);
 band(.157,-.003,0x5a3325);
 band(.158,-.067,[0xbf743d,0x8e4a2e,0xad6534],.13,.06);
 band(.134,-.134,[0x673326,0x9f5232,0x7c4230],-.17,.08);
 band(.104,-.198,[0x382337,0x572838,0x6b3930],.15,.13);
 band(.064,-.233,0x311d31,-.24,.12);
 band(0,-.26,0x170f28);
 for(let i=0;i<8;i++){
   const a=i*tau/8,x=Math.sin(a),y=Math.cos(a);
   for(const s of [-1,1]){
     const u=x*.166+y*s*.049,v=centre+y*.166-x*s*.049;
     k.add(new T.CylinderGeometry(.006,.006,.005,8),gold,u,v,.026,0,Math.PI/2);
     k.box(0x693619,u,v,.029,.007,.001,.001,-a+.45);
   }
   k.box(0x633520,x*.167,centre+y*.167,.025,.039,.022,.005,-a);
   k.box(gold,x*.167,centre+y*.167,.029,.032,.018,.004,-a);
   k.box(teal,x*.167,centre+y*.167,.032,.015,.015,.004,Math.PI/4-a);
   for(const r of [.161,.174])k.box(0x713616,x*r,centre+y*r,.0243,.123,.001,.001,-a);
 }
 // Geodes at different depths catch warm light against the cool rear wall.
 for(const [x,y,z] of [[-.117,.065,-.062],[.109,.074,-.077],[-.052,.124,-.176],[.046,.155,-.118]]){
   for(let j=-1;j<=1;j++){
     const h=j===0?.057:.038;
     const a=Math.sign(x)*.55+j*.38;
     k.add(new T.OctahedronGeometry(1).scale(.011,h,.012),
       j===0?0x66e8d7:0x22adaa,x+j*.013,y,z,a);
   }
 }
 // Raised brass-edged sill retains the loose sand at the mouth.
 k.box(oak,0,-.064,.029,.153,.036,.05);
 k.box(gold,0,-.046,.03,.155,.004,.05);
 for(const side of [-1,1]){
   k.box(0x9e5629,side*.089,-.032,.028,.08,.032,.046,side*.79);
   k.box(gold,side*.078,-.02,.028,.079,.003,.047,side*.79);
 }
 const shell=k.finish();
 shell.material.side=T.DoubleSide;
 shell.material.emissive.setHex(0x160808);
}

function chute(parent){
 const k=kit(parent),d=outlet.clone().sub(lip),length=d.length();
 const axis=new T.Quaternion().setFromUnitVectors(new T.Vector3(1,0,0),d.normalize());
 const mid=lip.clone().lerp(outlet,.5);
 k.box(0xbc7336,0,-.027,0,length,.009,.071);
 for(const s of [-1,1]){
   k.box(oak,0,-.014,s*.035,length,.033,.009);
   k.box(gold,0,.003,s*.035,length,.003,.01);
   k.box(0xe29041,0,-.014,s*.04,length,.004,.001);
   for(const x of [-.09,.09]){
     k.box(teal,x,-.014,s*.039,.016,.039,.007);
     k.add(new T.CylinderGeometry(.004,.004,.004,8),gold,x,-.014,s*.044,0,Math.PI/2);
   }
 }
 for(let i=-5;i<=5;i++)k.box(0x8f4828,i*.024,-.022,0,.001,.001,.06);
 const bed=k.finish();
 bed.position.copy(mid);bed.quaternion.copy(axis);
}

// A permanent height field for one load. Displaced grains form ridges
// beside each stroke. The loose top layer settles without filling the cut.
export function sandBed(){
 const nx=40,nz=28,n=(nx+1)*(nz+1);
 const geo=new T.PlaneGeometry(1,1,nx,nz),pos=geo.attributes.position;
 const color=new T.BufferAttribute(new Float32Array(3*n),3);
 geo.setAttribute('color',color);
 const base=new Float32Array(n),cut=new Float32Array(n),ridge=new Float32Array(n);
 let settling=0;
 for(let i=0;i<n;i++){
   const row=Math.floor(i/(nx+1));
   const z=-.118+.154*Math.min(row,nz-1)/(nz-1);
   const x=(2*(i%(nx+1))/nx-1)*(.135-.038*Math.pow(Math.abs(z)/.118,3)-.062*clamp((z+.015)/.051,0,1));
   base[i]=row===nz?-.074:surface(x,z)+.0016*Math.sin(i*87);
   pos.setXYZ(i,x,base[i],z);
 }
 function stroke(x,z,amount){
   for(let i=0;i<n;i++){
     const d=Math.hypot(pos.getX(i)-x,(pos.getZ(i)-z)*.79)/.053;
     if(d>1.7)continue;
     const fall=Math.max(0,1-d*d);
     cut[i]=Math.min(.037,cut[i]+amount*fall*fall);
     ridge[i]=clamp(ridge[i]+amount*(.32*Math.max(0,1-3*Math.abs(d-1)) -fall),0,.013);
   }
   settling=1;
 }
 function update(dt){
   if(!settling)return;
   settling=Math.max(0,settling-dt);
   for(let i=0;i<n;i++){
     const grain=.86+.14*Math.sin(i*317);
     const edge=clamp((.036-pos.getZ(i))/.038,0,1);
     const depth=cut[i]*edge;
     const y=base[i]-depth+ridge[i]*edge*(.4+.6*settling*settling);
     pos.setY(i,y);
     const light=.48*grain*(1-depth*15)*(.66+.34*Math.cos(pos.getX(i)*18))*
       (1-.7*Math.pow(Math.max(0,-pos.getZ(i)/.118),3));
     color.setXYZ(i,light,light*(.44-4*depth),light*.105);
   }
   pos.needsUpdate=color.needsUpdate=true;
   geo.computeVertexNormals();
 }
 function reset(){cut.fill(0);ridge.fill(0);settling=1;update(0)}
 reset();
 return {geo,stroke,update,reset};
}

export function mine(parent,sfx){
 const root=group(parent),cave=group(root);
 root.name='Crystal mine';cave.rotation.y=yaw;
 gallery(cave);chute(root);
 const sand=sandBed();
 const bed=mesh(cave,sand.geo,new T.MeshStandardMaterial({vertexColors:true,flatShading:true,side:T.DoubleSide,roughness:1}));
 bed.frustumCulled=false;
 const grit=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:0xffda7e}),96);
 grit.count=0;grit.frustumCulled=false;cave.add(grit);
 // Stationary flecks cling to the rock at different depths.
 const flecks=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:0xffdf83}),32);
 flecks.frustumCulled=false;cave.add(flecks);
 const bits=Array.from({length:96},()=>({t:1})),matrix=new T.Matrix4();
 let cursor=0,cooldown=0,elapsed=0;
 function dig(x,z,distance,dir){
   sand.stroke(x,z,Math.min(.032,distance*.97));
   if(cooldown<=0){
     sfx.noise({f:1350+Math.min(1700,distance*38000),f2:480,d:.115,peak:.046});
     cooldown=.065;
   }
   for(let j=0;j<Math.min(14,Math.ceil(distance*350));j++){
     const b=bits[cursor++%bits.length],a=cursor*2.4;
     b.t=0;b.x=x;b.y=surface(x,z);b.z=z;
     b.vx=.13*Math.cos(a)+dir*.12;b.vz=.11*Math.sin(a);b.vy=.25+.19*Math.sin(3*a);
   }
 }
 function update(dt){
   elapsed+=dt;
   for(let i=0;i<32;i++){
     const a=.2+(i%16)*.18,z=-.06-(i%5)*.03,r=.122+z*.19;
     const size=.0019+.00155*Math.sin(i*31+elapsed*3);
     matrix.makeScale(size,size*1.9,size).setPosition(r*Math.cos(a),centre+r*Math.sin(a),z);
     flecks.setMatrixAt(i,matrix);
   }
   flecks.instanceMatrix.needsUpdate=true;
   cooldown-=dt;sand.update(dt);grit.count=0;
   for(const b of bits){
     if(b.t>.29)continue;
     const t=b.t+=dt,y=b.y+t*(b.vy-1.65*t);
     if(y<b.y-.01)continue;
     const r=.0027*Math.max(0,1-t/.29);
     matrix.makeScale(r,r*1.3,r).setPosition(b.x+t*b.vx,y,b.z+t*b.vz);
     grit.setMatrixAt(grit.count++,matrix);
   }
   grit.instanceMatrix.needsUpdate=true;
 }
 function reset(){sand.reset();for(const b of bits)b.t=1;cooldown=0}
 return {root,dig,update,reset};
}
export function digPoint(p,origin){
 const dx=p.x-origin.x,dz=p.z-origin.z;
 return {x:clamp(dx*cs-dz*sn,-.112,.112),z:clamp(dx*sn+dz*cs,-.09,.022)};
}
