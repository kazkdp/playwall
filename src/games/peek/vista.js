// Shared light, haze and animation for the next seven landscapes. Each layer
// stays fixed in the opening. Only the active pair of meshes submits draws.
import * as T from 'three';
import { THEMES, PALM, HOLLOW, HILL, SNOW, MESA, CORAL, KEEP } from './themes.js';
import { landscapeKit, layers } from './terrain.js';
import { landforms } from './landforms.js';
import { archipelago, trench, wetland } from './water.js';
import { alpine, pasture, canyon, citadel } from './uplands.js';

// Zenith, horizon, haze, ledge, direction of the brightest part of the sky.
const worlds={
  [PALM]:[archipelago,0x167ce0,0xfff4c8,0x95d4e2,0xf3c886,[-.41,.39,-1]],
  [HOLLOW]:[wetland,0x0b0d3e,0xc17db0,0x544583,0x165656,[-.23,.32,-1]],
  [HILL]:[pasture,0x259fdd,0xfff1be,0xe4cca1,0xa4b43e,[-.55,.48,-1]],
  [SNOW]:[alpine,0x1b418b,0xffc3b8,0xb0b8df,0xcbe7ff,[-.32,.27,-1]],
  [MESA]:[canyon,0x793182,0xffb551,0xf8996b,0xee8f44,[-.23,.24,-1]],
  [CORAL]:[trench,0x66fffc,0x08528c,0x0d729a,0x42969e,[-.34,.81,-1]],
  [KEEP]:[citadel,0x46358e,0xffb782,0xd18aa2,0x6f974b,[-.56,.36,-1]]
};
const air=`
  uniform float theme,time;
  uniform vec3 zenith,horizon,haze,sun;
  uniform sampler2D weather;
  uniform vec3 visitLight;
  varying vec3 ray;
`;
const skyFragment=air+`
  void main(){
    vec3 d=normalize(ray);
    float y=max(d.y,0.);
    float dist=length(d-sun);
    vec3 c=mix(horizon,zenith,smoothstep(-.04,.82,y));
    vec2 uv=d.xz*(.145/(y+.19))+vec2(.0016*time,0.);
    vec3 brush=texture2D(weather,uv).rgb;
    if(theme==8.){
      float ripples=texture2D(weather,uv*3.2-vec2(.008*time,.003*time)).b;
      float rayLight=texture2D(weather,vec2(.78*(d.x+.4*y)+.003*time,.25)).r;
      c=mix(vec3(.006,.026,.19),vec3(.069,.79,.88),smoothstep(-.25,.92,y));
      c+=vec3(.13,.51,.47)*smoothstep(.49,.76,rayLight)*smoothstep(-.12,.83,y);
      c+=vec3(.54,.68,.57)*smoothstep(.56,.97,y)*smoothstep(.53,.84,ripples+.32*brush.r);
    }else{
      float f=brush.r+.15*texture2D(weather,uv*3.).r;
      float clouds=smoothstep(.49,.74,f)*smoothstep(.025,.22,y);
      vec3 tint=mix(haze,vec3(1.,.94,.8),smoothstep(.44,.78,f));
      if(theme==7.||theme==9.)tint=mix(vec3(.72,.23,.36),vec3(1.,.68,.36),brush.b);
      if(theme==1.||theme==5.){
        vec2 p=vec2(atan(d.x,-d.z),asin(clamp(d.y,-1.,1.)))*49.;
        float k=fract(sin(dot(floor(p),vec2(13.2,57.7)))*3861.);
        float star=length(fract(p)-.5);
        c+=smoothstep(.1,.38,y)*step(.86,k)*(1.-smoothstep(.013,.073,star));
        if(theme==1.)tint=vec3(.121,.092,.37);
        else{
          float a=d.y-.48-.21*d.x;
          float ribbon=texture2D(weather,vec2(d.x*.41+time*.001,.25)).r;
          c+=vec3(.034,.56,.48)*exp(-abs(a+.38*ribbon-.21)*11.)*ribbon;
        }
      }
      // Distant weather stays at the horizon, behind the ridges.
      float bank=texture2D(weather,vec2(d.x*.37+d.z*.22+.003*time,.71)).r;
      float curtain=smoothstep(.47,.77,bank)*(1.-smoothstep(.12,.43,y));
      c=mix(c,tint,clouds*.8);
      c=mix(c,haze*.78,.61*curtain);
      vec3 light=theme==1.?vec3(.56,.9,1.):vec3(1.,.67,.25);
      c+=light*(.23*exp(-dist*3.)+.53*exp(-dist*13.));
      float radius=theme==7.?.108:.067;
      c=mix(c,theme==1.?vec3(.79,.98,1.):vec3(1.,1.,.78),1.-smoothstep(radius,radius+.003,dist));
    }
    gl_FragColor=vec4(mix(haze,c,smoothstep(-.15,.05,d.y))*visitLight,1.);
    #include <colorspace_fragment>
  }
`;
const surface=air+`
  uniform bool surround;
  varying vec3 local,pigment;
  varying float tag;
`;
const vertexShader=surface+`
  attribute float kind;
  void main(){
    vec3 p=position;
    pigment=color;
    tag=kind;
    if(kind==5. && surround)p=vec3(0.);
    if(kind==2.)p.x+=(.021+.018*sin(.83*time+p.x*.76+p.z))*sin(time*1.4+p.x*2.+p.z*3.);
    if(kind==6.){
      float phase=p.z*2.6+p.x*1.41+time*.47;
      p+=vec3(.1*sin(phase),.086*sin(phase*1.2),.12*cos(phase));
      pigment*=1.06+.77*sin(phase*2.1);
    }
    if(kind==7.||kind==8.){
      if(kind==8.)p.y+=.123*sin(time*2.6+p.z*3.);
      p.x+=5.7*sin(time*.093);
      p.y+=.28*sin(time*.43);
    }
    if(kind==9.||kind==10.){
      // Far beyond the covers. Travel continues through other gate visits.
      float u=mod(time+9.,73.)/41.;
      if(theme==8.){
        p.y+=smoothstep(1.1,4.9,-p.x)*.69*sin(time*.93+p.x*.52);
        p.z+=.29*sin(p.x*.58+time*.31);
      }else{
        p.y+=.16*sin(time*1.44)+.39*abs(p.z)*sin(time*1.44-.33*abs(p.z));
        p.y+=.19*p.z;
      }
      p*=smoothstep(0.,.1,u)*(1.-smoothstep(.9,1.,u));
      p+=vec3(-21.+42.*min(u,1.),(theme==8.?3.82:5.25)+.52*sin(6.28*u),-13.3);
    }
    if(kind==11.){
      float a=time*.41;
      p.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xy;
      p+=vec3(-3.36,1.66,-7.21);
    }
    if(kind==13.)p.y-=mod(time*.185+p.z,3.6);
    if(kind==14.){
      float x=7.1*sin(.097*time);
      p+=vec3(x,2.26+.083*x,-9.2);
    }
    if(kind==15.)p.z+=.042*sin(time*2.13+p.x*11.);
    local=p;
    ray=p-transpose(mat3(modelViewMatrix))*(-modelViewMatrix[3].xyz);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }
`;

const fragmentShader=surface+`
  uniform vec3 moves,roots[3];
  void main(){
    if(!surround && local.z>0.)discard;
    float r=length(ray);
    vec3 d=ray/max(.001,r);
    float glow=max(0.,dot(d,sun));
    vec2 q=local.xz+local.y*vec2(.37,-.54);
    vec3 grain=texture2D(weather,.41*q).rgb;
    vec3 shade=texture2D(weather,.093*q+.0018*time).rgb;
    vec3 c=pigment;
    if(tag<2.5){
      c*=.68+.22*grain.g+.45*shade.r;
      float gust=texture2D(weather,q*.047+vec2(time*.005,0.)).r;
      c*=mix(.79,1.14,smoothstep(.33,.68,gust));
      if(theme==7. && tag<.5){
        float strata=sin(local.y*26.+3.1*shade.b+1.6*grain.r);
        c*=.86+.13*strata+.14*smoothstep(.53,.8,grain.r);
      }
      if(theme==8.)c+=vec3(.048,.16,.12)*smoothstep(.58,.84,shade.r+.25*grain.b);
    }
    if(abs(tag-1.)<.1){
      float contact=0.;
      for(int i=0;i<3;i++){
        vec2 p=(local.xz-roots[i].xz)*(.114/roots[i].y);
        float s=1.-smoothstep(.033,.121,length(p));
        s+=.7*(1.-smoothstep(.03,.159,length((p-vec2(.048,.03))*vec2(.88,1.))));
        contact=max(contact,s*(1.-moves[i]));
      }
      c*=1.-contact*vec3(.43,.41,.29);
    }
    if(abs(tag-3.)<.1){
      float pulse=sin(q.y*28.+shade.r*21.+time*1.23);
      float crest=smoothstep(.94,1.,pulse)*smoothstep(.4,.72,grain.r);
      float path=abs(d.x+.23+.22*(shade.b-.5));
      if(theme==0.){
        c=mix(vec3(.03,.86,.68),vec3(.019,.23,.56),smoothstep(1.25,8.,r));
        c+=.68*crest+.14*shade.r+.11*sin(q.y*14.+4.*grain.r+time)*shade.b;
        c+=vec3(.28,.23,.13)*smoothstep(.7,.92,grain.r+.25*shade.r);
        c+=.62*(1.-smoothstep(1.1,1.34,r+.12*grain.b));
      }else if(theme==1.){
        c=mix(vec3(.012,.032,.103),vec3(.13,.091,.26),shade.r);
        c+=vec3(.26,.57,.83)*(1.-smoothstep(.0,.31,path))*(.42+.31*pulse)*(.29+.65*grain.b);
        c+=vec3(.07,.31,.49)*crest;
      }else c+=vec3(.45,.27,.18)*crest;
    }
    if(abs(tag-12.)<.1){
      float flow=texture2D(weather,vec2(local.x*1.29,(local.y+time*1.7)*.065)).r;
      c+=vec3(.38,.45,.36)*smoothstep(.31,.73,flow);
    }
    float fog=1.-exp(-.051*max(0.,r-1.2));
    if(theme==8.)fog=1.-exp(-.109*max(0.,r-1.15));
    if(abs(tag-4.)<.1 || abs(tag-6.)<.1)fog*=.36;
    vec3 airLight=mix(haze,horizon,.47*pow(glow,6.));
    c=mix(c,airLight,fog);
    if(theme==8.){
      float shaft=texture2D(weather,vec2(.78*(d.x+.4*d.y)+time*.003,.25)).r;
      c+=vec3(.04,.18,.21)*smoothstep(.46,.74,shaft)*smoothstep(.65,9.,r);
    }
    gl_FragColor=vec4(c*visitLight,1.);
    #include <colorspace_fragment>
  }
`;

export function vistaTerrain(id){
  const [build,,,fog,edge]=worlds[id];
  const kit=landforms(landscapeKit(2749+id*29));
  build(kit);
  const lip=(x,y,c)=>kit.point(x,y,-.001,c,1,5);
  kit.quad(lip(-.65,-.345,edge),lip(.65,-.345,edge),lip(.65,-1.65,fog),lip(-.65,-1.65,fog));
  return kit;
}

export function vista(parent,time,moves,surround,data,id,weather){
  const [,top,rim,fog,,dir]=worlds[id];
  const color=hex=>({value:new T.Color(hex)});
  const params={theme:{value:id},zenith:color(top),horizon:color(rim),haze:color(fog),
    sun:{value:new T.Vector3(...dir).normalize()}};
  return layers(parent,data,time,moves,surround,id,{name:THEMES[id],weather,params,skyFragment,vertexShader,fragmentShader});
}
