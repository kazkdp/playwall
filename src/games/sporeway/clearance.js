import { Matrix4,Vector3 } from 'three';
import { clamp } from './layout.js';

// Free fliers skirt the head. Move sideways (not along the crossing), so
// backing up against the wall can never push anything through the glass.
export function skirt(s,p,r){
  const l=s.layout,b=l.bounds,eye=s.eye;
  const low=l.turned?b.back:b.front,high=l.turned?b.front:b.back;
  p.z=clamp(p.z,low+r,Math.min(l.depth,high)-r);
  p.y=clamp(p.y,l.floor+r,b.ceiling-r);
  p.x=clamp(p.x,b.left+r,b.right-r);
  const d=(.5+r)**2-(p.y-eye.y)**2-(p.z-eye.z)**2;
  if(d<=0||(p.x-eye.x)**2>=d)return;
  const side=Math.sign(l.x-eye.x)||l.sign,offset=side*Math.sqrt(d);
  let x=eye.x+offset;
  if(x<b.left+r||x>b.right-r)x=eye.x-offset;
  p.x=clamp(x,b.left+r,b.right-r);
}

// A lean or a recentre can put the viewer *inside* a fixed tread, a
// fluttering wing or a strand joining two safe points. Clip those fragments
// against the exact head sphere and surveyed planes, in crossing metres.
// Every incident program writes its final animated view position to mv.
export function clearance(root,first){
  const room={value:new Matrix4()},head={value:new Vector3()};
  const low={value:new Vector3()},high={value:new Vector3()};
  const programs=new Set();
  for(const child of root.children.slice(first))child.traverse(o=>{
    const m=o.material;
    if(!m||programs.has(m))return;
    programs.add(m);
    m.uniforms={...m.uniforms,guestRoom:room,guestEye:head,guestMin:low,guestMax:high};
    m.vertexShader='uniform mat4 guestRoom; centroid varying vec3 guestPoint;\n'+m.vertexShader.replace(
      'gl_Position=projectionMatrix*mv;',`
      vec3 worldPoint=(mv.xyz-viewMatrix[3].xyz)*mat3(viewMatrix);
      guestPoint=(guestRoom*vec4(worldPoint,1.)).xyz;
      gl_Position=projectionMatrix*mv;`);
    m.fragmentShader='centroid varying vec3 guestPoint; uniform vec3 guestEye,guestMin,guestMax;\n'+m.fragmentShader.replace(
      'void main(){',`void main(){
      vec3 deltaEye=guestPoint-guestEye;
      if(dot(deltaEye,deltaEye)<.25||any(lessThan(guestPoint,guestMin))||any(greaterThan(guestPoint,guestMax)))discard;`);
    if(m.transparent)m.forceSinglePass=true;
  });
  return s=>{
    const l=s.layout,b=l.bounds;
    root.updateWorldMatrix(true,false);
    room.value.copy(root.matrixWorld).invert();head.value.copy(s.eye);
    low.value.set(b.left,l.floor,l.turned?b.back:b.front);
    high.value.set(b.right,b.ceiling,Math.min(l.depth,l.turned?b.front:b.back));
  };
}
