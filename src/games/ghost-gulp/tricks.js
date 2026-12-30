import { MORSEL } from './cast.js';
import { run } from './chase.js';
import { setGoal } from './flight.js';

const SIP=2, TOUCH=.95;

// Is it in the player's view? Slightly wider than the headset shows, so it is
// already still when it comes into sight. The margin stops it flickering.
export function watched(f,g) {
  const dx=g.x-f.eye.x,dz=g.z-f.eye.z;
  const angle=Math.abs(Math.atan2(dx*f.look.z-dz*f.look.x,dx*f.look.x+dz*f.look.z));
  return angle<(g.seen?1.08:.98);
}

// It only moves while nobody looks. Caught in the act it stands stock still
// with its mittens over its eyes. If it gets close it takes a sip from the
// tank and runs off giggling. Never a fright, only a tickle.
export function creep(s,g,dt,events) {
  const f=s.field,e=f.eye;
  g.state='creep';
  g.seen=watched(f,g);
  if(g.seen) {
    g.act='peekaboo';g.beat=.5;
    g.tip=.3;
    setGoal(f,g,g.x,g.y,g.z);
    return;
  }
  g.act='';
  setGoal(f,g,e.x-.7*f.look.x,e.y-.34,e.z-.7*f.look.z);
  if((g.tip-=dt)<=0) {g.tip=.36;events?.('tiptoe',g);}
  if(Math.hypot(g.x-e.x,g.z-e.z)>TOUCH) return;
  const n=Math.min(SIP,s.tank.units);
  s.tank.units-=n;
  events?.('tickle',g);
  run(s,g);
  g.reaction='laugh';g.notice=1.1;
}

// Worn out, the big one bursts into three quick little ones.
export function split(s,g,spawn,events) {
  const {x,y,z,serial}=g;
  events?.('split',g);
  for(const h of s.ghosts) if(h.holding===g) h.holding=null;
  g.live=false;g.helper=null;
  for(let i=0;i<3;i++) {
    const h=spawn(s,MORSEL,0);
    if(!h) break;
    const a=i*2.1+serial;
    // Past the entrance flight, but out of the gun's grip for a moment.
    h.age=3;h.readyAt=3.55;
    h.r=h.role.radius*s.field.size;
    h.x=x+.1*Math.sin(a);h.y=y+.05*i;h.z=z+.1*Math.cos(a);
    h.breath=.75;h.visited=true;
    run(s,h);
    h.vx=1.6*Math.sin(a);h.vy=1.1;h.vz=1.6*Math.cos(a);
    h.reaction='laugh';h.notice=.8;
  }
}
