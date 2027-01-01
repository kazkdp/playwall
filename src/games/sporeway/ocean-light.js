import { ConstantAlphaFactor,CustomBlending,DataTexture,DoubleSide,GreaterDepth,LinearFilter,LinearMipmapLinearFilter,OneMinusConstantAlphaFactor,RepeatWrapping,ShaderMaterial } from 'three';
import { paint,random } from './craft.js';

// Everything in the Lily Ocean is lit from here: the sky, its mirror image
// in the water and the living things between them. Planets, rings, nebula
// and stars are worked out per pixel, so they stay sharp and sit at
// infinity for both eyes. That is what makes them look enormous.
export const WATER=-.052;
export const PAD=1,PETAL=2,LEAF=3,STEM=4,GLOW=5,SHELL=6,PEARL=7,DECK=8,SAND=9,CORAL=10,JELLY=11,
  FISH=12,BOAT=13,DRIFT=14,LAMP=15,FILM=16,ROCK=17,MANTA=18,HALL=19,PORT=20;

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
  uniform vec4 planet,moon,far;
  uniform vec3 ringAxis,planetTint,farTint;
  varying vec3 ray,eyeAt;
`;
// The eye relative to a vertex, in the bank's own axes. Works for each
// eye without knowing how the headset draws the pair.
export const toRay='ray=p+transpose(mat3(modelViewMatrix))*modelViewMatrix[3].xyz;eyeAt=p-ray;';

// `full` paints the sky itself. The water only needs the big shapes, since
// every ripple breaks them up, and covers far more of the view.
const heavens=full=>`
  vec3 sunDir(){return normalize(vec3(sunPath.x,sunPath.y,-1.));}
  // The colour of far air. Distant leaves melt into exactly this.
  vec3 airTone(vec3 d){
    float up=max(d.y,0.),dark=sunPath.w;
    float glow=max(0.,dot(d,sunDir()));
    vec3 zenith=mix(vec3(.022,.060,.130),vec3(.006,.011,.050),dark);
    vec3 middle=mix(vec3(.052,.150,.215),vec3(.018,.050,.130),dark);
    // Slate along the horizon, embers only round the sun.
    vec3 ember=mix(vec3(.40,.43,.42),vec3(.78,.30,.18),sunPath.z);
    vec3 rim=mix(vec3(.155,.270,.325),ember,(.16+.84*pow(glow,5.))*(1.-.90*dark));
    rim=mix(rim,vec3(.030,.100,.170),.80*dark);
    vec3 c=mix(middle,zenith,smoothstep(.10,.80,up));
    c=mix(c,rim,exp(-up*7.));
    c+=mix(vec3(1.,.36,.20),vec3(.10,.34,.46),dark)*(.12*pow(glow,9.)+.55*pow(glow,70.));
    return mix(c,vec3(.115,.180,.225)*(1.-.5*dark),weather.x*.76);
  }
  vec3 globe(vec3 c,vec3 d,vec4 ball,vec3 tint,vec3 light,float haze){
    float m=dot(d,ball.xyz),md=m*m-1.+ball.w*ball.w,me=fwidth(md)+1e-5;
    float mb=smoothstep(-me,me,md)*step(0.,m);
    if(mb>0.){
      vec3 n=(d*(m-sqrt(max(md,0.)))-ball.xyz)/ball.w;
      float seas=texture2D(cloudy,n.xy*.21+.4).r,day=smoothstep(-.10,.75,dot(n,light));
      float limb=pow(1.-clamp(-dot(n,d),0.,1.),3.);
      c=mix(c,airTone(d)*.62+tint*(.40+.85*seas)*day+tint*limb*(.10+.5*day),mb*haze);
    }
    return c;
  }
  vec3 heavens(vec3 d){
    vec3 c=airTone(d);
    float clear=1.-.90*weather.x,up=max(d.y,0.),dark=sunPath.w;
    float height=smoothstep(.02,.34,up);
    vec2 uv=d.xy/(1.15-d.z);
    // A river of rose and violet gas, torn by finer cloud.
    float broad=texture2D(cloudy,uv*.83+vec2(.11,.37)).r;
    float band=uv.y-.34-.55*uv.x+.42*(broad-.5);
    ${full?`
    float fine=texture2D(cloudy,uv*2.1+.35*broad).g;
    float gas=exp(-band*band*34.)*smoothstep(.30,.86,fine*.62+broad*.5);
    float wisp=exp(-pow(uv.y-.21+.72*uv.x+.3*(fine-.5),2.)*70.)*smoothstep(.45,.8,broad);
    c+=(vec3(.40,.050,.110)*gas+vec3(.10,.070,.28)*wisp)*clear*height*(.56-.20*dark);
    c+=vec3(.85,.38,.34)*gas*gas*fine*fine*clear*height*.6;
    // Stars, filtered so they never crawl when the head moves.
    vec2 grid=uv*74.,cell=floor(grid);
    float k=fract(52.98*fract(dot(cell,vec2(.06711,.00584))));
    vec2 spot=fract(grid)-.5-.6*(vec2(fract(k*47.),fract(k*91.))-.5);
    float aa=clamp(fwidth(grid.x),.05,.4);
    float star=step(.74,k)*(1.-smoothstep(0.,aa*1.25,length(spot)))*(.06/aa)*(.35+1.5*pow(fract(k*313.),4.));
    c+=mix(vec3(.72,.88,1.),vec3(1.,.82,.66),fract(k*29.))*star*clear*smoothstep(.06,.4,up)*(.45+1.5*dark)*(.72+.28*sin(clock*1.6+k*120.));
    // Now and then after dark one of them falls.
    float flight=clock*.14,turn=floor(flight),age=fract(flight)*9.;
    if(dark>.3&&age<1.2){
      vec2 from=vec2(fract(turn*.618)*1.1-.55,.42+.22*fract(turn*.381)),way=normalize(vec2(fract(turn*.271)-.5,-.32));
      vec2 w=uv-from-way*age*.42;
      float along=clamp(dot(w,-way),0.,.17),off=length(w+way*along);
      c+=vec3(.8,.95,1.)*(1.-smoothstep(.0,.0032,off))*(1.-along/.17)*smoothstep(0.,.15,age)*smoothstep(1.2,.6,age)*clear*dark;
    }`:`
    float gas=exp(-band*band*34.)*smoothstep(.30,.80,broad);
    c+=vec3(.36,.07,.14)*gas*clear*height*(.60-.25*dark);`}
    // Low light from one side leaves the giants half in shadow.
    vec3 light=normalize(vec3(.80,.60,-.04));
    float haze=smoothstep(-.03,.34,up)*clear;
    c=globe(c,d,far,farTint,light,.94*clear*smoothstep(-.03,.16,up));
    // The giant and its rings, sinking into the evening haze.
    float b=dot(d,planet.xyz),disc=b*b-1.+planet.w*planet.w;
    float edge=fwidth(disc)+1e-5,body=smoothstep(-edge,edge,disc)*step(0.,b);
    if(body>0.){
      vec3 n=(d*(b-sqrt(max(disc,0.)))-planet.xyz)/planet.w;
      float lat=dot(n,ringAxis);
      float swirl=texture2D(cloudy,vec2(n.x*.33+clock*.0006,lat*.9)).r;
      float belt=texture2D(cloudy,vec2(.31,lat*.72+.055*swirl)).g;
      float lit=dot(n,light),day=smoothstep(-.12,.66,lit);
      vec3 surface=mix(planetTint*vec3(.50,.30,.34),mix(planetTint,vec3(1.,.80,.60),.58),smoothstep(.30,.68,belt));
      ${full?`
      float fret=texture2D(cloudy,vec2(n.x*1.1+.5*swirl-clock*.0009,lat*3.4+.20*swirl)).g;
      surface=mix(surface,planetTint*vec3(.62,.24,.22),smoothstep(.50,.78,fret)*.45);
      surface+=vec3(.30,.20,.13)*smoothstep(.62,.30,fret)*smoothstep(.5,.8,belt);`:''}
      surface*=(.58+.80*swirl)*day;
      // A red seam where day turns to night, and a lit rim of air.
      surface+=planetTint*vec3(.50,.10,.09)*smoothstep(-.20,.04,lit)*smoothstep(.34,.04,lit);
      float limb=1.-clamp(-dot(n,d),0.,1.);
      surface+=mix(planetTint,vec3(1.,.9,.8),.3)*pow(limb,3.)*smoothstep(-.30,.5,lit)*.9;
      // The rings throw a thin curved shadow over the cloud tops.
      float back=dot(n,ringAxis)/dot(light,ringAxis);
      float at=length(n-light*back);
      surface*=1.-.62*step(back,0.)*smoothstep(1.32,1.4,at)*(1.-smoothstep(2.1,2.3,at));
      c=mix(c,airTone(d)*.50+surface*(.98-.34*dark),body*mix(.22,.97,haze)*clear);
    }
    float slope=dot(d,ringAxis),reach=dot(planet.xyz,ringAxis)/(abs(slope)<1e-4?1e-4:slope);
    vec3 q=(d*reach-planet.xyz)/planet.w;
    float r=length(q),span=smoothstep(1.28,1.36,r)*(1.-smoothstep(2.30,2.62,r));
    if(reach>0. && span>0.){
      float blur=clamp(fwidth(r)*9.,0.,1.);
      float lane=texture2D(cloudy,vec2(r*1.05,.13)).r;
      float thread=${full?'texture2D(cloudy,vec2(r*2.3,.61)).b':'.5'};
      float dense=mix(smoothstep(.25,.78,lane*.62+thread*.44),.5,blur);
      // Hot white streaks between soft amber ones.
      float streak=mix(smoothstep(.56,.92,thread*.72+lane*.42),.16,blur);
      dense*=1.-.94*smoothstep(.022,.0,abs(r-1.93)-.012);
      float along=dot(q,light);
      float shade=along<0.?smoothstep(.93,1.03,length(q-light*along)):1.;
      float front=max(1.-body,step(reach,b-sqrt(max(disc,0.))));
      vec3 ice=mix(vec3(1.,.40,.22),vec3(1.,.74,.54),smoothstep(1.4,2.2,r));
      vec3 fire=ice*(.06+1.02*shade)+vec3(1.,.84,.68)*streak*shade*.85;
      c=mix(c,c*.30+fire*(1.-.30*dark),dense*span*front*smoothstep(.0,.24,up)*clear*.96);
    }
    c=globe(c,d,moon,vec3(.60,.68,.74),light,haze);
    // Long cloud banks resting on the horizon, lit from below.
    float bank=texture2D(cloudy,vec2(uv.x*.62+.0012*clock,up*2.6+.2)).r;
    float puff=${full?'texture2D(cloudy,vec2(uv.x*1.9-.002*clock,up*5.)).g':'bank'};
    float cover=smoothstep(.47-.2*weather.x,.78,bank*.7+puff*.34)*smoothstep(.0,.05,up)*(1.-smoothstep(.17+.5*weather.x,.40+.5*weather.x,up));
    vec3 lining=mix(airTone(d)*.50,airTone(vec3(d.x,.015,d.z))*1.25,smoothstep(.35,.75,puff));
    return mix(c,lining,cover*.82);
  }
`;
const sky=heavens(true),glimpse=heavens(false);
// What the deep looks like along a ray that enters below the waterline.
const deep=`
  vec3 deepTone(vec3 d){
    vec3 c=mix(vec3(.001,.010,.040),vec3(.006,.150,.215),smoothstep(-.70,.16,d.y));
    // Slow curtains of light hang from the surface.
    float shaft=texture2D(cloudy,vec2(d.x*.62-.32*d.y+.0022*clock,.27)).r;
    float ray2=texture2D(cloudy,vec2(d.x*1.5-.70*d.y-.0031*clock,.71)).r;
    c+=vec3(.06,.42,.42)*smoothstep(.45,.82,shaft)*(.45+.9*ray2)*smoothstep(-.62,.12,d.y);
    c+=vec3(.42,.17,.09)*sunPath.z*pow(max(0.,1.-abs(d.x-sunPath.x)*1.3),4.)*smoothstep(-.4,.15,d.y);
    return c*mix(1.,.50,sunPath.w);
  }
`;
export const wash='c=mix(c,vec3(.58,.69,.71),veil);';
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
        if(entry>${WATER})c=heavens(normalize(vec3(d.x,max(d.y,.0),d.z)));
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
      uniform vec4 boat;
      ${glimpse}
      ${deep}
      float hash(vec2 p){vec3 v=fract(p.xyx*vec3(.1031,.103,.0973));v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);}
      void main(){
        vec3 d=normalize(ray);
        float away=length(ray);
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
          tilt+=weather.x*(1.-age)*.55*normalize(o+.0001)*(1.-smoothstep(.0,.05,abs(ringlet)))*(1.-smoothstep(1.,3.,away));
        }
        if(boat.w>.01){
          // Two soft folds open behind the boat, with ripples in between.
          vec2 o=p-boat.xy;o=vec2(o.x*cos(boat.z)-o.y*sin(boat.z),-o.x*sin(boat.z)-o.y*cos(boat.z));
          float aft=o.y+.20,arm=abs(o.x)-.035-.20*max(aft,0.);
          float trail=smoothstep(0.,.16,aft)*exp(-aft*.85)*boat.w;
          float fold=exp(-arm*arm*900./(1.+5.*max(aft,0.)));
          vec2 wake=vec2(sign(o.x)*.16*fold,.045*sin(aft*52.-clock*3.)*step(arm,0.))*trail;
          tilt+=vec2(wake.x*cos(boat.z)-wake.y*sin(boat.z),-wake.x*sin(boat.z)-wake.y*cos(boat.z));
        }
        vec3 c;
        if(gl_FrontFacing){
          tilt/=1.+.10*away;
          vec3 n=normalize(vec3(tilt.x,1.,tilt.y*1.7));
          vec3 r=reflect(d,n);r.y=abs(r.y)+.004;
          float facing=clamp(-dot(d,n),0.,1.);
          float mirror=mix(.10,1.,pow(1.-facing,3.));
          vec3 body=mix(vec3(.002,.050,.075),vec3(.006,.190,.205),.5+swell.x+.5*chop.y);
          body*=mix(1.,.5,sunPath.w);
          c=mix(body,heavens(normalize(r)),mirror*(1.-.28*paw));
          // Sparks where the low sun catches a crest.
          float glint=pow(max(0.,dot(normalize(r),sunDir())),90.);
          c+=mix(vec3(1.,.63,.40),vec3(.45,.75,1.),sunPath.w)*glint*smoothstep(.10,.30,skin.x+.6*chop.x)*2.2*(1.-weather.x);
          // Plankton light up after dark and where the wind stirs them.
          float seed=hash(floor(p*46.)),blip=length(fract(p*46.)-.5);
          float bloom=smoothstep(.52,.80,texture2D(cloudy,p*.41+.008*clock).r);
          c+=vec3(.10,.85,.80)*step(.90,seed)*(1.-smoothstep(.08,.34,blip))*(.5+.5*sin(clock*1.9+seed*90.))
            *(.15+sunPath.w*1.5+.5*paw)*bloom*(1.-smoothstep(1.2,3.6,away));
          c+=vec3(.006,.075,.08)*bloom*sunPath.w;
          // Warm light from the lotus door or the mouth of the shell.
          vec2 lane=p-vec2(foot.x-.30,mix(-.86,-.22,home));
          c+=vec3(.60,.25,.07)*(.18+welcome)*exp(-dot(lane,lane)*7.)*(.7+4.*max(0.,chop.x));
          // Breath of the sea: thin mist sliding between the pads.
          float breath=texture2D(cloudy,p*vec2(.20,.42)+vec2(.010,.003)*clock).r*.65+.5*texture2D(cloudy,p*.9+vec2(.021,-.004)*clock).g;
          c=mix(c,airTone(normalize(vec3(d.x,.05,d.z)))*1.10,smoothstep(.50,.92,breath)*smoothstep(1.,3.2,away)*(.34+.40*weather.y));
          // The sea is cut by the glass. A bright bead of water seals it.
          c+=vec3(.42,.72,.72)*smoothstep(.016,.0,-p.y)*(.55-.25*sunPath.w);
          vec3 mist=airTone(normalize(vec3(d.x,.012,d.z)));
          c=mix(c,mist,smoothstep(3.5,14.5,away)*(.90+.10*weather.y));
        }else{
          // From below: a bright, broken window onto the evening.
          float lace=1.-abs(chop.x+chop.y+.5*skin.x)*5.;
          c=deepTone(vec3(d.x,.1,d.z))+vec3(.10,.42,.40)*smoothstep(.45,1.,lace);
          c+=airTone(normalize(vec3(d.x,.35,d.z)))*.4*smoothstep(.25,.8,d.y);
          c=mix(c,deepTone(vec3(d.x,.0,d.z)),smoothstep(.6,5.,away));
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
    // It rides the swell, and is small only where nobody can see it.
    p.y-=${WATER};p*=boat.w;float roll=.030*sin(clock*.83);p.y+=p.x*roll+p.z*.014*sin(clock*1.1)+(${WATER});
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
  }else if(tag0==${DRIFT}.){
    float s=fract(part+.5)*83.,u=fract(clock*(.018+.0006*fract(s*7.))+s*.13);
    p.x+=-1.5*u+.09*sin(clock*.6+s)+wind*.2*u;
    p.y+=.12*sin(clock*.42+s*2.)+.05*sin(clock*1.1+s);
    p.z+=.1*cos(clock*.37+s);
    if(u<.04||u>.94)p.y-=40.;
  }
  else if(tag0==${MANTA}.){
    // A mother and her calf circle through the open water, wings rolling.
    float calf=step(.25,part-tag0),ax=abs(p.x),size=mix(.42,.17,calf);
    float a=clock*.145+2.2*home-calf*.62,beat=clock*1.25-ax/size*1.9+calf*1.7;
    float reach=ax/size*ax/size;
    p.y+=size*.34*reach*sin(beat);
    n=normalize(n-vec3(sign(p.x)*.62*ax/size*sin(beat),0.,0.));
    p.x+=.03*sin(clock*1.1+p.z*9.)*smoothstep(-.2,-.9,p.z/size);
    // Lean into the turn so the whole back shows.
    float lean=.30;
    p.y+=p.x*lean;
    vec2 way=vec2(cos(a),sin(a));
    vec2 q=p.xz;
    p.x=foot.x-.88+(.72+calf*.06)*way.x+q.x*way.x-q.y*way.y;
    p.z=-1.36+.74*way.y+q.x*way.y+q.y*way.x;
    p.y+=.13+.05*sin(clock*.23)+calf*.10;
    n=vec3(n.x*way.x-n.z*way.y,n.y,n.x*way.y+n.z*way.x);
  }
  if(tag0>=${JELLY}. && tag0<=${DRIFT}. || tag0==${MANTA}. || tag0==${BOAT}.)local=p;
`;
const dew=`
      // Beads of dew: dark at the edge, a bright spark, a pool of light.
      float close=1.-smoothstep(.9,2.3,length(ray));
      if(top>.5&&close>.01&&r<.95){
        vec2 q=p.xz*38.,at=floor(q);
        float h=hash(at),size=.10+.24*fract(h*17.);
        vec2 o=(fract(q)-.5-.3*(vec2(fract(h*57.),fract(h*131.))-.5))/size;
        float way=length(o);
        float here=step(.80-.28*weather.x,h)*close*(1.-smoothstep(.82,1.,way));
        if(tag==${DECK}.)here*=smoothstep(.085,.12,abs(p.x-foot.x));
        c=mix(c,leaf*lux*(1.45-1.0*way*way)+airTone(vec3(0.,.3,-.95))*.45*smoothstep(-.1,.9,o.y),here);
        c+=(vec3(1.,.93,.84)*(1.-smoothstep(.10,.30,length(o-vec2(-.30,-.34))))+vec3(.35,.45,.45)*smoothstep(.25,.62,o.y)*(1.-smoothstep(.62,.9,way)))*here;
      }
`;
const living=`
  vec3 p=local,d=normalize(ray);
  float tag=floor(id+.5),part=fract(id+.5);
  if(!gl_FrontFacing)n=-n;
  vec3 sun=sunDir();
  float entry=eyeAt.y+d.y*eyeAt.z/max(.0001,-d.z);
  bool under=p.y<${WATER}+.002 && (entry<${WATER} || p.z>0.);
  float dark=sunPath.w,away=max(0.,-p.z);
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
      a=atan(q.x,q.y);r=max(step(.95,c0.g)*c0.g,min(.93,length(q)));seed=.4;below=c0.r>.5;
    }
    float count=tag==${LEAF}.?18.:22.,w=a*count/6.2831853,cell=fract(w)-.5;
    float soft=min(fwidth(fract(w)),fwidth(fract(w+.5)))*.7+.012;
    // Each rib runs to the middle, then forks twice on its way to the rim.
    float fork=smoothstep(.34,.96,r)*.27,twig=smoothstep(.66,1.,r)*.12;
    float rib=1.-smoothstep(.030/(r+.10),.030/(r+.10)+soft,abs(abs(cell)-fork));
    rib=max(rib,(1.-smoothstep(.02,.03+soft,abs(abs(abs(cell)-fork)-twig)))*step(.66,r)*.7);
    float fineness=1.-smoothstep(.1,.5,soft);
    float ladder=smoothstep(.80,.98,sin(r*58.+5.*sin(w*6.283)+3.*grain))*fineness;
//FINE
    if(tag!=${LEAF}.){
      // Close up the blade stands in pillows between its veins. Their slopes
      // turn the light, so they shift as you lean. Small veins net them.
      float inner=step(abs(cell),fork),mid=(fork+.5)*.5;
      float t1=mix((abs(cell)-mid)/(.5-mid)*sign(cell),cell/max(fork,.04),inner);
      float net=abs(sin(r*46.+2.*t1*t1+2.*grain+seed*9.)),mesh=smoothstep(.16,.0,net)*fineness*smoothstep(.10,.3,r);
      float turn=tag==${DECK}.?a:seed*6.2831853+a,slope=t1*abs(t1)*(.20+.40*r)*fineness*smoothstep(3.,.8,length(ray));
      n=normalize(n+vec3(-cos(turn),0.,sin(turn))*slope*(tag==${DECK}.?-1.:1.)*(below?-.6:1.));
      facing=max(0.,dot(n,normalize(vec3(sun.x-.35,.62,.52))));
      lux=dome+low*(.78*facing);
      ladder=mesh*.8;
    }
//END

    vec3 leaf=mix(vec3(.010,.115,.100),vec3(.085,.36,.150),.62*grain+.42*r+.25*(seed-.5));
    leaf=mix(leaf,vec3(.30,.20,.10),smoothstep(.62,.95,grain)*.30*r);
    leaf=mix(leaf,vec3(.36,.60,.31),rib*.62+ladder*.10);
    vec3 belly=mix(vec3(.34,.060,.095),vec3(.60,.19,.16),rib*.7+.20*grain);
    // The blade puffs up between its veins like a quilt.
    float quilt=smoothstep(.0,.20,abs(abs(cell)-fork));if(tag==${LEAF}.)quilt*=.6+.4*sin(r*58.+5.*sin(w*6.283));
    leaf*=tag==${LEAF}.?.80+.34*quilt*(1.-.6*smoothstep(.1,.5,soft)):.86+.20*smoothstep(0.,.5,1.-rib)*quilt;
    float top=gl_FrontFacing==(flip<.5)&&!below?1.:0.;
    if(tag==${LEAF}.){
      belly=mix(vec3(.030,.20,.150),vec3(.16,.42,.20),rib);
      c=mix(belly,leaf,top)*lux;
      // Evening lux glows straight through the blade, ribs dark.
      c+=mix(vec3(.62,.62,.13),vec3(.05,.36,.34),dark)*through*(.95-.6*rib)*(1.-.6*weather.x);
    }else{
      c=mix(belly,leaf,top)*lux;
      c=mix(c,vec3(.80,.20,.24)*lux*(.75+.5*nap),smoothstep(.955,1.,r)*(1.-smoothstep(1.3,1.6,r)));
      if(tag==${DECK}.&&below){
        // Underneath, a red leaf carried by pale, lit ribs.
        float rim=smoothstep(.97,1.0,c0.g);
        c=mix(vec3(.30,.030,.085),vec3(.50,.09,.12),grain)*(lux+.10)+vec3(.42,.08,.07)*(.20+.6*through)*(1.-.5*dark);
        c=mix(c,vec3(1.,.68,.44)*(lux*.55+mix(.46,.18,dark)),max(rib,.5*ladder)*(1.-rim)*.85);
        c=mix(c,vec3(.72,.17,.22)*lux*(.80+.35*sin(p.z*210.+p.x*120.)*(1.-smoothstep(.3,1.2,fwidth(p.z)*210.))),rim);
      }else if(r>1.3)c=belly*lux;
      // Seen from the deep, the pads are lanterns with the evening behind them.
      if(below&&tag!=${DECK}.)c=mix(vec3(.30,.035,.075),vec3(.98,.42,.25),rib+.35*ladder)*(.55+.5*grain);
      // Beads of water and the sky's sheen on the waxy skin.
      float sheen=pow(1.-abs(d.y),3.)*top;
      c=mix(c,airTone(normalize(vec3(d.x,.18,d.z))),.26*sheen*(.5+grain));
      //DEW
    }
    // After dark a slow pulse of light runs out along the veins.
    c+=vec3(.03,.50,.44)*rib*(.18+1.1*smoothstep(.72,1.,sin(r*4.2-clock*.8+seed*23.)))*dark*(1.-.5*weather.x)*(r>1.3?.0:tag==${DECK}.?.45:.8);
    if(tag==${DECK}.){
      c*=.74+.26*smoothstep(.0,.05,.30-abs(p.x-foot.x));
      float door=length(vec2(p.x-foot.x,(p.z-mix(-.70,-.09,home))*.8));
      float warm=(.34+.66*welcome+.30*dark)*exp(-door*door*20.)*(below?.3:1.);
      c+=c*vec3(3.2,1.25,.30)*warm+vec3(.16,.06,.01)*warm;
//FINE
      // Pollen has settled along the way everybody walks.
      if(!below&&r<.95){
        vec2 g=p.xz*270.,at=floor(g);float h=hash(at),size=.10+.22*fract(h*31.);
        vec2 o=fract(g)-.5-.5*(vec2(fract(h*57.),fract(h*91.))-.5);
        float lane=exp(-pow((p.x-foot.x+.014*sin(p.z*17.))/.034,2.))*smoothstep(.25,.75,grain+.25);
        float speck=step(1.-.30*lane,h)*(1.-smoothstep(size*.4,size+.16,length(o)))*smoothstep(1.5,.5,length(ray));
        c+=vec3(1.,.70,.26)*(speck*(.20+.45*dark+.4*welcome)*(.7+.3*sin(clock*1.7+h*90.))+(.035+.05*welcome)*lane);
      }
//END

      float guest=clamp(floor((foot.x-p.x-.093)/.076+.5),0.,2.);
      float feet=length(vec2(p.x-foot.x+.093+guest*.076,1.3*(p.z-foot.z+.097)));
      c*=mix(1.,.55+.45*smoothstep(.006,.034,feet),home);
    }
  }else if(tag==${PETAL}.){
    // u across, t from root to tip, and how rosy this flower is.
    float u=abs(c0.r-.5)*2.,t=c0.g,rosy=c0.b;
    // Hair-thin veins gather at the tip. A few stand out from the rest.
    float vein=0.,gild=step(.70,part);
//FINE
    float w=(c0.r-.5)*30.+.5*sin(t*6.+c0.r*11.),fw=fwidth(w);
    float line=abs(fract(w)-.5)*2.,bold=.45+.55*hash(vec2(floor(w),3.));
    vein=(1.-smoothstep(.06,.22+fw,line))*bold*(1.-smoothstep(.35,1.1,fw))*smoothstep(.0,.25,t);
//END
    vec3 cream=mix(vec3(1.,.86,.66),vec3(1.,.74,.72),smoothstep(.1,.6,t));
    vec3 tip=mix(vec3(.93,.44,.55),vec3(.80,.10,.34),rosy);
    vec3 silk=mix(cream,tip,smoothstep(.18,1.05,t+.34*u*u-.22+.25*rosy));
    silk*=.95+.07*nap+.05*sin((c0.r-.5)*19.+2.*t);
    silk=mix(silk,silk*mix(vec3(.90,.58,.66),vec3(1.06,.74,.40),gild),vein*(.45+.25*gild));
    c=silk*(lux*.84+.10)+silk*mix(vec3(1.,.55,.34),vec3(.30,.40,.85),dark)*through*.62;
    // A pale, glassy margin where the petal is thinnest.
    c+=silk*smoothstep(.80,1.,u)*smoothstep(.15,.5,t)*(.14+.22*gild);
    // Lamplight from the hall: on the small petals round it, and on the side of
    // the door that faces in.
    float near=home*(1.-gild)*exp(-dot(p-vec3(foot.x,.08,-.09),p-vec3(foot.x,.08,-.09))*34.)+gild*max(.34,smoothstep(.1,-.5,n.z));
    c+=silk*vec3(1.,.56,.24)*near*(.42+.35*welcome+.45*dark);
    // The closed door lets the lamplight out along its seam.
    c+=vec3(1.,.50,.14)*gild*(.18+.5*welcome+.35*dark)*(smoothstep(.90,1.,c0.r)+.35*smoothstep(.60,1.,c0.r))*(1.-.6*t);
    // The heart lights the petals from inside, strongest near the root.
    float ember=.16+.55*welcome+.55*dark;
    c+=vec3(1.,.42,.13)*ember*pow(1.-clamp(t,0.,1.),2.2)*(gl_FrontFacing==(flip<.5)?.55:1.1);
    c+=silk*edge*.34;
  }else if(tag==${HALL}.){
    // Honey-lit walls, and at the back the seed pod with its round windows.
    float deepIn=c0.g,lamp=.72+.34*welcome+.24*dark;
    float fluted=.5+.5*cos(c0.r*81.68);
    c=mix(vec3(.70,.19,.03),vec3(1.,.43,.08),smoothstep(0.,.9,deepIn))*(.84+.16*fluted)*lamp*1.15;
    c*=.62+.38*smoothstep(-.012,.05,p.y);
//FINE
    if(deepIn>.93){
      vec2 q=p.xy-vec2(foot.x,.078);float l=length(q),ring=l>.021?1.:0.;
      float b=atan(q.x,q.y)*6./6.2831853,k=(fract(b)-.5)*6.2831853/6.;
      vec2 o=ring>.5?vec2(l*cos(k)-.041,l*sin(k)):q;
      float hole=length(o),aa=fwidth(l)+.0004;
      vec3 pod=mix(vec3(.52,.25,.03),vec3(.80,.32,.05),smoothstep(.02,.085,l))*lamp;
      pod*=1.-.45*(1.-smoothstep(.013,.0165,hole));
      c=mix(c,pod,1.-smoothstep(.060,.060+aa*2.,l));
      c=mix(c,vec3(1.,.74,.30)*(1.3+.3*welcome)*(1.-22.*hole),1.-smoothstep(.0115,.0115+aa*1.5,hole));
    }
//END

  }else if(tag==${PORT}.){
    vec2 q=c0.rg*2.-1.;float l=length(q);
    vec3 pane=mix(vec3(1.,.72,.30),vec3(1.,.38,.08),smoothstep(.05,.95,l))*(1.10+.50*dark+.3*welcome);
//FINE
    // Here and there a cap is looking out.
    vec2 m=q-vec2(.18*sin(clock*.21+c0.b*40.),-.46);
    float cap=step(0.,m.y-.18)*(1.-smoothstep(.40,.46,length((m-vec2(0.,.18))*vec2(1.,1.35)))),body2=1.-smoothstep(.20,.25,length(m*vec2(1.,.55)));
    pane*=1.-.62*max(cap,body2)*step(.45,c0.b);
//END

    float bar=min(abs(q.x),abs(q.y-.08));
    c=mix(vec3(.24,.085,.045),pane*(.94+.06*sin(clock*2.1+c0.b*50.)),smoothstep(.045,.085+fwidth(q.x),bar)*(1.-smoothstep(.90,.97,l)));
  }else if(tag==${GLOW}.||tag==${LAMP}.){
    float on=1.;
    if(tag==${LAMP}.){float k=floor(part*16.+.01)-8.;on=k<.5?1.:.16+.84*max(weather.w,smoothstep(k-.85,k,weather.z));}
    c=c0*(1.05+.85*dark+.75*welcome)*on*(.94+.06*sin(clock*2.1+p.x*9.));
  }else if(tag==${SHELL}.){
    // Growth lines, flame stripes and a wash of mother of pearl.
    float along=c0.r*6.2831853,round=c0.g;
    float growth=sin(along*21.+1.6*sin(round*12.)+2.*grain);
    float flame=smoothstep(.10,.62,sin(along*9.5+2.4*sin(round*6.283+1.)+1.6*grain));
    vec3 lime=mix(vec3(1.,.78,.52),vec3(.86,.20,.13),flame*.62);
    lime=mix(lime,vec3(.16,.33,.34),smoothstep(.45,1.,c0.b)*.80);
    c=lime*lux*(.90+.09*growth+.12*nap);
    vec3 pearl=.5+.5*cos(6.2831853*(vec3(.0,.33,.62)+1.1*edge+.4*n.y+.2*grain));
    c+=pearl*(.05+.40*edge)*(.55+.45*facing);
    c+=low*pow(max(0.,dot(reflect(d,n),normalize(vec3(sun.x-.2,.75,.4)))),24.)*.55;
    c*=.55+.45*smoothstep(-.06,.13,p.y);
  }else if(tag==${PEARL}.){
    vec3 pearl=.58+.42*cos(6.2831853*(vec3(.02,.24,.46)+.55*abs(dot(n,d))+.5*c0.g));
    float inward=c0.r;
    c=mix(vec3(.98,.74,.62)*(.42+.5*pearl),vec3(.62,.19,.050),smoothstep(.08,.55,inward));
    c=mix(c,vec3(.20,.050,.022),smoothstep(.55,1.,inward));
    c*=.90+.10*sin(c0.g*50.)*smoothstep(0.,.12,inward);
    c+=vec3(1.,.46,.13)*(.14+.42*welcome+.22*dark)*(1.-smoothstep(.0,.55,inward));
  }else if(tag==${SAND}.){
    float ripple=sin(p.z*58.+7.*grain+3.*sin(p.x*5.));
    c=vec3(.15,.27,.32)*(.74+.20*ripple*(1.-smoothstep(.5,2.5,away))+.24*nap)*(.55+.45*n.y);
  }else if(tag==${CORAL}.||tag==${ROCK}.){
    c=c0*(.60+.55*facing+.25*n.y+.24*(nap-.5))*(tag==${ROCK}.?.8+.5*grain:1.);
    c+=c0*edge*.9;
    // Living coral keeps a light of its own, slow as breathing.
    if(tag==${CORAL}.)c+=c0*smoothstep(.35,1.1,c0.r+c0.g*.5+c0.b*.5)*(.22+.55*dark)*(.75+.25*sin(clock*.8+p.x*6.+p.z*4.));
  }else if(tag==${JELLY}.){
    c=c0*vec3(1.,1.,0.)+vec3(0.,0.,c0.g*1.25);
    c=c*(.42+1.7*edge+.70*dark)*(1.+.25*sin(clock*1.5+part*61.));
  }else if(tag==${MANTA}.){
    // Velvet back, pale belly, and a scatter of lights along the wings.
    float up=smoothstep(-.1,.35,n.y),span=c0.r,chord=c0.g;
    c=mix(vec3(.42,.56,.60),vec3(.045,.170,.250),up)*(.60+.85*max(0.,n.y))+vec3(.08,.34,.40)*edge;
    c+=vec3(.16,.30,.34)*up*smoothstep(.12,.0,abs(span-.34-.5*abs(chord-.5)))*.9;
    vec2 q=vec2(span*15.,chord*11.);float h=hash(floor(q)+3.);
    c+=vec3(.15,1.,.92)*step(.62,h)*(1.-smoothstep(.10,.34,length(fract(q)-.5)))*up*(.35+.9*dark)*(.6+.4*sin(clock*1.1-span*7.));
  }else if(tag==${FISH}.){
    c=mix(vec3(.95,.45,.13),vec3(1.,.86,.58),c0.g)*(.5+.5*facing+.4*edge)*c0.r;
  }else if(tag==${BOAT}.){
    // Back into the boat's own frame: q.z runs along the planks.
    float a=boat.z;vec2 o=p.xz-boat.xy;
    vec3 q=vec3(o.x*cos(a)-o.y*sin(a),p.y,o.x*sin(a)+o.y*cos(a));
    float flicker=.94+.06*sin(clock*2.4)*sin(clock*3.7);
    vec3 from=q-vec3(0.,.10,-.33);
    vec3 glow=vec3(1.,.50,.16)*flicker*(.30+.85*dark)*exp(-dot(from,from)*14.);
    if(part>.72){
      float fold=.86+.14*cos(q.y*420.);
      c=c0*(1.25+.9*dark)*flicker*fold*(.72+.45*abs(dot(n,d)));
    }else if(part>.58){
      // A petal: veins fan out from the foot, the tip blushes.
      float u=abs(c0.r-.5)*2.,t=c0.g,vein=sin((c0.r-.5)*(44.+18.*(1.-t))+2.*sin(t*5.));
      vec3 silk=mix(vec3(1.,.86,.72),vec3(.93,.34,.50),smoothstep(.10,1.05,t+.30*u*u-.10));
      silk*=.92+.07*vein+.10*nap;
      c=silk*(lux*.80+.12)+silk*mix(vec3(1.,.62,.40),vec3(.34,.44,.90),dark)*(.30+.55*through);
      c+=silk*(edge*.30+glow*1.5+vec3(1.,.46,.18)*(.10+.26*dark)*(1.-t));
    }else{
      float fibre=texture2D(cloudy,vec2(q.z*.9,q.y*5.+q.x*2.)).b,knot=texture2D(cloudy,vec2(q.z*2.1,q.y*9.)).r;
      c=c0*(lux*1.10+.05)*(.66+.50*fibre+.22*knot);
      // Varnish above, dark and wet along the waterline.
      float wet=smoothstep(.030,.004,q.y-(${WATER}));
      c*=1.-.45*wet;
      vec3 r=reflect(d,n);
      c+=airTone(normalize(vec3(r.x,abs(r.y)+.02,-abs(r.z))))*(.05+.55*edge+.18*wet*edge);
      c+=low*pow(max(0.,dot(r,normalize(vec3(sun.x-.2,.6,.5)))),22.)*.35+c0*glow*2.4;
    }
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
  }else if(tag==${STEM}.){
    // Ridged stalks with a lit, downy edge, paler where they near the leaf.
    float a=atan(n.x,n.z),ridge=sin(a*9.)*(1.-smoothstep(1.,3.,length(ray)));
    c=c0*lux*(.80+.28*grain+.10*ridge)*(.80+.30*smoothstep(-.1,1.1,p.y));
    c+=mix(c0*2.+vec3(.05,.06,.01),vec3(.03,.25,.24),dark)*(edge*.55+.30*through)*(.6+.4*nap);
  }else{
    c=c0*lux*(.78+.3*grain)+c0*edge*.4;
  }
  if(under){
    // Light nets slide over everything under the surface.
    vec2 q=p.xz+p.y*vec2(.42,-.31);
    float net=texture2D(cloudy,q*1.25+.018*clock).r-texture2D(cloudy,q*1.41-.016*clock).g;
    float lace=1.-smoothstep(.0,.16,abs(net));
    float deepness=smoothstep(0.,1.15,${WATER}-p.y);
    if(tag!=${JELLY}.&&tag!=${CORAL}.&&tag!=${MANTA}.)c*=mix(1.,.50,dark);
    c*=mix(vec3(.80,1.,.95),vec3(.36,.70,.80),deepness);
    c+=c*lace*(tag==${SAND}.?.62:1.)*vec3(.8,1.3,1.1)*max(0.,.35+.65*n.y)*(1.-.7*deepness)*(1.-.4*dark);
    if(p.z<0.)c=mix(c,deepTone(d),1.-exp(-(tag==${MANTA}.?.28:.72)*max(0.,length(vec3(p.x*.4,p.y*.2,p.z))-.10)));
  }else{
    float murk=1.-exp(-(.055+.05*weather.y+.10*weather.x)*max(0.,length(p)-1.));
    if(murk>0.)c=mix(c,airTone(normalize(vec3(d.x,max(d.y,.01),d.z))),murk*(tag==${GLOW}.||tag==${LAMP}.?.55:1.));
    float mist=weather.y*smoothstep(.8,4.5,away)*(1.-smoothstep(.0,.42+.25*grain,p.y));
    if(mist>0.)c=mix(c,airTone(normalize(vec3(d.x,.02,d.z))),.62*mist);
    if(tag==${BOAT}.)c=mix(c,airTone(normalize(vec3(d.x,.03,d.z))),smoothstep(5.,13.,away)*(part>.72?.75:.96));
  }
`;
const fields=`
  uniform vec4 boat;
  uniform vec3 foot;
  uniform vec2 heart;
  uniform float flip;
  // Flowers by the path hold still, so doors and frames never part.
  float anchor(vec3 p){return smoothstep(1.5,1.1,length(vec2(p.x-foot.x,p.z+.6)));}
`;
// Detail between these marks is left out of the reflection.
const coarse=living.replace(/\/\/FINE[^]*?\/\/END/g,'');
export function livingMaterial(uniforms,options={}){
  return paint({...uniforms,flip:{value:0}},head+fields,sway+toRay,living.replace('//DEW',dew)+wash,options,head+fields+glimpse+deep);
}

// The same flowers upside down. They are drawn after the water (still() in bank.js) and only
// where something nearer is already there, so they can only land on it.
export function mirrorMaterial(uniforms,test){
  const m=paint({...uniforms,flip:{value:1}},head+fields+'varying float above;',sway+`
    above=p.y-(${WATER});
    p.y=${WATER}-above;n.y=-n.y;
    ${toRay}
  `,`
    // The lamps alone would look like eyes in the water.
    if(above<.004||id>${LAMP}.-.5&&id<${LAMP}.+.5)discard;
    // Read the ripples where this reflection meets the surface.
    vec3 seen=normalize(ray);
    vec2 hit=eyeAt.xz+seen.xz*(eyeAt.y-(${WATER}))/max(.0001,-seen.y);
    float broken=texture2D(cloudy,hit*vec2(.9,2.6)+vec2(-.017,.021)*clock).g;
    float skin=texture2D(cloudy,hit*vec2(2.3,6.)+vec2(.031,-.026)*clock).r;
    if(broken*.6+skin*.4>.70-.34*smoothstep(.1,2.2,above)-.10*weather.x)discard;
  `+coarse.replace('if(!gl_FrontFacing)n=-n;','if(gl_FrontFacing)n=-n;')+`
    c*=.82;
  `+wash,{...test,depthFunc:GreaterDepth,depthWrite:false,
    // Half see-through, yet still drawn with the solid things.
    blending:CustomBlending,blendSrc:ConstantAlphaFactor,blendDst:OneMinusConstantAlphaFactor,blendAlpha:.58},head+fields+'varying float above;'+glimpse+deep);
  return m;
}
