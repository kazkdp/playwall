import { GOLD, royal } from './cast.js';
import { clamp, mix, smooth } from './math.js';

export function playfield(eye,space={}) {
  const floor=space.floorY??-1.35;
  return {
    eye, perches:[],
    left:Math.max(-1.65,space.x0??-1.36), right:Math.min(1.65,space.x1??1.36),
    back:Math.min(2.5,space.z1??2.5), floor:floor+.26,
    ceil:(space.ceilY??floor+2.6)-.18,
    size:clamp(eye.z/.95,.66,1.16),
  };
}

export function slot() {
  return {live:false,kind:0,serial:-1,door:0,x:0,y:0,z:0,r:0};
}
export function depart(g) {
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
  const dx=p.x-e.x,dy=p.y-e.y;
  const distance=.515+1.25*r;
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

export function destination(s,g) {
  const f=s.field,e=f.eye,rand=s.deck.random;
  const type=g.role.flight, n=g.steps++;
  const pattern=s.room.pattern;
  const inviting=s.quiet>6 || s.phase==='attract' || (s.chapter===0 && s.caught<2);
  const side=((royal(g.kind)?g.grips:n)%2?-1:1)*g.side;
  const far=!inviting && (n+g.serial)%3!==2;
  const radius=clamp(e.z*.55+.41,.72,1.38);
  let x=e.x+side*(far?.59+.39*rand():.11+.29*rand())*radius;
  let y=e.y-.17+(rand()-.5)*(far?.57:.26);
  let z=e.z*(far?.44+.24*rand():.25+.24*rand());
  g.state='roam';
  g.dwell=1.48+rand()*1.16;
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
  } else if(inviting) {
    g.state='invite';
    x=e.x*.4+side*(.14+.12*rand());
    g.dwell=2.3;
  } else if(f.perches.length && (type==='shy'||type==='bounce'||pattern==='peek') && n%3===1) {
    const p=f.perches[Math.floor(rand()*f.perches.length)];
    g.state=n%2?'perch':'peek';
    x=p.x+g.side*(p.span||0);y=p.y+g.role.radius*(g.state==='peek'?1:1.65);
    z=g.state==='peek'?p.edge:p.z;
    g.dwell=2.75;
  } else if(type==='shy' && n%3===1 || pattern==='peek' && n%2) {
    g.state='hide';
    x=side*.54*f.size;y=e.y-.31;z=.103;
  } else if(type==='tease' && n%2) {
    g.state='inspect';
    g.dwell=1.8;
  } else if(type==='dash') {
    g.state=n%2?'rest':'dash';
    g.dwell=n%2?1.24:1.04;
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
  if(s.elapsed<(s.socialAt||0) || target.reaction==='help') return;
  let best=null,range=action==='pull'?.57:1.17;
  for(const g of s.ghosts) {
    if(!g.live || g===target || g.exit || g.strain || g.reel || g.age<1.25 || g.notice>0) continue;
    const d=Math.hypot(g.x-target.x,g.y-target.y,g.z-target.z);
    if(d<range) {best=g;range=d;}
  }
  if(!best) return;
  best.reaction=action==='pull'?'help':best.role.flight==='shy'?'gasp':'laugh';
  best.notice=best.reaction==='help'?.98:1.19;
  best.friend=target.serial;
  best.looking=Math.sign(target.x-best.x);
  if(best.reaction==='gasp') best.flee=.72;
  s.socialAt=s.elapsed+1.72;
  events?.(best.reaction==='gasp'?'squeak':best.reaction,best);
}

function steer(s,g,dt,ray) {
  const f=s.field,e=f.eye, a=g.age*3.4+g.phase;
  const boss=royal(g.kind);
  g.dwell-=dt*(1-g.strain*.78);
  if(g.dwell<=0 && !g.reel) destination(s,g);
  let x=g.tx,y=g.ty,z=g.tz;
  if(g.leader>=0 && g.age<5.5) {
    for(const leader of s.ghosts) {
      if(leader.serial!==g.leader || !leader.live || leader.exit) continue;
      x=leader.x+.163*g.side;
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
    if(g.reaction==='help'){
      let found=false;
      for(const friend of s.ghosts) {
        if(!friend.live || friend.exit || friend.serial!==g.friend) continue;
        found=true;
        x=friend.x-g.looking*(g.r+friend.r);
        y=friend.y+.045;z=friend.z;
      }
      if(!found) {g.reaction='gasp';g.notice=.56;g.flee=.54;}
    } else if(g.reaction==='laugh') y+=.084*Math.abs(Math.sin(g.notice*16));
    if(!g.notice) g.reaction='';
  } else if(ray && !boss) {
    const interested=g.state==='inspect' || g.strain>0;
    g.looking+=(clamp((ray.x-g.x)*3,-1,1)*(interested?1:.19)-g.looking)*dt*11;
    g.lookY+=(clamp((ray.y-g.y)*3,-1,1)*(interested?1:.16)-g.lookY)*dt*11;
  }
  if(g.state!=='rest') {
    y+=g.role.flight==='bounce'?.125*Math.abs(Math.sin(a*.9)):.044*Math.sin(a);
    z+=.046*Math.cos(a*.8);
  }
  // Dip under the eye-clearance bubble to cross sides on shallow setups.
  const minEye=.515+1.25*g.r;
  if(e.z-.045<minEye && (g.x-e.x)*(x-e.x)<0)
    y=Math.min(y,e.y-Math.sqrt(minEye**2-(e.z-.045)**2)-.09);
  // Flocking and hand awareness are soft accelerations, with a limit on
  // sustained speed. A fleeing ghost is available again after one dodge.
  let ax=0,ay=0,az=0;
  for(const other of s.ghosts) {
    if(!other.live || other===g || other.exit || other.reel) continue;
    const dx=g.x-other.x,dy=g.y-other.y,dz=g.z-other.z;
    const d=Math.sqrt(dx*dx+dy*dy+dz*dz);
    const k=clamp(1-d/(g.r+other.r+.106))*24/Math.max(.01,d);
    ax+=dx*k;ay+=dy*k;az+=dz*k;
  }
  // Untethered visitors learn to duck around an unmoving airflow.
  // A small sweep or a fresh squeeze is enough to surprise them again.
  if(!boss && s.phase==='play' && s.steady>1.7 && ray?.on && !g.strain) {
    const dx=g.x-ray.x,dy=g.y-ray.y,dz=g.z-ray.z;
    const along=dx*ray.dx+dy*ray.dy+dz*ray.dz;
    const across=dx-ray.dx*along,up=dy-ray.dy*along;
    const radius=.29+.2*Math.max(0,along);
    if(along>-.12 && across*across+up*up<radius*radius) {
      ax+=Math.sign(across||g.side)*13;
      ay+=Math.sign(up||1)*4;
    }
  }
  if(g.flee>0) {
    x+=g.side*g.flee*.42; y+=g.flee*.142;
    g.flee=Math.max(0,g.flee-dt*1.8);
  }
  const speed=boss?.71:g.state==='dash'?1.95:g.state==='invite'?.54:g.kind===GOLD?1.14:.91;
  const spring=g.state==='dash'?48:17;
  const drag=Math.exp(-dt*(g.state==='dash'?8:6));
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
    g.x=mix(g.ex,d.x,u);g.y=mix(g.ey,d.y,u)+.124*Math.sin(u*Math.PI);
    g.z=mix(g.ez,d.z+.023,u);
    g.r=mix(size,d.r,u)*(1-smooth((u-.83)/.17));
    return;
  }
  const travel=smooth((t-.44)/(boss?1.23:.91));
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
  if(!g.reel) steer(s,g,dt,ray);
}
