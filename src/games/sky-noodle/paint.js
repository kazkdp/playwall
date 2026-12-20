import { projectSky } from './vista.js';
import { BufferGeometry, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, Mesh, ShaderMaterial, Vector3 } from '@iwsdk/core';
import { pane } from './sculpt.js';

// A short strip shed by the actual plume. Clockwise and anticlockwise
// curves keep the same edge on top, even through a sudden reversal.
export function brush(parent,uniforms) {
  const capacity=144, samples=Array.from({length:capacity},()=>new Vector3());
  const born=new Float32Array(capacity), pressure=new Float32Array(capacity);
  const g=new BufferGeometry(), side=new Vector3(), last=new Vector3();
  const xyz=new Float32BufferAttribute(new Float32Array(capacity*6),3).setUsage(DynamicDrawUsage);
  const ink=new Float32BufferAttribute(new Float32Array(capacity*6),3).setUsage(DynamicDrawUsage);
  g.setAttribute('position',xyz); g.setAttribute('ink',ink);
  const indices=[];
  for(let i=0;i<capacity-1;i++) {
    const k=i*2; indices.push(k,k+1,k+2,k+2,k+1,k+3);
  }
  g.setIndex(indices);
  const strip=new Mesh(g,new ShaderMaterial({
    transparent:true,depthWrite:false,uniforms,side:DoubleSide,
    vertexShader:`
      uniform mat4 toStage;
      ${projectSky}
      attribute vec3 ink;
      varying vec3 point,eye,brush;
      void main(){
        point=(toStage*modelMatrix*vec4(position,1.)).xyz;
        eye=(toStage*vec4(cameraPosition,1.)).xyz;
        brush=ink;
        gl_Position=projectSky(point,modelViewMatrix*vec4(position,1.),skyOffset(point.z));
      }`,
    fragmentShader:`
      ${pane}
      uniform float north;
      varying vec3 brush;
      void main(){
        clipGlass();
        float u=brush.x;
        vec3 c=.58+.42*cos(vec3(0.,2.,4.)+brush.y*3.3+u*1.94);
        c=mix(c,mix(vec3(.1,1.,.57),vec3(.54,.25,1.),.5+.5*sin(brush.y*4.+u)),north*.65);
        float core=exp(-abs(u)*16.);
        c+=.52*core+.145*pow(.5+.5*cos(u*27.+brush.y*6.),4.);
        gl_FragColor=vec4(c,brush.z*(.46+.53*core)*(1.-smoothstep(.36,1.,abs(u))));
        #include <colorspace_fragment>
      }`,
  }));
  strip.material.forceSinglePass=true;
  strip.name='Paint the sky'; strip.frustumCulled=false; strip.renderOrder=3;
  parent.add(strip);
  let cursor=0,count=0;
  const at=i=>(cursor+capacity-count+i)%capacity;
  return (s,spine)=>{
    if(s.rush.active){count=0;strip.visible=false;return;}
    const t=s.time, tip=spine[spine.length-1];
    if(!s.hand) count=0;
    if(s.hand && s.wind>.07) {
      const prev=(cursor+capacity-1)%capacity;
      if(count && (t-born[prev]>.36 || samples[prev].distanceTo(tip)>.23)) count=0;
      if(!count || t-born[prev]>.019) {
        samples[cursor].copy(tip); born[cursor]=t; pressure[cursor]=s.ink;
        cursor=(cursor+1)%capacity; count=Math.min(count+1,capacity);
      }
    }
    while(count && t-born[at(0)]>1.22)count--;
    strip.visible=count>1;
    if(!strip.visible)return;
    last.set(0,1,0);
    for(let i=0;i<count;i++){
      const k=at(i), pos=samples[k], f=1-(t-born[k])/1.22;
      const a=samples[at(Math.max(0,i-1))], b=samples[at(Math.min(count-1,i+1))];
      side.set(b.y-a.y,a.x-b.x,0);
      if(side.lengthSq()<1e-7) side.copy(last);
      if(side.dot(last)<0)side.negate();
      side.normalize(); last.copy(side);
      const w=s.scale*(.01+.014*pressure[k])*f;
      for(let j=0;j<=1;j++) {
        const d=j*2-1;
        xyz.setXYZ(i*2+j,pos.x+side.x*w*d,pos.y+side.y*w*d,Math.min(s.ceiling,pos.z));
        ink.setXYZ(i*2+j,d,born[k],pressure[k]*f*Math.min(1,i*.22));
      }
    }
    g.setDrawRange(0,(count-1)*6);
    xyz.needsUpdate=ink.needsUpdate=true;
  };
}
