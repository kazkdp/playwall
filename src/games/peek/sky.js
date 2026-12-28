// Two distant skies share a small texture and the same portal-aware renderer.
// Only the close bank or crater floor receives contact from the hiding places.
import { CLOUD } from './themes.js';
import { landscapeKit, layers } from './terrain.js';
import { cloudBanks, sunset, flight } from './banks.js';
import { lunarBasin, orbit } from './basin.js';

const air=`
  varying vec3 ray;
  uniform sampler2D weather;
  uniform vec3 visitLight;
  uniform float time;
`;
const surface=air+`
  varying vec3 pigment,local;
  varying float tag;
  uniform bool surround;
`;

function vertex(cloud){
  return surface+`
    attribute float kind;
    void main(){
      vec3 p=position;
      tag=kind;
      pigment=color;
      if(kind==5. && surround)p=vec3(0.);
      ${cloud?flight:''}
      local=p;
      ray=p-transpose(mat3(modelViewMatrix))*(-modelViewMatrix[3].xyz);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }
  `;
}
function fragment(cloud){
  return surface+`
    uniform vec3 moves,roots[3];
    void main(){
      if(!surround && local.z>0.)discard;
      float r=length(ray);
      vec3 d=ray/max(.001,r);
      vec2 uv=local.xz+local.y*vec2(.47,.35);
      vec3 c=pigment;
      vec3 stroke=texture2D(weather,uv*.31).rgb;
      ${cloud?`
        if(abs(tag-2.)<.1){
          // Falling ribbons of water dissolve into the mist below.
          float silk=texture2D(weather,vec2(local.x*1.4,(local.y+time*1.1)*.056)).r;
          c+=vec3(.52,.34,.16)*smoothstep(.49,.77,silk);
        }else if(tag<1.5){
          c*=.71+.45*stroke.r+.21*stroke.g;
        }
        float light=max(0.,dot(d,normalize(vec3(-.53,.26,-1.))));
        float veil=smoothstep(2.,24.,r)*.86+.76*(1.-smoothstep(-3.6,-.72,local.y));
        c=mix(c,mix(vec3(.56,.32,.64),vec3(1.,.63,.49),light*light),min(.98,veil));
        c+=vec3(1.,.44,.16)*.23*pow(light,15.)*smoothstep(1.,7.,r);
      `:`
        if(tag<1.5){
          float dust=texture2D(weather,uv*.049).b;
          c*=.44+.42*stroke.g+.37*stroke.r+.39*dust;
        }
        c=mix(c,vec3(.19,.165,.38),smoothstep(6.,35.,r)*.68);
      `}
      if(abs(tag-1.)<.1){
        float shadow=0.;
        for(int i=0;i<3;i++){
          vec2 p=(local.xz-roots[i].xz)*(.114/roots[i].y);
          float s=1.-smoothstep(.022,.12,length(p));
          s+=.77*(1.-smoothstep(.035,.153,length((p-vec2(.048,.036))*vec2(.86,1.))));
          shadow=max(shadow,s*(1.-moves[i]));
        }
        c*=1.-shadow*vec3(.4,.4,.27);
      }
      gl_FragColor=vec4(c*visitLight,1.);
      #include <colorspace_fragment>
    }
  `;
}

export function skyWorldTerrain(id){
  const cloud=id===CLOUD,kit=landscapeKit(cloud?843:436);
  if(cloud)cloudBanks(kit);
  else lunarBasin(kit);
  const edge=(x,y,c)=>kit.point(x,y,-.001,c,1,5);
  const lip=cloud?0xffe0c9:0x827cab;
  kit.quad(edge(-.65,-.345,lip),edge(.65,-.345,lip),
    edge(.65,-1.6,0x433770),edge(-.65,-1.6,0x433770));
  return kit;
}

export function skyWorld(parent,time,moves,surround,data,id){
  const cloud=id===CLOUD;
  return layers(parent,data,time,moves,surround,id,{
    name:cloud?'Cloud Sea islands':'Moonrise basin',
    skyFragment:air+(cloud?sunset:orbit),vertexShader:vertex(cloud),fragmentShader:fragment(cloud)
  });
}
