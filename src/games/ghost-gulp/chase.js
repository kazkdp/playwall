import { CREEPER } from './cast.js';
import { clearance, setGoal } from './flight.js';
import { clamp, mix, smooth } from './math.js';
import { quicken } from './nights.js';
import { contain, leaves } from './outline.js';
import { creep } from './tricks.js';

// The gun is short on purpose: the player has to go to the ghosts. They keep
// their distance, run when noticed and tire. Once hooked they fight on a
// stretchy tether, and following them with the gun wears them out.
export const REACH=1.1;
const CONE=.62, TETHER=2.3;
// Seconds of well aimed pulling, by juice: small, medium, big, gold.
const FIGHT=[0,1.5,2.2,3.2,2.7];
export const fight=g=>g.thief?1:FIGHT[g.role.juice];

// Metres per second. A big ghost runs slower.
const pace={dash:2.4,dive:2.1,tease:2,loop:2,shy:1.8,bounce:1.7};
const speed=g=>pace[g.role.flight]*(g.role.juice===3?.82:1);

// How close a player gets before a ghost bolts. In a small room it lets the
// player nearer, so there is always somewhere it feels safe.
export function wary(f) {
  return clamp(.48*Math.min(f.right-f.left,f.back),.9,1.75);
}
// The top of a wardrobe is out of a child's reach.
const high=(f,p)=>p.y>f.eye.y+.2;
const blocked=(f,x,z)=>f.perches.some(p=>high(f,p) && x>p.left-.1 && x<p.right+.1 && z>p.edge-.1 && z<p.back+.1);
const spot={x:0,z:0};
const flat=(g,e)=>Math.hypot(g.x-e.x,g.z-e.z);

export function calm(g) {
  return !g.hooked && !g.reel && !g.exit && !g.holding && !g.helper && !g.thief;
}

// Try several directions. Prefer distance from the player and routes that do
// not brush past them, then room to keep running. A cornered ghost has only
// the gap beside the player left, and takes it.
function escape(s,g) {
  const f=s.field,e=f.eye,rand=s.deck.random,margin=g.role.radius*f.size+.06;
  const heading=Math.atan2(g.x-e.x,g.z-e.z);
  let best=-Infinity,bx=g.x,bz=g.z;
  for(let i=0;i<12;i++) {
    const a=heading+(i*Math.PI/6)+(rand()-.5)*.4, reach=1.2+rand();
    spot.x=clamp(g.x+Math.sin(a)*reach,f.left+margin,f.right-margin);
    spot.z=clamp(g.z+Math.cos(a)*reach,.3,f.back-margin);
    contain(f.outline,spot,margin);
    const {x,z}=spot;
    const dx=x-g.x,dz=z-g.z,len=dx*dx+dz*dz;
    const t=len?clamp(((e.x-g.x)*dx+(e.z-g.z)*dz)/len):0;
    const gap=Math.hypot(g.x+dx*t-e.x,g.z+dz*t-e.z);
    const score=Math.min(2.6,Math.hypot(x-e.x,z-e.z))+1.1*Math.min(gap,1.2)+.45*Math.sqrt(len)+.3*rand()-(blocked(f,x,z)?3:0)
      -(leaves(f.outline,g.x,g.z,x,z)?1.5:0);
    if(score>best) {best=score;bx=x;bz=z;}
  }
  setGoal(f,g,bx,e.y-.62+.78*rand(),bz);
}

export function run(s,g,events) {
  g.state='run';g.act='';g.wall=null;
  g.notice=0;g.reaction='';
  g.escape=.64;
  escape(s,g);
  events?.('escape',g);
}

// Pick a place to hang about: the emptiest of a few spots away from the
// player and the other ghosts. Furniture is a favourite, and sleepers love it.
export function wander(s,g) {
  const f=s.field,e=f.eye,rand=s.deck.random,margin=g.role.radius*f.size+.08;
  let best=-Infinity,x=g.x,y=g.y,z=g.z,seat=false;
  function offer(px,py,pz,bonus) {
    spot.x=px;spot.z=pz;
    contain(f.outline,spot,margin);
    px=spot.x;pz=spot.z;
    let score=Math.min(2.4,Math.hypot(px-e.x,pz-e.z))+bonus+.7*rand()-(blocked(f,px,pz)?3:0)
      -(leaves(f.outline,g.x,g.z,px,pz)?1:0);
    for(const h of s.ghosts) if(h!==g && h.live && !h.exit)
      score-=.8*clamp(1-Math.hypot(px-h.tx,pz-h.tz)/.9);
    if(score>best) {best=score;x=px;y=py;z=pz;seat=bonus>0;}
  }
  for(let i=0;i<6;i++) offer(mix(f.left+margin,f.right-margin,rand()),e.y-.7+.8*rand(),mix(.4,f.back-margin,rand()),0);
  for(const p of f.perches) if(!high(f,p) && rand()<.6) offer(p.x,p.y+g.role.radius*1.65,p.z,.55);
  setGoal(f,g,x,y,z);
  g.dwell=2.6+1.8*rand();
  g.state=seat?'perch':'roam';
  if(g.role.flight==='bounce') {g.state='sleep';g.dwell=9;g.snore=1.2;}
}

// Ordinary ghosts between catches: hang about, notice, run, get puffed.
export function think(s,g,dt,ray,events) {
  const f=s.field,e=f.eye,d=flat(g,e);
  const near=wary(f);
  const aimed=ray?.on && Math.hypot(g.x-ray.x,g.y-ray.y,g.z-ray.z)<REACH+.25;
  if(g.state==='run') {
    g.escape=.64;
    g.breath-=dt/1.5;
    const there=Math.hypot(g.tx-g.x,g.tz-g.z)<.2;
    if(g.breath<=0) {
      g.breath=0;g.state='puff';g.dwell=1.7;
      setGoal(f,g,g.x,g.y-.12,g.z);
      g.reaction='gasp';g.notice=1.7;
      events?.('puff',g);
    } else if(there) {
      if(d<near+.45) escape(s,g);
      else {
        // Safe for now. Turn round and have a good laugh about it.
        wander(s,g);g.state='roam';g.dwell=1.6;
        setGoal(f,g,g.x,g.y+.06,g.z);
        g.reaction='laugh';g.notice=1.1;
        events?.('laugh',g);
      }
    }
    return;
  }
  g.escape=Math.max(0,g.escape-dt);
  if(g.state==='puff') {
    if((g.dwell-=dt)<=0) {g.breath=.6;wander(s,g);}
    return;
  }
  g.breath=Math.min(1,g.breath+dt/4);
  const asleep=g.state==='sleep' && g.act==='nap';
  if(g.fright>0) {
    if((g.fright-=dt)<=0) run(s,g,events);
    return;
  }
  if(g.kind===CREEPER) {
    if(g.state==='creep' || (g.dwell-=dt)<=0) creep(s,g,dt,events);
    return;
  }
  if(d<(asleep?.82:near) || (aimed && d<near+.5)) {
    // The start is the player's chance: a gasp, then it is off.
    g.fright=asleep?.55:.24;
    if(asleep) events?.('wake',g);
    g.act='';g.wall=null;
    g.reaction='gasp';g.notice=g.fright+.1;
    return;
  }
  if(g.state==='sleep' && !g.wall && Math.hypot(g.tx-g.x,g.tz-g.z)<.25) {
    g.act='nap';g.beat=.5+.2*Math.sin(g.age*2.1);
    if((g.snore-=dt)<=0) {g.snore=2.7;events?.('snore',g);}
  }
  if(!g.wall && (g.dwell-=dt)<=0) wander(s,g);
}

export const stride=(s,g)=>g.state==='run'?speed(g)*quicken(s):g.state==='creep'?(g.seen?0:.95*quicken(s)):g.state==='puff'?.3:g.wall?1.7:g.fright>0?.2:.85;

// 0 when the ghost is out of the wide cone or too far. Best close and centred.
export function grip(g,ray) {
  if(!ray?.on) return 0;
  const x=g.x-ray.x,y=g.y-ray.y,z=g.z-ray.z,d=Math.hypot(x,y,z);
  if(d>TETHER) return 0;
  if(d<.12) return 1;
  const angle=Math.acos(clamp((x*ray.dx+y*ray.dy+z*ray.dz)/d,-1,1));
  if(angle>CONE) return 0;
  return mix(1,.4,smooth((angle-.2)/(CONE-.2)))*mix(1.2,.8,smooth((d-.55)/1.1));
}

// A hooked ghost surges sideways and away, pauses for breath and surges the
// other way. The tether shortens as it tires.
export function struggle(s,g,dt,ray,events) {
  const f=s.field;
  if(!ray) return;
  let x=g.x-ray.x,y=g.y-ray.y,z=g.z-ray.z;
  const d=Math.max(.05,Math.hypot(x,y,z));
  x/=d;y/=d;z/=d;
  if((g.surge-=dt)<=0) {
    g.surge=.62+.5*s.deck.random();
    if(s.deck.random()<.45) g.side=-g.side;
    g.lift=s.deck.random()*2-1;
    g.heave=1;
    events?.('heave',g);
  }
  g.heave=Math.max(0,g.heave-dt*1.7);
  const force=g.heave*(1-.5*g.strain)*speed(g)*1.05;
  const flatLen=Math.max(.1,Math.hypot(x,z));
  const sx=-z/flatLen*g.side,sz=x/flatLen*g.side;
  const slack=d-mix(1.3,.48,g.strain);
  const pull=slack>0?Math.min(2.2,slack*4.2):0;
  const ease=1-Math.exp(-dt*13);
  g.vx+=((sx*.95+x*.75)*force-x*pull-g.vx)*ease;
  g.vz+=((sz*.95+z*.75)*force-z*pull-g.vz)*ease;
  g.vy+=(.42*g.lift*force-y*pull-g.vy)*ease;
  g.x+=g.vx*dt;g.y+=g.vy*dt;g.z+=g.vz*dt;
  clearance(f,g,g);
}

// Losing it is funny, not a punishment: it stays half worn out for next time.
export function snap(s,g,events) {
  g.worn=.6*g.strain;
  unhook(g);
  events?.('snap',g);
  if(g.thief) return;
  g.breath=.55;
  run(s,g);
}

export function unhook(g) {
  g.hooked=false;
  g.strain=g.hold=g.slack=g.heave=g.surge=0;
}
