// Drive synthetic poses through tracking, aiming, impact, and the clear transition.
import { makeRally } from './rally.js';
import { BUBBLE } from './physics.js';

export function play(width=1.1,height=.66,eye=1.35,still=false) {
  let misses=0,broken=0;
  const g=makeRally(width,height,0,{
    sound(name){if(name==='recover') misses++;}, burst(){broken++;},
  },eye);
  const {state}=g,{stage:s,orb:b,head}=state;
  const palm={x:-.14,y:-.19,z:eye-.44},normal={x:0,y:0,z:-1};
  const input=[{id:'left',hand:true,shape:{palm,normal}}];
  let elapsed=0;
  for(;elapsed<72*(still?6:160) && s.number===1;elapsed++) {
    const t=s.tiles.find(o=>o.alive && !o.crack);
    if(t && !still) {
      const x=t.x/(6.8*s.dx),y=t.y/(4.8*s.dy);
      // At the corners the swing supplements the tilt.
      const f=1+Math.sqrt(Math.max(0,1-x*x-y*y));
      normal.x=x/f; normal.y=y/f;
      const tap=state.phase==='incoming' && b.p.z>eye-.92;
      palm.z+=tap?-.14/72:Math.min(.14/72,eye-.44-palm.z);
      if(x*x+y*y>1 && tap) {
        const k=(1-1/Math.hypot(x,y))/1.3;
        palm.x+=k*x/72; palm.y+=k*y/72;
      } else if(!tap) {
        palm.x+=(-.14-palm.x)*.25; palm.y+=(-.19-palm.y)*.25;
      }
    }
    g.update(1/72,input);
    if(b.p.distanceTo(head)<BUBBLE+b.r-1e-6) throw Error('head clearance');
    if(b.p.z<=0 && (Math.abs(b.p.x)+b.r>width/2 || Math.abs(b.p.y)+b.r>height/2))
      throw Error('hidden ball');
  }
  return {width,height,eye,still,returns:state.returns,broken,misses,seconds:elapsed/72,cleared:s.number>1};
}
if(import.meta.main) console.table([play(),play(.6,.4,.88),play(2.8,1.8,2.2),play(1.1,.66,1.35,true)]);
