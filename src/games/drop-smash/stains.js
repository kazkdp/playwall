import * as T from 'three';
import { clamp, far, surface, wallTop } from './layout.js';

// Paint on the two side walls: round splats that sag and send a few runs
// down. They stay until the wash, and the oldest make room when full.
export const stainLimit=200;
const fade=.45;
export function wallStains(s){
  const {L,random}=s;
  const list=Array.from({length:stainLimit},()=>({on:false}));
  let cursor=0;
  function add(side,y,z,r,color){
    const d=-z, g=surface(L,d);
    if(!g||y-r<g.y+.004||y+r>wallTop(L,d)-.004||d<r||d>far-r)return false;
    Object.assign(list[cursor],{on:true,side,y,z,r,color,born:s.clock,end:Infinity,seed:random()*6.28,
      run:Math.min(y-g.y-r*.7,r*(1.2+7*random()**2))});
    cursor=(cursor+1)%stainLimit;
    return true;
  }
  function wash(d){for(const a of list)if(a.on&&a.end===Infinity&&-a.z<d)a.end=s.clock+fade;}
  return {list,add,wash,clear(){for(const a of list)a.on=false;},
    get count(){return list.reduce((n,a)=>n+a.on,0);}};
}

// One quad each, facing into the flight. `data` is seed, height over width,
// length of the runs and fade.
export const stainGeometry=()=>new T.PlaneGeometry(2,2).rotateY(Math.PI/2);
export const stainShade=`
  // Radii from the middle of the splat, downward positive.
  vec2 q=vec2(coord.x*2.-1.,(1.-coord.y)*(2.6+data.y)-1.3)*vec2(1.3,1.);
  float a=atan(q.y,q.x), edge=.8+.13*sin(3.*a+data.x)+.09*sin(7.*a+data.x*3.);
  float blob=edge-length(q);
  for(int i=0;i<3;i++){
    float f=float(i), x=.52*sin(data.x*(2.+f)+f*2.1), len=data.y*(.35+.65*fract(data.x*(1.7+f)));
    vec2 at=vec2(q.x-x-.05*sin(q.y*2.+data.x), q.y-clamp(q.y,0.,len));
    // A run is thin and ends in a fuller drop.
    blob=max(blob,.12+.09*smoothstep(len-.5,len,q.y)-length(at));
  }
  float aa=fwidth(blob);
  if(blob<-aa)discard;
  float bead=1.-smoothstep(0.,.2,blob);
  c=tint*(.62+.3*max(0.,light))+.35*bead*vec3(.9,.97,1.)*smoothstep(.0,.6,-q.y+.5*q.x)-.12*bead*tint;
  alpha=.95*data.w*smoothstep(-aa,aa,blob);`;
export function drawStains(batch,s){
  const {L}=s, p=new T.Vector3();
  return ()=>{
    for(const a of s.stains.list)if(a.on){
      const left=clamp((a.end-s.clock)/fade);
      if(!left){a.on=false;continue;}
      const run=a.run/a.r*(1-Math.exp(-(s.clock-a.born)*.55)), tall=(2.6+run)/2*a.r;
      p.set(a.side*(L.max-.0025),a.y+1.3*a.r-tall,a.z);
      batch.put(p,null,1,tall,a.r*1.3,a.color,a.seed,run,0,left);
    }
  };
}
