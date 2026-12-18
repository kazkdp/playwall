import { clamp, contacts } from './play.js';

export const crank = {x:.296,y:-.087,z:.655,r:.097};
const distance=(p,x,y,z)=>Math.hypot(p.x-x,p.y-y,p.z-z);
function relative(p,l) {
  if (!p) return null;
  return {x:(p.x-l.x)/l.s,y:(p.y-l.y)/l.s,z:((p.z ?? p.d)-l.z)/l.s};
}

// The supplied SDK select state starts a hold. Keep the original grip and
// measure displacement in stage units, even above the jelly's poke volume.
function grab(p) {
  if (!p) return null;
  if (distance(p,-1.1,.96,0)<.255) return 'hat';
  if (distance(p,-.02,1.23,0)<.195) return 'curl';
  if (distance(p,Math.sign(p.x)*.414,.59,.026)<.166) return 'arm';
  return null;
}

export function instrument(layout) {
  const read=contacts(layout);
  const captures=new Map();
  let occupied=false,away=0,angle=null,arc=0;
  const radius=clamp(.043/layout.s,.165,.237);
  return (dt,tips,hands,fingers=[])=>{
    const holds={}, blocked=new Set();
    let turn=0,near=0,over=false;
    for (const id of ['left','right']) {
      const hand=hands.find(h=>h.id===id);
      const tip=relative(tips.find(q=>q.id===id),layout);
      // Controller tips sit several centimetres ahead of the grip. Use
      // the visible tip for the small handle, just like a tracked finger.
      const direct=tip ?? (hand && !hand.hand ? relative(hand,layout) : null);
      const grip=relative(hand?.shape?.tip,layout) ?? direct;
      const select=hand?.active || (hand?.shape?.pinch??0)>.68;
      const capture=captures.get(id);
      if (!direct || !select || !grip || !Number.isFinite(grip.x+grip.y+grip.z)) captures.delete(id);
      else if (!capture) {
        const prop=grab(grip);
        if (prop) captures.set(id,{prop,origin:grip,side:Math.sign(grip.x)});
      }
      const hold=captures.get(id);
      if (hold) {
        const dx=grip.x-hold.origin.x,dy=grip.y-hold.origin.y;
        if (Math.hypot(dx,dy,grip.z-hold.origin.z)>.81) {
          captures.delete(id);
          continue;
        }
        const i=hold.prop==='hat' ? 0 : 1;
        holds[id]={i,dx:clamp(dx,-.32,.32),depth:clamp(-dy*.8,0,.31),
          down:true,y:grip.y,z:grip.z,prop:hold.prop,pull:clamp(dy,-.35,.43),side:hold.side};
        continue;
      }
      if (!direct || !Number.isFinite(direct.x+direct.y+direct.z)) continue;
      let point=direct;
      // A triggered controller ray can also wind the key from a distance.
      if (select && !hand.hand && hand.dir?.z<-.05 && direct.z>crank.z+radius) {
        const u=(crank.z-direct.z)/hand.dir.z;
        if (u*layout.s<3) point={x:direct.x+hand.dir.x*u,y:direct.y+hand.dir.y*u,z:crank.z};
      }
      const dx=point.x-crank.x, dy=point.y-crank.y;
      const d=Math.hypot(dx,dy,point.z-crank.z);
      near=Math.max(near,clamp(2-d/radius));
      if (d<radius+(occupied ? .055 : 0)) {
        over=true;
        blocked.add(id);
        if (!occupied) {
          // A tap winds one notch. The player may also sweep the handle
          // around its axis, without needing a precise pinch or grip.
          turn=1;
          angle=null;
          arc=0;
          hand?.buzz?.(.17,35);
          occupied=true;
        }
        if (Math.hypot(dx,dy)>.049) {
          const a=Math.atan2(dy,dx);
          if (angle!==null) {
            const delta=Math.atan2(Math.sin(a-angle),Math.cos(a-angle));
            if (Math.abs(delta)<1.3) arc+=delta;
            if (Math.abs(arc)>=Math.PI*1.6) {
              turn=-Math.sign(arc);
              arc=0;
              hand?.buzz?.(.17,35);
            }
          }
          angle=a;
        }
      }
    }
    if (over) away=0;
    else if ((away+=dt)>.115) occupied=false;
    const pressed=read(dt,tips,hands,fingers,holds,blocked);
    return {pressed,turn,near};
  };
}
