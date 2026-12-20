import {
  AlwaysStencilFunc, EqualStencilFunc, KeepStencilOp, ReplaceStencilOp,
  Mesh, MeshBasicMaterial, PlaneGeometry, ShaderMaterial, Shape, ShapeGeometry, Vector3,
} from '@iwsdk/core';
import { horizon } from './horizon.js';
import { landmarks } from './landmarks.js';
import { damp } from './flight.js';

const windowTest = {
  stencilWrite: true, stencilRef: 0x80, stencilFunc: EqualStencilFunc,
  stencilFail: KeepStencilOp, stencilZFail: KeepStencilOp, stencilZPass: KeepStencilOp,
};

function windowMask(parent,w,h,z) {
  const x = w*.5-.004, y = h*.5-.004, r = Math.min(.05,Math.min(w,h)*.08);
  const shape = new Shape();
  shape.moveTo(-x+r,-y);
  shape.lineTo(x-r,-y); shape.quadraticCurveTo(x,-y,x,-y+r);
  shape.lineTo(x,y-r); shape.quadraticCurveTo(x,y,x-r,y);
  shape.lineTo(-x+r,y); shape.quadraticCurveTo(-x,y,-x,y-r);
  shape.lineTo(-x,-y+r); shape.quadraticCurveTo(-x,-y,-x+r,-y);
  const m = new Mesh(new ShapeGeometry(shape,6),new MeshBasicMaterial({
    colorWrite:false,depthWrite:false,depthTest:false,
    stencilWrite:true,stencilRef:0x80,stencilFunc:AlwaysStencilFunc,stencilZPass:ReplaceStencilOp,
  }));
  m.renderOrder = -90; m.position.z = z; parent.add(m);
}

// Keep the painted horizon behind the furthest tunnel preview.
export function skyWorld(parent,width,height,glass,uniforms) {
  windowMask(parent,width,height,glass);
  const scenery=landmarks(parent,uniforms,windowTest);
  const launch={value:new Vector3()},world={value:0},painted={value:horizon()};
  const sky=new Mesh(new PlaneGeometry(180,130),new ShaderMaterial({
    ...windowTest, uniforms:{...uniforms,painted,launch,world},
    vertexShader:`
      uniform mat4 toStage;
      varying vec3 ray,origin;
      void main(){
        origin=(toStage*vec4(cameraPosition,1.)).xyz;
        ray=mat3(toStage)*((modelMatrix*vec4(position,1.)).xyz-cameraPosition);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 ray,origin;
      uniform float north,pearl,sun,uScrollZ,surge,burst,world,clock;
      uniform sampler2D painted;
      uniform vec3 launch,aperture,directionOfTravel;
      uniform float push;
      void main(){
        vec3 d=normalize(ray);
        float h=d.y+.36;
        vec3 virtualEye=origin-push*directionOfTravel;
        vec3 p=virtualEye-ray*(virtualEye.z+12.)/ray.z;
        vec2 uv=mix(launch.xy,p.xy,(launch.z-aperture.z)/(launch.z+12.));
        uv=.5+uv*.33/aperture.xy;
        uv.x+=north*.007*sin(uv.y*13.+clock*.69);
        vec2 tile=vec2(mod(world,2.),1.-floor(world*.5));
        vec3 sky=texture2D(painted,.5*(tile+clamp(uv,.005,.995))).rgb;
        float distanceToFloor=(virtualEye.y+.71)/max(.001,-d.y);
        vec2 floorXZ=virtualEye.xz+distanceToFloor*d.xz;
        float floorMask=smoothstep(.32-.15*surge,.71-.17*surge,-d.y);
        sky=mix(sky,vec3(.057,.14,.32),floorMask*surge);
        // Translate the grid, leaving its horizon and the camera fixed.
        float visible=smoothstep(.05,.42,-floorXZ.y);
        floorXZ.y-=uScrollZ;
        vec2 cell=floorXZ/.21;
        float aa=clamp(length(fwidth(cell))*.38,.002,.04);
        float size=.021+.014*surge;
        float dotMask=1.-smoothstep(size-aa,size+aa,length(fract(cell)-.5));
        sky+=vec3(.16,.31,.44)*dotMask*floorMask*visible;
        float horizon=exp(-abs(h-.12)*5.);
        sky=mix(sky,sky*vec3(.30,.47,.78)+vec3(.01,.18,.29)*horizon,surge);
        sky+=vec3(.08,.62,.82)*surge*dotMask*floorMask*visible;
        sky+=burst*burst*vec3(.49,.75,.81)*(.43+.57*horizon);
        gl_FragColor=vec4(sky,1.);
        #include <colorspace_fragment>
      }`,
  }));
  // The shared scene disposer handles material.map but cannot see a
  // sampler supplied directly to a shader.
  sky.material.addEventListener('dispose',()=>painted.value.dispose());
  sky.name='Flight field';
  sky.renderOrder=4;
  sky.position.z=-24;
  parent.add(sky);
  function blend(key,on,k) {
    uniforms[key].value+=(Number(on)-uniforms[key].value)*k;
  }
  return (state,dt)=>{
    launch.value.copy(state.launch);
    world.value=state.sky;
    scenery(state);
    const k=damp(1.32,dt);
    blend('north',state.sky===3,k);
    blend('celestial',state.sky===3,k);
    blend('pearl',state.sky===1,k);
    blend('sun',state.sky===2,k);
  };
}
