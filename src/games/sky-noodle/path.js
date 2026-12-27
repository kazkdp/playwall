import {
  BufferGeometry, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, Mesh, ShaderMaterial, Vector3,
} from '@iwsdk/core';
import { arc } from './circuit.js';
import { visibleRings } from './rush.js';
import { pane } from './sculpt.js';

// Reuse the same strip buffer for the ordinary three legs and the
// longer view through the tunnel. A single draw in either case.
export function path(parent,uniforms){
  const legs=visibleRings-1, steps=16, stride=2*(steps+1);
  const geometry=new BufferGeometry(),indices=[];
  const xyz=new Float32BufferAttribute(new Float32Array(legs*stride*3),3).setUsage(DynamicDrawUsage);
  const coords=[];
  for(let leg=0;leg<legs;leg++)for(let i=0;i<=steps;i++){
    const k=leg*stride+2*i;
    if(i<steps)indices.push(k,k+1,k+2,k+2,k+1,k+3);
    coords.push(-1,i/steps,leg,1,i/steps,leg);
  }
  geometry.setIndex(indices);
  geometry.setAttribute('position',xyz);
  geometry.setAttribute('lane',new Float32BufferAttribute(coords,3));
  const bolt={value:1},unroll={value:1};
  const mesh=new Mesh(geometry,new ShaderMaterial({
    uniforms:{...uniforms,bolt,unroll},transparent:true,depthWrite:false,
    side:DoubleSide,forceSinglePass:true,
    vertexShader:`
      uniform mat4 toStage;
      attribute vec3 lane;
      varying vec3 point,eye,brush;
      void main(){
        brush=lane;
        point=(toStage*modelMatrix*vec4(position,1.)).xyz;
        eye=(toStage*vec4(cameraPosition,1.)).xyz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      ${pane}
      uniform float clock,bolt,unroll;
      varying vec3 brush;
      void main(){
        clipGlass();
        float x=abs(brush.x),u=brush.y;
        float core=1.-smoothstep(.06,.32+fwidth(x)*.45,x);
        float soft=1.-smoothstep(.05,1.,x);
        float phase=fract(u*4.+.26*x-clock*1.26);
        float chevron=1.-smoothstep(.039,.10+fwidth(u),abs(phase-.5));
        float alpha=(.22*soft+.40*core+.65*chevron*soft);
        vec3 gold=vec3(1.,.49,.023),blue=vec3(.012,.35,1.);
        vec3 c;
        if(tunnel>.5 || bolt<0.){
          float f=brush.z+u;
          c=mix(gold,vec3(.025,.71,1.),smoothstep(0.,.83,f));
          alpha*=bolt<0.?.53*smoothstep(0.,.2,f)*(1.-smoothstep(2.,3.,f)):.96-.092*f;
        }else if(brush.z<.5){
          float head=u-bolt;
          float pulse=smoothstep(-.38,0.,head)*(1.-smoothstep(0.,.09,head));
          alpha=(.17*soft+core*.41)*(1.-smoothstep(.02,.28,-head))+pulse*soft;
          c=mix(gold,vec3(1.,1.,.84),pulse);
        }else{
          alpha*=smoothstep(0.,.16,u)*smoothstep(0.,.16,1.-u);
          if(brush.z<1.5){
            c=mix(gold,blue,smoothstep(.08,.92,u));
            c=mix(blue,c,smoothstep(.82,1.,bolt));
          }else{
            float tip=unroll-u;
            float pen=exp(-abs(tip)*19.)*(1.-smoothstep(.85,1.,unroll));
            c=mix(blue,vec3(.58,.95,1.),pen);
            alpha*=smoothstep(0.,.06,tip)*(.53+.96*pen);
          }
        }
        gl_FragColor=vec4(c+.42*core+.23*chevron,min(.96,alpha));
        #include <colorspace_fragment>
      }`,
  }));
  mesh.name='Flight path';mesh.frustumCulled=false;mesh.renderOrder=3;parent.add(mesh);
  const knots=Array.from({length:steps+1},()=>new Vector3());
  const axis=new Vector3(),view=new Vector3(),wing=new Vector3(),last=new Vector3();
  function strip(leg,a,b,eye,tunnel=false,guide=null){
    for(let i=0;i<=steps;i++){
      if(guide)guide(leg+i/steps,knots[i]);
      else arc(a,b,i/steps,knots[i]);
    }
    last.copy(a.right);
    for(let i=0;i<=steps;i++){
      const p=knots[i],k=leg*stride+2*i;
      axis.subVectors(knots[Math.min(i+1,steps)],knots[Math.max(0,i-1)]);
      view.subVectors(eye,p);
      wing.crossVectors(axis,view);
      // A launch straight down the sight line has no unique facing.
      if(wing.lengthSq()<1e-10)wing.copy(last);
      if(last.dot(wing)<0)wing.negate();
      last.copy(wing.normalize());
      const width=tunnel?Math.min(.090,.018*view.length()):
        Math.min(.024,.014*view.length(),.17*Math.min(a.radius,b.radius))*(leg===0?1.65:1);
      wing.multiplyScalar(width);
      xyz.setXYZ(k,p.x-wing.x,p.y-wing.y,p.z-wing.z);
      xyz.setXYZ(k+1,p.x+wing.x,p.y+wing.y,p.z+wing.z);
    }
  }
  return s=>{
    mesh.visible=!s.run?.ended;
    if(!mesh.visible)return;
    if(s.guide){
      bolt.value=-1;
      geometry.setDrawRange(0,3*steps*6);
      for(let i=0;i<3;i++)strip(i,s.hoop,s.gates[Math.max(1,i)],s.eye,false,s.guide);
      xyz.needsUpdate=true;
      return;
    }
    if(s.rush.active){
      const n=s.rush.visible-1;
      geometry.setDrawRange(0,n*steps*6);
      for(let i=0;i<n;i++)strip(i,s.gates[i],s.gates[i+1],s.eye,true);
      xyz.needsUpdate=true;
      return;
    }
    bolt.value=s.bolt;unroll.value=s.hoop.line?1:s.unroll;
    const start=s.bolt<1?0:steps*6;
    const end=s.visible;
    geometry.setDrawRange(start,steps*6*end-start);
    if(!start)strip(0,s.struck,s.hoop,s.eye);
    if(end>1)strip(1,s.hoop,s.gates[1],s.eye);
    if(end>2)strip(2,s.gates[1],s.gates[2],s.eye);
    xyz.needsUpdate=true;
  };
}
