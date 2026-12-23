import { smooth, unit } from './rope.js';
import { BEAT } from './race.js';

// Only the presentation follows these envelopes. Never feed a pose, a
// sound, or the demo pull back into the drum or the race clock.
export function cues() {
  const c={
    hint:0, press:0, tension:0, lift:0, go:0, signal:0, sprint:0, catch:0, release:0,
    light:{value:0}, charge:{value:0}, top:{value:0}, reset:{value:0},
  };
  let age=0, spring=0, velocity=0, stroke=0, lastRound=-1;
  c.step=(race,rope,dt)=>{
    if(race.round!==lastRound) {
      lastRound=race.round;
      age=velocity=spring=stroke=0;
    }
    age+=dt;
    // Dissolve the summit into the river without a sudden backwards scroll.
    c.reset.value=race.round?1-smooth(age/.36):0;
    const ready=race.phase==='ready' || race.phase==='prize';
    const active=race.phase==='race';
    const countdown=race.phase==='count';
    const cycle=(race.phase==='prize'?Math.max(0,race.phaseTime-1.65):age)%4.6;
    const pull=cycle%1.16;
    // Two slow mime pulls, then a pause for the player to try.
    c.hint=ready && !rope.owner && cycle<2.32
      ? smooth(pull/.38)*(1-smooth((pull-.53)/.52)):0;
    const distance=unit(rope.pull/Math.max(.001,.31*dt));
    c.tension+=(distance-c.tension)*(1-Math.exp(-dt*16));
    c.press+=((rope.owner?1:0)-c.press)*(1-Math.exp(-dt*22));
    stroke=rope.stroke?1:Math.max(0,stroke-dt*3.4);
    const target=active?c.tension*.009+stroke*.009:0;
    // A short, damped rebound independent of the display refresh rate.
    const f=Math.exp(-13*dt), d=spring-target, v=velocity+13*d;
    spring=target+(d+dt*v)*f;
    velocity=(velocity-13*dt*v)*f;
    c.lift=spring;
    c.go=active?Math.sin(Math.PI*unit(race.time/.54)):0;
    c.signal=countdown?Math.sin(Math.PI*unit((race.phaseTime%BEAT)/.34)):0;
    c.sprint=smooth((race.lead-78)/20);
    const elapsed=race.phase==='celebrate'?race.phaseTime:0;
    c.catch=Math.sin(Math.PI*unit((elapsed-.56)/.47));
    // Lower the empty basket as the winner steps over its front rim.
    c.release=smooth(elapsed/.35)*(1-smooth((elapsed-3.69)/.44));
    c.light.value=(active ? .24 : .08)+.64*c.go+.37*c.signal;
    c.charge.value=active?unit((race.boost>0 ? .54:0)+race.burst+.36*c.tension):0;
    c.top.value=c.sprint;
  };
  return c;
}
