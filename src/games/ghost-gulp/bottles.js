import { CAPACITY, load, pour } from './juice.js';
import { clamp } from './math.js';
import { SEALS } from './nights.js';

// Bottles filled in the best run. Older rounds counted differently.
const KEY='playwall_ghost_gulp_run';
export const FLIGHT=.9;

export function record() {
  try {
    const value=Number(localStorage.getItem(KEY));
    return Number.isSafeInteger(value) && value>0?value:0;
  } catch {return 0;}
}

export function save(s) {
  s.personalBest=s.score>s.best;
  if(!s.personalBest) return;
  s.best=s.score;
  try {localStorage.setItem(KEY,String(s.score));} catch { /* Keep the session best. */ }
}

// Three big flasks along the sill. y is the top of the neck.
export function shelf(width,height) {
  const size=Math.min(.19*height,.17*width);
  return Array.from({length:SEALS},(_,i)=>({
    ...load(),index:i,x:(i-1)*.345*width,y:-.475*height+1.3*size,z:.02+.56*size,
    size,full:false,glow:0,pop:0,
  }));
}

export const nextPlace=s=>s.bottles.find(b=>!b.full);

// A transfer owns a snapshot. Reeling and filling the next load continue
// independently, including when several members of a chain land together.
export function launch(s,events,partial=false) {
  if(s.target || s.turn || !s.tank.units || (!partial && s.tank.units<CAPACITY)) return;
  s.target=nextPlace(s);
  pour(s.tank,s.transfer);
  s.travel=0;
  events?.('launch',s.target);
}

export function deliver(s,dt,events) {
  for(const b of s.bottles) {
    b.glow=Math.max(0,b.glow-dt*1.42);
    b.pop=Math.max(0,b.pop-dt*1.75);
  }
  if(!s.target) return false;
  s.travel=clamp(s.travel+dt/FLIGHT);
  if(s.travel<1-1e-8) return false;
  const b=s.target;
  s.target=null;
  const full=s.transfer.units===CAPACITY;
  pour(s.transfer,b);
  if(!full) {
    s.partial=b;
    return false;
  }
  b.full=true;b.glow=1;
  s.score++;
  events?.('bottle',b);
  return true;
}
