import { clamp, contact } from './score.js';

// Keep the mitten in the familiar start position, clear of the right
// corner. The two response radii total 25.1 cm even on a narrow rail.
export function mittenX(x,scale,replay) {
  return replay?Math.min(x+.014,.294*scale-.262):x+.014;
}

// Each palm has to leave the pair of cones before its next tap.
// Reacquiring tracking on a cone never triggers a blast.
function away(p,centre){
  return (p.x-centre.x)**2+(p.y-centre.y)**2+(p.z-centre.z)**2>.114**2;
}
export function percussion() {
  let free=false;
  return function tap(hand,cones) {
    if(!hand.tracked){free=false;return -1;}
    const a=contact(hand,cones[0],.085,false),b=contact(hand,cones[1],.085,false);
    const play=free&&(a||b)&&hand.speed>.045;
    // Release depends on where the palm ends, even if its path began
    // inside a cone. This lets a quick lift re-arm the next downbeat.
    free=away(hand,cones[0])&&away(hand,cones[1]);
    return play?(a&&(!b||hand.x<=0)?0:1):-1;
  };
}

export function mirror() {
  const glove={lift:0,swing:0,wave:0};
  let dir=0,travel=0,elapsed=0,back=0;
  function read(p,base,dt){
    const lift=p.tracked?clamp((p.y-base.y+.28)/.34):0;
    const dx=p.tracked?p.x-p.px:0;
    const k=1-Math.exp(-dt*17);
    glove.lift+=(lift-glove.lift)*k;
    glove.swing+=(Math.max(-1,Math.min(1,dx*2/Math.max(.01,dt)))-glove.swing)*k;
    glove.wave=Math.max(0,glove.wave-dt);
    elapsed+=dt;
    if(lift<.44||elapsed>.65){
      dir=travel=elapsed=back=0;
    } else if(Math.abs(dx)>.0008){
      if(!dir)dir=Math.sign(dx);
      if(dx*dir>0){
        travel+=Math.abs(dx);back=0;
      } else if((back+=Math.abs(dx))>.027){
        if(travel>.026)glove.wave=.8;
        elapsed=0;travel=back;back=0;dir=-dir;
      }
    }
    return glove;
  }
  return read;
}
