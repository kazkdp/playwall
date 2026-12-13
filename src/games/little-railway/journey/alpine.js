import meadow from './meadow.json' with {type:'json'};
import * as T from 'three';

export const waterLevel=-.12;

// The texture's top edge is at the sill. The shared route bake stores
// heights in millimetres, including the cutting under the upper line.
export function alpine(land,k,map,random){
 const {n,heights,trees,willows}=meadow;
 const terrain=new T.PlaneGeometry(4,4,n,n).rotateX(Math.PI/2).translate(0,0,-2);
 const pos=terrain.attributes.position;
 for(let i=0;i<pos.count;i++)pos.setY(i,heights[i]*.001);
 terrain.index.array.reverse();
 terrain.deleteAttribute('normal');
 const field=new T.Mesh(terrain,new T.MeshBasicMaterial({map:map??null}));
 field.name='Painted meadow';
 land.add(field);
 for(const home of meadow.homes)cottage(k,...home);
 // Small clumps along the low banks, clear of the train and station sightline.
 for(let row=4;row<n;row+=2)for(let col=1;col<n;col++){
   const x=4*col/n-2,d=4*row/n,h=heights[row*(n+1)+col]*.001;
   if(h<-.112||h>-.067||Math.sin(97*row+col*31)<.08||d>2.58)continue;
   for(let j=0;j<4;j++){
     const a=j*2.4+row;
     const r=.033+.009*Math.sin(a);
     k.add(new T.OctahedronGeometry(1).scale(.006,r,.006),
       j%2?0x88a74b:0x527839,x+.005*Math.sin(a),h-.003,-d+.005*Math.cos(a),Math.sin(a)*.6);
   }
   if(col%3===1){
     k.cyl(0x597536,x,h+.011,-d,.0017,.036,.001,0,4);
     k.add(new T.IcosahedronGeometry(.006),row%4?0xf9eab6:0xffbb49,x,h+.029,-d);
   }
 }
 // Willow branches droop towards the outer banks.
 for(const [row,col] of willows){
   const x=4*col/n-2,z=-4*row/n,y=heights[row*(n+1)+col]*.001;
   k.cyl(0x614531,x,y+.083,z,.018,.21,.009,0,7);
   for(let j=0;j<11;j++){
     const a=j*2.4,r=.045+.028*Math.sin(j*8);
     const u=x+r*Math.cos(a),v=z+r*Math.sin(a),top=y+.206-r*.56;
     k.add(new T.SphereGeometry(.056,7,4).scale(1,.76,1),
       j%2?0x9caf42:0x72913e,u,top,v);
     for(let t=0;t<3;t++){
       const len=.046+.028*Math.sin(a+t*13);
       k.add(new T.SphereGeometry(1,5,3).scale(.017,len,.016),
         t===1?0x85a541:0x517932,u+.035*Math.cos(a+t*.55),top-len,v+.035*Math.sin(a+t*.55));
     }
   }
 }
 // Layer rounded, sunlit crowns over dark trunks in the static batch.
 for(const [x,d,y,h] of trees){
   k.cyl(0x583733,x,y+h*.26,-d,.012,h*.64,.007,0,6);
   const light=random()>.5?0xb2bc58:0x90a643;
   for(let j=0;j<6;j++){
     const a=j*2.4,r=j<4?h*.17:0;
     const b=h*(.24+random()*.07);
     const crown=new T.SphereGeometry(1,7,4);
     const points=crown.attributes.position;
     for(let i=0;i<points.count;i++){
       const u=points.getX(i),v=points.getY(i),w=points.getZ(i);
       const m=b*(1+.17*Math.sin(7*u+5*v+9*w+x*53+j));
       points.setXYZ(i,u*m,v*m*.87,w*m);
     }
     k.add(crown,
       j===5?light:j>=3?0x528533:0x246347,
       x+r*Math.sin(a),y+h*(.48+j*.079),-d+r*Math.cos(a),a);
   }
 }
}

function cottage(k,x,d,y){
 const oak=0x643d29,ivory=0xffe3aa,slate=0x817365;
 const box=(c,u,v,w,...dims)=>k.box(c,x+u,y+v,-d+w,...dims);
 box(slate,0,-.026,0,.241,.098,.174);
 box(ivory,0,.093,0,.207,.155,.149);
 for(let i=0;i<10;i++)box(ivory,0,.174+i*.009,0,.202-i*.02,.01,.148);
 for(const u of [-.1,-.028,.028,.1])box(oak,u,.093,.076,.009,.162,.009);
 for(const v of [.025,.105,.168])box(oak,0,v,.078,.22,.009,.008);
 box(oak,0,.064,.081,.041,.076,.008);
 box(0xefaf42,.011,.062,.087,.005,.005,.005);
 for(const s of [-1,1]){
   box(oak,s*.058,.213,.082,.158,.011,.01,-s*.73);
   box(0x763d2d,s*.061,.216,0,.17,.016,.197,-s*.73);
   for(let i=0;i<8;i++){
     box([0xb45c37,0xc97948,0xae522e][i%3],s*(.01+i*.015),.273-i*.013,0,.024,.009,.203,-s*.73);
   }
   for(const v of [.069,.135]){
     const u=s*.063;
     box(oak,u,v,.08,.047,.049,.009);
     box(0xffc862,u,v,.086,.036,.036,.005);
     box(oak,u,v,.09,.004,.04,.003);
     box(oak,u,v,.09,.04,.004,.003);
     for(const side of [-1,1])box(0x315c4b,u+side*.029,v,.084,.011,.046,.007);
     box(oak,u,v-.024,.093,.057,.012,.023);
     for(let j=-2;j<=2;j++)k.add(new T.IcosahedronGeometry(.007),j%2?0xee7951:0x759336,x+u+j*.011,y+v-.015,-d+.098);
   }
 }
 box(slate,.061,.251,-.04,.03,.107,.033);
 box(oak,.061,.304,-.04,.039,.013,.041);
}
