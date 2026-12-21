import {
  BufferGeometry, BufferAttribute, Color, DynamicDrawUsage, InstancedMesh, Mesh, Object3D, OctahedronGeometry, Vector3,
} from '@iwsdk/core';
import { DUCK_SCALE, LIP, PARTY, smooth, center, scroll, surface, targetPoint } from './race.js';

const pi=Math.PI, sides=7, segments=25, N=224;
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
  return (j,t,power)=>{
    obj.visible=j.on;
    if(!j.on) return;
    axis.set(j.oz-j.z,0,j.x-j.ox).normalize();
    for(let i=0;i<=segments;i++) {
      const u=i/segments, w=u*(1-u);
      const x=j.ox+(j.x-j.ox)*u+.004*w*Math.sin(29*u-35*t);
      const y=j.oy+(j.y-j.oy)*u+j.arc*w;
      const z=j.oz+(j.z-j.oz)*u;
      const r=.0052+.0047*power+.0015*Math.sin(u*37-t*(29+8*power))+.0026*u;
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
  b.put(new OctahedronGeometry(1),0xffffff,0,0,0,1,1,1);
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
  let cursor=0, residue=0, nextBurst=0, lastHit=null, nextFoam=0;
  const point={}, cannon=batch();
  for(const side of [-1,1]) {
    cannon.cyl(0xbd3726,side*.318,.038,-.084,.036,.086);
    cannon.rod(0x007c97,side*.318,.067,-.084,side*.277,.155,-.084,.029,12);
    cannon.rod(0xffbc45,side*.281,.146,-.084,side*.272,.162,-.084,.033,12);
  }
  const cannons=cannon.mesh(parent,mat);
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
      const d=race.ducks[0], cam=scroll(race);
      jet(j,t,d.pressure);
      if(j.on && j.target && j.target!==lastHit) {
        emit(j.x,j.y,j.z,14,.79,j.target.type==='flower');
      }
      lastHit=j.on?j.target:null;
      if(t>=nextFoam) {
        nextFoam=t+.033;
        for(const a of race.targets) {
          if(a.type==='fountain' && a.s<cam+2.4 && a.s>cam-.24) {
            targetPoint(point,race,a);
            emit(point.x,point.y+.034,point.z,a.response>0?4:1,.37+1.01*a.response);
          }
        }
        if (race.pour>=.56 && race.pour<1.53) {
          const s=race.wave;
          emit(center(race,s)+.39*(Math.random()-.5),surface(race,s),cam-s,5,1.03);
        }
        if(d.air || d.surge>0 || d.gold>0) {
          const q=models[0].obj.position;
          emit(q.x+.096*Math.sin(31*t),q.y+.018,q.z+.064,1,.46);
          if(d.gold>0) particles[(cursor+N-1)%N].c=confetti[1];
        }
      }
      // A tiny fan of droplets as each foot breaks the surface.
      for(const duck of race.ducks) {
        const model=models[duck.i], kick=model.motion.y;
        if(race.phase==='racing' && !duck.air && duck.v>.45 && kick*model.lastKick<0) {
          const side=Math.sign(kick), q=model.obj.position;
          for(let i=0;i<3;i++) {
            const drop=particles[cursor++%N];
            drop.p.set(q.x+side*.032,q.y+.012,q.z+.081);
            drop.v.set(side*(.08+i*.052),.31+.12*Math.random(),.31+i*.07);
            drop.life=.26; drop.c=i?lime:ice; drop.paper=false; drop.r=.004;
          }
        }
        model.lastKick=kick;
      }
      if(j.on) {
        residue+=dt*114;
        const count=Math.floor(residue);
        residue-=count;
        emit(j.x,j.y+.009,j.z,count,.53+.24*d.pressure);
        if(j.contact) {
          // A pair of sheets breaks around the tail then falls to the water.
          for(let k=-1;k<=1;k+=2) {
            const q=models[0].obj.position;
            const drop=particles[cursor++%N];
            drop.p.set(q.x+k*.047*DUCK_SCALE,q.y+.049*DUCK_SCALE,q.z+.05*DUCK_SCALE);
            drop.v.set(k*(.146+.08*Math.random()),.051+.17*Math.random(),-.24);
            drop.life=.25; drop.c=ice; drop.paper=false; drop.r=.0057;
          }
        }
      }
      const party=race.phase==='party', tau=race.celebration;
      cannons.visible=party;
      if(party) {
        cannons.position.y=-.176*(1-smooth(tau/.37)+smooth((tau-3.2)/.58));
        if(tau>.34 && tau<3.18) {
          for(let side=-1;side<=1;side+=2) {
            const spout=particles[cursor++%N];
            spout.p.set(side*.272,.162,-.084);
            spout.v.set(-side*.47,1.21+.24*Math.cos(t*7),.021*Math.sin(t*9));
            spout.life=1; spout.c=ice; spout.paper=false; spout.r=.012;
          }
        }
      }
      prize.visible=party && tau>.81;
      if(prize.visible) {
        prize.position.copy(models[race.winner].obj.position);
        const drop=smooth((tau-.81)/.54);
        prize.position.y+=.167*DUCK_SCALE+.185*(1-drop)+.015*Math.sin(tau*24)*(1-smooth((tau-1.31)/.34));
        prize.rotation.set(-.083,t*2,.22*drop);
        prize.scale.setScalar(DUCK_SCALE*smooth((tau-.81)/.25)*(1-smooth((tau-PARTY+.62)/.44)));
      }
      if(!party) nextBurst=0;
      else if(tau>=nextBurst && tau<2.15) {
        for(let s=-1;s<=1;s+=2){
          emit(s*.301,.061,-.202,17,1.14,true);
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
        if(p.p.y<-.002 || p.p.z>LIP || Math.abs(p.p.x)>.64){ p.life=0; continue; }
        tmp.position.copy(p.p);
        const r=p.r*smooth(p.life/.175);
        tmp.rotation.set(t*8+p.r*320,t*4,p.v.x*16);
        tmp.scale.set(r,p.paper?r*1.52:r,p.paper?r*.17:r);
        tmp.updateMatrix();
        pool.setMatrixAt(n,tmp.matrix); pool.setColorAt(n++,p.c);
      }
      // A few shed petals float at the surface, downstream of the blooms.
      for(let i=0;i<12 && n<N;i++) {
        const z=-2.42+((i*.67+t*.119+cam)%2.63), s=cam-z;
        const x=center(race,s)+.165*Math.sin(i*42+t*.81);
        tmp.position.set(x,surface(race,s,x)+.006,z);
        tmp.rotation.set(.12,t*.53+i,.14);
        tmp.scale.set(.009,.002,.014);
        tmp.updateMatrix(); pool.setMatrixAt(n,tmp.matrix); pool.setColorAt(n++,confetti[i%2?4:3]);
      }
      pool.count=n; pool.visible=n>0;
      pool.instanceMatrix.needsUpdate=pool.instanceColor.needsUpdate=n>0;
    },
    dispose(){pool.dispose();},
  };
}
