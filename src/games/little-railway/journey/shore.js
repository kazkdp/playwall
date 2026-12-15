import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {kit} from './art.js';

const ease=T.MathUtils.smoothstep;

// The shore and its reflection share the local copy of the baked mesh.
// Merge the new details before lighting and sway are installed.
function join(object,detail){
 const original=object.geometry;
 object.geometry=mergeGeometries([original,detail]);
 original.dispose();
 detail.dispose();
}

export function willowCrown(tree){
 const p=tree.geometry.attributes.position,high=new Map();
 for(let i=0;i<p.count;i++){
   let x=p.getX(i),y=p.getY(i),z=p.getZ(i);
   // Leave the roots and the front edge over the station approach fixed.
   const spread=ease(y,.37,.72);
   x+=(x+.47)*spread*(x<-.47?.31:.085)-.037*spread;
   y+=.104*spread;
   z+=Math.min(0,z+2.57)*.16*spread;
   p.setXYZ(i,x,y,z);
   if(y<.75)continue;
   const cell=Math.floor(x/.088)+','+Math.floor(z/.097);
   if(!high.has(cell)||high.get(cell).y<y)high.set(cell,new T.Vector3(x,y,z));
 }

 // Let sprays trail off individual branch tips. A few longer fingers
 // break the outline on the water side, leaving gaps through to the sky.
 const points=[],tints=[],index=[];
 let seed=138;
 const random=()=>((seed=seed*16807%2147483647)/2147483647);
 for(const tip of high.values()){
   const out=Math.atan2(tip.z+2.71,tip.x+.46);
   const long=tip.x<-.64||tip.z< -2.92;
   for(let j=0;j<2;j++){
     const a=out+(random()-.5)*1.27,r=.05+random()*.074;
     const length=Math.min(tip.y-.44,(long?.22:.10)+random()**2*(long?.33:.21));
     const tint=new T.Color(0x519b94).lerp(new T.Color(0xbed779),random());
     const blossom=random()<.15;
     for(let k=0;k<=5;k++){
       const u=k/5,h=Math.sqrt(u),w=.016*(1.06-u*u);
       const x=tip.x+r*Math.cos(a)*h-.025*u*u+.013*Math.sin(5*u)*j;
       const z=Math.min(-2.297,tip.z+r*Math.sin(a)*h);
       const y=tip.y+.039*Math.sin(u*3.7)-length*u*u;
       const angle=a+.85*u;
       const colour=blossom&&k===5?new T.Color(0xffc6a0):tint.clone().multiplyScalar(1-.53*u);
       const n=points.length/3;
       for(const s of [-1,1]){
         points.push(x+s*w*Math.sin(angle),y,z-s*w*Math.cos(angle));
         tints.push(colour.r,colour.g,colour.b);
       }
       if(k)index.push(n-2,n-1,n,n,n-1,n+1);
     }
   }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(points,3));
 g.setAttribute('color',new T.Float32BufferAttribute(tints,3));
 g.setIndex(index);g.computeVertexNormals();
 join(tree,g);
}

export function ferryLoft(house){
 const k=kit(new T.Group()),x=.115;
 const oak=0x733b2c,ink=0x372134,brass=0xf0bf68;
 // A little round paper light in the gable above the striped noren.
 k.box(oak,x,.453,-2.455,.137,.061,.104);
 k.add(new T.CylinderGeometry(1,1,1,3).rotateX(-Math.PI/2).scale(.08,.048,.104),oak,x,.504,-2.455);
 for(const side of [-1,1]){
   k.box(0x257078,x+side*.046,.524,-2.449,.117,.012,.143,-side*.59);
   k.box(brass,x+side*.046,.521,-2.377,.116,.008,.007,-side*.59);
   k.box(ink,x+side*.067,.466,-2.4,.008,.057,.009);
   k.box(ink,x+side*.092,.495,-2.45,.01,.01,.154);
   k.box(0xbb7544,x+side*.177,.38,-2.372,.061,.008,.009,side*.85);
 }
 k.box(ink,x,.558,-2.45,.019,.017,.157);
 k.box(0x95502b,x,.403,-2.352,.377,.012,.014);
 for(let i=-5;i<=5;i++)k.box(oak,x+i*.038,.403,-2.336,.008,.014,.041);
 for(const [r,z,c] of [[.036,-2.401,ink],[.032,-2.397,brass],[.028,-2.393,0xffdb84]]){
   k.add(new T.CylinderGeometry(r,r,.004,16).rotateX(Math.PI/2),c,x,.485,z);
 }
 for(const dx of [-.011,.011])k.box(oak,x+dx,.485,-2.389,.003,.054,.003);
 k.box(oak,x,.485,-2.389,.056,.003,.003);
 const loft=k.finish();
 loft.geometry.setIndex(Array.from({length:loft.geometry.attributes.position.count},(_,i)=>i));
 join(house,loft.geometry);
 loft.material.dispose();
}
