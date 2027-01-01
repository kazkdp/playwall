import { CatmullRomCurve3 } from 'three';
import { TAU } from './craft.js';
import { V,ease } from './layout.js';
import { cushion } from './moss.js';

// Shapes that more than one world grows from. Each world keeps its own
// plants and its own numbers for the shader.
const {sin,cos,PI,abs,min,max,sqrt,tanh}=Math;
export const fract=x=>x-Math.floor(x);
export const curve=(points,n)=>new CatmullRomCurve3(points).getPoints(n);
// A value from an evenly spaced list, blended between its neighbours.
export const along=(list,t)=>{const s=t*(list.length-1),k=min(list.length-2,Math.floor(s));return list[k]+(list[k+1]-list[k])*(s-k)};
// A stalk through a few points, bent smoothly and tapered in between.
export function stalk(g,points,radii,sides,steps,tag,col=0xffffff){
  g.tag=tag;
  const path=curve(points,steps);
  g.cord(path,path.map((_,i)=>along(radii,i/steps)),col,sides);
  return path;
}

// ------------------------------------------------------------- a round home
// The bulb and the bud stand at the same place, with the same way in.
export const CORE=-.462,TOP=.196;
// Radius at any height, from a list of [height, radius], without corners.
export const girth=shape=>y=>{
  let i=0;while(i<shape.length-2&&shape[i+1][0]<y)i++;
  const [a,r0]=shape[i],[b,r1]=shape[i+1],t=min(1,max(0,(y-a)/(b-a))),w=b-a;
  const s0=i?(r1-shape[i-1][1])/(b-shape[i-1][0]):(r1-r0)/w,s1=i<shape.length-2?(shape[i+2][1]-r0)/(shape[i+2][0]-a):(r1-r0)/w;
  return (2*t**3-3*t*t+1)*r0+(t**3-2*t*t+t)*w*s0+(3*t*t-2*t**3)*r1+(t**3-t*t)*w*s1;
};
// Half the width of the door at any height.
export const opening=(full,slim)=>y=>y<-.012||y>=TOP?0:.094*max(0,1-(max(0,y)/TOP)**full)**slim;
// Heights that follow the curve of the door closely near its top.
export const arch=Array.from({length:15},(_,i)=>{const t=i/14;return -.012+(TOP+.012)*(1-(1-t)**1.6)});
// The rolled lip of the door and the lamplit hall behind it.
export function doorway(g,x,gap,{lip,thick,paint,hall}){
  const ring=[V(x-gap(-.012),-.012,0),...arch.slice(1).map(y=>V(x-gap(y),y,0)),...arch.slice(1,-1).reverse().map(y=>V(x+gap(y),y,0)),V(x+gap(-.012),-.012,0)];
  for(const p of ring)p.z=-.086-.045*ease((p.y-.05)/.16);
  g.tag=lip;
  const from=g.colors.length,bead=ring.map(p=>V(x+(p.x-x)*1.07,p.y<0?p.y:p.y*1.03,p.z));
  g.cord(bead,bead.map((_,i)=>thick+.002*sin(i*1.7)),0xffffff,8);
  g.numbers(from,()=>paint);
  g.tag=hall;
  const k=[1.08,1.04,1.24,1.30,1.22,.52,0],d=[0,.03,.06,.13,.19,.205,.206];
  g.grid(ring.length,6,(u,v,i,j)=>{
    const p=ring[i],q=k[j],z=j<2?p.z-d[j]:-.086-d[j];
    g.raw(x+(p.x-x)*q,max(-.012,.08+(p.y-.08)*q),z,d[j],0,0);
  });
}
// The outline of the door, `k` times its size, as a line for a frame.
export const hoop=(x,k,z=0)=>Array.from({length:45},(_,i)=>{
  const a=PI*(i/44-.5),y=max(-.012,TOP*k*cos(a)**.80),t=min(1,max(0,y)/(TOP*k));
  return V(x+.094*k*Math.sign(a)*max(0,1-t**2.3)**.70,y,-.086-.045*ease((y-.05)/.16)+z);
});
// The lamplit hall behind such a frame. Red is how far in.
export function hall(g,x,tag){
  g.tag=tag;
  const ring=hoop(x,1),k=[1.03,1.04,1.22,1.28,1.22,.52,0],d=[0,.03,.06,.13,.19,.205,.206];
  g.grid(ring.length,6,(u,v,i,j)=>{
    const p=ring[i],q=k[j],z=j<2?p.z-d[j]:-.086-d[j];
    g.raw(x+(p.x-x)*q,max(-.012,.08+(p.y-.08)*q),z,d[j],0,0);
  });
}

// ---------------------------------------------------------------- the path
// A ledge from its cross-section: `top` is what one sees from above,
// `section` goes on round the belly. Room and recess halves share every
// point where they meet at the glass.
export const NOSE=.004;
export function ledge(g,{top,section,steps,point,start,end,sill,paint=()=>[0,0,0]}){
  g.grid(section.length,steps,(u,v,i)=>{
    const z=end+(start-end)*v,p=point(z,section[i]);
    g.raw(p.x,p.y,min(end,max(start,p.z)),...paint(section[i],z));
  });
  // A soft nose closes the front.
  if(end===sill)g.grid(top.length-1,4,(u,v,i,j)=>{
    const p=point(end,top[i]),low=point(end,section[section.length-1-Math.round(i*6/(top.length-1))]).y,a=PI*j/4;
    g.raw(p.x,p.y+(low-p.y)*(1-cos(a))/2,p.z+NOSE*sin(a),...paint(top[i]));
  },false);
}

// ----------------------------------------------------------- the room's edge
// How far anything at the foot of the glass may reach into the room.
export const reach=l=>min(.185,l.sill*.86);
// Hold everything above the real floor and inside that reach.
export function settle(g,floor,depth){
  for(let i=0;i<g.pos.length;i+=3){
    g.pos[i+1]=max(floor,g.pos[i+1]);
    g.pos[i+2]=.001+(depth-.001)*tanh(max(0,g.pos[i+2])/.15);
  }
}
// A bank of moss with cushions and pebbles on it.
export function mossBank(g,w,floor,depth,home,rand,{tall,count,moss,pebble,stone,paint}){
  g.tag=moss;
  g.grid(80,8,(u,v)=>{
    const X=(2*u-1)*w*.99,a=v*PI/2,bump=.74+.26*sin(X*11+home)*sin(X*4.3);
    g.raw(X,floor+.003+tall(X)*cos(a)**.8,.002+depth*.62*bump*sin(a),.35+.65*cos(a),0,0);
  },false);
  for(let i=0;i<count;i++){
    const X=(i/((count-1)/2)-1)*w*.93+(rand()-.5)*.06,r=min(.05,depth*.30)*(.6+.7*rand());
    if(i%4===2){g.tag=pebble;g.bean(X,floor+r*.45,r+.035,r*1.3,r*.85,r,stone,10,6,.08);continue}
    g.tag=moss;
    const from=g.colors.length;
    cushion(g,X,floor+.002,r*1.2+.02*rand(),r*1.5,r*1.3,r,rand()*TAU,11);
    g.numbers(from,paint);
  }
}
// Two stems wound round each other right along the cut edge of the window.
export function twine(edge,floor){
  const path=edge.map(p=>V(p.x,max(p.y,floor+.014),.002)),n=path.length;
  const normal=path.map((p,i)=>{const d=path[(i+1)%(n-1)].clone().sub(path[(i-1+n-1)%(n-1)]);return V(d.y,-d.x,0).normalize()});
  const strands=[0,1].map(k=>{
    const line=path.map((p,i)=>{const a=i*.62+k*PI;return p.clone().addScaledVector(normal[i],.010*sin(a)).add(V(0,0,.006+.006*cos(a)))});
    line[n-1].copy(line[0]);return line;
  });
  return {path,normal,strands};
}
// How far a broad ledge draws back at its front corners. Only the walking
// lane reaches the sill.
export const corner=(x,lane,wide)=>1-sqrt(max(0,1-min(1,max(0,(abs(x)-lane)/wide))**2));
