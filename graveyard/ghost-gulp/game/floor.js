import { Matrix4, Vector3 } from '@iwsdk/core';
import { inside, nearest, outline } from './outline.js';

export const CELL=.08;
const area=CELL*CELL;

// IWSDK owns the session. Only WebXR's bounded space exposes the Guardian
// polygon. Request once during warm-up, sample its *current* pose per flood.
export function boundaryReader(world) {
  let bounded;
  try {
    world?.session?.requestReferenceSpace('bounded-floor').then(b=>{bounded=b;},()=>{});
  } catch { /* Unsupported session. */ }
  return inverse=>{
    try {
      if(!bounded || bounded.boundsGeometry.length<3) return null;
      const pose=world.xrFrame.getPose(bounded,world.xrReferenceSpace);
      if(!pose) return null;
      const m=new Matrix4().fromArray(pose.transform.matrix).premultiply(inverse);
      const points=Array.from(bounded.boundsGeometry,p=>new Vector3(p.x,p.y??0,p.z).applyMatrix4(m));
      return points.every(p=>Number.isFinite(p.x+p.y+p.z))?points:null;
    } catch { return null; }
  };
}

function footprint(box,inverse) {
  const [x,y,z]=box.min,[X,,Z]=box.max;
  return [[x,z],[X,z],[X,Z],[x,Z]].map(([a,b])=>new Vector3(a,y,b).applyMatrix4(inverse));
}

const inset=(p,x,z)=>inside(p,x,z) && nearest(p,x,z).d>=.15;

// Morphological opening removes narrow passages without shaving another
// 16 cm off the whole room. Keep the union of all fitting discs.
function openDiscs(mask,nx,nz) {
  const disc=[],result=new Uint8Array(mask.length);
  for(let j=-2;j<=2;j++) for(let i=-2;i<=2;i++)
    if(i*i+j*j<=4) disc.push(j*nx+i);
  for(let j=2;j<nz-2;j++) for(let i=2;i<nx-2;i++) {
    const k=j*nx+i;
    if(disc.every(d=>mask[k+d])) for(const d of disc) result[k+d]=1;
  }
  return result;
}

function connected(mask,nx,distance) {
  const cells=[];
  for(let k=0;k<mask.length;k++) if(mask[k]) cells.push(k);
  if(!cells.length) return cells;
  cells.sort((a,b)=>distance[a]-distance[b]);
  function fill() {
    const queue=[cells[0]];
    mask[queue[0]]=0;
    function visit(k) {if(mask[k]) {mask[k]=0;queue.push(k);}}
    for(const k of queue) {
      if(k%nx) visit(k-1);
      if(k%nx<nx-1) visit(k+1);
      visit(k-nx);visit(k+nx);
    }
    return queue;
  }
  const piece=fill(),limit=Math.floor(10/area);
  if(piece.length<=limit) return piece;
  mask.fill(0);
  piece.sort((a,b)=>distance[a]-distance[b]);
  for(let i=0;i<limit;i++) mask[piece[i]]=1;
  return fill(); // trimming can disconnect a wing behind a table
}

export function playfield(eye,space={},world,room,inverse,bounds) {
  const f={eye,scanned:!!space.scanned,left:space.x0??-1.36,right:space.x1??1.36,
    front:Math.max(.30,space.z0??0),back:space.z1??2.5};
  outline(f,world,inverse);
  const y=f.outline?.[0].y,base=space.floorY??-1.35;
  f.y=(Math.abs(y-base)<=.10?y:base)+.005;
  const furniture=(room.furniture?.()??[]).filter(b=>b.min && b.max &&
    /table|desk|couch|sofa|bed|shelf|cabinet|counter/i.test(b.label)).map(b=>footprint(b,inverse));
  const valid=bounds?.length>=3 && bounds.every(p=>Number.isFinite(p.x+p.z)) && inside(bounds,eye.x,eye.z);
  function cut(fallback,guard) {
    const x0=fallback?Math.max(-1.2,f.left):f.left,z0=f.front;
    const x1=fallback?Math.min(1.2,f.right):f.right,z1=fallback?Math.min(2.30,f.back):f.back;
    const nx=Math.max(1,Math.floor((x1-x0)/CELL+1e-8)),nz=Math.max(1,Math.floor((z1-z0)/CELL+1e-8));
    const mask=new Uint8Array(nx*nz),distance=new Float32Array(nx*nz);
    let count=0;
    for(let k=0;k<mask.length;k++) {
      const x=x0+(k%nx+.5)*CELL,z=z0+(Math.floor(k/nx)+.5)*CELL;
      if(x>x1 || z>z1 || (f.outline && !inset(f.outline,x,z)) || (guard && !inset(bounds,x,z))) continue;
      count++;
      if(furniture.some(p=>inside(p,x,z) || nearest(p,x,z).d<.08)) continue;
      mask[k]=1;
      distance[k]=(x-eye.x)**2+(z-eye.z)**2;
    }
    if(guard && count*area<2.5) return cut(!f.scanned,false);
    const floor=openDiscs(mask,nx,nz);
    const cells=connected(floor,nx,distance);
    if(!fallback && cells.length*area<1.5) return cut(true,guard);
    floor.fill(0);
    for(const k of cells) floor[k]=1;
    return Object.assign(f,{x0,z0,nx,nz,floor,area:cells.length*area});
  }
  return cut(!f.scanned && !valid,valid);
}
