import * as T from 'three';

// A single batch of world-space flecks for the entire room. Each burst
// originates on its own seam and travels toward the room, with gravity
// for sand and snow and buoyancy for fireflies, bubbles and petals.
export function spill(parent){
  const max=64;
  const geo=new T.BufferGeometry(),uv=[],index=[];
  const positions=new T.BufferAttribute(new Float32Array(max*12),3).setUsage(T.DynamicDrawUsage);
  const data=new T.BufferAttribute(new Float32Array(max*12),3).setUsage(T.DynamicDrawUsage);
  for(let i=0;i<max;i++){
    const j=i*4;
    uv.push(-1,-1,1,-1,1,1,-1,1);
    index.push(j,j+1,j+2,j,j+2,j+3);
  }
  geo.setAttribute('position',positions);
  geo.setAttribute('motion',data);
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(index);
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec3 motion;
      varying vec2 p;
      varying float id;
      void main(){
        p=uv;id=motion.z;
        float c=cos(motion.y),s=sin(motion.y);
        vec4 eye=modelViewMatrix*vec4(position,1.);
        eye.xy+=mat2(c,s,-s,c)*uv*motion.x;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying vec2 p;
      varying float id;
      void main(){
        float r=length(p);
        float alpha=1.-smoothstep(.58,.88,r);
        vec3 col=vec3(1.,.65,.21);
        if(id==5.){
          float a=atan(p.y,p.x);
          float arms=abs(sin(3.*a))*r;
          alpha=(1.-smoothstep(.067,.15,arms))*(1.-smoothstep(.74,.98,r));
          col=vec3(.75,.94,1.);
        }else if(id==8.){
          col=vec3(.33,.91,1.);
          alpha=.18*alpha+.77*(1.-smoothstep(.045,.13,abs(r-.71)));
          if(length(p-vec2(-.3,.34))<.145){col=vec3(1.);alpha=1.;}
        }else if(id==1. || id==6.){
          col=mix(vec3(1.,1.,.73),vec3(.52,1.,.035),smoothstep(.1,.41,r));
          alpha=1.-smoothstep(.09,.31,r)+.35*(1.-smoothstep(.18,1.,r));
        }else if(id==3. || id==4.){
          col=id==3.?vec3(1.,.65,.06):vec3(1.,.48,.75);
          alpha=1.-smoothstep(.65,.83,length(p*vec2(1.85,1.)));
        }else if(id==2. || id==9.){
          col=id==2.?vec3(.72,.79,1.):vec3(1.,.7,.22);
        }
        gl_FragColor=vec4(col,clamp(alpha,0.,1.));
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(geo,mat);
  mesh.frustumCulled=false;mesh.renderOrder=6;mesh.visible=false;parent.add(mesh);
  mesh.name='World spill';
  return function update(t,gate,id,eye,floor){
    if(!gate){mesh.visible=false;return;}
    let n=0;
    const c=Math.cos(gate.yaw),s=Math.sin(gate.yaw);
    const falls=id===0 || id===5 || id===7;
    const count=id===5?max:22;
    const cycle=id===5?3.8:2.5;
    for(let j=0;j<count;j++){
      const seed=j*7.7,age=t-cycle*j/count;
      if(age<0)continue;
      const u=(age%cycle)/cycle;
      const side=Math.sin(seed);
      const dx=side*(.21+.19*u)+.046*Math.cos(6*u+seed);
      const front=.018+u*(.48+.14*Math.sin(seed*3));
      const x=gate.x+c*dx+s*front,z=gate.z-s*dx+c*front;
      const start=gate.y+.28*Math.sin(seed*1.7);
      const y=falls?Math.max(floor+.009,start-(start-floor)*u*1.25):
        start-.27+.67*u+.025*Math.sin(8*u+seed);
      const dist=Math.hypot(x-eye.x,y-eye.y,z-eye.z);
      if(dist<.34)continue;
      const fade=Math.min(1,(dist-.34)*8,12*u,8*(1-u));
      const radius=(id===0||id===7 ? .008:.014+.006*Math.sin(seed))*fade;
      for(let v=0;v<4;v++){
        positions.setXYZ(n*4+v,x,y,z);
        data.setXYZ(n*4+v,radius,seed+u*3,id);
      }
      n++;
    }
    mesh.visible=n>0;
    if(n){
      geo.setDrawRange(0,n*6);
      positions.needsUpdate=data.needsUpdate=true;
    }
  };
}
