import { Vector3 } from 'three';
import { clamp, colors, far, railStart, railY, railSlope, surface } from './layout.js';

export const marbleLimit=1000, marbleStep=1/180;
const cells=8192, invCell=20;
function hash(x,y,z) {return (x*73856093 ^ y*19349663 ^ z*83492791)&(cells-1);}

export function marbles(s) {
  const {L,random}=s, n=marbleLimit;
  const pos=new Float32Array(3*n), vel=new Float32Array(3*n);
  const rad=new Float32Array(n), color=new Float32Array(n), sleep=new Float32Array(n);
  const head=new Int32Array(cells), next=new Int32Array(n), birth=new Uint32Array(n);
  // A coarse XZ index for large body kicks, separate from the fine 3D
  // sphere grid. Cell sizes follow the wider of a jug and a bottle.
  const scale=4, cols=Math.ceil(2*L.edge*scale)+2, rows=Math.ceil(far*scale)+2;
  const tiles=new Int32Array(cols*rows), link=new Int32Array(n);
  const column=x=>clamp(Math.floor((x+L.edge)*scale)+1,0,cols-1);
  const row=z=>clamp(Math.floor(-z*scale)+1,0,rows-1);
  const right=new Uint8Array(n);
  const wet=new Float32Array(n), ink=new Uint32Array(n);
  const p=new Vector3(), kick=new Vector3();
  let serial=0, cursor=0, count=0, debt=0, noise=0;
  function acquire() {
    let oldest=-1, settled=-1;
    for(let k=0;k<n;k++){
      const i=(cursor+k)%n;
      if(!rad[i]) {count++; cursor=(i+1)%n; return i;}
      if(oldest<0 || birth[i]<birth[oldest]) oldest=i;
      if(sleep[i]>.35 && (settled<0 || birth[i]<birth[settled])) settled=i;
    }
    return settled<0 ? oldest:settled;
  }
  function spill(b,total) {
    const zone=b.zone;
    for(let j=0;j<total;j++){
      const i=acquire(), k=i*3;
      const x=(j%6-2.5)*.035, z=(Math.floor(j/6)%6-2.5)*.035, y=Math.floor(j/36)*.036;
      rad[i]=.012+random()*.005;
      right[i]=zone===L.stairs;
      pos[k]=clamp(b.p.x+x,zone.min+.019,zone.max-.019);
      pos[k+1]=b.p.y+y+.01;
      pos[k+2]=clamp(b.p.z+z,-far+.019,-.019);
      vel[k]=b.v.x+x*17+random()-.5;
      vel[k+1]=.36+random()*2.4;
      vel[k+2]=b.v.z+z*18+random()-.5;
      color[i]=colors[j%colors.length];
      birth[i]=++serial; sleep[i]=wet[i]=0;
    }
    s.stats.spilled+=total;
  }
  // Resolve only against earlier insertions. Reject hash aliases with
  // the actual separation test. The largest diameter is below cell size.
  function pairs(i,k) {
    const x=pos[k],y=pos[k+1],z=pos[k+2];
    const X=Math.floor(x*invCell),Y=Math.floor(y*invCell),Z=Math.floor(z*invCell);
    // Only visit cells touched by the largest possible contact radius.
    const r=rad[i]+.01701;
    const ax=Math.floor((x+r)*invCell),by=Math.floor((y+r)*invCell),cz=Math.floor((z+r)*invCell);
    for(let a=Math.floor((x-r)*invCell);a<=ax;a++)
    for(let b=Math.floor((y-r)*invCell);b<=by;b++)
    for(let c=Math.floor((z-r)*invCell);c<=cz;c++)
      for(let j=head[hash(a,b,c)];j!==-1;j=next[j]){
        if(sleep[i]>.35 && sleep[j]>.35) continue;
        const l=j*3, dx=x-pos[l],dy=y-pos[l+1],dz=z-pos[l+2];
        const rr=rad[i]+rad[j], d2=dx*dx+dy*dy+dz*dz;
        if(d2>=rr*rr || !d2) continue;
        const d=Math.sqrt(d2), correction=.48*(rr-d)/d;
        const dv=dx*(vel[k]-vel[l])+dy*(vel[k+1]-vel[l+1])+dz*(vel[k+2]-vel[l+2]);
        const impulse=Math.max(0,-.78*dv/d2);
        if(impulse*d>.09) sleep[i]=sleep[j]=0;
        pos[k]+=dx*correction; pos[k+1]+=dy*correction; pos[k+2]+=dz*correction;
        pos[l]-=dx*correction; pos[l+1]-=dy*correction; pos[l+2]-=dz*correction;
        vel[k]+=dx*impulse; vel[k+1]+=dy*impulse; vel[k+2]+=dz*impulse;
        vel[l]-=dx*impulse; vel[l+1]-=dy*impulse; vel[l+2]-=dz*impulse;
      }
    const h=hash(X,Y,Z); next[i]=head[h]; head[h]=i;
  }
  function bounce(i,k,dx,dy,dz,r,vx,vy,vz) {
    const d2=dx*dx+dy*dy+dz*dz;
    if(d2>=r*r||!d2) return 0;
    const d=Math.sqrt(d2), c=(r-d)/d;
    const imp=Math.max(0,-1.47*((vel[k]-vx)*dx+(vel[k+1]-vy)*dy+(vel[k+2]-vz)*dz)/d2);
    pos[k]+=dx*c;pos[k+1]+=dy*c;pos[k+2]+=dz*c;
    vel[k]+=dx*imp;vel[k+1]+=dy*imp;vel[k+2]+=dz*imp;
    if(imp*d>.08) sleep[i]=0;
    return imp;
  }
  function contain(i,k){
    const zone=right[i]?L.stairs:L.pit, r=rad[i]+1e-6;
    const x=clamp(pos[k],zone.min+r,zone.max-r), z=clamp(pos[k+2],-far+r,-r);
    if((pos[k]-x)*vel[k]>0)vel[k]*=-.7;
    if((pos[k+2]-z)*vel[k+2]>0)vel[k+2]*=-.68;
    pos[k]=x;pos[k+2]=z;
  }
  function step(dt) {
    head.fill(-1);
    // Insert sleepers first without testing resting pairs. A rolling
    // neighbour still finds and wakes them via the same linked lists.
    let moving=0;
    for(let i=0;i<count;i++)if(sleep[i]>.35){
      const k=i*3, h=hash(Math.floor(pos[k]*invCell),Math.floor(pos[k+1]*invCell),Math.floor(pos[k+2]*invCell));
      next[i]=head[h];head[h]=i;
    }else link[moving++]=i;
    for(let a=0;a<moving;a++){
      const i=link[a],r=rad[i],k=i*3;
      const old=surface(L,pos[k],-pos[k+2]);
      vel[k+1]-=9.81*dt;
      pos[k]+=vel[k]*dt; pos[k+1]+=vel[k+1]*dt; pos[k+2]+=vel[k+2]*dt;
      contain(i,k);
      const xx=pos[k],zz=pos[k+2];
      let g=surface(L,xx,-zz);
      if(old && g.y>old.y && pos[k+1]<g.y-r) {
        pos[k+2]=-old.near-r; vel[k+2]*=-.6; g=old;
      }
      if(right[i] && -zz>=railStart && -zz<L.landing.near) {
        const dx=xx-(xx<L.stairs.mid?L.rails[0]:L.rails[1]);
        for(let j=0;j<2;j++){
          const dy=(pos[k+1]-railY(-zz)+j*.31)/(1+railSlope*railSlope);
          bounce(i,k,dx,dy,-railSlope*dy,r+.027,0,0,0);
        }
      }
      if(pos[k+1]<g.y+r){
        pos[k+1]=g.y+r;
        const speed=-vel[k+1];
        if(speed>1.32 && s.clock>=noise) {
          s.play('skitter',p.fromArray(pos,k),.32); noise=s.clock+.038;
        }
        vel[k+1]=speed>.25 ? speed*(i%4?.57:.78):0;
        vel[k]*=.991; vel[k+2]*=.991;
        sleep[i]=vel[k]**2+vel[k+1]**2+vel[k+2]**2<.002?sleep[i]+dt:0;
        if((i+serial)%5===0){
          if(!wet[i]) { ink[i]=s.fx.pigment(xx,zz,g); if(ink[i]) wet[i]=.3; }
          else if((wet[i]-=dt)<=.24){s.fx.trail(xx,zz,g,ink[i]);wet[i]=0;}
        }
      }
      pairs(i,k);
    }
    tiles.fill(-1);
    for(let i=count-1;i>=0;i--){
      const k=i*3, tile=row(pos[k+2])*cols+column(pos[k]);
      link[i]=tiles[tile];tiles[tile]=i;
    }
    for(const b of s.pool)if(b.live && b.p.z<0 && (b.piece||b.v.lengthSq()>.015)){
      const rr=b.m.r+.018;
      const x0=column(b.p.x-rr),x1=column(b.p.x+rr);
      const z0=row(b.p.z+rr),z1=row(b.p.z-rr);
      for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++)
      for(let i=tiles[z*cols+x];i!==-1;i=link[i]){
        const k=i*3, dx=pos[k]-b.p.x;
        if(Math.abs(dx)>rr)continue;
        const dy=pos[k+1]-b.p.y,dz=pos[k+2]-b.p.z;
        const imp=bounce(i,k,dx,dy,dz,b.m.r+rad[i],b.v.x,b.v.y,b.v.z);
        if(imp>.6 && b.piece)s.engine.impulse(b,p.fromArray(pos,k),kick.set(dx,dy,dz).multiplyScalar(-imp*.009));
      }
    }
    // Pair separation moves earlier entries too. Finish after all pushes,
    // including kicks to sleeping beads at the foot of the steps.
    for(let i=0;i<count;i++)contain(i,3*i);
  }
  function update(dt){
    debt+=dt;
    while(debt+1e-10>=marbleStep){step(marbleStep);debt-=marbleStep;}
  }
  function clear(){rad.fill(0);cursor=count=debt=0;}
  return {pos,vel,rad,color,sleep,spill,update,clear,get count(){return count;}};
}
