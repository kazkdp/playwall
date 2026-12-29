import { addJuice, load } from './juice.js';
import { deliver, launch, record, save, shelf } from './bottles.js';
import { castList, GOLD, LIMIT, points, royal, season } from './cast.js';
import { depart, destination, formation, fly, slot, react } from './flight.js';
import { perform, follow } from './antics.js';
import { visit } from './haunts.js';
import { sneak, sneakFlight, tug } from './thief.js';
import { drawIn } from './suction.js';
import { clamp, mix, smooth } from './math.js';

export const DURATION=120;

export function newRound(field,doors,deck=season(),practice=true,bottles=shelf(1.1,.66)) {
  const s={deck,field,doors,bottles,best:record(),ghosts:Array.from({length:LIMIT},slot),
    tank:load(),transfer:load(),aimOrigin:{},previousRay:{}};
  reset(s,practice);
  return s;
}

function reset(s,practice=false) {
  s.phase=practice?'attract':'opening';
  s.remaining=DURATION;s.beat=3;s.progress=1;
  s.tank.units=s.transfer.units=s.travel=0;
  s.time=s.elapsed=s.score=s.count=s.combo=s.jam=s.kick=s.accent=s.tornado=s.load=0;
  s.visits=s.nextVisit=s.spotlight=s.socialAt=s.rescueAt=s.spawnIn=s.serial=s.born=0;
  s.sweep=s.steady=s.quiet=s.pressure=s.counted=s.cursor=0;
  s.nextTheft=30;s.last=-10;
  s.previous=s.target=s.partial=s.focus=s.thief=null;
  s.opened=s.saved=s.personalBest=s.celebrated=false;
  for(const g of s.ghosts) g.live=false;
  for(const b of s.bottles){
    b.full=b.gold=false;
    b.glow=b.units=b.pop=b.credits=0;
  }
  deal(s);
  if(practice) spawn(s,0,0);
}

export function deal(s) {
  s.room=s.deck.deal();
  s.wave=0;
  s.entry=Math.floor(s.deck.random()*4);
  s.direction=s.deck.random()<.5?1:-1;
  s.leader=null;
}

function spawn(s,kind,door,leader=null) {
  const g=s.ghosts.find(h=>!h.live);
  if(!g) return null;
  const d=s.doors[door];
  g.thief=null;
  g.page=g.meals=g.warp=0;
  g.wall=null;g.visited=false;g.knock=g.escape=g.tired=0;
  g.act='';g.beat=g.encore=0;g.entrance=false;
  g.readyAt=s.phase==='play'?2.48:1.13;
  g.holding=g.helper=null;g.link=g.reach=g.brace=0;
  g.reaction='';g.notice=g.singing=g.looking=g.lookY=0;g.friend=-1;
  g.live=true; g.kind=kind; g.door=door; g.serial=s.serial++;
  g.role=castList[kind]; g.leader=leader?.serial??-1;
  g.side=(g.serial%2?1:-1)*s.direction;
  g.bolted=g.dodged=false;
  g.beam=g.age=g.strain=g.reel=g.flee=g.exit=g.chirp=g.cooldown=g.grace=0;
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
  const opening=2;
  if(!s.born) {
    for(let i=0;i<opening;i++) {
      const kind=i;
      const g=spawn(s,kind,i===0?1:i===opening-1?2:0);
      formation(s,g,i,opening);
    }
    s.born=opening;
    s.spawnIn=2.2;
    return;
  }
  const group=pattern==='train'?3:pattern==='pairs'?2:1;
  const cap=LIMIT;
  let active=0;
  for(const g of s.ghosts) if(g.live && !g.exit) active++;
  if(active>=cap) {s.spawnIn=.26;return;}
  const rank=(s.born-opening)%group;
  const lane=pattern==='peek'?(s.wave%2)*3:s.wave;
  const door=1+((s.entry+lane*s.direction)%4+4)%4;
  const kind=s.born%9===7?GOLD:kinds[(s.entry+s.born)%kinds.length];
  const g=spawn(s,kind,door,rank?s.leader:null);
  if(!g) {s.spawnIn=.2;return;}
  if(!rank) s.leader=g;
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
  if(s.phase==='play') react(s,g,'caught',events);
  addJuice(s.tank,g);
  if(g.thief) s.thief=null;
  launch(s,events);
  s.count++;
  s.combo=s.elapsed-s.last<3.35?s.combo+1:1;

  s.last=s.elapsed;
  s.quiet=0;
  if(s.phase==='play' && [3,5,7,9].includes(s.combo)) {
    s.accent=s.combo;
    if(s.combo>=7 && s.sweep>.12) {
      s.tornado=s.combo>=9?5.4:3.7;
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

}

// Count each seal once, including earlier turns of a gold slot. The five
// pooled actors can cover overlapping journeys back to the central door.
function finale(s,dt,ray,events) {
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
  if(s.counted<s.score) {
    let b;
    for(let i=0;i<s.bottles.length;i++) {
      const candidate=s.bottles[s.cursor++%s.bottles.length];
      if(candidate.credits) {b=candidate;break;}
    }
    if(!b) return;
    b.credits--;b.pop=1;b.glow=1;
    b.full=b.credits>0;
    s.counted++;
    events?.('uncork',b);
    const g=spawn(s,b.kinds[0],0);
    if(g) {
      g.state='home';g.ex=b.x;g.ey=b.y;g.ez=b.z;
      g.reaction='laugh';
      events?.('laugh',g);
    }
    if(!b.full && b!==s.partial) b.units=0;
    s.nextPop=s.time+.335;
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
  s.quiet+=dt;
  s.tornado=Math.max(0,s.tornado-dt);
  if(s.elapsed-s.last>3.35 && s.tornado===0) s.accent=0;
  if(s.phase==='opening') {
    const beat=Math.max(0,3-Math.floor(s.time/.51));
    if(beat!==s.beat) { s.beat=beat;events?.('tick'); }
    if(!beat) phase(s,'play',events);
  } else if(s.phase==='play') {
    const before=Math.ceil(s.remaining);
    s.remaining=Math.max(0,DURATION-s.time);
    s.progress=s.remaining/DURATION;
    if(s.remaining<1e-8) {
      s.remaining=s.progress=s.tornado=s.pressure=0;
      for(const g of s.ghosts) if(g.live) {g.holding=g.helper=null;depart(g);}
      phase(s,'finale',events);
    } else if(before<=11 && Math.ceil(s.remaining)<before) events?.('softTick');
  }
  if(deliver(s,dt,events)) deal(s);
  if(s.phase==='finale') finale(s,dt,ray,events);
  if(s.phase==='play'){
    sneak(s,spawn,events);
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
      // Compare against a fixed aim, not frame-to-frame hand tremor.
      const a=s.aimOrigin;
      if(Math.hypot(ray.dx-a.dx,ray.dy-a.dy,ray.dz-a.dz)>.095 ||
         Math.hypot(ray.x-a.x,ray.y-a.y,ray.z-a.z)>.105) {
        Object.assign(a,ray);
        s.steady=0;
      } else s.steady+=delta;
      p.x=ray.x;p.y=ray.y;p.z=ray.z;p.dx=ray.dx;p.dy=ray.dy;p.dz=ray.dz;
    } else {
      s.previous=Object.assign(s.previousRay,ray);
      Object.assign(s.aimOrigin,ray);
      s.steady=0;
    }
  } else {
    s.previous=null;
    s.steady=0;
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
        g.escape=Math.max(0,g.escape-dt);
        g.tired=Math.max(0,g.tired-dt);
        if(g.age>18 && !g.exit && !g.strain && !g.reel && !g.holding) depart(g);
        visit(s,g,dt,events);
        perform(s,g,dt,events);
      }
      if(!g.thief || g.exit) fly(s,g,dt,ray);
      if(s.phase==='finale') continue;
      if(!g.live || (!g.reel && g.age<g.readyAt) || g.z<.012 || g.exit) continue;
      if(g.holding) {
        follow(s,g,dt,events);
        if(g.holding) continue;
      }
      const before=g.strain;
      const rank=drawIn(s,g,ray,dt,events);
      if(g.strain && g.act) {
        if(g.act==='nap') events?.('wake',g);
        g.act='';
      }
      if(s.phase==='play' && before<.21 && g.strain>=.21) react(s,g,'pull',events);
      if(g.reel>=1) {
        caught(s,g,events);
        continue;
      }
      if(g.thief) tug(s,g,dt,spawn,events);
      if(rank>best) {best=rank;s.focus=g;}
      s.load=Math.max(s.load,rank>0?(royal(g.kind)?1:.65):0);
    }
    s.pressure+=(smooth(s.tornado)-s.pressure)*(1-Math.exp(-dt*6));
  }
}
