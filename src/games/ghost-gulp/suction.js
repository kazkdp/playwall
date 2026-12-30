import { TUNE } from './soup.js';

// Ray starts at the moving brass rim, in glass coordinates.
export function aim(p,ray,y) {
  const flat=Math.hypot(ray.dx,ray.dz);
  if(flat>.001) {p.dx=ray.dx/flat;p.dz=ray.dz/flat;}
  const range=ray.dy<0?Math.min(TUNE.reach,Math.max(0,ray.y-y)*flat/-ray.dy):TUNE.reach;
  p.x=ray.x+p.dx*range;p.z=ray.z+p.dz*range;
}

import { clamp, smooth } from './math.js';
import { cellX, cellZ } from './soup.js';

// All members are credited together. Queue the actual swallows so the
// slow cheek compression and the note at release never overlap a second pop.
export function queue(s) {
  for(let i=0;i<s.batch.length;i++) {
    const w=s.batch[i];
    s.lastPop=w.popAt=Math.max(s.elapsed+.57,s.lastPop+.18);
    w.index=i;w.triple=s.batch.length===3 && i===2;
    w.reel=.001;w.popped=false;
  }
}

export function reel(s,dt,event) {
  s.jam=0;s.kick=Math.max(0,s.kick-6*dt);
  for(const w of s.ghosts) if(w.reel) {
    const left=w.popAt-s.elapsed;
    const previous=w.reel;
    // Slow at the cheeks, then snap the last few centimetres into the lip.
    w.reel=left>.24?.001+.54*smooth((.57-left)/.33):
      left>.10?.541+.14*(.24-left)/.14:.681+.319*smooth(1-left/.10);
    if(previous<.54 && w.reel>=.54) event?.('jam',w);
    s.jam=Math.max(s.jam,smooth((w.reel-.49)*12)*(1-smooth((w.reel-.71)*9)));
    if(left<=0) {
      w.reel=0;w.popped=true;s.kick=1;s.inside++;
      event?.('pop',w);
    }
  }
}

// The far rim goes first. A travelling crest follows the shrinking
// shoreline into the intake. Nothing flows through an excluded cell.
export function finish(s,dt) {
  const g=s.grid;
  if(!s.draining) {
    s.draining=true;
    let far=.001;
    for(let k=0;k<g.soup.length;k++) {
      const d=Math.hypot(cellX(g,k)-s.spot.x,cellZ(g,k)-s.spot.z);
      g.arrival[k]=d;
      if(g.soup[k]) far=Math.max(far,d);
    }
    for(let k=0;k<g.soup.length;k++) g.arrival[k]=1-g.arrival[k]/far;
  }
  const fraction=clamp(s.time/1.2);
  let taken=0;
  for(let k=0;k<g.soup.length;k++) if(g.soup[k]) {
    const was=g.soup[k];
    g.soup[k]=Math.min(was,1-smooth((fraction-.8*g.arrival[k])*5));
    taken+=was-g.soup[k];
  }
  s.flow=clamp(taken*.0064/Math.max(.001,dt),0,.42);
  s.fill+=(1-s.fill)*fraction;
}
