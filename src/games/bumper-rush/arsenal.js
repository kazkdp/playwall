import { launch } from './flight.js';
import { award, interrupt } from './rewards.js';

// windup (contact time), whole action, maximum reach in road metres
export const TOYS={
  bonk:[.36,.78,.65], punch:[.24,.57,1.45], plunger:[.28,.84,1.9],
  bubble:[.32,.68,1.6], tube:[0,7,0], monster:[0,3,0],
  frog:[0,.91,0], rockets:[0,1.86,0], magnet:[.45,.91,1.75],
  chicken:[.35,.78,1.55], bomb:[.64,1.03,0], soap:[.31,.86,1.3],
};
export const ITEMS=Object.keys(TOYS);
export const STUN=.78;
export function resetArsenal(s) {
  Object.assign(s,{action:null,tube:0,armor:0,monster:0,block:0,shots:0,
    incoming:null,attackAt:12,attacks:0,dodges:0,strikes:0});
  for(const c of s.cars) {
    c.bubble=c.chicken=c.soap=c.soot=c.grip=c.inflate=0;
  }
}

export function target(s,type) {
  const p=s.cars[0], range=TOYS[type]?.[2];
  if (!range) return 0;
  let best=Infinity, pick=0;
  for (let i=1;i<s.cars.length;i++) {
    const c=s.cars[i], gap=c.d-p.d;
    if (gap<-.30 || c.flat || c.bubble || (gap<.08 && (type==='plunger'||type==='magnet'))) continue;
    const dist=Math.hypot((p.x-c.x)*.235,gap);
    if (dist<=range && dist<best) { pick=i; best=dist; }
  }
  return pick;
}

export function shield(s,emit) {
  if (!s.armor && !s.monster) return false;
  if (!s.monster) {
    s.armor--;
    if (!s.armor) s.tube=0;
  }
  s.block=.34;
  emit('block');
  return true;
}

export function fire(s,emit) {
  const p=s.cars[0], type=s.item;
  if (!type || s.action || (type==='frog' && (p.jump || p.climb))) return;
  const [contact,duration,range]=TOYS[type], victim=target(s,type);
  if (range && !victim) {
    award(s,'GET CLOSE');
    return;
  }
  s.shots++;
  s.item=null;
  s.pickup=0;
  s.action={type,victim,contact,duration,t:0,hit:false,x:p.x,d:p.d};
  emit(type,0,victim);
  switch(type) {
    case 'tube':
      s.tube=duration;
      s.armor=3;
      s.gum=0;
      s.action=null;
      break;
    case 'monster':
      s.monster=duration;
      s.gum=p.drag=0;
      s.action=null;
      break;
    case 'frog':
      launch(p,'frog',duration,.91);
      break;
    case 'rockets':
      p.boost=Math.max(p.boost,1.55);
      p.super=1.55;
      p.surge=.34;
      s.gum=p.drag=0;
      award(s,'SUPER!');
      break;
  }
}

export function flatten(c) {
  c.flat=.83;
  c.speed*=.28;
  c.boost=c.super=0;
  c.cooldown=1.1;
}

export function knock(c,side,strength) {
  c.bounce=.42;
  c.side=side;
  c.kick=side*strength;
  c.fore=0;
  c.cooldown=.85;
  c.speed*=.48;
  c.boost=c.super=0;
}

function strike(s,a,emit) {
  const p=s.cars[0], c=s.cars[a.victim];
  if (a.type==='bomb') {
    for (let i=1;i<s.cars.length;i++) {
      const v=s.cars[i];
      if (v.d<=p.d+.1 && Math.hypot((v.x-a.x)*.235,v.d-a.d)<.83) {
        v.soot=1.65;
        v.stun=STUN;
        knock(v,v.x>a.x?1:-1,10);
        if (!v.climb && !v.jump) launch(v,'blast',.63,.65);
      }
    }
    emit('boom');
    return;
  }
  if (!a.victim) return;
  c.super=c.boost=0;
  switch(a.type) {
    case 'bonk': flatten(c); break;
    case 'punch':
      knock(c,c.x>p.x?1:-1,18);
      c.stun=STUN;
      break;
    case 'magnet':
    case 'plunger':
      c.speed*=.22;
      c.drag=.82;
      p.surge=.34;
      p.boost=Math.max(p.boost,1.15);
      p.super=.75;
      break;
    case 'bubble': c.bubble=1.7; break;
    case 'chicken': c.chicken=1.95; break;
    case 'soap': c.soap=1.38; c.stun=STUN; break;
  }
  emit('smack',0,a.victim);
}

export function equipment(s,dt,emit) {
  const p=s.cars[0], a=s.action;
  s.tube=Math.max(0,s.tube-dt);
  if (!s.tube) s.armor=0;
  s.monster=Math.max(0,s.monster-dt);
  s.block=Math.max(0,s.block-dt);
  p.inflate=Math.min(1,s.monster*4,(3-s.monster)*5);
  p.grip=0;
  if (a) {
    a.t+=dt;
    if (a.type==='bonk') p.grip=Math.min(1,8*a.t,Math.max(0,(a.duration-a.t)*6));
    if (!a.hit && a.t>=a.contact) {
      a.hit=true;
      strike(s,a,emit);
    }
    if (a.t>=a.duration) s.action=null;
  }
  for (let i=0;i<s.cars.length;i++) {
    const c=s.cars[i];
    if(c.bubble>0 && c.bubble<=dt) emit('pop',0,i);
    c.bubble=Math.max(0,c.bubble-dt);
    c.soap=Math.max(0,c.soap-dt);
    c.chicken=Math.max(0,c.chicken-dt);
    c.soot=Math.max(0,c.soot-dt);
  }
}

export function bubbleLift(c) {
  return .176*Math.min(1,4*c.bubble,3*(1.7-c.bubble));
}

// A rival commits to the indicated lane, never follows the dodge. Keep
// attacks out of the opening, landing beats and the final sprint.
export function incoming(s,dt,emit) {
  const p=s.cars[0];
  if (!s.incoming) {
    if(s.age<s.attackAt || p.jump || p.climb || s.spin || s.length-p.d<8) return;
    const next=s.rows[p.next];
    if(next && next.d-p.d<s.speed*1.63 && (next.hazard||next.kind)) return;
    const shooter=s.target, v=s.cars[shooter];
    if(v.d-p.d<-.24 || v.d-p.d>1.12 || v.stun || v.bubble || v.flat) return;
    s.incoming={shooter,x:Math.round(p.x),t:0,type:s.attacks%2?'chicken':'punch',hit:false};
    s.attacks++;
    s.attackAt=s.age+14;
    emit('warn');
  }
  const a=s.incoming;
  a.t+=dt;
  if (!a.hit && a.t>=1.32) {
    a.hit=true;
    const attacker=s.cars[a.shooter];
    if (Math.abs(p.x-a.x)>.5 || p.lift>.09 || attacker.flat || attacker.bubble || attacker.stun) {
      s.dodges++;
      award(s,'DODGED!',.14);
    } else if (shield(s,emit)) {
      knock(attacker,attacker.x>p.x?1:-1,12);
      attacker.stun=STUN;
    } else {
      interrupt(s);
      s.strikes++;
      if(a.type==='chicken') p.chicken=1.04;
      else knock(p,a.x?-a.x:attacker.x>p.x?-1:1,9);
      emit('smack');
    }
  }
  if (a.t>=1.58) s.incoming=null;
}
