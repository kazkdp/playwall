import { newSoup, newSwimmer, cellX, cellZ, nearestCell, pools, swim, leak, gulp, slurp } from './soup.js';
import { aim, finish, queue, reel } from './suction.js';
import { clamp } from './math.js';
import { CELL } from './floor.js';

// Walking order alone spreads as a diamond. Allow diagonal steps until it
// settles into a round puddle, with a slightly ragged front.
function round(g,q,n) {
  const {arrival:a,floor,nx}=g;
  for(let pass=0;pass<12;pass++) for(let i=0;i<n;i++) {
    const k=q[pass%2?n-1-i:i],col=k%nx;
    for(let dz=-1;dz<=1;dz++) for(let dx=-1;dx<=1;dx++) {
      if(col+dx<0 || col+dx>=nx || !floor[k+dx+dz*nx]) continue;
      a[k]=Math.min(a[k],a[k+dx+dz*nx]+Math.hypot(dx,dz));
    }
  }
  for(let i=0;i<n;i++) a[q[i]]=Math.max(1,a[q[i]]+.9*Math.sin(cellX(g,q[i])*9)+.8*Math.sin(cellZ(g,q[i])*11));
}

function flood(s) {
  const g=s.grid=newSoup(s.floor());
  s.lastPop=s.kick=s.jam=s.inside=0;s.draining=false;
  s.phase='attract';s.time=s.fill=s.flow=s.caught=0;
  s.label=s.pull=s.straw=s.tail=s.pulse=0;s.armed=false;
  const start=nearestCell(g,0,0,g.floor);
  if(start<0) {
    for(const w of s.ghosts) Object.assign(w,newSwimmer(0,0),{live:false,reel:0,vx:0,vz:0,dive:0});
    return;
  } // No place to play. Never put a visitor on furniture.
  g.source=start;
  // Spread from the doorstep around obstacles in walking order.
  const q=g.stack;
  q[0]=start;g.arrival[start]=1;
  let n=1;
  function visit(k,d) {
    if(g.floor[k] && !g.arrival[k]) {g.arrival[k]=d;q[n++]=k;}
  }
  for(let i=0;i<n;i++) {
    const k=q[i],d=g.arrival[k]+1;
    if(k%g.nx) visit(k-1,d);
    if(k%g.nx<g.nx-1) visit(k+1,d);
    visit(k-g.nx,d);visit(k+g.nx,d);
  }
  round(g,q,n);
  let end=1;
  for(let i=0;i<n;i++) end=Math.max(end,g.arrival[q[i]]);
  for(let i=0;i<n;i++) g.arrival[q[i]]=.42+2.36*g.arrival[q[i]]/end;
  for(const w of s.ghosts) {
    const k=nearestCell(g,g.x0+g.nx*CELL*(.25+.25*w.kind),g.z0+g.nz*CELL*(.3+.4*s.random()),g.floor);
    Object.assign(w,newSwimmer(cellX(g,k),cellZ(g,k)),{live:false,spawn:g.arrival[k]+.15,vx:0,vz:0,dive:0,rise:0,laugh:0,reel:0});
  }
}

export function newRound(floor,random=Math.random) {
  const s={floor,random,launch:{x:0,y:0,z:0},ghosts:[{kind:0},{kind:1},{kind:2}],batch:[],elapsed:0,
    spot:{dx:0,dz:-1,x:0,z:0},jam:0,kick:0,flow:0};
  flood(s);
  return s;
}

export function step(s,dt,ray,event) {
  const g=s.grid;
  if(!ray) {
    // A hand out of sight holds the hunt and any gulp under way. The soup
    // itself keeps moving, and floods and flights home carry on.
    s.armed=false;s.flow=0;
    if(s.ghosts.some(w=>w.reel)) return;
    if(s.phase==='play') {s.elapsed+=dt;return;}
  } else aim(s.spot,ray,g.y);
  s.elapsed+=dt;s.time+=dt;
  if(!g.area) {if(s.time>3) flood(s);return;}
  const spot=ray?.on?s.spot:null;
  if(ray && s.phase!=='home') {s.launch.x=ray.x;s.launch.y=ray.y;s.launch.z=ray.z;}
  s.flow=0;
  reel(s,dt,event);
  if(s.phase==='home') {
    s.fill=1-clamp(s.time/.65);
    s.inside=3-Math.min(3,Math.ceil(s.time/.19));
    if(s.time>=3) flood(s);
    return;
  }
  if(s.phase==='gulped') {
    finish(s,dt);
    if(s.time>=2.5) {
      s.phase='home';s.time=0;s.kick=1;
      event?.('burp');
    }
    return;
  }
  if(s.phase==='attract') {
    if(s.time<3.1) {
      for(let k=0;k<g.soup.length;k++) if(g.floor[k]) {
        const age=s.time-g.arrival[k];
        if(age>0 && age<.2+dt) g.soup[k]+=clamp(age/.2)-clamp((age-dt)/.2);
      }
      for(const w of s.ghosts) if(s.time>=w.spawn) w.live=true;
    }
    if(s.time>=3 && s.armed && ray?.on) {s.phase='play';s.time=0;}
    s.armed=!!ray && !ray.pressed;
  }
  s.flow=slurp(g,spot,dt,s.elapsed)/Math.max(.001,dt);
  if((s.label-=dt)<=0) {
    s.label+=.1;pools(g);
    s.fill=s.phase==='attract' && s.time<3?0:clamp(1-g.wetArea/g.area);
  }
  for(const w of s.ghosts) {
    if(!w.live) continue;
    w.splash=Math.max(0,w.splash-dt);
    const x=w.x,z=w.z;
    if(s.phase==='play') leak(g,w,s.ghosts,dt,s.time,s.random);
    const caught=swim(g,w,s.ghosts,spot,dt,s.random);
    w.dive+=((w.state==='dive'?1:0)-w.dive)*(1-Math.exp(-dt*18));
    w.rise+=((w.state==='corner'?1:0)-w.rise)*(1-Math.exp(-dt*14));
    if(w.splash===.45 && s.elapsed>w.laugh) {
      w.laugh=s.elapsed+2.6;event?.('laugh',w);
    }
    w.vx=(w.x-x)/Math.max(dt,.001);w.vz=(w.z-z)/Math.max(dt,.001);
    if(s.phase==='attract') w.hold=0;
    else if(caught) {
      gulp(g,w,s.ghosts,s.batch);
      queue(s);
      s.caught+=s.batch.length;
      if(s.caught===3) {s.phase='gulped';s.time=0;}
    }
  }
}
