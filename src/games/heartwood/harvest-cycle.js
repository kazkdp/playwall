// A bottle can leave the rack long before its colour is ready for harvest.
// Only settled doses count. The fruit and the courier outlive rack changes.
import { CHARGE, TRAVEL } from './vine-routes.js';

export const BOTTLES_PER_FRUIT=8;
export const RACK_CLEAR=.10, STAGGER=.18, HOVER=1.35;
export const FEED=2.12, IMPACT=FEED+.16, EMPTY=FEED+1.8, FLIGHT=4.5;
// First contact compresses the seed. Its rebound sends one wave through
// the trunk even when this colour is waiting for an occupied fruit.
export { CHARGE };
export const FILL_TIME=2.2, SETTLE=TRAVEL+FILL_TIME;
export const BLOOM=3, PLUCK=6.5, CLEAR=PLUCK+.76, ARRIVE=PLUCK+8, DEPART=5;

export function orchard(slots) {
  const jobs=[], flights=[], stock=new Map(), fruits=new Map();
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
    const flight=flights.indexOf(j);
    if(flight>=0) flights.splice(flight,1);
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
    const airborne=new Set();
    for(const b of bottles) if(b.harvest) {
      const j=b.harvest;
      if(!j.cleared) cancel(b);
      else {
        // Keep only the visuals still flying when the next rack opens.
        if(j.age<FLIGHT) { j.detached=true; airborne.add(b); }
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
    // Keep ageing doses that are still travelling after the glass retires.
    for(const j of jobs) if(j.age>=FLIGHT) j.age+=dt;
    let blooming=jobs.some(j=>j.ripeAge>=0 && j.trip<0);
    // Launch in release order. A held bottle may have sealed first but
    // cannot jump ahead of another bottle already at the hollow.
    // Dispatch the whole group as soon as the corks seat. Stagger
    // only the visuals, never the time to the next playable rack.
    const available=j=>j.age<0 && !j.bottle.held && j.bottle.state==='rack' && j.bottle.corkPop>=1;
    if(jobs.some(available)) {
      const group=jobs.filter(available);
      const last=flights.at(-1);
      const first=last ? Math.min(STAGGER,Math.max(0,STAGGER-last.age)) : 0;
      const gap=Math.min(STAGGER,(.46-first)/Math.max(1,group.length-1));
      group.forEach((j,i)=>{
        j.delay=first+i*gap;
        j.elapsed=j.age=0;
        flights.push(j);
        events.launch(j);
      });
    }
    // Reserve only the final tilt and jet. Waiting bottles drift forward
    // as the leader descends, independently of the puzzle and the tips.
    let rank=0;
    for(let i=0;i<flights.length;i++) {
      const j=flights[i], prev=j.age;
      j.elapsed+=dt;
      j.cleared=j.elapsed>=RACK_CLEAR;
      j.rank=rank;
      const waiting=i>0 && flights[i-1].age<EMPTY+.12;
      j.age=Math.min(waiting ? HOVER : FLIGHT,prev+dt,Math.max(0,j.elapsed-j.delay));
      const t=Math.min(1,Math.max(0,(j.age-HOVER)/(FEED-HOVER)));
      rank+=1-t*t*(3-2*t);
      if(prev<IMPACT && j.age>=IMPACT) events.drink(j);
      if(prev<IMPACT+CHARGE && j.age>=IMPACT+CHARGE) events.burst(j);
      if(j.age>=FLIGHT) {
        events.retire(j);
        if(j.detached) j.bottle=null;
      }
    }
    while(flights[0]?.age>=FLIGHT) flights.shift();
    for(const j of jobs) {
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
        if(blooming || quiet>0 || pouring || flights.length) continue;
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
      if((j.settled && j.fruit.ripe!==j) || j.trip>ARRIVE+DEPART) jobs.splice(i,1);
    }
  }
  return {jobs,flights,fruits,stock,seal,cancel,detach,update,
    get count(){let n=0;for(const k of stock.values()) n+=k;return n;},
    ready(bottles){return bottles.every(b=>!b.held && (!b.done || b.harvest?.cleared));},
  };
}
