import { Vector3 } from 'three';
import { clamp, far, surface, tread } from './layout.js';

export const capacities={shards:700,drops:360,membranes:10};
const tau=2*Math.PI, yolk=0xffb400;
// What each vessel holds, in millilitres, and how thin it is (0 is paint).
export const contents={jug:[1900,0],'paint-bottle':[700,0],balloon:[560,1],egg:[20,.5],melon:[90,1]};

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

// Droplets, glass grit and torn balloon skin. Ballistic, and never pushes a
// solid body. Paint that lands joins the film.
export function debrisField(s) {
  const {L,random,film}=s;
  const shards=particles(capacities.shards,L),drops=particles(capacities.drops,L);
  const membranes=Array.from({length:capacities.membranes},()=>({active:false,p:new Vector3(),v:new Vector3()}));
  const p=new Vector3(), v=new Vector3();
  let tear=0;
  const between=(a,b)=>a+(b-a)*random();
  // `mark` of a droplet: 0 leaves nothing, 1 to 2 leaves paint this thin.
  function splash(b,E,color,n,radius){
    // Liquid leaves the way the bottle was going, fans out sideways and
    // stays low. Only a few drops jump.
    const [full,runny]=contents[b.type], ml=full*(b.type==='jug'||b.type==='paint-bottle'?b.fill/.78:1);
    const forward=clamp(-b.incoming.z,0,2);
    for(let i=0;i<n;i++){
      const a=random()*tau, u=between(.25,1.25)*(.55+.45*E);
      v.set(Math.cos(a)*u*1.15+.4*b.incoming.x,between(.15,i%5?.9:1.7)*(.6+.4*E),Math.sin(a)*u*.7-forward*between(.2,.75));
      drops.emit(p,v,between(.004,.011)*(i%6?1:1.5),color,2.4,1+runny);
    }
    film.pour(p.x,p.z-.03*forward,ml*.6,color,radius,runny);
    // Tongues of the body shoot ahead and lie across the next edge.
    for(let j=0;j<5;j++){
      const a=between(-1,1), reach=radius*between(.7,1.5);
      film.pour(clamp(p.x+a*reach,L.min+.03,L.max-.03),Math.max(p.z-reach*(1-.5*a*a)*(.4+.6*forward),-far+.05),
        ml*.045,color,radius*between(.18,.34),runny);
    }
    // The rest carries on and lands further down.
    for(let j=1;j<=3;j++){
      const z=p.z-j*tread*between(.7,1.05);
      if(z<-far+.1)break;
      film.pour(clamp(p.x+between(-.16,.16),L.min+.05,L.max-.05),z,ml*.09/j,color,radius*between(.3,.6)/Math.sqrt(j),runny);
    }
  }
  function impact(b,E){
    const {type,color}=b;
    p.set(clamp(b.hit.x,L.min+.02,L.max-.02),b.hit.y+.01,clamp(b.hit.z,-far+.02,-.01));
    p.y=Math.max(p.y,surface(L,-p.z).y+.01);
    const detail=.5+.5*s.budget;
    if(type==='melon'){
      for(let i=0;i<34*detail;i++){
        const a=random()*tau,u=between(.2,1.3);
        v.set(Math.cos(a)*u,between(.3,1.3),Math.sin(a)*u+.4*b.incoming.z);
        drops.emit(p,v,between(.006,.017),i%3?0xe83242:0xfa6456,1.6,i%4?0:2);
      }
      film.pour(p.x,p.z,contents.melon[0],0xe2333f,.13,1);
      return;
    }
    if(type==='balloon'){
      const m=membranes[tear++%membranes.length];
      Object.assign(m,{active:true,age:0,color,r:b.m.r});m.p.copy(b.p);m.v.copy(b.v).multiplyScalar(.25);
      splash(b,E,color,Math.round(56*detail),.2);
      s.play('splash',p,.55,1.15);
      s.spray?.burst(p,color,70,s.clock,.8);
      return;
    }
    if(type==='egg'){
      splash(b,E,yolk,Math.round(9*detail),.05);
      s.play('splash',p,.14,1.7);
    }
    const wet=type==='paint-bottle'||type==='jug';
    if(wet){
      const jug=type==='jug';
      splash(b,E,color,Math.round((jug?74:46)*detail),jug?.24:.17);
      s.play('splash',p,.35+.35*E,jug?.85:1);
      s.spray?.burst(p,color,Math.round((jug?90:60)*detail),s.clock,.7+.3*E);
    }
    // Glass grit skips on down with the pieces and stays until it is washed.
    const thick=type==='mug'||type==='egg', grit=Math.round((type==='egg'?13:thick?16:type==='jug'?42:28)*detail);
    for(let i=0;i<grit;i++){
      const a=random()*tau,u=between(.15,1)*(.6+.4*E)*(type==='egg'?.55:1);
      v.set(Math.cos(a)*u,between(.2,1.5)*(.5+.5*E),Math.sin(a)*u+.6*b.incoming.z);
      shards.emit(p,v,between(.004,.013),thick?color:wet&&i%2?color:0xe2f2f4,1e6,thick?1:0);
    }
  }
  // A whole prop that lands in wet paint throws some of it on.
  function paddle(b,speed){
    const color=film.colorAt(b.hit.x,b.hit.z);
    if(color===null)return;
    p.copy(b.hit);p.y+=.008;
    for(let i=0;i<6;i++){
      v.set(between(-.6,.6)+.3*b.v.x,between(.2,.55)*speed,b.v.z*between(.5,1.1));
      drops.emit(p,v,between(.003,.008),color,1.6,1.3);
    }
    s.play('splash',p,clamp(.09*speed,.04,.2),1.45);
  }
  // Clean water jumping off a step as the rinse goes by.
  function rinse(d){
    const g=surface(L,d);
    for(let i=0;i<9;i++){
      p.set(between(L.min,L.max),g.y+.02,-d);v.set(between(-.4,.4),between(.4,1.3),between(-1.3,-.3));
      drops.emit(p,v,between(.003,.008),i%3?0xbfeaff:0xffffff,1.2);
    }
  }
  function sweep(d){
    const {pos,life}=shards;
    for(let i=0;i<life.length;i++)if(life[i]>1&&-pos[3*i+2]<d)life[i]=.35*random();
  }
  function move(batch,dt){
    const {pos,vel,life,stamp,color,rad}=batch;
    for(let i=0;i<life.length;i++)if(life[i]>0){
      life[i]-=dt;
      const k=i*3, r=rad[i];
      if(batch===shards&&stamp[i]<0)continue;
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
        if(stamp[i])film.pour(x,z,(r/.008)**3*1.5,color[i],r*1.9,stamp[i]-1);
        life[i]=0;
        continue;
      }
      vel[k+1]=Math.abs(vel[k+1])*.28;vel[k]*=.6;vel[k+2]*=.6;
      if(vel[k]**2+vel[k+1]**2+vel[k+2]**2<.006)stamp[i]=stamp[i]?-1:-2;
    }
  }
  function update(dt){
    move(shards,dt);move(drops,dt);
    for(const a of membranes)if(a.active){
      if((a.age+=dt)>.29){a.active=false;continue;}
      a.v.y-=9.81*dt;a.p.addScaledVector(a.v,dt);
      a.p.y=Math.max((surface(L,-a.p.z)?.y??-9)+.78*a.r*(1-(a.age/.29)**2),a.p.y);
    }
  }
  function clear(){
    for(const a of membranes)a.active=false;
    drops.life.fill(0);shards.life.fill(0);s.spray?.clear();
  }
  return {shards,drops,membranes,impact,paddle,rinse,sweep,update,clear};
}
