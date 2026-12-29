import { rescue } from './antics.js';
import { GOLD, royal } from './cast.js';
import { clamp, mix, smooth } from './math.js';

export function playfield(eye,space={}) {
  const floor=space.floorY??-1.35, scanned=!!space.scanned;
  return {
    eye, scanned, perches:[], walls:[],
    left:Math.max(scanned?-5:-1.65,space.x0??-1.36), right:Math.min(scanned?5:1.65,space.x1??1.36),
    back:Math.min(scanned?6:2.5,space.z1??2.5), floor:floor+.26,
    ceil:(space.ceilY??floor+2.6)-.18,
    size:clamp(eye.z/.95,.66,1.16),
  };
}

export function slot() {
  return {live:false,kind:0,serial:-1,door:0,x:0,y:0,z:0,r:0};
}
export function depart(g) {
  g.wall=null;g.act='';
  g.exit=.001;
  g.ex=g.x;g.ey=g.y;g.ez=g.z;
  g.strain=g.tension=g.spring=g.orbit=0;
  g.state='return';
}

// The centre of a flight is usually farther from the glass at the sides.
// Leave a larger clearance for big silhouettes. Recheck against the live
// viewer, including when a child leans in after the entrance.
export function clearance(f,g,p) {
  const e=f.eye, r=Math.max(g.r||0,g.role.radius*f.size);
  p.x=clamp(p.x,f.left+r,f.right-r);
  p.y=clamp(p.y,f.floor+r,f.ceil-r);
  const distance=.515+1.25*r;
  if(f.scanned && !royal(g.kind) && !g.page) {
    // Let a visitor circle the live headset. A player crossing its path
    // pushes it out to the side rather than dragging it back to the wall.
    p.z=clamp(p.z,.15+r,f.back-r);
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
    }
    return;
  }
  const dx=p.x-e.x,dy=p.y-e.y;
  const dz=Math.sqrt(Math.max(.0196,distance*distance-dx*dx-dy*dy));
  // Keep lateral and high passes in a forward arc. Moving outward
  // gradually trades depth for width instead of vanishing beside an ear.
  const front=Math.min(f.back-r,e.z-Math.max(dz,Math.abs(dx)*.79,Math.abs(dy)*1.36));
  p.z=clamp(p.z,.045,Math.max(.045,front));
  // On very shallow setups fan out rather than pushing the target into
  // a face, through the floor or back behind the glass.
  if(front<.045) {
    const need=Math.sqrt(Math.max(0,distance*distance-dy*dy-(e.z-p.z)**2));
    if(Math.abs(dx)<need) {
      const side=dx===0?g.side:Math.sign(dx);
      p.x=clamp(e.x+side*need,f.left+r,f.right-r);
    }
  }
}

const target={x:0,y:0,z:0};
function setGoal(f,g,x,y,z) {
  target.x=x; target.y=y; target.z=z;
  clearance(f,g,target);
  g.tx=target.x;g.ty=target.y;g.tz=target.z;
}

// Show each pair on opposite sides of the mansion, then let them
// choose independent routes. The third visitor takes a higher lane.
export function formation(s,g,index,count) {
  const f=s.field, e=f.eye, lane=index-(count-1)/2;
  const side=Math.sign(lane)||s.direction;
  const width=side>0?f.right:-f.left;
  setGoal(f,g,side*Math.min(width*.72,(lane===0?.36:.72)*f.size),
    e.y+(lane===0?.29:-.22),Math.min(.46,e.z*.29));
  g.side=side;
  g.readyAt=3.26;
  g.entrance=true;
  g.state='show';
  g.dwell=2.45;
}

export function destination(s,g) {
  const f=s.field,e=f.eye,rand=s.deck.random;
  const type=g.role.flight, n=g.steps++;
  const pattern=s.room.pattern;
  const side=((royal(g.kind)?g.grips:n)%2?-1:1)*g.side;
  const edge=side>0?f.right:f.left;
  const wide=f.scanned && n>0;
  const span=wide?Math.min(3.25,Math.abs(edge-e.x)):clamp(e.z*.54+.55,.78,1.46);
  let x=e.x+side*(.43+.52*rand())*span;
  let y=e.y-.16+(rand()-.5)*1.07;
  let z=wide?.27+(f.back-.5)*(.13+.8*rand()):e.z*(.22+.36*rand());
  g.state='roam';
  g.dwell=2.75+rand()*1.16;
  if(royal(g.kind)) {
    g.state='guard';
    x=side*(.367+.034*g.grips)*f.size;
    y=e.y-.18+side*.106;
    z=Math.min(.44,e.z*.3);
    g.dwell=Infinity;
  } else if(s.phase==='attract' && f.perches.length && n%3===2) {
    const p=f.perches[0];
    g.state='peek';
    x=p.x+g.side*p.span;y=p.y+.072;z=p.edge;
    g.dwell=2.15;
  } else if(s.phase==='attract') {
    g.state=n%2?'inspect':'tease';
    x=side*(n%2?.26:.11);z=.22;
    g.dwell=2.6;
  } else if(f.perches.length && (type==='shy'||type==='bounce'||pattern==='peek'||g.serial%3===1) && n%3===1) {
    const p=f.perches[Math.floor(rand()*f.perches.length)];
    g.state=n%2?'perch':'peek';
    x=p.x+g.side*(p.span||0);y=p.y+g.role.radius*(g.state==='peek'?1:1.65);
    z=g.state==='peek'?p.edge:p.z;
    g.dwell=2.75;
  } else if(type==='shy' && n%3===1 || pattern==='peek' && n%2) {
    g.state='hide';
    x=side*.54*f.size;y=e.y-.31;z=.103;
  } else if(type==='tease' && n%2) {
    g.state='tease';
    g.dwell=2.25;
  } else if(type==='dash') {
    g.state=n%2?'rest':'dash';
    g.dwell=n%2?1.6:2.1;
  } else if(type==='dive' || pattern==='dive') {
    g.state='dive';
    y=e.y+(n%2?-.48:.28);
  } else if(type==='loop' || pattern==='orbit') {
    g.state='loop';
    g.dwell=2.51;
  }
  setGoal(f,g,x,y,z);
}

// Choose one witness. A serial identifies a friend even after its
// pooled slot has been recycled for a completely different visitor.
export function react(s,target,action,events) {
  if(action==='pull') return rescue(s,target,events);
  if(s.elapsed<(s.socialAt||0)) return;
  let best=null,range=1.17;
  for(const g of s.ghosts) {
    if(!g.live || g.thief || g===target || g.exit || g.strain || g.reel || g.age<g.readyAt || g.wall || g.notice>0 || g.holding || g.helper) continue;
    const d=Math.hypot(g.x-target.x,g.y-target.y,g.z-target.z);
    if(d<range) {best=g;range=d;}
  }
  if(!best) return;
  best.act='';
  best.reaction=best.role.flight==='shy'?'gasp':'laugh';
  best.notice=1.19;
  best.looking=Math.sign(target.x-best.x);
  if(best.reaction==='gasp') best.flee=.72;
  s.socialAt=s.elapsed+1.72;
  events?.(best.reaction==='gasp'?'squeak':best.reaction,best);
}

// Dodge across the line of aim, then tire out. On a walk-up choose
// a lane away from the player's current position, not the entry pose.
export function bolt(s,g,ray,events) {
  const f=s.field,e=f.eye;
  const sign=g.x>e.x?1:-1;
  const room=sign>0?f.right-g.x:g.x-f.left;
  const side=room>.71?sign:-sign;
  const up=g.y>e.y?-.51:.48;
  let x=g.x+side*.83, z=g.z;
  if(f.scanned) {
    const dz=g.z-e.z;
    const deeper=(dz>0 && f.back-g.z>.67) || g.z<.86;
    z+=deeper?1.08:-.91;
    if(Math.abs(ray?.dx)>.72) x=g.x+side*.39;
  }
  setGoal(f,g,x,g.y+up,z);
  g.bolted=true;
  g.state='bolt';g.dwell=1.95;g.leader=-1;
  g.act='';g.notice=0;g.reaction='';g.flee=0;g.wall=null;
  g.escape=.64;g.tired=4.4;
  events?.('escape',g);
}

function steer(s,g,dt,ray) {
  const f=s.field,e=f.eye, a=g.age*3.4+g.phase;
  const boss=royal(g.kind);
  g.dwell-=dt*(1-g.strain*.78);
  if(g.dwell<=0 && !g.reel) destination(s,g);
  let x=g.tx,y=g.ty,z=g.tz;
  if(g.leader>=0 && g.age<3.5 && g.state!=='bolt') {
    for(const leader of s.ghosts) {
      if(leader.serial!==g.leader || !leader.live || leader.exit) continue;
      x=leader.x+.32*g.side;
      y=leader.y+.143*Math.sin(a*.69);
      z=leader.z-.083*g.side;
    }
  }
  switch(g.state) {
    case 'inspect':
      if(ray) {
        x=mix(x,ray.x+g.side*.16,.76);
        y=mix(y,ray.y+.152,.73);
        z=mix(z,ray.z-.19,.78);
      }
      break;
    case 'page':return;
    case 'guard': {
      const fight=g.strain*Math.sin(a*4);
      x+=.038*fight;
      y+=.027*fight;
      if(g.role.costume==='bat') y+=.112*Math.sin(a*1.17);
      if(g.role.costume==='cat') z+=.094*Math.cos(a*1.57);
      if(g.role.costume==='horn') x+=.061*Math.sin(a*1.3);
      z-=.057*g.strain;
      break;
    }
    case 'loop': x+=.178*Math.cos(a*.74);y+=.183*Math.sin(a*.74);break;
    case 'perch': y+=.034*Math.abs(Math.cos(a));break;
    case 'peek': y+=.063*Math.sin(a*1.37);x+=.044*Math.cos(a*.95);break;
    case 'hide': x+=.076*Math.sin(a);break;
    case 'rest': x=g.x;y=g.y;z=g.z;break;
  }
  if(g.notice>0) {
    g.notice=Math.max(0,g.notice-dt);
    if(g.reaction==='laugh') y+=.084*Math.abs(Math.sin(g.notice*16));
    if(!g.notice) g.reaction='';
  } else if(ray && !boss) {
    const interested=g.state==='inspect' || g.strain>0;
    g.looking+=(clamp((ray.x-g.x)*3,-1,1)*(interested?1:.19)-g.looking)*dt*11;
    g.lookY+=(clamp((ray.y-g.y)*3,-1,1)*(interested?1:.16)-g.lookY)*dt*11;
  }
  if(g.state!=='rest' && !g.wall) {
    y+=g.role.flight==='bounce'?.125*Math.abs(Math.sin(a*.9)):.044*Math.sin(a);
    z+=.046*Math.cos(a*.8);
  }
  // Dip under the eye-clearance bubble to cross sides on shallow setups.
  const minEye=.515+1.25*g.r;
  if(!f.scanned && e.z-.045<minEye && (g.x-e.x)*(x-e.x)<0)
    y=Math.min(y,e.y-Math.sqrt(minEye**2-(e.z-.045)**2)-.09);
  // Flocking and hand awareness are soft accelerations, with a limit on
  // sustained speed. A fleeing ghost is available again after one dodge.
  let ax=0,ay=0,az=0;
  for(const other of s.ghosts) {
    if(!other.live || other===g || other.exit || other.reel || (boss && other.page)) continue;
    const dx=g.x-other.x,dy=g.y-other.y,dz=g.z-other.z;
    const d=Math.sqrt(dx*dx+dy*dy+dz*dz);
    const k=clamp(1-d/(g.r+other.r+.106))*24/Math.max(.01,d);
    ax+=dx*k;ay+=dy*k;az+=dz*k;
  }
  // Untethered visitors learn to duck around an unmoving airflow.
  // A small sweep or a fresh squeeze is enough to surprise them again.
  if(!boss && !g.wall && s.phase==='play' && s.steady>.55 && ray?.on && !g.strain) {
    const dx=g.x-ray.x,dy=g.y-ray.y,dz=g.z-ray.z;
    const along=dx*ray.dx+dy*ray.dy+dz*ray.dz;
    const across=dx-ray.dx*along,up=dy-ray.dy*along;
    const radius=.29+.2*Math.max(0,along);
    if(along>-.12 && across*across+up*up<radius*radius) {
      ax+=Math.sign(across||g.side)*31;
      ay+=Math.sign(up||1)*13;
    }
  }
  if(g.flee>0) {
    x+=g.side*g.flee*.42; y+=g.flee*.142;
    g.flee=Math.max(0,g.flee-dt*1.8);
  }
  const sprint=g.state==='dash' || g.state==='bolt' || g.wall;
  const speed=boss?.71:sprint?1.84:g.kind===GOLD?1.32:1.06;
  const spring=sprint?42:17;
  const drag=Math.exp(-dt*(sprint?11:6));
  g.vx=(g.vx+dt*((x-g.x)*spring+ax))*drag;
  g.vy=(g.vy+dt*((y-g.y)*spring+ay))*drag;
  g.vz=(g.vz+dt*((z-g.z)*spring+az))*drag;
  const v=Math.hypot(g.vx,g.vy,g.vz);
  const factor=dt*Math.min(1,speed/Math.max(.001,v))*(1-(boss?.46:.91)*g.tension);
  g.x+=g.vx*factor;g.y+=g.vy*factor;g.z+=g.vz*factor;
  clearance(f,g,g);
}

export function fly(s,g,dt,ray) {
  const d=s.doors[g.door],f=s.field;
  const t=g.age, boss=royal(g.kind);
  const size=g.role.radius*f.size;
  if(g.exit) {
    g.exit+=dt*1.13;
    if(g.exit>=1) {g.live=false;return;}
    const u=smooth(g.exit);
    // Distant ghosts wink out where they are. A straight path home
    // across a scanned room could run through the moving player.
    if(f.scanned && g.ez>.045) {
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
  const travel=smooth((t-.44)/(boss?1.23:s.phase==='play'?1.24:.91));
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
  g.r=size*(1+.068*g.meals);
  if(g.wall && g.knock) {
    g.x=g.tx;g.y=g.ty;g.z=g.tz;
  }
  if(g.holding || g.helper || (g.wall && g.knock)) {
    // Brace in place. Keep the same head and room bounds during the tug.
    g.vx=g.vy=g.vz=0;
    clearance(f,g,g);
  } else if(!g.reel) steer(s,g,dt,ray);
}
