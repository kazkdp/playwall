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
  const dx=(x-row.blocked)*.235;
  const pose=motion(row,time);
  switch(row.hazard) {
    case 'hammer': return Math.abs(dx-ARM*Math.sin(pose))-.13;
    case 'puncher': return .114-.158*pose-dx*row.blocked-.076;
    case 'ball': return Math.hypot(Math.max(0,Math.abs(dx)-.068),Math.max(0,pose-.139))-BALL;
    default: return Math.abs(dx)-.54*.235;
  }
}
