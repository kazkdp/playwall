import { depart } from './flight.js';
import { mix, smooth } from './math.js';
import { sealed } from './nights.js';

const APPROACH=1.38;

// Reserve a normal cast slot. Never evict a ghost being pulled or a chain.
export function sneak(s,spawn,events) {
  // One bottle a night is plenty to lose.
  if(s.thief || s.robbed || s.turn>0 || sealed(s)<(s.night>1?1:2) || s.time<s.nextTheft || s.remaining<=12+APPROACH+8) return;
  if(!s.ghosts.some(g=>!g.live)) {
    if(!s.ghosts.some(g=>g.exit)){
      const idle=s.ghosts.find(g=>!g.reel && !g.hooked && !g.helper && !g.holding);
      if(idle) depart(idle);
    }
    return;
  }
  let target=null,n=0;
  for(const b of s.bottles) if(b.full && b!==s.target && s.deck.random()<1/++n) target=b;
  if(!target) return;
  const g=spawn(s,2,0);
  g.thief=target;g.tug=0;g.readyAt=.85;g.state='sneak';
  g.side=target.x>0?-1:1;
  s.thief=g;
  s.nextTheft=s.time+20+8*s.deck.random();
  events?.('giggle',target);
}

export function sneakFlight(s,g) {
  const b=g.thief,d=s.doors[0],u=smooth(g.age/APPROACH);
  const reach=smooth((u-.45)/.55);
  const bob=.008*Math.sin(g.age*11);
  g.r=mix(d.r,.071*s.field.size,reach)*smooth(u*4);
  g.x=mix(d.x,b.x+g.side*g.r*1.24,reach);
  g.y=mix(d.y,b.y+g.r*1.66+bob,reach)+.063*Math.sin(Math.PI*u);
  g.z=mix(d.z,b.z+g.r*.88,smooth(u/.62));
  b.glow=.34+.21*Math.cos(s.elapsed*6);
}

export function tug(s,g,dt,spawn,events) {
  const b=g.thief;
  if(g.reel) return;
  if(s.turn>0 || s.remaining<=12 || !b.full) {
    g.thief=s.thief=null;
    depart(g);
    return;
  }
  if(g.hooked || g.age<APPROACH) return;
  const previous=g.tug;
  g.tug+=dt;
  if(Math.floor(g.tug/.92)>Math.floor(previous/.92)) events?.('creak',b);
  if(g.tug<8) return;
  s.score--;s.robbed=true;
  g.live=false;
  g.thief=s.thief=null;
  b.full=false;b.pop=1;b.glow=.67;
  events?.('stolen',b);
  // Reuse the thief's own slot first. Other visitors never disappear to
  // make space for the escapees, even during a simultaneous vortex.
  let n=0;
  for(let i=b.units-1;i>=0 && n<3;i--){
    if(!b.starts[i]) continue;
    const visitor=spawn(s,b.kinds[i],0);
    if(!visitor) break;
    visitor.age=2;visitor.readyAt=0;
    visitor.x=b.x;visitor.y=b.y;visitor.z=b.z;
    visitor.vx=(n-1)*.91;visitor.vy=1.4;visitor.vz=.45;
    visitor.reaction='laugh';visitor.notice=.93;
    visitor.state='run';visitor.tx=b.x+(n-1)*.9;visitor.ty=b.y+.5;visitor.tz=1;
    events?.('laugh',visitor);
    n++;
  }
  b.units=0;
}
