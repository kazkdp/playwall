import { V,clamp } from './layout.js';

export function ice(l,start,end,d){
  const length=end.z-start.z,n=clamp(Math.round(length/.05),5,15);
  const floes=Array.from({length:n},(_,i)=>({
    p:V(start.x,start.y+.022,start.z+length*(i+.5)/n),clear:0,
  }));
  return {start,end,length,floes,violet:d.ice==='iris',left:n};
}
export function sampleIce(f,u,out){
  out.lerpVectors(f.start,f.end,u);
  const tile=f.floes[clamp(Math.floor(u*f.floes.length),0,f.floes.length-1)];
  out.y+=.018*(1-tile.clear);
  return out;
}

// Measure distance rubbed, never speed or time spent hovering. Test the
// whole stroke against each snowy patch, including a sweep in reverse.
export function wipe(s){
  const f=s.track.ice;
  if(!f.left)return;
  for(const h of s.palms){
    if(!h.seen||h.passenger||h.held||h.locked||h.grip||(!h.controller&&h.n.y>-.32))continue;
    const a=h.prev,b=h.p,dx=b.x-a.x,dz=b.z-a.z,d2=dx*dx+dz*dz;
    if(!d2||Math.max(Math.abs(a.y-f.start.y-.025),Math.abs(b.y-f.start.y-.025))>.059)continue;
    let sounded=false;
    for(const tile of f.floes){
      if(tile.clear===1)continue;
      const x=tile.p.x-a.x,z=tile.p.z-a.z,t=clamp((x*dx+z*dz)/d2,0,1);
      if(Math.abs(x-dx*t)>.093||Math.abs(z-dz*t)>.056)continue;
      tile.clear=Math.min(1,tile.clear+Math.sqrt(d2)/.033);
      if(tile.clear===1){
        if(!sounded)s.emit('frost',tile.p);
        sounded=true;f.left--;
        if(!f.left){s.track.edges[0].linked=true;s.emit('chime',tile.p);return}
      }
    }
  }
}
