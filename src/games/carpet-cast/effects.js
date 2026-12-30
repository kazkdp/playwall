import * as T from 'three';
import { vertexSpace, fragmentSpace } from './portals.js';
import { lightField } from './water.js';

// Only the waterline has a translucent veil. Sample two wave fronts on one
// surface rather than drawing a stack of transparent circles in both eyes.
function surface(root,shared){
  const pulse=new T.Vector4(0,0,9,0);
  const disc=new T.Mesh(new T.CircleGeometry(1,80),new T.ShaderMaterial({
    uniforms:{...shared,pulse:{value:pulse}},transparent:true,depthWrite:false,
    vertexShader:`varying vec2 xy;
      void main(){
        xy=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:lightField+`
      varying vec2 xy;
      uniform vec4 pulse;
      void main(){
        vec3 swell=texture2D(water,xy*.52+vec2(.022,-.014)*time).rgb;
        float wobble=(swell.b-.5)*.026;
        float r=length(xy)+wobble;
        float front=length(xy-pulse.xy)+wobble-pulse.z;
        float arc=1.-smoothstep(.002,.019,min(abs(front),abs(front+.092)));
        float white=arc*max(0.,1.-pulse.z)*pulse.w;
        float edge=smoothstep(.78,.98,r)*(.11+.38*swell.r);
        float lip=1.-smoothstep(.002,.012,abs(r-.978));
        float shine=smoothstep(.60,.93,swell.g)*swell.r;
        gl_FragColor=vec4(.36+white+.37*lip,.95,1.,
          min(.83,.011+shine*.24+edge+lip*.51+white));
      }`
  }));
  root.add(disc);
  disc.rotation.x=-Math.PI/2;
  return {disc,pulse};
}

export function effects(root,shared){
  const {disc,pulse}=surface(root,shared);
  const origin=new T.Vector3(),mat=new T.Matrix4(),mouth=new T.Vector3();
  let age=9,breach=false;
  // Signed instance height selects a sharp pearl or soft drifting plankton.
  const bubbles=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:shared,
    vertexShader:vertexSpace+`
      varying vec2 st;
      varying float mode;
      void main(){
        st=2.*uv-1.;
        vec4 p=modelMatrix*instanceMatrix[3];
        mode=instanceMatrix[2].z;
        vec3 v=vec3(position.xy*vec2(instanceMatrix[0].x,instanceMatrix[1].y),0.)*mat3(viewMatrix);
        localP=(stage*vec4(p.xyz+v,1.)).xyz;
        eyeP=(stage*vec4(-viewMatrix[3].xyz*mat3(viewMatrix),1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(p.xyz+v,1.);
      }`,
    fragmentShader:fragmentSpace+`
      varying float mode;
      varying vec2 st;
      void main(){
        aperture(mode);
        float d=dot(st,st);
        float glint=1.-smoothstep(.06,.29,length(st-vec2(-.38,.48)));
        float rim=smoothstep(.41,.76,d);
        float a=(.061+.59*rim+.88*glint)*(1.-smoothstep(.75,1.,d));
        if(abs(mode)>1.5)a=.5*max(0.,1.-d);
        gl_FragColor=vec4(.58+.44*glint+.21*rim,.95,1.,a);
      }`,
  }),144);
  bubbles.frustumCulled=false;root.add(bubbles);
  let count=0;
  function add(x,y,z,size,mode,stretch=1){
    mat.makeScale(size,size*stretch,mode).setPosition(x,y,z);
    bubbles.setMatrixAt(count++,mat);
  }
  return {
    pop(p,h,event){
      age=0;origin.copy(p);
      breach=event==='breach';
      const k=Math.min(.68/Math.max(.001,Math.hypot(p.x-h.x,p.z-h.z)),1/h.r);
      pulse.set((p.x-h.x)*k,(h.z-p.z)*k,0,breach?.84:.53);
      if(breach)origin.y=h.y;
    },
    update(h,dt,t,fish,{phase,elapsed}){
      count=0; age+=dt;
      disc.position.set(h.x,h.y-.012,h.z);
      disc.scale.setScalar(shared.hole.value.w*.947);
      pulse.z=age*1.14;
      disc.visible=shared.hole.value.w>.001;
      if(disc.visible)for(let i=0;i<48;i++){
        const a=i*2.4,d=(i*.93-t*.128%2+2)%2;
        const r=h.r*(.66+.24*Math.sin(i*47));
        const size=i<22?.011+.022*Math.sin(i)**2:.007;
        add(h.x+r*Math.cos(a)+h.sx*d+.034*Math.sin(t+a),h.y-d,h.z+r*Math.sin(a)+h.sz*d,size,i<22?1:2);
      }
      if(phase==='spill'&&elapsed>.84){
        // Droplets fan outward from the impact point at the foot of the wall.
        for(let i=0;i<36;i++){
          const u=(elapsed-.84)-i*.036;
          if(u<0||u>.48)continue;
          const a=i*2.4,r=u*(.33+.58*Math.sin(i)**2);
          const y=h.y+.014+u*(1.05+.78*Math.cos(i)**2-u*3.9);
          if(y>=h.y)add(.15*Math.sin(i)+r*Math.cos(a),y,.19+r*Math.abs(Math.sin(a)),
            .028+.042*Math.sin(i*5)**2,1,1.42);
        }
      }
      for(let i=0;i<42;i++){
        const y=(i*.61+.062*t)%1.7-.87;
        const size=phase==='parade'?.03:.011;
        add(Math.sin(i*17.43)*1.57+.12*Math.sin(t+i),y,-.32-(i%9)*.24,size,-2);
      }
      if(age<.84)for(let i=0;i<(breach?26:11);i++){
        const a=i*2.4,r=age*(breach?.48:.23),speed=breach?1.13+.93*Math.cos(i)**2:.41+.52*Math.sin(i)**2;
        const y=origin.y+age*(speed-age*(breach?3.7:.5));
        if(breach&&y<h.y)continue;
        add(origin.x+r*Math.sin(a),y,origin.z+r*Math.cos(a),(.018+.021*Math.cos(i)**2)*(1-age/.85),1,breach?1.47:1);
      }
      for(const f of fish){
        if(f.state!=='visit'&&f.state!=='enter')continue;
        // A breath near the animal's face, then a diminishing trail.
        mouth.set(0,-.018,.48).multiplyScalar(f.mesh.scale.x).applyQuaternion(f.mesh.quaternion).add(f.p);
        for(let i=0;i<7;i++){
          const u=f.age-.76-i*.093;
          if(u<0||u>1)continue;
          add(mouth.x+.046*Math.sin(i+u*5),mouth.y+u*.28,mouth.z+.041*Math.cos(i),.043*(1-u*u),-1);
        }
      }
      bubbles.count=count;bubbles.instanceMatrix.needsUpdate=true;
    },
  };
}
