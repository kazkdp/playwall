import * as T from 'three';

// Bake coloured solids into one mesh. A part number lets the vertex
// shader move a whole prop or joint without adding another draw call.
const tau=2*Math.PI;
export function shapes(){
  let cover=0;
  const parts=[],xyz=[],rgb=[],color=new T.Color();
  function vertex(p,c,light){
    parts.push(cover);xyz.push(...p);color.setHex(c);rgb.push(color.r*light,color.g*light,color.b*light);
  }
  function lathe(c,x,y,z,w,h,d,angle=0,profile=[[-1,0],[-.64,.77],[0,1],[.64,.77],[1,0]],n=9){
    const co=Math.cos(angle),sn=Math.sin(angle);
    let prev;
    for(const [level,r] of profile){
      const ring=[];
      for(let i=0;i<n;i++){
        const a=tau*i/n, px=w*r*Math.cos(a),py=h*level;
        ring.push([x+co*px-sn*py,y+sn*px+co*py,z+d*r*Math.sin(a)]);
      }
      if(prev)for(let i=0;i<n;i++){
        const j=(i+1)%n, light=.83+level*.19+.09*Math.cos(tau*i/n+2.5);
        if(prev.r){vertex(prev[i],c,light);vertex(prev[j],c,light);vertex(ring[i],c,light);}
        if(r){vertex(ring[i],c,light);vertex(prev[j],c,light);vertex(ring[j],c,light);}
      }
      ring.r=r;prev=ring;
    }
  }
  function post(c,x,y,z,r,h,top=r,n=9){
    lathe(c,x,y,z,r,h,r,0,[[0,0],[0,1],[1,top/r],[1,0]],n);
  }
  const ball=(c,x,y,z,r)=>lathe(c,x,y,z,r,r,r);
  function box(c,x,y,z,w,h,d,angle=0){
    const co=Math.cos(angle),sn=Math.sin(angle);
    const pts=Array.from({length:8},(_,i)=>{
      const a=i&1?w:-w,b=i&2?h:-h;
      return [x+co*a-sn*b,y+sn*a+co*b,z+(i&4?d:-d)];
    });
    for(const [a,b,f,g,k] of [[0,1,3,2,.73],[4,5,7,6,.99],[2,3,7,6,1.12],
      [0,1,5,4,.55],[0,2,6,4,.88],[1,3,7,5,.69]])
      for(const i of [a,b,f,a,f,g])vertex(pts[i],c,k);
  }
  function geometry(){
    const g=new T.BufferGeometry();
    g.setAttribute('coverId',new T.Float32BufferAttribute(parts,1));
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    g.computeBoundingSphere();
    return g;
  }
  return {vertex,lathe,post,ball,box,part:i=>{cover=i;},geometry};
}
