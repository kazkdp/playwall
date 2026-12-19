import { Vector3 } from '@iwsdk/core';

const key='playwall.sky-noodle.v1';
const frequency=10, capacity=600;
const positive=n=>Number.isFinite(n) && n>0?n:0;
const counter=n=>Number.isSafeInteger(n) && n>0?n:0;

// The flight path is relative to the course. No headset or hand poses
// are saved. In private browsing the same in-memory record still works.
export function progress(track,storage,mode) {
  let data;
  try {
    if(storage===undefined)storage=globalThis.localStorage;
    data=JSON.parse(storage?.getItem(key) || 'null');
  } catch {}
  const tracks=Object.assign(Object.create(null),data?.tracks);
  // Same layout and timing, independent best laps. Keep A's original key.
  const id=mode==='assisted'?track.id+'-assisted':track.id;
  const old=tracks[id], path=old?.ghost;
  const record=tracks[id]={
    attempts:counter(old?.attempts),bestTime:positive(old?.bestTime),
    bestRaw:positive(old?.bestRaw),bestStars:Math.min(3,counter(old?.bestStars)),
    ghost:Array.isArray(path) && path.length<=capacity*3 && path.length%3===0 &&
      path.every(Number.isFinite)?path:[],
    bestSplits:Array.isArray(old?.bestSplits) && old.bestSplits.length===track.rings.length &&
      old.bestSplits.every(Number.isFinite)?old.bestSplits:[],
    last:positive(old?.last?.net) && positive(old.last.raw)?old.last:null,
  };
  const stats={tracks,lifetimeStars:counter(data?.lifetimeStars),threeStarStreak:counter(data?.threeStarStreak)};
  function save(){
    try {storage?.setItem(key,JSON.stringify(stats));} catch {}
  }
  function begin(){
    record.attempts++;
    save();
  }
  function finish(result,ghost){
    const {net,raw,stars}=result;
    record.last=result;
    stats.lifetimeStars+=stars;
    stats.threeStarStreak=stars===3?stats.threeStarStreak+1:0;
    record.bestStars=Math.max(stars,record.bestStars);
    // Bonuses can tie at the score floor. The pace to beat is always
    // the quickest real lap, including recoveries and tracking gaps.
    const fastest=!record.bestRaw || raw<record.bestRaw;
    if(fastest){
      record.bestRaw=raw;
      record.bestSplits=result.splits || [];
      record.ghost=ghost;
    }
    const best=!record.bestTime || net<record.bestTime;
    if(best)record.bestTime=net;
    save();
    return best || fastest;
  }
  return {record,stats,begin,finish};
}

// Sample on fixed ticks, interpolating across render frames. Never grow
// the recorder during a flight or extrapolate past a truncated replay.
export function recorder(){
  const buffer=new Int32Array(capacity*3), prev=new Vector3(), p=new Vector3();
  let length=0,last=0;
  function sample(t,point){
    while(length<capacity && length/frequency<=t+1e-8){
      p.lerpVectors(prev,point,t>last?(length/frequency-last)/(t-last):1);
      const i=3*length++;
      buffer[i]=Math.round(p.x*10000);
      buffer[i+1]=Math.round(p.y*10000);
      buffer[i+2]=Math.round(p.z*10000);
    }
    prev.copy(point);last=t;
  }
  return {
    reset(){length=last=0;},
    sample,
    path(){return Array.from(buffer.subarray(0,length*3));},
  };
}

export function playback(path,t,out){
  const at=t*frequency;
  if(at<0 || at>path.length/3-1)return false;
  const i=Math.floor(at)*3, j=Math.min(i+3,path.length-3), u=at-Math.floor(at);
  out.set(path[i]+(path[j]-path[i])*u,path[i+1]+(path[j+1]-path[i+1])*u,
    path[i+2]+(path[j+2]-path[i+2])*u).multiplyScalar(.0001);
  return true;
}
