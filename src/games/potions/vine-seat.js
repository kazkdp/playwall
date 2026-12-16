// Project the wall portion of each vine onto the fitted wood once, when
// the GLB arrives. All queries are wall-local. No viewer or room raycasts.
import { CatmullRomCurve3, Quaternion, Vector3 } from 'three';

export const WOOD_RINGS=64;
// Probe between rings so that narrow ridges do not pull neighbouring
// joints away from the trunk. The mesh resolution stays unchanged.
const PROBES=WOOD_RINGS*2;

// Index the queries by X. A triangle only visits columns
// intersecting its bounds. Keep the foremost hit at each point.
function barkDepth(tree,points) {
  const columns=new Map(), stride=40;
  for(const p of points) {
    const i=Math.floor(p.x*stride);
    if(!columns.has(i)) columns.set(i,[]);
    columns.get(i).push(p);
  }
  const xyz=tree.attributes.position.array, ix=tree.index.array;
  for(let i=0;i<ix.length;i+=3) {
    const a=3*ix[i],b=3*ix[i+1],c=3*ix[i+2];
    const x=xyz[a],y=xyz[a+1],z=xyz[a+2];
    const dx=xyz[b]-x,dy=xyz[b+1]-y,ex=xyz[c]-x,ey=xyz[c+1]-y;
    const det=dx*ey-dy*ex;
    if(Math.abs(det)<1e-10) continue;
    const left=Math.floor(Math.min(x,xyz[b],xyz[c])*stride);
    const right=Math.floor(Math.max(x,xyz[b],xyz[c])*stride);
    for(let j=left;j<=right;j++) {
      const list=columns.get(j);
      if(!list) continue;
      for(const p of list) {
        const u=((p.x-x)*ey-(p.y-y)*ex)/det;
        if(u<0 || u>1) continue;
        const v=((p.y-y)*dx-(p.x-x)*dy)/det;
        if(v<0 || v+u>1) continue;
        p.hit=Math.max(p.hit,z+(xyz[b+2]-z)*u+(xyz[c+2]-z)*v);
      }
    }
  }
}

// The first point is buried in the hollow. Ease off the surface over
// the crown, retaining the final approach to the fork and its tangent.
function fitStem(route,points) {
  const depth=points.map(p=>Number.isFinite(p.hit) ? Math.min(.072,p.hit-.002) : p.z);
  for(let i=1;i<points.length-1;i++) {
    const p=points[i], t=i/PROBES;
    const seat=.22*depth[i-1]+.56*depth[i]+.22*depth[i+1];
    const u=Math.max(0,Math.min(1,(.90-t)/.21,i/6));
    p.z+=(seat-p.z)*u*u*(3-2*u);
  }
  // Preserve the original travel time to the fork. Resample the new
  // centreline by distance for both the moving light and the wood.
  route.stem=new CatmullRomCurve3(points);
}

export function seatVines(tree,geometry,bindings) {
  const {position,joint,routeUV}=geometry.attributes;
  const queries=bindings.map(({route})=>Array.from({length:PROBES+1},(_,i)=>{
    const p=route.stem.getPointAt(i/PROBES);
    p.hit=-Infinity;
    return p;
  }));
  barkDepth(tree,queries.flat());
  const turn=new Quaternion(),offset=new Vector3(),centre=new Vector3(),old=new Vector3();
  bindings.forEach(({route,first,end,leaves,leafEnd},k)=>{
    const original=route.stem;
    fitStem(route,queries[k]);
    let last=-1;
    for(const [start,limit] of [[first,end],[leaves,leafEnd]]) for(let i=start;i<limit;i++) {
      const d=routeUV.getY(i)/route.split;
      if(d!==last) {
        route.stem.getPointAt(d,centre);
        turn.setFromUnitVectors(original.getTangentAt(d),route.stem.getTangentAt(d));
        last=d;
      }
      old.fromBufferAttribute(joint,i);
      offset.fromBufferAttribute(position,i).sub(old).applyQuaternion(turn).add(centre);
      joint.setXYZ(i,centre.x,centre.y,centre.z);
      position.setXYZ(i,offset.x,offset.y,offset.z);
    }
  });
  position.needsUpdate=joint.needsUpdate=true;
  geometry.computeBoundingSphere();
}
