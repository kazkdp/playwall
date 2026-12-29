import { BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Mesh, MeshBasicMaterial, Vector3 } from 'three';

// Sample both real exhaust nozzles in road space. Distance travelled since
// emission moves the old samples towards the sill as the road scrolls by.
export function exhaustTrails(road) {
  const edges=[-.013,-.004,.004,.013];
  const limit=30, points=limit*2*4;
  const pos=new BufferAttribute(new Float32Array(points*3),3).setUsage(DynamicDrawUsage);
  const rgb=new BufferAttribute(new Float32Array(points*3),3).setUsage(DynamicDrawUsage);
  const geometry=new BufferGeometry(), indices=[];
  for (let i=0;i<limit-1;i++) for (let j=0;j<8;j++) {
    if (j%4===3) continue;
    const a=8*i+j;
    indices.push(a,a+8,a+1,a+8,a+9,a+1);
  }
  geometry.setAttribute('position',pos);
  geometry.setAttribute('color',rgb);
  geometry.setIndex(indices);
  const mesh=new Mesh(geometry,new MeshBasicMaterial({vertexColors:true,side:DoubleSide,toneMapped:false}));
  mesh.frustumCulled=false;
  mesh.visible=false;
  road.add(mesh);
  const path=Array.from({length:limit},()=>({
    center:new Vector3(), across:new Vector3(), d:0,t:0,power:0,
  }));
  let first=0, count=0, last=-1;
  return (s,model,t)=>{
    const c=s.cars[0];
    if (s.phase!=='racing' || c.d<last) count=0;
    last=c.d;
    if (c.boost && s.phase==='racing' && (!count || path[first].t!==t)) {
      first=(first+limit-1)%limit;
      count=Math.min(limit,count+1);
      const a=path[first], {position,quaternion}=model.root;
      a.center.copy(model.exhaust.position).applyQuaternion(model.body.quaternion)
        .add(model.body.position).applyQuaternion(quaternion).add(position);
      a.across.set(1,0,0).applyQuaternion(model.body.quaternion).applyQuaternion(quaternion);
      a.d=c.d;
      a.t=t;
      a.power=Math.min(1,c.boost*6)*(c.super ? 1.45 : 1);
    }
    let n=0;
    for (;n<count;n++) {
      const a=path[(first+n)%limit], z=a.center.z+c.d-a.d, age=(t-a.t)/.23;
      if (age>=1 || z>-.047) break;
      const fade=(1-age)*a.power;
      for (let j=0;j<8;j++) {
        const k=n*8+j, side=j<4?-1:1, edge=j%4, core=edge===1||edge===2;
        const x=.029*side+edges[edge]*fade;
        pos.setXYZ(k,a.center.x+x*a.across.x,a.center.y+x*a.across.y+(core ? .004 : 0),z+x*a.across.z);
        if (a.power>1) rgb.setXYZ(k,1,core?1:.22*fade,core?.43:.02);
        else rgb.setXYZ(k,core?fade:.02,core?1:.46*fade,1);
      }
    }
    count=n;
    mesh.visible=n>1;
    if (mesh.visible) {
      geometry.setDrawRange(0,36*(n-1));
      pos.needsUpdate=rgb.needsUpdate=true;
    }
  };
}
