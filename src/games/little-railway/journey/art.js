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
 function finish(baked=false){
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
     geo.deleteAttribute('normal');
     return mesh(parent,geo,new T.MeshBasicMaterial({vertexColors:true}));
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
