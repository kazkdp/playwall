import * as T from 'three';

export function wayside(batch,scenery,skyHooks){
  // Use the local geometry only. The GLB node translations lay out the
  // artist's contact sheet and would move the rotor off its bearing.
  if(!scenery)return ()=>{};
  function pool(name,count){
    const asset=scenery.getObjectByName('LR_'+name);
    const o=batch(asset.geometry.clone(),0xffffff,count,false);
    o.name='Wayside '+name;
    o.material.map=asset.material.map;
    o.material.side=asset.material.side;
    o.count=0;
    return o;
  }
  const lights=pool('Pendant',36),bases=pool('Mill',2),wings=pool('Sails',2);
  const extras={};
  for(const name of ['Crown','PostLamp','Banner','Bell','Sock','Badge'])extras[name]=pool(name,name==='Bell'?6:4);
  const pools=[lights,bases,wings,...Object.values(extras)];
  const dummy=new T.Object3D(),bulb=new T.Vector3(),pivot=new T.Vector3();
  let phase=0;
  function put(o){
    dummy.updateMatrix();o.setMatrixAt(o.count++,dummy.matrix);
  }
  return function animate(fixtures,starts,now,dt,train,glow,room=[],railStarts=[]){
    for(const o of pools)o.count=0;
    phase+=dt*(1.32+.31*Math.sin(now*.97));
    const n=skyHooks?.length??0;
    for(let j=-n;j<fixtures.length+room.length;j++){
      const hanging=j>=fixtures.length;
      const {i,p,kind,size,yaw=0,swing=0}=j<0?skyHooks[j+n]:hanging?room[j-fixtures.length]:fixtures[j];
      const start=hanging?railStarts[i]:starts[i];
      if(j>=0&&start==null)continue;
      const t=j<0?1:Math.min(1,(now-start-.22)/.23);
      if(t<=0)continue;
      const scale=size*(1-(1-t)**3);
      const breeze=Math.exp(-train.distanceToSquared(p)*9);
      dummy.position.copy(p);dummy.scale.setScalar(scale);
      if(kind==='mill'){
        dummy.rotation.set(0,0,0);
        put(bases);
        dummy.position.add(pivot.set(0,.108,.049).multiplyScalar(scale));
        dummy.rotation.z=-phase-.24*breeze;
        put(wings);
      }else if(extras[kind]){
        dummy.rotation.set(0,yaw,0);
        if(kind==='Bell')dummy.rotation.z=swing+(.04+.28*breeze)*Math.sin(now*6);
        if(kind==='Banner')dummy.rotation.x=.04*Math.sin(now*2+i);
        if(kind==='Sock'){
          dummy.rotation.y=.23*Math.sin(now*1.8);
          dummy.rotation.z=.08*Math.sin(now*3.2)+.12*breeze;
          dummy.position.x-=.035*scale;
          dummy.position.add(pivot.set(.035*scale,0,0).applyQuaternion(dummy.quaternion));
        }
        put(extras[kind]);
        if(kind==='PostLamp'){
          bulb.set(.011,.099,0).applyMatrix4(dummy.matrix);
          glow(bulb.x,bulb.y,bulb.z,.047*scale);
        }
      }else{
        const sway=swing+.06*Math.sin(2.3*now+i)+.13*breeze*Math.sin(6*now+i);
        dummy.rotation.set(.052*Math.cos(now*1.7+i),0,sway);
        put(lights);
        bulb.set(0,-.059,0).applyMatrix4(dummy.matrix);
        glow(bulb.x,bulb.y,bulb.z,(j<0?.048:.073)*scale*(1+.36*breeze+.038*Math.sin(now*4+i)));
      }
    }
    for(const o of pools)if(o.count)o.instanceMatrix.needsUpdate=true;
  };
}
