import * as T from 'three';
import { porthole } from './brass.js';
import { sunlight, swellMap } from './water.js';

const BIT=0x80;
export const masked = {stencilWrite:true,stencilWriteMask:0,stencilFuncMask:BIT,
  stencilRef:BIT,stencilFunc:T.EqualStencilFunc};

// Opaque passes reuse only the game-owned bit. Stamp, draw, erase the wall,
// then stamp the disk. Shared glass, hexes and reveal bits remain untouched.
export function windows(frame,root,s,shared) {
  const disk=new T.Group();
  root.add(disk);
  function stamp(parent,geo,order,ref,shader) {
    const Material=shader?T.ShaderMaterial:T.MeshBasicMaterial;
    const mesh=new T.Mesh(geo,new Material({
      ...shader,
      colorWrite:false,depthWrite:false,depthTest:false,stencilWrite:true,
      stencilWriteMask:BIT,stencilRef:ref,stencilFunc:T.AlwaysStencilFunc,stencilZPass:T.ReplaceStencilOp,
    }));
    mesh.renderOrder=order;
    parent.add(mesh);
    return mesh;
  }
  const plane=new T.PlaneGeometry(s.width-.008,s.height-.008);
  stamp(frame,plane,-90,BIT).position.z=s.glass;
  const floor=stamp(disk,new T.CircleGeometry(1,80),-79,BIT);
  floor.rotation.x=-Math.PI/2;
  disk.add(porthole(shared));

  // In the recessed layout, erase only the portion of the wall outside
  // the ocean. This computes the intersection per eye using the same bit.
  // Restore the wall after the canyon pass to clip the moving machinery.
  const restore=stamp(frame,plane,-72,BIT);
  restore.position.z=s.glass;restore.visible=false;
  const inset={value:false};
  const erase=stamp(frame,plane,-80,0,{
    uniforms:{...shared,inset},
    vertexShader:vertexSpace+'void main(){projectPoint(position);}',
    fragmentShader:fragmentSpace+`
      uniform bool inset;
      void main(){
        if(inset && localP.y<eyeP.y && eyeP.y>hole.y){
          float t=(eyeP.y-hole.y)/(eyeP.y-localP.y);
          if(t>=1. && distance(mix(eyeP.xz,localP.xz,t),hole.xz)<hole.w)discard;
        }
        gl_FragColor=vec4(0.);
      }`
  });
  erase.position.z=s.glass;
  return {disk,recess(){
    inset.value=true;restore.visible=true;floor.visible=false;
    root.traverse(obj=>{
      if(obj.isMesh&&obj.renderOrder>=0)Object.assign(obj.material,masked);
    });
  }};
}

// A crossing animal has BOTH room and submerged fragments.
// Project the ray from the current eye onto the relevant aperture in stage
// coordinates. No centre-eye approximation or second copy of the animal.
export const vertexSpace = `
  uniform mat4 stage;
  varying vec3 localP, eyeP;
  void projectPoint(vec3 p){
    vec4 world=modelMatrix*vec4(p,1.);
    localP=(stage*world).xyz;
    eyeP=(stage*vec4(-viewMatrix[3].xyz*mat3(viewMatrix),1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*world;
  }`;
export const fragmentSpace = `
  uniform vec4 hole;
  uniform vec3 pane;
  varying vec3 localP, eyeP;
  void aperture(float basin){
    if(basin>0.5 && localP.y<hole.y){
      if(eyeP.y<=hole.y) discard;
      vec2 p=mix(eyeP.xz,localP.xz,(eyeP.y-hole.y)/(eyeP.y-localP.y));
      if(distance(p,hole.xz)>hole.w) discard;
    }else if(basin<0.5 && localP.z<pane.z){
      if(eyeP.z<=pane.z) discard;
      vec2 p=mix(eyeP.xy,localP.xy,(eyeP.z-pane.z)/(eyeP.z-localP.z));
      if(any(greaterThan(abs(p),pane.xy))) discard;
    }
  }`;

export function uniforms(s) {
  return {water:{value:sunlight()},slopes:{value:swellMap()},touch:{value:new T.Vector4()},
    stage:{value:new T.Matrix4()},hole:{value:new T.Vector4()},
    pane:{value:new T.Vector3(s.width*.5-.004,s.height*.5-.004,s.glass)},time:{value:0}};
}
