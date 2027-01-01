import { DoubleSide,ShaderMaterial } from 'three';
import { paint } from './craft.js';
import { ease } from './layout.js';

// What the insects are made of. Part ids: `SHELL` lacquer, `TAIL` the same in
// segments, `EYE` facets, `LEG` plain black horn.
export const SHELL=1,TAIL=2,EYE=3,LEG=4;
const skin=`
  float kind=floor(id+.5);
  vec3 nv=normalize(mat3(viewMatrix)*n);if(dot(nv,v)<0.)nv=-nv;
  float facing=clamp(dot(nv,v),0.,1.),day=1.-.55*night;
  vec3 r=(vec4(reflect(-v,nv),0.)*viewMatrix).xyz;
  vec3 sun=normalize(vec3(-.32+sunPath.x*.63,.62+sunPath.y*.53,.38));
  float spark=max(0.,dot(r,sun));
  vec3 sky=mix(vec3(.20,.20,.16),vec3(.80,.90,1.),smoothstep(-.25,.45,r.y))*mix(1.,.5,night);
  vec3 film=.5+.5*cos(6.2832*(facing*.85+vec3(.02,.30,.62))+local.z*9.);
  if(kind==1.||kind==2.){
    float ring=1.;
    if(kind==2.){
      float s=fract(-local.z/.0165);
      ring=mix(.30,1.,smoothstep(.02,.13,s)*smoothstep(1.,.93,s));
      // A bright saddle on every segment.
      pigment_*=mix(vec3(1.),vec3(.22,.20,.24),smoothstep(.62,.80,s));
    }
    c=pigment_*(c/max(pigment,vec3(.001)))*ring;
    c=c*.72+pigment_*film*sky*1.05+sky*.34*pow(1.-facing,3.)+vec3(1.,.97,.88)*(pow(spark,70.)*1.5+pow(spark,9.)*.13)*day;
  }else if(kind==3.){
    vec3 d=normalize(vec3(abs(local.x)-.0155,local.y-.006,local.z-.0575));
    vec2 q=vec2(atan(d.x,d.z),asin(clamp(d.y,-1.,1.)))*15.;
    vec2 h=vec2(1.,1.732),a=mod(q,h)-h*.5,b=mod(q-h*.5,h)-h*.5;
    vec2 g=dot(a,a)<dot(b,b)?a:b;
    float cell=1.-smoothstep(.30,.50,length(g))*(1.-smoothstep(.3,1.2,fwidth(q.x)));
    vec3 hue=mix(vec3(.75,.05,.04),vec3(.05,.55,.42),smoothstep(-.5,.5,d.y*-1.));
    c=hue*(.35+.65*cell)*(.45+.55*facing)+film*.22*cell+sky*.28*pow(1.-facing,2.);
    c+=vec3(1.)*pow(spark,40.)*(.5+.9*cell)*day+hue*call*.9;
  }else c+=sky*.12*pow(1.-facing,3.)+vec3(1.)*pow(spark,30.)*.35;
`.replaceAll('pigment_','shade');
// Two wings. Their colours are numbers for the veins: across, along, length.
export const wingShape=(g,z,len,wide,sweep)=>{
  for(const d of [-1,1]){
    g.tag=d;
    g.grid(6,34,(u,v)=>{
      // Narrow at the root, a rounded tip, the leading edge nearly straight.
      const tip=Math.sqrt(Math.max(0,1-((v-.82)/.18)**2)),end=v>.82?tip:1,root=ease(v*3.2);
      const lead=wide*(.13+.12*root)*end,trail=wide*(.10+.72*root-.30*ease((v-.45)*1.5))*end;
      const w=lead*u-trail*(1-u);
      g.raw(d*(.007+len*v),.0016*Math.sin(u*9)*Math.sin(v*3.1),z+sweep*v+w,u,v,len/.13);
    },false);
  }
};
// `own` needs a `call` uniform, how much the eyes glow.
export const lacquer=(u,own,header='',motion='')=>paint({...u,...own},header,motion,`vec3 shade=pigment;${skin}`,{},'uniform float call;');
// `own`: `beat` runs on, `spread` is 1 in flight and 0 folded.
export const glass=(u,own)=>new ShaderMaterial({uniforms:{...u,...own},vertexColors:true,transparent:true,depthWrite:false,side:DoubleSide,
    vertexShader:`attribute float part;uniform float beat,spread;varying vec3 at,nrm,see;
    void main(){
      vec3 p=position;at=color;
      float back=step(position.z,.0155),phase=beat-back*1.5;
      // They twist as they beat, fore and hind out of step.
      float lift=(.60*sin(phase)+.12)*spread+(1.-spread)*-.22,k=abs(p.x)-.007;
      p.y+=k*sin(lift)+.0135;p.x=part*(.007+k*cos(lift));
      p.z-=.010*cos(phase)*k/.13*spread;
      p.y+=(color.r-.5)*.016*cos(phase)*spread*k/.13;
      nrm=normalize(vec3(-part*sin(lift),cos(lift),.35*cos(phase)*spread));
      vec4 mv=modelViewMatrix*vec4(p,1.);see=-mv.xyz;nrm=normalMatrix*nrm;
      gl_Position=projectionMatrix*mv;
    }`,
    fragmentShader:`precision highp float;
    uniform float night;varying vec3 at,nrm,see;
    vec2 rnd(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5);}
    void main(){
      vec2 q=vec2(at.y*17.*at.z,at.x*5.5);
      // Veins are the borders between cells, long ones run to the tip.
      vec2 i=floor(q),f=fract(q);float d1=9.,d2=9.;
      for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=g+.5+.34*(rnd(i+g)-.5)-f;float d=dot(o,o);if(d<d1){d2=d1;d1=d;}else if(d<d2)d2=d;}
      float w=fwidth(q.x)+fwidth(q.y);
      float vein=(1.-smoothstep(.02,.07+w*.6,sqrt(d2)-sqrt(d1)))*(1.-smoothstep(.5,1.6,w)*.7);
      vein*=smoothstep(.02,.14,at.y);
      float rim=max(smoothstep(.90,.97,at.x),(1.-smoothstep(0.,.05,at.x))*.7*smoothstep(.02,.14,at.y));
      float mark=smoothstep(.80,.815,at.y)*smoothstep(.885,.87,at.y)*smoothstep(.72,.76,at.x);
      vec3 n=normalize(nrm),v=normalize(see);float facing=abs(dot(n,v));
      vec3 film=.5+.5*cos(6.2832*(facing*1.5+at.y*.7+at.x*.35+vec3(0.,.33,.67)));
      vec3 c=mix(vec3(.72,.88,.95),film,.62)*(1.-.45*night);
      float a=.13+.34*pow(1.-facing,2.)+.10*film.g;
      c=mix(c,vec3(.05,.10,.12),max(vein*.85,rim));a=max(a,max(vein*.62,rim*.9));
      c=mix(c,vec3(.85,.30,.06),mark);a=max(a,mark*.9);
      gl_FragColor=vec4(c,a);
      #include <colorspace_fragment>
    }`});
