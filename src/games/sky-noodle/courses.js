import { Vector3 } from '@iwsdk/core';

// Small hand movements are measured in metres. Z is positive toward
// the player on both sides of the portal. The pilot volume maps
// to a much larger flight space, especially into the sky.
export const travel = new Vector3(.112,.086,.108);
export const start = new Vector3(-.26,-.18,0).multiply(travel);
const layout = [
  // X, Y, depth, direction the gate faces, radius at the window
  [-.40, .12,-.29, [-.21, .18,-1], .147],
  [ .01, .50,-.78, [ 1, .04,-.37], .115],
  [ .55, .06,-.35, [ .29,-.12, 1], .116],
  [ .86,-.76, .31, [-.22,-.43, 1], .102],
  [ .06,-.83, .80, [-1, .15, .42], .108],
  [-.69,-.75, .38, [-.28, .26,-1], .116],
];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));

export function airspace(width,height,glass=-.018) {
  const w=Math.min(width*.425,.475), h=Math.min(height*.415,.28);
  const scale=Math.min(1,width/.99,height/.67);
  const eye=new Vector3(), slope=new Vector3();
  const gates=layout.map(([x,y,z,normal],index)=>({
    index, pilot:new Vector3(x,y,z).multiply(travel), center:new Vector3(),
    normal:new Vector3(...normal).normalize(), radius:0, hit:-10,
    contact:new Vector3(), precision:0,
  }));
  let deep, near, extent;
  // Map steering to an expanding volume behind the opening. The shift
  // along the initial viewing ray lets a push keep the same sight line.
  // Freeze this frame at lift-off so looking around gives true parallax.
  function dimensions(z) { return 1-(z-glass)/(eye.z-glass); }
  // Fan out below and beside the window on the room side. At typical
  // wall sizes the foreground arc visibly leaves the silhouette of the
  // portal, without requiring the child to reach outside the frame.
  function spread(z) {
    const u=clamp((z-glass)/(near*.56),0,1);
    return u*u*(3-2*u);
  }
  function toWorld(p,out) {
    const z=glass+p.z*(p.z<0?deep:near)/travel.z;
    const f=dimensions(z), room=spread(z);
    out.set(p.x*w*f*(1+.36*room)/travel.x,p.y*h*f*(1+.71*room)/travel.y,z);
    return out.addScaledVector(slope,z-glass);
  }
  function toPilot(p,out) {
    const f=dimensions(p.z), z=p.z-glass, room=spread(p.z);
    return out.set((p.x-slope.x*z)*travel.x/(w*f*(1+.36*room)),
      (p.y-slope.y*z)*travel.y/(h*f*(1+.71*room)),z*travel.z/(z<0?deep:near));
  }
  function place(x,y,z) {
    eye.set(x,y,Math.max(.43,z));
    const distance=eye.z-glass;
    slope.set(clamp(x/distance,-.52,.52),clamp(y/distance,-.75,.75),0);
    deep=clamp(distance*1.61,.77,1.36);
    extent=near=clamp(distance-.37,.079,.67);
    update();
  }
  function update() {
    for(const q of gates) {
      toWorld(q.pilot,q.center);
      // Keep the bank relative to the viewing ray, even when the
      // window has been set below eye height.
      const room=q.pilot.z>0;
      const [x,y,z]=layout[q.index][3];
      const bank=room?clamp((near-.042)/.19,.21,1):1;
      const nx=x*bank, ny=y*bank;
      const nz=q.index===1 ? Math.max(z,-width*.35) : z;
      q.normal.set(nx,ny,nz-nx*slope.x-ny*slope.y).normalize();
      q.radius=scale*Math.max(.092,layout[q.index][4]*dimensions(q.center.z));
    }
  }
  function fit(eyeZ) {
    const limit=eyeZ-.35-glass;
    if(near<=limit && (near===extent || limit<near+.095))return false;
    const adjusted=clamp(limit-.035,.071,extent);
    if(adjusted===near)return false;
    near=adjusted;
    update();
    return true;
  }
  place(0,.23,.8);
  return {gates,scale,glass,place,fit,toWorld,toPilot,eye,
    get near(){return near;},get deep(){return deep;}};
}

export function side(p,q) {
  return (p.x-q.center.x)*q.normal.x+(p.y-q.center.y)*q.normal.y+(p.z-q.center.z)*q.normal.z;
}

// The dragon's head must actually traverse the open disk. A lateral
// swipe, a near approach, a hover or a pass through the metal all miss.
// Either face works, so turning around after a miss is enough to recover.
export function passes(a,b,q,contact) {
  const before=side(a,q), after=side(b,q);
  if(before===0 || before*after>0) return false;
  const u=before/(before-after);
  const x=a.x+(b.x-a.x)*u-q.center.x;
  const y=a.y+(b.y-a.y)*u-q.center.y;
  const z=a.z+(b.z-a.z)*u-q.center.z;
  if(x*x+y*y+z*z >= (q.radius*.928)**2)return false;
  contact?.lerpVectors(a,b,u);
  return true;
}
