import * as T from 'three';
import { vertexSpace, fragmentSpace } from './portals.js';

export function effects(root,shared){
  const arc=new T.Mesh(new T.RingGeometry(.946,1,52),new T.MeshBasicMaterial({
    color:0xaafff9,transparent:true,depthWrite:false,side:T.DoubleSide}));
  arc.rotation.x=-Math.PI/2;root.add(arc);
  let age=9;
  const burst=new T.Vector3(),mat=new T.Matrix4();
  const bubbles=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{...shared,basin:{value:1}},
    vertexShader:vertexSpace+`
      varying vec2 st;
      void main(){
        st=2.*uv-1.;
        vec4 p=modelMatrix*instanceMatrix[3];
        vec3 v=(vec3(position.xy,0.)*instanceMatrix[0].x)*mat3(viewMatrix);
        localP=(stage*vec4(p.xyz+v,1.)).xyz;
        eyeP=(stage*vec4(-viewMatrix[3].xyz*mat3(viewMatrix),1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(p.xyz+v,1.);
      }`,
    fragmentShader:fragmentSpace+`
      varying vec2 st;
      void main(){
        aperture();
        float d=length(st);
        float a=(.09+.45*smoothstep(.61,.93,d)+.74*(1.-smoothstep(.12,.32,length(st-vec2(-.39,.53)))))*(1.-smoothstep(.84,1.,d));
        gl_FragColor=vec4(.81,.994,1.,a);
      }`,
  }),44);
  bubbles.frustumCulled=false;root.add(bubbles);
  return {
    pop(p,h){
      age=0;burst.copy(p);
      const k=Math.min(1,h.r*.52/Math.max(.001,Math.hypot(p.x-h.x,p.z-h.z)));
      arc.position.set(h.x+(p.x-h.x)*k,h.y+.006,h.z+(p.z-h.z)*k);
    },
    update(h,dt,t){
      age+=dt;arc.visible=age<.66;
      arc.material.opacity=.61-age*.92;arc.scale.setScalar(.04+h.r*.54*age);
      bubbles.count=age<.85?44:30;
      for(let i=0;i<bubbles.count;i++){
        const a=i*2.4, d=(i*.93-t*.128%2+2)%2;
        const r=h.r*(.41+.39*Math.sin(i*47));
        if(i<30){
          const size=.008+.025*Math.sin(i)**2;
          mat.makeScale(size,size,size).setPosition(h.x+r*Math.cos(a)+h.sx*d+.034*Math.sin(t+a),
            h.y-d,h.z+r*Math.sin(a)+h.sz*d);
        }else{
          const size=.049*(1-age/.86);
          mat.makeScale(size,size,size).setPosition(burst.x+.29*age*Math.sin(a),
            burst.y+age*(.45+.6*Math.sin(i)**2)-.53*age*age,burst.z+.29*age*Math.cos(a));
        }
        bubbles.setMatrixAt(i,mat);
      }
      bubbles.instanceMatrix.needsUpdate=true;
    },
  };
}
