// Time here advances with the world. Waiting for a hand, a branch or a
// courier never advances a later stage. A job owns its colour across racks.
export const FLIGHT=2.16, FEED=1.37, RIPE=4.66, PLUCK=2.08, ARRIVE=4.72, WALK=5.6;

// The cue starts as liquid leaves the lip, then the jet reaches the hollow.
export const IMPACT=FEED+.10;

export function orchard(slots) {
  const jobs=[], stock=new Map();
  let serial=0, next=0, cooldown=0, bell=0;
  function seal(bottle,hex,note) {
    if(bottle.harvest) return;
    const job={id:serial++,hex,note,bottle,slot:null,age:-1,trip:-1,walk:-1,delivered:false};
    bottle.harvest=job;
    jobs.push(job);
  }
  function cancel(bottle) {
    const job=bottle.harvest;
    if(!job) return;
    const i=jobs.indexOf(job);
    if(i>=0) jobs.splice(i,1);
    if(job.delivered) stock.set(job.hex,stock.get(job.hex)-1);
    bottle.harvest=null;
  }
  function detach(bottles) {
    for(const b of bottles) if(b.harvest) {
      // A developer reset can interrupt a pour. Ordinary rack changes
      // leave the growing fruit and couriers in the room.
      if(b.harvest.age<FLIGHT) cancel(b);
      else { b.harvest.bottle=null; b.harvest=null; }
    }
  }
  function freeSlot() {
    for(let i=0;i<slots.length;i++) {
      const slot=slots[next++%slots.length];
      if(!jobs.some(j=>j.slot===slot && j.trip<PLUCK+.45)) return slot;
    }
    return null;
  }
  function update(dt,events) {
    cooldown-=dt; bell-=dt;
    let busy=jobs.some(j=>j.age>=0 && j.age<FLIGHT);
    let birds=jobs.filter(j=>j.trip>=0 && j.trip<ARRIVE+.48).length;
    const clustered=jobs.filter(j=>j.age>=RIPE && j.trip<0).length>=2;
    for(const j of jobs) {
      if(j.age<0) {
        if(busy || j.bottle.held || j.bottle.state!=='rack' || j.bottle.corkPop<1) continue;
        j.slot=freeSlot();
        if(j.slot===null) continue;
        busy=true;
        j.age=0;
        events.launch(j);
      }
      const prev=j.age;
      j.age+=dt;
      if(prev<FEED && j.age>=FEED) events.drink(j);
      if(prev<FLIGHT && j.age>=FLIGHT) events.retire(j);
      if(prev<RIPE && j.age>=RIPE) events.ripen(j);
      if(j.trip<0 && j.age>=RIPE && (clustered || j.age>=RIPE+2.8) && birds<2 && cooldown<=0) {
        birds++;
        cooldown=1.17;
        j.trip=0;
      }
      if(j.trip<0) continue;
      const before=j.trip;
      j.trip+=dt;
      if(before<PLUCK && j.trip>=PLUCK) events.pluck(j);
      if(!j.delivered && j.trip>=ARRIVE) {
        j.delivered=true;
        stock.set(j.hex,(stock.get(j.hex)??0)+1);
        events.deliver(j);
      }
      if(j.delivered && j.walk<0 && bell<=0) { j.walk=0; bell=1.83; }
      if(j.walk>=0) j.walk+=dt;
    }
    for(let i=jobs.length-1;i>=0;i--) if(jobs[i].walk>WALK) jobs.splice(i,1);
  }
  return {jobs,stock,seal,cancel,detach,update,
    get count(){let n=0;for(const k of stock.values()) n+=k;return n;},
    ready(bottles){return bottles.every(b=>!b.held && (!b.done || b.harvest?.age>=FLIGHT));},
  };
}
