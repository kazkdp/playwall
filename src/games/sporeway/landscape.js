import { daylight } from './daylight.js';
import { levels } from './levels.js';
import { ease } from './layout.js';

// Both ends of a crossing are in the same valley, and every crossing is in the
// next one, so the first four show them all (Kas, 2027-01-01). Coming back finds
// the neighbours that settled there. After the last crossing it all starts over.
export const maps=[
  {name:'Lily Ocean'},
  {name:'Honeycomb Heights'},
  {name:'Bluebell Hollow'},
  {name:'Dandelion Meadow'},
  {name:'Lantern Grove'},
  {name:'Frostlight Lake'},
];
export const mapFor=level=>level%maps.length;
export const nextLevel=level=>(level+1)%levels.length;
export const celebration=3.2;

export function landscape(){
  return {time:0,map:0,entered:0,wind:0,light:daylight(),
    villages:maps.map(()=>({count:0,celebrated:false,residents:[]}))};
}
export function arrive(world,{id,type,pack,seed}){
  const village=world.villages[world.map];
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
  // A slow pulse passes through the valley.
  world.wind=gust(world.time);
}

// Only the timber retires. Both landings stay at the original survey height
// through celebrations, map changes and replay.
export function transition(s){
  const next=nextLevel(s.level);
  const left=celebration-s.cheer;
  // Starting over may land in the same valley, hours earlier.
  const outgoing=mapFor(next)!==s.world.map||!next?ease(1-left/1.16):0;
  const incoming=s.world.entered?ease(1-(s.world.time-s.world.entered)/1.04):0;
  return {departure:s.layout.y,destination:s.layout.y,
    timber:ease((left-1.25)/.93),mist:Math.max(outgoing,incoming)};
}
