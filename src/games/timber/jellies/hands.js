import { clamp, contacts } from './play.js';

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

export function touches(layout) {
  const read=contacts(layout);
  const captures=new Map();
  return (dt,tips,hands,fingers=[])=>{
    const holds={};
    for (const id of ['left','right']) {
      const hand=hands.find(h=>h.id===id);
      const tip=relative(tips.find(q=>q.id===id),layout);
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
    }
    return {pressed:read(dt,tips,hands,fingers,holds)};
  };
}
