import { V,clamp } from './layout.js';
import { grasp,release } from './handholds.js';

export function arch(l,start,end,d){
  const length=end.z-start.z,n=length>.54?7:length>.37?5:3,rise=.11*length;
  const blocks=Array.from({length:n},(_,i)=>{
    const u=(i+.5)/n,crown=i===(n>>1);
    const y=start.y+rise*4*u*(1-u),dy=crown?.103:-.081-.023*Math.sin(Math.PI*u);
    return {crown,y,dy,held:0,p:V(start.x-l.sign*.061,y+dy,start.z+length*u)};
  });
  return {start,end,length,rise,blocks,left:n,red:d.arch==='carnelian'};
}
export const nextStone=f=>f.blocks.find(b=>b.dy&&(!b.crown||f.left===1))?.p;
export function sampleArch(f,u,out){
  out.lerpVectors(f.start,f.end,u);
  out.y+=4*f.rise*u*(1-u)+f.blocks[clamp(Math.floor(u*f.blocks.length),0,f.blocks.length-1)].dy;
  return out;
}

// Lift the hanging stones on their vines in any order. Only the crown
// goes down, and its seat is open only once both sides are in place.
export function setStones(s){
  const f=s.track.arch;
  if(!f.left)return;
  for(const h of s.palms){
    for(const b of f.blocks){
      if(!b.dy||b.crown&&f.left!==1||!grasp(h,b))continue;
      const dir=b.crown?-1:1;
      b.dy=dir*Math.min(0,dir*b.dy+Math.max(0,dir*h.offset.y));
      if(Math.abs(b.dy)<.007){
        b.dy=0;f.left--;release(h,b);
        if(!f.left)s.track.edges[0].linked=true;
        s.emit(b.crown?'keystone':'mason',b.p);
      }
      b.p.y=b.y+b.dy;
      break;
    }
  }
}
