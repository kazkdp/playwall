import * as T from 'three';
import {group,kit,mesh} from './art.js';
import {collar,cavern} from './cavern.js';

export const sandSlope=.68;
export const yaw=.44;
const cs=Math.cos(yaw), sn=Math.sin(yaw);
const gold=0xffc453,oak=0x834322;
const clamp=T.MathUtils.clamp;
export const recess=.19;
export const outlet=new T.Vector3(.49,-.126,-.09);
export function surface(x,z){
 return -sandSlope*z+.004*Math.sin(57*x+23*z)+.003*Math.cos(62*z-20*x);
}
export function toMine(v,x,y,z){
 return v.set(x*cs+z*sn,y,z*cs-x*sn);
}

// A shallow wooden tray joins the real sand surface to the barrel.
function tray(parent){
 const k=kit(parent);
 k.box(oak,0,-.071,-.035,.26,.036,.15);
 k.box(0x245459,0,-.056,.038,.229,.019,.019);
 k.box(gold,0,-.046,.04,.236,.004,.018);
 for(const sign of [-1,1]){
   for(let j=0;j<10;j++){
     const x=.126+.011*j,y=-.068+.00078*j*j;
     k.add(new T.DodecahedronGeometry(.046).scale(.87,1.05,1.9),[0xb66b40,0x87514b,0x663743][j%3],sign*x,y,-.061,j);
   }
 }
 k.finish();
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
     const light=.31*grain*(1-depth*15)*(.66+.34*Math.cos(pos.getX(i)*18))*
       (1-.7*Math.pow(Math.max(0,-pos.getZ(i)/.118),3));
     color.setXYZ(i,light,light*(.44-4*depth),light*.105);
   }
   pos.needsUpdate=color.needsUpdate=true;
   geo.computeVertexNormals();
 }
 function reset(){cut.fill(0);ridge.fill(0);settling=1;update(0)}
 reset();
 function cleared(x,z){
   const row=Math.round((z+.118)*(nz-1)/.154);
   const first=row*(nx+1),width=pos.getX(first+nx);
   const col=Math.round((x/width+1)*nx/2);
   const i=first+col;
   return (cut[i]-ridge[i])*clamp((.036-z)/.038,0,1)>=.017;
 }
 return {geo,stroke,update,reset,cleared};
}

export function mine(parent,sfx){
 const root=group(parent),cave=group(root);
 root.name='Crystal mine';cave.rotation.y=yaw;
 collar(cave);
 const shelf=group(cave);shelf.position.z=-recess;tray(shelf);
 const animate=cavern(cave);
 const sand=sandBed();
 const bed=mesh(shelf,sand.geo,new T.MeshStandardMaterial({vertexColors:true,flatShading:true,side:T.DoubleSide,roughness:1}));
 bed.frustumCulled=false;
 const grit=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:0xd79b53}),96);
 grit.count=0;grit.frustumCulled=false;shelf.add(grit);
 const bits=Array.from({length:96},()=>({t:1})),matrix=new T.Matrix4();
 let cursor=0,cooldown=0;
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
   animate(dt);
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
 return {root,dig,update,reset,cleared:sand.cleared};
}
export function digPoint(p,origin,contact=false){
 const dx=p.x-origin.x,dz=p.z-origin.z;
 const x=dx*cs-dz*sn,z=dx*sn+dz*cs;
 if(contact&&(Math.abs(x)>.14||z<-.123||z>.04||Math.abs(p.y-origin.y-surface(x,z))>.055))return null;
 return {x:clamp(x,-.112,.112),z:clamp(z,-.09,.022)};
}
