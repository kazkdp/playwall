import { Matrix4, SceneUnderstandingSystem, Vector3, XRPlane } from '@iwsdk/core';

// The play-space rectangle can span several rooms. Keep the individual
// plane edges too, so a diagonal wall or the inside of an L blocks travel.
export function roomEdges(world,group) {
  const edges=[];
  const planes=world?.getSystem?.(SceneUnderstandingSystem)?.queries?.planeEntities?.entities;
  if(!planes)return edges;
  group.updateWorldMatrix(true,false);
  const inverse=group.matrixWorld.clone().invert(),matrix=new Matrix4();
  for(const e of planes){
    const plane=e.getValue(XRPlane,'_plane'),obj=e.object3D;
    if(!obj || !plane?.polygon?.length)continue;
    const label=(plane.semanticLabel||'').toLowerCase();
    if(plane.orientation!=='vertical' && !['wall','wall_face','floor','door','window'].includes(label))continue;
    obj.updateWorldMatrix(true,false);
    matrix.multiplyMatrices(inverse,obj.matrixWorld);
    const pts=Array.from(plane.polygon,p=>new Vector3(p.x,p.y??0,p.z).applyMatrix4(matrix));
    for(let j=0;j<pts.length;j++){
      const a=pts[j],b=pts[(j+1)%pts.length];
      if(Math.hypot(a.x-b.x,a.z-b.z)>.01)edges.push([a,b]);
    }
  }
  return edges;
}

function gap(p,[a,b]){
  const x=b.x-a.x,z=b.z-a.z;
  const t=Math.min(1,Math.max(0,((p.x-a.x)*x+(p.z-a.z)*z)/(x*x+z*z)));
  return Math.hypot(p.x-a.x-t*x,p.z-a.z-t*z);
}

function clear(eye,p,space,boxes,edges,stationary){
  // The shared rectangle already has padding. Real scan edges do not.
  const margin=stationary ? .14 : .76;
  if(space?.scanned && Math.min(p.x-space.x0,space.x1-p.x,p.z-space.z0,space.z1-p.z)<margin)return false;
  if(edges.some(edge=>gap(p,edge)<(stationary ? .36 : 1)))return false;
  const reach=stationary?0:.48;
  const dx=p.x-eye.x-Math.sin(p.yaw)*reach,dz=p.z-eye.z-Math.cos(p.yaw)*reach;
  // Sample the whole route at most 10 cm apart, including a hand reach
  // on the other side. Allow for sideways head movement and the rim.
  const steps=Math.ceil(Math.hypot(dx,dz)*10);
  for(let i=1;i<=steps;i++){
    const q={x:eye.x+dx*i/steps,z:eye.z+dz*i/steps};
    const pad=stationary ? .12 : Math.min(.46,.12+i*.067);
    if(edges.some(edge=>gap(q,edge)<pad))return false;
    for(const b of boxes){
      if(b.max.y<eye.y-1.45 || b.min.y>eye.y+.4)continue;
      if(q.x>b.min.x-pad && q.x<b.max.x+pad && q.z>b.min.z-pad && q.z<b.max.z+pad)return false;
    }
  }
  return true;
}

const widths=[.35,.302,.396,.326,.37];
const heights=[.81,.66,.94,.76,.88];
export function layout(eye,space,boxes=[],heading=0,edges=[]) {
  const gates=[];
  function candidate(angle,r,windowOnly){
    const yaw=angle+heading;
    return {x:eye.x-Math.sin(yaw)*r,y:eye.y-.035,z:eye.z-Math.cos(yaw)*r,yaw,windowOnly};
  }
  function add(g){
    const i=gates.length%widths.length;
    g.halfWidth=widths[i];
    g.halfHeight=heights[i];
    if(Number.isFinite(space?.ceilY))g.halfHeight=Math.min(g.halfHeight,Math.max(.52,space.ceilY-g.y-.08));
    gates.push(g);
  }
  // Try several depths on every bearing. Start near the initial heading,
  // then fill the largest gaps, avoiding two openings on the same approach.
  if(space?.scanned && !space.tooClose){
    const candidates=[];
    for(let i=0;i<40;i++){
      for(const r of [1.32,1.77,1.05,.79]){
        const g=candidate(i*Math.PI/20,r,false);
        if(clear(eye,g,space,boxes,edges,false))candidates.push(g);
      }
    }
    // A big clear room fits a staggered decagon. Greedy bisection
    // would split the same floor into eight equal sectors too soon.
    const ring=Array.from({length:10},(_,i)=>candidate(i*Math.PI/5,i%2?1.77:1.32,false));
    if(ring.every(g=>clear(eye,g,space,boxes,edges,false)))ring.forEach(add);
    while(gates.length<10){
      let best=null,score=-Infinity;
      for(const c of candidates){
        let distance=Infinity,alignment=-1;
        for(const other of gates){
          distance=Math.min(distance,Math.hypot(c.x-other.x,c.z-other.z));
          alignment=Math.max(alignment,Math.cos(c.yaw-other.yaw));
        }
        if(distance<.94 || alignment>.87)continue;
        const r=Math.hypot(c.x-eye.x,c.z-eye.z);
        const value=gates.length ? Math.min(distance,2.2)-alignment*.45-.18*Math.abs(r-1.45)
          : 3*Math.cos(c.yaw-heading)-.14*Math.abs(r-1.32);
        if(value>score){best=c;score=value;}
      }
      if(!best)break;
      add(best);
    }
  }
  // Compact play uses a deliberate hand gesture. Never put a full-depth
  // portal against a wall just to fill a quota or keep the first one ahead.
  if(gates.length<2){
    gates.length=0;
    for(const a of [0,1.27,-1.27,2.54,-2.54]){
      const g=candidate(a,.64,true);
      if(clear(eye,g,space,boxes,edges,true))add(g);
      if(gates.length===3)break;
    }
    // In a fully obstructed scan use a single remote-only window. No
    // walking or leaning is needed and the theme changes after every tag.
    if(!gates.length)add(candidate(0,.54,true));
  }
  return gates;
}
