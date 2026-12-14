import {Vector3} from 'three';
import {clearance,hasRoomBounds} from './room-route.js';
import {hitch} from './route.js';

// Shuffle quiet intervals in pairs. Defer an unsafe draw to the next trip.
export function invitations(random=Math.random){
  let due=2,intervals=[];
  return (round,site)=>{
    if(round<due||!site)return null;
    if(!intervals.length)intervals=random()<.5?[2,3]:[3,2];
    due=round+intervals.pop();
    return site;
  };
}

// Choose a spot on the last approach without ever reshaping the railway.
// Leave room for the basket's drift and the upward flight after landing.
export function landing(path,context){
  const {scale,space,glass,eye}=context;
  if(space?.tooClose)return null;
  const clear=clearance(context),rail=[];
  for(let s=0;s<path.room;s+=.035)rail.push(path.at(s));
  let best=null,score=Infinity;
  for(const gap of [.66,.78,.54,.9,1.02]){
    const s=path.room-gap,car=path.at(s);
    const tangent=path.at(s+.05).sub(path.at(s-.05));
    // A wagon under an overpass can fit the train but hide a handoff.
    if(Math.abs(tangent.y)>.038||rail.some(p=>p.y>car.y+.14&&
        Math.hypot(p.x-car.x,p.z-car.z)<.17))continue;
    const across=new Vector3(tangent.z,0,-tangent.x).normalize();
    for(const side of [1,-1]){
      const deck=car.clone().addScaledVector(across,.31*side);
      deck.y+=.09;
      if(deck.z<.32||rail.some(p=>Math.hypot(p.x-deck.x,p.z-deck.z)<.267))continue;
      if(hasRoomBounds(space)&&((deck.x-.25)*scale<space.x0||(deck.x+.25)*scale>space.x1||
          (deck.z+.25)*scale+glass>space.z1))continue;
      if(eye&&((eye.z-deck.z)*scale<.18||Math.hypot(deck.x-eye.x,deck.z-eye.z)*scale<.31))continue;
      const middle=car.clone().lerp(deck,.5);
      if(!clear(deck,.245,.12,.68)||!clear(car,.12,.04,.36)||!clear(middle,.13,.06,.46))continue;
      const lift=[.78,.48,.2].find(d=>clear(deck,.245,.12,.48+d));
      if(!lift)continue;
      const cost=eye?deck.distanceTo(eye)+.35*car.distanceTo(eye):Math.abs(deck.x);
      if(cost<score){
        score=cost;
        best={deck,lift,stop:s+hitch};
      }
    }
  }
  return best;
}

// The same filtered open-palm samples as construction. A small lift scoops,
// a sweep towards the wagon seats the mouse. A distant halt accepts the same
// gesture near the chest, with the horizontal movement scaled to the gap.
export function boarding(deck,seat,scale){
  const previous=new Map();
  let held=null;
  return (samples,eye,dt)=>{
    const palms=samples.filter(h=>!h.tip&&h.manual);
    if(held){
      const hand=palms.find(h=>h.id===held.id);
      if(!hand){
        held.missing+=dt;
        return held.missing>.22?{drop:true}:{};
      }
      const p=hand.p;
      if(p.distanceTo(held.last)*scale>.16)return {drop:true};
      held.last.copy(p);
      held.missing=0;
      const delta=p.clone().sub(held.start).multiplyScalar(scale);
      const toward=delta.dot(held.direction);
      held.top=Math.max(held.top,delta.y);
      if(held.top-delta.y>.095||delta.length()>.48)return {drop:true};
      const u=Math.max(0,Math.min(1,toward/held.span));
      const pos=deck.clone().lerp(seat,u);
      pos.y+=Math.min(.19,Math.max(.04,delta.y/scale))+.044*Math.sin(u*Math.PI);
      return {pos,board:u>=.82||(!held.remote&&p.distanceTo(seat)*scale<.077&&toward>.035)};
    }
    for(const id of previous.keys())if(!palms.some(h=>h.id===id))previous.delete(id);
    for(const {id,p} of palms){
      const depth=eye&&(eye.z-p.z)*scale,down=eye&&(eye.y-p.y)*scale;
      const remote=eye&&Math.max(deck.distanceTo(eye),seat.distanceTo(eye))*scale>.64&&
        depth>.16&&depth<.55&&
        down>.14&&down<.65&&Math.abs(eye.x-p.x)*scale<.38;
      const near=p.distanceTo(deck)*scale<.105;
      if(!near&&!remote){previous.delete(id);continue}
      const a=previous.get(id);
      if(!a||a.last.distanceTo(p)*scale>.14){
        previous.set(id,{start:p,last:p});
        continue;
      }
      a.last=p;
      const direction=seat.clone().sub(deck);
      direction.y=0;
      const span=Math.min(.14,direction.length()*scale*.76);
      direction.normalize();
      const motion=p.clone().sub(a.start).multiplyScalar(scale);
      if(motion.y<.027&&motion.dot(direction)<.038)continue;
      held={id,start:a.start,last:p.clone(),missing:0,top:0,direction,span,remote:!near};
      return {pickup:true};
    }
    return {};
  };
}

export const surprises=['balloon','sheep','moth','station','star','express','water'];

// The signature trip leads the first hand. Shuffle every remaining card
// exactly once, including across the boundary between two hands.
export function deck(random=Math.random){
  const draw=invitations(random);
  let cards=[],last;
  return (round,site)=>{
    if(!draw(round,site))return;
    if(!cards.length){
      cards=surprises.slice(last?0:1);
      for(let i=cards.length-1;i>0;i--){
        const j=Math.floor(random()*(i+1));
        [cards[i],cards[j]]=[cards[j],cards[i]];
      }
      if(!last)cards.push('balloon');
      else if(cards.at(-1)===last){
        const i=Math.floor(random()*(cards.length-1));
        [cards[i],cards[cards.length-1]]=[last,cards[i]];
      }
    }
    last=cards.pop();
    return last;
  };
}

// Tickle the fleece, brush the clapper or tip the handle. Use actual motion,
// with a slightly longer chest sweep for a distant cue. A tracking jump or
// a second hand entering the scene must never complete the first stroke.
export function brush(target,scale){
  const previous=new Map();
  return (samples,eye)=>{
    const palms=samples.filter(h=>!h.tip&&h.manual);
    for(const id of previous.keys())if(!palms.some(h=>h.id===id))previous.delete(id);
    for(const {id,p} of palms){
      const near=p.distanceTo(target)*scale<.115;
      const depth=eye&&(eye.z-p.z)*scale,drop=eye&&(eye.y-p.y)*scale;
      const distant=eye&&eye.distanceTo(target)*scale>.62&&depth>.16&&depth<.55&&
        drop>.14&&drop<.65&&Math.abs(p.x-eye.x)*scale<.38;
      if(!near&&!distant){previous.delete(id);continue}
      const a=previous.get(id);
      if(!a||a.last.distanceTo(p)*scale>.14||a.near!==near){
        previous.set(id,{start:p,last:p,near});
        continue;
      }
      a.last=p;
      if(a.start.distanceTo(p)*scale>(near?.024:.075))return true;
    }
    return false;
  };
}
