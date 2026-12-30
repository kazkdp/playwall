import { addJuice, CAPACITY, load } from './juice.js';
import { deliver, launch, record, save, shelf } from './bottles.js';
import { castList, GOLD, LIMIT, season } from './cast.js';
import { calm, run, think, wander } from './chase.js';
import { depart, destination, fly, slot, react } from './flight.js';
import { perform, follow } from './antics.js';
import { visit } from './haunts.js';
import { sneak, sneakFlight, tug } from './thief.js';
import { drawIn } from './suction.js';
import { clamp, mix, smooth } from './math.js';
import { begin, FULL, newcomers, reward, room, SEALS, START } from './nights.js';
import { split } from './tricks.js';

// Catches this close together count as a streak. Chasing takes a while.
const STREAK=9;

export function newRound(field,doors,deck=season(),practice=true,bottles=shelf(1.1,.66)) {
  const s={deck,field,doors,bottles,best:record(),ghosts:Array.from({length:LIMIT},slot),
    tank:load(),transfer:load(),previousRay:{}};
  reset(s,practice);
  return s;
}

function reset(s,practice=false) {
  s.phase=practice?'attract':'opening';
  s.remaining=START;s.beat=3;s.progress=START/FULL;
  s.tank.units=s.transfer.units=s.travel=0;
  s.time=s.elapsed=s.score=s.count=s.combo=s.jam=s.kick=s.accent=s.tornado=s.load=0;
  s.visits=s.nextVisit=s.spotlight=s.socialAt=s.rescueAt=s.spawnIn=s.serial=s.born=0;
  s.sweep=s.pressure=s.counted=s.turn=0;
  s.nextTheft=30;s.last=-10;
  s.previous=s.target=s.partial=s.focus=s.thief=null;
  s.dusk=-9;
  s.opened=s.saved=s.personalBest=s.celebrated=false;
  for(const g of s.ghosts) g.live=false;
  for(const b of s.bottles){
    b.full=false;
    b.glow=b.units=b.pop=0;
  }
  begin(s,1);
  deal(s);
  if(practice) spawn(s,0,0);
}

function deal(s) {
  s.room=s.deck.deal();
  s.wave=0;
  s.entry=Math.floor(s.deck.random()*4);
  s.direction=s.deck.random()<.5?1:-1;
}

function spawn(s,kind,door) {
  const g=s.ghosts.find(h=>!h.live);
  if(!g) return null;
  const d=s.doors[door];
  g.thief=null;
  g.wall=null;g.visited=false;g.knock=g.escape=0;
  g.act='';g.beat=g.encore=0;
  g.readyAt=s.phase==='play'?2.48:1.13;
  g.holding=g.helper=null;g.link=g.reach=g.brace=0;
  g.reaction='';g.notice=g.singing=g.looking=g.lookY=0;g.friend=-1;
  g.seen=g.burst=false;g.tip=0;
  g.live=true; g.kind=kind; g.door=door; g.serial=s.serial++;
  g.role=castList[kind];
  g.side=(g.serial%2?1:-1)*s.direction;
  g.hooked=false;g.breath=1;g.lift=0;
  g.hold=g.slack=g.worn=g.fright=g.heave=g.surge=g.snore=0;
  g.age=g.strain=g.reel=g.exit=g.chirp=0;
  g.tension=g.spring=g.orbit=g.whip=g.steps=g.dwell=0;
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
  const opening=2;
  if(!s.born) {
    for(let i=0;i<opening;i++) {
      spawn(s,i,i+1);
    }
    s.born=opening;
    s.spawnIn=2.2;
    return;
  }
  const group=pattern==='train'?3:pattern==='pairs'?2:1;
  const rank=(s.born-opening)%group;
  const lane=pattern==='peek'?(s.wave%2)*3:s.wave;
  const door=1+((s.entry+lane*s.direction)%4+4)%4;
  const kind=s.born%9===7?GOLD:kinds[(s.entry+s.born)%kinds.length];
  const g=room(s)?spawn(s,kind,door):null;
  if(!g) {s.spawnIn=.2;return;}
  s.born++;
  if(rank+1===group) s.wave++;
  s.spawnIn=rank+1<group?.54:interval*1.58*(.81+s.deck.random()*.32);
}

function caught(s,g,events) {
  g.live=false;
  s.kick=1;
  if(s.phase==='attract') {
    events?.('practice',g);
    phase(s,'opening',events);
    return;
  }
  react(s,g,'caught',events);
  addJuice(s.tank,g);
  if(g.thief) s.thief=null;
  launch(s,events);
  s.count++;
  s.combo=s.elapsed-s.last<STREAK?s.combo+1:1;
  s.last=s.elapsed;
  if(s.combo>=3 && s.combo<=9 && s.combo%2) {
    s.accent=s.combo;
    if(s.combo>=7 && s.sweep>.12) {
      s.tornado=s.combo>=9?5.4:3.7;
      s.sweep=0;
    }
    events?.('boost',g);
  }
  if(s.combo>=3 && s.sweep>.12 && !s.tornado) {
    s.sweep=0;
    events?.('tornado',g);
    s.tornado=4.2;
  }
  events?.('pop',g);
}

// The bottles still on the shelf open one by one and their ghosts go home.
// Then the moons ring, one for every night, and a squeeze starts again.
function finale(s,ray,events) {
  const pressed=ray?.pressed??ray?.on;
  if(ray && !pressed) s.opened=true;
  const squeeze=pressed && s.opened;
  if(pressed) s.opened=false;
  if(s.target) return;
  if(s.tank.units) {launch(s,events,true);return;}
  if(!s.saved) {
    s.saved=true;
    save(s);
    s.nextPop=Math.max(1,s.time+.27);
  }
  if(s.time<s.nextPop) return;
  const b=s.bottles.find(b=>b.full);
  if(b) {
    b.full=false;b.pop=1;b.glow=1;
    events?.('uncork',b);
    const g=spawn(s,b.kinds[0],0);
    if(g) {
      g.state='home';g.ex=b.x;g.ey=b.y;g.ez=b.z;
      g.reaction='laugh';
      g.x=b.x;g.y=b.y;g.z=b.z;
      events?.('laugh',g);
    }
    b.units=0;
    s.nextPop=s.time+.42;
  } else if(s.counted<s.score/SEALS) {
    s.counted++;
    events?.('toll');
    s.nextPop=s.time+.36;
  } else if(!s.celebrated) {
    s.celebrated=true;
    events?.('cheer');
    const g=spawn(s,0,0);
    if(g) g.state='again';
    s.nextPop=s.time+.57;
  } else if(squeeze && s.time>=4) {
    reset(s);
    events?.('opening');
  }
}

function home(s,g) {
  const d=s.doors[0],u=smooth(g.age/1.02);
  const hop=Math.sin(Math.PI*u);
  g.x=mix(g.ex,d.x,smooth(u*1.6));
  g.y=mix(g.ey,d.y,smooth(u*1.6))+.19*hop;
  g.z=mix(g.ez,d.z,smooth((u-.61)/.39))+.164*hop;
  g.r=(d.r+.029*hop)*smooth(g.age*9)*(1-smooth((u-.9)*10));
  if(u>=1) g.live=false;
}

function advance(s,dt,ray,events) {
  s.kick=Math.max(0,s.kick-5.7*dt);
  s.time+=dt;
  s.elapsed+=dt;
  s.tornado=Math.max(0,s.tornado-dt);
  if(s.elapsed-s.last>STREAK && s.tornado===0) s.accent=0;
  if(s.phase==='opening') {
    const beat=Math.max(0,3-Math.floor(s.time/.51));
    if(beat!==s.beat) { s.beat=beat;events?.('tick'); }
    if(!beat) phase(s,'play',events);
  } else if(s.phase==='play') {
    const before=Math.ceil(s.remaining);
    // The clock rests while a finished night is cleared away.
    if(!s.turn) s.remaining=Math.max(0,s.remaining-dt);
    s.progress+=(s.remaining/FULL-s.progress)*(1-Math.exp(-dt*6));
    // A gulp that has begun still counts, and a full load in the air can
    // still save the round when it lands.
    if(!s.remaining && !s.target) for(const g of s.ghosts) if(g.live && g.reel) caught(s,g,events);
    if(!s.remaining && !(s.target && s.transfer.units===CAPACITY)) {
      s.progress=s.tornado=s.pressure=0;
      for(const g of s.ghosts) if(g.live) {g.holding=g.helper=null;depart(g);}
      phase(s,'finale',events);
    } else if(before<=11 && Math.ceil(s.remaining)<before) events?.('softTick');
  }
  if(deliver(s,dt,events) && s.phase==='play') reward(s,events);
  if(s.turn && !(s.turn=Math.max(0,s.turn-dt))) {
    for(const b of s.bottles) {b.full=false;b.units=0;}
    begin(s,s.night+1);
    deal(s);
    s.dusk=s.elapsed;
    events?.('dusk');
    launch(s,events);
  }
  if(s.phase==='finale') finale(s,ray,events);
  if(s.phase==='play'){
    sneak(s,spawn,events);
    newcomers(s,dt,spawn,events);
    release(s,dt);
  }
}

export function step(s,delta,ray,events) {
  s.focus=null; s.load=0;
  if(!ray && s.phase!=='attract' && s.phase!=='finale') return;
  if(ray?.on) {
    if(s.previous) {
      const p=s.previous;
      const motion=Math.hypot(ray.dx-p.dx,ray.dy-p.dy,ray.dz-p.dz,ray.x-p.x,ray.y-p.y,ray.z-p.z);
      s.sweep=clamp(s.sweep*Math.exp(-delta*1.5)+motion);
      p.x=ray.x;p.y=ray.y;p.z=ray.z;p.dx=ray.dx;p.dy=ray.dy;p.dz=ray.dz;
    } else {
      s.previous=Object.assign(s.previousRay,ray);
    }
  } else {
    s.previous=null;
    s.sweep=Math.max(0,s.sweep-delta);
  }
  for(let remaining=clamp(delta,0,.2);remaining>1e-8;) {
    const dt=Math.min(remaining,1/90);
    remaining-=dt;
    s.jam=0;
    advance(s,dt,ray,events);
    s.focus=null; s.load=0;
    let best=0;
    for(const g of s.ghosts) {
      if(!g.live) continue;
      g.age+=dt;
      if(g.state==='home') {home(s,g);continue;}
      if(g.state==='again') {
        const d=s.doors[0],u=smooth(g.age/.65);
        g.x=d.x*(1-u);g.y=d.y+.06*u+.017*Math.sin(g.age*3);
        g.z=mix(d.z,.085,u);g.r=.075*u;
        continue;
      }
      g.singing=Math.max(0,g.singing-dt);
      if(g.thief && !g.exit) sneakFlight(s,g);
      else if(s.phase==='play') {
        if(g.age>45 && calm(g) && g.state!=='run') depart(g);
        if(g.state==='show' && g.age>1.7) {wander(s,g);run(s,g);}
        if(calm(g) && g.age>1.7) think(s,g,dt,ray,events);
        visit(s,g,dt,events);
        perform(s,g,dt,events);
      }
      if(!g.thief || g.exit) fly(s,g,dt,ray,events);
      if(s.phase==='finale') continue;
      if(!g.live || (!g.reel && g.age<g.readyAt) || g.z<.012 || g.exit) continue;
      if(g.holding) {
        follow(s,g,dt,events);
        if(g.holding) continue;
      }
      const before=g.strain;
      const rank=drawIn(s,g,ray,dt,events);
      if(s.phase==='play' && before<.21 && g.strain>=.21) react(s,g,'pull',events);
      if(g.burst) {split(s,g,spawn,events);continue;}
      if(g.reel>=1) {
        caught(s,g,events);
        continue;
      }
      if(g.thief) tug(s,g,dt,spawn,events);
      if(rank>best) {best=rank;s.focus=g;}
      s.load=Math.max(s.load,rank>0?.65:0);
    }
    s.pressure+=(smooth(s.tornado)-s.pressure)*(1-Math.exp(-dt*6));
  }
}
