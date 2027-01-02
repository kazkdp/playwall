import {
  AlwaysStencilFunc, ReplaceStencilOp, MeshBasicMaterial, ShaderMaterial,
  PlaneGeometry, Matrix4, Vector2,
} from '@iwsdk/core';
import { scenery,ramp,hold,chorusBeat } from './chart.js';
import { garden } from './garden.js';
import { lagoon } from './lagoon.js';
import { mesh, stencil, finish } from './toys.js';


// Same aperture for the stencil and the fragment test. A crossing object stays
// in one mesh. Intersect the ray from EACH eye with the glass only for z < 0.
export const crossingVertex=`
  uniform mat4 inverseGlass;
  varying vec3 atGlass,eye;
  void windowPosition(vec3 p){
    atGlass=(inverseGlass*modelMatrix*vec4(p,1.)).xyz;
    eye=(inverseGlass*vec4(cameraPosition,1.)).xyz;
  }
`;
export const crossingFragment=`
  uniform vec2 halfPane;
  varying vec3 atGlass,eye;
  void windowClip(){
    if(atGlass.z<0.){
      vec2 hit=mix(eye.xy,atGlass.xy,eye.z/max(.0001,eye.z-atGlass.z));
      if(eye.z<=0.||any(greaterThan(abs(hit),halfPane)))discard;
    }
  }
`;
export function aperture(root,w,h){
  const m=mesh(root,new PlaneGeometry(w-.012,h-.012),new MeshBasicMaterial({
    colorWrite:false,depthWrite:false,depthTest:false,
    stencilWrite:true,stencilRef:0x80,stencilFunc:AlwaysStencilFunc,
    stencilFail:ReplaceStencilOp,stencilZFail:ReplaceStencilOp,stencilZPass:ReplaceStencilOp,
  }));
  m.renderOrder=-90;
  return {inverseGlass:{value:new Matrix4()},halfPane:{value:new Vector2(w*.5-.006,h*.5-.006)}};
}

// Shallow turquoise overhead, tapering into deep blue in the ravine. The
// ceiling and rolling sand are world surfaces with independent parallax.
const light=`
  uniform float time,journey,deep,travel;
  float lace(vec2 p){
    p+=.41*vec2(sin(1.6*p.y+time*.61),cos(1.7*p.x-time*.48));
    vec2 q=vec2(1.2*p.x+.82*p.y,1.31*p.y-.73*p.x);
    float k=sin(p.x*2.+.3*time)+cos(p.y*2.1-.48*time)+.72*sin(q.x*2.+p.y);
    float l=cos(q.y*2.1-.33*time)+.62*sin(q.x*2.7+.77*time)+.55*sin(p.y*3.);
    return .036/(.048+k*k)+.027/(.045+l*l);
  }
`;
function water(root,time,h,journey,deep,travel){
  mesh(root,new PlaneGeometry(110,80),new ShaderMaterial({
    ...stencil,uniforms:{time,journey,deep,travel},
    vertexShader:`
      varying vec2 p;
      void main(){
        p=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 p;
      ${light}
      void main(){
        vec3 col=mix(vec3(.001,.022,.105),vec3(.006,.41,.68),smoothstep(-2.9,2.8,p.y));
        col=mix(col,vec3(.002,.044,.213),deep*.61*(1.-smoothstep(-1.,4.,p.y)));
        col=mix(col,vec3(.04,.91,.89),smoothstep(-.3,5.,p.y));
        vec2 sun=(p-vec2(2.7-journey,4.7))*vec2(.23,.36);
        col+=vec3(.33,.36,.18)*exp(-dot(sun,sun));
        float x=(p.x-2.7+journey)/(9.-min(7.,p.y))+.017*sin(.24*time);
        float rays=pow(.5+.23*sin(x*46.)+.19*sin(x*103.+.24*time)+.08*cos(x*224.),3.);
        col+=vec3(.17,.44,.39)*rays*smoothstep(-3.9,2.4,p.y);
        col+=vec3(.25,.39,.29)*exp(-42.*x*x)*smoothstep(-2.5,4.,p.y);
        float ceiling=smoothstep(1.74,4.8,p.y);
        col+=ceiling*lace(vec2(.77*p.x,p.y*5.))*.31;
        col*=1.-.12*ceiling;
        col*=mix(vec3(1.),vec3(.095,.166,.43),smoothstep(.25,1.31,deep));
        gl_FragColor=vec4(col,1.);
        ${finish}
      }`,
  }),0,0,-11);

  const ground=new PlaneGeometry(32,12,72,36).rotateX(-Math.PI/2).translate(0,0,-6);
  mesh(root,ground,new ShaderMaterial({
    ...stencil,uniforms:{time,journey,deep,travel},
    vertexShader:`
      varying vec3 q;
      void main(){
        q=position;
        float bend=q.x+.22*sin(q.z*2.);
        q.y+=.049*q.z+.049*sin(q.x*4.+q.z*3.)+.029*cos(5.*q.z+1.6*q.x);
        q.y+=.12*smoothstep(.2,1.,abs(bend));
        q.y-=1.82*smoothstep(2.45,6.8,-q.z+.23*sin(q.x*2.));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);
      }`,
    fragmentShader:`
      varying vec3 q;
      ${light}
      void main(){
        float bed=q.z-travel;
        float ripple=sin(37.*bed+sin(q.x*6.)+4.*sin(2.3*q.x+bed));
        float beds=smoothstep(.23,.91,abs(q.x+.22*sin(q.z*2.))+.14*q.z);
        float caustics=lace(vec2(q.x,bed)*4.);
        vec3 sand=mix(vec3(.88,.76,.41),vec3(.14,.55,.54),beds);
        sand*=.82+.074*ripple+.065*sin(3.*q.x+6.*bed);
        sand*=1.-.54*deep;
        sand+=vec3(.27,.39,.32)*caustics;
        sand*=1.-.40*smoothstep(.12,.48,abs(q.x)+q.z*.24);
        sand=mix(sand,vec3(.008,.30,.44),.69*beds+.1);
        sand=mix(sand,vec3(.003,.092,.26),smoothstep(.75,4.3,-q.z));
        sand*=mix(vec3(1.),vec3(.11,.26,.55),smoothstep(.21,1.21,deep));
        gl_FragColor=vec4(sand,1.);
        ${finish}
      }`,
  }),0,-h*.52-.04);
}

export function reef(root,w,h,time){
  const journey={value:0},deep={value:0};
  const travel={value:0};
  water(root,time,h,journey,deep,travel);
  const passage={value:0},glow={value:new Vector2()},drive={value:0};
  garden(root,time,w,h,journey,passage,glow,drive);
  const life=lagoon(root,time,w,h);
  const {channel,deep:trench,sunrise}=scenery;
  return (t,b,run,current)=>{
    const swim=ramp(b,...channel),sink=ramp(b,...trench);
    const returnToSun=ramp(b,...sunrise);
    const ravine=sink*(1-returnToSun);
    const chase=hold(b,316,326,355,362);
    const calm=hold(b,389,395,418,427);
    const phrase=chorusBeat(b);
    const bloom=hold(phrase,3.6,4.8,8,13);
    const release=hold(b,449,454,456,459)+hold(b,504,507,511,518);
    const finale=hold(b,451,457,512,520);
    const sparks=hold(b-current.butterfly,0,.4,1,3)+hold(b,189,190,191,193);
    const demo=hold(b,290,293,307,310);
    const lifeLight=hold(b,287,294,311,318);
    const wave=.5+.5*Math.sin((b-291)*Math.PI/8);
    for(let i=0;i<2;i++){
      const age=b-(i?current.right:current.left);
      const wake=hold(age,0,.27,.66,1.8);
      glow.value.setComponent(i,.16*finale+.46*bloom+.59*release+.38*sparks+
        demo*(i?1-wave:wave)*.42+wake*(.34+.95*lifeLight+.21*finale));
    }
    travel.value=current.travel*.52;
    drive.value=.42*bloom+.32*chase+.57*current.energy;
    journey.value=(swim+.93*ravine)*(1-returnToSun);
    deep.value=ravine*1.33-.38*chase+.15*calm;
    passage.value=ravine+.24*hold(b,112,114,187,192);
    life(t,b,run,current);
  };
}
