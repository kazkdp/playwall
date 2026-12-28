import { Vector3 } from 'three';
import { clamp, count as steps, far, surface, tread } from './layout.js';

export const capacities={shards:420,drops:300,foam:260,membranes:8,marks:140,flows:40};
export const liquidKind={paint:0,water:1,cola:2};
const waterTint=0x94dcf6, foamTint=0xffedcf, tau=2*Math.PI;
// Seconds a puddle stays wet, and how long it takes to dry away.
export const dry={paint:26,water:9,fade:3};
export const lift=slot=>.003+(slot%40)*.00018;

function particles(n,L) {
  const pos=new Float32Array(n*3),vel=new Float32Array(n*3),rad=new Float32Array(n);
  const color=new Uint32Array(n),life=new Float32Array(n),stamp=new Float32Array(n);
  let cursor=0;
  return {pos,vel,rad,color,life,stamp,emit(p,v,r,c,duration,mark=0){
    const i=cursor++%n, k=3*i;
    pos[k]=clamp(p.x,L.min+r,L.max-r);pos[k+1]=p.y;pos[k+2]=clamp(p.z,-far+r,-r);
    v.toArray(vel,k);
    rad[i]=r;color[i]=c;life[i]=duration;stamp[i]=mark;
  }};
}
const list=n=>Array.from({length:n},(_,slot)=>({slot,active:false,p:new Vector3(),v:new Vector3()}));

// Everything soft or tiny: droplets, puddles, runs down the risers, foam and
// glass grit. It is ballistic and never pushes a solid body.
export function debrisField(s) {
  const {L,random}=s;
  const shards=particles(capacities.shards,L),drops=particles(capacities.drops,L),foam=particles(capacities.foam,L);
  const marks=list(capacities.marks),flows=list(capacities.flows),membranes=list(capacities.membranes);
  const p=new Vector3(), v=new Vector3(), axis=new Vector3();
  let mark=0,flow=0,tear=0,froth=0;
  const between=(a,b)=>a+(b-a)*random();
  function paint(a,x,z,g,c,r,kind){
    a.p.set(x,g.y+lift(a.slot),z);
    a.g=g;a.color=c;a.kind=kind;
    a.r=r;a.rz=g.id<steps?Math.min(r,.49*tread):r;
    a.birth=s.clock;a.age=0;a.active=a.dirty=true;a.seed=random()*6;a.wet=0;
  }
  const mix=(a,b,t,shift)=>Math.round(((a>>shift)&255)*(1-t)+((b>>shift)&255)*t)<<shift;
  // Leave a puddle, or feed the one already there. A tread holds a shallow
  // film before it runs over the edge.
  function puddle(x,z,color,r,kind,amount){
    const g=surface(L,-z);
    if(!g)return;
    for(const m of marks)if(m.active&&!m.fading&&m.g===g&&m.kind===kind&&((m.p.x-x)/m.r)**2+((m.p.z-z)/m.rz)**2<.4){
      const t=clamp(amount/(m.wet+amount),0,.6);
      m.color=mix(m.color,color,t,16)|mix(m.color,color,t,8)|mix(m.color,color,t,0);
      m.r=Math.min(.24,Math.hypot(m.r,r*.6));m.rz=g.id<steps?Math.min(m.r,.49*tread):m.r;
      m.wet+=amount;m.age=0;m.dirty=true;spillOver(m,x,z);
      return;
    }
    const m=marks[mark++%marks.length];
    paint(m,x,z,g,color,r,kind);m.fading=false;m.wet=amount;spillOver(m,x,z);
  }
  function spillOver(m,x,z){
    const excess=m.wet-.2;
    if(m.g.id>=steps||excess<=.03)return;
    m.wet=.2;
    const f=flows[flow++%flows.length], width=.009+.011*Math.min(1,excess*2);
    paint(f,clamp(x+between(-.5,.5)*m.r,L.min+.03,L.max-.03),z,m.g,m.color,width,m.kind);
    f.tail=0;f.wet=excess;
    f.speed=[.34,.8,.6][m.kind];f.hang=[.3,.12,.18][m.kind];
  }
  function splash(b,E,kind,color,n,big){
    // Liquid leaves the way the bottle was going, fans out sideways and
    // stays low. Only a few drops jump.
    const forward=clamp(-b.incoming.z,0,2);
    for(let i=0;i<n;i++){
      const a=random()*tau, u=between(.25,1.25)*(.55+.45*E);
      v.set(Math.cos(a)*u*1.15+.4*b.incoming.x,between(.15,i%5?.9:1.7)*(.6+.4*E),Math.sin(a)*u*.7-forward*between(.2,.75));
      const r=between(.004,.011)*(i%6?1:1.5);
      drops.emit(p,v,kind===liquidKind.water?r*.8:r,color,2.4,i%3?0:kind+1);
    }
    puddle(p.x,p.z,color,big,kind,.55*b.fill+.1);
    // The body of the liquid carries on and lands on the next steps down.
    for(let j=1;j<=3;j++){
      const z=p.z-j*tread*between(.75,1.05);
      if(z<-far+.1)break;
      puddle(clamp(p.x+between(-.13,.13),L.min+.06,L.max-.06),z,color,big*between(.35,.75)/Math.sqrt(j),kind,.24/j);
    }
  }
  function impact(b,E){
    const {type,color}=b;
    p.set(clamp(b.hit.x,L.min+.02,L.max-.02),b.hit.y+.01,clamp(b.hit.z,-far+.02,-.01));
    const g=surface(L,-p.z);
    p.y=Math.max(p.y,g.y+.01);
    const detail=.5+.5*s.budget;
    if(type==='melon'){
      for(let i=0;i<34*detail;i++){
        const a=random()*tau,u=between(.2,1.3);
        v.set(Math.cos(a)*u,between(.3,1.3),Math.sin(a)*u+.4*b.incoming.z);
        drops.emit(p,v,between(.006,.017),i%3?0xe83242:0xfa6456,1.6,i%4?0:1);
      }
      puddle(p.x,p.z,0xe2333f,.13,liquidKind.paint,.15);
      return;
    }
    if(type==='balloon'){
      const m=membranes[tear++%membranes.length];
      paint(m,p.x,p.z,g,color,b.m.r,0);m.p.copy(b.p);m.v.copy(b.v).multiplyScalar(.25);
      splash(b,E,liquidKind.water,waterTint,Math.round(46*detail),.21);
      s.play('splash',p,.55,1.15);
      s.spray?.burst(p,waterTint,50,s.clock,.75);
      return;
    }
    const wet=type==='paint-bottle'||type==='jug';
    if(wet){
      const jug=type==='jug';
      splash(b,E,liquidKind.paint,color,Math.round((jug?74:46)*detail),jug?.23:.18);
      s.play('splash',p,.35+.35*E,jug?.85:1);
      s.spray?.burst(p,color,Math.round((jug?90:60)*detail),s.clock,.7+.3*E);
    }
    // Glass grit skips on down with the pieces.
    const grit=Math.round((type==='mug'?16:type==='jug'?48:34)*detail);
    for(let i=0;i<grit;i++){
      const a=random()*tau,u=between(.15,1)*(.6+.4*E);
      v.set(Math.cos(a)*u,between(.2,1.5)*(.5+.5*E),Math.sin(a)*u+.6*b.incoming.z);
      shards.emit(p,v,between(.004,.013),type==='mug'?color:wet&&i%2?color:0xe2f2f4,between(4,9),type==='mug'?1:0);
    }
  }
  // An open plastic bottle foams at the neck while it tumbles.
  function fizz(b){
    froth+=.75*s.budget;
    if(froth<1)return;
    froth-=1;
    axis.set(0,1,0).applyQuaternion(b.q);
    p.copy(b.p).addScaledVector(axis,b.m.half);
    const u=clamp(b.fizz/2.4);
    v.copy(axis).multiplyScalar(.35+1.5*u);
    v.x+=between(-.3,.3);v.y+=between(0,.5);v.z+=between(-.3,.3);
    foam.emit(p,v,between(.007,.016),random()<.25?0xb9824d:foamTint,between(.35,.8),random()<.14?3:0);
  }
  function move(batch,dt){
    const {pos,vel,life,stamp,color,rad}=batch;
    for(let i=0;i<life.length;i++)if(life[i]>0){
      life[i]-=dt;
      const k=i*3, r=rad[i];
      if(batch===shards&&stamp[i]<0)continue;
      if(batch===foam){const drag=1-2.6*dt;vel[k]*=drag;vel[k+1]*=drag;vel[k+2]*=drag;}
      vel[k+1]-=dt*9.81;
      const old=surface(L,-pos[k+2]);
      const tx=pos[k]+vel[k]*dt,tz=pos[k+2]+vel[k+2]*dt;
      const x=pos[k]=clamp(tx,L.min+r,L.max-r);
      let z=clamp(tz,-far+r,-r);
      const y=pos[k+1]+=vel[k+1]*dt;
      if(tx!==x)vel[k]*=-.4;
      let g=surface(L,-z);
      if(tz!==z||g.y>old.y&&y<g.y){z=tz!==z?z:-old.near-.002;vel[k+2]*=-.35;g=surface(L,-z);}
      pos[k+2]=z;
      if(y>=g.y+.004)continue;
      pos[k+1]=g.y+.005;
      if(batch!==shards){
        if(stamp[i])puddle(x,z,stamp[i]===3?foamTint:color[i],between(.016,.042),stamp[i]-1,.02);
        life[i]=0;
        continue;
      }
      vel[k+1]=Math.abs(vel[k+1])*.28;vel[k]*=.6;vel[k+2]*=.6;
      if(vel[k]**2+vel[k+1]**2+vel[k+2]**2<.006)stamp[i]=stamp[i]?-1:-2;
    }
  }
  function update(dt){
    move(shards,dt);move(drops,dt);move(foam,dt);
    for(const a of membranes)if(a.active){
      if((a.age+=dt)>.29){a.active=false;continue;}
      a.v.y-=9.81*dt;a.p.addScaledVector(a.v,dt);
      a.p.y=Math.max((surface(L,-a.p.z)?.y??-9)+.78*a.r*(1-(a.age/.29)**2),a.p.y);
    }
    for(const a of flows)if(a.active){
      a.age+=dt;
      // Cross the wet tread, then its vertical face. Carry excess time on.
      if(a.g.id>=steps){if(a.age>=.2)a.active=false;continue;}
      const travel=(a.g.far+a.p.z)/a.speed;
      if(a.age>=travel+a.hang){
        a.age-=travel+a.hang;
        a.tail=a.g.far+a.p.z;a.p.z=-a.g.far;
        a.g=L.steps[a.g.id+1]??L.landing;
        a.p.y=a.g.y+lift(a.slot);
        if(a.wet>.12)s.play('drip',a.p,.12,a.kind?1.17:.83);
        puddle(a.p.x,a.p.z-.024,a.color,a.r*2.6,a.kind,.03);
        a.wet-=.09;
        if(a.wet<=0)a.active=false;
      }
    }
    for(const a of marks)if(a.active){
      a.age+=dt;
      if(!a.fading&&a.age>(a.kind?dry.water:dry.paint)){a.fading=true;a.end=s.clock+dry.fade;a.dirty=true;}
      else if(a.fading&&s.clock>=a.end){a.active=false;a.dirty=true;}
    }
  }
  function clear(){
    for(const a of marks){a.active=false;a.dirty=true;}
    for(const l of [flows,membranes])for(const a of l)a.active=false;
    mark=0;drops.life.fill(0);foam.life.fill(0);shards.life.fill(0);s.spray?.clear();
  }
  return {shards,drops,foam,marks,flows,membranes,impact,fizz,puddle,update,clear};
}
