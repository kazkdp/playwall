import { fight, grip, REACH, snap } from './chase.js';
import { SPLITTER } from './cast.js';
import { clamp, smooth } from './math.js';

// The thief can be reached from a little further, since it guards the wall.
const THIEF=1.5;

// Contact follows the axis of the actual flared lip, and ends where the
// visible swirl does. Never reaches around the player to another target.
export function contact(g,ray,power=0,reach=REACH) {
  const x=g.x-ray.x,y=g.y-ray.y,z=g.z-ray.z;
  const along=x*ray.dx+y*ray.dy+z*ray.dz;
  if(along<-.065 || along-g.r>reach+.5*power) return 0;
  const dist=Math.sqrt(Math.max(0,x*x+y*y+z*z-along*along));
  const width=.05+g.r*.8+Math.max(0,along)*.11+power*.075;
  return clamp((width-dist)/(.46*width));
}

// Hook, fight, gulp. One fight at a time, unless a vortex is running.
export function drawIn(s,g,ray,dt,events) {
  const boost=s.pressure*(s.accent>=9?1.46:s.accent>=7?1.23:1);
  let pull=0;
  if(!g.reel) {
    if(!g.hooked) {
      const busy=boost<.5 && s.ghosts.some(h=>h.live && h.hooked && !h.reel);
      pull=ray?.on && !busy && !(g.wall && g.knock<1.35)?contact(g,ray,boost,g.thief?THIEF:REACH):0;
      if(pull<.22) pull=0;
      if(pull && !g.hold && g.age>g.chirp) {events?.('squeak',g);g.chirp=g.age+.78;}
      g.hold=pull?g.hold+dt:0;
      if(g.hold>=.14) {
        g.hooked=true;g.wall=null;g.fright=0;g.act='';
        g.state=g.thief?g.state:'fight';
        g.strain=Math.max(.02,g.worn);
        g.surge=.12;g.slack=0;
        events?.('hook',g);
      }
    } else {
      pull=grip(g,ray);
      if(pull) {
        g.slack=0;
        g.strain=clamp(g.strain+dt*pull*(1+.8*boost)/fight(g));
        if(g.strain>=1 && g.kind===SPLITTER) g.burst=true;
        else if(g.strain>=1) {
          g.reel=.001;
          if(g.helper) g.brace=.27;
          events?.('gulp',g);
        }
      } else if((g.slack+=dt)>.5) snap(s,g,events);
    }
  }
  if(g.brace>0) g.brace=Math.max(0,g.brace-dt);
  else if(g.reel && ray) {
    // Slow at the cheeks. The last few centimetres snap into the inlet.
    const stuck=smooth((g.reel-.52)/.1)*(1-smooth((g.reel-.71)/.09));
    const previous=g.reel;
    g.reel+=dt*(1-(g.kind===1?.79:.66)*stuck)/(g.kind===1?.51:.367);
    if(previous<.54 && g.reel>=.54) events?.('jam',g);
    s.jam=Math.max(s.jam,stuck);
  }
  // Damped extension and lateral lag are separate from capture credit.
  const load=g.reel?1:g.hooked?.42+.4*smooth(g.strain)+.18*g.heave:0;
  g.spring+=dt*((load-g.tension)*225-20*g.spring);
  g.tension=clamp(g.tension+g.spring*dt);
  const winding=boost*g.tension*(1-smooth(g.reel*1.4));
  g.orbit+=(winding-g.orbit)*(1-Math.exp(-dt*12));
  if(ray) {
    const d=Math.hypot(g.x-ray.x,g.y-ray.y,g.z-ray.z);
    const side=(g.x-ray.x)*ray.dz-(g.z-ray.z)*ray.dx;
    const lift=(g.y-ray.y)-ray.dy*d;
    const desired=clamp((side+.6*lift)*3,-.45,.45);
    g.whip+=(desired-g.whip)*(1-Math.exp(-dt*9));
  }
  return g.hooked||g.reel?1+g.strain:pull;
}
