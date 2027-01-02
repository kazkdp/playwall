import { daylight } from './daylight.js';
import { levels } from './levels.js';
import { ease } from './layout.js';

// Each crossing visits the next world. The first six show them all (Kas, 2027-01-01). Coming back finds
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

export function landscape(){
  return {time:0,map:0,wind:0,light:daylight(),
    villages:maps.map(()=>({count:0,celebrated:false,residents:[]}))};
}
export function arrive(world,{id,type,pack,seed}){
  const village=world.villages[world.map];
  // Keep identities, never a reference to a previous puzzle or its track.
  // Light the lamps now, but do not send the same people out on a ride
  // while they are still standing on the dock. home() sets the actual time.
  if(village.count<3)village.residents.push({id,type,pack,seed,ready:Infinity});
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

// Neither floor moves. An invisible world cannot veil the next one.
export function transition(s){
  return {departure:s.layout.y,destination:s.layout.y,timber:s.fold};
}
