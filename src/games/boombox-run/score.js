// The upload's spectral-flux peaks repeat every 480 ms, including in the finale.
// Express rhythm windows in media beats. Only motion filtering uses real seconds.
import cues from './cues.json' with { type: 'json' };

export { cues };
export const beat = 60 / cues.bpm;
export const hyper = 1.18;
export const clearance = .58;
export const clamp = x => Math.min(1, Math.max(0, x));
export const smooth = x => { const u = clamp(x); return u*u*(3-2*u); };
export const phaseAt = t =>
  t < cues.verse1Start ? 'intro' :
  t < cues.chorus1Start ? 'verse1' :
  t < cues.verse2Start ? 'chorus1' :
  t < cues.freezeStart ? 'verse2' :
  t < cues.finaleStart ? 'freeze' :
  t < cues.outroStart ? 'finale' : 'outro';

const lanes = [-1,1,0,-1,0,1,-1,1,0,1,0,-1];
const escapes = ['leanL','leanR','duck','leanR','duck','leanL','duck','leanR'];
export const species = ['clown','tang','puffer','angel','gold','purple'];

// Each row of verse two gives the Captain room to answer. A single giant
// puffer gets the whole phrase. Plan species reuse before play so one pool
// slot always has time to finish its flight, including a trip via the cap.
export function chart() {
  const list=[];
  let fish=0, arms=0;
  function send(t, slot=fish%6, lane=lanes[fish%lanes.length], style='normal') {
    list.push({type:'fish',t,slot,lane,style});
    fish++;
  }
  function sweep(t,pose=escapes[arms%escapes.length]){
    list.push({type:'sweep',t,pose});
    arms++;
  }
  send(cues.beatOffset+24*beat,0,0,'practice');
  fish=0;
  for(let i=0;i<32;i++){
    // Swap the puffer and angelfish in this bar to land on the vocal.
    const slot=i===26?3:i===27?2:i%6;
    send(cues.verse1Start+2*i*beat,slot);
  }
  for(let i=0;i<64;i+=4) sweep(cues.chorus1Start+i*beat);
  const reply=[
    [1,0,3,4],[5,0,2,1],[5,4,3,1],[0,5,4,2],[2],[3,5,4,0],
  ];
  for(let i=0;i<reply.length;i++){
    const row=reply[i];
    for(let j=0;j<row.length;j++){
      send(cues.verse2Start+(8*i+j)*beat,row[j],row.length===1?0:lanes[j],row.length===1?'giant':'normal');
    }
  }
  // Eleven eight-beat exchanges. Change their shapes, then leave the
  // final eight beats completely clear for the big speaker hit.
  for(let i=0;i<11;i++){
    const t=cues.finaleStart+i*8*beat;
    if(i===5){ // sung double pop and duck, impact near 144 seconds
      send(t-3*beat,0,-1);send(t-2*beat,1,1);sweep(t-beat,'duck');
      continue;
    }
    if(i===4){sweep(t,'leanR');continue;}
    if(i===2 || i===9)send(t,2,0,'giant');
    else {
      const count=i===7?2:3;
      for(let j=0;j<count;j++){
        const lane=lanes[(i+j)%lanes.length];
        send(t+j*(count===2?2:1)*beat,(i*3+j)%6,lane);
      }
    }
    sweep(t+4*beat);
  }
  return list;
}

// Count beats from the separate 'freeze' instruction, after the eye and
// countdown. Each blink starts another independent chance.
export const lookLength=3*beat;
export function danceTurn(t) {
  const u=(t-cues.verse2Start)/beat;
  return (t>=cues.beatOffset+4*beat && t<cues.beatOffset+16*beat) ||
    (u>=0 && u<48 && u%8>=5 && t<cues.calmStart);
}

export function dodge(pose, dx, dy) {
  if (pose === 'duck') return dy <= -.20;
  return pose === 'leanL' ? dx <= -.22 : dx >= .22;
}

// Keep spawn and strike centres on the wall side of the player's comfort sphere.
// When they lean closer than the available space, retract instead of chasing them.
export function targetZ(eyeZ, xOffset=0, yOffset=0) {
  const dz = Math.sqrt(Math.max(0, clearance**2 - xOffset*xOffset - yOffset*yOffset));
  return Math.min(.72, eyeZ - Math.max(.50, dz));
}

export function tracker() {
  return {x:0,y:0,z:0, px:0,py:0,pz:0, tracked:false, vz:0, speed:0, buzz:null};
}
export function sample(p, point, dt, glass=0) {
  if (!point || !Number.isFinite(point.x+point.y+point.z)) {
    p.tracked = false; p.vz = p.speed = 0; return;
  }
  const z = point.z - glass;
  const continuous = p.tracked && dt>0 && dt<.12 && Math.hypot(point.x-p.x,point.y-p.y,z-p.z)<.32;
  p.px = continuous ? p.x : point.x;
  p.py = continuous ? p.y : point.y;
  p.pz = continuous ? p.z : z;
  p.x = point.x; p.y = point.y; p.z = z; p.tracked = true;
  p.vz = continuous ? (p.pz-z)/dt : 0;
  p.speed = continuous ? Math.hypot(p.px-p.x,p.py-p.y,p.pz-z)/dt : 0;
}

// A swept palm (or controller grip), not a speed contest. No force multiplier.
export function contact(p, target, radius=.135, forward=true) {
  if (!p.tracked || (forward && p.vz<.06)) return false;
  const x=p.px-target.x,y=p.py-target.y,z=p.pz-target.z;
  const a=p.x-p.px,b=p.y-p.py,c=p.z-p.pz;
  const u=clamp(-(x*a+y*b+z*c)/(a*a+b*b+c*c || 1));
  return (x+a*u)**2+(y+b*u)**2+(z+c*u)**2 <= radius*radius;
}

export function freezeCheck(check, dt, head, left, right, mediaDelta=dt) {
  if (!head.tracked || !(left.tracked || right.tracked)) return;
  const movement = head.speed + .55*(left.speed + right.speed);
  check.motion=Math.max(0,check.motion+(movement>.32?dt:-dt*.6));
  if(check.motion>=.12) check.still=false;
  check.seen+=mediaDelta;
}

function nextLook(f,i){
  f.index=i;
  f.motion=f.seen=0;
  f.still=true;
  f.judged=false;
}

export function performanceState() {
  const events=chart();
  const freeze={index:-1, motion:0,still:true,seen:0,judged:false,lights:0,count:0};
  const state={phase:'waiting',stars:0,hits:0,dodges:0,charge:0,bonus:0,rate:1,time:0,
    pose:'highfive',cue:null,freeze,ready:false,target:{x:0,y:0,z:0},safe:false,aligned:false,
    drums:0,blasts:0,bubbles:0,powered:false,finalBy:null,concert:0,fish:null};
  let cursor=0,arm=null,judged=false;
  function start(fast) {
    state.stars=state.hits=state.dodges=state.bonus=state.time=0;
    state.drums=state.blasts=state.bubbles=state.charge=0;
    state.aligned=state.safe=state.powered=state.strike=false;
    state.finalBy=state.fish=state.bubbleTarget=state.fastTarget=null;
    state.rate=fast?hyper:1;
    state.phase='intro';
    state.concert++;
    nextLook(freeze,-1);freeze.lights=freeze.count=0;
    cursor=0;arm=state.cue=null;judged=false;state.nearSince=-1;
  }
  function energize(n){
    state.charge=clamp(state.charge+n);
    if(state.charge>=1-1e-9){state.charge=1;state.powered=true;}
  }
  function award(points){
    state.stars+=points*(state.rate===1?1:2);
    energize(.086*points);
  }
  function hit(slot){
    state.hits++;award(slot===4?3:1);
  }
  function collect(){ state.bubbles++;award(1); }
  function drum(auto=false){
    if(state.phase==='waiting'||state.phase==='outro'||state.finalBy ||
       (state.phase==='freeze'&&state.time<cues.turnUp))return null;
    if(auto&&state.time<cues.lastBlast)return 'drum';
    if(!auto)state.drums++;
    if(state.time>=cues.lastBlast){
      state.finalBy=auto?'captain':'player';
      if(!auto)award(5);
      return 'final';
    }
    if(state.powered){
      state.powered=false;state.charge=0;state.blasts++;
      state.stars+=state.rate===1?3:6;
      return 'blast';
    }
    energize(.082);
    return 'drum';
  }

  function scan(previous,time,head,left,right,fx){
    if(time<cues.holdStart||previous>=cues.turnUp)return;
    const delta=time-previous;
    for(let i=0;i<4;i++){
      const start=cues.holdStart+i*lookLength, end=start+lookLength;
      if(time<start || previous>=end)continue;
      if(freeze.index!==i)nextLook(freeze,i);
      // Skip a settling blink. Count only tracked media time and cap gaps.
      const covered=Math.min(time,end)-Math.max(previous,start+.21);
      if(covered>0 && delta/state.rate<=.45 && !freeze.judged){
        freezeCheck(freeze,covered/state.rate,head,left,right,covered);
        if(!freeze.still){
          freeze.judged=true;fx.wiggle?.(i);
        } else if(freeze.seen>=.85){
          freeze.judged=true;freeze.lights|=1<<i;freeze.count++;
          const n=freeze.count===4?4:2;
          award(n);state.bonus+=n*(state.rate===1?1:2);fx.light?.(i);
        }
      }
    }
  }

  function judge(time,head,base,fx){
    if(!arm)return;
    const u=(time-arm.t)/beat;
    const dx=head.x-base.x,dy=head.y-base.y;
    const distance=arm.pose==='duck'?-dy:arm.pose==='leanL'?-dx:dx;
    const exact=head.tracked&&dodge(arm.pose,dx,dy);
    // Smaller seated movements count if sustained. Remember an early
    // escape through the visible swing and allow a late lean on beat 4.
    const close=head.tracked&&distance>=(arm.pose==='duck'?.135:.15);
    const since=state.nearSince;
    if(!close)state.nearSince=-1;
    else if(since<0)state.nearSince=time;
    const clear=exact||(close&&since>=0&&time-since>=.13*state.rate);
    state.aligned=!judged&&clear;
    if(!judged&&u>=2.38&&u<3.92&&clear)state.safe=true;
    if(!judged && u>=3-1e-6 && (state.safe||u>=3.82)){
      judged=true;
      if(u<4.35&&head.tracked){
        if(state.safe){state.dodges++;award(2);}
        fx.judge(state.safe);
      }
    }
    if(u>=4){arm=null;state.safe=state.aligned=false;}
  }

  function advance(time,head,left,right,base,fx){
    const phase=phaseAt(time),previous=state.time;
    const elapsed=Math.min(.08,Math.max(0,time-previous));
    state.time=time;
    if(!state.finalBy&&previous<cues.outroStart&&time>=cues.outroStart-beat&&
        (previous>=cues.lastBlast||phase==='finale'))fx.assist?.();
    if (phase!==state.phase) {
      if(state.phase==='freeze'&&phase==='finale')fx.resolution(freeze.count>0);
      state.phase=phase;
      if(phase==='freeze'||phase==='outro'){arm=state.cue=null;state.safe=false;fx.clear();}
      if(phase==='outro')fx.victory();
    }
    if(phase==='freeze'){
      scan(previous,time,head,left,right,fx);
      if(time>=cues.turnUp && previous<cues.turnUp)energize(1);
    } else if (phase!=='outro'){
      // Any gentle dance fills the meter at the same rate.
      if(left.speed+right.speed>.16)energize(elapsed*.085);
      if(time>=cues.lastBlast)energize(1);
    }
    judge(time,head,base,fx);
    while(cursor<events.length&&events[cursor].t<=time+1e-6){
      const e=events[cursor++];
      if(time-e.t>beat*.75)continue;
      if(e.type==='fish')fx.launch(e);
      else{
        arm=e;judged=state.safe=state.aligned=false;state.nearSince=-1;
        fx.warn(arm.pose);
      }
    }
    state.cue=arm;
  }
  return {state,start,hit,collect,drum,advance};
}
