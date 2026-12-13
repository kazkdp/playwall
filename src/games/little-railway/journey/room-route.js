import {outlet} from './mine.js';
import {adventure} from './adventure.js';
// Plan in rail coordinates. Keep the two sockets fixed and meet on a level
// eastbound loading straight. Either wing can contract without moving the other.
import {Vector3} from 'three';
import {radius} from './valley-route.js';

const turn=.31, quarter=Math.PI/2;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
function wing(sign,width,depth,height,rolling,lead){
  const spans=[];
  let x=radius,z=0,a=0,length=0;
  function point({x,z,a,k},s){
    const b=a+k*s;
    return new Vector3(sign*(x+(k?(Math.cos(a)-Math.cos(b))/k:s*Math.sin(a))),0,
      z+(k?(Math.sin(b)-Math.sin(a))/k:s*Math.cos(a)));
  }
  function add(d,k=0){
    if(d<1e-8)return;
    const span={x,z,a,k,start:length};
    spans.push(span);
    const end=point(span,d);
    x=sign*end.x;z=end.z;a+=k*d;length+=d;
  }
  // Reverse curves with a common tangent, then round the outer corner.
  const angle=Math.acos(clamp(1-(width-radius)/(2*turn),0,1));
  const spare=depth-turn-lead-2*turn*Math.sin(angle);
  if(spare<-.00001)return;
  add(lead+spare*.27);
  add(turn*angle,1/turn);
  add(width-radius-2*turn);
  add(turn*angle,-1/turn);
  add(depth-turn-z);
  add(turn*quarter,-1/turn);
  add(x);
  const approach=length-lead-.43;

  function at(s){
    let i=spans.length-1;
    while(i&&s<spans[i].start)i--;
    const p=point(spans[i],s-spans[i].start);
    const t=clamp((s-lead)/approach,0,1);
    p.y=height*t*t*(3-2*t);
    // On long wings crest on the climb, dip, then rise into the berth.
    if(rolling&&approach>2.2){
      const wave=Math.min(.145,approach*.036);
      p.y+=wave*Math.sin(2*Math.PI*t)*Math.sin(Math.PI*t);
    }
    return p;
  }
  return {at,length};
}

export function roomPlan(index,spec,lead,{space,boxes,scale,y,glass,eye}){
  if(!space?.scanned||space.tooClose||
    ![space.x0,space.x1,space.z1].every(Number.isFinite))return;
  // The fixed sleepers can already turn outside the tunnel. Preserve a
  // straight throat long enough for the engine to clear the stonework.
  lead=Math.min(lead,.18);
  const limits=[-space.x0,space.x1].map(v=>Math.min(2.55,(v-.17)/scale));
  if(Math.min(...limits)<radius)return;
  const depthLimit=Math.min(2.65,(space.z1-glass)/scale-.26);
  const target=eye?.z>0?eye.z-.34/scale:1.65;
  const depth=Math.min(depthLimit,Math.max(.89,target>1?Math.max(1.11,target):target));
  const floor=((space.floorY??-Infinity)-y)/scale,ceiling=((space.ceilY??Infinity)-y)/scale;
  const obstacles=boxes.map(({min,max})=>({
    min:new Vector3(min.x,min.y-y,min.z-glass).divideScalar(scale),
    max:new Vector3(max.x,max.y-y,max.z-glass).divideScalar(scale)
  }));
  function clear(p,r,below,above){
    if(p.y-below<floor||p.y+above>ceiling)return false;
    return !obstacles.some(({min,max})=>p.x+r>=min.x&&p.x-r<=max.x&&
      p.y+above>=min.y&&p.y-below<=max.y&&p.z+r>=min.z&&p.z-r<=max.z);
  }
  // Only the physical collar and recessed sand occupy room space. The virtual
  // gallery has no footprint beyond the barrel.
  // The angled shell extends further left and behind the opening.
  // Move it in towards the wagon only if the wall or furniture requires it.
  let mineOffset;
  function mineFits(height,d){
    const z=d-outlet.z;
    for(const x of [outlet.x,.43,.36,.29]){
      if(x+.42>limits[0]+.17/scale||z+.17>(space.z1-glass)/scale+.001)continue;
      if(!clear(new Vector3(-x-.06,height,z-.09),.36,0,spec.bridge==='suspension'?.95:.85))continue;
      mineOffset=x;
      return true;
    }
    return false;
  }
  if(spec.shape){
    const plan=adventure(spec,limits,Math.min(depthLimit,Math.max(depth,1.14)),clear,mineFits);
    if(plan)return {...plan,mineOffset};
    if(spec.shape==='summit'){
      const simpler=adventure({shape:'eight'},limits,depth,clear,mineFits);
      if(simpler)return {...simpler,mineOffset};
    }
    index=4;
  }
  for(let d=depth;d>=.76;d-=.085){
    const angle=Math.asin(clamp((d-turn-lead)/(2*turn),0,1));
    const maxWidth=angle===quarter?2.55:radius+2*turn*(1-Math.cos(angle));
    const height=Math.min([.028,.095,.165,.215,.255][index],.19*(d-turn+turn*quarter+radius-turn-lead-.43));
    function fit(side){
      const sign=side?1:-1;
      const fraction=[[.03,.03],[.18,.73],[.85,.36],[.77,.85],[1,1]][index][side];
      const start=radius+fraction*(Math.min(maxWidth,limits[side])-radius);
      for(let width=start;width>=radius; width=width===radius?0:Math.max(radius,width-.115)){
        const w=wing(sign,width,d,height,index>=3,lead);
        if(!w)continue;
        let ok=true;
        for(let s=0;s<w.length;s+=.035){
          const span=spec.bridge&&w.length-s<.69;
          if(!clear(w.at(s),.17,span?.26:.08,span?.45:.27)){ok=false;break}
        }
        if(ok)return {...w,width};
      }
    }
    // Reject a blocked loading area before trying all the wing widths.
    if(!mineFits(height,d))continue;
    const left=fit(0),right=fit(1);
    if(!left||!right)continue;
    const flat=left.length+right.length;
    return {flat,mineOffset,centre:left.length,depth:d,height,width:Math.max(left.width,right.width),
      at:s=>s<=left.length?left.at(s):right.at(flat-s)};
  }
}
