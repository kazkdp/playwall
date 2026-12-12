import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
export function group(parent){const g=new T.Group();parent.add(g);return g}
export function mesh(parent,geo,m,x=0,y=0,z=0){
  const o=new T.Mesh(geo,m);parent.add(o);o.position.set(x,y,z);return o;
}
// Batch the stationary geometry for each rigid unit using vertex colours.
export function kit(parent){
 const shapes=[];
 function add(g,c,x,y,z,rz=0,rx=0,ry=0){
   // Bake a warm upper edge and cooler occluded undersides into the batch.
   const position=g.attributes.position;
   g.computeBoundingBox();
   const low=g.boundingBox.min.y,span=Math.max(.0001,g.boundingBox.max.y-low);
   const rgb=new T.Color(c),v=new Float32Array(position.count*3);
   for(let i=0;i<position.count;i++){
     const t=(position.getY(i)-low)/span,ny=g.attributes.normal.getY(i);
     const light=(.56+.41*t)*(.83+.17*ny);
     v[i*3]=rgb.r*light;
     v[i*3+1]=rgb.g*light*(.97+.03*t);
     v[i*3+2]=rgb.b*light*(1.14-.14*t);
   }
   g.rotateZ(rz);g.rotateX(rx);g.rotateY(ry);g.translate(x,y,z);g.deleteAttribute('uv');

   g.setAttribute('color',new T.BufferAttribute(v,3));shapes.push(g.index?g.toNonIndexed():g);
 }
 const box=(c,x,y,z,w,h,d,rz,rx,ry)=>add(new T.BoxGeometry(w,h,d),c,x,y,z,rz,rx,ry);
 const cyl=(c,x,y,z,r,h,t=r,rz=0,n=12)=>add(new T.CylinderGeometry(t,r,h,n),c,x,y,z,rz);
 function finish(){
   const geo=mergeGeometries(shapes);shapes.forEach(s=>s.dispose());
   return mesh(parent,geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.59}));
 }
 return {add,box,cyl,finish};
}
export function coach(parent,color,boarding=false){
 const car=group(parent),k=kit(car),{box,cyl}=k;
 const brass=0xf5bc55,oak=0x663020,cream=0xffdf99;
 box(0x35262a,0,.043,0,.108,.015,.19);
 box(color,boarding?-.025:0,.066,0,boarding?.052:.102,.034,.18);
 box(0xdeb86d,boarding?-.025:0,.084,0,boarding?.053:.105,.004,.184);
 for(const s of [-1,1]){
   for(const z of [-.086,-.043,0,.043,.086])box(oak,s*.049,.105,z,.006,.046,.006);
   if(!boarding||s<0)box(brass,s*.052,.058,0,.002,.002,.178);
   box(0xdaa54e,s*.051,.125,0,.006,.006,.18);
   box(color,0,.104,s*.087,.10,.044,.005);
   box(oak,0,.099,s*.09,.037,.064,.002);
   box(0xb9874e,0,.099,s*.091,.032,.058,.002);
   box(0x273d38,0,.11,s*.092,.024,.027,.002);
   for(const x of [-.032,.032])box(0x30292a,x,.044,s*.099,.016,.012,.017);
   if(boarding&&s>0){
     for(const z of [-.086,-.043,0,.043,.086])box(oak,.049,.067,z,.006,.034,.006);
     box(brass,.054,.051,0,.007,.003,.181);
     continue;
   }
   for(let j=0;j<4;j++){
     const z=(j-1.5)*.043;
     box(oak,s*.051,.068,z,.001,.019,.037);
     box(brass,s*.052,.068,z,.001,.017,.035);
     box(color,s*.053,.068,z,.001,.014,.032);
   }
   for(let i=0;i<4;i++){
     const z=(i-1.5)*.043;
     cyl([0xe3753e,0x14817b,0xbf4550,0xd7a334][i],s*.028,.09,z,.012,.021,.009);
     k.add(new T.SphereGeometry(.011,8,5),i===2?0xb86b43:0xffc580,s*.028,.107,z);
     cyl(i%2?oak:0x382522,s*.028,.114,z,.011,.007,.008);
     for(const dz of [-.004,.004])cyl(0x241d21,s*.038,.107,z+dz,.00145,.002,.00145,Math.PI/2,6);
   }
 }
 for(let i=-3;i<=3;i++)box(0x273136,i*.016,.136-i*i*.0011,0,.017,.006,.194,-i*.13);
 box(brass,0,.14,0,.023,.005,.14);k.finish();
 const wheels=[];
 for(const z of [-.0575,.0575]){
   const axle=group(car);axle.position.set(0,.021,z);const w=kit(axle);
   w.cyl(0x2d2524,0,0,0,.004,.09,.004,Math.PI/2);
   for(const s of [-1,1]){
     w.cyl(0x30262b,s*.04,0,0,.021,.009,.021,Math.PI/2,20);
     w.cyl(brass,s*.045,0,0,.005,.003,.005,Math.PI/2);
     for(let j=0;j<4;j++)w.box(0xa36839,s*.045,0,0,.001,.035,.002,0,j*Math.PI/4);
   }
   w.finish();wheels.push(axle);
 }
 return {car,wheels};
}
import {landscape} from './lake.js';
import {viaduct,portal} from './stone.js';

export function valley(root,w,h,y,painting){
 const land=group(root),k=kit(land),{box,cyl}=k;
 const mask=mesh(root,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({
   colorWrite:false,depthWrite:false,depthTest:false,stencilWrite:true,
   stencilRef:128,stencilFunc:T.AlwaysStencilFunc,stencilZPass:T.ReplaceStencilOp
 }),0,-y,0);
 mask.renderOrder=-90;
 const animateLake=landscape(land,painting,w,h);
 let seed=71;
 const random=()=>((seed=seed*16807%2147483647)/2147483647);
 const choose=list=>list[Math.floor(random()*list.length)];
 function clump(c,x,y,z,a,b,d){
   k.add((a<.1?new T.IcosahedronGeometry(1):new T.DodecahedronGeometry(1)).scale(a,b,d),c,x,y,z,0,0,random()*6);
 }
 function pine(x,y,z,height){
   cyl(0x5d3626,x,y+height*.2,z,.008,height*.38,.005,0,6);
   const c=choose([[0x0b3129,0x124538,0x316435],[0x0a302f,0x12423a,0x1a5641],[0x193826,0x2a5127,0x4e732a]]);
   for(let j=0;j<3;j++)cyl(c[j],x,y+height*(.33+j*.215),z,height*(.225-.049*j),height*(.48-.04*j),0,0,8);
 }
 function shrub(x,y,z,r){
   clump(0x245032,x,y,z,r,r*.75,r);
   clump(choose([0x497627,0x64812b,0x34652c]),x,y+r*.35,z,r*.96,r*.62,r*.93);
   if(random()<.45)for(let j=0;j<5;j++){
     const a=random()*6.28;
     k.add(new T.OctahedronGeometry(.004+random()*.003),choose([0xffbd28,0xffdf82,0xf07f38,0xf9f3db]),
       x+r*.53*Math.cos(a),y+r*.88,z+r*.52*Math.sin(a));
   }
 }
 viaduct(k);
 for(const s of [-1,1]){
   // Small islands with dark rocky shorelines meet the water plane.
   for(let i=0;i<21;i++){
     const x=s*(.65+random()*.36),z=-.22-random()*1.12;
     clump(0x4e5742,x,-.188,z,.177,.15,.17);
     clump(0x508338,x,-.11,z,.17,.107,.158);
     pine(x,-.055,z,.12+random()*.225);
   }
   for(let i=0;i<12;i++){
     const z=-.22-i*.073;
     clump(choose([0x726959,0x636450,0x445443]),s*(.526+random()*.054),-.177,z,.058,.107,.078);
     shrub(s*.56,-.06,z,.042+random()*.035);
   }
   const x=s*.36;
   // Cover the tunnel with rounded grassy banks. Keep .095 m clear on each side.
   for(const side of [-1,1]){
     const u=x+side*.116;
     box(0x372222,u,.037,-.132,.046,.177,.244);
     for(let j=0;j<7;j++){
       const z=-.06-j*.036;
       const r=.032+random()*.02;
       clump(choose([0x495343,0x565940,0x5c663f]),u+side*.052,-.12,z,r,.156,r);
       shrub(u+side*.043,.067+random()*.055,z,.04);
       shrub(u+side*.046,-.035-random()*.064,z,.027);
     }
     for(let j=0;j<4;j++){
       const z=-.062-j*.085;
       clump(0x4f5644,u+side*.036,-.193,z,.066,.062,.068);
     }
     shrub(u+side*.032,.147,-.065,.04);
   }
   clump(0x43692a,x,.224,-.137,.153,.036,.133);
   for(let j=0;j<15;j++){
     const t=j/14;
     shrub(x+(t-.5)*.306,.158+.086*Math.sin(Math.PI*t),-.055-random()*.108,.025+random()*.022);
   }
   pine(x+s*.138,.14,-.183,.167);
   pine(x+s*.098,.19,-.214,.107);
   for(let j=0;j<10;j++){
     const z=-.34-random()*.65;
     const xx=s*(.125+random()*.078);
     cyl(0x366844,xx,-.215,z,.022,.004,.022,0,9);
     if(j%3===0)clump(0xffc1c7,xx,-.208,z,.009,.008,.009);
   }
 }
 // A working mill, sitting on its own headland outside the train envelope.
 const mx=-.627,mz=-1.275;
 clump(0x659440,mx,-.119,mz,.265,.227,.228);
 cyl(0xeccd8c,mx,.216,mz,.077,.274,.051,0,16);
 cyl(0x8e3421,mx,.384,mz,.079,.088,.007,0,16);
 cyl(0x5b3d25,mx,.345,mz,.077,.013,.077,0,16);
 for(const dx of [-.031,.031])box(0x443324,mx+dx,.2,mz+.055,.019,.034,.012);
 box(0x62361d,mx,.136,mz+.069,.032,.067,.009);
 const mill=group(land);mill.position.set(mx,.292,mz+.092);
 const fan=kit(mill);
 for(let i=0;i<4;i++){
   const a=i*Math.PI/2;
   fan.box(0xffe4aa,-.092*Math.sin(a),.092*Math.cos(a),0,.035,.122,.005,a);
   fan.box(0x704425,-.082*Math.sin(a),.082*Math.cos(a),.005,.009,.166,.01,a);
   for(const r of [.052,.105,.154])fan.box(0x925836,-r*Math.sin(a),r*Math.cos(a),.003,.039,.004,.003,a);
 }
 fan.add(new T.SphereGeometry(.017,10,6),0xcc842d,0,0,.008);fan.finish();
 k.finish();
 land.traverse(o=>{if(o.material)Object.assign(o.material,{stencilWrite:true,stencilRef:128,stencilFunc:T.EqualStencilFunc})});
 const stone=kit(root);
 for(const s of [-1,1])portal(stone,s*.36);
 stone.finish();
 const scenery=[];
 land.traverse(o=>{if(o.material?.color)scenery.push(o.material)});
 return (dt,dusk)=>{
   mill.rotation.z-=dt*.48;animateLake(dt,dusk);
   for(const m of scenery)m.color.setRGB(1-.84*dusk,1-.76*dusk,1-.56*dusk);
 };
}

// Engine-local figure, facing the forward cab windows with one arm on the regulator.
export function driver(engine){
 const k=kit(engine);
 const ball=(c,x,y,z,a,b,d)=>k.add(new T.SphereGeometry(1,a<.006?6:12,a<.006?4:8).scale(a,b,d),c,x,y,z);
 const blue=0x162d42,skin=0xd79464;
 ball(blue,.024,.102,-.109,.014,.023,.013);
 ball(0xb42c24,.024,.118,-.109,.013,.005,.013);
 ball(skin,.024,.132,-.109,.014,.016,.014);
 ball(0x563827,.023,.133,-.114,.015,.014,.012);
 ball(skin,.031,.13,-.096,.004,.004,.004);
 for(const x of [.026,.035])ball(0x2a1d1b,x,.134,x>.03?-.099:-.095,.0016,.0022,.0015);
 k.cyl(blue,.024,.146,-.109,.016,.008,.017);
 k.cyl(0xd5a94a,.024,.143,-.109,.0165,.002);
 ball(blue,.028,.142,-.103,.016,.0016,.016);
 ball(blue,.011,.108,-.097,.006,.008,.013);
 ball(skin,.012,.11,-.086,.005,.005,.006);
 k.finish();
}
