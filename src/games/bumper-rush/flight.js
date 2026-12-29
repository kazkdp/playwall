export const RUN=.39, LIP=.105, SETTLE=.37;
// [deck height multiplier, airtime, arc curvature, enamel, illuminated trim]
export const RAMPS={
  launch:[1,.74,.59,0x00769e,0x74ffff],
  rocket:[1.22,.95,.76,0xde6016,0xffeb35],
  flip:[1.1,1,.72,0xbd1a49,0xff8581],
  spring:[.48,.91,.89,0x008b75,0x81ff58],
  roll:[1,.96,.76,0x6126bb,0xfe90ff],
  monster:[1.35,1.19,.84,0xe94b05,0xffba37],
};
const height=kind=>RAMPS[kind]?.[0]??1;
export const deck=(u,kind)=>LIP*height(kind)*u*u;
export const slope=(u,kind)=>Math.atan(2*LIP*height(kind)*u/RUN);
const smooth=u=>u*u*(3-2*u);

export function resetFlight(c) {
  c.jump=c.climb=c.lift=c.pitch=c.landing=c.roll=c.flip=c.float=0;
  c.airtime=.74;
  c.origin=LIP;
  c.arc=.59;
  c.trick='launch';
}

export function launch(c,kind,seconds,arc) {
  const ramp=RAMPS[kind];
  c.trick=kind;
  c.origin=c.lift;
  c.arc=arc??ramp[2];
  c.airtime=c.jump=seconds??ramp[1];
  c.climb=c.landing=c.roll=c.flip=0;
}

export function fly(c,dt) {
  c.landing=Math.max(0,c.landing-dt);
  if (!c.jump) return false;
  c.jump=Math.max(0,c.jump-dt);
  const u=1-c.jump/c.airtime;
  // Linger briefly at the apex. End the trick before the wheels touch.
  const v=u+.058*Math.sin(2*Math.PI*u);
  const twist=2*Math.PI*smooth(Math.max(0,Math.min(1,(u-.11)/.77)));
  c.flip=c.trick==='flip'?twist:0;
  c.roll=c.trick==='roll'?twist:0;
  c.lift=(1-v)*(c.origin+c.arc*v);
  c.float=Math.sin(Math.PI*u)**2;
  c.pitch=slope(1,c.trick)*(1-v)**2-.26*v;
  if (c.jump) return false;
  c.landing=SETTLE;
  c.float=c.roll=c.flip=c.pitch=0;
  return true;
}

export function climb(c,row) {
  const u=Math.min(1,1+(c.d-row.d)/RUN);
  if (u<=0 || c.jump) return;
  if (!c.climb && (u>.36 || Math.abs(c.x-row.pad)>.52)) return;
  c.climb=u;
  c.lift=deck(u,row.kind);
  c.pitch=slope(u,row.kind);
  const clearance=.11+.41*(1-u)**4;
  c.x=Math.max(row.pad-clearance,Math.min(row.pad+clearance,c.x));
  if (u===1) launch(c,row.kind);
}
