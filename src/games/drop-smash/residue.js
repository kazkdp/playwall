import { Vector3 } from 'three';
import { clamp, span, surface } from './layout.js';

// Reserve most of the film for substantial spills. Hundreds of droplets
// from a single tray must never wipe out an earlier bucket of paint.
export const filmCount=144;
const pools=88;
export const trailCount=288;

// Blend pigment in optical density, with a little diffuse scattering to
// retain colour in mixtures of two deeply saturated paints.
function pigment(a,b,t) {
  if(a===b) return a;
  let result=0;
  for(let shift=0;shift<=16;shift+=8) {
    const c=(a>>shift)&255, d=(b>>shift)&255;
    const mixed=(c+24)**(1-t)*(d+24)**t-24;
    result|=Math.round(mixed*.76+(c+(d-c)*t)*.24)<<shift;
  }
  return result;
}

function bounds(a,L) {
  const {p,ground:g}=a;
  a.across=Math.max(.002,Math.min(Math.abs(p.x),span(L,-p.z)-Math.abs(p.x)));
  a.far=Math.max(.002,Math.min(-p.z-g.near,g.far+p.z));
}
export function residue(s) {
  const {L}=s;
  const marks=Array.from({length:filmCount},()=>({active:false,p:new Vector3()}));
  const trails=Array.from({length:trailCount},()=>({active:false,p:new Vector3()}));
  const layers=Array.from({length:L.steps.length+2},()=>[]);
  let wet=0, dot=0, trail=0;

  function deposit(x,z,g,type,color,r,life,seed,flowing=false) {
    if(!g) return;
    const large=r>=.064;
    const water=type==='water', sticky=type==='honey';
    if(large && (type==='dye' || water)) {
      for(let i=0;i<pools;i++) {
        const prior=marks[i];
        if(!prior.active || prior.ground!==g || prior.type!==type || prior.swept) continue;
        const dx=x-prior.p.x, dz=z-prior.p.z;
        const distance=Math.hypot(dx,dz);
        if(distance>(prior.r+r)*.75) continue;
        const fraction=r*r/(r*r+prior.r*prior.r);
        if(!water) {
          const mixed=pigment(prior.color,color,fraction);
          prior.color=color=mixed;
        }
        // On flat ground, combine contacting pools by area. A fresh
        // arrival sends another ring out from the combined surface.
        if(g.id<0 && distance<Math.max(r,prior.r)*.83) {
          prior.p.x+=dx*fraction;
          prior.p.z+=dz*fraction;
          prior.r=Math.min(.52,Math.hypot(prior.r,r));
          prior.life=Math.max(life,prior.life-prior.age);
          prior.age=0; prior.pooled=true;
          bounds(prior,L);
          return prior;
        }
      }
    }
    const index=large ? wet++%pools : pools+(dot++%(filmCount-pools));
    const a=marks[index];
    const reaches=g.id>=0 && large && (flowing || r>g.far+z);
    a.p.set(x,g.y+.0018+.00023*(index%9),z);
    Object.assign(a,{active:true,type,color,r,life,seed,age:0,ground:g,
      flowing,pooled:false,swept:false,
      delay:reaches ? (sticky?.67:water?.065:.28)+Math.max(0,g.far+z)*(water?.39:1.25) : Infinity,
      duration:Math.sqrt(2*L.rise/9.81)*(water?1:sticky?4.8:2.1),
      flow:0,feed:0,passed:false});
    bounds(a,L);
    return a;
  }

  function advance(a,dt) {
    const {p,ground:g,type,r}=a;
    if((a.age+=dt)>a.life) { a.active=false; return; }
    if(g.id===-2) p.y+=s.deckDy;
    if(a.age<=a.delay) return;
    const time=(a.age-a.delay)/a.duration;
    a.flow=clamp(time*time);
    a.feed=clamp((4.6-time)*.47);
    if(time<1 || a.passed) return;
    a.passed=true;
    const next=surface(L,p.x,g.far+.045,s.lift);
    if(!next || next===g) return;
    const water=type==='water', landing=next.id===-1;
    // A sheet crossing the tread narrows as it leaves some water behind.
    // Thick materials lose much more to each surface and eventually stop.
    const radius=water ? Math.max(.092,r*.91) : r*(type==='honey'?.34:.57);
    const depth=landing ? Math.min(.33,radius*1.27) : L.tread*.5;
    deposit(p.x,-g.far-depth,next,type,a.color,landing?radius*1.6:radius,
      a.life-a.age,a.seed+1.31,water);
    if(water && (landing || !a.flowing))
      s.play(landing?'pool':'run',p,landing?.31:.22,false,next.id);
  }

  // Only compare against substantial wet patches on the same surface.
  // Coating is spent by distance travelled, even on a dry tread.
  function touch(b,g,dt) {
    const {p,v}=b, films=layers[g.id+2];
    if(!films.length && !b.ink) return 0;
    let viscosity=0;
    for(const a of films) {
      if(!a.active || a.swept || a.ground!==g) continue;
      const dx=p.x-a.p.x, dz=p.z-a.p.z;
      if(Math.abs(dx)>a.r || Math.abs(dz)>a.r) continue;
      const u=dx/Math.min(a.r,a.across), w=dz/Math.min(a.r,a.far*1.17);
      if(u*u+w*w>1) continue;
      if(a.type==='dye') {
        if(b.ink && b.paint!==a.color) a.color=pigment(a.color,b.paint,.065);
        b.paint=a.color; b.ink=1;
        viscosity=Math.max(viscosity,.13);
      } else if(a.type==='honey' || a.type==='jelly') viscosity=a.type==='honey'?1:Math.max(.63,viscosity);
      else if(a.type==='water') b.ink=0;
    }
    if(viscosity) {
      const drag=Math.exp(-dt*viscosity*9);
      v.x*=drag; v.z*=drag; v.y*=1-.52*viscosity;
      b.w.multiplyScalar(drag);
      if(b.rolling) b.rate*=drag;
    }
    if(!b.ink) return viscosity;
    const dx=p.x-(b.trackX??p.x), dz=p.z-(b.trackZ??p.z);
    if(b.trackFloor!==g || dx*dx+dz*dz>.13**2) {
      b.trackFloor=g; b.trackX=p.x; b.trackZ=p.z;
    } else if(dx*dx+dz*dz>.03**2) {
      const a=trails[trail++%trailCount], distance=Math.hypot(dx,dz);
      a.p.set(p.x-dx*.5,g.y+.0046+.00013*(trail%5),p.z-dz*.5);
      Object.assign(a,{active:true,age:0,life:27,color:b.paint,ground:g,swept:false,
        dx,dz,length:distance,width:(b.m?.r??b.r)*(.18+.49*b.ink),opacity:b.ink});
      b.trackX=p.x; b.trackZ=p.z;
      b.ink=Math.max(0,b.ink-distance*1.33);
    }
    return viscosity;
  }

  function step(dt) {
    for(const list of layers) list.length=0;
    for(const a of marks) if(a.active && !a.swept) {
      advance(a,dt);
      if(a.active && a.r>=.064 && a.age>.045) layers[a.ground.id+2].push(a);
    }
    for(const a of trails) if(a.active) {
      if((a.age+=dt)>a.life) a.active=false;
      if(a.ground.id===-2) a.p.y+=s.deckDy;
    }
  }
  return {marks,trails,deposit,step,touch};
}
