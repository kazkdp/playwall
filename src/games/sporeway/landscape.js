import { daylight } from './daylight.js';
import { levels } from './levels.js';
import { ease } from './layout.js';

// Both ends of a crossing are in the same valley. A return to the grove
// after A Thousand Wishes brings back the neighbours that settled there.
export const maps=[
  {name:'Clover Glen',sky:0xffedbe,shade:0x679580,leaf:0x89bc39},
  {name:'Lantern Grove',sky:0xffe8b2,shade:0x39747a},
  {name:'Bluebell Hollow',sky:0xc4c2ff,shade:0x445788,leaf:0x638ab3},
  {name:'Dandelion Meadow',sky:0xffefae,shade:0x22635c},
];
export const mapFor=level=>Math.floor(level/5);
export const nextLevel=level=>level===levels.length-1?7:level+1;
export const celebration=3.2;

export function landscape(){
  return {time:0,map:0,entered:0,wind:0,rotor:0,light:daylight(),
    villages:maps.map(()=>({count:0,celebrated:false,residents:[],arrivedAt:0}))};
}
export function arrive(world,{id,type,pack,seed}){
  const village=world.villages[world.map];
  if(!village.count)village.arrivedAt=world.time;
  // Keep identities, never a reference to a previous puzzle or its track.
  if(village.count<3)village.residents.push({id,type,pack,seed,ready:world.time+1.4});
  village.count++;
}
export function gust(time){
  const phase=time%18;
  return ease((phase-7)/2.3)*ease((13-phase)/3);
}
export function weather(world,dt){
  world.time+=dt;
  // A slow pulse passes through the valley. Integrate the mill's speed
  // instead of multiplying a changing speed by the whole session time.
  world.wind=gust(world.time);
  world.rotor+=dt*(.5+.58*world.wind);
}

// Only the timber retires. Both landings stay at the original survey height
// through celebrations, map changes and replay.
export function transition(s){
  const next=nextLevel(s.level);
  const left=celebration-s.cheer;
  const outgoing=mapFor(next)!==s.world.map?ease(1-left/1.16):0;
  const incoming=s.world.entered?ease(1-(s.world.time-s.world.entered)/1.04):0;
  return {departure:s.layout.y,destination:s.layout.y,
    timber:ease((left-1.25)/.93),mist:Math.max(outgoing,incoming)};
}

// A shared survey of the little suspension walk behind the village.
// In arrival-portal coordinates, +z faces the room.
export function villageWalk(sign,t,out){
  return out.set(sign*(-.72+1.71*t),-.047+.263*t-.167*Math.sin(t*Math.PI),-1.29-.12*t);
}
