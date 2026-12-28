import { clamp, smooth, unit } from './rope.js';

export const FINISH = 100;
export const BEAT = .57;
export const FINALE = 4.35;
const GOLD = [17,48,79];

export function newRace(round=0, seed=Math.random()) {
  let n=(seed*4294967296)>>>0;
  const random=()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);
  const racers=[0,1,2].map(i=>({
    i, s:0, v:0, pace:2.51+random()*.27, offset:random()*6,
    interval:6.8+random()*2, miss:0, kick:0, look:0, place:0, crossing:Infinity,
  }));
  return {round,racers,phase:'ready',time:0,phaseTime:0,lead:0,winner:-1,
    light:0,primed:0,work:0,lastStroke:-2,period:0,rhythm:0,boost:0,
    goldIndex:0,gold:-1,burst:0,scroll:0,wind:0,turn:0,climb:0,touch:false};
}

// Both rivals run their own tempo, independent of positions and input.
function pilot(r,t) {
  const a=(t+r.offset)%r.interval;
  r.miss=smooth(a/.23)*(1-smooth((a-(r.i===2 ? .68:.44))/.36));
  r.kick=smooth((a-.88)/.36)*(1-smooth((a-2.15)/.6));
  return r.pace*(1+.095*Math.sin(2.16*t+r.offset)+.055*Math.sin(1.03*t+r.i)
    -(r.i===2 ? .67:.5)*r.miss+.15*r.kick+.075*smooth((r.s-82)/11));
}

function finish(race) {
  race.phase='celebrate'; race.phaseTime=0;
  // Resolve simultaneous crossings at their fractional times in this step.
  // The other places are the order at the instant the winner breaks the tape.
  let first=Infinity;
  for(const r of race.racers) first=Math.min(first,r.crossing);
  for(const r of race.racers) r.s=Math.min(FINISH,r.s-r.v*(race.time-first));
  race.time=first;
  for(const r of race.racers) {
    r.place=1;
    for(const b of race.racers) if(b.crossing<r.crossing ||
      (b.crossing===r.crossing && (b.s>r.s || (b.s===r.s && b.i<r.i)))) r.place++;
    if(r.place===1) race.winner=r.i;
  }
  race.lead=FINISH;
  race.boost=0; race.gold=-1;
}

function advance(race,dt,rate) {
  race.time+=dt;
  const player=race.racers[0];
  // Smooth carry between alternating hand strokes, with zero idle auto-climb
  // so the monkey holds on and waits whenever you stop pulling.
  race.work+=(rate-race.work)*(1-Math.exp(-dt*3.2));
  if(race.time-race.lastStroke>1.27) race.rhythm*=Math.exp(-dt*1.95);
  race.boost=Math.max(0,race.boost-dt);
  race.burst=Math.max(0,race.burst-dt);
  const effort=1-Math.exp(-race.work/.105);
  const cadence=race.rhythm*smooth(race.work/.042);
  const drive=3.05*effort+.52*cadence+(race.boost>0 ? .95*(.32+.68*effort):0);
  player.kick=unit(race.work*3.2);
  let done=false;
  for(const r of race.racers) {
    const target=r.i?pilot(r,race.time):drive;
    r.v+=(target-r.v)*(1-Math.exp(-dt*(r.i?4:5.8)));
    if(!r.i && target<.005 && r.v<.02) r.v=0;
    r.s+=r.v*dt;
    if(r.s>=FINISH) {
      r.crossing=race.time-(r.s-FINISH)/Math.max(.001,r.v);
      done=true;
    }
    race.lead=Math.max(race.lead,r.s);
    r.look=Math.max(0,r.look-dt);
  }
  for(let i=1;i<3;i++) {
    const b=race.racers[i], gap=player.s-b.s;
    if(race.time>2 && gap*(gap-(player.v-b.v)*dt)<0) {
      player.look=i===1 ? .84:1.84;
      b.look=1;
    }
  }
  if(done) finish(race);
}

export function stepRace(race,rope,delta) {
  const dt=clamp(delta,0,.1);
  if(race.phase==='prize') {
    race.phaseTime+=dt;
    race.turn+=dt*race.wind*13;
    race.climb=(race.climb+dt*race.wind*.53)%1;
    race.wind=Math.max(0,race.wind-dt*.32);
    return rope.grab;
  }
  if(race.phase==='celebrate') {
    race.phaseTime+=dt;
    if(race.phaseTime>=FINALE) {
      race.phase='prize'; race.phaseTime=0; race.wind=.56;
      for(const c of rope.contacts) {
        c.locked=c.held;
        c.held=false;
      }
    }
    return false;
  }
  if(!rope.tracked || dt===0) return false;
  if(race.phase==='ready') {
    race.primed=rope.owner ? race.primed+rope.pull : 0;
    if(race.primed>=.033) {race.phase='count';race.light=1;}
    return false;
  }
  race.phaseTime+=dt;
  if(race.phase==='count') {
    race.light=Math.min(3,1+Math.floor(race.phaseTime/BEAT));
    if(race.phaseTime>=3*BEAT) {
      race.phase='race';race.phaseTime=0;race.light=4;
    }
    return false;
  }
  if(rope.stroke) {
    const period=race.time-race.lastStroke;
    if(period>.16) {
      const steady=period<=1.24 && (!race.period || Math.abs(period-race.period)<.38);
      race.rhythm=unit(race.rhythm+(steady ? .25:-.12));
      race.period=period;race.lastStroke=race.time;
    }
  }
  // The band physically feeds down from the drum. A short pull through
  // its leading edge engages the boost even from the seated grip zone.
  if(race.gold<0 && race.lead>=GOLD[race.goldIndex]) race.gold=0;
  if(race.gold>=0) {
    race.gold+=rope.pull;
    if(race.gold>=.165) {
      race.boost=2.35; race.burst=.8; race.gold=-1; race.goldIndex++;
    }
  }
  const steps=Math.ceil(dt*120);
  for(let j=0;j<steps && race.phase==='race';j++) advance(race,dt/steps,rope.pull/dt);
  race.scroll=race.lead/FINISH;
  return false;
}

export function windPrize(race,near) {
  if(near && !race.touch && race.phaseTime>.38) race.wind=1;
  race.touch=near;
}

// Compression is visual only. Even a stationary climber stays in the window.
export function climbY(race,r) {
  const rise=smooth(race.lead/12);
  const summit=smooth((race.lead-84)/16);
  return -.132+.102*rise+.086*summit-.175*Math.tanh((race.lead-r.s)/6.7);
}
export const basketY = climbY;
