// The orchard outlives a single rack. Only the first stage needs the
// playable bottle. Everything after the pour belongs to the room.
import { Color, Vector3 } from '@iwsdk/core';
import { TRAVEL, CHARGE, FORK_TIME } from './vine-routes.js';
import { clearView, sway } from './vines.js';
import { harvestArt } from './harvest-art.js';
import { orchard, PLUCK, CLEAR, ARRIVE, DEPART, SETTLE, BOTTLES_PER_FRUIT, BLOOM } from './harvest-cycle.js';
import { orchardFlower, ease, STEM_REACH } from './orchard-flower.js';
import { couriers } from './couriers.js';

export function createFinale(parent,w,h,space,audio,rack,setGrabbable,tree) {
  const magic=rack.gardenUniforms, fit=rack.fit;
  const art=harvestArt(parent,magic);
  const flower=orchardFlower(art,rack.place,magic);
  const courier=couriers(art,flower,w,h,space,magic,fit);
  const branches=new Map();
  for(const path of rack.paths) {
    for(const s of path.shoots) if(s.slot>=0) branches.set(s.slot,s);
  }
  const harvest=orchard([...branches.keys()].sort((a,b)=>a-b));
  const dye=new Color(), point=new Vector3(), grip=new Vector3();
  // After picking, keep a fine trace in the grain until the next
  // harvest. Store only the colour and id, never the old bottle.
  const grain=magic.sap.value.map(()=>({hex:0,id:-1}));
  const stages=new Float32Array(grain.length);
  const events={
    launch({bottle:b}) {
      setGrabbable(b,false);
      b.state='finale';
      b.bounceY=b.bounceVel=b.hover=0;
      b.haloMat.opacity=0;
    },
    drink(j){tree.drink(j.hex);},
    burst(j){tree.burst(j.hex);},
    retire({bottle:b}){ b.root.visible=false; b.visualFillOverride=0; },
    ripen(j){audio.bellflower(branches.get(j.slot).path.getPointAt(1,point),j.note);},
    depart(j){audio.courierCall(fit.roost,j.note);},
    pluck(j){
      j.previous=grain[j.slot];
      grain[j.slot]={hex:j.hex,id:j.id};
      // Capture the loaded tip before the stem springs back. Even if a
      // frame skips the release, the bird has a real pickup position.
      j.pickup=branches.get(j.slot).path.getPointAt(1);
      sway(j.pickup,magic.time.value,1,magic);
      j.pickup.y-=.026;
      j.pickup.z+=STEM_REACH;
      audio.finaleNote(j.slot,j.pickup);
    },
    deliver(j){
      audio.arrive(fit.destination.perch,j.note);
      tree.deliver(j.hex,j.id);
    },
  };
  art.install();
  function update(dt) {
    harvest.update(dt,events,magic.pouring.value || magic.focus.value>.58);
    art.begin();
    const t=magic.time.value;
    const flying=harvest.flights[0];
    for(const j of harvest.flights) flower.fly(j,t);
    magic.sapActive.value=0;
    for(const b of magic.boughSap.value) b.set(0,0,0,-1);
    magic.glowA.value.setScalar(0);
    magic.glowB.value.setScalar(0);
    let lights=0;
    for(let slot=0;slot<grain.length;slot++) {
      dye.setHex(grain[slot].hex);
      magic.sap.value[slot].set(dye.r,dye.g,dye.b,-1);
    }
    magic.load.value.fill(0);
    stages.fill(0);
    magic.recoil.value.fill(-1);
    for(const fruit of magic.berries.value) fruit.size=0;
    for(const f of harvest.fruits.values()) {
      if(f.slot===null) continue;
      const {slot,hex,feed,ripe}=f;
      const branch=branches.get(slot);
      const elapsed=feed?.flow ?? SETTLE;
      const arrived=elapsed-TRAVEL;
      const packet=magic.sap.value[slot];
      dye.setHex(hex);
      let spill;
      if(feed) {
        const {route}=branch, side=slot%2;
        const d=route.pulseAt(elapsed);
        if(elapsed>=CHARGE && !feed.litBark) {
          // Include a stored dose released long after its original pour.
          magic.branchFlash.value[side].set(dye.r,dye.g,dye.b,t-(elapsed-CHARGE));
          feed.litBark=true;
        }
        if(elapsed>=route.startTime) {
          const along=d/route.riseEnd;
          const growth=magic.boughGrowth.value;
          growth.setComponent(side,Math.max(growth.getComponent(side),Math.min(1.4,along)));
          const wave=magic.boughSap.value[side];
          if(along<1.8 && (wave.w<0 || along<wave.w)) wave.set(dye.r,dye.g,dye.b,along);
        }
        if(elapsed>=FORK_TIME && !feed.litCrown) {
          magic.leafFlash.value[side+2].copy(magic.leafFlash.value[side]);
          magic.leafFlash.value[side].set(dye.r,dye.g,dye.b,t-(elapsed-FORK_TIME));
          rack.foliage.feed(side,hex,magic.leafFlash.value[side].w);
          feed.litCrown=true;
        }
        if(lights<2 && elapsed>=route.startTime && elapsed<TRAVEL+.5) {
          const source=lights ? magic.sourceB : magic.sourceA;
          const glow=lights ? magic.glowB : magic.glowA;
          spill=source.value;
          branch.route.getPointAt(d,spill);
          sway(source.value,t,branch.route.flex(d),magic);
          const beat=.5+.5*Math.cos(elapsed*10.6);
          const lift=(1-ease(FORK_TIME-.27,FORK_TIME+.12,elapsed))*(.35+.88*beat);
          glow.value.set(dye.r,dye.g,dye.b).multiplyScalar(
            (1+lift)*ease(route.startTime,route.startTime+.12,elapsed)*(1-ease(TRAVEL-.41,TRAVEL+.5,elapsed)));
          lights++;
        }
        magic.sapActive.value=1;
        const wake=Math.max(0,arrived)/1.65;
        packet.set(dye.r,dye.g,dye.b,d+wake);
        const growth=d+.015*ease(0,.03,d-route.riseEnd)+.14*ease(0,.64,arrived);
        magic.unfurled.value[slot]=Math.max(magic.unfurled.value[slot],growth);
      } else packet.set(dye.r,dye.g,dye.b,-1);

      // A shell opens once and stays attached across racks. Later
      // deliveries lift the liquid level inside that very same shell.
      const fraction=feed ? ease(.04,SETTLE-TRAVEL,arrived) : 0;
      const fill=(f.units+fraction)/BOTTLES_PER_FRUIT;
      if(fill<=0) continue;
      const first=f.units ? 1 : ease(.05,.82,arrived);
      const ripeness=ripe?.ripeAge ?? -1;
      const trip=ripe?.trip ?? -1, after=trip-PLUCK;
      const release=ease(0,.63,after);
      // Fraction is the existing liquid arrival clock. The same visual
      // follows a stored fruit to its new slot on a compact scan.
      stages[slot]=(f.units+fraction)*(1-release);
      const bloom=ease(0,BLOOM,ripeness);
      // A brief pressure change travels through the cradle as the
      // liquid lands. Both ends return exactly to the settled pose.
      const pulse=Math.sin(Math.PI*fraction);
      const breath=1+.035*Math.sin(Math.PI*bloom);
      const size=first*(.58+.42*fill)*breath;
      const weight=after<0 ? size*(.24+.76*fill) : Math.exp(-6*after)*Math.cos(after*12);
      magic.load.value[slot]=weight;
      if(after>=0) magic.recoil.value[slot]=after;
      if(spill) spill.y-=.026*weight*branch.route.roomFraction(packet.w)**2;
      branch.path.getPointAt(1,point);
      sway(point,t,1,magic);
      point.y-=.026*weight;
      const reach=ease(1.3,PLUCK-1.48,trip);
      flower.present(point,grip,reach,release);
      const k=clearView(grip,magic);
      const bud=first*(.61+.39*fill)*(1-release)*(1-.68*reach)*(1+.059*pulse);
      const turn=.032*Math.sin(t*1.17+f.seed)+.046*magic.wind.value;
      flower.flower(point,hex,k*bud,fill,f.seed*2.4+turn,bloom);
      if(after<0) {
        const drift=Math.sin(1.7*t+slot);
        const response=(.044-.021*fill)*drift+
          .013*magic.wind.value+.021*pulse*Math.sin(6.28*fraction);
        const swing=Math.max(-.062,Math.min(.062,response))*(1-ease(PLUCK-1.12,PLUCK-.46,trip));
        flower.fruit(grip,hex,k*size,fill,swing,magic.berries.value[slot]);
        if(ripeness>=0 && ripeness<BLOOM) flower.ripen(grip,hex,k,bloom);
      }
      if(ripe && trip>=0) courier.fly(ripe,grip,t,reach);
    }
    // The permanent stem stays. Its flowering spur folds away on pluck
    // and reverses on undo. Limit large jumps when a slot is reassigned.
    const crop=magic.fruiting.value,step=dt*9;
    for(let i=0;i<crop.length;i++) {
      crop[i]+=Math.max(-step,Math.min(step,stages[i]-crop[i]));
    }
    let away=false, attentive=false;
    for(const j of harvest.jobs) {
      if(j.trip>=0 && j.trip<ARRIVE+DEPART) away=true;
      if(j.ripeAge>=0 && j.trip<0) attentive=true;
      // Once clear of the stalk the courier carries its own frozen pose.
      if(j.trip>=CLEAR) courier.fly(j,j.pickup,t,1);
    }
    const priority=attentive || away ? 1 : flying ? .81 : magic.sapActive.value ? .66 : 0;
    const focus=magic.harvestFocus;
    focus.value+=(priority-focus.value)*(1-Math.exp(-dt*(priority>focus.value?5:1.65)));
    art.finish();
  }
  function cancel(b) {
    const j=b.harvest;
    if(j?.previous && grain[j.slot].id===j.id) grain[j.slot]=j.previous;
    if(j?.delivered) tree.recall(j.id);
    harvest.cancel(b);
    if(b.state!=='finale') return;
    b.root.position.copy(b.homePos);
    b.root.quaternion.copy(b.homeQuat);
    b.root.visible=true;
    b.visualFillOverride=null;
    b.visual.scale.setScalar(1);
    b.cork.position.x=0;
    b.state='rack';
    setGrabbable(b,true);
  }
  return {update,cancel,seal:harvest.seal,detach:harvest.detach,readyForNext:harvest.ready,
    get ready(){return art.ready;},
    get state(){return {
      delivered:harvest.count, required:BOTTLES_PER_FRUIT,
      fruits:[...harvest.fruits.values()].map(({hex,slot,units})=>({hex,slot,units})),
      jobs:harvest.jobs.map(({hex,slot,age,flow,trip})=>({hex,slot,age,flow,trip})),
    };},
    celebrate(level){audio.blossom(rack.place.seed,level%5===0);},
    dispose:art.dispose};
}
