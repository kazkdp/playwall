import { Mesh, PlaneGeometry, ShaderMaterial, DoubleSide, Vector4 } from '@iwsdk/core';
import { crossClip, vec } from './craft.js';
import { cellX, cellZ } from './soup.js';

// A single folded sheet bows out through the doorway, then accelerates
// downward. As the sluice shuts the last three drops travel the same arc.
export function waterfall(parent,base,door) {
  const landing=vec(),source=new Vector4(door.x,door.y,door.z,door.r),age={value:0};
  const material=new ShaderMaterial({transparent:true,depthWrite:false,side:DoubleSide,forceSinglePass:true,
    uniforms:{...base,landing:{value:landing},source:{value:source},age},
    vertexShader:`
      uniform mat4 glass;
      uniform vec4 source;
      uniform vec3 landing;
      uniform float age;
      varying vec3 local,toEye;
      varying vec2 sheet;
      void main(){
        float t=uv.y,x=uv.x*2.-1.;
        sheet=vec2(x,t);
        local=mix(source.xyz,landing,vec3(t,t*t,t));
        local.y+=.078*sin(t*3.14159);
        local.x+=x*(source.w+.093*t*t)*(1.+.1*sin(t*16.-age*27.));
        local.z+=.014*sin(x*8.+age*4.-t*3.)*t;
        toEye=(glass*vec4(cameraPosition,1.)).xyz-local;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(local,1.);
      }`,
    fragmentShader:crossClip+`
      uniform float age;
      varying vec2 sheet;
      void main(){
        clipGlass();
        float x=sheet.x,t=sheet.y;
        float u=age-.47*t;
        float curl=sin(10.*x+u*5.+sin(12.*u));
        float body=smoothstep(0.,.12,u)*(1.-smoothstep(2.31,2.6,u));
        float drops=length(vec2(x-.38*cos(15.*u),17.*(fract(4.*u)-.5)));
        if(u<0. || (abs(x)>body && drops>.21)) discard;
        vec3 c=mix(vec3(.23,.09,.78),vec3(.02,.93,.81),.5+.5*curl);
        c+=.61*smoothstep(.84,1.,curl)+.45*smoothstep(.84,1.,abs(x));
        gl_FragColor=vec4(c,.55);
        #include <colorspace_fragment>
      }`});
  const mesh=new Mesh(new PlaneGeometry(1,1,16,24),material);
  mesh.frustumCulled=false;mesh.renderOrder=2;parent.add(mesh);
  return s=>{
    const g=s.grid;
    mesh.visible=!!g.area && s.phase==='attract' && s.time<3.44;
    if(mesh.visible) {
      age.value=s.time;
      landing.set(cellX(g,g.source),g.y+.035,cellZ(g,g.source));
    }
  };
}
