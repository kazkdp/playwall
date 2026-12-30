import { rescue } from './antics.js';
import { stride, struggle, unhook } from './chase.js';
import { clamp, mix, smooth } from './math.js';
import { contain } from './outline.js';

export function playfield(eye,space={},field=null) {
  const floor=space.floorY??-1.35, scanned=!!space.scanned;
  const f=field??{eye,perches:[],walls:[],perchPool:[],wallPool:[],size:clamp(eye.z/.95,.66,1.16)};
  f.look??={x:0,z:-1};
  f.scanned=scanned;
  f.left=Math.max(scanned?-5:-1.65,space.x0??-1.36);
  f.right=Math.min(scanned?5:1.65,space.x1??1.36);
  f.back=Math.min(scanned?6:2.5,space.z1??2.5);
  f.floor=floor+.26;
  f.ceil=(space.ceilY??floor+2.6)-.18;
  return f;
}

export function slot() {
  return {live:false,kind:0,serial:-1,door:0,x:0,y:0,z:0,r:0};
}
export function depart(g) {
  g.wall=null;g.act='';
  g.exit=.001;
  g.ex=g.x;g.ey=g.y;g.ez=g.z;
  unhook(g);g.tension=g.spring=g.orbit=0;
  g.state='return';
}

// Clear air between a ghost's side and a real wall.
const WALL=.06;

// Keep every silhouette inside the room, above scanned furniture and out of
// the player's face, wherever the player walks.
export function clearance(f,g,p) {
  const e=f.eye, r=Math.max(g.r||0,g.role.radius*f.size);
  const distance=.515+1.25*r;
  p.x=clamp(p.x,f.left+r,f.right-r);
  p.y=clamp(p.y,f.floor+r,f.ceil-r);
  p.z=clamp(p.z,.15+r,f.back-r);
  contain(f.outline,p,r+WALL);
  for(const b of f.perches) {
    if(p.x>b.left-r && p.x<b.right+r && p.z>b.edge-r && p.z<b.back+r)
      p.y=Math.max(p.y,Math.min(f.ceil-r,b.y+r*1.6));
  }
  const dx=p.x-e.x,dy=p.y-e.y,dz=p.z-e.z;
  const d=Math.hypot(dx,dy,dz);
  if(d<distance) {
    const k=distance/Math.max(.001,d);
    p.z=clamp(e.z+dz*k,.15+r,f.back-r);
    p.y=clamp(e.y+dy*k,f.floor+r,f.ceil-r);
    const need=Math.sqrt(Math.max(0,distance**2-(p.y-e.y)**2-(p.z-e.z)**2));
    let side=Math.sign(dx)||g.side;
    if(e.x+side*need<f.left+r || e.x+side*need>f.right-r) side=-side;
    p.x=clamp(e.x+side*need,f.left+r,f.right-r);
    if(f.outline) {
      // A real wall may leave no room beside the head, so duck under it.
      contain(f.outline,p,r+WALL);
      const flat=Math.hypot(p.x-e.x,p.z-e.z);
      if(Math.hypot(flat,p.y-e.y)<distance)
        p.y=Math.max(f.floor+r,e.y-Math.sqrt(distance**2-flat**2));
    }
  }
}

const target={x:0,y:0,z:0};
export function setGoal(f,g,x,y,z) {
  target.x=x; target.y=y; target.z=z;
  clearance(f,g,target);
  g.tx=target.x;g.ty=target.y;g.tz=target.z;
}

// Burst out of a door towards that side of the house, then scatter.
export function destination(s,g) {
  const f=s.field,e=f.eye,rand=s.deck.random,n=g.steps++;
  if(s.phase==='attract') {
    // The practice ghost is the one that comes over to look at the gun.
    const side=(n%2?-1:1)*g.side;
    g.state=n%2?'inspect':'tease';
    setGoal(f,g,side*(n%2?.26:.11),e.y-.16,.22);
    g.dwell=2.6;
    return;
  }
  const side=s.doors[g.door].x?Math.sign(s.doors[g.door].x):g.side;
  setGoal(f,g,side*Math.min(side>0?f.right:-f.left,.75+.5*rand()),e.y-.45+.5*rand(),.55+.35*rand());
  g.state='show';
}

// Choose one witness. A serial identifies a friend even after its
// pooled slot has been recycled for a completely different visitor.
export function react(s,target,action,events) {
  if(action==='pull') return rescue(s,target,events);
  if(s.elapsed<(s.socialAt||0)) return;
  let best=null,range=1.17;
  for(const g of s.ghosts) {
    if(!g.live || g.thief || g===target || g.exit || g.hooked || g.reel || g.age<g.readyAt || g.wall || g.notice>0 || g.holding || g.helper) continue;
    const d=Math.hypot(g.x-target.x,g.y-target.y,g.z-target.z);
    if(d<range) {best=g;range=d;}
  }
  if(!best) return;
  best.act='';
  best.reaction=best.role.flight==='shy'?'gasp':'laugh';
  best.notice=1.19;
  best.looking=Math.sign(target.x-best.x);
  s.socialAt=s.elapsed+1.72;
  events?.(best.reaction==='gasp'?'squeak':best.reaction,best);
}

function steer(s,g,dt,ray) {
  if(g.state==='creep' && g.seen) {
    g.vx=g.vy=g.vz=0;
    clearance(s.field,g,g);
    return;
  }
  const f=s.field, a=g.age*3.4+g.phase;
  if(s.phase==='attract' && (g.dwell-=dt)<=0) destination(s,g);
  let x=g.tx,y=g.ty,z=g.tz;
  if(g.state==='inspect' && ray) {
    x=mix(x,ray.x+g.side*.16,.76);
    y=mix(y,ray.y+.152,.73);
    z=mix(z,ray.z-.19,.78);
  }
  if(g.notice>0) {
    g.notice=Math.max(0,g.notice-dt);
    if(g.reaction==='laugh') y+=.084*Math.abs(Math.sin(g.notice*16));
    if(!g.notice) g.reaction='';
  } else if(ray) {
    const interested=g.state==='inspect';
    g.looking+=(clamp((ray.x-g.x)*3,-1,1)*(interested?1:.19)-g.looking)*dt*11;
    g.lookY+=(clamp((ray.y-g.y)*3,-1,1)*(interested?1:.16)-g.lookY)*dt*11;
  }
  if(!g.wall) {
    const still=g.state==='sleep'?.3:1;
    y+=still*(g.role.flight==='bounce'?.1*Math.abs(Math.sin(a*.9)):.044*Math.sin(a));
    x+=still*.05*Math.cos(a*.74);z+=still*.046*Math.cos(a*.8);
  }
  // Flocking is a soft acceleration, with a limit on sustained speed.
  let ax=0,ay=0,az=0;
  for(const other of s.ghosts) {
    if(!other.live || other===g || other.exit || other.reel) continue;
    const dx=g.x-other.x,dy=g.y-other.y,dz=g.z-other.z;
    const d=Math.sqrt(dx*dx+dy*dy+dz*dz);
    const k=clamp(1-d/(g.r+other.r+.106))*24/Math.max(.01,d);
    ax+=dx*k;ay+=dy*k;az+=dz*k;
  }
  const quick=g.state==='run' || g.wall;
  const speed=s.phase==='play'?stride(s,g):1.06;
  const spring=quick?42:17;
  const drag=Math.exp(-dt*(quick?11:6));
  g.vx=(g.vx+dt*((x-g.x)*spring+ax))*drag;
  g.vy=(g.vy+dt*((y-g.y)*spring+ay))*drag;
  g.vz=(g.vz+dt*((z-g.z)*spring+az))*drag;
  const v=Math.hypot(g.vx,g.vy,g.vz);
  const factor=dt*Math.min(1,speed/Math.max(.001,v));
  g.x+=g.vx*factor;g.y+=g.vy*factor;g.z+=g.vz*factor;
  clearance(f,g,g);
}

// A helper is towed along by the friend it is holding on to.
function trail(s,g,dt) {
  const h=g.holding,gap=.8*(g.r+h.r)+.09;
  const x=g.x-h.x,y=g.y-h.y,z=g.z-h.z,d=Math.max(.01,Math.hypot(x,y,z));
  const k=(1-Math.exp(-dt*12))*(1-gap/d);
  g.x-=x*k;g.y-=y*k;g.z-=z*k;
  g.vx=g.vy=g.vz=0;
  clearance(s.field,g,g);
}

export function fly(s,g,dt,ray,events) {
  const d=s.doors[g.door],f=s.field;
  const t=g.age;
  const size=g.role.radius*f.size;
  if(g.exit) {
    g.exit+=dt*1.13;
    if(g.exit>=1) {g.live=false;return;}
    const u=smooth(g.exit);
    // Distant ghosts wink out where they are. A straight path home
    // across a scanned room could run through the moving player.
    if(g.ez>.045) {
      g.x=g.ex;g.y=g.ey+.19*u;g.z=g.ez;
      g.r=size*(1-u);
      clearance(f,g,g);
      return;
    }
    g.x=mix(g.ex,d.x,u);g.y=mix(g.ey,d.y,u)+.124*Math.sin(u*Math.PI);
    g.z=mix(g.ez,d.z+.023,u);
    g.r=mix(size,d.r,u)*(1-smooth((u-.83)/.17));
    return;
  }
  const travel=smooth((t-.44)/(s.phase==='play'?1.24:.91));
  if(travel<1) {
    // First emerge straight out of the recess. Only fan out once clear of
    // the glass, so the wingmen never cut through the outer wall.
    const side=smooth((travel-.46)/.54);
    const wiggle=.023*Math.sin(12*t+g.phase)*(1-travel);
    const duck=s.phase==='attract'?smooth((t-.27)*10)*(1-smooth((t-.52)*7)):0;
    g.x=mix(d.x+wiggle,g.tx,side);
    g.y=mix(d.y+wiggle,g.ty,side)+.054*Math.sin(travel*Math.PI)-duck*.041;
    g.z=travel<.62?mix(d.z+.023,.025,travel/.62):mix(.025,g.tz,(travel-.62)/.38);
    g.r=mix(d.r,size,smooth((travel-.45)/.55))*smooth((t-.1)/.19)*(1-.58*duck);
    if(g.z>=.045) clearance(f,g,g);
    return;
  }
  g.r=size;
  if(g.wall && g.knock) {
    g.x=g.tx;g.y=g.ty;g.z=g.tz;
  }
  if(g.holding) trail(s,g,dt);
  else if(g.wall && g.knock) {
    g.vx=g.vy=g.vz=0;
    clearance(f,g,g);
  } else if(g.hooked && !g.reel) struggle(s,g,dt,ray,events);
  else if(!g.reel) steer(s,g,dt,ray);
}
