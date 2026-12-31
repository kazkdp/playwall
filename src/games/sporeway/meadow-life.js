import { V,ease } from './layout.js';
import { gust } from './landscape.js';

// Read the procession without adding scenery state to the fixed-step
// simulation. Keep the gust and celebration continuous between puzzles.
export function meadowLife(l,home){
  const uniforms={breeze:{value:V()},alarm:{value:0},neighbours:{value:0},
    beacon:{value:0},parade:{value:-2},hoist:{value:0}};
  let lastTime=-1,rescue=-10,finish=-10,wasFalling=false;
  function approach(u,to,k,dt){
    u.value+=(to-u.value)*Math.min(1,k*dt);
  }
  function update(s,seeds){
    const time=s.world.time,season=time-(home?1.1:0);
    const dt=lastTime<0?0:Math.min(.1,time-lastTime);
    lastTime=time;
    uniforms.breeze.value.set(gust(season-.49),gust(season),gust(season+.94));
    const village=s.world.villages[3];
    uniforms.beacon.value=village.count?ease((time-village.arrivedAt)*2.8):0;
    const bird=s.bird.mode;
    const warning=bird!=='away'&&bird!=='retreat'&&!s.bird.done;
    approach(uniforms.alarm,warning?1:0,warning?8:2.7,dt);
    approach(uniforms.neighbours,s.arrived*2>=s.folk.length&&!warning?1:0,warning?11:3.9,dt);
    // A fall only shakes the nearer plant. Don't reset the same flight
    // every tick when several passengers spill off one board.
    let falling=false;
    for(const a of s.folk)if(a.mode==='fall' && (a.from.z>l.depth*.5)===home)falling=true;
    if(falling&&!wasFalling&&time-rescue>5.4)rescue=time;
    wasFalling=falling;
    if(s.phase==='celebrate')finish=time-s.cheer;
    const age=time-finish;
    uniforms.parade.value=age<3.2?(age-(home?.47:0))*.84:-2;
    const cycle=(time/12.6+(home?.24:0))%1;
    uniforms.hoist.value=ease((cycle-.08)/.32)*ease((.94-cycle)/.31);
    seeds(s,season%18,time-rescue,age);
  }
  return {uniforms,update};
}
