import { smooth } from './math.js';
import { cellAt } from './soup.js';

// Only the puppets leave the surface. Keep the rules' centres in glass XZ.
export function puppetPose(s,w,m,eye) {
  const g=s.grid,t=s.elapsed,a=4*t+w.kind*2.4;
  const corner=w.state==='corner',flop=w.state==='flop';
  const demo=!w.kind && s.phase==='attract'?smooth((Math.sin(1.36*t-2)+.3)*2):0;
  const show=Math.max(demo,w.rise);
  const lift=flop?.084+.108*Math.abs(Math.sin(11*t)):
    .115+.012*Math.sin(a)+.151*w.rise+demo*Math.max(.25,eye.y-g.y-.4);
  const r=(w.kind===1?.108:.097)*(1-w.dive)*(1+.12*show);
  m.visible=r>.002;
  m.scale.setScalar(r);
  m.position.set(w.x,g.y+lift,w.z);
  // Face the row of friends towards the viewer. Their feet still huddle
  // at the real catch point. Never lean a head beyond the safe mask.
  if(corner && w.rise>.01) {
    let rank=0,count=0,x=w.x,z=w.z;
    for(const f of s.ghosts) if(hug(s,w,f)) {
      count++;rank+=f.kind<w.kind?1:0;x+=f.x;z+=f.z;
    }
    if(count) {
      x/=count+1;z/=count+1;
      const yaw=Math.atan2(eye.x-x,eye.z-z);
      const spread=(rank-count*.5)*.2;
      const X=x+spread*Math.cos(yaw),Z=z-spread*Math.sin(yaw);
      for(let u=w.rise;u>.05;u-=.1) {
        const px=w.x+(X-w.x)*u,pz=w.z+(Z-w.z)*u;
        if(!g.floor[cellAt(g,px,pz)]) continue;
        m.position.x=px;m.position.z=pz;break;
      }
      m.position.y+=w.rise*(rank%2?.11:.012);
    }
  }
  if(demo) m.position.y=Math.min(m.position.y,eye.y-.44);
  const tilt=Math.atan2(eye.y-m.position.y,Math.max(.05,Math.hypot(eye.x-w.x,eye.z-w.z)));
  m.rotation.set(-tilt*.92,Math.atan2(eye.x-w.x,eye.z-w.z)+
    (corner?.32*Math.sin(a*3):.12*Math.sin(a)),
    flop?1.18+.5*Math.sin(t*22):corner?.14*Math.sin(41*t+w.kind):.09*Math.cos(a)-.18*w.vx,'YXZ');
  return demo;
}

export function hug(s,w,other) {
  if(!other.live || other===w || w.state!=='corner' || other.state!=='corner') return false;
  const g=s.grid,id=g.pool[cellAt(g,w.x,w.z)];
  return id && id===g.pool[cellAt(g,other.x,other.z)] && Math.hypot(w.x-other.x,w.z-other.z)<.48;
}

// Keep a fixed launch point even if the player immediately moves their
// hand. Project away from the current head on every frame, including wave.
export function home(p,w,s,door,eye) {
  const t=s.time-.19*w.kind,u=smooth(t/1.48),arc=Math.sin(Math.PI*u);
  const wave=smooth((t-1.69)/.65);
  p.x=s.launch.x*(1-u)+door.x*u+(w.kind-1)*(.28*arc+.137*u)*(1-wave);
  p.y=s.launch.y*(1-u)+door.y*u+.42*arc+.037*Math.sin(12*t)*u;
  p.z=s.launch.z*(1-u)+door.z*u+.27*u*(1-wave);
  const dx=p.x-eye.x,dy=p.y-eye.y,dz=p.z-eye.z,d=Math.hypot(dx,dy,dz);
  if(d<.43) {
    if(d<.0001) p.y=eye.y-.43;
    else {
      p.x=eye.x+.43*dx/d;p.y=eye.y+.43*dy/d;p.z=eye.z+.43*dz/d;
    }
  }
  return t<0?0:(.34+.66*smooth(t/.34))*(1-wave);
}
