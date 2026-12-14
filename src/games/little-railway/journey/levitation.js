import * as T from 'three';
import {model} from './wayside.js';
import {clearance} from './room-route.js';

const stones=['NodeMoss','NodeRune','NodeSunstone'];
function placeholder(index){
  return model((add,drum,box)=>{
    box(0x733b26,0,-.012,0,.26,.024,.062);
    for(const x of [-.094,.094])box(0xe1a348,x,-.03,0,.018,.055,.065);
    drum([0x487460,0x536679,0x995125][index],-.054,.114,.062,.069,7);
    drum(0xe5ae58,-.07,.09,.086,.011,7);
    add(new T.OctahedronGeometry(.046),[0x8cffe0,0x6bdeb5,0xffcc63][index],0,-.087,0);
  });
}

// Prefer sleepers near extrema. Skip unsafe sockets rather than reshaping
// a railway for optional scenery, especially over the lower turn of a coil.
export function sockets(path,segments,context){
  const clear=clearance(context),selected=[];
  const rail=segments.filter(s=>s.idx>=0);
  const count=Math.min(6,Math.max(2,Math.round((path.room-.8)*context.scale/.93)+1));
  const spans=path.spec.bridge?[path.centre,...path.spans]:[];
  for(let j=0;j<count;j++){
    // Start from both gates on long tracks. Leave the biggest gap
    // around the central bridge, which already has a visual anchor.
    const step=Math.min(1/context.scale,(path.room-.82)/(count-1));
    const target=j<count/2?.41+step*j:path.room-.41-step*(count-1-j);
    let best,score=Infinity;
    for(const a of rail){
      const {s,p}=a,delta=Math.abs(s-target);
      if(delta>.47||s-(selected.at(-1)?.s??-Infinity)<.65/context.scale)continue;
      if(spans.some((u,i)=>Math.abs(u-s)<(i?.4:path.spec.span*path.spec.bays/2+.14)))continue;
      if(!clear(p,.17,.24,.02))continue;
      // Keep a broad yoke away from the tight entry into a climbing coil.
      if(Math.abs(a.pitch)>.18&&path.at(s-.19).lerp(path.at(s+.19),.5).distanceTo(p)>.024)continue;
      if(rail.some(b=>Math.abs(b.s-s)>.46&&b.p.y<p.y&&b.p.y>p.y-.58&&
        Math.hypot(b.p.x-p.x,b.p.z-p.z)<.34))continue;
      const bend=path.at(s-.13).lerp(path.at(s+.13),.5).distanceTo(p);
      const cost=delta-4*bend+.14*Math.abs(a.pitch);
      if(cost<score){score=cost;best=a}
    }
    if(best)selected.push(best);
  }
  return selected;
}

export function levitation(batch,kit){
  const pools={},dummy=new T.Object3D(),core=new T.Vector3();
  for(const [j,key] of [...stones,'RoofCap','Semaphore','ChimeCharm'].entries()){
    const mesh=kit?.getObjectByName('LR_'+key);
    if(!mesh&&j>=3)continue;
    const o=batch(mesh?mesh.geometry.clone():placeholder(j),0xffffff,8,false);
    if(mesh)o.material.map=mesh.material.map;
    else o.material.vertexColors=true;
    o.count=0;o.name='TrackKit '+key;pools[key]=o;
  }
  const batches=Object.values(pools);
  let nodes=[];
  function put(key,size){
    const o=pools[key];
    dummy.scale.setScalar(size);dummy.updateMatrix();
    o.setMatrixAt(o.count++,dummy.matrix);
  }
  function draw(bridge,starts,time,distance,glow){
    for(const o of batches)o.count=0;
    for(const {i,kind,p,yaw} of bridge.mounts){
      const start=bridge.starts[i];
      if(start==null||time<=start+.22)continue;
      dummy.position.copy(p);
      dummy.rotation.set(0,yaw,kind==='ChimeCharm'?.09*Math.sin(time*3+i):0);
      put(kind,Math.min(1,(time-start-.22)/.18));
    }
    for(let j=0;j<nodes.length;j++){
      const {idx,p,angle,pitch,s}=nodes[j];
      if(starts[idx]==null||time<=starts[idx]+.18)continue;
      const t=Math.min(1,(time-starts[idx]-.18)/.21),phase=time*2+j*2.4;
      dummy.position.copy(p);
      dummy.position.y-=.022+.016*(1+Math.sin(phase))*.5;
      dummy.rotation.set(pitch,angle+.13*Math.sin(3.6*j),0,'YXZ');
      put(stones[j%3],t);
      const pass=Math.max(0,1-Math.abs(distance-s)/.29);
      const y=dummy.position.y-.10*t;
      core.set(0,-.10,kit?.076:.043).applyMatrix4(dummy.matrix);
      glow(core.x,core.y,core.z,t*(.052+.011*Math.sin(phase*1.6)+pass*.045));
      if(pass)for(let k=0;k<5;k++){
        const a=k*2.4+phase;
        glow(p.x+.12*Math.cos(a),y+.06*Math.sin(2*a),p.z+.12*Math.sin(a),.012*pass);
      }
    }
    for(const o of batches)if(o.count)o.instanceMatrix.needsUpdate=true;
  }
  return {draw,reset(path,segments,context){nodes=sockets(path,segments,context)}};
}
