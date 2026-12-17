// Plant the complete PP15 sculpt on the left bank. Do all planting, normal
// calculations and bark queries in the artist's original metres. Only then
// move the wood, its hollow and foliage into the shared wall coordinates.
import { BufferGeometry, CatmullRomCurve3, Float32BufferAttribute, Matrix4, Vector3 } from 'three';
import { heartSeat } from './wall-fit.js';

const {cos,sin,min,max,PI}=Math;
export const MASTER_W=1.85, MASTER_H=1.30;
export function bankOak(w,h) {
  // Centre the trunk on the opening's left edge. Fit the 1.59 m leafy
  // silhouette to height, then reserve the middle for glass on tall walls.
  // Reflect X so the hollow opens into the picture, within view of the rack.
  const scale=min(.442*w,.625*h);
  const origin=new Vector3(-.50*w,-h/2+MASTER_H*.5*scale,.082-.29*scale);
  const transform=new Matrix4().makeScale(-scale,scale,scale).setPosition(origin);
  const point=(x,y,z)=>new Vector3(x,y,z).applyMatrix4(transform);
  const heart=point(...heartSeat(MASTER_W,MASTER_H));
  function place(geometry) {
    geometry.applyMatrix4(transform);
    // Reflection reverses the winding and the sign of the tangent frame.
    // Only touch the fitted copy. Keep the master coordinates for the grain.
    const ix=geometry.index.array, t=geometry.attributes.tangent;
    for(let i=0;i<ix.length;i+=3) {
      const swap=ix[i+1];
      ix[i+1]=ix[i+2];
      ix[i+2]=swap;
    }
    if(t) for(let i=0;i<t.count;i++) t.setW(i,-t.getW(i));
    return geometry;
  }
  return {scale,origin,point,heart,place};
}

// One climbing limb from the oak's upper fork to the far corner. Its
// surface, vine sockets, lamps and travelling sap share a centre line.
export function canopyFrame(w,h) {
  const oak=bankOak(w,h);
  const start=oak.point(-.425,.582,-.064);
  const shoulder=new Vector3(-.455*w,.38*h,.022);
  const rise=new CatmullRomCurve3([start,
    new Vector3(start.x-.031*w,start.y*.66+.34*shoulder.y,start.z*.65),
    new Vector3(start.x*.38-.294*w,start.y*.38+.62*shoulder.y,start.z*.26),
    new Vector3(-.478*w,shoulder.y-.046*h,.009),shoulder]);
  function arch(x) {
    const u=max(-1,min(1,x/(.455*w)));
    const y=.477-.097*u**4+.013*sin(u*8)*(1-u*u);
    return new Vector3(u*.455*w,y*h,.022+.008*sin(9*u)*(1-u*u));
  }
  function shoot(side,kind,x) {
    return arch(kind==='side'?side*.455*w:x);
  }
  // The lanterns remain easy to reach on opposite sides. The level
  // gems hang in two small clusters outside the central opening.
  const lamps=[arch(-.4*w),arch(.4*w)];
  const pitch=min(.034,.045*w);
  const crystals=Array.from({length:6},(_,i)=>{
    const side=i<3 ? -1 : 1;
    const base=arch(side*.28*w+pitch*(i%3-1));
    const hook=base.clone();
    hook.z=.069;
    return {base,hook,pitch};
  });
  return {rise,arch,shoot,lamps,crystals};
}

// Taper and twist the branch into the ivy. No backing, opaque border or
// lower frame. The cross-section remains behind the grab envelope.
export function climbingLimb(w,h) {
  const {rise,arch}=canopyFrame(w,h);
  const xyz=[],uv=[],pigment=[],index=[];
  const rows=96,cols=10;
  const centres=Array.from({length:rows+1},(_,j)=>j<=24 ? rise.getPointAt(j/24) :
    arch(.455*w*(2*(j-24)/72-1)));
  let length=0;
  for(let j=0;j<=rows;j++) {
    const c=centres[j],t=j/rows;
    if(j) length+=c.distanceTo(centres[j-1]);
    const axis=centres[min(rows,j+2)].clone().sub(centres[max(0,j-2)]).normalize();
    const across=new Vector3(-axis.y,axis.x,0).normalize();
    const up=new Vector3().crossVectors(axis,across);
    const girth=min(.046,w*.041,h*.059)*(1-.77*t)*(.89+.12*cos(37*t)+.055*sin(64*t));
    for(let i=0;i<=cols;i++) {
      const a=2*PI*i/cols+.42*sin(13*t);
      const fold=.14*sin(4*a+12*t)+.062*cos(3*a-17*t);
      const r=girth*(1+fold);
      const p=c.clone().addScaledVector(across,r*cos(a)).addScaledVector(up,r*sin(a));
      xyz.push(p.x,p.y,p.z);
      uv.push(length*1.37,1+i/cols+.04*sin(8*t));
      const light=.86+.21*cos(a)+fold;
      pigment.push(light,light*.91,light*.74);
      if(j && i) {
        const n=j*(cols+1)+i;
        index.push(n-cols-2,n-cols-1,n,n-cols-2,n,n-1);
      }
    }
  }
  const geo=new BufferGeometry();
  for(const [name,data,size] of [['position',xyz,3],['uv',uv,2],['pigment',pigment,3]]) {
    geo.setAttribute(name,new Float32BufferAttribute(data,size));
  }
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}
