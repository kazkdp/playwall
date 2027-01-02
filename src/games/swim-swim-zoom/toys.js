import {
  BufferGeometry, Color, CylinderGeometry, EqualStencilFunc, Float32BufferAttribute,
  Group, LatheGeometry, Mesh, SphereGeometry, TorusGeometry, Vector2,
} from '@iwsdk/core';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

export const tau=Math.PI*2;
export const stencil={stencilWrite:true,stencilRef:0x80,stencilFunc:EqualStencilFunc,stencilWriteMask:0};
export const finish=`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;
export function group(parent,x=0,y=0,z=0) {
  const g=new Group(); parent.add(g); g.position.set(x,y,z); return g;
}
export function mesh(parent,geo,mat,x=0,y=0,z=0) {
  const m=new Mesh(geo,mat); parent.add(m); m.position.set(x,y,z); return m;
}

export const rounded=(w,h,d,r,s=1)=>new RoundedBoxGeometry(w,h,d,s,r);
export const oval=(w,h,d,n=14)=>new SphereGeometry(1,n,Math.max(6,n/2|0)).scale(w,h,d);
export const ring=(r,b,n=24)=>new TorusGeometry(r,b,6,n);
export const disc=(r,d,n=24)=>new CylinderGeometry(r,r,d,n).rotateX(Math.PI/2);
export const lathe=(profile,n=24)=>new LatheGeometry(profile.map(([r,y])=>new Vector2(r,y)),n);

// Closed contours, from back to front. Weld around the seam for continuous reflections.
export function loft(rows,point,n=40) {
  const p=[],faces=[];
  for(let j=0;j<rows.length;j++)for(let i=0;i<n;i++){
    const t=tau*i/n;
    p.push(...point(rows[j],Math.cos(t),Math.sin(t)));
    if(j){
      const a=(j-1)*n+i,b=(j-1)*n+(i+1)%n;
      faces.push(a,b,b+n,a,b+n,a+n);
    }
  }
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(p,3));
  g.setIndex(faces);g.computeVertexNormals();
  return g;
}

export function painted(geo,tint,x,y,z,roll=0) {
  geo.deleteAttribute('uv');
  const g=geo.index?geo:mergeVertices(geo);
  if(roll)g.rotateZ(roll);
  g.translate(x,y,z);
  const color=new Color(tint), count=g.attributes.position.count;
  const data=new Float32Array(3*count);
  for(let i=0;i<count;i++)color.toArray(data,3*i);
  g.setAttribute('color',new Float32BufferAttribute(data,3));
  return g;
}
