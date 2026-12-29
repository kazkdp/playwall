// Track-relative offsets in metres. Both the contact check and the renderer
// sample the same pose, even when tracking pauses mid-swing.
export const PIVOT=.344, ARM=.265, BALL=.072, RING_Y=.266;

export function motion(row,time) {
  const a=time*4.6+row.d;
  if (row.hazard==='hammer') return row.blocked*.54*(.5-.5*Math.cos(a));
  if (row.hazard==='puncher') return Math.max(0,Math.min(1,.5+1.25*Math.cos(a)));
  if (row.hazard==='ball') {
    const phase=(time*1.03+row.d)%1;
    return .08+.96*phase*(1-phase);
  }
  return 0;
}

export function clearance(row,time,x) {
  // Positive for a clear pass. Rolled edges on the rubber skirt give some grace.
  const dx=(x-row.blocked)*.235-shift(row,time);
  const pose=motion(row,time);
  switch(row.hazard) {
    case 'crusher': case 'mole': case 'boot': case 'scissors': case 'fountain':
      if (beat(row,time)<.47) return Infinity;
      break;
    case 'donut': if (Math.abs(dx)<.043) return Infinity;
      break;
    case 'hammer': return Math.abs(dx-ARM*Math.sin(pose))-.13;
    case 'puncher': return .114-.158*pose-dx*row.blocked-.076;
    case 'ball': return Math.hypot(Math.max(0,Math.abs(dx)-.068),Math.max(0,pose-.139))-BALL;
  }
  return Math.abs(dx)-.54*.235;
}

export const MACHINES=['roller','sweeper','mole','trap','boot','scissors','flippers','belt','fan','crusher'];
export const GAGS=['banana','jelly','balloons','sleeper','donut','popcorn','pins','duck','fountain','cake'];
export const STUNTS=['pinball','wall','trampoline','tyre','crate','seesaw'];

export function beat(row,time) {
  return .5+.5*Math.cos(time*4.5+row.d);
}

export function shift(row,time) {
  switch(row.hazard) {
    case 'roller': case 'sleeper': case 'duck': case 'trampoline': case 'tyre':
      return .034*Math.sin(time*4+row.d);
    default: return 0;
  }
}
