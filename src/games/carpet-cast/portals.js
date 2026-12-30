import * as T from 'three';
import { porthole } from './brass.js';
import { sunlight, swellMap } from './water.js';

const BIT=0x80;
export const masked = {stencilWrite:true,stencilWriteMask:0,stencilFuncMask:BIT,
  stencilRef:BIT,stencilFunc:T.EqualStencilFunc};

// Opaque passes reuse only the game-owned bit. Stamp, draw, erase the wall,
// then stamp the disk. Shared glass, hexes and reveal bits remain untouched.
export function windows(root,s,shared) {
  const disk=new T.Group();
  root.add(disk);
  function stamp(parent,geo,order,ref) {
    const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({
      colorWrite:false,depthWrite:false,depthTest:false,stencilWrite:true,
      stencilWriteMask:BIT,stencilRef:ref,stencilFunc:T.AlwaysStencilFunc,stencilZPass:T.ReplaceStencilOp,
    }));
    mesh.renderOrder=order;
    parent.add(mesh);
    return mesh;
  }
  const plane=new T.PlaneGeometry(s.width-.008,s.height-.008);
  for(const order of [-90,-80]) stamp(root,plane,order,order===-90?BIT:0).position.z=s.glass;
  stamp(disk,new T.CircleGeometry(1,80),-79,BIT).rotation.x=-Math.PI/2;
  disk.add(porthole(shared));
  return disk;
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
