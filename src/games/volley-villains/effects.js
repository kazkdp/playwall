import * as T from 'three';
import { glass, tau, gold, light } from './parts.js';
import { safeZ } from './rally.js';

const colors={
  hit:[gold,light,0xffffff],wood:[0xb4471f,0xff9845,0x6e3322],splat:[0xe92240,0xff7e78,0x94dc34],
  bonk:[0xb1b1cd,0xf8e9db,0x87839e],win:[0xff384d,0xffbd17,0xf9ffec,0x38facc,0x487dff],
  slap:[0x29ffff,0xffffff,0x7fcfff]
};
function pool(parent,inside,n) {
  const mesh=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),
    new T.MeshBasicMaterial(inside?glass:{}),n);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled=false; mesh.count=0;
  parent.add(mesh);
  const o=new T.Object3D(),color=new T.Color();
  const bits=Array.from({length:n},()=>({p:new T.Vector3(),v:new T.Vector3(),life:0}));
  mesh.setColorAt(0,color);
  let cursor=0;
  function burst(kind,p) {
    const smoke=kind==='bonk', wood=kind==='wood', win=kind==='win', juice=kind==='splat';
    const palette=colors[kind] || (kind==='bong'||inside ? colors.hit:colors.slap);
    const count=win?n:wood||juice?38:smoke?10:16;
    for(let i=0;i<count;i++){
      const b=bits[cursor++%n], a=i*2.4, speed=(.31+Math.random()*.77)*(inside?win?5:2.7:smoke?.19:.51);
      b.life=b.total=(inside?.58:smoke?.39:.27)*(win?2:1)*(.68+Math.random()*.45);
      b.p.copy(p);
      b.v.set(Math.cos(a)*speed,Math.sin(a)*speed+(inside?win?3:1:smoke?.32:.09),(Math.random()-.4)*speed);
      b.gravity=inside?6:smoke?-.18:1.36;
      b.col=palette[i%palette.length];
      b.r=smoke?.049:inside?wood?.085:juice?.059:.037:.009;
      b.length=wood?3.3:juice||smoke?1.1:win?2:3.2;
      b.angle=a-tau/4;
    }
  }
  function update(dt,eye) {
    let count=0;
    for(let i=0;i<n;i++){
      const b=bits[i];
      if(b.life<=0 || (b.life-=dt)<=0) continue;
      b.v.y-=dt*b.gravity; b.p.addScaledVector(b.v,dt);
      o.position.copy(b.p);
      if(!inside) o.position.z=Math.min(o.position.z,safeZ(eye,b.p.x,b.p.y));
      const r=b.r*Math.sqrt(b.life/b.total);
      o.scale.set(r,r*b.length,r);
      o.rotation.set(inside?b.life*7:0,0,b.angle+b.life*(inside?9:2));
      o.updateMatrix();
      mesh.setColorAt(count,color.set(b.col));
      mesh.setMatrixAt(count++,o.matrix);
    }
    mesh.count=count;
    if(count) mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
  }
  return {burst,update};
}

export function effects(root) {
  const arena=pool(root,true,100), room=pool(root,false,40);
  return {
    emit(kind,p) {
      if(kind==='warn'||kind==='bubble'||kind==='throw')return;
      (p.z<-.5?arena:room).burst(kind,p);
    },
    update(dt,eye) { arena.update(dt,eye);room.update(dt,eye); }
  };
}
