import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
export function group(parent){const g=new T.Group();parent.add(g);return g}
export function mesh(parent,geo,m,x=0,y=0,z=0){
  const o=new T.Mesh(geo,m);parent.add(o);o.position.set(x,y,z);return o;
}
// Batch the stationary geometry for each rigid unit using vertex colours.
export function kit(parent){
 const shapes=[];
 function add(g,c,x,y,z,rz=0,rx=0,ry=0,colors){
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

   g.setAttribute('color',new T.Float32BufferAttribute(colors||v,3));shapes.push(g.index?g.toNonIndexed():g);
 }
 const box=(c,x,y,z,w,h,d,rz,rx,ry)=>add(new T.BoxGeometry(w,h,d),c,x,y,z,rz,rx,ry);
 const cyl=(c,x,y,z,r,h,t=r,rz=0,n=12)=>add(new T.CylinderGeometry(t,r,h,n),c,x,y,z,rz);
 function finish(baked=false,wash=null){
   const geo=mergeGeometries(shapes);shapes.forEach(s=>s.dispose());
   if(baked){
     // Bake sun, cool ambient and fine pigment variation into static vertices.
     const {position:p,normal:n,color:c}=geo.attributes;
     for(let i=0;i<c.count;i++){
       const sun=Math.max(0,-.54*n.getX(i)+.76*n.getY(i)+.36*n.getZ(i));
       const grain=.09*Math.sin(318*p.getX(i)+193*p.getY(i)+412*p.getZ(i));
       const light=.66+sun*.89+grain;
       c.setXYZ(i,c.getX(i)*light,c.getY(i)*(.11+.86*light),c.getZ(i)*(.27+.64*light));
     }
     if(wash)paintSurfaces(geo);
     geo.deleteAttribute('normal');
     return mesh(parent,geo,new T.MeshBasicMaterial({vertexColors:true,map:wash}));
   }
   return mesh(parent,geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.59}));
 }
 return {add,box,cyl,finish};
}
// Open freight wagon. Axle locations and buffer faces match the engine's
// distance-indexed coupler and the existing 115 mm wheelbase.
export function wagon(parent){
 const car=group(parent),k=kit(car),{box,cyl}=k;
 car.name='Crystal Wagon';
 const brass=0xf5bc55,oak=0x663020,green=0x116451;
 box(0x35262a,0,.043,0,.108,.015,.19);
 for(let j=-4;j<=4;j++)box(j%2?0xb46029:0xcc813b,0,.052,j*.019,.108,.006,.0185);
 for(const s of [-1,1]){
   for(let j=0;j<3;j++){
     const timber=[0xae5026,0xd77d32,0xed9c41][j];
     box(timber,s*.053,.060+j*.011,0,.006,.0104,.186);
     box(timber,0,.060+j*.011,s*.09,.102,.0104,.006);
   }
   box(green,s*.054,.045,0,.006,.012,.193);
   box(brass,s*.054,.089,0,.008,.004,.19);
   box(brass,0,.089,s*.091,.104,.004,.008);
   for(const z of [-.083,-.031,.031,.083]){
     box(green,s*.057,.067,z,.004,.043,.009);
     for(const y of [.052,.082])cyl(brass,s*.06,y,z,.0024,.003,.002,Math.PI/2,8);
   }
   for(const x of [-.032,.032])box(oak,x,.045,s*.099,.016,.012,.017);
   // A brass diamond badge matches the receiving chest.
   box(green,s*.058,.069,0,.004,.028,.028,0,Math.PI/4);
   box(brass,s*.061,.069,0,.003,.019,.019,0,Math.PI/4);
   box(0xfff1b2,s*.063,.069,0,.002,.009,.009,0,Math.PI/4);
 }
 k.finish();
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
import {alpine} from './alpine.js';
import {landscape} from './lake.js';
import {viaduct,portal} from './stone.js';

export function valley(root,w,h,y,painting,meadow,washes){
 const land=group(root),k=kit(land),{box,cyl}=k;
 const mask=mesh(root,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({
   colorWrite:false,depthWrite:false,depthTest:false,stencilWrite:true,
   stencilRef:128,stencilFunc:T.AlwaysStencilFunc,stencilZPass:T.ReplaceStencilOp
 }),0,-y,0);
 mask.renderOrder=-90;
 const animateLake=landscape(land,painting,meadow);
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
 alpine(land,k,meadow,random);
 viaduct(k);
 for(const s of [-1,1]){
   const x=s*.36;
   // Close the exposed end of the embankment below the rails.
   for(let course=0;course<4;course++)box(course%2?0x89634e:0xa87c59,x,-.041-.027*course,-.016,.207,.026,.044);
   // Cover the tunnel with rounded grassy banks. Keep .095 m clear on each side.
   for(const side of [-1,1]){
     const u=x+side*.116;
     box(0x372222,u,.037,-.086,.046,.177,.163);
     for(let j=0;j<7;j++){
       const z=-.04-j*.022;
       const r=.032+random()*.02;
       clump(choose([0x495343,0x565940,0x5c663f]),u+side*.052,-.12,z,r,.156,r);
       shrub(u+side*.028,.055+random()*.035,z,.025);
       shrub(u+side*.046,-.035-random()*.064,z,.027);
     }
     for(let j=0;j<4;j++){
       const z=-.062-j*.085;
       clump(0x4f5644,u+side*.036,-.193,z,.066,.062,.068);
     }
     shrub(u+side*.017,.123,-.065,.024);
   }
   clump(0x43692a,x,.216,-.11,.116,.023,.072);
   for(let j=0;j<15;j++){
     const t=j/14;
     shrub(x+(t-.5)*.265,.159+.104*Math.sin(Math.PI*t),-.071-random()*.048,.017+random()*.012);
   }
   // Trails of ivy spilling over the outer springing of each arch.
   for(let j=0;j<6;j++){
     const angle=.36+.14*j;
     for(let q=0;q<3+j%3;q++){
       const u=x+s*(.155*Math.cos(angle)+.004*Math.sin(3*q+j));
       const v=.115+.151*Math.sin(angle)-.009*q;
       k.add(new T.IcosahedronGeometry(.008).scale(1,1.38,.54),
         [0x577838,0x88a43e,0x385b35][(q+j)%3],u,v,.031,.43*Math.sin(q*7));
     }
   }
   pine(x+s*.138,.08,-.155,.156);
   pine(x+s*.098,.13,-.139,.104);
   for(let j=0;j<10;j++){
     const z=-.34-random()*.65;
     const xx=s*(.125+random()*.078);
     cyl(0x366844,xx,-.119,z,.022,.004,.022,0,9);
     if(j%3===0)clump(0xffc1c7,xx,-.115,z,.009,.008,.009);
   }
 }
 // A working mill, sitting on its own headland outside the train envelope.
 const mx=-1.043,mz=-1.46;

 cyl(0xeccd8c,mx,.216,mz,.077,.274,.051,0,16);
 cyl(0x8e3421,mx,.384,mz,.079,.088,.007,0,16);
 cyl(0x5b3d25,mx,.345,mz,.077,.013,.077,0,16);
 for(const dx of [-.031,.031])box(0x443324,mx+dx,.2,mz+.055,.019,.034,.012);
 box(0x62361d,mx,.136,mz+.069,.032,.067,.009);
 const mill=group(land);mill.position.set(mx,.292,mz+.092);
 mill.rotation.z=.65;
 for(let j=0;j<5;j++)cyl(j%2?0x945034:0xa75c36,mx,.349+j*.016,mz,.084-j*.014,.017,.069-j*.014,0,16);
 const fan=kit(mill);
 for(let i=0;i<4;i++){
   const a=i*Math.PI/2;
   fan.box(0xffe4aa,-.092*Math.sin(a),.092*Math.cos(a),0,.035,.122,.005,a);
   fan.box(0x704425,-.082*Math.sin(a),.082*Math.cos(a),.005,.009,.166,.01,a);
   for(const r of [.052,.105,.154])fan.box(0x925836,-r*Math.sin(a),r*Math.cos(a),.003,.039,.004,.003,a);
 }
 fan.add(new T.SphereGeometry(.017,10,6),0xcc842d,0,0,.008);fan.finish();
 k.finish(true,washes);
 land.traverse(o=>{if(o.material)Object.assign(o.material,{stencilWrite:true,stencilRef:128,stencilFunc:T.EqualStencilFunc})});
 const stone=kit(root);
 for(const s of [-1,1])portal(stone,s*.36);
 Object.assign(stone.finish(true,washes).material,{stencilWrite:true,stencilRef:128,stencilFunc:T.EqualStencilFunc});
 // Bob a clinker-built skiff against the wharf.
 const boat=group(land),skiff=kit(boat);
 boat.position.set(-.054,-.115,-.477);
 skiff.box(0x5e3021,0,.001,0,.057,.011,.133);
 for(const sign of [-1,1]){
   skiff.box(0xa74926,sign*.029,.009,0,.006,.021,.14,-sign*.22);
   skiff.box(0xffd586,sign*.032,.021,0,.006,.004,.14);
   skiff.box(0x884328,0,.009,sign*.068,.057,.021,.006);
   skiff.box(0xffc566,0,.014,sign*.03,.058,.006,.017);
 }
 skiff.box(0x66301f,0,.022,0,.009,.005,.158,0,0,.21);
 const hull=skiff.finish();
 Object.assign(hull.material,{stencilWrite:true,stencilRef:128,stencilFunc:T.EqualStencilFunc});
 let elapsed=0;
 const scenery=[];
 land.traverse(o=>{if(o.material?.color)scenery.push(o.material)});
 return (dt,dusk,powered)=>{
   elapsed+=dt;
   boat.rotation.set(.032*Math.sin(elapsed*2),-.44+.04*Math.sin(elapsed),.047*Math.cos(elapsed*1.6));
   boat.position.y=-.115+.002*Math.sin(elapsed*2.3);
   mill.rotation.z-=dt*.48*powered;animateLake(dt,dusk);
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

// Project the two baked washes onto the rigid scenery. Keep large faces
// within their atlas quadrant and leave lamp glass and trim unpainted.
function paintSurfaces(geo){
 const {position:p,color:c}=geo.attributes;
 const uv=new T.BufferAttribute(new Float32Array(p.count*2),2);
 for(let i=0;i<p.count;i+=3){
   const r=c.getX(i),g=c.getY(i),b=c.getZ(i);
   const leaf=g>r*1.06&&g>b*1.24;
   const stone=r>g&&g>b&&r<g*2.55&&b>g*.33;
   const scale=leaf?1.22:1.85;
   for(let j=i;j<i+3;j++){
     if(!leaf&&!stone){uv.setXY(j,.5,.25);continue}
     // Fold at the tile edges so adjacent faces share the same pigment.
     const u=scale*(p.getX(j)+.56*p.getZ(j));
     const v=scale*(p.getY(j)-.39*p.getZ(j));
     uv.setXY(j,(leaf?0:.5)+.02+.92*Math.abs(u-Math.round(u)),
       .52+.92*Math.abs(v-Math.round(v)));
     c.setXYZ(j,c.getX(j)*1.74,c.getY(j)*1.66,c.getZ(j)*1.68);
   }
 }
 geo.setAttribute('uv',uv);
}
