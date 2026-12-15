import * as T from 'three';

// Attach the hanging eye to the parent building. These anchors are
// stationary, so resolve their transforms only once when the world loads.
export function hang(hooks,base,x,y,z,size){
  const p=new T.Vector3(x,y,z);
  if(base)p.applyQuaternion(base.quaternion).add(base.position);
  hooks.push({i:hooks.length,p,kind:'pendant',size});
}

export function wayside(batch,scenery,skyHooks){
  // The GLB node translations only lay out the artist's contact sheet.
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
  const lights=pool('Pendant',12);
  const paper=new T.Color();
  lights.setColorAt(0,paper);
  const extras={};
  for(const name of ['Crown','PostLamp','Banner','Bell','Sock'])extras[name]=pool(name,name==='Bell'?6:4);
  const pools=[lights,...Object.values(extras)];
  const dummy=new T.Object3D(),bulb=new T.Vector3(),pivot=new T.Vector3();
  function put(o){
    dummy.updateMatrix();o.setMatrixAt(o.count++,dummy.matrix);
  }
  return function animate(fixtures,starts,now,train,glow,gust=0,dusk=0){
    for(const o of pools)o.count=0;
    const n=skyHooks?.length??0;
    for(let j=-n;j<fixtures.length;j++){
      const {i,p,kind,size,yaw=0}=j<0?skyHooks[j+n]:fixtures[j];
      const start=starts[i];
      if(j>=0&&start==null)continue;
      const t=j<0?1:Math.min(1,(now-start-.22)/.23);
      if(t<=0)continue;
      const scale=size*(1-(1-t)**3);
      const breeze=Math.exp(-train.distanceToSquared(p)*9);
      dummy.position.copy(p);dummy.scale.setScalar(scale);
      if(extras[kind]){
        dummy.rotation.set(0,yaw,0);
        if(kind==='Bell')dummy.rotation.z=(.04+.28*breeze)*Math.sin(now*6);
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
      }else if(kind==='pendant'){
        // A breeze reaches the downwind eaves a little later. Individual
        // cord lengths vary the period, with one small kick from the train.
        const t=now-.29*p.x+.12*p.z;
        const phase=t*(2.27-.31*scale)+i*2.13;
        const air=.05+.142*gust;
        const sway=air*Math.sin(phase)+.038*gust+.094*breeze*Math.sin(5*t+i);
        dummy.rotation.set((.028+.041*gust)*Math.cos(phase*.71),0,sway);
        const light=.85+.36*dusk+.045*Math.sin(phase+.37);
        lights.setColorAt(lights.count,paper.setRGB(light,light*.94,light*.91));
        put(lights);
        bulb.set(0,-.059,0).applyMatrix4(dummy.matrix);
        glow(bulb.x,bulb.y,bulb.z,.057*scale*light*(1+.21*breeze));
      }
    }
    if(lights.count)lights.instanceColor.needsUpdate=true;
    for(const o of pools)if(o.count)o.instanceMatrix.needsUpdate=true;
  };
}
