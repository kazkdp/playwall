import { tempo } from './score.js';
import { clamp, mix, smooth } from './math.js';
import { clearance } from './flight.js';

// Each part of the fight ends at a permanent grip release. Entourages
// grant bonus catches, and can be bypassed by keeping the monarch in aim.
const entourages={
  bat:[7,3,9],cat:[11,11],feast:[1,6,10],twin:[3],clock:[4,8],
};
export function entrance(s,king,spawn) {
  const entourage=entourages[king.role.costume];
  if(!entourage) return;
  for(let i=0;i<entourage.length;i++){
    const helper=spawn(s,entourage[i],1+i);
    if(!helper) break;
    helper.page=i+1;
    helper.state='page';
    helper.dwell=Infinity;
  }
}

// Animate escorts directly in the same bounded space as ordinary ghosts.
// Pulling one breaks its formation. The shared spring still owns its catch.
export function march(s,g,dt) {
  const king=s.ghosts.at(-1);
  const type=king.role.costume;
  const beat=s.time*tempo(s)/60;
  const a=g.page*2.094+beat*1.34;
  const f=s.field;
  let x=king.x,y=king.y,z=king.z+.043;
  if(type==='feast'){
    const u=1-smooth((s.time-1.22-g.page*1.31)/1.33);
    x+=.43*u*Math.sin(a);y+=.28*u*Math.cos(a);z+=.117*u;
    if(!g.strain) {
      g.r*=u;
      if(u<.02) {king.meals++;g.live=false;return;}
    }
  } else if(type==='twin'){
    const distance=.29+.14*Math.sin(2.67*beat);
    x-=Math.sign(king.tx)*distance;
    y+=.16*Math.cos(beat*2.67);z-=.062;
    g.r*=1.64;
  } else if(type==='cat'){
    x+=(g.page===1?1:-1)*(.229+.06*Math.sin(a));
    y+=.13*Math.sin(beat*2.54);z+=.114;
  } else {
    const angle=type==='clock'?g.page*Math.PI+Math.floor(beat)*.72+.72*smooth((beat%1)*3):a;
    x+=.37*Math.sin(angle);y+=.243*Math.cos(angle);
  }
  const follow=(1-Math.exp(-dt*6))*(1-g.tension);
  g.x=mix(g.x,x,follow);g.y=mix(g.y,y,follow);g.z=mix(g.z,z,follow);
  clearance(f,g,g);
}

export function releaseGrip(s,g) {
  if(g.role.costume==='phantom'){
    g.warp=.001;g.ex=g.x;g.ey=g.y;g.ez=g.z;
    g.door=g.tx>0?2:1;
  }
}

export function teleport(s,g,dt) {
  g.warp+=dt*.81;
  const d=s.doors[g.door], u=smooth(g.warp*2), v=smooth(g.warp*2-1);
  g.x=mix(mix(g.ex,d.x,u),g.tx,v);
  g.y=mix(mix(g.ey,d.y,u),g.ty,v);
  g.z=mix(mix(g.ez,d.z+.057,u),g.tz,v);
  g.r=mix(g.role.radius*s.field.size,d.r,Math.min(u,1-v));
  if(g.z>.045) clearance(s.field,g,g);
  g.tension*=Math.exp(-dt*18);g.spring=0;
  if(g.warp>=1) {g.warp=0;g.vx=g.vy=g.vz=0;}
}

export function resistance(s,g) {
  const type=g.role.costume;
  if(type==='horn' || type==='phantom') return 1;
  const beat=s.time*tempo(s)/60;
  if(type==='bat') return 1+.45*Math.cos(beat*Math.PI*2);
  if(type==='clock') return Math.floor(beat)%3===2?1.56:.76;
  if(type==='feast') return 1/(1+.146*g.meals);
  let count=0;
  for(const p of s.ghosts) if(p.live && p.page && !p.exit) count++;
  if(type==='cat') return 1-clamp(count*.153,0,.31);
  if(type==='twin') return count?.74:1.34;
  return 1;
}
