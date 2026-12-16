// The orchard outlives a single rack. Only the first stage needs the
// playable bottle. Everything after the pour belongs to the room.
import { Color, Vector3 } from '@iwsdk/core';
import { TRAVEL, sapDistance } from './vine-routes.js';
import { heartSeat } from './room-garden.js';
import { clearView, sway } from './vines.js';
import { harvestArt } from './harvest-art.js';
import { orchard, FEED, FLIGHT, IMPACT, PLUCK, RIPE } from './harvest-cycle.js';
import { orchardFlower, ease } from './orchard-flower.js';
import { woodlandShop } from './woodland-shop.js';
import { couriers } from './couriers.js';

export function createFinale(parent,w,h,space,audio,shelf,setGrabbable) {
  const magic=shelf.gardenUniforms, fit=shelf.valleyFit;
  const art=harvestArt(parent,magic);
  const seat=new Vector3(...heartSeat(w,h));
  const flower=orchardFlower(art,seat,shelf.bark);
  const shop=woodlandShop(art,flower,fit,magic);
  const courier=couriers(art,flower,w,h,space,magic,fit,shop);
  const branches=new Map();
  for(const path of shelf.paths) {
    for(const s of path.shoots) if(s.slot>=0) branches.set(s.slot,s);
  }
  const tree=orchard([...branches.keys()].sort((a,b)=>a-b));
  const dye=new Color(), point=new Vector3(), grip=new Vector3();
  // After picking, keep a fine trace in the grain until the next
  // harvest. Store only the colour and id, never the old bottle.
  const grain=magic.sap.value.map(()=>({hex:0,id:-1}));
  const events={
    launch({bottle:b}) {
      setGrabbable(b,false);
      b.state='finale';
      b.bounceY=b.bounceVel=b.hover=0;
      b.haloMat.opacity=0;
    },
    drink(){audio.drink(seat);},
    retire({bottle:b}){ b.root.visible=false; b.visualFillOverride=0; },
    ripen(j){audio.bellflower(branches.get(j.slot).path.getPointAt(1,point),j.note);},
    pluck(j){
      j.previous=grain[j.slot];
      grain[j.slot]={hex:j.hex,id:j.id};
      audio.finaleNote(j.slot,branches.get(j.slot).path.getPointAt(1,point));
    },
    deliver(j){audio.arrive(shop.perch,j.note);},
  };
  art.install();
  function update(dt) {
    tree.update(dt,events);
    art.begin();
    const t=magic.time.value;
    const flying=tree.jobs.find(j=>j.age>=0 && j.age<FLIGHT);
    const feeding=tree.jobs.find(j=>j.age>=FEED && j.age<FEED+2.08);
    flower.drawHeart(feeding??flying,t);
    if(flying) flower.fly(flying);
    magic.sapActive.value=0;
    for(let slot=0;slot<grain.length;slot++) {
      dye.setHex(grain[slot].hex);
      magic.sap.value[slot].set(dye.r,dye.g,dye.b,-1);
    }
    magic.load.value.fill(0);
    for(const fruit of magic.berries.value) fruit.size=0;
    for(const j of tree.jobs) {
      if(j.age<0 || j.delivered && j.trip>5.3) continue;
      const branch=branches.get(j.slot);
      // The first drop lands at 1.47 s. Every job has its own clock
      // and colour, even when the next bottle launches during this bloom.
      const elapsed=j.age-IMPACT;
      const d=sapDistance(elapsed);
      const arrived=elapsed-TRAVEL;
      if(elapsed>=0 && j.trip<PLUCK) {
        magic.growth.value=Math.max(magic.growth.value,.68*ease(0,.42,d));
        dye.setHex(j.hex);
        const wake=Math.min(.67,Math.max(0,arrived)*.25);
        if(wake<.64) magic.sapActive.value=1;
        magic.sap.value[j.slot].set(dye.r,dye.g,dye.b,d+wake);
        // A ring is fully open under the moving light. Give the last
        // leaves time to uncurl, and keep grown wood on later harvests.
        const growth=d+.015*ease(0,.03,d)+.14*ease(0,.64,arrived);
        magic.unfurled.value[j.slot]=Math.max(magic.unfurled.value[j.slot],growth);
      }
      const after=j.trip-PLUCK;
      const growing=ease(.10,.65,arrived);
      const weight=after<0 ? growing : Math.exp(-9*after)*Math.cos(after*18);
      if(after<.45) magic.load.value[j.slot]=weight;
      branch.path.getPointAt(1,point);
      sway(point,t,1,magic);
      point.y-=.026*weight;
      // Withdraw the petals before the bird settles. Only the stalk
      // recoils on release, the bird keeps the original pickup position.
      const reach=ease(.36,1.26,j.trip);
      flower.present(point,grip,reach,ease(0,.24,after));
      const k=clearView(grip,magic);
      const bud=ease(0,.34,arrived)*(1-ease(.04,.43,after))*(1-.68*reach);
      const open=ease(.11,.79,arrived);
      flower.flower(point,j.hex,k*bud,open,t*.065+j.id*2.4);
      if(after<0) {
        const swing=.095*Math.sin(2.6*t+j.slot)*(1-ease(1.52,PLUCK,j.trip));
        const fill=ease(.19,RIPE-IMPACT-TRAVEL,arrived);
        flower.fruit(grip,j.hex,k*growing,fill,swing,0,magic.berries.value[j.slot]);
      }
      courier(j,grip,t,reach);
    }
    shop.update(tree,t);
    art.finish();
  }
  function cancel(b) {
    const j=b.harvest;
    if(j?.previous && grain[j.slot].id===j.id) grain[j.slot]=j.previous;
    tree.cancel(b);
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
  return {update,cancel,seal:tree.seal,detach:tree.detach,readyForNext:tree.ready,
    get ready(){return art.ready;},
    get state(){return {delivered:tree.count,jobs:tree.jobs.map(({hex,slot,age,trip,walk})=>({hex,slot,age,trip,walk}))};},
    celebrate(level){audio.blossom(seat,level%5===0);},
    dispose:art.dispose};
}
