import {start as first,span,arches} from './valley-route.js';
import * as T from 'three';
import {valleyRoute as r} from './valley-route.js';

// A voussoir is one tapered block of a stone arch. Draw a single solid
// from its two end sections, including the soffit seen from below.
export function solid(k,points,color){
 const indices=[0,1,2,0,2,3,7,6,5,7,5,4];
 for(let j=0;j<4;j++){
   const n=(j+1)%4;indices.push(j,j+4,n,n,j+4,n+4);
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(indices.flatMap(i=>points[i]),3));
 geo.computeVertexNormals();k.add(geo,color,0,0,0);
}
function band(k,map,x0,x1,y0,y1,top,depth,c){
 const faces=[];
 for(const z of [-depth,depth])faces.push(
   map(x0,y0,z),map(x1,y1,z),map(x1,top,z),map(x0,top,z));
 solid(k,faces,c);
}
export function viaduct(k){
 const n=arches;
 function map(d,y,side){
   const t=d,p=r.at(t),q=r.at(t+.0001).sub(p).normalize();
   return [p.x+side*q.z,y+p.y,p.z-side*q.x];
 }
 // Positive side points inwards. The outer face should wind towards -side.
 for(let i=0;i<n;i++){
   const start=first+span*i,mid=start+span/2;
   const sample=(j,rad)=>[mid-Math.cos(j*Math.PI/10)*rad,-.163+rad*Math.sin(j*Math.PI/10)];
   for(let j=0;j<10;j++){
     const [a,b]=sample(j,.103),[c,d]=sample(j+1,.103);
     band(k,map,a,c,b,d,-.029,.064,j%3===1?0x996e4e:0xa87b55);
     const stone=[];
     for(const z of [-.069,.069]){
       for(const [t,rad] of [[j+.02,.101],[j+.98,.101],[j+.98,.12],[j+.02,.12]]){
         const [x,y]=sample(t,rad);stone.push(map(x,y,z));
       }
     }
     solid(k,stone,[0x936e50,0xc59969,0xb58d65][j%3]);
   }
   for(const d of [start,start+span]){
     if(d===start&&i>0)continue;
     const foot=r.at(d),f=r.at(d+.001).sub(foot);
     const yaw=Math.atan2(f.x,f.z);
     for(const [y,w,h,l,col] of [[-.27,.155,.05,.085,0x614338],[-.205,.135,.096,.057,0x886545],
       [-.149,.152,.013,.069,0xc19869],[-.096,.128,.10,.052,0x9c704d]]){
       k.box(col,foot.x,y+foot.y,foot.z,w,h,l,0,0,yaw);
     }
   }
   for(let j=0;j<6;j++){
     const a=start+span*j/6,b=a+span/6;
     band(k,map,a,b,-.047,-.047,-.029,.066,0x715039);
     band(k,map,a,b,-.031,-.031,-.022,.075,j%2?0xc29768:0xc9a06d);
   }
 }
}
export function portal(k,x){
 // Radial masonry surrounding the actual clear bore.
 function vault(r0,r1,z0,z1,a,b,col){
   const pts=[];
   for(const z of [z0,z1]){
     for(const [r,t] of [[r0,a],[r1,a],[r1,b],[r0,b]])
       pts.push([x+r*Math.cos(t),.115+r*Math.sin(t),z]);
   }
   solid(k,pts,col);
 }
 for(let i=0;i<17;i++){
   const a=i*Math.PI/17,b=(i+1)*Math.PI/17;
   vault(.095,.138,.013,-.174,a,b,0x362626);
   vault(.095,i===8?.155:.139,i===8?.034:.025,.011,a+.005,b-.005,
     i===8?0xf1bc60:[0xb59e7d,0x907862,0xc1a985,0xa68e74][i%4]);
   vault(.094,.1,.028,.022,a,b,0xf1c584);
 }
 for(const s of [-1,1]){
   const u=x+s*.118;
   // Recessed timber ribs and warm caged lanterns on the stone jambs.
   for(const z of [-.047,-.128]){
     k.box(0x50382c,u,.048,z,.047,.162,.017);
     k.box(0x966547,x+s*.077,.19,z,.074,.012,.017,-s*.79);
   }
   k.cyl(0xffc467,u,.069,.059,.012,.027,.011,0,8);
   k.cyl(0x275350,u,.087,.059,.018,.012,.006,0,8);
   k.cyl(0x453527,u,.054,.059,.014,.005,.014,0,8);
   for(const dx of [-.008,.008])k.box(0x513422,u+dx,.069,.068,.002,.029,.002);
   // Plinths extend below the water, with dark courses along the waterline.
   k.box(0x4a3327,u,-.114,-.105,.062,.18,.243);
   for(let j=0;j<7;j++){
     const c=[0x534c3a,0x65543f,0x856243,0x9c714f,0xa77b56,0x966345,0x805839][j];
     k.box(c,u,-.214+j*.028,-.087,.068,.026,.222);
   }
   k.box(0x503c31,u,-.192,-.092,.079,.039,.241);
   k.box(0xa27347,u,-.042,-.082,.079,.022,.23);
   k.box(0xbd8e58,u,-.028,.02,.066,.012,.024);
   k.box(0x442c27,u,.041,-.076,.046,.148,.18);
   for(let j=0;j<5;j++)k.box(j%2?0xb17b4b:0xc19063,u,-.016+j*.029,.019,.046,.027,.012);
   k.box(0x855336,u,.11,.019,.061,.011,.018);
   k.box(0xefbc76,u,.118,.021,.063,.008,.024);
   for(const [y,w,h,c] of [[.068,.018,.035,0x32251a],[.069,.016,.025,0x573325],[.088,.023,.005,0x5f3b25]]){
     k.box(c,u,y,c===0x573325?.047:.043,w,h,w);
   }
 }
}
