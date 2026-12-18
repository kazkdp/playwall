import { Box3, Vector3 } from '@iwsdk/core';
import { pilotDepth } from './courses.js';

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
  const lip=new Vector3();
  function target(pilot,out,area) {
    const outside=Math.max(0,Math.abs(pilot.x)-w,Math.abs(pilot.y)-h);
    // A push off the edge skims the room side until the player aims
    // into the opening. Blend at the lip so a slight wobble at the
    // boundary cannot suddenly send Pip back to the glass.
    pilot.z=clamp(pilot.z,-1.04,pilotDepth(area.z1-space.glass-.075));
    if(outside>0){
      const edge=clamp(outside/.13,0,1);
      const floor=Math.min(.15,outside*1.6);
      pilot.z+=(Math.max(floor,pilot.z)-pilot.z)*edge*edge*(3-2*edge);
      const open=clamp(pilot.z/.09,0,1);
      pilot.x+=(clamp(pilot.x,-w,w)-pilot.x)*(1-open);
      pilot.y+=(clamp(pilot.y,-h,h)-pilot.y)*(1-open);
    }
    space.toWorld(pilot,out);
    if(pilot.z<=0)return;
    out.x=clamp(out.x,area.x0+.065,area.x1-.065);
    out.y=clamp(out.y,area.floorY+.16,area.ceilY-.09);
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
    out.copy(aim);
    if(recalling && pos.z>eye.z-.035){
      // A direct return from behind the viewer could run straight
      // into the back of their head. Come around the nearer shoulder.
      const sign=pos.x>=eye.x?1:-1;
      out.set(eye.x+sign*.54,eye.y,eye.z-.14);
      return;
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
  return {target,route};
}
