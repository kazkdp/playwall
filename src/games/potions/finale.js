// The orchard outlives a single rack. Only the first stage needs the
// playable bottle. Everything after the pour belongs to the room.
import { Color, Vector3 } from '@iwsdk/core';
import { heartSeat } from './room-garden.js';
import { clearView, sway } from './vines.js';
import { harvestArt } from './harvest-art.js';
import { orchard, FEED, FLIGHT, PLUCK, RIPE } from './harvest-cycle.js';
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
  // A very shallow scan can exclude both outward flights of growing wood.
  // Keep the loop working at the existing crown instead of waiting forever.
  if(!branches.size) shelf.paths.forEach(({crown},slot)=>branches.set(slot,{path:crown,fallback:true}));
  const tree=orchard([...branches.keys()].sort((a,b)=>a-b));
  const dye=new Color(), point=new Vector3(), grip=new Vector3();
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
    pluck(j){audio.finaleNote(j.slot,branches.get(j.slot).path.getPointAt(1,point));},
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
    for(const v of magic.sap.value) v.w=-1;
    magic.load.value.fill(0);
    for(const fruit of magic.berries.value) fruit.size=0;
    for(const j of tree.jobs) {
      if(j.age<0 || j.delivered && j.trip>5.3) continue;
      const branch=branches.get(j.slot);
      // The wave wakes the parent stem before its fork can carry a fruit.
      const d=(j.age-FEED)/1.92;
      if(d<.61) magic.growth.value=Math.max(magic.growth.value,.64*ease(0,.43,d));
      if(d>=0 && d<1.41) {
        dye.setHex(j.hex);
        magic.sap.value[j.slot].set(dye.r,dye.g,dye.b,d);
        if(!branch.fallback) {
          const u=ease(.32+.20*branch.fork,.98,d);
          magic.unfurled.value[j.slot]=Math.max(magic.unfurled.value[j.slot],
            branch.begin+u*(branch.end+.14-branch.begin));
        }
      }
      const after=j.trip-PLUCK;
      const growing=ease(RIPE-1.31,RIPE-.41,j.age);
      const weight=after<0 ? growing : Math.exp(-9*after)*Math.cos(after*18);
      if(after<.45 && !branch.fallback) magic.load.value[j.slot]=weight;
      branch.path.getPointAt(1,point);
      sway(point,t,1,magic);
      if(!branch.fallback) point.y-=.026*weight;
      // Withdraw the petals before the bird settles. Only the stalk
      // recoils on release, the bird keeps the original pickup position.
      const reach=ease(.36,1.26,j.trip);
      flower.present(point,grip,reach,ease(0,.24,after));
      const k=clearView(grip,magic);
      const bud=ease(.88,1.07,d)*(1-ease(.04,.43,after))*(1-.68*reach);
      const open=ease(.98,1.26,d);
      flower.flower(point,j.hex,k*bud,open,t*.065+j.id*2.4);
      if(after<0) {
        const swing=.095*Math.sin(2.6*t+j.slot)*(1-ease(1.52,PLUCK,j.trip));
        const fill=ease(RIPE-.88,RIPE,j.age);
        flower.fruit(grip,j.hex,k*growing,fill,swing);
        const berry=magic.berries.value[j.slot];
        berry.centre.copy(grip);
        berry.centre.y-=flower.centreDrop()*k*growing;
        berry.tint.setHex(j.hex);
        berry.size=k*growing*fill;
      }
      courier(j,grip,t,reach);
    }
    shop.update(tree,t);
    art.finish();
  }
  function cancel(b) {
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
