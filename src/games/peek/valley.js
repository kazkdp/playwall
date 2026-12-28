import * as T from 'three';
import { windowed } from './fracture.js';
import { landscapeKit, weatherMap } from './terrain.js';
import { grove } from './grove.js';

// A single slow crossing. The flight continues while other gates are open.
// Wings fold around the body axis, with a delayed wave at the tails.
function moonMoth({point,tri,quad}){
  for(const side of [-1,1]){
    const v=(x,y,c)=>point(side*x,y,0,c,1,3);
    const body=v(0,.12,0x134050);
    const outline=[[0,.37],[.54,.76],[1.37,.98],[1.66,.95],[1.52,.43],[1.34,.18],
      [.89,-.05],[1.08,-.28],[.84,-.65],[.57,-.78],[.44,-1.38],[.31,-1.51],
      [.3,-.83],[.1,-.59],[0,-.27]];
    let rim,inside;
    for(const [i,[x,y]] of outline.entries()){
      const a=v(x,y,0x173652),b=v(.89*x,.86*y,0x55d9b4);
      if(i){
        quad(rim,inside,b,a);
        tri(body,inside,b);
      }
      rim=a;inside=b;
    }
    for(const [x,y,r] of [[1.08,.48,.17],[.59,-.38,.114]]){
      const centre=point(side*x,y,.027,0x492759,1,3);
      let last;
      for(let i=0;i<=10;i++){
        const a=i*Math.PI/5;
        const p=point(side*(x+r*Math.cos(a)),y+r*Math.sin(a),.019,0xffc75f,1.3,3);
        if(i)tri(centre,last,p);
        last=p;
      }
    }
    tri(v(0,.27,0x292341),v(.075,.18,0x292341),v(0,-.59,0x291f43));
    tri(v(0,.27,0x292341),v(.04,.26,0x292341),v(.24,.57,0x291f43));
  }
}

const air=`
  uniform float time;
  uniform sampler2D weather;
  varying vec3 ray;
  const vec3 sun=vec3(.264,.327,-.907);
  vec3 mist(vec3 d){
    float s=max(0.,dot(sun,d));
    return mix(vec3(.25,.436,.554),vec3(1.,.661,.338),s*s*s*s);
  }
`;

const skyFragment=air+`
  void main(){
    vec3 d=normalize(ray);
    float altitude=smoothstep(-.08,.85,d.y);
    vec3 gold=mist(d);
    vec3 sky=mix(gold,vec3(.044,.287,.46),altitude);
    vec2 uv=.37*d.xz/(.28+max(d.y,0.));
    vec3 cloud=texture2D(weather,uv+vec2(.0013*time,0.)).rgb;
    float light=smoothstep(.45,.71,cloud.r+.13*cloud.b);
    sky=mix(sky,mix(vec3(1.,.774,.491),vec3(1.,.947,.791),altitude),light*.83);
    float dist=length(d-sun);
    sky+=vec3(1.,.535,.166)*(.41*exp(-dist*4.)+.86*exp(-dist*13.));
    sky=mix(sky,vec3(1.,1.,.84),1.-smoothstep(.057,.061,dist));
    sky=mix(gold,sky,smoothstep(.01,.245,d.y));
    sky=mix(sky,vec3(.037,.096,.129),1.-smoothstep(-.45,-.04,d.y));
    gl_FragColor=vec4(sky,1.);
    #include <colorspace_fragment>
  }
`;

const valleyVertex=air+`
  attribute float kind;
  uniform bool surround;
  varying vec3 pigment,local;
  varying float ground;
  void main(){
    vec3 p=position;
    vec3 eye=transpose(mat3(modelViewMatrix))*(-modelViewMatrix[3].xyz);
    ground=kind==1.?1.:0.;
    pigment=color;
    if(kind==2.){
      p.x+=.008*sin(1.3*time+4.*p.x+6.*p.z);
    }else if(kind==3.){
      float t=mod(time+5.,68.);
      float u=t/29.;
      float beat=sin(2.24*time-.51*abs(p.x)+.52*min(p.y,0.));
      float a=.38+.58*beat;
      p.z+=abs(p.x)*sin(a);
      p.x*=cos(a);
      p.y+=.145*beat;
      p.yz=mat2(.82,-.57,.57,.82)*p.yz;
      p*=smoothstep(0.,.12,u)*(1.-smoothstep(.88,1.,u));
      p+=vec3(-14.+28.*min(u,1.),4.57+.68*sin(5.*u),-12.8+1.38*sin(6.28*u));
    }else if(kind==4.){
      float phase=p.x*19.+p.z*27.+time*.48;
      p+=vec3(.18*sin(phase),.14*sin(phase*.74),.07*cos(phase));
      pigment*=1.+.46*sin(phase);
    }else if(kind==5. && surround){
      p=vec3(0.);
    }
    local=p;
    ray=p-eye;
    float r=length(p.xz);
    vec3 d=p/max(length(p),.001);
    // Cool skylight on the shadow side. Warm rim light increases up-valley.
    float light=max(dot(sun,d),0.);
    float height=smoothstep(-1.35,.6,p.y);
    float veil=(1.-exp(-.037*max(0.,r-1.)))*(.84+.36*light);
    veil+=.34*smoothstep(1.,6.,r)*(1.-height);
    vec3 haze=mix(vec3(.065,.205,.26),mist(d),smoothstep(2.,26.,r));
    pigment=mix(pigment*vec3(1.03,.96,.94),haze,min(.97,veil));
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }
`;

const valleyFragment=air+`
  uniform vec3 moves;
  uniform bool surround;
  varying vec3 pigment,local;
  varying float ground;
  void main(){
    if(!surround && local.z>0.)discard;
    vec3 d=normalize(ray);
    vec2 q=local.xz+local.y*vec2(.36,-.64);
    vec3 grain=texture2D(weather,q*.69).rgb;
    vec3 brush=texture2D(weather,q*.164+vec2(time*.002,0.)).rgb;
    float shade=smoothstep(.32,.74,brush.r+.39*grain.r-.17);
    vec3 c=pigment*mix(vec3(.52,.66,.84),vec3(1.27,1.14,1.01),shade);
    c*=.91+.18*grain.g;
    if(ground>.5){
      c*=.68+.56*grain.b+.27*brush.b;
      float contact=0.;
      for(int i=0;i<3;i++){
        vec2 p=local.xz-vec2(float(i-1)*.225,-.215);
        float base=1.-smoothstep(.048,.124,length(p));
        float shade=1.-smoothstep(.037,.16,length((p+vec2(.03,-.038))*vec2(1.,.74)));
        contact=max(contact,(base*.44+shade*.44)*(1.-moves[i]));
      }
      c*=mix(vec3(1.),vec3(.17,.14,.31),contact);
    }
    float r=length(ray);
    float glow=max(dot(d,sun),0.);
    float shaft=texture2D(weather,vec2((d.x-.5*d.y)*.81+time*.001,.2)).r;
    c+=vec3(1.,.67,.28)*smoothstep(.36,.72,shaft)*pow(glow,9.)*.32*smoothstep(1.,12.,r);
    c=mix(c,mist(d),smoothstep(12.,42.,r)*.72);
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }
`;

export function mushroomValley(parent,time,moves,surround){
  const kit=landscapeKit(361);
  grove(kit);
  moonMoth(kit);
  for(let i=0;i<92;i++){
    const a=kit.random()*6.283,r=1.12+kit.random()*3,x=r*Math.sin(a),z=r*Math.cos(a);
    const y=kit.random()*1.73,w=r*(.0013+.002*kit.random());
    const v=(u,b)=>kit.point(x+u*w*Math.cos(a),y+w*b,z-u*w*Math.sin(a),0xffdf74,1.54,4);
    kit.quad(v(0,1),v(-1,0),v(0,-1),v(1,0));
  }
  // Close the cut edge of the meadow when looking down through a window.
  // On entry the continuous ground extends behind the viewer instead.
  const lip=(x,y,c)=>kit.point(x,y,-.001,c,1,5);
  kit.quad(lip(-.61,-.345,0x627e32),lip(.61,-.345,0x627e32),
    lip(.61,-1.7,0x211831),lip(-.61,-1.7,0x211831));
  const map=weatherMap(kit.random),uniforms={time,moves,surround,weather:{value:map}};
  const sky=new T.Mesh(new T.SphereGeometry(12,24,16),windowed(new T.ShaderMaterial({
    uniforms,side:T.BackSide,depthWrite:false,
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray=position-transpose(mat3(modelViewMatrix))*(-modelViewMatrix[3].xyz);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_Position.z=gl_Position.w;
      }`,
    fragmentShader:skyFragment
  })));
  // Draw sky last among opaque surfaces so the valley masks its cloud shader.
  sky.renderOrder=3;
  const hills=new T.Mesh(kit.geometry(),windowed(new T.ShaderMaterial({
    uniforms,side:T.DoubleSide,vertexColors:true,vertexShader:valleyVertex,fragmentShader:valleyFragment
  })));
  hills.name='Toadstool Wood valley';
  sky.visible=hills.visible=false;
  parent.add(sky,hills);
  return {
    show(active,inside){
      sky.visible=hills.visible=active;
      if(active){windowed(sky.material,inside);windowed(hills.material,inside);}
    }
  };
}
