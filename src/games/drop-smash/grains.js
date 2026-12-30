import { Vector3 } from 'three';
import { clamp, count as steps, far, near, surface } from './layout.js';
import { current } from './swirl.js';
import { pack } from './packing.js';

// Loose fillings: many equal things with their own cheap solver.
// Real 16 mm marbles vanish on a headset, so these are 30 mm, with the same
// size inside the jar and out of it.
export const marble={
  name:'marble',limit:720,most:230,r:.015,gap:.0148,flat:1,step:1/180,sound:'marble',loud:.13,
  bounce:[.42,.16],scrape:.11,roll:.12,top:1.7,carry:.9,scatter:.35,every:.012,jar:'rattle',
  colors:[0xff2f6e,0x1c86ee,0x2fd06b,0xffcf12,0xff7a14,0x9a4bff],
};
// Button-shaped sweets. They land dull, tumble a little and lie down flat.
export const sweet={
  name:'sweet',limit:1080,most:290,r:.0115,gap:.0104,flat:.6,step:1/120,sound:'candy',loud:.12,
  bounce:[.2,.2],scrape:.3,roll:1.1,top:1.5,carry:.9,scatter:.5,every:.012,jar:'shake',
  colors:[0xff1f3d,0xffd400,0x24b83a,0xff7a00,0x8a35e8,0xff4fae,0x19b7ee],
};
// A few big rubber balls. They keep most of every bounce, up to `hop`, so
// they go down two or three steps at a time.
export const ball={
  name:'ball',limit:72,most:24,r:.027,gap:.0272,flat:1,step:1/180,sound:'boing',loud:.17,
  bounce:[.76,.1],scrape:.04,roll:.3,top:1.35,carry:.7,scatter:1.1,every:.03,jar:'thump',hop:2.05,wall:.75,
  colors:[0xff2456,0x1d8bff,0x35d24a,0xffc400,0xff6a00,0xb13cff,0x00cfc1],
};
// Bath ducks. They squeak, tumble, end up the right way round and float.
export const duck={
  name:'duck',limit:120,most:40,r:.031,gap:.0285,flat:1,step:1/120,sound:'duck',loud:.16,
  bounce:[.44,.16],scrape:.1,roll:.32,top:1.35,carry:.9,scatter:.7,every:.07,jar:'duck',floats:2.2,
  colors:[0xffc60a,0xffc60a,0xffc60a,0xff7fb4,0xffc60a,0x6fd0ff],
};
// Coins are drawn bigger than they collide, so a heap of them overlaps.
export const coin={
  name:'coin',limit:660,most:230,r:.0125,size:.0178,gap:.0118,flat:.1,step:1/150,sound:'coin',loud:.13,
  bounce:[.24,.2],scrape:.12,roll:.75,top:1.5,carry:.9,scatter:.6,every:.016,jar:'cash',edge:true,
  colors:[0xffb21c,0xffc23a,0xffa50f],
};
export const loads={marble,sweet,ball,duck,coin};
// Where every grain sits in a full vessel, three numbers each.
export const packed=(spec,m)=>pack(m,spec.r,spec.gap);
const fade=.5, cells=4096;
function hash(x,y,z) {return (x*73856093 ^ y*19349663 ^ z*83492791)&(cells-1);}

export function grains(s,spec) {
  const {L,random,film}=s, {limit:n,most,r}=spec, invCell=1/(2.3*r);
  const pos=new Float32Array(3*n), from=new Float32Array(3*n), vel=new Float32Array(3*n);
  const color=new Float32Array(n), life=new Float32Array(n), still=new Float32Array(n), gone=new Uint8Array(n), turn=new Float32Array(n);
  // How far a coin stands on its edge and which way it faces. How deep a duck
  // sits in the paint.
  const lean=new Float32Array(n), way=new Float32Array(n), sink=new Float32Array(n), flow={x:0,z:0};
  // Paint picked up on the way: how much, what colour, and the last wet cell.
  const coat=new Float32Array(n), dye=new Uint32Array(n), cell=new Int32Array(n);
  // What the picture still has to catch up with. A pile at rest is free.
  const fresh=new Uint8Array(n);
  const head=new Int32Array(cells), next=new Int32Array(n);
  const offset=new Vector3(), drift=new Vector3(), p=new Vector3();
  const wall=spec.wall??.42;
  let cursor=0, count=0, debt=0, noise=0, asleep=true;
  function spill(b){
    // The load keeps its travel. The blow into the stone is spent.
    const closing=Math.max(0,b.incoming.dot(b.normal)), load=packed(spec,b.m), per=load.length/3;
    for(let j=0;j<per;j++){
      const i=cursor, k=i*3;
      cursor=(cursor+1)%n;count=Math.min(n,Math.max(count,i+1));
      offset.fromArray(load,3*j).applyQuaternion(b.q);
      pos[k]=clamp(b.p.x+offset.x,L.min+r,L.max-r);
      pos[k+2]=clamp(b.p.z+offset.z,-far+r,-r);
      pos[k+1]=Math.max(surface(L,-pos[k+2]).y+r,b.p.y+offset.y);
      from.set(pos.subarray(k,k+3),k);
      drift.crossVectors(b.spin,offset).multiplyScalar(.3).addScaledVector(b.incoming,spec.carry)
        .addScaledVector(b.normal,-spec.carry*closing).clampLength(0,1.6);
      vel[k]=drift.x+(random()-.5)*spec.scatter;
      vel[k+1]=drift.y+random()*spec.scatter;
      vel[k+2]=drift.z+(random()-.5)*spec.scatter;
      color[i]=spec.colors[j%spec.colors.length];
      life[i]=1;still[i]=gone[i]=coat[i]=lean[i]=sink[i]=0;turn[i]=random()*6;cell[i]=-1;fresh[i]=1;
    }
    asleep=false;
    // Clear room for the next jar now, so nothing blinks out later.
    for(let j=0;j<most;j++)gone[(cursor+j)%n]=1;
    s.stats.spilled+=per;
  }
  // Equal spheres. Separate the overlap and spend most of the approach.
  function pairs(i,k){
    const x=pos[k],y=pos[k+1],z=pos[k+2], d=2*r;
    const X=Math.floor(x*invCell),Y=Math.floor(y*invCell),Z=Math.floor(z*invCell);
    for(let a=X-1;a<=X+1;a++)for(let b=Y-1;b<=Y+1;b++)for(let c=Z-1;c<=Z+1;c++)
      for(let j=head[hash(a,b,c)];j!==-1;j=next[j]){
        if(still[i]>.4&&still[j]>.4)continue;
        const l=j*3, dx=x-pos[l],dy=y-pos[l+1],dz=z-pos[l+2], d2=dx*dx+dy*dy+dz*dz;
        if(d2>=d*d||d2<1e-12)continue;
        const len=Math.sqrt(d2), push=.5*(d-len)/len;
        const closing=dx*(vel[k]-vel[l])+dy*(vel[k+1]-vel[l+1])+dz*(vel[k+2]-vel[l+2]);
        const hit=Math.max(0,-.72*closing/d2);
        if(hit*len>.12)still[i]=still[j]=0;
        pos[k]+=dx*push;pos[k+1]+=dy*push;pos[k+2]+=dz*push;
        fresh[j]=1;pos[l]-=dx*push;pos[l+1]-=dy*push;pos[l+2]-=dz*push;
        vel[k]+=dx*hit;vel[k+1]+=dy*hit;vel[k+2]+=dz*hit;
        vel[l]-=dx*hit;vel[l+1]-=dy*hit;vel[l+2]-=dz*hit;
      }
    const h=hash(X,Y,Z);next[i]=head[h];head[h]=i;
  }
  // Through a puddle and out the other side: a wet grain draws a thin line.
  function track(i,k){
    const c=film.cellAt(pos[k],pos[k+2]);
    if(c===cell[i])return;
    cell[i]=c;
    if(film.depth[c]>.45){coat[i]=1;dye[i]=film.colorOf(c);}
    else if(coat[i]>.05){film.dab(c,.17,dye[i]);coat[i]-=.045;}
  }
  function contain(k){
    const x=clamp(pos[k],L.min+r,L.max-r), z=clamp(pos[k+2],-far+r,-r);
    if((pos[k]-x)*vel[k]>0)vel[k]*=-wall;
    if((pos[k+2]-z)*vel[k+2]>0)vel[k+2]*=-wall;
    pos[k]=x;pos[k+2]=z;
  }
  // Deep enough paint at the bottom carries a duck.
  const afloat=k=>-pos[k+2]>near&&film.depth[film.cellAt(pos[k],pos[k+2])]>spec.floats;
  function float(i,k,dt){
    const wet=afloat(k);
    sink[i]=clamp(sink[i]+(wet?1.6:-3)*dt);
    if(!wet)return;
    // The same current that turns the colours.
    current(flow,film,pos[k],pos[k+2]);
    const ease=Math.min(1,2.2*dt);
    vel[k]+=(flow.x-vel[k])*ease;vel[k+2]+=(flow.z-vel[k+2])*ease;
    turn[i]+=dt*.8*film.push*(i%2?1:-1);
    if(film.push||sink[i]<1)still[i]=0;
  }
  // Rolls on its edge while it has speed, then circles down flat.
  function balance(i,k,run,dt){
    if(run>.3){if(i%3===0)lean[i]=1;if(lean[i])way[i]=Math.atan2(vel[k],-vel[k+2]);}
    else if(lean[i]){
      if(lean[i]===1)s.play('spin',p.fromArray(pos,k),.16,.85+.3*random());
      way[i]+=dt*(7+30*(1-lean[i]));lean[i]=Math.max(0,lean[i]-dt*1.05);still[i]=0;
    }
  }
  function step(dt){
    const moving=spec.floats&&film.push>.01;
    from.set(pos);head.fill(-1);asleep=true;
    for(let i=0;i<count;i++)if(life[i]>0){
      const k=i*3;
      if(gone[i]){life[i]=Math.max(0,life[i]-dt/fade);if(!life[i]){fresh[i]=1;continue;}}
      else if(still[i]>.4&&!(moving&&afloat(k))){
        const h=hash(Math.floor(pos[k]*invCell),Math.floor(pos[k+1]*invCell),Math.floor(pos[k+2]*invCell));
        next[i]=head[h];head[h]=i;
        continue;
      }
      asleep=false;fresh[i]=1;
      const old=surface(L,-pos[k+2]);
      vel[k+1]-=9.81*dt;
      pos[k]+=vel[k]*dt;pos[k+1]+=vel[k+1]*dt;pos[k+2]+=vel[k+2]*dt;
      contain(k);
      let g=surface(L,-pos[k+2]);
      // A riser behind the marble turns it back.
      if(old&&g.y>old.y&&pos[k+1]<g.y-r*.5){pos[k+2]=-old.near-r;vel[k+2]*=-.4;g=old;}
      const floor=g.y+r;
      if(pos[k+1]<floor){
        pos[k+1]=floor;
        const speed=Math.max(0,-vel[k+1]);
        if(speed>.42&&s.clock>=noise){
          s.play(spec.sound,p.fromArray(pos,k),clamp(spec.loud*speed,.05,.45),.8+random()*.5);
          noise=s.clock+spec.every*(1+2.2*random());
        }
        // The bounce keeps under half the speed and the scrape takes a share
        // of any hurry, so a spill patters down at a walk.
        vel[k+1]=speed>.3?Math.min(spec.hop??9,speed*(spec.bounce[0]+spec.bounce[1]*(i%5)/4)):0;
        // Nothing that bounces stays behind on a step.
        if(spec.hop&&speed>.3&&g.id<steps&&vel[k+2]>-.5)vel[k+2]-=.3;
        const run=Math.hypot(vel[k],vel[k+2]), drag=run>.85?spec.scrape:0;
        if(run>1e-4){
          const keep=Math.max(0,run-drag*speed-spec.roll*dt)/run;
          vel[k]*=keep;vel[k+2]*=keep;
        }
        turn[i]+=run*dt/r;
        if(run>.05)track(i,k);
        still[i]=run<.05&&speed<.3?still[i]+dt:0;
        if(spec.edge)balance(i,k,run,dt);else if(spec.floats)float(i,k,dt);
      }else turn[i]+=dt*(9+i%7);
      pairs(i,k);
    }
    // Rolling bottles and pieces shoulder marbles aside.
    for(const b of s.pool)if(stirring(b)){
      const reach=b.m.r+r;
      for(let i=0;i<count;i++)if(life[i]>0){
        const k=3*i,dx=pos[k]-b.p.x;
        if(Math.abs(dx)>reach)continue;
        const dz=pos[k+2]-b.p.z,dy=pos[k+1]-b.p.y,d2=dx*dx+dy*dy+dz*dz;
        if(d2>=reach*reach||!d2)continue;
        const len=Math.sqrt(d2),c=(reach-len)/len;
        pos[k]+=dx*c;pos[k+1]+=Math.max(0,dy*c);pos[k+2]+=dz*c;
        const hit=Math.min(1.2,Math.max(0,-((vel[k]-b.v.x)*dx+(vel[k+1]-b.v.y)*dy+(vel[k+2]-b.v.z)*dz)/len))/len;
        vel[k]+=dx*hit;vel[k+1]+=Math.max(0,dy*hit);vel[k+2]+=dz*hit;still[i]=0;fresh[i]=1;asleep=false;
      }
    }
    for(let i=0;i<count;i++)if(life[i]>0&&fresh[i]){
      const k=3*i;
      contain(k);
      pos[k+1]=Math.max(pos[k+1],surface(L,-pos[k+2]).y+r);
      const run=Math.hypot(vel[k],vel[k+2]);
      if(run>spec.top){vel[k]*=spec.top/run;vel[k+2]*=spec.top/run;}
    }
    while(count&&!(life[count-1]>0))count--;
    if(!count)cursor=0;
  }
  const stirring=b=>b.live&&b.entered&&b.v.lengthSq()>.02;
  function update(dt){
    if(!count)return;
    debt+=dt;
    const rest=asleep&&!(spec.floats&&film.push>.01)&&!s.pool.some(stirring);
    if(rest)from.set(pos);
    while(debt+1e-10>=spec.step){if(!rest)step(spec.step);debt-=spec.step;}
  }
  // Position between the last two steps, matching the display time.
  function seen(out,i){
    const k=i*3,t=clamp(debt/spec.step);
    return out.set(from[k]+(pos[k]-from[k])*t,from[k+1]+(pos[k+1]-from[k+1])*t,from[k+2]+(pos[k+2]-from[k+2])*t);
  }
  // Water takes everything above distance d with it.
  function wash(d){
    for(let i=0;i<count;i++)if(!gone[i]&&-pos[3*i+2]<d){
      gone[i]=1;still[i]=0;asleep=false;vel[3*i+2]-=1.1;vel[3*i+1]+=.3;
    }
  }
  // Let the oldest ones go when the headset is short of time.
  function trim(most){
    let extra=-most;
    for(let i=0;i<count;i++)if(life[i]>0&&!gone[i])extra++;
    for(let j=0;j<n&&extra>0;j++){const i=(cursor+j)%n;if(life[i]>0&&!gone[i]){gone[i]=1;asleep=false;extra--;}}
  }
  function clear(){life.fill(0);asleep=true;fresh.fill(1);cursor=count=debt=0;}
  // Drawn where it will stay, so it need not be drawn again.
  const settled=i=>{
    const k=3*i;
    return !(life[i]>0)||still[i]>.4&&!gone[i]&&from[k]===pos[k]&&from[k+1]===pos[k+1]&&from[k+2]===pos[k+2];
  };
  return {spec,seen,settled,fresh,pos,vel,life,color,still,turn,coat,dye,lean,way,sink,get drift(){return film.push;},spill,update,wash,trim,clear,get count(){return count;}};
}
