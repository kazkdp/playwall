// Min, max, probability, adult scale, smallest and largest young.
// Scales are absolute, including the original species' size exactly once.
export const families = {
  hare: [3,5,1,.56,.392,.50],
  goldfish: [4,7,1,.915,.55,.79],
  angelfish: [3,5,.78,.85,.55,.75],
  manta: [2,4,.72,1.32,.73,1.05],
  swallow: [3,5,.8,.85,.55,.75],
  butterfly: [2,5,.72,1.04,.67,.91],
  bat: [3,5,.8,.94,.59,.82],
  dragonfly: [2,4,.4,.976,.67,.85],
  jellyfish: [2,4,.7,1.08,.66,.9],
  hatchling: [2,4,.48,.927,.65,.82],
  crane: [2,3,.45,1,.65,.85],
  pterodactyl: [2,3,.5,1.22,.79,.98],
};

export function rollPacks(groups, limit, random) {
  // Reserve every required minimum and every supporting role first.
  let spare = limit;
  const rolls = groups.map(entry=>{
    const spec = typeof entry==='string' && families[entry];
    const count = spec ? (spec[2]===1 ? spec[0] : 1) : Array.isArray(entry) ? entry.length : 1;
    spare -= count;
    return {entry,spec,count};
  });
  if (spare<0) throw new Error('Throw spread exceeds its book budget');
  // Authored encounters have first choice of spare places.
  return rolls.map(({entry,spec,count})=>{
    if (!spec) return entry;
    const [min,max,chance,adult,small,large]=spec;
    const cap=Math.min(max,count+spare);
    if (cap<min || random()>=chance) return entry;
    const size=min+Math.floor(random()*(cap-min+1));
    spare-=size-count;
    const phase=random()*Math.PI*2;
    const width=(random()<.5 ? -1 : 1)*(.86+.28*random());
    return Array.from({length:size},(_,rank)=>{
      const fraction=(rank-1+random()*.65)/(size-1);
      const scale=rank ? large-(large-small)*fraction : adult;
      return {kind:entry,scale,phase,width};
    });
  });
}

// Metres in a level frame. A stable render rank owns paint throughout;
// the moving seat can change after a hit or a playful overtaking turn.
export function formation(kind, seat, width=1) {
  if (!seat) return [0,0,0];
  const row=Math.ceil(seat/2), side=seat%2 ? -1 : 1;
  const x=side*width;
  switch(kind){
    case 'goldfish': return [x*(row===2 ? .32 : .19),side*.095+(row===2 ? .1 : 0),row*.265];
    case 'angelfish': return [x*.28*row,side*.14,row*.36];
    case 'manta': return seat===3 ? [0,.22,.94] : [x*.5,side*.12,.46];
    case 'crane': return [x*.67*row,-.12*row,row*.41];
    case 'jellyfish': return [x*.34*row,side*.23,row*.22];
    case 'butterfly': return [x*.38*row,side*.16,row*.24];
    default: return [x*.41*row,side*.08,row*.34];
  }
}

const moving=f=>f.state==='fly'||f.state==='out'||f.state==='peel';
export function regroup(fl,dt) {
  const members=fl.members;
  let seat=0;
  for(let j=0;j<members.length;j++){
    const f=members[(j+fl.first)%members.length];
    if(!moving(f)) continue;
    const goal=fl.seats[seat++];
    const heading=fl.heading ?? 0;
    const turn=heading-(f.followHeading ?? heading);
    f.followHeading=seat===1 ? heading : (f.followHeading ?? heading)+
      Math.atan2(Math.sin(turn),Math.cos(turn))*Math.min(1,dt*12/seat);
    const blend=Math.min(1,dt*(2.8-.16*seat));
    const offset=f.formOffset;
    const school=f.kind==='goldfish';
    const spread=school ? 1+.22*Math.sin(fl.clock*1.6) : 1;
    const lag=school && seat===members.length ? .24*Math.max(0,Math.sin(fl.clock*1.3)) : 0;
    offset.x+=(goal[0]*spread-offset.x)*blend;
    offset.y+=(goal[1]*spread-offset.y)*blend;
    offset.z+=(goal[2]+lag-offset.z)*blend;
  }
}

// One encounter at a time. Store references only while both participants
// are eligible. The flight and floor solvers still own the actual poses.
export const encounters = [
  ['fox','hare'], ['hammerhead','goldfish'], ['owl','bat'],
  ['peregrine','swallow'], ['dragon','butterfly'], ['dragon','swallow'],
  ['turtle','hatchling'], ['goldfish','goldfish'],
  ['butterfly','butterfly'], ['manta','manta'],
];
export function createPlay(random=Math.random) {
  let delay=4+random()*4, event=null;
  function cancel(member) {
    if (!event || (member && member!==event.a && member!==event.b)) return;
    event=null;
    delay=9+random()*12;
  }
  function tick(list,dt) {
    if(event){
      event.age+=dt;
      if(event.a.state!=='fly'||event.b.state!=='fly'||event.age>=event.duration) cancel();
      else event.pulse=Math.sin(Math.PI*event.age/event.duration)**2;
      return event;
    }
    delay-=dt;
    if(delay>0) return null;
    delay=2+random()*3;
    const pairs=[];
    for(const [kind,other] of encounters){
      const a=list.find(f=>f.kind===kind && f.state==='fly');
      if(!a) continue;
      const b=list.find(f=>f!==a && f.kind===other && f.state==='fly');
      if(b) pairs.push({a,b});
    }
    if(!pairs.length || random()>.78) return null;
    const {a,b}=pairs[Math.floor(random()*pairs.length)];
    if(a.kind==='goldfish') a.flock.first=a.flock.first===b.rank ? a.rank : b.rank;
    event={a,b,age:0,pulse:0,duration:3+random()*2};
    return event;
  }
  return {tick,cancel};
}
