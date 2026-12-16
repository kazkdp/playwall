// Woodland valley behind the wall, carved tree at the opening, living plants in the room.
import {
  AssetManager, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh,
  MeshBasicMaterial, RepeatWrapping, SRGBColorSpace, TextureLoader, Vector2, Vector3, Vector4,
} from '@iwsdk/core';
import { VINE_COUNT, gardenStage } from './room-garden.js';
import { trackHands } from './proximity.js';
import { dressWindow } from './living-edge.js';
import { breeze } from './breeze.js';
import { createLighting } from './lighting.js';
import { enchantment } from './enchantment.js';
import { createDrift } from './drift.js';
import { stageGrotto } from './grotto-assets.js';
import { createGrotto } from './grotto.js';
import { createValley } from './valley.js';
import { gardenPaths, growGarden, homeLane } from './vines.js';
import { nectarFlights } from './nectar.js';
import { createButterflies } from './butterflies.js';
import { createWisps } from './wisps.js';
import { mountTree } from './elderbloom.js';
import { makeTree } from './tree-shape.js';
import oakUrl from './art/TreeHero.glb?url';
import stonesUrl from './art/BouldersKit.glb?url';
import valleyUrl from './art/valley.webp?url';
import reliefUrl from './art/oak-grain.webp?url';
import barkUrl from './art/bark.webp?url';
import leavesUrl from './art/botanical.webp?url';

const { min, max } = Math;

function frame(w,h,bark) {
  const geometry = new BufferGeometry();
  const xyz = [], uv = [], rgb = [], index = [];
  for (const part of makeTree(w,h)) {
    const base = xyz.length / 3;
    xyz.push(...part.position);
    uv.push(...part.uv);
    rgb.push(...part.color);
    for (const i of part.index) index.push(i+base);
  }
  geometry.setAttribute('position', new Float32BufferAttribute(xyz,3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv,2));
  geometry.setAttribute('color', new Float32BufferAttribute(rgb,3));
  geometry.setIndex(index);
  const mesh = new Mesh(geometry, new MeshBasicMaterial({
    map: bark, color: 0xd9d6cf, side: DoubleSide, vertexColors: true, toneMapped: false,
  }));
  mesh.name = 'Elder tree';
  return mesh;
}

const bakedModels={oak:oakUrl,stones:stonesUrl};

export function createGarden(wall,room,w,h,space,ambience) {
  const loader = new TextureLoader();
  let pending=0;
  function load(url,colour=true) {
    pending++;
    const tex=loader.load(url,()=>{pending--;},undefined,()=>{
      pending--;
      console.warn('Potion Pour could not load',url);
    });
    if(colour) tex.colorSpace=SRGBColorSpace;
    tex.anisotropy=4;
    return tex;
  }
  // Keep the shipped valley available for a side-by-side Quest test.
  const grotto=new URLSearchParams(globalThis.location?.search).get('potions')==='grotto';
  const bark=load(barkUrl);
  // Borrowed by every bracket and plank. Garden owns the single dispose.
  bark.userData.shared=true;
  bark.wrapS=bark.wrapT=RepeatWrapping;
  const relief=grotto ? load(reliefUrl,false) : null;
  if(relief) relief.wrapS=relief.wrapT=RepeatWrapping;
  const effects = enchantment();
  const lighting = createLighting(w,h,effects.params.sunlight,bark);
  const updateWind = breeze(grotto);
  const magic = {
    grotto:{value:grotto}, bakedOak:{value:false},
    lampL:{value:new Vector3()},lampR:{value:new Vector3()},
    flameL:{value:new Color()},flameR:{value:new Color()},
    oakGrain:{value:relief},
    glowA:{value:new Vector3()},glowB:{value:new Vector3()},
    sourceA:{value:new Vector3()},sourceB:{value:new Vector3()},
    grips:{value:[new Vector4(0,0,0,0),new Vector4(0,0,0,0)]},
    floorY:{value:space?.floorY ?? -1.4},
    outlet:{value:new Vector2()},
    sapActive:{value:0}, harvestFocus:{value:0}, pouring:{value:false},
    sap:{value:Array.from({length:VINE_COUNT},()=>new Vector4(0,0,0,-1))},
    recoil:{value:new Float32Array(VINE_COUNT).fill(-1)},
    fruiting:{value:new Float32Array(VINE_COUNT)},
    unfurled:{value:new Float32Array(VINE_COUNT)}, load:{value:new Float32Array(VINE_COUNT)},
    pondCall:{value:new Vector4(0,0,0,-1)},
    shopWarmth:{value:0},smoke:{value:Array.from({length:7},()=>new Vector4(0,0,0,0))},
    // Eight fruiting tips and one airborne vial. A new bud can form on
    // a branch while its previous harvest is still on the way to the shop.
    berries:{value:Array.from({length:VINE_COUNT+1},()=>({centre:new Vector3(),tint:new Color(),size:0}))},
    keepsakes:{value:Array.from({length:6},()=>new Color(0))},
    still:{value:new Vector2()}, season:{value:0},
    front:{value:new Vector3()}, lean:{value:new Vector2()}, focus:{value:0}, celebrate:{value:0},
    ...lighting.params, ...effects.params, pulse: {value:0}, growth: {value:.06}, enchant: {value:new Color(0)},
    home: {value:homeLane(w,space)}, homePull:{value:homeLane(w,space)}, homeReach:{value:0}, head: {value:new Vector3(0,0,10)},
    left: {value:new Vector3(0,0,10)}, right: {value:new Vector3(0,0,10)},
  };
  let atlas,landscape,tree,scene,replacement;
  if(grotto) scene=createGrotto(room,w,h,space,magic);
  const {sockets,wood,edge}=dressWindow(room,w,h,magic,bark,space,scene?.geo);
  const paths = gardenPaths(w,h,space,grotto);
  const vines=growGarden(room,paths,magic,bark,space);
  if(grotto) {
    vines.seat([wood]);
    replacement=stageGrotto(AssetManager.createGLTFLoadTransaction(),bakedModels,
      {room,edge,scene,vines,magic,w,h,space});
  } else {
    atlas=load(leavesUrl);
    landscape=load(valleyUrl);
    scene=createValley(w,h,landscape,magic,atlas,bark);
    wall.add(scene.mesh);
    tree=mountTree(wall,w,h,()=>frame(w,h,bark),lighting,sockets,magic.home.value,
      trunk=>vines.seat([trunk,wood]));
  }
  const petals = createDrift(room,w,h,space,magic);
  const insects = createButterflies(room,paths,w,h,magic,scene.anchors);
  const wildlife = nectarFlights(room,paths,space,magic);
  const lights = createWisps(room,w,h,paths,insects.flights,magic,space,scene,vines.dew);
  const tint = new Color(0), tmp = new Color();
  let colors = [];
  let seasonTarget = 0;
  const planted=[];
  const flower=new Color();
  return {
    get ready(){ return pending===0 && (!tree || tree.ready) && scene.ready && (!replacement || replacement.ready); },
    bark, lighting, magic, grotto, valleyFit:scene.fit, anchors:scene.anchors,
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
      // Growth persists across levels. The first cork speeds up the unfurling.
      magic.growth.value = min(1,magic.growth.value + dt*(.043+.17*pulse));
      // Let the supporting vines reach their forks before sprouting.
      if (magic.growth.value >= .64) {
        magic.season.value = min(seasonTarget,magic.season.value+dt*(.037+.055*pulse));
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
      petals.dispose();
      insects.dispose();
      wildlife.dispose();
      lights.dispose();
      atlas?.dispose();
      replacement?.dispose();
      scene.dispose();
      tree?.dispose();
      bark.dispose();
      relief?.dispose();
      landscape?.dispose();
    },
  };
}
