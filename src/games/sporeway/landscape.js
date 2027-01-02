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
    villages:maps.map(()=>({visits:0,count:0,celebrated:false,residents:[]}))};
}
// Two visitors per circuit of the six worlds. Shift the pair each time
// so a regular interval never skips a world. Zero is an ordinary cap.
export function visitor(trip,village){
  const map=mapFor(trip),round=Math.floor(trip/maps.length);
  if((round+map)%3!==2)return 0;
  const pair=[2*map+1,2*map+2];
  return pair.find(id=>!village.residents.some(r=>r.rare===id))??pair[Math.floor(round/3)%2];
}
export function arrive(world,{id,type,pack,seed,rare=0}){
  const village=world.villages[world.map];
  // A returning friend already has a place by the door.
  if(rare&&village.residents.some(r=>r.rare===rare))return;
  const resident={id,type,pack,seed,rare,ready:Infinity};
  village.residents.push(resident);
  village.count++;
  return resident;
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
