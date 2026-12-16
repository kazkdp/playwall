// A bottle can leave the rack long before its colour is ready for harvest.
// Only settled doses count. The fruit and the courier outlive rack changes.
import { TRAVEL } from './vine-routes.js';

export const BOTTLES_PER_FRUIT=8;
export const RACK_CLEAR=1.55, FEED=2.12, IMPACT=FEED+.16, EMPTY=FEED+1.8, FLIGHT=4.5;
export const FILL_TIME=2.2, SETTLE=TRAVEL+FILL_TIME;
export const BLOOM=3, PLUCK=6.5, CLEAR=PLUCK+.76, ARRIVE=PLUCK+8, DEPART=5;
// The last puff lives for a full chimney cycle after emission ends.
const SMOKE_END=1.63+1/.17;

export function orchard(slots) {
  const jobs=[], stock=new Map(), fruits=new Map();
  let serial=0, next=0, quiet=0;
  function seal(bottle,hex,note) {
    if(bottle.harvest) return;
    const job={id:serial++,hex,note,bottle,slot:null,age:-1,flow:-1,
      settled:false,ripeAge:-1,trip:-1,delivered:false};
    bottle.harvest=job;
    jobs.push(job);
  }
  function cancel(bottle) {
    const j=bottle.harvest;
    if(!j) return;
    const i=jobs.indexOf(j);
    if(i>=0) jobs.splice(i,1);
    if(j.trip>=0 && j.trip<ARRIVE+DEPART) quiet=0;
    if(j.delivered) stock.set(j.hex,stock.get(j.hex)-1);
    if(j.fruit) {
      const f=j.fruit;
      if(f.feed===j) f.feed=null;
      if(f.ripe===j) f.ripe=null;
      if(j.settled) f.units--;
      if(!f.units) fruits.delete(j.hex);
      else if(!fruits.has(j.hex)) {
        // Undo after pickup. In a very small scan the old tip may have
        // been reassigned. Never draw a second bottle over its occupant.
        if(at(f.slot)) f.slot=null;
        fruits.set(j.hex,f);
      }
    }
    bottle.harvest=null;
  }
  function detach(bottles) {
    let airborne=null;
    for(const b of bottles) if(b.harvest) {
      const j=b.harvest;
      if(j.age<RACK_CLEAR) cancel(b);
      else {
        // The last bottle can finish pouring over the roots while a
        // fresh rack opens. The visual is released on retirement.
        if(j.age<FLIGHT) { j.detached=true; airborne=b; }
        else j.bottle=null;
        b.harvest=null;
      }
    }
    return airborne;
  }
  function at(slot) {
    for(const f of fruits.values()) if(f.slot===slot) return f;
  }
  function reserve() {
    // Prefer a fresh vine. Only compact scans can run out of tips.
    // Store the oldest idle fruit offscreen until its next feed.
    let spare=null;
    for(let i=0;i<slots.length;i++) {
      const slot=slots[next++%slots.length], f=at(slot);
      if(!f) return slot;
      if(!f.feed && !f.ripe && (!spare || f.last<spare.last)) spare=f;
    }
    if(!spare) return null;
    const slot=spare.slot;
    spare.slot=null;
    return slot;
  }
  function startFlow(j) {
    let f=fruits.get(j.hex);
    if(f?.feed || f?.ripe) return false;
    const slot=f?.slot ?? reserve();
    if(slot===null) return false;
    if(!f) {
      f={hex:j.hex,seed:j.id,units:0,ripe:null};
      fruits.set(j.hex,f);
    }
    f.feed=j;
    f.last=j.id;
    f.slot=j.slot=slot;
    j.fruit=f;
    j.flow=0;
    return true;
  }
  function update(dt,events,pouring=false) {
    quiet=Math.max(0,quiet-dt);
    let blooming=jobs.some(j=>j.ripeAge>=0 && j.trip<0);
    let busy=jobs.some(j=>j.age>=0 && j.age<FLIGHT);
    for(const j of jobs) {
      if(j.age<0) {
        if(busy || j.bottle.held || j.bottle.state!=='rack' || j.bottle.corkPop<1) continue;
        busy=true;
        j.age=0;
        events.launch(j);
      }
      const prev=j.age;
      j.age+=dt;
      if(prev<FEED && j.age>=FEED) events.drink(j);
      if(prev<FLIGHT && j.age>=FLIGHT) {
        events.retire(j);
        if(j.detached) j.bottle=null;
      }
      // Even if every tip is busy, release the rack on time. The
      // colour waits in the heart until its own branch is available.
      if(j.age<IMPACT || (j.flow<0 && !startFlow(j))) continue;
      j.flow+=Math.min(dt,j.age-IMPACT);
      if(j.flow<SETTLE) continue;
      const f=j.fruit;
      if(!j.settled) {
        f.units++;
        f.feed=null;
        j.settled=true;
        if(f.units<BOTTLES_PER_FRUIT) continue;
        f.ripe=j;
      }
      // Give each finished colour a turn, including its pollen and sound.
      // Waiting never holds up a bottle, another feed or the next puzzle.
      if(j.ripeAge<0) {
        if(blooming || quiet>0 || pouring || busy) continue;
        blooming=true;
        j.ripeAge=0;
        events.ripen(j);
      }
      j.ripeAge+=dt;
      if(j.trip<0 && j.ripeAge>=BLOOM && !pouring) {
        j.trip=0;
        quiet=ARRIVE+DEPART+1;
        events.depart?.(j);
      }
      if(j.trip<0) continue;
      const before=j.trip;
      j.trip+=dt;
      if(before<PLUCK && j.trip>=PLUCK) events.pluck(j);
      if(before<CLEAR && j.trip>=CLEAR) fruits.delete(j.hex);
      if(!j.delivered && j.trip>=ARRIVE) {
        j.delivered=true;
        stock.set(j.hex,(stock.get(j.hex)??0)+1);
        events.deliver(j);
      }
    }
    for(let i=jobs.length-1;i>=0;i--) {
      const j=jobs[i];
      if((j.settled && j.fruit.ripe!==j) || j.trip>ARRIVE+Math.max(SMOKE_END,DEPART)) jobs.splice(i,1);
    }
  }
  return {jobs,fruits,stock,seal,cancel,detach,update,
    get count(){let n=0;for(const k of stock.values()) n+=k;return n;},
    ready(bottles){return bottles.every(b=>!b.held && (!b.done || b.harvest?.age>=RACK_CLEAR));},
  };
}
