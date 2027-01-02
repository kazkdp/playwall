import { wind } from './wind.js';
import { dragonfly } from './dragonfly.js';
import { beetle } from './beetle.js';
import { frog } from './frog.js';
import { acorn } from './acorn.js';
import { rain } from './rain.js';
import { slip } from './slip.js';
import { hail } from './hail.js';

// What can go wrong, by the name a row in levels.js gives as `trouble`. Each
// has `step(s,t,dt)`. `t.mode` starts at 'wait' and ends at 'done'.
export const kinds={wind,dragonfly,beetle,frog,acorn,rain,slip,hail};

export function trouble(def){
  const kind=def.trouble;
  return kind?{kind,mode:'wait',time:0,force:0,dir:1,lost:[],shut:false}:null;
}
// Something loose goes into the hand before anything below it does.
export function claim(s,h){if(s.trouble&&h.press)kinds[s.trouble.kind].claim?.(s,s.trouble,h)}
// `watch` is what everybody looks at, `fall` lets go of somebody in the air.
export function trip(s,dt,fall){
  const t=s.trouble;
  if(!t||t.mode==='done')return;
  t.time+=dt;t.fall=fall;
  kinds[t.kind].step(s,t,dt);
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
