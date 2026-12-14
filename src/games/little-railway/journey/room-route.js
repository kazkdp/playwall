import {furnitureBoxes,wallSkin,trackClear,verticalBounds} from './envelope.js';
import {outlet} from './mine.js';
import {adventure} from './adventure.js';
// Plan in rail coordinates. Keep the two sockets fixed and meet on a level
// eastbound loading straight. Either wing can contract without moving the other.
import {Vector3} from 'three';
import {radius} from './valley-route.js';

const turn=.31, quarter=Math.PI/2;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
function wing(sign,width,depth,height,rolling,lead,weave=0,crest=0,maxWeave=.88){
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
  // Three tangent arcs return to the same heading and lateral offset.
  // Reserve the tail of each wing for the level bridge approach.
  // At 0.88 m the two inward arcs still leave 35 cm between centrelines.
  const slalom=weave?Math.min(spare,maxWeave):0;
  let extent=width;
  add(lead+(spare-slalom)*(weave?.34:.18));
  if(slalom>0){
    const tilt=Math.asin(slalom/(4*turn));
    if(weave>0)extent=Math.max(width,radius+2*turn*(1-Math.cos(tilt)));
    for(const n of [1,-2,1])add(Math.abs(n)*turn*tilt,Math.sign(n)*weave/turn);
  }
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
    // Bound the derivative of the combined eased climb and side hump.
    if(crest&&approach>1.55&&!rolling){
      // Two eased grades meet horizontally at a crest or trough.
      const half=approach/2,run=half-.17;
      const peak=clamp(crest,Math.max(0,height)-.36*run,Math.min(0,height)+.36*run);
      const u=2*t,dist=(u<=1?u:2-u)*half;
      const ease=dist<.17?dist**2/.34:dist>run?run-(half-dist)**2/.34:dist-.085;
      const from=u<=1?0:height;
      p.y=from+(peak-from)*ease/run;
    }else if(crest){
      const amplitude=Math.max(0,(.34*approach-1.5*Math.abs(height))/Math.PI);
      p.y+=Math.sign(crest)*Math.min(Math.abs(crest),amplitude)*Math.sin(Math.PI*t)**2;
    }
    // On long wings crest on the climb, dip, then rise into the berth.
    if(rolling&&approach>2.2){
      const wave=Math.min(.145,approach*.036);
      p.y+=wave*Math.sin(2*Math.PI*t)*Math.sin(Math.PI*t);
    }
    return p;
  }
  return {at,length,width:extent};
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
  const clear=clearance({space,boxes,scale,y,glass});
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
  const widths=[[.03,.03],[.18,.73],[.85,.36],[.77,.85],[1,1]][index];
  const wings=widths.map(width=>({width}));
  const height=[.028,.095,.165,.215,.255][index];
  const plan=fitWings({...spec,wings,height,rolling:index>=3},limits,depth,clear,lead,mineFits);
  if(plan)return {...plan,mineOffset};
}

// The mine can impose an additional constraint on the level centre span.
// Ordinary builds need only the train, deck and fixture envelopes.
export function fitWings(spec,limits,depth,clear,lead=.18,mineFits){
  const minimum=mineFits ? .76 : .62;
  for(let d=depth;d>=minimum;d=d>minimum?Math.max(minimum,d-.085):0){
    const angle=Math.asin(Math.min(1,(d-turn-lead)/(2*turn)));
    const widthLimit=angle>=quarter?Infinity:radius+2*turn*(1-Math.cos(angle));
    const rise=.19*(d-turn+turn*quarter+radius-turn-lead-.43);
    const height=Math.sign(spec.height)*Math.min(Math.abs(spec.height),rise);
    if(mineFits&&!mineFits(height,d))continue;
    function fit(i){
      const {width,crest,weave,deck}=spec.wings[i];
      const start=radius+width*(Math.min(widthLimit,limits[i])-radius);
      // Keep the unblocked wing intact. Try a modest eased hump before
      // surrendering width. The grade limiter in wing bounds its slope.
      const waves=weave>0?[.88,.64,.42,.25]:[.88];
      for(let w=start;w>=radius;w=w===radius?0:Math.max(radius,w-.065)){
       for(const wave of waves)for(const hump of (mineFits?[0]:crest?[crest,0,.15]:[0,.15])){
        const side=wing(i?1:-1,w,d,height,spec.rolling,lead,weave,hump,wave);
        if(!side)continue;
        // Decorative fixtures may overhang the sides of the main bridge.
        const extra=deck?side.length*.44:0;
        if(extra&&side.length-extra<spec.bays*spec.span/2+.28)continue;
        let ok=true;
        if(side.width>limits[i]+1e-6)continue;
        for(let t=0;t<side.length+.02;t+=.02){
          const s=Math.min(t,side.length);
          const berth=spec.bridge&&side.length-s<.69;
          const fits=mineFits?clear(side.at(s),.17,berth?.26:.08,berth?.45:.27)
            :trackClear(clear,side,s,spec,extra);
          if(!fits){ok=false;break}
        }
        if(ok)return {...side,extra,lifted:hump>crest};
       }
      }
    }
    const left=fit(0),right=fit(1);
    if(!left||!right)continue;
    const flat=left.length+right.length;
    const variant=spec.wings.some(b=>b.weave)?'slalom':left.extra?'triple deck':'bends';
    const spans=[];
    if(left.extra)spans.push(left.extra);
    if(right.extra)spans.push(flat-right.extra);
    return {variant,lifted:left.lifted||right.lifted,flat,spans,centre:left.length,height,depth:d,width:Math.max(left.width,right.width),
      at:s=>s<=left.length?left.at(s):right.at(flat-s)};
  }
}


export function hasRoomBounds(space){
  return !!space?.scanned&&!space.tooClose&&[space.x0,space.x1,space.z1].every(Number.isFinite);
}

export function clearance({space,boxes,scale,y,glass}){
  const {floorY,ceilY}=verticalBounds(space,y);
  const floor=(floorY-y)/scale,ceiling=(ceilY-y)/scale;
  const obstacles=furnitureBoxes(boxes,space,glass,y).map(({min,max})=>({
    min:new Vector3(min.x,min.y-y,min.z-glass).divideScalar(scale),
    max:new Vector3(max.x,max.y-y,max.z-glass).divideScalar(scale)
  }));
  function clear(p,r,below,above){
    if(p.y-below<floor||p.y+above>ceiling){
      clear.reason=p.y-below<floor?'floor':'ceiling';
      return false;
    }
    const near=Math.max(wallSkin/scale,p.z-r);
    const hit=obstacles.some(({min,max})=>{
      return p.x+r>=min.x&&p.x-r<=max.x&&p.y+above>=min.y&&p.y-below<=max.y&&
        p.z+r>=min.z&&near<=max.z;
    });
    if(hit)clear.reason='furniture';
    return !hit;
  }
  return clear;
}
