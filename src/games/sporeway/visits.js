import { random } from './craft.js';
import { crossing,levels,repeatFrom,pairs } from './levels.js';
import { spans,kindOf } from './spans.js';

export function walking(d){
  return !d.edges?.some(([k])=>k==='hand')&&
    !(d.row??[kindOf(d)]).some(k=>spans[k]?.carrier);
}

// Deal from a shuffled bag. Keep a turning piece for the loose lock, which
// needs a real button. No history to save, even when joining mid-journey.
export function itinerary(kinds,seed=3719){
  const names=Object.keys(kinds),rand=random(seed),visits=[],counts={};
  let last,bag=[];
  function deal(i,guest){
    const d=crossing(i);
    if(!bag.length)bag=names.slice();
    const choices=bag.filter(k=>k!==last&&(!kinds[k].fits||kinds[k].fits(d)));
    if(!guest){
      if(!choices.length)return;
      guest=choices.find(k=>kinds[k].fits)??choices[Math.floor(rand()*choices.length)];
    }
    bag.splice(bag.indexOf(guest),1);
    visits[i]={kind:guest,turn:counts[guest]??0};
    counts[guest]=(counts[guest]??0)+1;
    last=guest;
  }
  const intro=[];
  for(const [i,d] of levels.slice(0,30).entries()){
    if(d.trouble)deal(i,d.trouble);
    else if(last==='dragonfly'&&walking(d))intro.push(i);
  }
  // Space the discoveries through the remaining walks. Every cluster of
  // three contains a flower in the latter half of the introduction.
  const n=bag.length;
  for(let j=0;j<n;j++){
    const low=Math.floor(j*intro.length/n),high=Math.floor((j+1)*intro.length/n);
    deal(intro[low+Math.floor(rand()*(high-low))]);
  }

  // The reserve eventually repeats. Two passes preserve the alternate
  // walking cadence even if there are an odd number of walks in a pass.
  const period=pairs.length*2,base={};
  let walk=0,offset=0;
  for(let i=30;i<repeatFrom+period;i++){
    if(i===repeatFrom){Object.assign(base,counts)}
    if(!walking(crossing(i)))continue;
    if(walk%2===0)offset=+(rand()<.5);
    if(walk++%2!==offset)continue;
    deal(i);
  }
  const first=visits.slice(repeatFrom).find(Boolean);
  // Avoid an identical guest across the seam when the last bag is partial.
  if(first?.kind===last){
    const end=visits.findLastIndex(Boolean),before=visits.slice(0,end).findLast(Boolean);
    counts[last]--;
    last=before?.kind;
    bag=names.filter(k=>k!==first.kind&&!kinds[k].fits);
    deal(end);
  }
  return i=>{
    const loops=Math.max(0,Math.floor((i-repeatFrom)/period));
    const visit=visits[i-loops*period];
    if(!visit)return null;
    const {kind,turn}=visit;
    return {kind,turn:turn+loops*(counts[kind]-(base[kind]??0))};
  };
}
