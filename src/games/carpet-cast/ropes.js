import { Line3, Vector3 } from 'three';
import { clamp, clear, finite } from './placement.js';

const sides=['left','right'];
export const grip=h=>h.hand?h.shape?.curl:(h.active?1:0);
export const palm=h=>h.hand?h.shape?.palm:h;
export const valid=(p,eye,s)=>finite(p)&&p.y>s.floor+.04&&p.y<eye.y+.7&&eye.distanceTo(p)<1.35;

// A rope has a handle and room for two independent grips along its length.
// The same centreline drives rendering, contact and the next hand cue.
// TwoHandsGrabbable translates a rigid object from its first pointer.
// Here either fist can take the load below the other without select.
export function ropes(){
  const cords=sides.map((id,i)=>({
    id,sign:i?1:-1,p:new Vector3(),path:Array.from({length:4},()=>new Vector3()),
    count:0,near:false,held:false,offer:new Vector3(),showOffer:false,
  }));
  const holds=sides.map(id=>({id,p:new Vector3(),last:new Vector3(),
    cord:null,tip:false,source:null,high:0,lost:0,canTake:false}));
  const travel=new Vector3(),target=new Vector3(),point=new Vector3(),segment=new Line3();
  let side=0;
  const release=h=>{h.cord=null;h.lost=0;};
  function pause(){
    for(const h of holds)release(h);
    for(const c of cords){c.held=c.near=c.showOffer=false;c.count=0;}
  }

  function layout(b,dock,dt){
    for(const c of cords){
      const nodes=c.path;
      const anchor=nodes[0].copy(b.p);
      const x=c.sign*b.r*.84,y=.65*b.r;
      anchor.x+=x*Math.cos(b.tilt)-y*Math.sin(b.tilt);
      anchor.y+=x*Math.sin(b.tilt)+y*Math.cos(b.tilt);
      let low=null,high=null,tip=null;
      for(const h of holds){
        if(h.cord!==c)continue;
        if(h.tip)tip=h;
        else if(!low||h.p.y<low.p.y){high=low;low=h;}
        else high=h;
      }
      c.held=!!(tip||low);
      target.copy(dock);
      target.x+=c.sign*(b.r+.038);
      target.y+=.10-.16*b.depth;
      if(b.stage==='full'){
        // Keep the free end within reach even near the last pull.
        target.y=dock.y+.14;
        const upper=high||low;
        if(upper){
          target.copy(upper.p);
          target.y+=.095;target.x+=c.sign*.044;
        }
      }
      if(tip)c.p.copy(tip.p);
      else c.p.lerp(target,c.count?1-Math.exp(-15*dt):1);
      let n=1;
      if(low)nodes[n++].copy(low.p);
      if(high)nodes[n++].copy(high.p);
      nodes[n++].copy(c.p);
      c.count=n;
      // Offer the taut section below the lowest grip, never the floor.
      const end=nodes[1],length=end.distanceTo(anchor);
      const down=Math.min(.17,length*.62,Math.max(.04,end.y-dock.y+.20));
      c.showOffer=b.stage==='full'&&length>.105&&b.grips<2&&(!b.grips||c.held);
      c.offer.lerpVectors(end,anchor,down/Math.max(.001,length));
    }
  }

  function contact(h,pos,b){
    let cord=null,best=Infinity,tip=false;
    for(const c of cords){
      const occupied=holds.some(g=>g.cord===c&&g.tip);
      const d=c.p.distanceTo(pos);
      if(!occupied&&d<.115&&d<best){cord=c;best=d;tip=true;}
      if(b.depth<.08&&b.cargo===null&&c.id===h.id&&!occupied&&
        b.p.distanceTo(pos)<b.r+.05&&best>.115){
        cord=c;best=.115;tip=true;
      }
      if(b.stage!=='full'&&b.stage!=='boarding')continue;
      for(let i=1;i<c.count;i++){
        segment.set(c.path[i-1],c.path[i]);
        segment.closestPointToPoint(pos,true,point);
        const distance=point.distanceTo(pos);
        if(distance<.089&&distance<best&&point.distanceTo(c.p)>.052){
          cord=c;best=distance;tip=false;
        }
      }
    }
    if(cord){cord.near=true;h.tip=tip;}
    return cord;
  }

  function read(b,hands,eye,s,dt){
    travel.set(0,0,0);
    let n=0,pull=0;
    for(const c of cords)c.near=false;
    for(const h of holds){
      const input=hands.find(v=>v.id===h.id);
      const pos=input&&palm(input);
      if(!valid(pos,eye,s)||!Number.isFinite(grip(input))){
        if(h.cord&&(h.lost+=dt)>.65)release(h);
        continue;
      }
      if(b.carrier||b.stage==='raised')continue;
      if(!h.cord){
        const c=contact(h,pos,b);
        if(!c||grip(input)<.34||!clear(s,pos.x,pos.y,pos.z,.03))continue;
        h.cord=c;h.source=input.hand;h.last.copy(pos);h.p.copy(pos);
        h.high=pos.y+.008;
        input.buzz?.(.18,35);
      }
      if(h.source!==input.hand||grip(input)<.17||h.last.distanceTo(pos)>.20){
        release(h);
        continue;
      }
      if(h.lost||b.stage!=='full'){
        if(h.lost)h.last.copy(pos);
        h.high=pos.y+.008;
      }
      h.lost=0;
      // Take only new upward travel. Lowering the other hand cannot undo
      // a pull. Moving both together winds a single length of line.
      if(pos.y-h.high>pull){pull=pos.y-h.high;side=h.cord.sign;}
      h.high=Math.max(h.high,pos.y);
      travel.add(pos).sub(h.last);
      h.last.copy(pos);h.p.copy(pos);
      n++;
    }
    b.grips=n;b.tracked=n>0;
    travel.multiplyScalar(1/Math.max(1,n));
    if(b.stage==='full')travel.set(0,pull,0);
    if(b.stage==='boarding')travel.set(0,0,0);
    return travel;
  }
  return {cords,holds,read,layout,release,pause,side:()=>side};
}
