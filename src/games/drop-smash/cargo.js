import { Quaternion, Vector3 } from 'three';
import { limits, surface, clamp, span } from './layout.js';
import { colors } from './palette.js';
import { bottles, profiles } from './bottles.js';

const up=new Vector3(0,1,0), down=new Vector3(), normal=new Vector3(), spin=new Quaternion();
const axis=new Vector3(), inverse=new Quaternion(), offset=new Vector3();
const tau=Math.PI*2;
const slots=Math.max(...Object.values(bottles).map(v=>v.count));
export function pocket() {
  return Array.from({length:slots},()=>({p:new Vector3(),v:new Vector3(),color:0}));
}

// Arrange the actual pieces on the shelf. Local coordinates are in metres.
// They stay with this bottle until its walls separate.
export function pack(b) {
  const g=b.m.glass;
  if (!g?.count) return;
  const dice=g.contents==='die', ball=g.contents==='ball';
  const width=dice ? 2:3;
  const base=profiles[g.shape][0][1]*b.m.r+g.size+.008;
  for(let i=0;i<g.count;i++) {
    const a=b.loadout[i], layer=Math.floor(i/width);
    const phi=i*tau/width+layer*(dice ? .24:Math.PI/3)+.37;
    const radius=dice ? .02:ball ? .029:.0256;
    a.p.set(radius*Math.cos(phi),base+layer*(dice ? .0305:ball ? .043:.037),radius*Math.sin(phi));
    a.v.setScalar(0);
    a.color=colors[(i*5+1)%colors.length];
  }
}

// Interior gravity, moving bed and collisions. Sample the sloping shoulder
// at three heights so pieces can't poke out of the bottle as it tips.
function widthAt(path,y) {
  for(let i=1;i<path.length-2;i++) {
    const [r,h]=path[i];
    if(y<=h) {
      const [prev,lo]=path[i-1];
      return prev+(r-prev)*clamp((y-lo)/(h-lo));
    }
  }
  return 0;
}
export function tumble(b,dt) {
  const {glass:g,r}=b.m, path=profiles[g.shape];
  const size=g.size*(g.contents==='die' ? 1.04:1);
  const low=path[0][1]*r+.007+size;
  const high=(g.contents==='ball' ? .36:.76)*r-size;
  inverse.copy(b.q).invert();
  down.copy(up).add(b.tilt).applyQuaternion(inverse).multiplyScalar(-8);
  for(let i=0;i<g.count;i++) {
    const {p,v}=b.loadout[i];
    v.addScaledVector(down,dt).multiplyScalar(1-dt*8);
    p.addScaledVector(v,dt);
  }
  for(let pass=0;pass<3;pass++) for(let i=0;i<g.count;i++) {
    const {p,v}=b.loadout[i];
    for(let j=i+1;j<g.count;j++) {
      const other=b.loadout[j];
      normal.subVectors(p,other.p);
      const d=normal.length();
      if (d>=size*2 || d<.00001) continue;
      normal.divideScalar(d);
      p.addScaledVector(normal,size-d*.5);
      other.p.addScaledVector(normal,d*.5-size);
      const impulse=(other.v.dot(normal)-v.dot(normal))*.56;
      if(impulse>0) { v.addScaledVector(normal,impulse); other.v.addScaledVector(normal,-impulse); }
    }
    if (p.y<low || p.y>high) { p.y=clamp(p.y,low,high); v.y*=-.12; }
    const y=p.y/r, reach=.75*size/r;
    const max=Math.max(.003,Math.min(widthAt(path,y)*r-size,
      Math.min(widthAt(path,y+reach),widthAt(path,y-reach))*r-.66*size)-.079*r);
    const d=Math.sqrt(p.x*p.x+p.z*p.z);
    if (d>max) {
      p.x*=max/d; p.z*=max/d;
      normal.set(p.x/max,0,p.z/max);
      v.addScaledVector(normal,-1.19*Math.max(0,v.dot(normal)));
    }
  }
}

// Bring the closest cube face down without changing the number showing.
function flatten(q,dt) {
  axis.copy(up).applyQuaternion(inverse.copy(q).invert());
  const x=Math.abs(axis.x),y=Math.abs(axis.y),z=Math.abs(axis.z);
  if (x>y && x>z) normal.set(Math.sign(axis.x),0,0);
  else if(y>z) normal.set(0,Math.sign(axis.y),0);
  else normal.set(0,0,Math.sign(axis.z));
  normal.applyQuaternion(q);
  spin.setFromUnitVectors(normal,up).multiply(q);
  q.slerp(spin,clamp(dt*22));
}

// A separate pool protects the main attraction from spray and glass churn.
export function looseCargo(s,pool,film) {
  const {L,random,play}=s;
  const active=[];
  let nextSound=0;
  function spill(b) {
    const g=b.m.glass;
    for(let i=0;i<g.count;i++) {
      let a=pool.find(v=>!v.active);
      if (!a) a=pool.reduce((x,y)=>(x.sleep-y.sleep || x.age-y.age)>0 ? x:y);
      const c=b.loadout[i], angle=i*2.4+random()*.43;
      offset.copy(c.p).applyQuaternion(b.q);
      a.p.copy(b.p).add(offset);
      a.q.copy(b.q);
      a.v.crossVectors(b.w,offset).multiplyScalar(.49).addScaledVector(b.incoming,.56);
      a.v.x+=Math.cos(angle)*(.39+random()*.56);
      a.v.y=.34+.23*b.strike+random()*.72;
      a.v.z+=Math.sin(angle)*.56;
      a.w.set(random()-.5,random()-.5,random()-.5).multiplyScalar(32).addScaledVector(b.w,.47);
      Object.assign(a,{active:true,type:g.contents,color:c.color,r:g.size,age:0,life:17,
        stair:b.p.x>=0,ground:null,swept:false,ink:0,trackFloor:null,sleep:false,rest:0,hits:0,squash:0});
    }
  }
  function tick(a,dt) {
    const {p,v,w,q,r,type}=a, dice=type==='die', rubber=type==='ball';
    if (a.ground?.id===-2 && (a.sleep || p.y-r<=a.ground.y-s.deckDy+.001)) p.y+=s.deckDy;
    if (a.sleep) return;
    a.squash*=Math.exp(-dt*18);
    v.y-=dt*9.81;
    p.addScaledVector(v,dt);
    const edge=span(L,-p.z)-r;
    const min=a.stair ? r:-edge, max=a.stair ? edge:-r;
    if (p.x<min || p.x>max) {
      p.x=clamp(p.x,min,max); v.x*=-.62;
    }
    const ground=a.ground;
    const near=(ground?.near??limits.near)+(ground ? 0:r);
    if (-p.z<near && (!ground || p.y-r<ground.y+L.rise)) {
      p.z=-near-.0001; v.z=-Math.abs(v.z)*.45;
    }
    if (-p.z>limits.far-r) { p.z=-limits.far+r; v.z=Math.abs(v.z)*.47; }
    const g=surface(L,p.x,-p.z,s.lift);
    a.ground=g;
    if (g && p.y<g.y+r && v.y<=0) {
      const speed=-v.y;
      p.y=g.y+r;
      if (speed>.35) {
        a.hits++;
        if (s.clock>nextSound) {
          play(type,p,clamp(speed*.14,.075,.41),false,g.id);
          nextSound=s.clock+.046;
        }
        if (rubber) a.squash=clamp(speed*.094,0,.32);
        if (dice) w.set(v.z,.5*v.x,-v.x).multiplyScalar(14);
      }
      const bounce=rubber ? .76:dice ? .34:.51;
      v.y=speed*bounce>.24 ? speed*bounce:0;
      const loss=speed>.35 ? (dice ? .67:rubber ? .94:.96):1;
      v.x*=loss; v.z*=loss;
      const viscosity=film.touch(a,g,dt);
      if(g.id>=0 && !dice) {
        // Keep rolling across the short flats even after a head-on collision.
        v.z=Math.min(v.z,-(.49+r*6)*(1-.84*viscosity));
      } else {
        const friction=dice ? 3.8:rubber ? 1.6:.93;
        const k=1-Math.min(1,friction*dt/(Math.sqrt(v.x*v.x+v.z*v.z)+.0001));
        v.x*=k; v.z*=k;
      }
      if (!dice) {
        w.x+=(v.z/r-w.x)*.38; w.z+=(-v.x/r-w.z)*.38; w.y*=.86;
      }
      if (v.lengthSq()<.0025) {
        w.setScalar(0);
        if (dice) flatten(q,dt);
        if ((a.rest+=dt)>.28) { a.sleep=true; v.setScalar(0); }
      } else a.rest=0;
    }
    const rate=w.length();
    if (rate>.01) q.premultiply(spin.setFromAxisAngle(axis.copy(w).divideScalar(rate),rate*dt)).normalize();
  }
  // Let a later throw scatter a settled group. Use the heel and shoulder
  // of long bottles as well as the round proxy for fruit and balloons.
  function knock(a,b) {
    const sum=a.r+b.m.r;
    normal.subVectors(a.p,b.p);
    if (normal.lengthSq()>(b.m.half+a.r)**2) return;
    if(b.m.glass) {
      axis.copy(up).applyQuaternion(b.q);
      const l=b.m.half-b.m.r;
      normal.addScaledVector(axis,-clamp(normal.dot(axis),-l,l));
    }
    const d=normal.length();
    if(d>=sum || d<.00001) return;
    normal.divideScalar(d);
    const closing=b.v.dot(normal)-a.v.dot(normal);
    if (closing<.14) return;
    const mass=a.type==='marble' ? .082:.031;
    const impulse=closing*1.35/(b.mass+mass);
    a.p.addScaledVector(normal,sum-d);
    a.v.addScaledVector(normal,impulse*b.mass);
    b.v.addScaledVector(normal,-impulse*mass);
    a.w.addScaledVector(axis.crossVectors(normal,up),-closing*.6/a.r);
    a.rest=0; a.sleep=false;
    if (s.clock>nextSound) {
      play(a.type,a.p,clamp(closing*.16,.09,.35));
      nextSound=s.clock+.043;
    }
  }

  const moving=[];
  function step(dt) {
    moving.length=0;
    for(const b of s.pool) if(b.mode==='free' && !b.swept && !b.sleep && !b.breaking && b.p.z<=-limits.near)
      moving.push(b);
    active.length=0;
    for(const a of pool) if(a.active && !a.swept) {
      if ((a.age+=dt)>a.life) { a.active=false; continue; }
      for(const b of moving) knock(a,b);
      tick(a,dt);
      for(const b of active) {
        if ((a.sleep && b.sleep) || a.stair!==b.stair) continue;
        const sum=a.r+b.r;
        if (Math.abs(a.p.z-b.p.z)>sum) continue;
        normal.subVectors(a.p,b.p);
        const d=normal.lengthSq();
        if (d>=sum*sum || d<1e-10) continue;
        const len=Math.sqrt(d);
        normal.divideScalar(len);
        a.p.addScaledVector(normal,(sum-len)*.5); b.p.addScaledVector(normal,(len-sum)*.5);
        const j=(b.v.dot(normal)-a.v.dot(normal))*.79;
        if (j>.036) {
          a.v.addScaledVector(normal,j); b.v.addScaledVector(normal,-j);
          a.sleep=b.sleep=false;
          a.rest=b.rest=0;
          if(j>.54 && s.clock>nextSound) { play(a.type,a.p,.19); nextSound=s.clock+.043; }
        }
      }
      active.push(a);
    }
  }
  return {spill,step};
}
