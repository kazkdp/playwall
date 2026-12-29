import { CAPACITY, load, pour } from './juice.js';
import { clamp } from './math.js';

const KEY='playwall_ghost_gulp_best';
export const PLACES=10;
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

export function shelf(width,height) {
  const pitch=Math.min((width-.094)/PLACES,.21);
  const size=Math.min(.78*pitch,.096*height);
  return Array.from({length:PLACES},(_,i)=>({
    ...load(),index:i,x:(i-4.5)*pitch,y:-.47*height+1.44*size,z:.012+.55*size,
    size,pitch,full:false,credits:0,gold:false,glow:0,pop:0,
  }));
}

export function nextPlace(s) {
  for(const b of s.bottles) if(!b.full) return b;
  const i=s.score%PLACES;
  return s.bottles[i]===s.thief?.thief?s.bottles[(i+1)%PLACES]:s.bottles[i];
}

// A transfer owns a snapshot. Reeling and filling the next load continue
// independently, including when several members of a chain land together.
export function launch(s,events,partial=false) {
  if(s.target || !s.tank.units || (!partial && s.tank.units<CAPACITY)) return;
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
    b.full=false;
    return false;
  }
  b.credits++;
  b.gold=s.score>=PLACES;
  b.full=true;b.glow=1;
  s.score++;
  events?.('bottle',b);
  launch(s,events);
  return true;
}
