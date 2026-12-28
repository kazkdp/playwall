import { Vector3 } from 'three';
import { clamp, far, surface } from './layout.js';

// Real 16 mm marbles vanish on a headset. These are 30 mm, with the same
// size inside the jar and out of it.
export const marbleLimit=360, perJar=96, marbleRadius=.015, marbleStep=1/180;
export const marbleColors=[0xff2f6e,0x1c86ee,0x2fd06b,0xffcf12,0xff7a14,0x9a4bff];
const rest=9, fade=.5, cells=4096, invCell=1/(2.3*marbleRadius);
function hash(x,y,z) {return (x*73856093 ^ y*19349663 ^ z*83492791)&(cells-1);}
// Where the marbles sit in a jar: rings of twelve, five and one.
export function packed(out,j,m){
  const layer=Math.floor(j/12), i=j%12, inner=i>=8, a=(inner?(i-8)/4:i/8)*2*Math.PI+layer*.42;
  const r=inner?.36:.79;
  return out.set(Math.sin(a)*r*(m.r-.012),-m.half*.86+layer*.0265,Math.cos(a)*r*(m.r-.012));
}

export function marbles(s) {
  const {L,random}=s, n=marbleLimit, r=marbleRadius;
  const pos=new Float32Array(3*n), from=new Float32Array(3*n), vel=new Float32Array(3*n);
  const color=new Float32Array(n), life=new Float32Array(n), still=new Float32Array(n), age=new Float32Array(n);
  const head=new Int32Array(cells), next=new Int32Array(n);
  const offset=new Vector3(), drift=new Vector3(), p=new Vector3();
  let cursor=0, count=0, debt=0, noise=0;
  function spill(b){
    // The load keeps its travel. The blow into the stone is spent.
    const motion=b.broken?b.incoming:b.v, spin=b.broken?b.spin:b.w;
    const closing=Math.max(0,motion.dot(b.normal));
    for(let j=0;j<perJar;j++){
      const i=cursor, k=i*3;
      cursor=(cursor+1)%n;count=Math.min(n,Math.max(count,i+1));
      packed(offset,j,b.m).applyQuaternion(b.q);
      pos[k]=clamp(b.p.x+offset.x,L.min+r,L.max-r);
      pos[k+2]=clamp(b.p.z+offset.z,-far+r,-r);
      pos[k+1]=Math.max(surface(L,-pos[k+2]).y+r,b.p.y+offset.y);
      from.set(pos.subarray(k,k+3),k);
      drift.crossVectors(spin,offset).multiplyScalar(.3).addScaledVector(motion,.9)
        .addScaledVector(b.normal,-.9*closing).clampLength(0,1.6);
      vel[k]=drift.x+(random()-.5)*.35;
      vel[k+1]=drift.y+random()*.35;
      vel[k+2]=drift.z+(random()-.5)*.35;
      color[i]=marbleColors[j%marbleColors.length];
      life[i]=1;still[i]=age[i]=0;
    }
    s.stats.spilled+=perJar;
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
        pos[l]-=dx*push;pos[l+1]-=dy*push;pos[l+2]-=dz*push;
        vel[k]+=dx*hit;vel[k+1]+=dy*hit;vel[k+2]+=dz*hit;
        vel[l]-=dx*hit;vel[l+1]-=dy*hit;vel[l+2]-=dz*hit;
      }
    const h=hash(X,Y,Z);next[i]=head[h];head[h]=i;
  }
  function contain(k){
    const x=clamp(pos[k],L.min+r,L.max-r), z=clamp(pos[k+2],-far+r,-r);
    if((pos[k]-x)*vel[k]>0)vel[k]*=-.45;
    if((pos[k+2]-z)*vel[k+2]>0)vel[k+2]*=-.4;
    pos[k]=x;pos[k+2]=z;
  }
  function step(dt){
    from.set(pos);head.fill(-1);
    for(let i=0;i<count;i++)if(life[i]>0){
      const k=i*3;
      age[i]+=dt;
      if(still[i]>.4&&age[i]<rest+(i%16)*.2){
        const h=hash(Math.floor(pos[k]*invCell),Math.floor(pos[k+1]*invCell),Math.floor(pos[k+2]*invCell));
        next[i]=head[h];head[h]=i;
        continue;
      }
      if(age[i]>=rest+(i%16)*.2){life[i]=Math.max(0,life[i]-dt/fade);if(!life[i])continue;}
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
          s.play('marble',p.fromArray(pos,k),clamp(.13*speed,.05,.45),.8+random()*.5);
          noise=s.clock+.012+random()*.026;
        }
        // Glass on rough concrete. The bounce keeps under half the speed and
        // the scrape takes a share of any hurry, so a spill patters down at a walk.
        vel[k+1]=speed>.3?speed*(.42+.16*(i%5)/4):0;
        const run=Math.hypot(vel[k],vel[k+2]), drag=run>.85?.11:0;
        if(run>1e-4){
          const keep=Math.max(0,run-drag*speed-.12*dt)/run;
          vel[k]*=keep;vel[k+2]*=keep;
        }
        still[i]=run<.05&&speed<.3?still[i]+dt:0;
      }
      pairs(i,k);
    }
    // Rolling bottles and pieces shoulder marbles aside.
    for(const b of s.pool)if(b.live&&b.entered&&b.v.lengthSq()>.02){
      const reach=b.m.r+r;
      for(let i=0;i<count;i++)if(life[i]>0){
        const k=3*i,dx=pos[k]-b.p.x;
        if(Math.abs(dx)>reach)continue;
        const dz=pos[k+2]-b.p.z,dy=pos[k+1]-b.p.y,d2=dx*dx+dy*dy+dz*dz;
        if(d2>=reach*reach||!d2)continue;
        const len=Math.sqrt(d2),c=(reach-len)/len;
        pos[k]+=dx*c;pos[k+1]+=Math.max(0,dy*c);pos[k+2]+=dz*c;
        const hit=Math.min(1.2,Math.max(0,-((vel[k]-b.v.x)*dx+(vel[k+1]-b.v.y)*dy+(vel[k+2]-b.v.z)*dz)/len))/len;
        vel[k]+=dx*hit;vel[k+1]+=Math.max(0,dy*hit);vel[k+2]+=dz*hit;still[i]=0;
      }
    }
    for(let i=0;i<count;i++)if(life[i]>0){
      const k=3*i;
      contain(k);
      pos[k+1]=Math.max(pos[k+1],surface(L,-pos[k+2]).y+r);
      const run=Math.hypot(vel[k],vel[k+2]);
      if(run>1.7){vel[k]*=1.7/run;vel[k+2]*=1.7/run;}
    }
    while(count&&!(life[count-1]>0))count--;
    if(!count)cursor=0;
  }
  function update(dt){
    debt+=dt;
    while(debt+1e-10>=marbleStep){step(marbleStep);debt-=marbleStep;}
  }
  // Position between the last two steps, matching the display time.
  function seen(out,i){
    const k=i*3,t=clamp(debt/marbleStep);
    return out.set(from[k]+(pos[k]-from[k])*t,from[k+1]+(pos[k+1]-from[k+1])*t,from[k+2]+(pos[k+2]-from[k+2])*t);
  }
  function clear(){life.fill(0);cursor=count=debt=0;}
  return {seen,pos,vel,life,color,still,spill,update,clear,get count(){return count;}};
}
