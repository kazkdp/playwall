import { V,clamp } from './layout.js';

export function chimes(l,start,end,d){
  const length=end.z-start.z,n=clamp(Math.round(length/.094),3,8);
  const keys=Array.from({length:n},(_,i)=>{
    const lift=(i%2===0?.052:-.043)*(d.chimes==='plum'?-1:1);
    return {p:V(start.x,start.y+lift,start.z+(i+.5)*length/n),lift,set:false,flash:0};
  });
  return {start,end,length,keys,plum:d.chimes==='plum',left:n};
}
export function sampleKeys(f,u,out){
  out.lerpVectors(f.start,f.end,u);
  out.y+=f.keys[clamp(Math.floor(u*f.keys.length),0,f.keys.length-1)].lift;
  return out;
}

// A tap seats a high key or springs a low one up. A new downstroke or squeeze is needed for every note.
export function tap(s,dt){
  const f=s.track.chimes,e=s.track.edges[0];
  for(const key of f.keys){
    key.flash=Math.max(0,key.flash-dt*2.8);
    if(key.set){
      key.lift*=Math.exp(-dt*32);
      key.p.y=f.start.y+key.lift;
    }
  }
  for(const h of s.palms){
    if(!h.seen||h.locked||h.held||h.passenger)continue;
    const p=h.press?h.contact:h.p;
    const i=Math.floor((p.z-f.start.z)/f.length*f.keys.length),key=f.keys[i];
    if(!key||Math.abs(p.x-key.p.x)>.106)continue;
    const y=key.p.y;
    if(h.press?Math.abs(p.y-y)>.046:
      h.grip||h.prev.y<=y+.026||p.y>y+.026||p.y<y-.072)continue;
    key.flash=1;s.emit('mallet',key.p,i);h.buzz?.(.13,25);
    if(key.set)continue;
    key.set=true;
    if(!--f.left){e.linked=true;s.emit('flower',key.p)}
  }
  // The front dancer plays the keys again as the line goes by.
  if(e.linked)for(const a of s.folk)if(a.edge===e&&a.mode==='walk'){
    const i=Math.min(f.keys.length-1,Math.floor(a.u*f.keys.length)),key=f.keys[i];
    if(key&&!key.sung){key.sung=true;key.flash=1;s.emit('mallet',key.p,i)}
  }
}
