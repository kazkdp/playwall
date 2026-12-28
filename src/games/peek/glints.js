import * as T from 'three';

// The hub's plane effects face the wall. Here a tag can happen behind
// the viewer. Expand stars in each eye's view plane in one pooled draw.
const N=40, TWO_PI=2*Math.PI;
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
  const anchor=new T.Vector3(),end=new T.Vector3();
  let age=10,count=0,arc=0,base=0,dist=0,trail=false;
  function star(x,y,z,r,a,k){
    if(r<.0005 || count>=N || !Number.isFinite(x+y+z+r))return;
    for(let i=0;i<4;i++){
      xyz.setXYZ(count*4+i,x,y,z);
      style.setXYZ(count*4+i,r,a,k);
    }
    count++;
  }
  function burst(point){
    age=0;anchor.copy(point);trail=false;
  }
  function guide(eye,heading,target){
    const x=target.x-eye.x,z=target.z-eye.z;
    dist=Math.hypot(x,z);
    if(dist<.46)return;
    anchor.copy(eye);end.copy(target);
    base=heading;
    const turn=Math.atan2(-x,-z)-base;
    arc=Math.atan2(Math.sin(turn),Math.cos(turn));
    age=0;trail=true;
  }
  const path=new T.QuadraticBezierCurve3(),spark=new T.Vector3();
  let progress=-1,viewer;
  function wake(a,b,c,u,eye){
    path.v0.copy(a);path.v1.copy(b);path.v2.copy(c);
    progress=u;viewer=eye;
  }
  function update(dt,inside){
    count=0;age+=dt;
    if(inside)age=10;
    if(progress>=0 && !inside){
      for(let i=0;i<32;i++){
        const t=progress-.009*i;
        if(t<0)break;
        path.getPoint(t,spark);
        if(spark.distanceTo(viewer)<.36)continue;
        const a=i*2.4+progress*11;
        star(spark.x+.046*Math.cos(a),spark.y+.045*Math.sin(a)-i*.002,
          spark.z,.021*(1-i/32),a,i%4?0:1);
      }
      progress=-1;
    }else if(trail && age<2.25){
      // Snapshot the start pose once. A curved path around the head
      // remains in the room as the player follows the sparks.
      for(let i=0;i<25;i++){
        const u=(age-i*.027)/1.52;
        if(u<0 || u>1)continue;
        const a=base+arc*(.5-.5*Math.cos(u*Math.PI));
        const r=.47+(dist-.47)*u*u;
        const h=anchor.y-.105*(1-u)+u*(end.y-anchor.y)+.061*Math.sin(u*TWO_PI);
        star(anchor.x-r*Math.sin(a),h,anchor.z-r*Math.cos(a),
          (.022-i*.00061)*Math.min(1,u*9,(1-u)*12),age*3+i*.4,i%4===0?1:0);
      }
    }else if(!trail && age<.91){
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
  return {burst,guide,wake,update};
}
