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

// Keep the same clearance to the nearest props at maximum lean. The
// checked path continues to the final high-five position beyond the seam.
export const MAX_LEAN=.30;
export const RECESS=MAX_LEAN-.03;
export const TAG_DEPTH=.288;
const WALL_GAP=1;
const BOX_GAP=.76; // PlayWall already pads its scan rectangle by 25 cm.

function fits(p,space,edges,stationary){
  const margin=stationary ? .14 : BOX_GAP;
  if(space?.scanned && Math.min(p.x-space.x0,space.x1-p.x,p.z-space.z0,space.z1-p.z)<margin)return false;
  return !edges.some(edge=>gap(p,edge)<(stationary ? .36 : WALL_GAP));
}

// Advance once along each bearing. A blocked approach rules out everything
// beyond it, even if the scan box extends into a second room.
function route(eye,yaw,boxes,edges,stationary){
  const dx=-Math.sin(yaw),dz=-Math.cos(yaw);
  const q={x:eye.x,z:eye.z};
  let checked=0;
  return radius=>{
    const end=radius+(stationary?0:RECESS+TAG_DEPTH);
    while(checked<end){
      checked=Math.min(checked+.1,end);
      q.x=eye.x+dx*checked;q.z=eye.z+dz*checked;
      const pad=stationary ? .12 : Math.min(.46,.12+checked*.72);
      if(edges.some(edge=>gap(q,edge)<pad))return false;
      for(const b of boxes){
        if(b.max.y<eye.y-1.45 || b.min.y>eye.y+.4)continue;
        if(q.x>b.min.x-pad && q.x<b.max.x+pad && q.z>b.min.z-pad && q.z<b.max.z+pad)return false;
      }
    }
    return true;
  };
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
    g.approachLength=Math.hypot(g.x-eye.x,g.z-eye.z);
    g.halfWidth=widths[i];
    g.halfHeight=heights[i];
    if(Number.isFinite(space?.ceilY))g.halfHeight=Math.min(g.halfHeight,Math.max(.52,space.ceilY-g.y-.08));
    gates.push(g);
  }
  // Keep the demonstration close. For the rest of the hunt, sample the
  // usable room all the way to the bounds, including off-centre starts.
  if(space?.scanned && !space.tooClose){
    const candidates=[];
    const extent=Math.hypot(Math.max(Math.abs(eye.x-space.x0),Math.abs(eye.x-space.x1)),
      Math.max(Math.abs(eye.z-space.z0),Math.abs(eye.z-space.z1)));
    for(let i=0;i<60 && Number.isFinite(extent);i++){
      const angle=i*Math.PI/30;
      const free=route(eye,heading+angle,boxes,edges,false);
      for(let r=.79;r<=extent;r+=.1){
        if(!free(r))break;
        const g=candidate(angle,r,false);
        if(fits(g,space,edges,false))candidates.push({g,r,distance:Infinity,alignment:-1});
      }
    }
    // Each choice updates the distance to the nearest selected portal.
    // Compare only against the newest one, even for large scans.
    let last=null;
    while(gates.length<10){
      let best=null,score=-Infinity;
      for(const c of candidates){
        if(c.distance<=.94)continue;
        const {g,r}=c;
        if(last){
          const angle=g.yaw-last.g.yaw,dot=Math.cos(angle);
          // Keep the path to a distant opening clear of nearer ones.
          // Widely spaced gates can share a narrower angular sector.
          if(dot>.87 && Math.min(r,last.r)*Math.abs(Math.sin(angle))<.81){
            c.distance=0;continue;
          }
          c.distance=Math.min(c.distance,Math.hypot(g.x-last.g.x,g.z-last.g.z));
          if(c.distance<=.94)continue;
          c.alignment=Math.max(c.alignment,dot);
        }
        const value=last ? c.distance-.68*c.alignment : 3*Math.cos(g.yaw-heading)-.14*Math.abs(r-1.32);
        if(value>score){best=c;score=value;}
      }
      if(!best)break;
      add(best.g);last=best;
    }
  }
  // Compact play uses a deliberate hand gesture. Never put a full-depth
  // portal against a wall just to fill a quota or keep the first one ahead.
  if(gates.length<2){
    gates.length=0;
    for(const a of [0,1.27,-1.27,2.54,-2.54]){
      const g=candidate(a,.64,true);
      if(fits(g,space,edges,true) && route(eye,g.yaw,boxes,edges,true)(.64))add(g);
      if(gates.length===3)break;
    }
    // In a fully obstructed scan use a single remote-only window. No
    // walking or leaning is needed and the theme changes after every tag.
    if(!gates.length)add(candidate(0,.54,true));
  }
  return gates;
}
