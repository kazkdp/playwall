// Refit from the original sockets when the GLB arrives. Work in wall metres, so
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
  const xyz=tree.attributes.position, ix=tree.userData.barkIndex??tree.index.array;
  const face=new Triangle(), {a,b,c}=face;
  for(let i=0;i<ix.length;i+=3) {
    // The outer wood shares a buffer with its garden. Never seat a
    // travelling vein on a petal, twig or blade in front of the bark.
    if(!tree.userData.barkIndex && tree.attributes.pigment && tree.attributes.uv.getY(ix[i])<0) continue;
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
  if(v<0 || v+u>1) return;
  const z=a.z+(b.z-a.z)*u+(c.z-a.z)*v;
  // Both windings occur on procedural limbs. Reject grazing projections
  // here, then recover the sides of steep folds with the closest-point pass.
  const dz=b.z-a.z,ez=c.z-a.z;
  if(Math.abs(det)<.085*Math.hypot(dy*ez-ey*dz,ex*dz-dx*ez)) return;
  if(Math.abs(z-p.z)<.17 && z<=p.limit+.014) p.hit=Math.max(p.hit,z);
}

// Space the rings by distance over the broad shape. Keep the socket and
// let the vine come away from the wood as it rounds the crown.
function drape(points) {
  const z=points.map((p,i)=>{
    if(!Number.isFinite(p.hit)) return p.z;
    const before=points[i-1]?.hit, after=points[i+1]?.hit;
    if(Math.abs(before-p.hit)>.041 && Math.abs(after-p.hit)>.041) return p.z;
    return Math.min(p.limit,p.hit-.002);
  });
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
  // A short pendant in a very shallow scan can sit directly in front
  // of the curved outer limb. Keep its full presentation lane free as
  // the rooted part of each route is projected onto the new bark.
  const close=bindings.map(b=>b.route.room?.getPointAt(1)).filter(tip=>tip?.z<.18);
  function limit(route,p) {
    let z=route.depthLimit?.(p)??.072;
    for(const tip of close) {
      const d=Math.hypot(p.x-tip.x,p.y-tip.y+.113);
      z=Math.min(z,tip.z-.076+Math.max(0,d-.077)*1.7);
    }
    return z;
  }
  const samples=bindings.map(({source,route})=>Array.from({length:PROBES+1},(_,i)=>{
    const p=source.getPointAt(i/PROBES);
    p.hit=-Infinity;
    p.limit=limit(route,p);
    return p;
  }));
  nearby(tree,samples.flat(),0,depth);
  const stems=samples.map(drape);
  stems.forEach((points,i)=>{
    for(const p of points) {
      p.limit=limit(bindings[i].route,p);
      if(close.length && p!==points[0] && p!==points.at(-1)) p.z=Math.min(p.z,p.limit);
    }
  });
  const reach=.032, nearest=new Vector3();
  const seats=stems.flatMap(points=>points.slice(5,Math.floor(.69*WOOD_RINGS)+1));
  for(const p of seats) {
    p.best=reach*reach;
    p.target=p.clone();
  }
  nearby(tree,seats,reach,(face,p)=>{
    face.closestPointToPoint(p,nearest);
    const d=nearest.distanceToSquared(p);
    if(nearest.z<=p.limit+.014 && d<p.best) {
      p.target.copy(nearest);
      p.best=d;
    }
  });
  for(const p of seats) {
    // Keep a little spring in each bend. A stem here is 8–11 mm thick
    // on either side of its centre. Leave already seated rings alone.
    const gap=Math.sqrt(p.best);
    if(gap>.003) p.lerp(p.target,1-.003/gap);
    p.z=Math.min(p.z,p.limit);
  }
  return stems.map((points,k)=>{
    const phase=bindings[k].route.lanePhase;
    if(phase!=null) for(let i=1;i<WOOD_RINGS;i++) {
      // Keep the root buried. Adjacent veins ride opposite lips of the
      // same groove, then diverge in depth where they leave the crown.
      const p=points[i],t=i/WOOD_RINGS;
      const lift=.0045*Math.sin(phase+t*14)*Math.sin(Math.PI*t);
      p.z=Math.min(p.limit,p.z+lift);
    }
    return new SeatedStem(points);
  });
}

// Cache only the wood rings and their attached blades. A late model can
// replace an earlier fit, even while the index buffer is partially open.
function bind(binding,{position,joint,routeUV,fold}) {
  const {route,first,end,leaves,leafEnd}=binding;
  binding.source=route.stem;
  const rows=binding.rows=[];
  const p=new Vector3(), base=new Vector3();
  for(const [start,limit] of [[first,end],[leaves,leafEnd]]) {
    let row;
    for(let i=start;i<limit;i++) {
      const d=Math.round(routeUV.getY(i)/route.split*WOOD_RINGS)/WOOD_RINGS;
      if(row?.d!==d) {
        row={d,tangent:binding.source.getTangentAt(d),start:i,offsets:[],folds:fold && i>=leaves ? [] : null};
        rows.push(row);
      }
      p.fromBufferAttribute(position,i).sub(base.fromBufferAttribute(joint,i));
      row.offsets.push(p.x,p.y,p.z);
      if(row.folds) row.folds.push(fold.getX(i),fold.getY(i),fold.getZ(i));
    }
  }
}

export function vineBounds(geometry) {
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  // Includes the two-hand brush, gust, unfurl and loaded pendant.
  geometry.boundingBox.expandByScalar(.15);
  geometry.boundingSphere.radius+=.15;
}

// Move the rooted end of a non-fruiting shoot together with its leaves.
// Flex is linear on these stems. Blend out before the first child joint.
// The frame stays fixed through a late download. Place this part once
// and only cache the travelling strands on the replaceable oak below.
export function seatShoots({position,joint,motion},roots,frame) {
  const base=new Vector3();
  for(const root of roots) {
    base.fromBufferAttribute(joint,root.first);
    const delta=frame.shoot(root.side,root.kind,base.x).sub(base);
    delta.z-=.009;
    for(let i=root.first;i<root.end;i++) {
      const u=1-4*motion.getZ(i)/root.flex;
      if(u<=0) continue;
      const weight=u*u*(3-2*u);
      const x=delta.x*weight,y=delta.y*weight,z=delta.z*weight;
      joint.setXYZ(i,joint.getX(i)+x,joint.getY(i)+y,joint.getZ(i)+z);
      position.setXYZ(i,position.getX(i)+x,position.getY(i)+y,position.getZ(i)+z);
    }
  }
}

export function seatVines(tree,geometry,bindings) {
  const {position,joint,fold}=geometry.attributes;
  for(const b of bindings) if(!b.source) bind(b,geometry.attributes);
  const stems=fitStems(Array.isArray(tree)?tree:[tree],bindings);
  const turn=new Quaternion(),offset=new Vector3(),centre=new Vector3();
  bindings.forEach(({route,rows},k)=>{
    route.stem=stems[k];
    route.needsUpdate=true;
    route.measure?.();
    for(const {d,tangent,start,offsets,folds} of rows) {
      route.stem.getPointAt(d,centre);
      turn.setFromUnitVectors(tangent,route.stem.getTangentAt(d));
      for(let j=0;j<offsets.length;j+=3) {
        const i=start+j/3;
        offset.fromArray(offsets,j).applyQuaternion(turn).add(centre);
        joint.setXYZ(i,centre.x,centre.y,centre.z);
        position.setXYZ(i,offset.x,offset.y,offset.z);
        if(folds) {
          offset.fromArray(folds,j).applyQuaternion(turn).round();
          fold.setXYZ(i,offset.x,offset.y,offset.z);
        }
      }
    }
  });
  position.needsUpdate=joint.needsUpdate=true;
  if(fold) fold.needsUpdate=true;
  vineBounds(geometry);
}
