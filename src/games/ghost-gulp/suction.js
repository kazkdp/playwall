import { royal } from './cast.js';
import { releaseGrip, resistance } from './encounters.js';
import { destination } from './flight.js';
import { clamp, smooth } from './math.js';

// Contact follows the axis of the actual flared lip. Once a skirt has
// caught, hand jitter has a little slack. Radial assistance never reaches
// around the player or across the room to an unrelated target.
export function contact(g,ray,power=0,pad=0) {
  const x=g.x-ray.x,y=g.y-ray.y,z=g.z-ray.z;
  const along=x*ray.dx+y*ray.dy+z*ray.dz;
  if(along<-.17 || along>4 || ray.dz>.34) return 0;
  const dist=Math.sqrt(Math.max(0,x*x+y*y+z*z-along*along));
  const width=.039+g.r*.79+Math.max(0,along)*(.132+.058*g.strain)
    +power*.135+pad;
  return clamp((width-dist)/(.46*width));
}

function dodge(g,events) {
  g.flee=1; g.cooldown=1.64;
  events?.('dodge',g);
}

export function drawIn(s,g,ray,dt,events) {
  const boss=royal(g.kind);
  g.cooldown=Math.max(0,g.cooldown-dt);
  const boost=boss?0:s.pressure*(s.accent>=15?1.46:s.accent>=12?1.23:1);
  const pad=s.quiet>6?.052:0;
  // The king braces at each new post before the next pull. A hose parked
  // at the centre can't win as he crosses it.
  const braced=!boss || Math.abs(g.tx-g.x)<.12;
  const hit=braced && ray?.on?contact(g,ray,boost,pad):0;
  if(!g.reel) {
    if(hit) {
      if(!g.strain && g.age>g.chirp) {
        events?.('squeak',g);g.chirp=g.age+.78;
      }
      g.grace=.112;
      g.strain=clamp(g.strain+dt*(.42+.58*hit)*(1+.61*boost)*(boss?resistance(s,g):1)/g.role.effort);
      if(boss && g.grips<2 && g.strain>=(g.grips+1)*.31) {
        g.grips++;
        g.grace=0;
        destination(s,g);
        releaseGrip(s,g);
        events?.('slip',g);
      }
      if(boss && !g.crown && g.strain>=.81) {
        g.crown=.001;
        events?.('crown',g);
      }
      if(g.strain>=1) {
        g.reel=.001;
        events?.('gulp',g);
      }
    } else {
      g.grace=ray?.on?g.grace-dt:0;
      if(g.grace<=0) {
        const held=boss?g.grips*.31:0;
        if(!boss && !g.cooldown && !g.exit && s.phase==='play' && s.quiet<5) {
          const near=ray?.on && contact(g,ray,0,.09) && g.role.flight==='tease';
          if(g.strain>.16 || near) dodge(g,events);
        }
        g.strain=Math.max(held,g.strain-dt*(boss?.29:2.32));
      }
    }
  }
  if(g.reel && ray) {
    // Slow at the cheeks. The last few centimetres snap into the inlet.
    const stuck=smooth((g.reel-.52)/.1)*(1-smooth((g.reel-.71)/.09));
    const previous=g.reel;
    g.reel+=dt*(1-(g.kind===1?.79:.66)*stuck)/(boss?.76:g.kind===1?.51:.367);
    if(previous<.54 && g.reel>=.54) events?.('jam',g);
    s.jam=Math.max(s.jam,stuck);
  }
  if(g.crown) g.crown=clamp(g.crown+dt*2.42);
  // Damped extension and lateral lag are separate from capture credit.
  // A release actually recoils even if boss progress was banked.
  const load=(hit || g.grace>0 || g.reel)?smooth(g.strain*1.73):0;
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
  return hit?hit+.35*g.strain:0;
}
