import { Mesh,Shape,ShapeGeometry } from 'three';
import { group,TAU } from './craft.js';
import { V,ease } from './layout.js';
import { MOSS } from './grove-floor.js';
import { cushion } from './moss.js';

const {sin,cos,abs,PI}=Math;
export const SKY=8,BED=9,SHELF=13,PORE=15;
// What the banks have in common: the cut in the wall, the soil, a plain
// sky dome and the bracket fungus that serves as a last step.

// A fan-shaped bracket fungus is the last step. The two meshes have the
// same contour at the glass. The top stays flat through the full footpath.
export function bracket(g,x,home,start,end,sill){
  const section=[[-1,-.028],[-.97,-.009],[-.89,0],[-.6,0],[0,0],[.6,0],[.89,0],[.97,-.009],
    [1,-.028],[.99,-.044],[.88,-.057],[.6,-.092],[0,-.155],[-.6,-.092],[-.88,-.057],[-.99,-.044]];
  const steps=16;
  function point(z,i){
    const [t,h]=section[i],front=ease((z-.5*sill)/(.5*sill));
    const tail=home?ease(-z/.097):0;
    const span=.244-.019*front-.148*tail+.008*sin(43*z)+.007*cos(19*z);
    const cx=x-.114*(1-tail);
    const offset=cx+t*span-x;
    const turn=front*Math.min(.055,sill*.6)*ease((abs(offset)-.064)/.233);
    return V(x+offset,h*(1+.63*ease(-z/.2)-.54*front),z-turn);
  }
  g.tag=SHELF;
  g.grid(section.length,steps,(u,v,i)=>{
    const z=end+(start-end)*v,p=point(z,i);
    const hue=i===0||i===8?0xad5524:i>8?0xc58047:i===1||i===7?0xffce78:0xeba963;
    g.vertex(p.x,p.y,p.z,hue,i>8?.59:.83+.09*sin(21*z));
  });
  const close=z=>g.grid(section.length,1,(u,v,i)=>{
    const p=point(z,i),c=point(z,4);
    g.vertex(v?c.x:p.x,v?-.024:p.y,v?c.z-(z>0?.029:0):p.z,0xfcbd64,v?.42:.93);
  });
  if(end===sill)close(end);
  if(start<0)close(start);
  // Rolled lips carry a few soft moss pads, outside the footpath.
  for(const i of [0,8]){
    const count=start<-.5?7:start<0?2:3;
    for(let j=0;j<count;j++){
      const z=start+(end-start)*(j+.5)/count;
      const p=point(z,i);
      if(abs(p.x-x)<.119 || (i===0 && z<-.21 && z>-.43))continue;
      g.tag=MOSS;
      const size=Math.min(.048,abs(p.z)*.79,abs(end-p.z)*.8,(end-start)*.43/count);
      cushion(g,p.x+(i?-.011:.011),p.y+.003,p.z,.026,.024+.008*cos(45*z),size,z*9+i,7);
    }
  }
}

// The bank is solid down to the physical floor. The path has a permanent
// channel below the lowest destination, including the 11 cm drop at 9.
export function ground(g,l,x,home,rand,field=false){
  const bottom=l.floor-l.y;
  function height(X,z){
    const d=Math.hypot(X-x+.11,Math.max(0,-z-(home?.51:1)));
    const y=-.404+.169*sin(2.07*X+z)+.115*cos(4*z-X)+.26*sin(z*.76+X*1.76)
      +.05*sin(X*5-z*3)+.053*cos(7*X+9*z);
    // At the glass the soil must stay below the capped rock courses.
    // Let the taller hillside resume behind the first row of leaves.
    const rim=field?-.341+.638*ease(-z/.53):Infinity;
    return Math.max(bottom+.088,Math.min(y,rim,-.388+.65*ease((d-.365)/.59)));
  }
  g.tag=BED;
  // Quadratic spacing keeps the detail at the sill. The near face runs
  // right up to the mask, including at child height in a short room.
  const X=u=>9*(u-.5)*(1+5*(u-.5)**2);
  const columns=field?46:70;
  g.grid(columns,field?16:home?22:28,(u,v)=>{
    const a=X(u),z=-v*(2.41+12*v);
    g.vertex(a,height(a,z),z,0x648944,.51+.42*rand());
  },false);
  g.grid(columns,field?1:3,(u,v)=>{
    const a=X(u);
    g.vertex(a,bottom*v+(1-v)*height(a,0),0,0x5c4634,.59-.47*v);
  },false);
  const lip=field?10:16;
  for(let i=0;i<=2*lip;i++){
    const X=(i-lip)*(field?.117:.081),z=-.128-.074*rand(),r=.096+.087*rand();
    const Y=height(X,z),base=bottom-Y;
    g.tag=BED;
    g.lathe(X,Y,z,[[base,r*.89,.112],[-.11,r,.114],[0,r*.88,.107],[.04,0]],0x736049,field?7:9,.063);
    g.tag=MOSS;
    cushion(g,X,Y-.008,z,r,.059+.092*rand(),.093,rand()*TAU,field?7:10);
  }
  for(let i=0;i<(field?18:home?48:59);i++){
    const X=(rand()-.5)*6,z=-.23-rand()**2*4.4,r=.064+rand()*.25;
    const lane=abs(X-x+.11)<.38+r&&z>-(home?.45:1.04)-r;
    if(lane||home&&X<-.49&&z< -1.23)continue;
    const y=height(X,z),d=Math.min(-z*.77,r*.91);
    g.tag=MOSS;
    cushion(g,X,y-.038,z,r,r*.65,d,rand()*6,9);
  }
  return height;
}

export function sky(g){
  // A hemisphere closes over the distant silhouettes at grazing angles.
  g.tag=SKY;
  g.grid(28,16,(u,v)=>{
    const a=(u-.5)*PI,t=(v-.5)*PI,r=16*cos(t);
    g.vertex(sin(a)*r,16*sin(t),-cos(a)*r,0xffffff);
  },false);
}

export function aperture(stage,interior,l,home,mask,field=false){
  const x=abs(l.x),side=home?-l.sign:l.sign;
  const bank=group(interior,0,l.y,0),front=group(stage,0,l.y,0);
  bank.scale.x=front.scale.x=side;
  const hollow=field==='hollow',ocean=field==='ocean'||field==='hive';
  const edge=[],w=home?Math.max(1.016,l.radius+.19):Math.max(hollow||ocean?.89:.74,l.radius+.115);
  const top=Math.max(field?1.49:1.34,l.height-l.y+.16);
  for(let i=0;i<=72;i++){
    const a=TAU*i/72,t=cos(a);
    const X=Math.sign(sin(a))*abs(sin(a))**.53*w*(1+(ocean?.006:.018)*sin(7*a));
    const y=t>0?top*t**.49*(1+(ocean?.008:.023)*sin(a*6)):Math.max(l.floor-l.y,-2.9*abs(t)**.55);
    edge.push(V(X,y,0));
  }
  const opening=new Mesh(new ShapeGeometry(new Shape(edge)),mask);
  opening.name=field==='hive'?'Hive opening':ocean?'Ocean opening':hollow?'Hollow opening':'Dandelion opening';opening.renderOrder=-90;
  bank.add(opening);
  return {x,w,bank,front,edge};
}

