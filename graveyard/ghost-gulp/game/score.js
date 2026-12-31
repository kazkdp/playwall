import { clamp } from './math.js';

// One envelope sampled by the surface, column, vacuum, audio and controller.
// Keep a little liquid in flight after the last cell breaks.
export function swallow(s,dt,ray,hand) {
  if(!ray) {s.straw=s.pull=0;return;}
  const target=clamp(Math.sqrt(s.flow/.37));
  s.pull+=(target-s.pull)*(1-Math.exp(-dt*(target>s.pull?64:17)));
  if(s.flow>.025) s.tail=.32;
  else s.tail=Math.max(0,s.tail-dt);
  s.straw=ray.on?clamp(s.tail*4)*(1-target)**2:0;
  if(s.flow>.001 && s.elapsed>=s.pulse) {
    const lobe=.5+.5*Math.sin(21*s.elapsed+Math.cos(9*s.elapsed));
    hand.buzz?.((.068+.21*lobe)*target,53);
    s.pulse=s.elapsed+.055+.032*lobe;
  }
}
