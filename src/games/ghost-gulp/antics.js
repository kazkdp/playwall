import { run } from './chase.js';

// Idle gags are interruptible. A single spotlight keeps the whole cast
// from doing the same routine at once, without consuming the room RNG.
const routines={
  shy:'peekaboo', bounce:'bow', tease:'surrender',
  dash:'sneeze', loop:'bow', dive:'bat',
};
export function perform(s,g,dt,events) {
  if(g.state==='sleep' || g.state==='creep') return;
  if((s.phase==='play' && g.state!=='roam' && g.state!=='perch') || g.wall || g.escape || g.exit || g.reel || g.hooked || g.fright>0 || g.notice || g.holding || g.helper) {
    g.act='';
    return;
  }
  if(g.act) {
    const old=g.beat;
    g.beat+=dt/1.8;
    if(old<.62 && g.beat>=.62) {
      if(g.act==='surrender') {
        events?.('raspberry',g);
        g.vx=g.side*.78;
      } else if(g.act==='sneeze') {
        events?.('sneeze',g);
        g.vy=.95;
      }
    }
    if(g.beat>=1) g.act='';
  } else if(g.age>1.69 && g.age>=g.encore && s.elapsed>=s.spotlight) {
    g.act=routines[g.role.flight];
    g.beat=0;
    g.encore=g.age+5;
    s.spotlight=s.elapsed+1.85;
  }
}

// Link at most two nearby rescuers. Keep the order along the chain so
// a middle ghost has a free hand for the next volunteer.
export function rescue(s,lead,events) {
  if(s.phase!=='play' || s.elapsed<s.rescueAt ||
     lead.thief || lead.holding || lead.helper) return;
  let friend=lead, direction=0;
  for(let i=1;i<=2;i++) {
    let best=null, range=.53*s.field.size+.07;
    for(const g of s.ghosts) {
      if(!g.live || g.thief || g===friend || g.exit || g.hooked || g.reel || g.wall || g.age<g.readyAt ||
         g.holding || g.helper) continue;
      const dx=g.x-friend.x, dy=g.y-friend.y, dz=g.z-friend.z;
      if(direction*dx<0 || Math.abs(dx)<.55*(friend.r+g.r)) continue;
      const d=Math.hypot(dx,dy,dz*1.35);
      if(d<range) {best=g;range=d;}
    }
    if(!best) break;
    direction=Math.sign(best.x-friend.x);
    best.act=friend.act='';
    friend.helper=best;
    best.holding=friend;
    best.friend=friend.serial;
    best.reaction='help';
    best.looking=-direction;
    best.notice=best.reach=best.fright=0;best.state='fight';
    best.link=i;
    friend=best;
  }
  if(!lead.helper) return;
  s.rescueAt=s.elapsed+3.2;
  s.socialAt=s.elapsed+1;
  events?.('help',lead.helper);
}

function unlink(g) {
  const friend=g.holding;
  if(friend.serial===g.friend) friend.helper=null;
  g.holding=null;
  g.reaction='';
}

// A missed pull lets the whole group spring free. Once committed, each
// cheek jam starts the next gulp, even if the player releases the trigger.
export function follow(s,g,dt,events) {
  const friend=g.holding;
  if(!friend.live || friend.exit || friend.serial!==g.friend ||
     (!friend.holding && !friend.reel && !friend.hooked)) {
    const next=g.helper;
    unlink(g);
    g.link=0;
    g.breath=.8;run(s,g);
    g.reaction='gasp';g.notice=.56;
    if(next) follow(s,next,dt,events);
    return;
  }
  g.reach=Math.min(1,g.reach+dt*6);
  if(friend.reel<.77) return;
  unlink(g);
  g.hooked=true;g.strain=1;
  g.reel=.001;
  events?.('gulp',g);
}
