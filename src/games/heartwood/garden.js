// The tree, its shoots and the harvest share one clock across racks.
import tissueUrl from './art/lamina.png?url';
import { Color, TextureLoader, Vector2, Vector3, Vector4 } from '@iwsdk/core';
import { BURSTS } from './tree/pulse.js';
import { VINE_COUNT, gardenStage } from './room-garden.js';
import { trackHands } from './proximity.js';
import { breeze } from './breeze.js';
import { createLighting } from './lighting.js';
import { enchantment } from './enchantment.js';
import { createDrift } from './drift.js';
import { worldFit } from './world-fit.js';
import { placeTree } from './tree/shape.js';
import { gardenPaths, growGarden, homeLane } from './vines.js';
import { nectarFlights } from './nectar.js';
import { createButterflies } from './butterflies.js';
import { createWisps } from './wisps.js';
const { min, max } = Math;

export function createGarden(room,w,h,space,ambience,eye) {
  const effects = enchantment();
  const updateWind = breeze();
  // Heartwood: the tree stands on the real floor where the wall was set.
  const place = placeTree(space);
  const lighting = createLighting(w,h,effects.params.sunlight,place);
  const tissueReady={value:false};
  const tissue=new TextureLoader().load(tissueUrl,()=>{tissueReady.value=true;},undefined,
    ()=>console.warn('Heartwood is using untextured foliage.'));
  tissue.flipY=false;
  tissue.anisotropy=2;
  const magic = {
    tissue:{value:tissue},tissueReady,
    treeHeart:{value:place.heart}, afterglow:{value:new Color(0)},
    bursts:{value:Array.from({length:BURSTS},()=>new Vector4(0,0,0,-100))},
    lampL:{value:new Vector3()},lampR:{value:new Vector3()},
    glowA:{value:new Vector3()},glowB:{value:new Vector3()},
    sourceA:{value:new Vector3()},sourceB:{value:new Vector3()},
    grips:{value:[new Vector4(0,0,0,0),new Vector4(0,0,0,0)]},
    floorY:{value:space?.floorY ?? -1.4},
    dose:{value:new Vector4(0,0,0,-10)},
    sapActive:{value:0}, harvestFocus:{value:0}, pouring:{value:false},
    boughSap:{value:[new Vector4(0,0,0,-1),new Vector4(0,0,0,-1)]},
    boughGrowth:{value:new Vector2()}, sideGrowth:{value:new Vector2()},
    branchFlash:{value:[new Vector4(0,0,0,-10),new Vector4(0,0,0,-10)]},
    // Newest and preceding wave per side. A second dose may enter
    // while the first is still rounding the back of a large room.
    leafFlash:{value:Array.from({length:4},()=>new Vector4(0,0,0,-10))},
    sap:{value:Array.from({length:VINE_COUNT},()=>new Vector4(0,0,0,-1))},
    recoil:{value:new Float32Array(VINE_COUNT).fill(-1)},
    fruiting:{value:new Float32Array(VINE_COUNT)},
    unfurled:{value:new Float32Array(VINE_COUNT)}, load:{value:new Float32Array(VINE_COUNT)},
    // Eight fruiting tips and one airborne vial. A new bud can form on
    // a branch while its previous harvest is still in flight.
    berries:{value:Array.from({length:VINE_COUNT+1},()=>({centre:new Vector3(),tint:new Color(),size:0}))},
    keepsakes:{value:Array.from({length:6},()=>new Color(0))},
    still:{value:new Vector2()}, season:{value:0},
    front:{value:new Vector3()}, lean:{value:new Vector2()}, focus:{value:0}, celebrate:{value:0},
    ...lighting.params, ...effects.params, pulse: {value:0}, growth: {value:0}, enchant: {value:new Color(0)},
    home: {value:homeLane(w,space)}, homePull:{value:homeLane(w,space)}, homeReach:{value:0}, head: {value:new Vector3(0,0,10)},
    left: {value:new Vector3(0,0,10)}, right: {value:new Vector3(0,0,10)},
  };
  const fit=worldFit(w,h,place);
  const paths=gardenPaths(w,h,space,place);
  const vines=growGarden(room,paths,magic,space,eye);
  const petals = createDrift(room,w,h,space,magic);
  const insects = createButterflies(room,paths,w,h,magic,fit.anchors);
  const wildlife = nectarFlights(room,paths,space,magic);
  const lights = createWisps(room,w,h,paths,insects.flights,magic,space,vines.dew);
  const tint = new Color(0), tmp = new Color();
  let colors = [];
  let seasonTarget = 0;
  const planted=[];
  const flower=new Color();
  return {
    magic, fit, place, foliage:vines.foliage,
    paths,
    setLevel(level) {
      // Earn a little more room growth with each solve, up to the full rack.
      // A retry or undo never takes a branch away during this visit.
      seasonTarget = max(seasonTarget,gardenStage(level));
    },
    enchant(next,k) {
      magic.pulse.value = next.length > colors.length || k===1 ? 1 : 0;
      effects.set(next);
      for (const hex of next) if (!planted.includes(hex) && planted.length<6) planted.push(hex);
      colors = next;
      tint.setRGB(0,0,0);
      for (const hex of colors) tint.add(tmp.setHex(hex));
      tint.multiplyScalar((.45+.55*k)/max(1,colors.length));
    },
    update(dt,head,bottles,hands,pouring,celebrating) {
      const age = magic.time.value += dt;
      trackHands(magic.grips.value,hands,dt);
      if (head?.isVector3) magic.head.value.copy(head);
      let held = 0;
      for (const b of bottles ?? []) if (b.held) {
        const last = held ? magic.right.value : magic.left.value;
        const still = magic.still.value;
        const calm = !pouring && last.distanceTo(b.root.position)<.12*dt;
        const amount = still.getComponent(held);
        still.setComponent(held, amount+(Number(calm)-amount)*(1-Math.exp(-dt*(calm ? 2 : 9))));
        last.copy(b.root.position);
        if (++held===2) break;
      }
      if (held<2) { magic.right.value.z=10; magic.still.value.y=0; }
      if (!held) { magic.left.value.z=10; magic.still.value.x=0; }
      magic.pouring.value=!!pouring;
      magic.focus.value += ((pouring ? 1 : held ? .35 : 0)-magic.focus.value)*(1-Math.exp(-dt*6));
      magic.celebrate.value += (Number(!!celebrating)-magic.celebrate.value)*(1-Math.exp(-dt*3));
      updateWind(dt,magic);
      const pulse = magic.pulse.value = max(0,magic.pulse.value-dt*.49);
      // A fork only opens after sap arrives on its own side. A later
      // dose cannot retract mature growth while the next rack opens.
      const [west,east]=magic.leafFlash.value;
      const flush=max(0,1-(age-max(west.w,east.w))/1.65);
      const growth=magic.sideGrowth.value;
      for(let i=0;i<2;i++) {
        const since=age-magic.leafFlash.value[i].w;
        if(magic.leafFlash.value[i].w<0) continue;
        const opening=1-Math.exp(-since*1.32);
        growth.setComponent(i,min(1,max(opening,growth.getComponent(i)+dt*(.043+.065*pulse))));
      }
      magic.growth.value=max(growth.x,growth.y);
      // Let the supporting vines reach their forks before sprouting.
      if (magic.growth.value >= .64) {
        magic.season.value = min(seasonTarget,magic.season.value+dt*(.037+.071*flush));
      }
      for(let i=0;i<planted.length;i++) {
        magic.keepsakes.value[i].lerp(flower.setHex(planted[i]),min(1,dt*3));
      }
      magic.enchant.value.lerp(tmp.copy(tint).multiplyScalar(1+1.45*pulse),min(1,dt*4));
      effects.update(dt);
      petals.update(age);
      insects.update(age,colors,dt);
      wildlife.update(age);
      ambience?.(magic,insects.flights,wildlife.hover);
    },
    // Read the current frame's sap, tips and flight poses after the harvest.
    finishFrame(dt) {
      vines.reveal();
      lights.update(dt,magic.time.value,colors);
    },
    dispose() {
      tissue.dispose();
      petals.dispose();
      insects.dispose();
      wildlife.dispose();
      lights.dispose();
    },
  };
}
