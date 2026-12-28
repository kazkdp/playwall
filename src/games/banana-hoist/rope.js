// Wall-local metres, in the same frame as PlaySystem.hands (not glass-relative).
// A long common rope needs simultaneous hand-over-hand contacts without losing
// travel during handoffs or double-counting two hands moving down together.
export const clamp = (x,a,b) => Math.max(a, Math.min(b,x));
export const unit = x => clamp(x,0,1);
export function smooth(x) { x=unit(x); return x*x*(3-2*x); }

export function reach(out, eye, width, room, glass) {
  const floor = room.floorY ?? -1.4, ceiling = room.ceilY ?? 1.25;
  const front = glass + .15;
  const back = Math.min(eye.z-.36, (room.z1 ?? 3.5)+glass-.14);
  out.safe = back >= front && eye.y-floor>.65 && ceiling-eye.y>-.01;
  out.z = clamp(eye.z-.41,front,Math.max(front,back));
  // Sit ~7 cm left of centre so both hands pull hand-over-hand symmetrically
  // while projecting cleanly into the gap between the left and middle climbers.
  const arm = clamp((width*.08)*(eye.z-out.z)/Math.max(.1,eye.z-glass),.065,.085);
  out.x = clamp(eye.x-arm,(room.x0 ?? -2)+.11,Math.min(width/2-.18,(room.x1 ?? 2)-.12));
  out.top = Math.min(ceiling-.115,eye.y+.05);
  out.bottom = Math.max(floor+.17,out.top-.72);
  out.mid = out.top-.30;
  out.prizeX = Math.min(eye.x+.13,width/2-.25);
  out.prizeY = out.mid+.08;
  out.safe &&= out.top-out.bottom>.36 && Math.abs(eye.x-out.x)<.32;
  return out;
}

function contact(id) {
  return {id,grip:false,held:false,x:0,y:0,z:0,zero:0,low:0,stroke:false,locked:false,hand:null};
}
export function ropeState() {
  return {contacts:[contact('left'),contact('right')],owner:null,lastPuller:null,travel:0,
    pull:0,stroke:false,grab:false,near:false,tracked:false,deflect:0};
}

function sample(c,h,dt,rope,rig) {
  c.hand=h;
  const p=h?.shape?.palm ?? h;
  if (!p || !Number.isFinite(p.x+p.y+p.z) || dt<=0 || dt>.12 || !rig.safe) {
    c.held=c.grip=false;
    return 0;
  }
  rope.tracked=true;
  const curl=h.shape?.curl ?? 0;
  c.grip=!!(h.active || h.start || curl>(c.grip ? .22:.42));
  if(!c.grip) c.locked=false;
  const distance=Math.hypot(p.x-rig.x,p.z-rig.z);
  const close=distance<(c.held ? .245:.145) && p.y<rig.top+.12 && p.y>rig.bottom-.08;
  if(close) rope.near=true;
  if(!c.grip || !close || c.locked) {
    c.held=false;
    return 0;
  }
  if(c.held && Math.hypot(p.x-c.x,p.y-c.y,p.z-c.z)>Math.min(.15,.03+dt*2.6)) {
    // Drop the sample and the old baseline. No catch-up after a pose jump.
    c.held=false;
    return 0;
  }
  if(!c.held) {
    c.zero=p.y;
    c.low=p.y-.002;
    c.stroke=false;
    c.held=true;
    rope.grab=true;
    c.x=p.x; c.y=p.y; c.z=p.z;
    return 0;
  }
  c.x=p.x; c.y=p.y; c.z=p.z;
  // If a newly closed hand is still finishing its upward reach before pulling,
  // follow it up so downward motion bites immediately with zero dead-zone.
  if(p.y>c.zero && c.low>=c.zero-.0025) {
    c.zero=p.y;
    c.low=p.y-.002;
    return 0;
  }
  // Low-water mark prevents jitter or pumping up-and-down while gripped.
  const step=Math.max(0,c.low-p.y);
  if(step>0) c.low=p.y;
  return step;
}

export function readRope(rope,rig,hands,dt) {
  rope.tracked=rope.grab=rope.stroke=rope.near=false;
  let best=0, mover=null, owner=null;
  for (const c of rope.contacts) {
    let h=null;
    for(const candidate of hands) if(candidate.id===c.id) h=candidate;
    const step=sample(c,h,dt,rope,rig);
    if(!c.held) continue;
    if(!owner || c.id===rope.owner) owner=c;
    // Taking the per-frame max of both hands' fresh downward travel lets
    // alternating hand-over-hand grabs bite immediately while preventing
    // two hands moving down together from double-counting.
    if(step>best+1e-8 || (step>0 && Math.abs(step-best)<=1e-8 && c.id===rope.owner)) {
      best=step; mover=c;
    }
  }
  rope.pull=Math.min(best,Math.max(0,dt)*1.2);
  rope.travel+=rope.pull;
  if(mover) {
    owner=mover;
    rope.lastPuller=mover.id;
    if(!mover.stroke && mover.zero-mover.y>=.034) {
      mover.stroke=rope.stroke=true;
    }
  }
  rope.owner=owner?.id ?? null;
  rope.deflect+=((owner?clamp(owner.x-rig.x,-.045,.045):0)-rope.deflect)*(1-Math.exp(-18*dt));
  return owner?.hand;
}
