import { BufferGeometry, Float32BufferAttribute, Color } from 'three';

export const tau = Math.PI*2;
export const mix = (a,b,t) => a+(b-a)*t;
export const tint = (a,b,t) => new Color(a).lerp(new Color(b),t);

// One indexed mesh of independently parameterised patches. 'part' and
// 'weight' travel with the surface and drive articulation in the vertex shader.
export function sculpt() {
  const ink=new Color();
  const positions=[], colors=[], coords=[], joints=[], indices=[];
  function patch(rows, cols, vertex, closed=false) {
    const base=positions.length/3, stride=closed ? cols : cols+1;
    for(let i=0;i<=rows;i++) for(let j=0;j<stride;j++) {
      const [x,y,z,c,u=i/rows,v=j/cols,part=0,weight=0] = vertex(i/rows,j/cols);
      positions.push(x,y,z);
      if (c?.isColor) c.toArray(colors,colors.length);
      else ink.set(c).toArray(colors,colors.length);
      coords.push(u,v); joints.push(part,weight);
      if(i && j<cols) {
        const a=base+(i-1)*stride+j,b=base+(i-1)*stride+(j+1)%stride;
        indices.push(a,b,a+stride,b,b+stride,a+stride);
      }
    }
  }
  function oval(x,y,z,w,h,d,c,part=0,rows=5,cols=9) {
    patch(rows,cols,(u,v)=>{
      const a=(u-.5)*Math.PI,b=tau*v;
      return [x+w*Math.cos(a)*Math.cos(b),y+h*Math.sin(a),z+d*Math.cos(a)*Math.sin(b),c,u,v,part,y];
    },true);
  }
  function finish() {
    const g=new BufferGeometry();
    for(const [name,data,n] of [['position',positions,3],['color',colors,3],['uv',coords,2],['joint',joints,2]])
      g.setAttribute(name,new Float32BufferAttribute(data,n));
    g.setIndex(indices); g.computeVertexNormals(); g.computeBoundingSphere();
    return g;
  }
  return {patch,oval,finish};
}

// Interpolate on an authored, non-uniform series of anatomical stations.
export function section(profile,t) {
  let i=0;
  while(i<profile.length-2 && t>profile[i+1][0]) i++;
  const a=profile[Math.max(0,i-1)],b=profile[i],c=profile[i+1],d=profile[Math.min(i+2,profile.length-1)];
  const f=(t-b[0])/(c[0]-b[0]);
  return b.slice(1).map((v,k)=>{
    const j=k+1;
    return mix(v,c[j],f*f*(3-2*f)) + f*(1-f)*.5*((1-f)*(c[j]-a[j])-f*(d[j]-v));
  });
}
