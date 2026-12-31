import { DataTexture,DoubleSide,GreaterDepth,LinearFilter,LinearMipmapLinearFilter,RepeatWrapping,ShaderMaterial } from 'three';
import { paint,random } from './craft.js';

// Everything in the Lily Ocean is lit from here: the sky, its mirror image
// in the water and the living things between them. Planets, rings, nebula
// and stars are worked out per pixel, so they stay sharp and sit at
// infinity for both eyes. That is what makes them look enormous.
export const WATER=-.052;
export const PAD=1,PETAL=2,LEAF=3,STEM=4,GLOW=5,SHELL=6,PEARL=7,DECK=8,SAND=9,CORAL=10,JELLY=11,
  FISH=12,BOAT=13,RAY=14,DRIFT=15,LAMP=16,FILM=17,ROCK=18;

// One tileable noise picture: broad cloud, a second cloud, then grain.
export function cloudMap(){
  const rand=random(4127),n=128,data=new Uint8Array(n*n*4);
  for(let c=0;c<3;c++){
    const field=new Float32Array(n*n);
    for(const [size,amount] of c<2?[[4,.44],[8,.27],[16,.16],[32,.08],[64,.05]]:[[32,.4],[64,.35],[128,.25]]){
      const grid=Float32Array.from({length:size*size},rand),step=n/size;
      for(let k=0;k<n*n;k++){
        const x=k%n/step,y=Math.floor(k/n)/step,a=Math.floor(x),b=Math.floor(y);
        const u=x-a,v=y-b,s=u*u*(3-2*u),t=v*v*(3-2*v),r=(a+1)%size,d=(b+1)%size;
        field[k]+=amount*((grid[b*size+a]*(1-s)+grid[b*size+r]*s)*(1-t)+(grid[d*size+a]*(1-s)+grid[d*size+r]*s)*t);
      }
    }
    for(let k=0;k<n*n;k++)data[k*4+c]=255*Math.min(1,Math.max(0,(field[k]-.5)*1.7+.5));
  }
  const map=new DataTexture(data,n,n);
  map.wrapS=map.wrapT=RepeatWrapping;
  map.magFilter=LinearFilter;map.minFilter=LinearMipmapLinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;
  return map;
}

const head=`
  uniform float veil,wind,home;
  uniform sampler2D cloudy;
  uniform vec4 planet,moon;
  uniform vec3 ringAxis,planetTint;
  varying vec3 ray,eyeAt;
`;
// The eye relative to a vertex, in the bank's own axes. Works for each
// eye without knowing how the headset draws the pair.
const toRay='ray=p+transpose(mat3(modelViewMatrix))*modelViewMatrix[3].xyz;eyeAt=p-ray;';

const sky=`
  vec3 sunDir(){return normalize(vec3(sunPath.x,sunPath.y,-1.));}
  // The colour of far air. Distant leaves melt into exactly this.
  vec3 airTone(vec3 d){
    float up=max(d.y,0.);
    vec3 zenith=mix(vec3(.050,.115,.215),vec3(.014,.026,.105),sunPath.w);
    vec3 middle=mix(vec3(.060,.225,.285),vec3(.048,.105,.23),sunPath.w);
    vec3 rim=mix(vec3(.38,.41,.42),vec3(.56,.25,.20),sunPath.z);
    rim=mix(rim,vec3(.115,.20,.33),.82*sunPath.w);
    vec3 c=mix(middle,zenith,smoothstep(.14,.92,up));
    c=mix(c,rim,exp(-up*8.));
    float glow=max(0.,dot(d,sunDir()));
    c+=mix(vec3(1.,.38,.25),vec3(.30,.55,.80),sunPath.w)*(.16*pow(glow,9.)+.42*pow(glow,60.));
    c*=.86;
    return mix(c,vec3(.17,.25,.31)*(1.-.45*sunPath.w),weather.x*.72);
  }
  vec3 heavens(vec3 d,float detail){
    vec3 c=airTone(d);
    float clear=1.-.86*weather.x,up=max(d.y,0.);
    float height=smoothstep(.02,.34,up);
    vec2 uv=d.xy/(1.15-d.z);
    // Two crossing ribbons of rose and violet gas.
    float broad=texture2D(cloudy,uv*.83+vec2(.11,.37)).r;
    float fine=texture2D(cloudy,uv*2.1+.35*broad).g;
    float band=uv.y-.34-.55*uv.x+.42*(broad-.5);
    float gas=exp(-band*band*38.)*smoothstep(.30,.86,fine*.62+broad*.5);
    float wisp=exp(-pow(uv.y-.21+.72*uv.x+.3*(fine-.5),2.)*70.)*smoothstep(.45,.8,broad);
    c+=(vec3(.36,.055,.115)*gas+vec3(.13,.065,.27)*wisp)*clear*height*(.62+.55*sunPath.w);
    c+=vec3(.62,.30,.27)*gas*gas*fine*fine*clear*height*.6;
    // Stars, filtered so they never crawl when the head moves.
    if(detail>.5){
      vec2 grid=uv*74.,cell=floor(grid);
      float k=fract(52.98*fract(dot(cell,vec2(.06711,.00584))));
      vec2 spot=fract(grid)-.5-.6*(vec2(fract(k*47.),fract(k*91.))-.5);
      float aa=clamp(fwidth(grid.x),.05,.4);
      float star=step(.8,k)*(1.-smoothstep(0.,aa*1.25,length(spot)))*(.06/aa);
      c+=vec3(.82,.93,1.)*star*clear*smoothstep(.1,.5,up)*(.5+.9*sunPath.w)*(.72+.28*sin(clock*1.6+k*120.));
    }
    // The giant and its rings, both seen through the evening haze.
    vec3 light=normalize(vec3(.80,.40,.27));
    float b=dot(d,planet.xyz),disc=b*b-1.+planet.w*planet.w;
    float haze=mix(.42,.96,smoothstep(-.02,.42,up))*clear;
    float edge=fwidth(disc)+1e-5,body=smoothstep(-edge,edge,disc)*step(0.,b);
    vec3 surface=vec3(0.);
    if(body>0.){
      vec3 n=(d*(b-sqrt(max(disc,0.)))-planet.xyz)/planet.w;
      float lat=dot(n,ringAxis);
      float swirl=texture2D(cloudy,vec2(n.x*.33+clock*.0006,lat*.9)).r;
      float belt=texture2D(cloudy,vec2(.31,lat*.72+.055*swirl)).g;
      float day=smoothstep(-.16,.62,dot(n,light));
      surface=mix(planetTint*vec3(.62,.50,.50),mix(planetTint,vec3(1.,.80,.62),.50),smoothstep(.32,.66,belt));
      surface*=(.66+.62*swirl)*day;
      float limb=1.-clamp(-dot(n,d),0.,1.);
      surface+=planetTint*pow(limb,3.)*day*.85;
      // The rings throw a thin curved shadow over the cloud tops.
      float back=dot(n,ringAxis)/dot(light,ringAxis);
      float at=length(n-light*back);
      surface*=1.-.45*step(back,0.)*smoothstep(1.32,1.4,at)*(1.-smoothstep(2.1,2.3,at));
      c=mix(c,c*.42+surface*.66,body*haze);
    }
    float slope=dot(d,ringAxis),reach=dot(planet.xyz,ringAxis)/(abs(slope)<1e-4?1e-4:slope);
    vec3 q=(d*reach-planet.xyz)/planet.w;
    float r=length(q),span=smoothstep(1.30,1.36,r)*(1.-smoothstep(2.32,2.52,r));
    if(reach>0. && span>0.){
      float blur=clamp(fwidth(r)*9.,0.,1.);
      float lane=texture2D(cloudy,vec2(r*1.05,.13)).r;
      float thread=texture2D(cloudy,vec2(r*2.3,.61)).b;
      float dense=mix(smoothstep(.25,.78,lane*.62+thread*.44),.5,blur);
      dense*=1.-.92*smoothstep(.022,.0,abs(r-1.93)-.012);
      float along=dot(q,light);
      float shade=along<0.?smoothstep(.93,1.03,length(q-light*along)):1.;
      float front=max(1.-body,step(reach,b-sqrt(max(disc,0.))));
      vec3 ice=mix(vec3(1.,.50,.33),vec3(1.,.86,.72),smoothstep(1.4,2.2,r));
      c=mix(c,c*.34+ice*(.10+.98*shade),dense*span*front*haze*.92);
    }
    // A small companion with a soft terminator.
    float m=dot(d,moon.xyz),md=m*m-1.+moon.w*moon.w,me=fwidth(md)+1e-5;
    float mb=smoothstep(-me,me,md)*step(0.,m);
    if(mb>0.){
      vec3 n=(d*(m-sqrt(max(md,0.)))-moon.xyz)/moon.w;
      float seas=texture2D(cloudy,n.xy*.21+.4).r;
      c=mix(c,c*.75+vec3(.50,.56,.62)*(.45+.6*seas)*smoothstep(-.1,.7,dot(n,light)),mb*haze);
    }
    // Long cloud banks resting on the horizon, lit pink from below.
    float bank=texture2D(cloudy,vec2(uv.x*.62+.0012*clock,up*2.6+.2)).r;
    float puff=texture2D(cloudy,vec2(uv.x*1.9-.002*clock,up*5.)).g;
    float cover=smoothstep(.47-.2*weather.x,.78,bank*.7+puff*.34)*smoothstep(.0,.05,up)*(1.-smoothstep(.17+.5*weather.x,.40+.5*weather.x,up));
    vec3 lit=mix(airTone(d)*.62,airTone(vec3(d.x,.015,d.z))*1.12,smoothstep(.35,.75,puff));
    return mix(c,lit,cover*.78);
  }
`;
// What the deep looks like along a ray that enters below the waterline.
const deep=`
  vec3 deepTone(vec3 d){
    vec3 c=mix(vec3(.004,.030,.075),vec3(.012,.19,.235),smoothstep(-.75,.16,d.y));
    float shaft=texture2D(cloudy,vec2(d.x*.62-.32*d.y+.0022*clock,.27)).r;
    c+=vec3(.05,.33,.33)*smoothstep(.45,.82,shaft)*smoothstep(-.62,.12,d.y);
    c+=vec3(.36,.17,.10)*sunPath.z*pow(max(0.,1.-abs(d.x-sunPath.x)*1.3),4.)*smoothstep(-.4,.15,d.y);
    return c*mix(1.,.62,sunPath.w);
  }
`;
const wash='c=mix(c,vec3(.58,.69,.71),veil);';
const common=`
  precision highp float;
  uniform float clock,night,harvest,welcome;
  uniform vec4 sunPath,weather;
`;

export function skyMaterial(uniforms,test){
  return new ShaderMaterial({...test,uniforms,side:DoubleSide,depthWrite:false,
    vertexShader:head+`
      varying vec3 local;
      void main(){
        vec3 p=position;local=p;
        ${toRay}
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_Position.z=gl_Position.w*.99999;
      }`,
    fragmentShader:common+head+`
      varying vec3 local;
      ${sky}
      ${deep}
      void main(){
        vec3 d=normalize(ray);
        // Where did this ray cross the glass? Above the waterline is sky.
        float entry=eyeAt.y+d.y*eyeAt.z/max(.0001,-d.z);
        vec3 c;
        if(entry>${WATER})c=heavens(normalize(vec3(d.x,max(d.y,.0),d.z)),1.);
        else c=deepTone(d);
        ${wash}
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`});
}

export function waterMaterial(uniforms,test){
  return new ShaderMaterial({...test,uniforms,side:DoubleSide,
    vertexShader:head+`
      varying vec3 local;
      void main(){
        vec3 p=position;local=p;
        ${toRay}
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:common+head+`
      varying vec3 local;
      uniform vec3 foot;
      ${sky}
      ${deep}
      float hash(vec2 p){vec3 v=fract(p.xyx*vec3(.1031,.103,.0973));v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);}
      void main(){
        vec3 d=normalize(ray);
        float far=length(ray);
        vec2 p=local.xz;
        vec2 swell=texture2D(cloudy,p*.17+vec2(.006,.011)*clock).rg-.5;
        vec2 chop=texture2D(cloudy,p*.71+.09*swell+vec2(-.017,.021)*clock).gr-.5;
        vec2 skin=texture2D(cloudy,p*2.3+vec2(.031,-.026)*clock).rg-.5;
        // A gust shows as a darker, rougher patch gliding over still water.
        float paw=smoothstep(.48,.78,texture2D(cloudy,p*.12-vec2(.03,.012)*clock).g)*(.35+wind);
        vec2 tilt=.040*swell+(.030+.05*paw)*chop+(.014+.045*paw)*skin;
        if(weather.x>.01){
          vec2 q=p*5.,cell=floor(q);
          float k=hash(cell),age=fract(clock*.9+k);
          vec2 o=fract(q)-.5-.3*(vec2(k,fract(k*17.))-.5);
          float ringlet=length(o)-.42*age;
          tilt+=weather.x*(1.-age)*.55*normalize(o+.0001)*(1.-smoothstep(.0,.05,abs(ringlet)))*(1.-smoothstep(1.,3.,far));
        }
        vec3 c;
        if(gl_FrontFacing){
          tilt/=1.+.10*far;
          vec3 n=normalize(vec3(tilt.x,1.,tilt.y));
          vec3 r=reflect(d,n);r.y=abs(r.y)+.004;
          float facing=clamp(-dot(d,n),0.,1.);
          float mirror=mix(.10,1.,pow(1.-facing,3.));
          vec3 body=mix(vec3(.003,.085,.105),vec3(.012,.25,.24),.5+swell.x+.5*chop.y);
          body*=mix(1.,.5,sunPath.w);
          c=mix(body,heavens(normalize(r),0.),mirror*(1.-.28*paw));
          // Sparks where the low sun catches a crest.
          float glint=pow(max(0.,dot(normalize(r),sunDir())),90.);
          c+=mix(vec3(1.,.63,.40),vec3(.45,.75,1.),sunPath.w)*glint*smoothstep(.10,.30,skin.x+.6*chop.x)*2.2*(1.-weather.x);
          // Plankton light up after dark and where the wind stirs them.
          float seed=hash(floor(p*46.)),blip=length(fract(p*46.)-.5);
          float bloom=smoothstep(.52,.80,texture2D(cloudy,p*.41+.008*clock).r);
          c+=vec3(.10,.85,.80)*step(.90,seed)*(1.-smoothstep(.08,.34,blip))*(.5+.5*sin(clock*1.9+seed*90.))
            *(.15+sunPath.w*1.5+.5*paw)*bloom*(1.-smoothstep(1.2,3.6,far));
          c+=vec3(.006,.075,.08)*bloom*sunPath.w;
          // Warm light from the lotus door or the mouth of the shell.
          vec2 lane=p-vec2(foot.x-.30,mix(-.86,-.22,home));
          c+=vec3(.60,.25,.07)*(.18+welcome)*exp(-dot(lane,lane)*7.)*(.7+4.*max(0.,chop.x));
          vec3 mist=airTone(normalize(vec3(d.x,.012,d.z)));
          c=mix(c,mist,smoothstep(3.5,14.5,far)*(.90+.10*weather.y));
        }else{
          // From below: a bright, broken window onto the evening.
          float lace=1.-abs(chop.x+chop.y+.5*skin.x)*5.;
          c=deepTone(vec3(d.x,.1,d.z))+vec3(.10,.42,.40)*smoothstep(.45,1.,lace);
          c+=airTone(normalize(vec3(d.x,.35,d.z)))*.4*smoothstep(.25,.8,d.y);
          c=mix(c,deepTone(vec3(d.x,.0,d.z)),smoothstep(.6,5.,far));
        }
        ${wash}
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`});
}

const sway=`
  float tag0=floor(part+.5);
  if(tag0==${BOAT}.){
    float a=boat.z;
    p.y+=.006*sin(clock*.9+p.x*2.);
    p=vec3(boat.x+p.x*cos(a)+p.z*sin(a),p.y+.004*sin(clock*1.3),boat.y-p.x*sin(a)+p.z*cos(a));
    n=vec3(n.x*cos(a)+n.z*sin(a),n.y,-n.x*sin(a)+n.z*cos(a));
  }else if(tag0==${LEAF}. || tag0==${STEM}. || tag0==${PETAL}. || tag0==${GLOW}.){
    // Tall things lean from the waterline up. Below it the stems drift.
    float k=clamp(p.y-(${WATER}),-.8,3.);
    float t=clock*.62+p.z*.8+p.x*.5;
    float still=1.-anchor(p);
    p.x+=still*k*(.010+.040*wind)*sin(t)*(k<0.?-1.4:1.);
    p.z+=still*k*.008*cos(t*.83);
  }else if(tag0==${PAD}.){
    p.y+=.0035*sin(clock*.8+p.x*3.1+p.z*2.3);
  }else if(tag0==${JELLY}.){
    float s=fract(part+.5)*61.,beat=sin(clock*1.5+s);
    p.y+=.055*sin(clock*.31+s)+.012*beat;
    p.xz+=.05*vec2(sin(clock*.21+s),cos(clock*.17+s*2.));
    p.x+=pigment.b*.026*sin(clock*1.5+s-p.y*17.);
  }else if(tag0==${FISH}.){
    float a=clock*.115;
    vec2 q=p.xz-vec2(-.32,-1.02);
    p.x+=.007*sin(clock*7.+p.x*40.+p.z*31.)*pigment.b;
    p.xz=vec2(-.32,-1.02)+vec2(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a));
    p.y+=.05*sin(clock*.35+p.x*2.);
  }else if(tag0==${RAY}.){
    // Sky rays cross in front of the giant, then dive below the horizon.
    float s=fract(part+.5)*8.,u=fract(clock*.0125+s*.031);
    p.y+=abs(p.z)*.34*sin(clock*.95+s-abs(p.z)*1.1);
    p.x+=mix(8.5,-9.,u);p.y+=2.0+1.35*sin(u*3.1416)+s*.10;p.z+=-9.4-s*.27;
  }else if(tag0==${DRIFT}.){
    float s=fract(part+.5)*83.,u=fract(clock*(.018+.0006*fract(s*7.))+s*.13);
    p.x+=-1.5*u+.09*sin(clock*.6+s)+wind*.2*u;
    p.y+=.12*sin(clock*.42+s*2.)+.05*sin(clock*1.1+s);
    p.z+=.1*cos(clock*.37+s);
    pigment*=smoothstep(0.,.15,u)*smoothstep(1.,.8,u);
  }
  if(tag0>=${JELLY}. && tag0<=${DRIFT}.)local=p;
`;
const living=`
  vec3 p=local,d=normalize(ray);
  float tag=floor(id+.5),part=fract(id+.5);
  if(!gl_FrontFacing)n=-n;
  vec3 sun=sunDir();
  float entry=eyeAt.y+d.y*eyeAt.z/max(.0001,-d.z);
  bool under=p.y<${WATER}+.002 && (entry<${WATER} || p.z>0.);
  float dark=sunPath.w,far=max(0.,-p.z);
  vec3 dome=mix(vec3(.40,.55,.62),vec3(.13,.21,.40),dark)*(.62+.38*n.y);
  vec3 low=mix(vec3(.92,.50,.36),vec3(.18,.42,.55),dark)*(1.-.6*weather.x);
  float facing=max(0.,dot(n,normalize(vec3(sun.x-.35,.62,.52))));
  float through=max(0.,dot(-n,normalize(vec3(sun.x,.42,-1.))));
  vec3 lux=dome+low*(.78*facing);
  if(tag==${SHELL}.)lux=lux*1.12+low*.16;
  float grain=texture2D(cloudy,p.xz*1.7+p.y*vec2(.9,1.3)).r;
  float nap=texture2D(cloudy,p.xz*7.1+p.yy*5.3).b;
  float edge=pow(1.-abs(dot(n,d)),3.);
  vec3 c0=pigment;
  if(tag==${PAD}.||tag==${LEAF}.||tag==${DECK}.){
    float a=c0.r*6.2831853,r=c0.g,seed=c0.b;
    bool below=r>2.;if(below)r-=2.;
    if(tag==${DECK}.){
      vec2 q=(p.xz-heart)/vec2(.40,.60);
      a=atan(q.x,q.y);r=max(c0.g,min(.93,length(q)));seed=.4;
    }
    float count=tag==${LEAF}.?18.:22.,w=a*count/6.2831853,cell=fract(w)-.5;
    float soft=fwidth(w)*.7+.012;
    // Each rib runs to the middle, then forks twice on its way to the rim.
    float fork=smoothstep(.34,.96,r)*.27,twig=smoothstep(.66,1.,r)*.12;
    float rib=1.-smoothstep(.030/(r+.10),.030/(r+.10)+soft,abs(abs(cell)-fork));
    rib=max(rib,(1.-smoothstep(.02,.03+soft,abs(abs(abs(cell)-fork)-twig)))*step(.66,r)*.7);
    float ladder=smoothstep(.80,.98,sin(r*58.+5.*sin(w*6.283)+3.*grain))*(1.-smoothstep(.1,.5,soft));
    vec3 leaf=mix(vec3(.018,.155,.118),vec3(.085,.36,.165),.62*grain+.42*r+.25*(seed-.5));
    leaf=mix(leaf,vec3(.30,.20,.10),smoothstep(.62,.95,grain)*.30*r);
    leaf=mix(leaf,vec3(.36,.60,.31),rib*.62+ladder*.10);
    vec3 belly=mix(vec3(.23,.040,.075),vec3(.62,.21,.16),rib*.85+.15*grain);
    float top=gl_FrontFacing==(flip<.5)&&!below?1.:0.;
    if(tag==${LEAF}.){
      belly=mix(vec3(.030,.20,.150),vec3(.16,.42,.20),rib);
      c=mix(belly,leaf,top)*lux;
      // Evening lux glows straight through the blade, ribs dark.
      c+=mix(vec3(.62,.62,.13),vec3(.05,.36,.34),dark)*through*(.95-.6*rib)*(1.-.6*weather.x);
    }else{
      c=mix(belly,leaf,top)*lux;
      c=mix(c,vec3(.80,.20,.24)*lux*(.75+.5*nap),smoothstep(.955,1.,r)*(1.-smoothstep(1.3,1.6,r)));
      if(r>1.3)c=belly*lux;
      // Seen from the deep, the pads are lanterns with the evening behind them.
      if(below)c=mix(vec3(.30,.035,.075),vec3(.98,.42,.25),rib+.35*ladder)*(.55+.5*grain);
      // Beads of water and the sky's sheen on the waxy skin.
      float sheen=pow(1.-abs(d.y),3.)*top;
      c=mix(c,airTone(normalize(vec3(d.x,.18,d.z))),.26*sheen*(.5+grain));
      c+=vec3(.7,.9,.9)*top*smoothstep(.93,.99,nap)*(.10+.3*weather.x);
    }
    if(tag==${DECK}.){
      c*=.74+.26*smoothstep(.0,.05,.30-abs(p.x-foot.x));
      float door=length(vec2(p.x-foot.x,(p.z-mix(-.70,-.09,home))*.8));
      c+=vec3(.92,.42,.12)*(.30+.62*welcome+.25*dark)*exp(-door*door*24.);
      float guest=clamp(floor((foot.x-p.x-.093)/.076+.5),0.,2.);
      float feet=length(vec2(p.x-foot.x+.093+guest*.076,1.3*(p.z-foot.z+.097)));
      c*=mix(1.,.55+.45*smoothstep(.006,.034,feet),home);
    }
  }else if(tag==${PETAL}.){
    // u across, t from root to tip, and how rosy this flower is.
    float u=abs(c0.r-.5)*2.,t=c0.g,rosy=c0.b;
    float vein=sin((c0.r-.5)*(46.+20.*(1.-t))+2.*sin(t*5.));
    vec3 cream=mix(vec3(1.,.86,.66),vec3(1.,.74,.72),smoothstep(.1,.6,t));
    vec3 tip=mix(vec3(.93,.44,.55),vec3(.80,.10,.34),rosy);
    vec3 silk=mix(cream,tip,smoothstep(.18,1.05,t+.34*u*u-.22+.25*rosy));
    silk*=.93+.055*vein+.10*nap;
    c=silk*(lux*.84+.10)+silk*mix(vec3(1.,.55,.34),vec3(.30,.40,.85),dark)*through*.62;
    // The heart lights the petals from inside, strongest near the root.
    float ember=.16+.55*welcome+.55*dark;
    c+=vec3(1.,.42,.13)*ember*pow(1.-clamp(t,0.,1.),2.2)*(gl_FrontFacing==(flip<.5)?.55:1.1);
    c+=silk*edge*.34;
  }else if(tag==${GLOW}.||tag==${LAMP}.){
    float on=1.;
    if(tag==${LAMP}.){float k=floor(part*16.+.01)-8.;on=k<.5?1.:.16+.84*max(weather.w,smoothstep(k-.85,k,weather.z));}
    c=c0*(1.05+.85*dark+.75*welcome)*on*(.94+.06*sin(clock*2.1+p.x*9.));
  }else if(tag==${SHELL}.){
    // Growth lines, flame stripes and a wash of mother of pearl.
    float along=c0.r*6.2831853,round=c0.g;
    float growth=sin(along*21.+1.6*sin(round*12.)+2.*grain);
    float flame=smoothstep(.10,.62,sin(along*5.5+2.4*sin(round*9.4+1.)+1.2*grain));
    vec3 lime=mix(vec3(1.,.78,.52),vec3(.86,.20,.13),flame*.86);
    lime=mix(lime,vec3(.16,.33,.34),smoothstep(.45,1.,c0.b)*.80);
    c=lime*lux*(.90+.09*growth+.12*nap);
    vec3 pearl=.5+.5*cos(6.2831853*(vec3(.0,.33,.62)+1.1*edge+.4*n.y+.2*grain));
    c+=pearl*(.05+.40*edge)*(.55+.45*facing);
    c+=low*pow(max(0.,dot(reflect(d,n),normalize(vec3(sun.x-.2,.75,.4)))),24.)*.55;
    c*=.55+.45*smoothstep(-.06,.13,p.y);
  }else if(tag==${PEARL}.){
    vec3 pearl=.5+.5*cos(6.2831853*(vec3(.02,.30,.58)+.8*abs(dot(n,d))+1.4*c0.g));
    float inward=c0.r;
    c=mix(vec3(.98,.74,.62)*(.42+.5*pearl),vec3(.42,.11,.035),smoothstep(.10,.62,inward));
    c=mix(c,vec3(.035,.012,.012),smoothstep(.55,1.,inward));
    c+=vec3(1.,.46,.13)*(.20+.42*welcome+.22*dark)*(1.-smoothstep(.0,.55,inward));
  }else if(tag==${SAND}.){
    float ripple=sin(p.z*58.+7.*grain+3.*sin(p.x*5.));
    c=vec3(.74,.60,.40)*(.74+.13*ripple+.24*nap)*(.55+.45*n.y);
  }else if(tag==${CORAL}.||tag==${ROCK}.){
    c=c0*(.60+.55*facing+.25*n.y+.24*(nap-.5))*(tag==${ROCK}.?.8+.5*grain:1.);
    c+=c0*edge*.9;
  }else if(tag==${JELLY}.){
    c=c0*vec3(1.,1.,0.)+vec3(0.,0.,c0.g*1.25);
    c=c*(.30+1.35*edge+.35*dark)*(1.+.25*sin(clock*1.5+part*61.));
  }else if(tag==${FISH}.){
    c=mix(vec3(.95,.45,.13),vec3(1.,.86,.58),c0.g)*(.5+.5*facing+.4*edge)*c0.r;
  }else if(tag==${BOAT}.){
    float lamp=step(.55,part);
    c=c0*lux*(.86+.24*nap)+c0*edge*.8;
    c=mix(c,c0*(1.5+.6*sin(clock*2.4)*.15+dark),lamp);
  }else if(tag==${RAY}.){
    c=mix(vec3(.055,.10,.16),vec3(.20,.30,.36),max(0.,-n.y));
  }else if(tag==${DRIFT}.){
    c=c0*mix(vec3(1.05,.85,.62),vec3(.55,1.25,1.15),dark);
  }else if(tag==${FILM}.){
    // The rolled lip of water that holds the ocean in the room.
    vec3 tint=.5+.5*cos(6.2831853*(vec3(.52,.30,.12)+.55*edge+.22*n.y+.35*grain));
    float line=1.-smoothstep(.006,.03,abs(p.y-(${WATER})));
    c=mix(vec3(.012,.13,.16),vec3(.05,.38,.40),grain)*(.6+.6*facing);
    c+=tint*(.16+.75*edge)*mix(1.,.6,dark);
    c+=vec3(.9,1.,.98)*pow(max(0.,dot(reflect(d,n),normalize(vec3(-.35,.75,.55)))),40.);
    c+=vec3(.55,.80,.80)*line;
  }else{
    c=c0*lux*(.78+.3*grain)+c0*edge*.4;
  }
  if(under){
    // Light nets slide over everything under the surface.
    vec2 q=p.xz+p.y*vec2(.42,-.31);
    float net=texture2D(cloudy,q*1.25+.018*clock).r-texture2D(cloudy,q*1.41-.016*clock).g;
    float lace=1.-smoothstep(.0,.16,abs(net));
    float deepness=smoothstep(0.,1.15,${WATER}-p.y);
    c*=mix(vec3(.80,1.,.95),vec3(.42,.76,.84),deepness);
    c+=c*lace*vec3(.8,1.3,1.1)*max(0.,.35+.65*n.y)*(1.-.7*deepness)*(1.-.4*dark);
    if(p.z<0.)c=mix(c,deepTone(d),1.-exp(-.60*max(0.,length(vec3(p.x*.4,p.y*.2,p.z))-.10)));
  }else if(tag!=${RAY}.){
    float murk=1.-exp(-(.055+.05*weather.y+.10*weather.x)*max(0.,length(p)-1.));
    c=mix(c,airTone(normalize(vec3(d.x,max(d.y,.01),d.z))),murk*(tag==${GLOW}.||tag==${LAMP}.?.55:1.));
    float mist=weather.y*smoothstep(.8,4.5,far)*(1.-smoothstep(.0,.42+.25*grain,p.y));
    c=mix(c,airTone(normalize(vec3(d.x,.02,d.z))),.62*mist);
  }else c=mix(c,airTone(d),.38);
`;
const fields=`
  uniform vec4 boat;
  uniform vec3 foot;
  uniform vec2 heart;
  uniform float flip;
  // Flowers by the path hold still, so doors and frames never part.
  float anchor(vec3 p){return smoothstep(1.5,1.1,length(vec2(p.x-foot.x,p.z+.6)));}
`;
export function livingMaterial(uniforms,options={}){
  return paint({...uniforms,flip:{value:0}},head+fields,sway+toRay,living+wash,options,head+fields+sky+deep);
}

// The same flowers upside down. They are drawn after the water and only
// where something nearer is already there, so they can only land on it.
export function mirrorMaterial(uniforms,test){
  const m=paint({...uniforms,flip:{value:1}},head+fields+'varying float above;',sway+`
    above=p.y-(${WATER});
    p.y=${WATER}-above;n.y=-n.y;
    ${toRay}
  `,`
    if(above<.004)discard;
    // Read the ripples where this reflection meets the surface.
    vec3 seen=normalize(ray);
    vec2 hit=eyeAt.xz+seen.xz*(eyeAt.y-(${WATER}))/max(.0001,-seen.y);
    float broken=texture2D(cloudy,hit*vec2(.9,2.6)+vec2(-.017,.021)*clock).g;
    float skin=texture2D(cloudy,hit*vec2(2.3,6.)+vec2(.031,-.026)*clock).r;
    if(broken*.6+skin*.4>.60-.30*smoothstep(.2,2.2,above)-.08*weather.x)discard;
  `+living.replace('if(!gl_FrontFacing)n=-n;','if(gl_FrontFacing)n=-n;')+`
    c=mix(vec3(.006,.085,.10)*mix(1.,.5,dark),c,.62);
  `+wash,{...test,depthFunc:GreaterDepth,depthWrite:false},head+fields+'varying float above;'+sky+deep);
  return m;
}
