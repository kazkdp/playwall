import { castList, GOLD, LIMIT, points, royal, season } from './cast.js';
import { depart, destination, fly, slot, react } from './flight.js';
import { entrance, march, teleport } from './encounters.js';
import { drawIn } from './suction.js';
import { clamp, smooth } from './math.js';

export function newRound(field,doors,deck=season(),practice=true) {
  const s={
    ...deck.deal(), deck, field, doors, ghosts:Array.from({length:LIMIT},slot),
    phase:practice?'attract':'opening', time:0, elapsed:0, chapter:0, beat:3,
    score:0, count:0, combo:0, best:0, jam:0, kick:0, accent:0, last:-10, tornado:0, load:0, focus:null,
    caught:0, goal:0, spawnIn:0, serial:0, wave:0, born:0, leader:null,
    boss:false, sweep:0, steady:0, previous:null, progress:0, quiet:0, prize:0, pressure:0, held:false, previousRay:{},
  };
  setup(s);
  if(practice) spawn(s,0,0);
  return s;
}

function setup(s) {
  s.room=s.hunts[s.chapter];
  s.goal=7+s.chapter*3+Math.min(4,s.night-1);
  s.caught=s.born=s.wave=s.spawnIn=s.quiet=0;
  s.entry=Math.floor(s.deck.random()*4);
  s.direction=s.deck.random()<.5?1:-1;
  s.leader=null;
}

function spawn(s,kind,door,leader=null) {
  const boss=royal(kind);
  const g=boss?s.ghosts[LIMIT-1]:s.ghosts.find(h=>!h.live);
  if(!g || (!boss && g===s.ghosts[LIMIT-1])) return null;
  const d=s.doors[door];
  g.page=g.meals=g.warp=0;
  g.reaction='';g.notice=g.singing=g.looking=g.lookY=0;g.friend=-1;
  g.live=true; g.kind=kind; g.door=door; g.serial=s.serial++;
  g.role=castList[kind]; g.leader=leader?.serial??-1;
  g.side=(g.serial%2?1:-1)*s.direction;
  g.age=g.strain=g.reel=g.flee=g.exit=g.chirp=g.cooldown=g.grace=0;
  g.tension=g.spring=g.orbit=g.whip=g.crown=g.grips=g.steps=g.dwell=0;
  g.vx=g.vy=g.vz=0;
  g.x=d.x; g.y=d.y; g.z=d.z; g.r=0;
  g.tx=g.x; g.ty=g.y; g.tz=g.z;
  g.state='peek';
  g.phase=s.deck.random()*Math.PI*2;
  destination(s,g);
  return g;
}

function phase(s,name,events) {
  s.phase=name; s.time=0;
  events?.(name);
}

function release(s,dt) {
  if((s.spawnIn-=dt)>0) return;
  const {pattern,kinds,interval}=s.room;
  const group=pattern==='train'?3:pattern==='pairs'?2:1;
  const cap=Math.min(9,6+s.chapter+Math.min(s.night-1,1));
  let active=0;
  for(const g of s.ghosts) if(g.live && !g.exit) active++;
  if(active>=cap) {s.spawnIn=.26;return;}
  const rank=s.born%group;
  const lane=pattern==='peek'?(s.wave%2)*3:s.wave;
  const door=1+((s.entry+lane*s.direction)%4+4)%4;
  let kind=kinds[(s.entry+s.born)%kinds.length];
  if(s.chapter===0 && s.born<2) kind=s.born?1:0;
  else if(s.born%9===7) kind=GOLD;
  const g=spawn(s,kind,door,rank?s.leader:null);
  if(!g) {s.spawnIn=.2;return;}
  if(!rank) s.leader=g;
  s.born++;
  if(rank+1===group) s.wave++;
  s.spawnIn=rank+1<group?.32:interval*(1.2-.1*s.chapter)*(.81+s.deck.random()*.32);
}

function caught(s,g,events) {
  g.live=false;
  s.kick=1;
  if(s.phase==='attract') {
    events?.('practice',g);
    phase(s,'opening',events);
    return;
  }
  if(s.phase==='play') react(s,g,'caught',events);
  s.score+=points(g.kind);
  s.count++;
  s.combo=s.elapsed-s.last<2.1?s.combo+1:1;
  s.best=Math.max(s.best,s.combo);
  s.last=s.elapsed;
  s.quiet=0;
  if(s.phase==='play' && (s.combo===5 || s.combo===8 || s.combo===12 || s.combo===15)) {
    s.accent=s.combo;
    if(s.combo>=12 && s.sweep>.12) {
      s.tornado=s.combo>=15?5.4:3.7;
      s.sweep=0;
    }
    events?.('boost',g);
  }
  if(s.phase==='play' && s.combo>=3 && s.sweep>.12 && !s.tornado) {
    s.sweep=0;
    events?.('tornado',g);
    s.tornado=4.2;
  }
  events?.('pop',g);
  if(royal(g.kind)) {
    for(const h of s.ghosts) h.live=false;
    s.boss=true;
    s.prize=g.kind;
    s.progress=1;
    phase(s,'award',events);
  } else if(s.phase==='play' && ++s.caught>=s.goal) {
    s.progress=(s.chapter+1)/4;
    s.tornado=0;
    s.leader=null;
    for(const h of s.ghosts) if(h.live && !h.reel) depart(h);
    phase(s,s.chapter===2?'hush':'change',events);
  }
}

function advance(s,dt,events) {
  s.kick=Math.max(0,s.kick-5.7*dt);
  s.time+=dt;
  s.elapsed+=dt;
  s.quiet+=dt;
  s.tornado=Math.max(0,s.tornado-dt);
  if(s.elapsed-s.last>2.1 && s.tornado===0) s.accent=0;
  if(s.phase==='opening') {
    const beat=Math.max(0,3-Math.floor(s.time/.51));
    if(beat!==s.beat) { s.beat=beat;events?.('tick'); }
    if(!beat) phase(s,'play',events);
  } else if(s.phase==='change' && s.time>1.46) {
    s.chapter++;
    setup(s); phase(s,'play',events);
  } else if(s.phase==='hush' && s.time>2.25) {
    phase(s,'boss',events);
    entrance(s,spawn(s,s.king,0),spawn);
  }
  if(s.phase==='play') release(s,dt);
}

// Catches light the dial. Pausing, missing and taking a break never lose a
// night. A boss keeps each earned hand release even if the hose is let go.
export function step(s,delta,ray,events) {
  s.focus=null; s.load=0;
  if(!ray && s.phase!=='attract' && s.phase!=='award') return;
  if(ray?.on) {
    if(s.previous) {
      const p=s.previous;
      const motion=Math.hypot(ray.dx-p.dx,ray.dy-p.dy,ray.dz-p.dz,ray.x-p.x,ray.y-p.y,ray.z-p.z);
      s.sweep=clamp(s.sweep*Math.exp(-delta*1.5)+motion);
      s.steady=s.sweep<.055?s.steady+delta:0;
      p.x=ray.x;p.y=ray.y;p.z=ray.z;p.dx=ray.dx;p.dy=ray.dy;p.dz=ray.dz;
    } else s.previous=Object.assign(s.previousRay,ray);
  } else {
    s.previous=null;
    s.steady=0;
    s.sweep=Math.max(0,s.sweep-delta);
  }
  for(let remaining=clamp(delta,0,.2);remaining>1e-8;) {
    const dt=Math.min(remaining,1/90);
    remaining-=dt;
    if(s.phase==='award') {s.time+=dt;s.jam=0;s.kick=Math.max(0,s.kick-5.7*dt);continue;}
    s.jam=0;
    advance(s,dt,events);
    s.focus=null; s.load=0;
    let best=0;
    for(const g of s.ghosts) {
      if(!g.live) continue;
      g.age+=dt;
      g.singing=Math.max(0,g.singing-dt);
      if(s.phase==='play' && g.age>12 && !g.exit && !g.strain && !g.reel) depart(g);
      if(g.warp) {teleport(s,g,dt);continue;}
      fly(s,g,dt,ray);
      if(g.page && g.age>=1.35 && !g.reel) march(s,g,dt);
      if(!g.live || g.age<1.13 || g.z<.012 || g.exit) continue;
      const before=g.strain;
      const rank=drawIn(s,g,ray,dt,events);
      if(s.phase==='play' && before<.21 && g.strain>=.21) react(s,g,'pull',events);
      if(g.reel>=1) {
        caught(s,g,events);
        continue;
      }
      if(rank>best) {best=rank;s.focus=g;}
      s.load=Math.max(s.load,rank>0?(royal(g.kind)?1:.65):0);
    }
    if(s.phase==='play') s.progress=(s.chapter+s.caught/s.goal)/4;
    if(s.phase==='boss') s.progress=.75+.25*s.ghosts.at(-1).strain;
    s.pressure+=(smooth(s.tornado)-s.pressure)*(1-Math.exp(-dt*6));
  }
}
