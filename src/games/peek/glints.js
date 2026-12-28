import * as T from 'three';

// The hub's plane effects face the wall. Here a tag can happen behind
// the viewer. Expand stars in each eye's view plane in one pooled draw.
const N=40;
export function glints(parent){
  const g=new T.BufferGeometry(), index=[], quad=[];
  const xyz=new T.BufferAttribute(new Float32Array(N*12),3).setUsage(T.DynamicDrawUsage);
  const style=new T.BufferAttribute(new Float32Array(N*12),3).setUsage(T.DynamicDrawUsage);
  for(let i=0;i<N;i++){
    const j=i*4;
    quad.push(-1,-1,1,-1,1,1,-1,1);
    index.push(j,j+1,j+2,j,j+2,j+3);
  }
  g.setAttribute('position',xyz);
  g.setAttribute('styleData',style);
  g.setAttribute('uv',new T.Float32BufferAttribute(quad,2));
  g.setIndex(index);
  const mesh=new T.Mesh(g,new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec3 styleData;
      varying vec2 p;
      varying float kind;
      void main(){
        float c=cos(styleData.y),s=sin(styleData.y);
        vec4 centre=modelViewMatrix*vec4(position,1.);
        centre.xy+=mat2(c,s,-s,c)*uv*styleData.x;
        gl_Position=projectionMatrix*centre;
        kind=styleData.z;
        p=uv;
      }`,
    fragmentShader:`
      varying vec2 p;
      varying float kind;
      void main(){
        vec2 q=abs(p);
        float r=length(q);
        float flake=1.-smoothstep(.82,1.,r+6.*q.x*q.y);
        vec3 accent=mix(vec3(1.,.48,.065),vec3(.07,.97,.87),kind);
        vec3 tint=mix(vec3(1.,.98,.78),accent,smoothstep(.06,.55,r));
        gl_FragColor=vec4(tint,max(flake,.34*(1.-smoothstep(.06,.85,r))));
        #include <colorspace_fragment>
      }`
  }));
  mesh.renderOrder=7;mesh.frustumCulled=false;mesh.visible=false;parent.add(mesh);
  const anchor=new T.Vector3();
  let age=10,count=0;
  function star(x,y,z,r,a,k){
    if(r<.0005 || count>=N || !Number.isFinite(x+y+z+r))return;
    for(let i=0;i<4;i++){
      xyz.setXYZ(count*4+i,x,y,z);
      style.setXYZ(count*4+i,r,a,k);
    }
    count++;
  }
  function burst(point){
    age=0;anchor.copy(point);
  }
  function update(dt,inside){
    count=0;age+=dt;
    if(inside)age=10;
    if(age<.91){
      for(let i=0;i<32;i++){
        const u=age/(.57+(i*17%32)*.01);
        if(u>=1)continue;
        const a=i*2.39996,r=(.117+.009*(i%15))*(1-(1-u)**3);
        const z=1-2*(i+.5)/32,d=r*Math.sqrt(1-z*z);
        star(anchor.x+Math.cos(a)*d,anchor.y+Math.sin(a)*d+.1*u-.16*u*u,
          anchor.z+z*r,(.012+.004*(i%4))*(1-u*u),a+u*3,i%3===1?1:0);
      }
    }
    mesh.visible=count>0;
    if(count){g.setDrawRange(0,count*6);xyz.needsUpdate=style.needsUpdate=true;}
  }
  return {burst,update};
}
