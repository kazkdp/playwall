// Wall-local metres, in the same frame as PlaySystem.hands (not glass-relative).
// A long common rope needs simultaneous contacts and a ratchet. A single SDK
// grab target would translate the whole pulley and only admit one owner.
export const clamp = (x,a,b) => Math.max(a, Math.min(b,x));
export const unit = x => clamp(x,0,1);
export function smooth(x) { x=unit(x); return x*x*(3-2*x); }

export function reach(out, eye, width, room, glass) {
  const floor = room.floorY ?? -1.4, ceiling = room.ceilY ?? 1.25;
  const front = glass + .15;
  const back = Math.min(eye.z-.36, (room.z1 ?? 3.5)+glass-.14);
  out.safe = back >= front && eye.y-floor>.65 && ceiling-eye.y>-.01;
  out.z = clamp(eye.z-.41,front,Math.max(front,back));
  // Foreshorten the offset so the braid projects just left of the blue racer.
  const arm = clamp((width*.414)*(eye.z-out.z)/Math.max(.1,eye.z-glass),.155,.286);
  out.x = clamp(eye.x-arm,(room.x0 ?? -2)+.11,Math.min(width/2-.32,(room.x1 ?? 2)-.12));
  out.top = Math.min(ceiling-.115,eye.y-.085);
  out.bottom = Math.max(floor+.18,out.top-.61);
  out.mid = out.top-.245;
  out.prizeX = Math.min(eye.x+.13,width/2-.25);
  out.prizeY = out.mid+.069;
  out.safe &&= out.top-out.bottom>.32 && Math.abs(eye.x-out.x)<.38;
  return out;
}

function contact(id) {
  return {id,grip:false,held:false,x:0,y:0,z:0,zero:0,credit:0,stroke:false,locked:false,hand:null};
}
export function ropeState() {
  return {contacts:[contact('left'),contact('right')],owner:null,travel:0,
    pull:0,stroke:false,grab:false,near:false,tracked:false,deflect:0};
}

function sample(c,h,dt,rope,rig) {
  c.hand=h;
  const p=h?.shape?.palm ?? h;
  if (!p || !Number.isFinite(p.x+p.y+p.z) || dt<=0 || dt>.12 || !rig.safe) {
    c.held=c.grip=false;
    return;
  }
  rope.tracked=true;
  const curl=h.shape?.curl ?? 0;
  c.grip=!!(h.active || h.start || curl>(c.grip ? .29:.54));
  if(!c.grip) c.locked=false;
  const distance=Math.hypot(p.x-rig.x,p.z-rig.z);
  const close=distance<(c.held ? .205:.116) && p.y<rig.top+.05 && p.y>rig.bottom-.055;
  if(close) rope.near=true;
  if(!c.grip || !close || c.locked) {
    c.held=false;
    return;
  }
  if(c.held && Math.hypot(p.x-c.x,p.y-c.y,p.z-c.z)>Math.min(.135,.026+dt*2.4)) {
    // Drop the sample and the old baseline. No catch-up after a pose jump.
    c.held=false;
    return;
  }
  if(!c.held) {
    c.zero=p.y;
    c.credit=rope.travel;
    c.stroke=false;
    c.held=true;
    rope.grab=true;
  }
  c.x=p.x; c.y=p.y; c.z=p.z;
}

export function readRope(rope,rig,hands,dt) {
  rope.tracked=rope.grab=rope.stroke=rope.near=false;
  let best=0, mover=null, owner=null;
  for (const c of rope.contacts) {
    let h=null;
    for(const candidate of hands) if(candidate.id===c.id) h=candidate;
    sample(c,h,dt,rope,rig);
    if(!c.held) continue;
    if(!owner || c.id===rope.owner) owner=c;
    // Both hands hold points on ONE length of rope. Advancing the drum uses
    // up the same travel for both, even if one hand moves a few frames late.
    const demand=c.credit+Math.max(0,c.zero-c.y-.003)-rope.travel;
    if(demand>best+1e-8) {best=demand; mover=c;}
  }
  rope.pull=Math.min(best,Math.max(0,dt)*1.2);
  rope.travel+=rope.pull;
  if(mover) {
    owner=mover;
    if(!mover.stroke && mover.zero-mover.y>=.037) {
      mover.stroke=rope.stroke=true;
    }
  }
  rope.owner=owner?.id ?? null;
  rope.deflect+=((owner?clamp(owner.x-rig.x,-.04,.04):0)-rope.deflect)*(1-Math.exp(-18*dt));
  return owner?.hand;
}
