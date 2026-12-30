import { CREEPER, SPLITTER } from './cast.js';
import { depart } from './flight.js';
import { clamp } from './math.js';

// Three bottles make a night. Each bottle buys time, a little less every
// night, so everybody meets their own limit. The first two are generous.
export const SEALS=3, START=60, FULL=70;
const BONUS=[30,24,17,12,9,7,6,5,4];
export const bonus=night=>BONUS[Math.min(night,BONUS.length)-1];
// The pause while the full bottles leave and empty ones arrive.
export const TURN=2.4;
// Ghosts get quicker by a hair each night.
export const quicken=s=>Math.min(1.24,1+.04*((s.night||1)-1));

export const sealed=s=>s.bottles.reduce((n,b)=>n+(b.full?1:0),0);

export function begin(s,night) {
  s.night=night;s.paid=0;s.robbed=false;
  // A newcomer opens the night it first appears in.
  s.creepIn=night===2?1.2:night>2?9:Infinity;
  s.splitIn=night===3?1.2:night>3?5:Infinity;
}

// Bottle landed: more time, and a new night after the third one.
export function reward(s,events) {
  // Refilling a stolen place earns less, so no night can go on for ever.
  s.remaining=clamp(s.remaining+(s.paid++<SEALS?bonus(s.night):Math.min(8,bonus(s.night))),0,FULL);
  events?.('time');
  if(sealed(s)<SEALS) return;
  s.turn=TURN;
  if(s.thief) {
    const g=s.thief;
    g.thief=s.thief=null;
    if(!g.reel) depart(g);
  }
  events?.('night');
}

const count=(s,kind)=>s.ghosts.filter(g=>g.live && (kind===undefined || g.kind===kind)).length;

// The splitter needs two free places to burst into, so hold some back.
export function room(s) {
  const reserve=s.splitIn<=0 || s.ghosts.some(g=>g.live && g.kind===SPLITTER && !g.exit);
  return count(s)<(reserve?3:s.ghosts.length);
}

export function newcomers(s,dt,spawn,events) {
  if(!count(s,CREEPER) && (s.creepIn-=dt)<=0) {
    const g=spawn(s,CREEPER,0);
    if(g) {s.creepIn=Math.max(8,17-2*s.night)+4*s.deck.random();events?.('newcomer',g);}
  }
  if(!count(s,SPLITTER) && (s.splitIn-=dt)<=0 && count(s)<3) {
    const g=spawn(s,SPLITTER,0);
    if(g) {s.splitIn=Math.max(9,20-2*s.night)+4*s.deck.random();events?.('newcomer',g);}
  }
}
