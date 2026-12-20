import { projectSky } from './vista.js';
import {
  BufferGeometry, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, Mesh, ShaderMaterial, Vector3,
} from '@iwsdk/core';
import { TAU, ease } from './flight.js';
import { pane } from './sculpt.js';

// The slipstream shares Pip's moving spine frame. Three narrow ribbons
// spiral around the actual bends, with their tips riding the gold crest.
export function slipstream(parent,uniforms,points,right,up) {
  const lanes=3, steps=(points.length-1)/2;
  const knots=Array.from({length:steps+1},()=>new Vector3());
  const axis=new Vector3(), normal=new Vector3(), view=new Vector3();
  const geometry=new BufferGeometry(), indices=[];
  const size=lanes*(steps+1)*2;
  const xyz=new Float32BufferAttribute(new Float32Array(size*3),3).setUsage(DynamicDrawUsage);
  const ink=new Float32BufferAttribute(new Float32Array(size*2),2).setUsage(DynamicDrawUsage);
  for(let j=0;j<lanes;j++)for(let i=0;i<steps;i++) {
    const id=2*(j*(steps+1)+i);
    indices.push(id,id+1,id+2,id+2,id+1,id+3);
  }
  geometry.setIndex(indices);
  geometry.setAttribute('position',xyz);
  geometry.setAttribute('ink',ink);
  const mesh=new Mesh(geometry,new ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,side:DoubleSide,forceSinglePass:true,
    vertexShader:`
      uniform mat4 toStage;
      ${projectSky}
      attribute vec2 ink;
      varying vec2 brush;
      varying vec3 point,eye;
      void main(){
        brush=ink;
        point=(toStage*modelMatrix*vec4(position,1.)).xyz;
        eye=(toStage*vec4(cameraPosition,1.)).xyz;
        gl_Position=projectSky(point,modelViewMatrix*vec4(position,1.),skyOffset(point.z));
      }`,
    fragmentShader:`
      ${pane}
      varying vec2 brush;
      void main(){
        clipGlass();
        float x=abs(brush.x);
        float core=1.-smoothstep(.055,.35,x);
        float light=core*.76+.24*(1.-smoothstep(.12,1.,x));
        vec3 color=mix(vec3(1.,.54,.085),vec3(1.,.99,.82),core);
        gl_FragColor=vec4(color,light*brush.y);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled=false; mesh.visible=false; mesh.renderOrder=5;
  mesh.name='Pip · slipstream';
  parent.add(mesh);
  return (s,front)=>{
    const rush=s.rush.pose;
    mesh.visible=rush>0 || (front>=0 && front<1.36);
    if(!mesh.visible)return;
    const strength=Math.max(.52*rush,(.73+.22*s.struck.precision+.28*s.flourish)*(1-ease((front-.95)/.41))*(1-.36*rush));
    let id=0;
    for(let j=0;j<lanes;j++) {
      const phase=TAU*j/lanes-1.25*front-6.2*s.rush.elapsed;
      for(let i=0;i<=steps;i++) {
        const u=i/steps, k=2*i, a=phase+u*TAU*1.17;
        const radius=s.scale*(.064+.05*(1-ease(u*4))+.024*u*u+.044*rush);
        knots[i].copy(points[k]).addScaledVector(right[k],radius*Math.cos(a))
          .addScaledVector(up[k],radius*Math.sin(a));
      }
      for(let i=0;i<=steps;i++) {
        const p=knots[i], u=i/steps;
        const age=front-u-.044*j;
        const pulse=ease((age+.17)/.2)*(1-ease((age-.02)/.39));
        const taper=Math.max(pulse,rush)*ease(u*13)*ease((1-u)*11);
        const width=s.scale*(.023-.003*j)*taper*(1+.35*s.snap+.72*rush+.65*s.flourish);
        axis.subVectors(knots[Math.min(i+1,steps)],knots[Math.max(i-1,0)]);
        // Widen each stroke around the centre eye so both views see
        // the same strip, even when flying straight through the glass.
        normal.crossVectors(axis,view.subVectors(s.eye,p)).normalize().multiplyScalar(width);
        xyz.setXYZ(id,p.x-normal.x,p.y-normal.y,p.z-normal.z);
        xyz.setXYZ(id+1,p.x+normal.x,p.y+normal.y,p.z+normal.z);
        ink.setXY(id,-1,taper*strength); ink.setXY(id+1,1,taper*strength);
        id+=2;
      }
    }
    xyz.needsUpdate=ink.needsUpdate=true;
  };
}
