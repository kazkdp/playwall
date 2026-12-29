import { profiles } from './remains.js';

// Pour small balls into a vessel one at a time. Each one takes the lowest of
// a few random places, as they do in life, so the base is full, no two layers
// look alike and nothing overlaps. Balls nobody can see are left out.
const cache=new Map();
function inside(path,y){
  for(let i=1;i<path.length;i++){
    const [r,h]=path[i],[a,b]=path[i-1];
    if(h>=y&&h>b)return y<b?a:a+(r-a)*(y-b)/(h-b);
  }
  return 0;
}
export function pack(m,r,gap=r){
  const key=[m.shape,r,gap].join();
  if(cache.has(key))return cache.get(key);
  let seed=9173;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const path=profiles[m.shape], ball=!path, wall=.004, d=2*gap;
  // Widest distance from the middle at a height, for the centre of a ball.
  const room=y=>ball?Math.sqrt(Math.max(0,(.9*m.r-r)**2-y*y)):Math.min(inside(path,(y-r*.6)/m.half),inside(path,(y+r*.6)/m.half))*m.r-wall-r;
  const bottom=ball?-.9*m.r+r:-m.half+wall+r, top=ball?.55*m.r:m.half*(m.shape==='jug'?.44:.66);
  const balls=[];
  for(let misses=0;misses<6&&balls.length<900;){
    let best=null;
    for(let k=0;k<26;k++){
      const a=random()*2*Math.PI, R=m.r*(k%2?1:Math.sqrt(random()));
      let y=ball?0:bottom, x=0, z=0;
      // Settle: a higher place may be narrower or wider, so look twice.
      for(let pass=0;pass<4;pass++){
        const w=Math.min(R,room(y));
        x=Math.cos(a)*w;z=Math.sin(a)*w;
        let high=ball?Math.max(bottom,-Math.sqrt(Math.max(0,(.9*m.r-r)**2-w*w))):bottom;
        for(let j=Math.max(0,balls.length-90);j<balls.length;j++){
          const b=balls[j], q=(b[0]-x)**2+(b[2]-z)**2;
          if(q<d*d)high=Math.max(high,b[1]+Math.sqrt(d*d-q));
        }
        if(Math.abs(high-y)<1e-5)break;
        y=high;
      }
      if(room(y)>0&&(!best||y<best[1]))best=[x,y,z];
    }
    if(!best||best[1]>top){misses++;continue;}
    balls.push(best);
  }
  const high=Math.max(...balls.map(b=>b[1]));
  const seen=balls.filter(([x,y,z])=>Math.hypot(x,z)>room(y)-2.1*gap||y<bottom+2.4*gap||y>high-3.4*gap);
  const out=new Float32Array(seen.flat());
  cache.set(key,out);
  return out;
}
