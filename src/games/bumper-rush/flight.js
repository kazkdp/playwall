// The row marks the launch edge. Positive deck Z points towards the driver.
// The deck and the contact solver sample the same quadratic surface.
export const RUN = .39, LIP = .105, AIRTIME = .74, SETTLE = .34;
export const deck = u => LIP*u*u;
export const slope = u => Math.atan(2*LIP*u/RUN);

export function resetFlight(c) {
  c.jump=c.climb=c.lift=c.pitch=c.landing=0;
}

export function fly(c,dt) {
  c.landing=Math.max(0,c.landing-dt);
  if (!c.jump) return false;
  c.jump=Math.max(0,c.jump-dt);
  const u=1-c.jump/AIRTIME;
  // Ballistic arc translated up by the lip height and landing on the road.
  c.lift=(1-u)*(LIP+.59*u);
  c.pitch=slope(1)*(1-u)**2-.20*u;
  if (c.jump) return false;
  c.landing=SETTLE;
  c.pitch=0;
  return true;
}

export function climb(c,row) {
  const u=Math.min(1,1+(c.d-row.d)/RUN);
  if (u<=0 || c.jump) return;
  // Catch the front of the ramp, not the side of its tall end. Once on
  // the guide rails, hold that line until the skirt crosses the lip.
  if (!c.climb && (u>.36 || Math.abs(c.x-row.pad)>.52)) return;
  c.climb=u;
  c.lift=deck(u);
  c.pitch=slope(u);
  const clearance=.11+.41*(1-u)**4;
  c.x=Math.max(row.pad-clearance,Math.min(row.pad+clearance,c.x));
  if (u===1) {
    c.jump=AIRTIME;
    c.climb=0;
  }
}
