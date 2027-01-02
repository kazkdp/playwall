import { wind } from './wind.js';
import { dragonfly } from './dragonfly.js';
import { beetle } from './beetle.js';
import { frog } from './frog.js';
import { acorn } from './acorn.js';
import { rain } from './rain.js';
import { slip } from './slip.js';
import { hail } from './hail.js';
import { itinerary,walking } from './visits.js';
import { fish,ladybirds,frost,jellyfish,honey,floating } from './guests.js';

export const kinds={wind,dragonfly,beetle,frog,acorn,rain,slip,hail,fish,ladybirds,frost,jellyfish,honey,floating};
export const visit=itinerary(kinds);

export function trouble({trouble:kind,turn=0}){
  return Object.hasOwn(kinds,kind)?{kind,turn,mode:'wait',time:0,force:0,dir:1,lost:[],shut:false}:null;
}
export function arrival(s,index){
  if(!walking(s.def))return null;
  const test=s.requested;
  if(Object.hasOwn(kinds,test)&&(!kinds[test].fits||kinds[test].fits(s.def)&&s.track.wheels)){
    s.requested=null;
    return trouble({trouble:test});
  }
  const chosen=visit(index);
  if(!chosen)return null;
  // A compact scan can reduce a pair to just its first part.
  const kind=chosen.kind==='slip'&&!s.track.wheels?'frog':chosen.kind;
  return trouble({trouble:kind,turn:chosen.turn});
}
// Something loose goes into the hand before anything below it does.
export function claim(s,h){if(s.trouble&&h.press)kinds[s.trouble.kind].claim?.(s,s.trouble,h)}
// `watch` is what everybody looks at, `fall` lets go of somebody in the air.
export function trip(s,dt,fall){
  const t=s.trouble;
  if(!t||t.mode==='done')return;
  // Every other visit is sleepy. The walkers and hands keep real time.
  if(t.turn%2)dt*=.78;
  const waiting=t.mode==='wait';
  // Positive travel is always towards the player, including sleepy visits.
  // Fix it for the event so leaning in cannot reverse a flight mid-air.
  if(waiting)t.dir=Math.sign(s.eye.x-s.layout.x)||-s.layout.sign;
  t.time+=dt;t.fall=fall;
  kinds[t.kind].step(s,t,dt);
  // The weather approaches from the side before the first impact.
  if(waiting&&t.mode!=='wait'&&['wind','hail','rain'].includes(t.kind)){
    t.warning=t.p;
  }
  if(t.warning){
    if(t.time<.48&&t.mode!=='done')t.watch=t.warning;
    else{if(t.watch===t.warning)t.watch=null;t.warning=null}
  }
}
export function saved(s){
  const t=s.trouble;
  if(!t)return;
  for(const a of t.lost){
    if(a.mode==='pinch'||a.mode==='palm')a.helped=true;
    if(a.saved||a.mode!=='walk')continue;
    a.saved=true;
    if(!a.helped)continue;
    // Back on their feet, thanks to a hand. The others saw it.
    s.emit('saved',a.p,a.type);a.wave=.9;
    for(const b of s.folk)if(b!==a&&b.mode==='walk'&&b.p.distanceToSquared(a.p)<.2)b.cheerAt=s.clock+.1+.07*(b.id%5);
  }
}
