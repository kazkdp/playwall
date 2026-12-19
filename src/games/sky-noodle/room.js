import { Box3, Vector3 } from '@iwsdk/core';

// PlayWall owns the SDK scan. Its play area is already in stage coordinates,
// but the furniture boxes arrive in world space. Sample both off the hot path.
export function roomScan(space,room) {
  const obstacles=[];
  let next=0, bounds;
  return (t,toStage)=>{
    if(t>=next){
      next=t+1;
      const area=space?.();
      if(!area)return undefined;
      obstacles.length=0;
      for(const item of room?.furniture?.()??[]){
        const box=new Box3(new Vector3().fromArray(item.min),new Vector3().fromArray(item.max));
        box.applyMatrix4(toStage);
        if(box.max.z>.05 && box.max.y<1.15 && box.max.y>-.95 && !box.isEmpty())obstacles.push(box);
      }
      bounds={...area,obstacles};
    }
    return bounds;
  };
}

const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi));
export const clearance=.37;

// Keep the head out of a sphere around the viewer. Sliding along the
// surface lets a side sweep go around a shoulder, even behind the player.
export function protect(p,eye) {
  const x=p.x-eye.x,y=p.y-eye.y,z=p.z-eye.z;
  const d=Math.sqrt(x*x+y*y+z*z);
  if(d>=clearance-1e-8)return false;
  if(d<1e-6)p.set(eye.x,eye.y,eye.z-clearance);
  else p.set(eye.x+clearance*x/d,eye.y+clearance*y/d,eye.z+clearance*z/d);
  return true;
}

export function playground(width,height,space) {
  const w=width*.5-.073*space.scale,h=height*.5-.073*space.scale;
  const lip=new Vector3(), limits=new Vector3();
  let guard=null;
  function target(pilot,out,area,returning) {
    limits.setScalar(NaN);
    // Depth belongs to the push. Fold only the excess sideways reach
    // into the opening as Pip approaches it. A wide sweep in the sky
    // must never pull him all the way back out into the room.
    const zEnd=clamp(pilot.z,-1.04,space.pilotDepth(area.z1-space.glass-.075));
    if(zEnd!==pilot.z)limits.z=zEnd;
    pilot.z=zEnd;
    // Limit the available width instead of scaling the hand offset.
    // Reacquiring at the lip must not apply the correction twice.
    const z=Math.max(0,pilot.z), extra=z*(2+15*z);
    pilot.x=clamp(pilot.x,-w-extra,w+extra);
    const vertical=clamp(pilot.y,-h-extra,h+extra);
    // As at the room ceiling, discard only the blocked vertical
    // reach. Otherwise a high lift must be undone before descent.
    if(vertical!==pilot.y)limits.y=vertical;
    pilot.y=vertical;
    // Keep the wide return in sight without pinning either axis.
    // At the pane the normal window limits take over continuously.
    if(returning){
      const scale=1-returning*z/(z+.16);
      pilot.x*=scale;
      pilot.y*=scale;
    }
    space.toWorld(pilot,out);
    if(pilot.z<=0)return;
    const x=clamp(out.x,area.x0+.065,area.x1-.065);
    const y=clamp(out.y,area.floorY+.16,area.ceilY-.09);
    if(x!==out.x || y!==out.y) {
      space.toPilot(lip.set(x,y,out.z),lip);
      if(x!==out.x)limits.x=lip.x;
      if(y!==out.y)limits.y=lip.y;
      out.x=x; out.y=y;
    }
    // Rise gently over scanned tables and couches. Stay clear of the
    // portal itself so a scan update cannot shut off the exit path.
    for(const box of area.obstacles??[]){
      const {min,max}=box;
      if(out.y<min.y-.11 || out.y>=max.y+.105)continue;
      const margin=Math.max(min.x-out.x,out.x-max.x,min.z-out.z,out.z-max.z);
      if(margin>=.18)continue;
      const u=clamp((.18-margin)/.135,0,1)*clamp((pilot.z-.04)/.1,0,1);
      out.y+=(Math.min(area.ceilY-.09,max.y+.105)-out.y)*u*u*(3-2*u);
    }
  }
  function route(pos,aim,out,eye,recalling) {
    guard=null;
    out.copy(aim);
    // Keep a straight pull in view. Projecting the moving head out of
    // the sphere every frame used to slide it round the viewer even
    // after the hand stopped. A deliberate side sweep still goes past.
    const across=(aim.x-eye.x)**2+(aim.y-eye.y)**2;
    if(pos.z<eye.z-.035 && aim.z>eye.z-clearance && across<clearance**2){
      out.z=Math.min(aim.z,eye.z-Math.sqrt(clearance**2-across));
      if(out.z<aim.z)guard=space.pilotDepth(out.z-space.glass);
    }
    if(pos.z>eye.z-.035 && aim.z<eye.z-.035){
      // A straight push from behind can pin Pip to the back of the
      // viewer's safety sphere. Detour only if the path is obstructed.
      out.subVectors(aim,pos);
      lip.subVectors(pos,eye);
      const t=clamp(-lip.dot(out)/out.lengthSq(),0,1);
      if(recalling || lip.addScaledVector(out,t).lengthSq()<clearance*clearance){
        const sign=pos.x>=eye.x?1:-1;
        out.set(eye.x+sign*.54,eye.y,eye.z-.14);
        return;
      }
      out.copy(aim);
    }
    // During a diagonal return, route via the lip of the portal so the
    // head cannot take a shortcut through the wall outside the window.
    if((pos.z<space.glass)===(aim.z<space.glass))return;
    const t=(space.glass-pos.z)/(aim.z-pos.z);
    lip.lerpVectors(pos,aim,t);
    // Aim slightly inside. Smoothing approaches the
    // destination asymptotically and must not get caught on the edge.
    if(Math.abs(lip.x)>w || Math.abs(lip.y)>h)
      out.set(clamp(lip.x,-w+.008,w-.008),clamp(lip.y,-h+.008,h-.008),space.glass);
  }
  return {target,route,limits,get guard(){return guard;}};
}
