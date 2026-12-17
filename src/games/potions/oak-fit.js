// PP15 master coordinates, wall-local metres. See Tools/fit.py in the
// artist kit. Never deform an already fitted mesh on a rack change.
import { Vector3 } from 'three';
import { lanternSeat, wallFit } from './wall-fit.js';
import { MASTER_W, MASTER_H } from './bank-oak.js';

const {min,max,abs,round}=Math;

// Weld by position only for the connectivity query. Never merge the UVs
// in the renderer. The contract specifies one connected trunk and hollow.
function trunkFaces(geometry) {
  const p=geometry.attributes.position,ix=geometry.index.array;
  const parent=new Int32Array(p.count),seen=new Map();
  function root(i) {
    while(i!==parent[i]) i=parent[i]=parent[parent[i]];
    return i;
  }
  for(let i=0;i<p.count;i++) {
    const key=[p.getX(i),p.getY(i),p.getZ(i)].map(x=>round(x*1e5)).join(',');
    if(!seen.has(key)) seen.set(key,i);
    parent[i]=seen.get(key);
  }
  for(let i=0;i<ix.length;i+=3) {
    const a=root(ix[i]);
    parent[root(ix[i+1])]=a;
    parent[root(ix[i+2])]=a;
  }
  // Pick the tallest continuous part, even if the leaves have more faces.
  const ranges=new Map();
  let trunk,span=-1;
  for(const i of ix) {
    const key=root(i),y=p.getY(i);
    if(!ranges.has(key)) ranges.set(key,[y,y]);
    const r=ranges.get(key);
    r[0]=min(r[0],y); r[1]=max(r[1],y);
    if(r[1]-r[0]>span) { span=r[1]-r[0]; trunk=key; }
  }
  return ix.filter(i=>root(i)===trunk);
}

// Keep the original positions, split normals, tangent frame and UVs.
// Plant directly on the sculpt. bankOak places the complete assembly.
export function fitOak(source) {
  const geo=source.clone();
  geo.userData.barkIndex=trunkFaces(source);
  geo.setAttribute('cambium',source.attributes.position.clone());
  // The shipped UV seams include tangents slightly out of plane.
  // Restore orthogonality without changing the authored handedness.
  const {normal,tangent}=geo.attributes;
  const n=new Vector3(),t=new Vector3();
  for(let i=0;i<tangent.count;i++) {
    n.fromBufferAttribute(normal,i).normalize();
    t.fromBufferAttribute(tangent,i);
    t.addScaledVector(n,-n.dot(t)).normalize();
    tangent.setXYZ(i,t.x,t.y,t.z);
  }
  geo.computeBoundingBox();
  return geo;
}

// Query only fitted wood. Return null between the branches. All contact
// tests happen during assembly or rack placement, never in the render loop.
export function oakAnchors(geo) {
  const w=MASTER_W,h=MASTER_H;
  const p=geo.attributes.position, ix=geo.userData.barkIndex??geo.index.array;
  // Buckets keep repeated root and fork queries local to a few bark plates.
  const strips=new Map(),strip=y=>Math.floor(y*32);
  for(let i=0;i<ix.length;i+=3) {
    const a=p.getY(ix[i]),b=p.getY(ix[i+1]),c=p.getY(ix[i+2]);
    for(let j=strip(min(a,b,c));j<=strip(max(a,b,c));j++) {
      if(!strips.has(j)) strips.set(j,[]);
      strips.get(j).push(i);
    }
  }
  function contact(x,y,normal) {
    let z=-Infinity;
    for(const i of strips.get(strip(y))??[]) {
      const a=ix[i],b=ix[i+1],c=ix[i+2],ax=p.getX(a),ay=p.getY(a);
      const dx=p.getX(b)-ax,dy=p.getY(b)-ay,ex=p.getX(c)-ax,ey=p.getY(c)-ay;
      const det=dx*ey-dy*ex;
      if(abs(det)<1e-10) continue;
      const u=((x-ax)*ey-(y-ay)*ex)/det,v=((y-ay)*dx-(x-ax)*dy)/det;
      if(u<0 || v<0 || u+v>1) continue;
      const depth=p.getZ(a)*(1-u-v)+p.getZ(b)*u+p.getZ(c)*v;
      if(depth<=z) continue;
      z=depth;
      if(normal) {
        const dz=p.getZ(b)-p.getZ(a),ez=p.getZ(c)-p.getZ(a);
        normal.set(dy*ez-dz*ey,dz*ex-dx*ez,det).multiplyScalar(Math.sign(det)).normalize();
      }
    }
    return Number.isFinite(z) ? new Vector3(x,y,z) : null;
  }
  function socket(x,y) {
    for(const dy of [0,-.009,.009,-.018,.018]) {
      const hit=contact(x,y+dy);
      if(hit) return hit;
    }
    return null;
  }
  // Preserve the two gaps in the original foliage silhouette.
  const home=new Vector3(w/2+.045,0,.055);
  const lights=[-1,1].map(side=>lanternSeat(side,w,h,home));
  return {contact,socket,lights,
    wood:geo,heart:new Vector3(...wallFit(w,h).heart)};
}
