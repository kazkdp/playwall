import { V,clamp } from './layout.js';
import { grasp,release } from './handholds.js';

// Swing the crystal about the stem. Each bud catches the ray as it
// passes. Test the swept interval even when several buds pass in a frame.
export function prism(l,start,end,d){
  const length=end.z-start.z,n=clamp(Math.round(length/.109),3,7);
  const pivot=V(start.x-l.sign*.166,start.y+.064,start.z+length/2);
  const buds=Array.from({length:n},(_,i)=>{
    const p=V(start.x,start.y,start.z+length*(i+.5)/n);
    return {p,angle:Math.atan2(p.z-pivot.z,.166),lit:false,bloom:0};
  });
  const f={start,end,length,pivot,buds,p:V(),held:0,left:n,pink:d.prism==='peach',
    sign:l.sign,angle:buds[0].angle-.22};
  aim(f);return f;
}
function aim(f){
  f.p.copy(f.pivot);
  f.p.x+=f.sign*.059*Math.cos(f.angle);
  f.p.z+=.059*Math.sin(f.angle);
}
export function sampleBud(f,u,out){
  const i=clamp(Math.floor(u*f.buds.length),0,f.buds.length-1),bud=f.buds[i];
  out.lerpVectors(f.start,f.end,u);
  out.z=bud.p.z+(out.z-bud.p.z)*(.24+.76*bud.bloom);
  out.y-=.045*(1-bud.bloom);
  return out;
}
export function shine(s,dt){
  const f=s.track.prism;
  for(const bud of f.buds)if(bud.lit)bud.bloom=Math.min(1,bud.bloom+dt*4);
  if(!f.left)return;
  for(const h of s.palms){
    if(!grasp(h,f))continue;
    const old=f.angle;
    // A short tangential stroke, or leading the tip along the arc.
    const by=h.offset.z*Math.cos(old)-f.sign*h.offset.x*Math.sin(old);
    f.angle=clamp(old+by/.059,f.buds[0].angle-.22,f.buds.at(-1).angle+.22);
    aim(f);
    if(f.angle===old)continue;
    for(const bud of f.buds){
      if(bud.lit||bud.angle<Math.min(old,f.angle)-.055||bud.angle>Math.max(old,f.angle)+.055)continue;
      bud.lit=true;s.emit('prism',bud.p);h.buzz?.(.1,15);
      if(!--f.left){
        release(h,f);s.track.edges[0].linked=true;
        s.emit('flower',f.p);return;
      }
    }
  }
}
