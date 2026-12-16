// Fit the wall part once when the GLB arrives. Work in wall metres, so
// neither the room scan nor the player's head can move a rooted stem.
import { CatmullRomCurve3, Quaternion, Triangle, Vector3 } from 'three';

export const WOOD_RINGS=64;
const PROBES=WOOD_RINGS*2;

// Bucket queries by X and reject triangles outside the vertical band.
// The first pass looks straight into the wall. The second includes the
// sides of ridges where the closest surface can be almost vertical.
function nearby(surfaces,points,margin,visit) {
  for(const tree of surfaces) scan(tree,points,margin,visit);
}

function scan(tree,points,margin,visit) {
  const columns=new Map(), stride=40;
  for(const p of points) {
    const i=Math.floor(p.x*stride);
    if(!columns.has(i)) columns.set(i,[]);
    columns.get(i).push(p);
  }
  const xyz=tree.attributes.position, ix=tree.index.array;
  const face=new Triangle(), {a,b,c}=face;
  for(let i=0;i<ix.length;i+=3) {
    // The outer wood shares a buffer with its garden. Never seat a
    // travelling vein on a petal, twig or blade in front of the bark.
    if(tree.attributes.pigment && tree.attributes.uv.getY(ix[i])<0) continue;
    a.fromBufferAttribute(xyz,ix[i]);
    b.fromBufferAttribute(xyz,ix[i+1]);
    c.fromBufferAttribute(xyz,ix[i+2]);
    const left=Math.min(a.x,b.x,c.x)-margin, right=Math.max(a.x,b.x,c.x)+margin;
    const low=Math.min(a.y,b.y,c.y)-margin, high=Math.max(a.y,b.y,c.y)+margin;
    for(let j=Math.floor(left*stride);j<=Math.floor(right*stride);j++) {
      const list=columns.get(j);
      if(!list) continue;
      for(const p of list) {
        if(p.x>=left && p.x<=right && p.y>=low && p.y<=high) visit(face,p);
      }
    }
  }
}

function depth({a,b,c},p) {
  const dx=b.x-a.x,dy=b.y-a.y,ex=c.x-a.x,ey=c.y-a.y;
  const det=dx*ey-dy*ex;
  if(Math.abs(det)<1e-10) return;
  const u=((p.x-a.x)*ey-(p.y-a.y)*ex)/det;
  if(u<0 || u>1) return;
  const v=((p.y-a.y)*dx-(p.x-a.x)*dy)/det;
  if(v>=0 && v+u<=1) p.hit=Math.max(p.hit,a.z+(b.z-a.z)*u+(c.z-a.z)*v);
}

// Space the rings by distance over the broad shape. Keep the socket and
// let the vine come away from the wood as it rounds the crown.
function drape(points) {
  const z=points.map(p=>Number.isFinite(p.hit) ? Math.min(.072,p.hit-.002) : p.z);
  for(let i=1;i<PROBES;i++) {
    const p=points[i], t=i/PROBES;
    const seat=.22*z[i-1]+.56*z[i]+.22*z[i+1];
    const u=Math.max(0,Math.min(1,(.90-t)/.21,i/6));
    p.z+=(seat-p.z)*u*u*(3-2*u);
  }
  const curve=new CatmullRomCurve3(points);
  return Array.from({length:WOOD_RINGS+1},(_,i)=>curve.getPointAt(i/WOOD_RINGS));
}

// Each knot is already a ring. A second arc-length remap would slide the
// leaf joints and the light off their fitted seats at tight corners.
class SeatedStem extends CatmullRomCurve3 {
  getPointAt(t,out) { return this.getPoint(t,out); }
  getTangentAt(t,out) { return this.getTangent(t,out); }
}

function fitStems(tree,bindings) {
  const samples=bindings.map(({route})=>Array.from({length:PROBES+1},(_,i)=>{
    const p=route.stem.getPointAt(i/PROBES);
    p.hit=-Infinity;
    return p;
  }));
  nearby(tree,samples.flat(),0,depth);
  const stems=samples.map(drape);
  const reach=.032, nearest=new Vector3();
  const seats=stems.flatMap(points=>points.slice(5,Math.floor(.69*WOOD_RINGS)+1));
  for(const p of seats) {
    p.best=reach*reach;
    p.target=p.clone();
  }
  nearby(tree,seats,reach,(face,p)=>{
    face.closestPointToPoint(p,nearest);
    const d=nearest.distanceToSquared(p);
    if(d<p.best) {
      p.target.copy(nearest);
      p.best=d;
    }
  });
  for(const p of seats) {
    // Keep a little spring in each bend. A stem here is 8–11 mm thick
    // on either side of its centre. Leave already seated rings alone.
    const gap=Math.sqrt(p.best);
    if(gap>.003) p.lerp(p.target,1-.003/gap);
    p.z=Math.min(p.z,.072);
  }
  return stems.map(points=>new SeatedStem(points));
}

export function seatVines(tree,geometry,bindings) {
  const {position,joint,routeUV}=geometry.attributes;
  const stems=fitStems(Array.isArray(tree)?tree:[tree],bindings);
  const turn=new Quaternion(),offset=new Vector3(),centre=new Vector3(),old=new Vector3();
  bindings.forEach(({route,first,end,leaves,leafEnd},k)=>{
    const original=route.stem;
    route.stem=stems[k];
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
