import * as T from 'three';
import {valleyRoute as r} from './valley-route.js';

export const waterLevel=-.12;
export const span=.258, arches=5,start=r.bridge-span*arches/2;

// All embankments use the rail centreline and horizontal track normal.
// Keep the rock below the ballast and flare only below the running board.
export function alpine(k,pine,clump,random){
 const {box,cyl}=k;
 // Boulder toes and windblown grass at the waterline.
 for(let i=0;i<27;i++){
   const s=i%2?1:-1,u=.49+.33*Math.abs(Math.sin(42*i));
   clump(i%3?0x97836b:0xc7ab7d,s*u,-.116,-.008-.026*(i%4),.054,.048,.061);
 }
 function bank(from,to){
   const n=Math.ceil((to-from)/.091);
   const verts=[],rgb=[];
   let prev;
   for(let i=0;i<=n;i++){
     const d=from+(to-from)*i/n,p=r.at(d),v=r.at(d+.001).sub(p);
     v.y=0;v.normalize();
     const high=d>4&&d<10,grass=high?.18:.111;
     const edge=grass+random()*.034;
     const profile=[[.29,waterLevel-.09],[edge+.047,waterLevel+.013],
       [edge+.018,p.y-.064],[edge,p.y-.035],[.074,p.y-.023],[.069,p.y-.021]];
     const row=[];
     for(const side of [-1,1]){
       const pts=profile.map(([width,h])=>[p.x+side*width*v.z,h,p.z-side*width*v.x]);
       row.push(...(side<0?pts:pts.reverse()));
     }
     if(prev)for(let j=0;j<row.length-1;j++){
       const layer=Math.min(j,10-j);
       const color=new T.Color([0xcbb27f,0x675858,0x755841,0x75943c,0x694936,0x665446][layer]);
       color.multiplyScalar(.86+.2*random());
       for(const pt of [prev[j],row[j],row[j+1],prev[j],row[j+1],prev[j+1]]){
         verts.push(...pt);
         const shade=pt[1]<waterLevel+.025?.68:1;
         rgb.push(color.r*shade,color.g*shade,color.b*shade);
       }
     }
     prev=row;
   }
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.computeVertexNormals();
   // kit uses vertex colours for all static scenery.
   k.add(g,0xffffff,0,0,0,0,0,0,rgb);
 }
 bank(0,start);bank(start+span*arches,r.length);
 // Terraces recede behind the upper railway. Each roof is built from
 // separate eaves, ridgeline, chimney, timber posts and window reveals.
 function cottage(x,y,z,size,roof){
   const b=(c,u,h,v,w,t,d,a=0)=>box(c,x+u*size,y+h*size,z+v*size,w*size,t*size,d*size,a);
   b(0xf7dfa3,0,.34,0,1,.68,.78);
   b(0x624134,0,.072,0,1.04,.14,.81);
   for(let i=0;i<7;i++)b(0xffe6b2,0,.68+i*.048,0,1-i*.14,.052,.78);
   for(const s of [-1,1]){
     b(roof,.29*s,.825,0,.73,.078,1.01,-s*.59);
     b(0x61342c,.29*s,.82,.51,.73,.054,.028,-s*.59);
     b(0x78503b,.46*s,.34,.4,.067,.69,.039);
     b(0x542f22,.29*s,.41,.402,.205,.251,.035);
     b(0xffb635,.29*s,.41,.424,.157,.198,.02);
     b(0x763d20,.29*s,.41,.438,.02,.205,.018);
   }
   b(0x744128,0,.26,.407,.22,.5,.042);
   b(0x805441,.34,1,-.15,.12,.45,.15);
   b(0xd48857,.34,1.22,-.15,.16,.06,.19);
 }
 for(let i=-11;i<=11;i++){
   const x=i*.27,h=.31+.105*Math.sin(i*1.5)**2;
   clump(0x756253,x,.026,-3.85,.51,h+.03,.62);
   clump(0x89aa47,x,h-.1,-3.85,.5,.153,.58);
   if(i%3===0)cottage(x,h+.014,-3.67,.164,i%2?0xb84829:0x315973);
   else pine(x,h-.02,-3.7,.19+random()*.24);
 }
 for(const side of [-1,1]){
   for(let i=0;i<14;i++){
     const x=side*(2.24+random()*.28),z=-.46-i*.223;
     const h=.29+i*.033;
     clump(0x827364,x,.04,z,.38,h,.44);
     clump(0x80a34b,x,h-.034,z,.38,.11,.42);
     pine(x,h,z,.18+random()*.36);
   }
   for(let j=0;j<17;j++){
     const x=side*(.64+random()*.47),z=-.085-random()*.37;
     clump(0x86715d,x,-.076,z,.139,.151,.135);
     clump(0x83a345,x,.044,z,.135,.063,.123);
     pine(x,.077,z,.074+random()*.079);
   }
 }
 for(let i=0;i<13;i++){
   const x=.86+random()*.63,z=-1.41-random()*.213;
   clump(0x897050,x,-.062,z,.227,.246,.16);
   clump(0x92b845,x,.125,z,.21,.071,.163);
   if(i%2)pine(x,.158,z,.086+random()*.092);
 }
 cottage(1.09,.17,-1.32,.129,0xa83722);
 cottage(1.37,.161,-1.41,.154,0xb44827);
 for(let i=0;i<10;i++){
   const x=.74+i*.07;
   cyl(0x74452c,x,.199,-1.285,.007,.069);
   box(0xe1ac6a,x,.21,-1.285,.07,.012,.009);
 }
 // Layered talus, moss and spruce along the base of the high line.
 for(let i=-13;i<=13;i++){
   const x=i*.09,z=-2.72+.047*Math.sin(i*3),h=.071+random()*.073;
   clump(0x766457,x,-.104,z,.163,.25,.19);
   clump(i%2?0x789e41:0x9bb64b,x,h-.035,z,.158,.077,.195);
   if(i%3)pine(x,h+.009,z,.082+random()*.13);
 }
 for(const x of [-.69,-.45,.36,.61]){
   cottage(x,.101,-2.774,.116,x<0?0xb54421:0x405d69);
 }
 for(let i=0;i<9;i++){
   const x=-.31+i*.063;
   box(0x835534,x,.097,-2.563,.008,.09,.009);
   box(0xe2ac65,x,.116,-2.563,.069,.011,.009);
 }
 // Staggered forest edge. The painted snow peaks stay beyond these
 // last three-dimensional foothills and never supply the water surface.
 for(let i=-17;i<=17;i++){
   const x=i*.192+random()*.13,h=.34+.13*Math.sin(4*x)+.17*random();
   clump(0x567862,x,.087,-4.34,.49,h,.43);
   if(i%4)pine(x,h+.026,-4.26,.18+.27*random());
 }
 for(let i=-16;i<=16;i++){
   const x=i*.107;
   if(Math.abs(i%8)<2)continue;
   pine(x,.338,-3.44-.08*random(),.106+.189*random());
 }
 // A short covered cutting on the descending straight. Portals and roof
 // follow the grade. The train passes through the hollow core.
 const entry=r.at(r.boreStart),exit=r.at(r.boreEnd);
 const grade=Math.atan2(entry.y-exit.y,exit.z-entry.z);
 const middle=entry.clone().lerp(exit,.5);
 for(const s of [-1,1]){
   box(0x5f4c42,middle.x+s*.16,middle.y+.106,middle.z,.089,.265,1.04,0,grade);
   for(let i=0;i<7;i++){
     const p=entry.clone().lerp(exit,i/6);
     clump(0x736452,p.x+s*.277,p.y+.067,p.z,.131,.232,.164);
     clump(0x678641,p.x+s*.25,p.y+.305,p.z,.135,.112,.172);
   }
 }
 box(0x625144,middle.x,middle.y+.278,middle.z,.41,.112,1.06,0,grade);
 for(let i=0;i<7;i++){
   const p=entry.clone().lerp(exit,i/6);
   clump(0x83a548,p.x,p.y+.37,p.z,.247,.132,.18);
   if(i%2)pine(p.x,p.y+.432,p.z,.245);
 }
 for(const p of [entry,exit]){
   for(let i=0;i<13;i++){
     const t=(i+.5)*Math.PI/13;
     box(i%2?0xceab7d:0x97765b,p.x+.15*Math.cos(t),p.y+.11+.15*Math.sin(t),p.z,.048,.037,.064,t);
   }
 }
}
