import * as T from 'three';
import { vertexSpace, fragmentSpace } from './portals.js';
import { ease } from './placement.js';
import { highlights } from './water.js';

// Only the waterline has a translucent veil. Sample two wave fronts on one
// surface rather than drawing a stack of transparent circles in both eyes.
function surface(root,shared){
  const pulse=new T.Vector4(0,0,9,0),wake={value:-1};
  const disc=new T.Mesh(new T.CircleGeometry(1,80),new T.ShaderMaterial({
    uniforms:{...shared,pulse:{value:pulse},wake},transparent:true,depthWrite:false,
    vertexShader:vertexSpace+`varying vec2 xy;
      void main(){
        xy=position.xy;
        projectPoint(position);
      }`,
    fragmentShader:highlights+`
      varying vec2 xy;
      uniform vec4 pulse;
      uniform float wake;
      void main(){
        vec3 swell=texture2D(water,xy*.52+vec2(.022,-.014)*time).rgb;
        float wobble=(swell.b-.5)*.026;
        float r=length(xy)+wobble;
        float front=length(xy-pulse.xy)+wobble-pulse.z;
        float arc=1.-smoothstep(.002,.019,min(abs(front),abs(front+.092)));
        float white=arc*max(0.,1.-pulse.z)*pulse.w;
        // The family wave rolls in from the wall-facing edge of the disk.
        float crest=abs(length(xy-vec2(0.,1.35))+wobble-wake);
        white+=1.-smoothstep(.026,.124,crest);
        float edge=smoothstep(.78,.98,r)*(.11+.38*swell.r);
        float lip=1.-smoothstep(.002,.012,abs(r-.978));
        float arrival=smoothstep(.16,.56,wake)*(1.-smoothstep(1.48,2.42,wake));
        white+=arrival*smoothstep(.83,.98,r);
        vec3 glint=sheen(.87);
        // Catch the sun on the outer waterline. Leave the centre
        // transparent enough to follow a swimmer far below the rim.
        float shine=glint.y*(.14+.36*r)+glint.x*.34+glint.z;
        float tide=pow(.5+.5*cos(r*56.+3.*swell.g+time*3.),6.)*smoothstep(.65,.98,r);
        vec3 color=mix(vec3(.08,.77,.98),vec3(1.,1.,.91),min(1.,white+shine*2.+lip*.88));
        gl_FragColor=vec4(color,min(.86,.026+shine+edge+lip*.53+tide*.26+white));
      }`
  }));
  root.add(disc);
  disc.rotation.x=-Math.PI/2;
  return {disc,pulse,wake};
}

export function effects(root,shared){
  const {disc,pulse,wake}=surface(root,shared);
  const origin=new T.Vector3(),mat=new T.Matrix4();
  let age=9;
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
        vec3 v=length(modelMatrix[0].xyz)*vec3(position.xy*vec2(instanceMatrix[0].x,instanceMatrix[1].y),0.)*mat3(viewMatrix);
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
    if(count>=bubbles.instanceMatrix.count)return;
    mat.makeScale(size,size*stretch,mode).setPosition(x,y,z);
    bubbles.setMatrixAt(count++,mat);
  }
  return {
    pop(p){
      age=0;origin.copy(p);
    },
    update(h,dt,t,state,scan){
      count=0;age+=dt;
      wake.value=state.phase==='reunion'?state.elapsed*2-1:-1;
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
      for(let i=0;i<42;i++){
        const y=(i*.61+.062*t)%1.7-.87;
        const size=.011;
        add(Math.sin(i*17.43)*1.57+.12*Math.sin(t+i),y,-.32-(i%9)*.24,size,-2);
      }
      // Air rising through the coral on both sides of the tank.
      for(let i=0;i<16;i++){
        const u=(i*.618+t*.166)%1,side=i%2?1:-1;
        const x=side*(.35+.048*Math.sin(9*u+i))*scan.width;
        const y=(u-.52)*scan.height;
        const size=(.017+.019*Math.sin(i*7)**2)*ease(u*9)*(1-ease((u-.84)*7));
        add(x,y,scan.glass-.27-.08*(i%4),size,-1);
      }
      if(age<.84)for(let i=0;i<11;i++){
        const a=i*2.4,r=age*.23,speed=.41+.52*Math.sin(i)**2;
        add(origin.x+r*Math.sin(a),origin.y+age*(speed-age*.5),origin.z+r*Math.cos(a),
          (.018+.021*Math.cos(i)**2)*(1-age/.85),-1);
      }
      bubbles.count=count;bubbles.instanceMatrix.needsUpdate=true;
    },
  };
}
