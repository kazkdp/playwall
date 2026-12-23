import {
  Grabbed, GrabSystem, Matrix4, Mesh, MeshBasicMaterial, OneHandGrabbable,
  Quaternion, SphereGeometry, Vector3,
} from '@iwsdk/core';
import { clamp } from './layout.js';
import { PRIZES } from './challenge.js';

// Keep the SDK handle in world space, separate from the animated wall mesh.
// Only an earned prize has a handle. The shelf itself is never interactive.
export function pickup(root, world, head, size, glass, toys, shelfZ, shelfScale) {
  const state={phase:'shelf', prize:null, hand:null};
  const dest=new Vector3(), start=new Vector3(), origin=new Vector3();
  const rotation=new Quaternion(), identity=new Quaternion(), inverse=new Matrix4();
  const grab=world?.getSystem(GrabSystem);
  let proxy, entity, toy, age=0;
  const width=.142;

  function detach() {
    if (!entity) return;
    grab?.forceRelease(entity);
    entity.destroy();
    proxy.removeFromParent();
    proxy.geometry.dispose();
    proxy.material.dispose();
    entity=proxy=null;
  }
  function dock() {
    detach();
    if (toy) {
      toy.mesh.position.set(toy.x,toy.cy,shelfZ);
      toy.mesh.scale.setScalar(shelfScale);
      toy.mesh.quaternion.identity();
    }
    toy=null;
    state.phase='shelf';
    state.prize=state.hand=null;
  }
  function award(prize) {
    const index=PRIZES.indexOf(prize);
    if(index<0) return;
    dock();
    toy=toys[index];
    state.prize=prize;
    state.phase='pop';
    age=0;
    const {view,unit,bias}=size;
    dest.set(view.x*unit,bias+view.y*unit,glass+view.d*unit);
    if(head) root.worldToLocal(head.getWorldPosition(dest));
    dest.set(dest.x,Math.max(size.y+.245,dest.y-.205),Math.max(glass+.125,dest.z-.395));
    origin.set(0,bias+unit,glass);
  }
  function offer(mesh) {
    state.phase='offered';
    if(!world) return;
    proxy=new Mesh(new SphereGeometry(.063,10,8),new MeshBasicMaterial({visible:false}));
    proxy.name='Goat prize grip';
    root.localToWorld(proxy.position.copy(mesh.position));
    root.getWorldQuaternion(proxy.quaternion);
    entity=world.createTransformEntity(proxy).addComponent(OneHandGrabbable,{translate:true,rotate:true});
  }
  function returnPrize() {
    detach();
    start.copy(toy.mesh.position);
    rotation.copy(toy.mesh.quaternion);
    age=0;
    state.phase='return';
    state.hand=null;
  }
  function draw(dt,t,hands,racing) {
    if(!toy) return;
    const mesh=toy.mesh;
    age+=dt;
    if(racing && state.phase!=='return') returnPrize();
    if(state.phase==='pop') {
      const u=clamp(age/.73);
      mesh.position.lerpVectors(origin,dest,1-(1-u)**3);
      mesh.position.y+=.092*Math.sin(Math.PI*u);
      mesh.scale.setScalar(width*(1-(1-u)**4+.09*Math.sin(Math.PI*u)));
      mesh.rotation.set(0,Math.PI*2*(1-u)**2,.13*Math.sin(Math.PI*u));
      if(u===1) offer(mesh);
    } else if(state.phase==='return') {
      const u=clamp(age/.64), f=u*u*(3-2*u);
      mesh.position.copy(start).lerp(dest.set(toy.x,toy.cy,shelfZ),f);
      mesh.position.y+=.075*Math.sin(u*Math.PI);
      mesh.quaternion.slerpQuaternions(rotation,identity,f);
      mesh.scale.setScalar(width+(shelfScale-width)*f);
      if(u===1) dock();
    } else if(entity?.hasComponent(Grabbed)) {
      const side=grab.getHolderHand(entity);
      let hand;
      for(const h of hands) if(h.id===side) hand=h;
      if(!hand) { returnPrize(); return; }
      if(!state.hand) hand.buzz?.(.18,35);
      state.phase='held'; state.hand=side;
      inverse.copy(root.matrixWorld).invert().multiply(proxy.matrixWorld);
      mesh.position.setFromMatrixPosition(inverse);
      mesh.quaternion.setFromRotationMatrix(inverse);
    } else if(state.phase==='held') {
      returnPrize();
    } else {
      mesh.position.copy(dest);
      mesh.position.y+=.009*Math.sin(3*t);
      if(proxy) root.localToWorld(proxy.position.copy(mesh.position));
    }
  }
  return {award,draw,state,dispose:dock};
}
