import { kinds } from './incidents.js';
import { levels,species } from './levels.js';
import { landscape } from './landscape.js';

// Only a page with a query needs the shared PlayWall testing switch.
// In Node the address comes from the browser passed to resume().
const testing=globalThis.location?.search!==''&&(await import('../../testing.js')).TESTING;
const key='sporeway',version=1;
// Version 1 includes the original Great Migration, with ids 0 through 19.
const smallest=Math.min(...levels.map(l=>l.count)),largest=20;
const integer=n=>Number.isSafeInteger(n)&&n>=0;

// Only values needed to dress the neighbours. No poses, wall or clock.
// A broken entry invalidates the snapshot, never part of a village.
function restore(raw,world){
  let data;
  try{data=JSON.parse(raw)}catch{return}
  if(data?.version!==version||!integer(data.trip)||!Array.isArray(data.villages)||
    data.villages.length!==world.villages.length)return;
  const villages=[];
  for(const [map,rows] of data.villages.entries()){
    const visits=Math.floor((data.trip+data.villages.length-1-map)/data.villages.length);
    // A repeat visit by an old friend adds no second copy to the village.
    if(!Array.isArray(rows)||rows.length<visits*(smallest-1)||rows.length>visits*largest)return;
    const residents=[],friends=new Set();
    for(const row of rows){
      if(!Array.isArray(row)||row.length!==4)return;
      const [id,type,pack,rare]=row;
      if(!integer(id)||id>=largest||typeof type!=='string'||!Object.hasOwn(species,type)||
        !integer(pack)||pack>4||!integer(rare))return;
      if(rare){
        if(Math.floor((rare-1)/2)!==map||friends.has(rare))return;
        friends.add(rare);
      }
      residents.push({id,type,pack,rare,seed:id*2.399,ready:-1});
    }
    villages.push({visits,residents,count:residents.length,celebrated:!!visits});
  }
  world.villages=villages;
  return data.trip;
}

export function resume(win=globalThis.window){
  const world=landscape();
  let requested;
  if(testing){
    const params=new URLSearchParams(win?.location?.search);
    const guest=params.get('trouble')?.trim().toLowerCase();
    if(Object.hasOwn(kinds,guest))requested=guest;
    const cross=params.get('cross')?.trim().toLowerCase();
    // A number can go past the written list, such as ?cross=100.
    const index=/^[1-9]\d{0,5}$/.test(cross)?cross-1:levels.findIndex(l=>l.name.toLowerCase()===cross);
    // Keep a whole headset test session separate, even after a win.
    if(index>=0||params.get('fresh')==='1')return {world,requested,trip:Math.max(0,index)};
  }
  let trip=0,last;
  try{
    last=win.localStorage.getItem(key);
    trip=restore(last,world)??0;
  }catch{}
  if(requested)return {world,trip,requested};
  return {world,trip,save(finished){
    try{
      const storage=win.localStorage;
      // A stale tab mustn't wind back a later crossing.
      const raw=storage.getItem(key);
      if(raw!==last&&restore(raw,landscape())>=finished)return;
      const villages=world.villages.map(v=>v.residents.map(r=>[r.id,r.type,r.pack,r.rare]));
      const record=JSON.stringify({version,trip:finished,villages});
      storage.setItem(key,record);
      last=record;
    }catch{} // Blocked storage or a full device still leaves this visit playable.
  }};
}
