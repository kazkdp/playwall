import {
  BufferGeometry, BufferAttribute, Color, DynamicDrawUsage, InstancedMesh, Mesh, Object3D, Vector3,
} from '@iwsdk/core';
import { LIP, smooth } from './race.js';

const pi=Math.PI, sides=7, segments=25, N=186;
function stream(parent,mat) {
  const geo=new BufferGeometry(), count=(segments+1)*sides;
  const pos=new BufferAttribute(new Float32Array(count*3),3).setUsage(DynamicDrawUsage);
  const normal=new BufferAttribute(new Float32Array(count*3),3).setUsage(DynamicDrawUsage);
  const tint=new BufferAttribute(new Float32Array(count*3),3), tag=new BufferAttribute(new Float32Array(count*2),2);
  const idx=[];
  for(let i=0;i<count;i++){
    const j=i%sides, next=j===sides-1?i-sides+1:i+1;
    tint.setXYZ(i,j%3 ? .119 : .76,j%3 ? .712 : .993,1);
    tag.setXY(i,0,.87);
    if(i>=sides) idx.push(i-sides,next-sides,i,i,next-sides,next);
  }
  geo.setAttribute('position',pos); geo.setAttribute('normal',normal); geo.setAttribute('color',tint); geo.setAttribute('tag',tag);
  geo.setIndex(idx);
  const obj=new Mesh(geo,mat); obj.frustumCulled=false; parent.add(obj);
  const axis=new Vector3(), tangent=new Vector3(), bin=new Vector3();
  return (j,t)=>{
    obj.visible=j.on;
    if(!j.on) return;
    axis.set(j.oz-j.z,0,j.x-j.ox).normalize();
    for(let i=0;i<=segments;i++) {
      const u=i/segments, w=u*(1-u);
      const x=j.ox+(j.x-j.ox)*u+.004*w*Math.sin(29*u-35*t);
      const y=j.oy+(j.y-j.oy)*u+j.arc*w;
      const z=j.oz+(j.z-j.oz)*u;
      const r=.0062+.0019*Math.sin(u*37-t*29)+.003*u;
      tangent.set(j.x-j.ox,j.y-j.oy+j.arc*(1-2*u),j.z-j.oz);
      bin.crossVectors(tangent,axis).normalize();
      for(let k=0;k<sides;k++){
        const a=k*2*pi/sides+.3*Math.sin(u*23-t*22), c=Math.cos(a), s=Math.sin(a);
        const nx=axis.x*c+bin.x*s, ny=bin.y*s, nz=axis.z*c+bin.z*s;
        const n=i*sides+k;
        pos.setXYZ(n,x+r*nx,y+r*ny,z+r*nz);
        normal.setXYZ(n,nx,ny,nz);
      }
    }
    pos.needsUpdate=normal.needsUpdate=true;
  };
}
const confetti=[0xff4c49,0xffb817,0x25e8cf,0xfff8dc,0xf475c2].map(c=>new Color(c));
const ice=new Color(0xd8ffff), lime=new Color(0x67eaff);

export function spray(batch,parent,mat) {
  const jet=stream(parent,mat);
  const b=batch();
  b.rock(0xffffff,0,0,0,1,1,1);
  const pool=new InstancedMesh(b.geometry(),mat,N);
  pool.instanceMatrix.setUsage(DynamicDrawUsage);
  pool.frustumCulled=false;
  pool.setColorAt(0,ice);
  pool.instanceColor.setUsage(DynamicDrawUsage);
  parent.add(pool);
  const tmp=new Object3D(), particles=Array.from({length:N},()=>({
    p:new Vector3(), v:new Vector3(), life:0, r:0, c:ice, paper:false,
  }));
  const crown=batch(); crown.shine=.88;
  crown.cyl(0xffae16,0,0,0,.042,.024,.052,14);
  for(let i=0;i<7;i++){
    const x=Math.sin(i*.898)*.043, z=Math.cos(i*.898)*.043;
    crown.cyl(0xffcc26,x,.02,z,.018,.042,.003,5);
    crown.ball(0xff4b41,x,.043,z,.007,.007,.007,7);
  }
  const prize=crown.mesh(parent,mat);
  let cursor=0, residue=0, nextBurst=0;
  function emit(x,y,z,n,speed,paper=false){
    for(let i=0;i<n;i++){
      const a=Math.random()*pi*2, mag=(.16+Math.random()*.42)*speed;
      const p=particles[cursor++%N];
      p.p.set(x,y,z);
      p.v.set(mag*Math.cos(a),(.32+.83*Math.random())*speed,mag*Math.sin(a));
      p.r=(.003+.006*Math.random())*(paper?1.48:1);
      p.life=paper?1.6:.72; p.paper=paper;
      p.c=paper?confetti[i%5]:i%2?ice:lime;
    }
  }
  return {
    splash(pos){emit(pos.x,pos.y+.033,pos.z,15,1.06);},
    update(race,j,models,t,dt) {
      jet(j,t);
      if(j.on) {
        residue+=dt*114;
        const count=Math.floor(residue);
        residue-=count;
        emit(j.x,j.y+.009,j.z,count,.61);
      }
      const party=race.phase==='party', tau=race.celebration;
      prize.visible=party && tau>.5;
      if(prize.visible) {
        prize.position.copy(models[race.winner].obj.position);
        prize.position.y+=.196+.016*Math.sin(t*5);
        prize.rotation.y=t*2;
        prize.scale.setScalar(smooth((tau-.5)/.24)*(1-smooth((tau-3.14)/.4)));
      }
      if(!party) nextBurst=0;
      else if(tau>=nextBurst && tau<2.15) {
        for(let s=-1;s<=1;s+=2){
          emit(s*.307,.042,-.21,21,1.28,true);
          emit(s*.28,.015,-.19,12,1.83);
        }
        nextBurst=tau+.38;
      }
      let n=0;
      for(const p of particles){
        if(p.life<=0) continue;
        p.life-=dt;
        p.v.y-=(p.paper?2.1:3.9)*dt;
        p.p.addScaledVector(p.v,dt);
        if(p.p.y<-.002 || p.p.z>LIP || Math.abs(p.p.x)>.53){ p.life=0; continue; }
        tmp.position.copy(p.p);
        const r=p.r*smooth(p.life/.175);
        tmp.rotation.set(t*8+p.r*320,t*4,p.v.x*16);
        tmp.scale.set(r,p.paper?r*1.52:r,p.paper?r*.17:r);
        tmp.updateMatrix();
        pool.setMatrixAt(n,tmp.matrix); pool.setColorAt(n++,p.c);
      }
      pool.count=n; pool.visible=n>0;
      pool.instanceMatrix.needsUpdate=pool.instanceColor.needsUpdate=n>0;
    },
    dispose(){pool.dispose();},
  };
}
