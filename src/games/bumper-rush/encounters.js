import { launch } from './flight.js';
import { flatten, knock, shield } from './arsenal.js';
import { award, interrupt } from './rewards.js';

function bounce(p,seconds,arc) {
  launch(p,'bounce',seconds,arc);
}

// Resolve the toy at the crossing once. A stunt can replace the safer pickup
// or strip in the adjacent lane, but doesn't consume a held item.
export function encounter(s,row,emit) {
  const p=s.cars[0], type=row.hazard, side=row.blocked ? -row.blocked : p.x>=0?1:-1;
  row.struckAt=s.age;
  row.hit=true;
  switch(type) {
    case 'crate': case 'pinball': case 'wall': case 'belt':
      if (type==='wall' && !p.boost && !s.monster) break;
      if (type==='belt' && row.reverse) break;
      if (type==='pinball') {
        p.kick=side*9;
        p.side=side;
        p.bounce=.42;
      }
      p.drag=s.gum=0;
      p.boost=Math.max(p.boost,1.21);
      p.surge=.34;
      if(type==='crate'||type==='wall') p.super=1.04;
      award(s,p.super?'SUPER!':'BOOST!',.18);
      emit(p.super?'super':'boost');
      emit('smash');
      return;
    case 'tyre':
      s.tyre={x:row.blocked,d:row.d,life:1.25};
      award(s,'ROLL!',.14);
      emit('rubber');
      return;
    case 'trampoline': case 'seesaw': case 'fountain': case 'trap':
      bounce(p,type==='trap' ? .64:.93,type==='trap' ? .57:.89);
      if(type==='seesaw') {
        for (let j=1;j<s.cars.length;j++) {
          const v=s.cars[j];
          if(!v.jump && !v.climb && Math.abs(p.d-v.d)<.64 && Math.abs(v.x-p.x)<.92) {
            bounce(v,.75,.72);
            v.stun=.42;
          }
        }
      }
      if(type==='trampoline') p.boost=Math.max(.88,p.boost);
      award(s,'BOING!',.12);
      emit('frog');
      return;
  }
  if (shield(s,emit)) { emit('smash'); return; }
  s.hits++;
  interrupt(s);
  p.super=p.boost=0;
  p.drag=.48;
  switch(type) {
    case 'jelly': case 'gum':
      s.gum=type==='jelly'?1:1.35;
      if(type==='jelly') s.jelly=.63;
      emit('gum'); return;
    case 'roller': case 'crusher': case 'sleeper':
      flatten(p);
      emit('squash'); return;
    case 'banana': case 'barrel': case 'scissors':
      s.spin=.89;
      emit(type==='barrel'?'barrel':'skid'); return;
    case 'balloons': case 'popcorn': case 'cake':
      s.splatter=1.65;
      s.stain=type;
      p.speed*=.42;
      emit('smash'); return;
    case 'cones': case 'ball': case 'pins': case 'wall': case 'duck': case 'donut':
      p.speed*=type==='cones' ? .15:.43;
      p.bounce=.42;
      p.side=Math.sign(p.x-row.blocked);
      p.fore=-1;
      emit(type==='cones'||type==='ball'?type:'smash'); return;
    case 'belt':
      p.drag=1.14;
      emit('skid'); return;
    default:
      knock(p,side,type==='fan'?12:17);
      p.fore=-.35;
      emit(type==='hammer'||type==='glove'||type==='puncher'?type:'kick');
  }
}

export function advanceToys(s,dt,emit) {
  s.splatter=Math.max(0,s.splatter-dt);
  if(s.jelly) {
    s.jelly=Math.max(0,s.jelly-dt);
    if (!s.jelly) {
      s.gum=0;
      if(!s.cars[0].jump) bounce(s.cars[0],.54,.57);
      emit('frog');
    }
  }
  const tyre=s.tyre;
  if (!tyre) return;
  tyre.life-=dt;
  tyre.d+=dt*(s.speed+1.47);
  for(let i=1;i<s.cars.length;i++) {
    const c=s.cars[i];
    if (Math.abs(c.d-tyre.d)<.13 && Math.abs(c.x-tyre.x)<.56 && c.lift<.1) {
      knock(c,c.x>tyre.x?1:-1,16);
      c.stun=.78;
      tyre.life=0;
      emit('smack',0,i);
      break;
    }
  }
  if(tyre.life<=0) s.tyre=null;
}
