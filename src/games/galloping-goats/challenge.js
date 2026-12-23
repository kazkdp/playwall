import { machine } from './rolling.js';
import { raceway } from './race.js';

export const GAME_ID = 'galloping-goats';
export const PRIZES = ['gold', 'silver', 'bronze'];
const key = 'playwall.' + GAME_ID + '.prizes.v1';

// A Carnival host can supply its own synchronous collection and result
// handler. By default store only the three earned IDs on this device.
function localCollection() {
  return {
    loadPrizes() { return JSON.parse(globalThis.localStorage?.getItem(key) ?? '[]'); },
    onResult(result) {
      if (result.prize) globalThis.localStorage?.setItem(key, JSON.stringify(result.collection));
    },
  };
}

// This module has no scene, audio, browser or SDK dependency when hosted.
// Reuse the same round and ball rules in a standalone booth or in Carnival.
export function challenge(size, { carnival=localCollection(), onTrack, onBall, rand }={}) {
  const collection=[];
  try {
    const saved=carnival.loadPrizes?.(GAME_ID);
    for (const id of PRIZES) if (Array.isArray(saved) && saved.includes(id)) collection.push(id);
  } catch { /* Storage may be unavailable in a private session. */ }

  function finish(place) {
    const r=race.state;
    const prize=PRIZES[place-1] ?? null;
    const fresh=prize!==null && !collection.includes(prize);
    if (fresh) collection.push(prize);
    const result={
      gameId:GAME_ID, round:r.round+1, seconds:r.clock, place, prize, fresh,
      shots:r.shots, hits:r.runners[0].hits, collection:collection.slice(),
    };
    state.result=result;
    try { carnival.onResult?.(result); }
    catch { /* The local shelf and replay remain usable without a host. */ }
  }
  const race=raceway((kind,id,value)=>{
    if (kind==='finish') finish(value);
    if (kind==='rematch') state.result=null;
    onTrack?.(kind,id,value);
  },rand);
  const sim=machine(size,(kind,b,value)=>{
    if (kind==='launch') race.launch();
    if (kind==='hit') race.hit(0,value);
    onBall?.(kind,b,value);
  });
  const state={size, race:race.state, machine:sim.state, collection, result:null};
  return {
    state, cancel:sim.cancel,
    update(dt,hands) {
      const phase=race.state.phase;
      sim.update(dt,hands,phase!=='closing' && phase!=='dash');
      let inFlight=false;
      for (const b of sim.state.balls) if (b.mode==='roll') inFlight=true;
      race.update(dt,hands.length>0,inFlight);
    },
  };
}
