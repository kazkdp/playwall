import { V,clamp } from './layout.js';

export function lantern(l,start,end,d){
  const length=end.z-start.z,n=clamp(Math.round(length/.055),6,14);
  const rest=n*.009,side=-l.sign;
  return {start,end,n,length,rest,side,blue:d.lantern==='moon',open:0,held:0,recover:false,
    ring:V(start.x+side*.098,start.y-.025,start.z+rest)};
}
export function sampleLantern(f,u,out){
  out.lerpVectors(f.start,f.end,u);
  out.z=Math.min(out.z,f.ring.z);
  return out;
}

// Each hoop has a stop. The free end stays exactly where it was let go,
// even part way through a pleat. Regrip anywhere round the pull ring.
export function unfold(s){
  const f=s.track.lantern,e=s.track.edges[0];
  if(e.linked)return;
  for(const h of s.palms){
    if(h.held===f&&!h.grip){h.held=null;f.held=0}
    if(!h.seen||h.passenger||h.locked)continue;
    if(h.press&&!h.held&&!f.held&&h.contact.distanceTo(f.ring)<.069){
      h.held=f;f.held=h.bit;f.recover=true;
    }
    if(h.held!==f)continue;
    if(f.recover){f.offset=f.ring.z-h.contact.z;f.recover=false}
    const was=Math.floor(f.open*f.n);
    const reach=f.length-f.rest;
    f.open=clamp((h.contact.z+f.offset-f.start.z-f.rest)/reach,f.open,1);
    if(f.open>1-.012/reach)f.open=1;
    f.ring.z=f.start.z+f.rest+reach*f.open;
    if(Math.floor(f.open*f.n)>was){s.emit('pleat',f.ring);h.buzz?.(.12,18)}
    if(f.open===1){
      e.linked=true;h.held=null;f.held=0;h.press=false;
      s.emit('click',f.ring,2);return;
    }
  }
}
