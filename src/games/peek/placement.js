import { Box3, Matrix4, SceneUnderstandingSystem, Vector3, XRMesh, XRPlane } from '@iwsdk/core';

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

// Everything a portal must not stand on or in front of. Quest reports some
// furniture as labelled boxes and some only as a flat top (a table plane),
// so read both. A flat top blocks the whole column down to the floor.
export function furnitureBoxes(world,group,room,floor=-Infinity,top=Infinity) {
  group.updateWorldMatrix(true,false);
  const inverse=group.matrixWorld.clone().invert(),matrix=new Matrix4();
  const boxes=(room?.furniture?.()||[]).map(b=>new Box3(
    new Vector3().fromArray(b.min),new Vector3().fromArray(b.max)).applyMatrix4(inverse));
  const planes=world?.getSystem?.(SceneUnderstandingSystem)?.queries?.planeEntities?.entities;
  for(const e of planes||[]){
    const plane=e.getValue(XRPlane,'_plane'),obj=e.object3D;
    if(!obj || !plane?.polygon?.length || plane.orientation==='vertical')continue;
    const label=(plane.semanticLabel||'').toLowerCase();
    if(['wall','wall_face','floor','ceiling','door','window'].includes(label))continue;
    obj.updateWorldMatrix(true,false);
    matrix.multiplyMatrices(inverse,obj.matrixWorld);
    const box=new Box3().setFromPoints(Array.from(plane.polygon,
      q=>new Vector3(q.x,q.y??0,q.z).applyMatrix4(matrix)));
    // Leave out patches of floor or ceiling that carry no label.
    if(box.max.y<floor+.15 || box.min.y>top)continue;
    box.min.y=Math.min(box.min.y,floor);boxes.push(box);
  }
  return boxes;
}

const CELL=.1,GROW=3;
const cell=(x,z)=>Math.round(x/CELL)*10007+Math.round(z/CELL);
// Unlabelled things (a toy box, a chair pulled out) exist only in the room's
// scanned mesh. Mark the floor cells under any surface at body height, grown
// by 30 cm. Returns null when Quest gives no room mesh.
export function clutter(world,group,floor,top) {
  const meshes=world?.getSystem?.(SceneUnderstandingSystem)?.queries?.meshEntities?.entities;
  if(!meshes)return null;
  group.updateWorldMatrix(true,false);
  const inverse=group.matrixWorld.clone().invert(),matrix=new Matrix4();
  const hit=new Map();
  for(const e of meshes){
    if(e.getValue(XRMesh,'isBounded3D'))continue;
    const geo=e.object3D?.geometry,pos=geo?.attributes?.position,index=geo?.index;
    if(!pos)continue;
    e.object3D.updateWorldMatrix(true,false);
    matrix.multiplyMatrices(inverse,e.object3D.matrixWorld);
    const p=Array.from({length:pos.count},(_,i)=>new Vector3().fromBufferAttribute(pos,i).applyMatrix4(matrix));
    for(let i=0,n=index?index.count:pos.count;i+2<n;i+=3){
      const [a,b,c]=[0,1,2].map(k=>p[index?index.getX(i+k):i+k]);
      if(Math.max(a.y,b.y,c.y)<floor+.3 || Math.min(a.y,b.y,c.y)>top)continue;
      const size=Math.max(a.distanceTo(b),b.distanceTo(c),c.distanceTo(a));
      const steps=Math.min(80,Math.max(1,Math.ceil(size/CELL)));
      for(let u=0;u<=steps;u++)for(let v=0;u+v<=steps;v++){
        const s=u/steps,t=v/steps,y=a.y+(b.y-a.y)*s+(c.y-a.y)*t;
        if(y<floor+.3 || y>top)continue;
        const x=a.x+(b.x-a.x)*s+(c.x-a.x)*t,z=a.z+(b.z-a.z)*s+(c.z-a.z)*t;
        hit.set(cell(x,z),[Math.round(x/CELL),Math.round(z/CELL)]);
      }
    }
  }
  if(!hit.size)return null;
  const grown=new Set();
  for(const [x,z] of hit.values())for(let i=-GROW;i<=GROW;i++)for(let j=-GROW;j<=GROW;j++)
    if(i*i+j*j<=GROW*GROW)grown.add((x+i)*10007+z+j);
  return {has:(x,z)=>grown.has(cell(x,z))};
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

function fits(p,space,edges){
  const margin=BOX_GAP;
  if(space?.scanned && Math.min(p.x-space.x0,space.x1-p.x,p.z-space.z0,space.z1-p.z)<margin)return false;
  return !edges.some(edge=>gap(p,edge)<WALL_GAP);
}

// Advance once along each bearing. A blocked approach rules out everything
// beyond it, even if the scan box extends into a second room.
function route(eye,yaw,boxes,edges,stationary,mess,low){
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
      // The player already stands clear, so start a step away from them.
      if(checked>.4 && mess?.has(q.x,q.z))return false;
      for(const b of boxes){
        if(b.max.y<low || b.min.y>eye.y+.4)continue;
        if(q.x>b.min.x-pad && q.x<b.max.x+pad && q.z>b.min.z-pad && q.z<b.max.z+pad)return false;
      }
    }
    return true;
  };
}

// The whole width of an opening has to be off the furniture, at any height:
// a portal floating above a table still counts as standing on it.
function offFurniture(g,eye,boxes,mess,low,half=.4) {
  for(let t=-1;t<=1;t+=.25){
    const x=g.x+t*half*Math.cos(g.yaw),z=g.z-t*half*Math.sin(g.yaw);
    if(mess?.has(x,z))return false;
    if(boxes.some(b=>b.max.y>=low && b.min.y<=eye.y+.4 &&
      x>b.min.x-.06 && x<b.max.x+.06 && z>b.min.z-.06 && z<b.max.z+.06))return false;
  }
  return true;
}
// The openings straight ahead of the player run out quickly in a furnished
// room. Fill in with places they can walk to around the furniture: flood the
// free floor from their feet, then look for spots with a clear step up to the
// opening and clear room behind it. Never past a wall or into another room.
const STEP=.2,BODY=.34,STEP_UP=.75;
const side=(u,v,w)=>(v.x-u.x)*(w.z-u.z)-(v.z-u.z)*(w.x-u.x);
const walled=(p,q,edges)=>edges.some(([a,b])=>side(a,b,p)*side(a,b,q)<0 && side(p,q,a)*side(p,q,b)<0);
function around(eye,space,boxes,edges,mess,low) {
  const cols=Math.floor((space.x1-space.x0)/STEP)+1,rows=Math.floor((space.z1-space.z0)/STEP)+1;
  if(!(cols>1 && rows>1 && cols*rows<4000))return [];
  const solid=boxes.filter(b=>b.max.y>=low && b.min.y<=eye.y+.4);
  const free=new Uint8Array(cols*rows),seen=new Uint8Array(cols*rows),queue=[];
  let near=-1,best=.6;
  for(let i=0;i<free.length;i++){
    const p={x:space.x0+(i%cols)*STEP,z:space.z0+Math.floor(i/cols)*STEP};
    if(mess?.has(p.x,p.z) || solid.some(b=>p.x>b.min.x-BODY && p.x<b.max.x+BODY && p.z>b.min.z-BODY && p.z<b.max.z+BODY)
      || edges.some(e=>gap(p,e)<BODY))continue;
    free[i]=1;
    const d=Math.hypot(p.x-eye.x,p.z-eye.z);
    if(d<best && !walled(eye,p,edges)){best=d;near=i;}
  }
  if(near<0)return [];
  seen[near]=1;queue.push(near);
  for(let k=0;k<queue.length;k++){
    const i=queue[k],x=i%cols;
    for(const j of [x?i-1:-1,x<cols-1?i+1:-1,i-cols,i+cols])
      if(j>=0 && j<free.length && free[j] && !seen[j]){seen[j]=1;queue.push(j);}
  }
  const open=(x,z)=>{
    const c=Math.round((x-space.x0)/STEP),r=Math.round((z-space.z0)/STEP);
    return c>=0 && c<cols && r>=0 && r<rows && seen[r*cols+c];
  };
  const found=[];
  for(const i of queue){
    const x=space.x0+(i%cols)*STEP,z=space.z0+Math.floor(i/cols)*STEP;
    if(Math.hypot(x-eye.x,z-eye.z)<.79 || !fits({x,z},space,edges) || walled(eye,{x,z},edges))continue;
    const facing=Math.atan2(eye.x-x,eye.z-z);
    for(let k=0;k<8;k++){
      const yaw=facing+k*Math.PI/4,dx=Math.sin(yaw),dz=Math.cos(yaw);
      let clear=true;
      for(let t=-(RECESS+TAG_DEPTH);clear && t<=STEP_UP;t+=.1)clear=open(x+dx*t,z+dz*t);
      const g={x,y:eye.y-.035,z,yaw,windowOnly:false};
      if(clear && offFurniture(g,eye,boxes,mess,low))found.push({g,towards:Math.cos(yaw-facing)});
    }
  }
  return found;
}
// An opening must not stand in the step up to another one.
function crowds(a,b) {
  const step=[a,{x:a.x+Math.sin(a.yaw)*STEP_UP,z:a.z+Math.cos(a.yaw)*STEP_UP}];
  return gap(b,step)<.6;
}

// Without `shuffle` the first opening is straight ahead. A new round passes a
// random source and the old places, so the portals come up somewhere else.
export function layout(eye,space,boxes=[],heading=0,edges=[],{mess=null,shuffle=null,avoid=[],count=5}={}) {
  const gates=[];
  // Rugs and floor patches don't count, also for a child or a seated player.
  const low=Math.max(eye.y-1.45,(space?.floorY??-Infinity)+.15);
  function candidate(angle,r,windowOnly){
    const yaw=angle+heading;
    return {x:eye.x-Math.sin(yaw)*r,y:eye.y-.035,z:eye.z-Math.cos(yaw)*r,yaw,windowOnly};
  }
  // Prefer a fresh position even over a far corner. Only reuse ground
  // if no other safe candidate can fill that place.
  const reused=(g,r)=>avoid.some(o=>Math.hypot(o.x-g.x,o.z-g.z)<r);
  function add(g){
    g.halfWidth=g.windowOnly?.29:.35;
    g.halfHeight=g.windowOnly?.43:.81;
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
      const free=route(eye,heading+angle,boxes,edges,false,mess,low);
      for(let r=.79;r<=extent;r+=.1){
        if(!free(r))break;
        const g=candidate(angle,r,false);
        if(fits(g,space,edges) && offFurniture(g,eye,boxes,mess,low))candidates.push({g,r,distance:Infinity,alignment:-1,
          bias:(shuffle?.35*shuffle():0)-(reused(g,.48)?20:0)});
      }
    }
    // Each choice updates the distance to the nearest selected portal.
    // Compare only against the newest one, even for large scans.
    let last=null;
    while(gates.length<count){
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
        const value=last ? c.distance-.68*c.alignment+c.bias
          : shuffle ? 4*c.bias-.14*Math.abs(r-1.6)
          : 3*Math.cos(g.yaw-heading)-.14*Math.abs(r-1.32);
        if(value>score){best=c;score=value;}
      }
      if(!best)break;
      add(best.g);last=best;
    }
  }
  if(space?.scanned && !space.tooClose && gates.length<count){
    let spots=around(eye,space,boxes,edges,mess,low);
    while(gates.length<count){
      let best=null,score=-Infinity;
      spots=spots.filter(({g})=>gates.every(o=>Math.hypot(o.x-g.x,o.z-g.z)>.94 && !crowds(g,o) && !crowds(o,g)));
      for(const c of spots){
        const {g}=c;
        let apart=3;
        for(const o of gates)apart=Math.min(apart,Math.hypot(o.x-g.x,o.z-g.z));
        const value=apart+.7*c.towards+(shuffle?.35*shuffle():0)
          -(reused(g,.48)?20:0);
        if(value>score){best=c;score=value;}
      }
      if(!best)break;
      add(best.g);
    }
  }
  // Compact play uses a deliberate hand gesture. Never put a full-depth
  // portal against a wall just to fill a quota or keep the first one ahead.
  if(gates.length<2){
    gates.length=0;
    // Keep a clear line even for a remote reach. If completely boxed in,
    // wait for a fresh scan instead of falling back onto furniture.
    const offset=shuffle ? .48+shuffle()*.32 : 0;
    const candidates=[];
    for(let i=0;i<60;i++){
      const angle=offset+i*Math.PI/30;
      for(const r of [.64,.54,.43]){
        const g=candidate(angle,r,true);
        if(!fits(g,space,edges) || !route(eye,g.yaw,boxes,edges,true,mess,low)(r))continue;
        if(offFurniture(g,eye,boxes,mess,low,.30)){candidates.push(g);break;}
      }
    }
    if(avoid.length)candidates.sort((a,b)=>Number(reused(a,.26))-Number(reused(b,.26)));
    for(const g of candidates){
      if(gates.every(o=>Math.hypot(o.x-g.x,o.z-g.z)>.6))add(g);
      if(gates.length===count)break;
    }
  }
  return gates;
}

// A bolt is optional. Check the whole arm path, including the lateral
// flutter and the player's hand, against the same scan used for placement.
export function clearReach(eye,point,{area,edges,boxes,mess}){
  for(let step=0;step<=6;step++){
    const x=eye.x+(point.x-eye.x)*step/6,z=eye.z+(point.z-eye.z)*step/6;
    if(area?.scanned && Math.min(x-area.x0,area.x1-x,z-area.z0,area.z1-z)<0)return false;
    if(edges.some(e=>gap({x,z},e)<.32) || mess?.has(x,z))return false;
    if(boxes.some(b=>b.max.y>eye.y-.55 && b.min.y<eye.y+.25 &&
      x>b.min.x-.3 && x<b.max.x+.3 && z>b.min.z-.3 && z<b.max.z+.3))return false;
  }
  return true;
}
