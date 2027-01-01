import { DataTexture,DoubleSide,LinearFilter,LinearMipmapLinearFilter,ShaderMaterial } from 'three';
import { toRay,wash } from './ocean-light.js';

export const PETAL=1,STALK=2,BLADE=3,EARTH=4,MEAD=5,SPRIG=6,MOSS=7,BULB=8,HALL=9,DOOR=10,DECK=11,SNAIL=12,
  SHELL=13,SHINE=14,DRIFT=15,ROOT=16,CAP=17,STAMEN=18,PEBBLE=19,DRIP=20;
// Where the mist lies in the valley, from the sill.
export const MIST=-.60;

// Sample the same repeating, bilinear picture as the living light. The
// markings of the moon and the veins in the soil never move relative to
// their surfaces. Only their lighting needs to change from frame to frame.
function sampler({image:{data,width:n}}){
  const mask=n-1;
  return (u,v,c)=>{
    const x=u*n-.5,y=v*n-.5,i=Math.floor(x),j=Math.floor(y),s=x-i,t=y-j;
    const a=(i&mask)*4+c,b=((i+1)&mask)*4+c,p=(j&mask)*n*4,q=((j+1)&mask)*n*4;
    return ((data[p+a]*(1-s)+data[p+b]*s)*(1-t)+(data[q+a]*(1-s)+data[q+b]*s)*t)/255;
  };
}
function smooth(lo,hi,x){
  const t=Math.min(1,Math.max(0,(x-lo)/(hi-lo)));
  return t*t*(3-2*t);
}
function* picture(w,h,pixel){
  const data=new Uint8ClampedArray(w*h*4);
  // Let fast machines finish several rows together, without making a
  // headset wait for the whole map on one frame.
  let start=performance.now();
  for(let j=0;j<h;j++){
    for(let i=0;i<w;i++)pixel(data,(j*w+i)*4,(i+.5)/w,(j+.5)/h);
    if(performance.now()-start>=2){yield;start=performance.now()}
  }
  const map=new DataTexture(new Uint8Array(data.buffer),w,h);
  map.magFilter=LinearFilter;map.minFilter=LinearMipmapLinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;
  return {value:map};
}

// Both banks share one set per game. Tie its lifetime to woodland's cloud
// map, even when the player leaves before the first mesh is attached.
const pictures=new WeakMap();
export function* hollowMaps(cloudy){
  if(pictures.has(cloudy))return pictures.get(cloudy);
  const sample=sampler(cloudy),fract=x=>x-Math.floor(x);
  const lunar=yield* picture(256,256,(data,i,u,v)=>{
    const x=u*2-1,y=v*2-1;
    const seas=sample(x*.19+.61,y*.19+.23,0),marks=sample(x*.62+.12*seas,y*.62+.12*seas,1);
    const a=x-.22,b=y+.55,r=Math.sqrt(a*a+b*b);
    const spoke=sample(.9*a/r+.3,.9*b/r+.3,2);
    data[i]=255*smooth(.40,.64,seas*.72+marks*.30);
    data[i+1]=255*marks;
    data[i+2]=255*smooth(.55,.75,spoke)*Math.exp(-r*2.6);
  });
  // One texel per star cell. Position, phase and brightness. Keep the
  // point spread in screen pixels, even when the player leans right in.
  const stars=yield* picture(160,160,(data,i,u,v)=>{
    const x=Math.floor(u*160)-80,y=Math.floor(v*160)-80;
    const k=fract(52.98*fract(x*.06711+y*.00584));
    data[i]=255*fract(k*47);data[i+1]=255*fract(k*91);
    data[i+2]=255*k;data[i+3]=255*fract(k*313)**4;
  });
  // Store signed differences because the luminous threads
  // are thinner than a texel. B is crumb and A is the layered clay below it.
  const soil=yield* picture(512,256,(data,i,u,v)=>{
    const x=(u-.5)*5.5,y=-2.6*v,crumb=sample(x*2.7,y*2.7,1);
    const layer=sample(x*.31,y*1.7,0),band=sample(x*.5,y*6+.25*crumb,1);
    data[i]=128+180*(sample(x*.62,y*.62,0)-sample(x*.71+.37,y*.71+.37,1));
    data[i+1]=128+180*(sample(x*1.55+.2,y*1.55+.2,0)-sample(x*1.43+.61,y*1.43+.61,1));
    data[i+2]=255*crumb;
    data[i+3]=255*(.5+.5*layer)*(.78+.44*smooth(.42,.58,band))*.8;
  });
  const flameMap=yield* picture(128,1,(data,i,t)=>{
    const d=(t-.42)*3.3;
    data[i]=255*Math.exp(-d*d);
  });
  const maps={lunar,stars,soil,flameMap};
  for(const {value} of Object.values(maps))value.userData.shared=true;
  function release(){
    cloudy.removeEventListener('dispose',release);
    pictures.delete(cloudy);
    for(const {value} of Object.values(maps))value.dispose();
  }
  cloudy.addEventListener('dispose',release);
  pictures.set(cloudy,maps);
  return maps;
}

const head=`
  uniform float veil,wind,home,clock,welcome;
  uniform vec4 sunPath,weather;
  uniform sampler2D cloudy;
  uniform vec3 foot;
`;
const air=`
  vec3 moonDir(){return normalize(vec3(sunPath.x,sunPath.y,-1.));}
  vec3 silver(){return mix(vec3(1.,.66,.52),vec3(.56,.74,1.10),clamp(sunPath.w*1.25-.35,0.,1.));}
  // The colour of far air. Distant flowers melt into exactly this.
  vec3 airTone(vec3 d){
    float dark=sunPath.w,gold=sunPath.z,glow=max(0.,dot(d,moonDir()));
    vec3 zenith=mix(vec3(.018,.030,.150),vec3(.004,.008,.045),dark);
    vec3 middle=mix(vec3(.095,.075,.300),vec3(.007,.018,.092),dark);
    vec3 rim=mix(mix(vec3(.19,.21,.55),vec3(.90,.30,.33),gold),vec3(.038,.088,.275),dark);
    vec3 low=mix(vec3(.110,.100,.300),vec3(.020,.045,.145),dark);
    vec3 c=mix(middle,zenith,smoothstep(.10,.80,d.y));
    c=mix(c,rim,exp(-abs(d.y-.05)*(d.y>.05?6.2:3.4))*(.50+.50*pow(glow,3.)));
    c=mix(c,low,smoothstep(.02,-.55,d.y));
    c+=silver()*(.045*pow(glow,8.)+.22*pow(glow,60.));
    c*=mix(.80,.92,dark);
    return mix(c,vec3(.070,.105,.205)*(1.-.35*dark)*(.75+.5*smoothstep(-.3,.6,d.y)),weather.x*.66);
  }
  // Moonbeams fan out through the flowers and turn very slowly.
  float beams(vec3 d){
    vec2 s=d.xy/max(.12,-d.z)-sunPath.xy;
    float far=length(s);vec2 w=s/max(.001,far);
    float a=texture2D(cloudy,w*.29+vec2(.0010,.0008)*clock).r,b=texture2D(cloudy,w*.81-vec2(.0015,.0010)*clock).g;
    return smoothstep(.40,.80,a*.62+b*.44)*exp(-far*.95)*smoothstep(.05,.24,far)*(1.-.85*weather.x);
  }
`;
const skyFields=`
  varying highp vec3 ray;
  varying mediump vec4 skyLight,riverLight,cloudLight;
  varying mediump vec3 shafts;
`;
export function hollowSky(uniforms,test){
  return new ShaderMaterial({...test,uniforms,side:DoubleSide,depthWrite:false,
    vertexShader:head+skyFields+air+`
      void main(){
        vec3 p=position,eyeAt;
        ${toRay}
        vec3 d=normalize(ray);
        vec2 uv=d.xy/(1.15-d.z);
        float dark=sunPath.w,clear=1.-.92*weather.x;
        float broad=texture2D(cloudy,uv*.90+vec2(.37,.11)).r,fine=texture2D(cloudy,uv*2.9+.3*broad).g;
        float band=uv.y-.46+.62*uv.x+.20*(broad-.5);
        float river=exp(-band*band*26.)*smoothstep(.22,.85,fine*.6+broad*.5);
        riverLight=vec4((vec3(.10,.13,.34)+vec3(.20,.09,.22)*fine)*river*smoothstep(.45,1.,dark)*clear*.62,river);
        float a=texture2D(cloudy,vec2(uv.x*.55+.0016*clock,uv.y*2.1)).r;
        skyLight=vec4(airTone(d),a);
        float glow=pow(max(0.,dot(d,moonDir())),14.);
        cloudLight=vec4(silver()*(glow*.40+.010)*smoothstep(.75,.35,a),smoothstep(.02,.20,d.y));
        shafts=silver()*beams(d)*mix(.06,.055,dark);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_Position.z=gl_Position.w*.99999;
      }`,
    fragmentShader:head+skyFields+`
      uniform sampler2D stars,lunar;
      void main(){
        vec3 d=normalize(ray),m=normalize(vec3(sunPath.xy,-1.));
        vec2 uv=d.xy/(1.15-d.z),grid=uv*78.;
        float aa=clamp(fwidth(grid.x),.05,.4);
        float dark=sunPath.w,clear=1.-.92*weather.x;
        mediump vec3 c=skyLight.rgb+riverLight.rgb;
        // The moon still follows the eye exactly. Look up either its
        // markings or a star, then one drifting feather of cloud over both.
        const float R=.185;
        float b=dot(d,m),disc=b*b-1.+R*R,e=fwidth(disc)+1e-5;
        float body=smoothstep(-e,e,disc)*step(0.,b)*clear*smoothstep(-.04,.10,d.y);
        if(body>0.){
          vec3 n=(d*(b-sqrt(max(disc,0.)))-m)/R;
          mediump vec3 marks=textureLod(lunar,n.xy*.5+.5,0.).rgb;
          mediump vec3 rock=mix(vec3(.50,.53,.66),vec3(1.02,.98,.90),marks.r)*(.90+.18*marks.g)+.22*marks.b;
          rock*=.74+.30*smoothstep(-.2,.9,dot(n,normalize(vec3(-.45,.5,.75))));
          rock*=mix(vec3(1.),vec3(1.10,.72,.54),clamp(1.25-1.6*dark,0.,1.));
          c=mix(c,rock*1.18+skyLight.rgb*.10,body);
        }else if(d.y>.04){
          vec4 star=texelFetch(stars,ivec2(floor(grid))+80,0);
          float k=star.b;
          vec2 spot=fract(grid)-.5-.6*(star.rg-.5);
          c+=mix(vec3(.72,.86,1.),vec3(1.,.84,.70),fract(k*29.))*step(.72-.20*riverLight.a,k)*(1.-smoothstep(0.,aa*1.25,length(spot)))*(.06/aa)
            *(.35+1.6*star.a)*smoothstep(.04,.34,d.y)*(.15+.85*dark)*clear*(.72+.28*sin(clock*1.5+k*120.));
        }
        float a=skyLight.a,f=texture2D(cloudy,vec2(uv.x*1.6-.0019*clock+.2*a,uv.y*5.4)).g;
        float cover=smoothstep(.50-.22*weather.x,.82,a*.68+f*.38)*cloudLight.a;
        mediump vec3 cloud=skyLight.rgb*mix(.66,1.05,f)+cloudLight.rgb;
        c=mix(c,cloud,cover*(.36+.56*weather.x))+shafts;
        ${wash}
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`});
}

const motion=`
  float tag0=floor(part+.5),k0=part-tag0;
  if(tag0==${PETAL}.||tag0==${STAMEN}.||tag0==${STALK}.||tag0==${BLADE}.){
    // Great plants lean from the ground up, the ones by the path and on
    // the frame of the window hold still.
    float k=max(0.,p.y+.1)*smoothstep(1.0,1.9,length(vec2(p.x-foot.x,p.z+.5)))*(1.-smoothstep(-.20,-.05,p.z));
    float t=clock*.55+p.z*.45+p.x*.30;
    p.x+=k*(.008+.030*wind)*sin(t);
    p.z+=k*.007*cos(t*.83);
    // A bell swings from its own stalk. k0 is how far this point hangs down.
    if(tag0!=${STALK}.&&tag0!=${BLADE}.){
      float s=fract(pigment.b)*40.;
      float a=k0*(.055+.16*wind)*sin(clock*1.15+s)+k0*.62*ring*cos(s);
      p.x+=a;p.z+=.5*k0*(.05+.1*wind)*cos(clock*.9+s);p.y+=abs(a)*.25;
    }
  }else if(tag0==${SPRIG}.){
    // k0 is the height up the stem. Waves of wind cross the whole valley.
    float gusty=.5+.5*sin(p.x*.9-p.z*.7-clock*1.35);
    p.x+=k0*(.045*sin(clock*1.3+p.x*2.1+p.z*3.)+.30*wind*gusty);
    p.z+=k0*.030*cos(clock*1.05+p.x*3.+p.z*1.7);
    p.y-=k0*.07*wind*gusty;
  }else if(tag0==${DRIFT}.){
    float s=(k0+.5)*83.,u=clock*(.14+.08*fract(s*3.))+s;
    float wide=fract(pigment.b)*.042*(.35+.65*smoothstep(-.3,.6,sin(clock*(.9+.4*k0)+k0*190.)));
    p+=(transpose(mat3(modelViewMatrix))*vec3(pigment.rg,0.))*wide;
    p+=vec3(.16*sin(u)+.05*sin(u*2.7+s),.10*sin(u*.77+s*2.)+.03*sin(u*3.1),.13*cos(u*.9+s));
  }else if(tag0==${DRIP}.){
    float u=fract(clock*.13+k0*7.),fall=max(0.,u-.6)/.4;
    p.y-=.020*smoothstep(0.,.55,u)+.70*fall*fall;
  }else if(tag0==${SNAIL}.||tag0==${SHELL}.||tag0==${SHINE}.&&k0>.2){
    if(tag0==${SNAIL}.)p.y+=.0022*sin(p.z*70.+clock*4.)*smoothstep(.02,.0,p.y)*step(.004,p.y);
    float a=snail.w,feel=smoothstep(.07,.14,p.y)*smoothstep(.10,.16,p.z);
    p.x+=.012*feel*sin(clock*.9+p.x*30.);p.z+=.010*feel*cos(clock*.7);
    p=vec3(snail.x+p.x*cos(a)+p.z*sin(a),p.y+snail.y,snail.z-p.x*sin(a)+p.z*cos(a));
    n=vec3(n.x*cos(a)+n.z*sin(a),n.y,-n.x*sin(a)+n.z*cos(a));
  }
  if(tag0>=${SNAIL}.&&tag0<=${DRIFT}.)local=p;
`;
const fields=`
  uniform vec4 snail;
  uniform float ring;
`;
const helpers=`
  // Somebody small on the far side of something thin: a stalk and a cap.
  float guest(vec2 m,float soft){
    float stem=max(abs(m.x)-.13-.05*smoothstep(.3,.0,m.y),abs(m.y-.27)-.27);
    vec2 k=vec2(m.x/.38,(m.y-.50)/.34);
    float cap=max(length(k)-1.,-.12-k.y);
    return 1.-smoothstep(0.,soft,min(stem,cap*.34));
  }
`;
const lamps=`
  // One lamp for every home that has somebody in it.
  float lit(float k){return k<.5?0.:k<1.5?1.:max(weather.w,smoothstep(k-1.85,k-1.,weather.z));}
`;
const shared=`
  varying highp vec3 pigment;
  varying mediump float id;
  varying mediump vec4 frontLit,backLit,doorRim,mist;
`;

// Both faces use the same pool of light. Only the signed dot products
// change. Pack transmission into the fourth channel of each face.
const lighting=`
  vec3 d=normalize(ray),moon=moonDir(),shine=silver();
  float dark=sunPath.w,gold=sunPath.z,wet=weather.x,away=max(0.,-local.z);
  float edge=max(0.,1.-abs(dot(n,d)));
  edge*=edge*edge;
  float facing=dot(n,normalize(vec3(moon.x-.30,.72,.46)));
  float through=dot(-n,normalize(vec3(moon.x,.30,-1.)));
  vec3 dome=mix(mix(vec3(.24,.27,.50),vec3(.40,.27,.42),gold),vec3(.085,.130,.310),dark);
  float pool=smoothstep(.34,.68,texture2D(cloudy,local.xy*.30+local.z*vec2(.19,-.16)+.0030*clock).g);
  vec3 key=shine*(.22+.55*pool)*(1.-.6*wet);
  vec3 litFront=dome*(.66+.34*n.y)+key*max(0.,facing);
  vec3 litBack=dome*(.66-.34*n.y)+key*max(0.,-facing);
  float buried=smoothstep(-.10,-.17,local.y)*step(local.z,.4)*smoothstep(-1.75,-1.45,local.z);
  vec3 ember=vec3(0.);
  if(buried>0.){
    vec3 hearth=home>.5?vec3(foot.x-.02,-.30,-.30):vec3(.62,-.50,-.30);
    float warmth=exp(-dot(local-hearth,local-hearth)*(home>.5?5.5:9.));
    ember=vec3(1.,.40,.10)*(warmth*(home>.5?.75+.5*welcome:.62));
    vec3 gloom=ember+vec3(.02,.20,.22)*(.35+.3*dark);
    litFront=mix(litFront,gloom+vec3(.085,.100,.190)*(.7+.5*n.y),buried);
    litBack=mix(litBack,gloom+vec3(.085,.100,.190)*(.7-.5*n.y),buried);
  }
  frontLit=vec4(litFront,max(0.,through));
  backLit=vec4(litBack,max(0.,-through));
  doorRim=vec4(0.,0.,0.,edge);
  if(buried<.5&&away<2.&&tag0!=${PETAL}.&&tag0!=${BULB}.&&tag0!=${HALL}.&&tag0!=${DECK}.){
    vec3 door=local-vec3(foot.x-.05,.06,mix(-.66,-.02,home));
    vec3 tint=(tag0==${MEAD}.||tag0==${MOSS}.)?vec3(.115,.095,.030)*(.5+welcome+dark)
      :(pigment*.4+.10)*vec3(1.,.42,.14)*(.35+.9*welcome+.5*dark);
    doorRim.rgb=tint*exp(-dot(door,door)*9.);
  }
`;

// Compose the two layers front to back in premultiplied form. Shafts
// contribute radiance without obscuring the surface behind them.
const valley=`
  mist=vec4(0.);
  if(away>0.&&buried<.99){
    float reach=length(local*vec3(.7,.5,1.))-.9;
    if(reach>0.){
      float f=1.-exp(-reach*(.060+.050*weather.y+.10*wet));
      mist=vec4(airTone(normalize(vec3(d.x,max(d.y,-.10),d.z))),1.)*(f*(1.-.5*self)*(1.-buried));
    }
    if(away>1.9&&local.y<${(MIST+.95*.62+.35).toFixed(2)}){
      float roll=texture2D(cloudy,local.xz*vec2(.13,.20)+vec2(.0050,.0013)*clock).r*.66+texture2D(cloudy,local.xz*.52-vec2(.0080,.0020)*clock).g*.38;
      float level=${MIST}+.95*(roll-.42);
      float lake=smoothstep(level+.34,level-.10,local.y)*smoothstep(1.9,3.4,away);
      vec3 milk=airTone(normalize(vec3(d.x,.06,d.z)))*mix(.86,1.16,smoothstep(.35,.75,roll))+shine*.10*pow(max(0.,dot(normalize(vec3(d.x,moon.y,d.z)),moon)),9.);
      mist=mix(mist,vec4(milk,1.),lake*(.80+.16*weather.y)*(1.-.4*self));
    }
    if(away>.8)mist.rgb+=shine*beams(d)*mix(.06,.07,dark)*smoothstep(.8,5.,away);
  }
`;

function surface(uniforms,options,varyings,vertex,fragment,extra=''){
  const header=head+fields+shared+varyings;
  return new ShaderMaterial({uniforms,vertexColors:true,side:DoubleSide,...options,
    vertexShader:header+air+lamps+`
      attribute float part;
      void main(){
        vec3 p=position,n=normal,local=p,ray,eyeAt;
        pigment=color;id=floor(part+.5);
        ${motion}
        ${toRay}
        ${lighting}
        float self=0.;
        ${vertex}
        ${valley}
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:header+helpers+extra+`
      void main(){
        bool inside=!gl_FrontFacing;
        mediump vec4 light=inside?backLit:frontLit;
        mediump vec3 lux=light.rgb;
        mediump float edge=doorRim.a,through=light.a,tag=floor(id+.5);
        float dark=sunPath.w,wet=weather.x;
        mediump vec3 c;
        ${fragment}
        c=mix(c+doorRim.rgb,vec3(0.),mist.a)+mist.rgb;
        ${wash}
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`});
}

// pattern holds coordinates in the repeating, mipmapped cloud map. Its
// blue channel supplies the long fibres and the finer grain. accent packs
// the lamp, leaf glint or snail trail according to the surface.
const plantFields=`
  varying highp vec4 pattern;
  varying mediump vec4 accent;
  varying mediump vec4 silverLight;
  uniform sampler2D flameMap;
`;
const plants=`
  silverLight=vec4(shine,0.);
  accent=vec4(0.);
  pattern=vec4(0.);
  if(tag0==${SPRIG}.){
    // The little flowers and the grass need only the face choice and mist.
    float gusty=wind*smoothstep(.55,1.,.5+.5*sin(local.x*.9-local.z*.7-clock*1.35));
    float up=.50+.50*smoothstep(.0,.30,k0);
    vec3 rim=mix(pigment,shine,.4)*edge*.38;
    vec3 extra=pigment*shine*gusty*.55+vec3(.05,.13,.62)*pigment.b*dark*smoothstep(.30,.48,k0)*(.30+.25*sin(clock*.6+local.x*3.+local.z*2.));
    frontLit.rgb=(pigment*(litFront*1.22+.06+shine*frontLit.a*.75)+rim)*up+extra;
    backLit.rgb=(pigment*(litBack*1.22+.06+shine*backLit.a*.75)+rim)*up+extra;
  }else if(tag0==${STAMEN}.){
    self=.3;
    vec3 fill=vec3(.16+.4*welcome+.18*dark);
    frontLit.rgb=pigment*(litFront*.8+fill);
    backLit.rgb=pigment*(litBack*.8+fill);
  }else if(tag0==${PETAL}.){
    float hue=fract(pigment.b),on=lit(floor(pigment.b));
    self=on*.62;
    pattern.xy=vec2(fract(pigment.r)*1.15+hue*3.,pigment.g*.16);
    accent=vec4(on,abs(dot(n,d)),away,0.);
    if(on>.01&&fract(hue*7.3+floor(pigment.r)*.37)>.35){
      pattern.zw=vec2(.30*sin(clock*.27+hue*60.),.03*abs(sin(clock*2.1+hue*30.)));
      accent.w=1.;
    }
  }else if(tag0==${BLADE}.||tag0==${STALK}.){
    pattern.xy=local.xy*1.3+local.z*vec2(.9,1.1);
    if(tag0==${BLADE}.){
      pattern.zw=vec2(pigment.r*.9+pigment.b,pigment.g*.10);
      accent.x=pow(max(0.,dot(reflect(d,n),normalize(vec3(moon.x,.55,-.25)))),12.)*(.16+.35*wet);
    }else{
      pattern.zw=local.xy*6.1+local.zz*4.7;
      accent.x=smoothstep(.3,1.3,local.y)*.55;
    }
  }else if(tag0==${ROOT}.||tag0==${PEBBLE}.){
    vec2 at=(local.xy+local.z*vec2(.7,.9))*2.7;
    pattern.xy=local.xy*6.1+local.zz*4.7;
    pattern.zw=tag0==${ROOT}.?vec2(local.y*3.,local.x*9.+local.z*9.):at;
    accent=vec4(ember*.5+vec3(.05,.08,.16),tag0==${ROOT}.?texture2D(cloudy,at).g:n.y);
  }else{
    vec2 q=tag0==${MOSS}.?local.xy*1.15+local.z*vec2(.62,-.94):local.xz;
    pattern=vec4(q*1.9+local.y,q*5.3+local.yy*3.);
    if(tag0==${MEAD}.){
      accent.x=texture2D(cloudy,q*.47).r;
      accent.y=smoothstep(.9,3.2,max(away,abs(local.x)*1.1-.4));
      accent.zw=(q-vec2(-.34,-1.13))/vec2(.60,.37);
      if(home>.5&&away<2.)silverLight.a=(.06+.22*pow(max(0.,dot(reflect(d,vec3(0.,1.,0.)),normalize(vec3(moon.x,.35,-1.)))),5.));
    }
  }
`;
const petals=`
  vec3 c0=pigment;
  mediump vec3 shine=silverLight.rgb;
  if(tag==${SPRIG}.||tag==${STAMEN}.)c=lux;
  else if(tag==${PETAL}.){
    // c0 = petal.across, root to tip, and (which lamp).(which shade of blue).
    float across=fract(c0.r),u=abs(across-.5)*2.,t=c0.g,hue=fract(c0.b),on=accent.x;
    vec3 rich=mix(vec3(.070,.095,.72),vec3(.200,.070,.66),smoothstep(.15,.85,hue)),pale=mix(vec3(.25,.36,.98),vec3(.47,.30,.94),hue);
    float fibre=texture2D(cloudy,pattern.xy).b,stripe=1.-smoothstep(.02,.20+.1*fibre,u);
    vec3 silk=mix(rich,pale,smoothstep(.50,1.,t)*.72+.30*(fibre-.35)*(1.-stripe)+.24*u*u);
    silk=mix(silk,rich*.62,stripe*(.55-.25*t));
    silk=mix(silk,vec3(.34,.36,.62),smoothstep(.10,.0,t)*.5);
    c=silk*(lux*1.12+.03)*(inside?.55:1.)*(1.-.55*on);
    // Moonlight comes straight through a petal. So does the lamp inside.
    c+=silk*shine*through*(.85-.45*stripe)*(1.-.6*wet);
    c+=mix(pale,shine,.25)*edge*(.20+.20*dark);
    float flame=texture2D(flameMap,vec2(t,.5)).r;
    vec3 lamp=mix(vec3(.50,.080,.30),vec3(1.15,.44,.090),flame*flame);
    float glowing=on*(.16+.95*flame)*(.80-.34*stripe+.30*fibre);
    if(!inside&&accent.w>.5){
      // Whoever lives here walks up and down by the lamp.
      vec2 m=vec2((across-.5)*1.9+pattern.z,(.66-t)*2.5-pattern.w);
      glowing*=1.-.62*guest(m,.10+.05*accent.z)*on;
    }
    c+=lamp*glowing*(inside?1.15:.34+.66*accent.y)*(.66+.34*dark+.25*abs(ring));
  }else if(tag==${STALK}.||tag==${BLADE}.){
    float grain=texture2D(cloudy,pattern.xy).r,nap=texture2D(cloudy,pattern.zw).b;
    vec3 sap=mix(vec3(.030,.175,.120),vec3(.120,.330,.130),grain);
    if(tag==${BLADE}.){
      // c0 = across, root to tip, which leaf. Long straight veins.
      float u=(c0.r-.5)*2.,lines=nap,fold=1.-smoothstep(.0,.10,abs(u));
      sap=mix(vec3(.008,.070,.072),vec3(.045,.215,.095),.55*c0.g+.45*grain);
      sap*=.45+1.0*lines;sap=mix(sap,vec3(.10,.30,.15),fold*.35);
      c=sap*lux*1.15+mix(vec3(.10,.46,.22),vec3(.05,.34,.32),dark)*through*(.25+.75*lines)*shine*(1.-.5*fold)*(1.-.6*wet);
      c+=shine*accent.x;
    }else{
      c=mix(sap,vec3(.16,.13,.36),accent.x)*lux*1.15*(.86+.28*nap);
      c+=vec3(.06,.20,.22)*through;
    }
    c+=mix(vec3(.10,.30,.35),shine,.4)*edge*.26;
  }else if(tag==${ROOT}.||tag==${PEBBLE}.){
    float nap=texture2D(cloudy,pattern.xy).b,grain=texture2D(cloudy,pattern.zw).g;
    float crumb=tag==${ROOT}.?accent.a:grain;
    vec3 base=c0;
    if(tag==${PEBBLE}.){
      float up=inside?-accent.a:accent.a;
      base=mix(base*.75,vec3(.050,.155,.085),smoothstep(.30,.75,up+.5*(crumb-.5))*.85);
    }
    c=base*(lux*1.35+.02)*(.58+1.44*nap*crumb);
    if(tag==${ROOT}.)c*=.80+.35*smoothstep(.35,.65,grain);
    c+=accent.rgb*edge;
  }else{
    float clump=accent.x,tuft=texture2D(cloudy,pattern.xy).g,speck=texture2D(cloudy,pattern.zw).b;
    vec3 green=mix(vec3(.006,.052,.046),vec3(.055,.205,.070),smoothstep(.25,.80,speck*.55+.5*tuft));
    c=green*(lux*1.25+.03)*(.62+.60*speck)+vec3(.10,.30,.26)*edge*.16;
    if(tag==${MEAD}.){
      // Further off the flowers close up into one blue haze.
      float haze=c0.r*accent.y*(.62+.55*smoothstep(.30,.62,clump));
      vec3 blue=mix(vec3(.070,.095,.58),vec3(.23,.14,.70),clump)*(.52+.9*tuft*speck*2.);
      c=mix(c,blue*(lux*1.15+.05)+shine*blue*.22,clamp(haze,0.,.94));
      c*=.42+.58*c0.g;
      if(home>.5&&abs(accent.w)<1.2){
        // The snail's trail, silver where the moon is on it.
        vec2 s=accent.zw;
        float off=abs(length(s)-1.)*.42;
        float trail=(1.-smoothstep(.004,.040,off))*smoothstep(.40,.75,speck*.6+tuft*.5);
        c+=shine*trail*silverLight.a;
      }
    }else c*=.55+.45*c0.r;
  }
`;
export function hollowPlants(uniforms,options={}){
  return surface(uniforms,options,plantFields,plants,petals);
}

// The ledge, burrow, bulb, door, snail and fireflies keep their fine relief.
// These are the only surfaces which still need the normal and view ray.
const closeFields=`
  uniform sampler2D soil;
  varying highp vec3 point,look;
  varying mediump vec3 normalAt;
  varying mediump vec4 hearthLight,detail,reflected;
`;
const dew=`
  float hash(vec2 p){
    vec3 v=fract(p.xyx*vec3(.1031,.103,.0973));
    v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);
  }
`;
const closeVertex=`
  point=local;look=ray;normalAt=n;
  hearthLight=vec4(ember,buried);
  detail=vec4(pool,facing,0.,0.);
  reflected=vec4(0.);
  if(tag0==${BULB}.){
    detail.z=lit(floor(pigment.b));self=.6*detail.z;
  }else if(tag0==${DECK}.){
    hearthLight.rgb=dome;
    reflected.rgb=airTone(normalize(vec3(d.x,.30,d.z)));
    float door=length(vec2(local.x-foot.x,(local.z-mix(-.68,-.07,home))*.75));
    reflected.a=exp(-door*door*26.);
  }else if(tag0==${EARTH}.){
    detail.z=.012+.052*smoothstep(.30,.75,texture2D(cloudy,vec2(local.x*1.9,.3)).r)+.016*texture2D(cloudy,vec2(local.x*9.,.7)).g;
  }else if(tag0==${DRIP}.)reflected.rgb=airTone(vec3(d.x,.3,d.z));
  else if(tag0==${DOOR}.)self=.3;
  else if(tag0==${HALL}.)self=.8;
  else if(tag0==${SHELL}.)self=.25*dark;
  else if(tag0==${DRIFT}.)self=.7;
  else if(tag0==${CAP}.)self=.5;
`;
const closeFragment=`
  vec3 p=point,ray=look,d=normalize(ray),n=normalize(inside?-normalAt:normalAt);
  vec3 moon=normalize(vec3(sunPath.xy,-1.)),shine=mix(vec3(1.,.66,.52),vec3(.56,.74,1.10),clamp(dark*1.25-.35,0.,1.));
  vec3 c0=pigment,ember=hearthLight.rgb;
  float away=max(0.,-p.z),buried=hearthLight.a,facing=max(0.,inside?-detail.y:detail.y);
  if(tag==${STALK}.){
    // The small curled door handle is part of the moving door.
    float grain=texture2D(cloudy,p.xy*1.3+p.z*vec2(.9,1.1)).r,nap=texture2D(cloudy,p.xy*6.1+p.zz*4.7).b;
    vec3 sap=mix(vec3(.030,.175,.120),vec3(.120,.330,.130),grain);
    c=mix(sap,vec3(.16,.13,.36),smoothstep(.3,1.3,p.y)*.55)*lux*1.15*(.86+.28*nap);
    c+=vec3(.06,.20,.22)*through;
    c+=mix(vec3(.10,.30,.35),shine,.4)*edge*.26;
  }else if(tag==${EARTH}.){
    vec4 clay=texture2D(soil,c0.rg/vec2(5.5,-2.6)+vec2(.5,0.));
    float nap=texture2D(cloudy,c0.rg*6.1).b,crumb=clay.b;
    float deep=-.100-p.y,hem=detail.z;
    vec3 base=mix(vec3(.085,.046,.040),vec3(.27,.150,.095),crumb*.6+.25)*clay.a*1.25/.75;
    base*=mix(.42,1.,smoothstep(.0,.085,deep));
    float cut=step(-.01,p.z)*smoothstep(hem,hem-.007,deep);
    base=mix(base,mix(vec3(.010,.070,.050),vec3(.060,.22,.080),nap*.6+.5*crumb)*(1.1-.5*deep/hem),cut);
    base*=1.-.55*step(-.01,p.z)*(1.-cut)*smoothstep(hem+.016,hem,deep);
    c=base*(lux*1.35+.02)*(.58+1.44*nap*crumb);
    c+=(ember*.5+vec3(.05,.08,.16))*edge;
    c+=base*vec3(.10,1.1,1.0)*smoothstep(-.45,-1.05,p.y)*crumb*crumb*(.7+.4*dark)*.55;
    vec2 gap=abs(clay.rg*255.-128.)/180.;
    float web=max(1.-smoothstep(.0,.014,gap.x),.5*(1.-smoothstep(.0,.020,gap.y)))*buried*(1.-cut);
    float pulse=smoothstep(.55,1.,sin(p.x*3.1+p.y*2.2-clock*.85+4.*crumb));
    c+=vec3(.06,.60,.58)*web*(.16+.85*pulse*(.55+.55*dark)+.3*abs(ring))*(.35+.65*smoothstep(.02,.3,away));
  }else if(tag==${BULB}.){
    // c0 = round the bulb, how far up it, which lamp. Paper over ivory.
    float turn=c0.r,h=c0.g,on=detail.z,key=fract(c0.b);
    float line=texture2D(cloudy,vec2(turn*3.+key,h*.10)).b,wide=texture2D(cloudy,vec2(turn*1.+.05*h,h*.22+key)).r;
    float rib=.5+.5*sin(turn*6.2831853*17.+1.8*wide);
    // Fine dark veins run up the skin and fork here and there.
    float way=turn*96.+.5*(texture2D(cloudy,vec2(turn*2.,h*.4+key)).g-.5),px=clamp(fwidth(way)*1.4,0.,1.);
    float vein=(1.-smoothstep(.02,.30,abs(fract(way)-.5)))*(1.-px)+.25*px;
    vec3 skin=mix(vec3(.80,.56,.50),vec3(.52,.16,.27),smoothstep(.30,.75,wide*.60+h*.35));
    skin=mix(skin,vec3(.42,.60,.26),smoothstep(.78,1.0,h+.10*(line-.5)));
    skin*=.66+.34*line+.22*rib;
    // Old brown paper still clings on here and there.
    float torn=smoothstep(.585,.61,wide*.8+.24*line-.10*h)*(1.-smoothstep(.60,.80,h));
    float hem=smoothstep(.54,.585,wide*.8+.24*line-.10*h)*(1.-torn);
    c=mix(skin*(1.-.24*vein),vec3(.25,.095,.050)*(.55+.9*line),torn)*(1.-.35*hem*(1.-smoothstep(.60,.80,h)))*lux*(.95-.60*on);
    float height=(h-.47)*3.1,lampAt=exp(-height*height),front=abs(dot(n,d));
    float glowing=on*(.10+1.0*lampAt)*(.36+.30*rib+.85*line)*(1.-.72*torn)*(1.-.25*vein);
    vec3 lamp=mix(vec3(.56,.060,.060),vec3(1.30,.47,.060),lampAt*pow(front,1.9));
    c+=lamp*glowing*(.20+.80*front)*(.66+.22*dark+.34*welcome);
    // Round windows. One more lights up with every third arrival.
    float fineness=length(fwidth(p.xy));
    if(key>.3&&home>.5&&p.y>.24&&p.z>-.50){
      for(int i=0;i<3;i++){
        vec3 w=i==0?vec3(-.148,.335,.030):i==1?vec3(.150,.385,.025):vec3(-.020,.455,.021);
        vec2 m=(p.xy-vec2(foot.x+w.x,w.y))/w.z;m.x*=1.+.45*abs(w.x)/.15;
        float r=length(m),aa=fineness/w.z,warm=i==0?1.:max(weather.w,smoothstep(float(i)*3.-1.,float(i)*3.,weather.z));
        float pane=1.-smoothstep(.80-aa,.80+aa,r),bar=1.-smoothstep(.06,.06+aa,min(abs(m.x),abs(m.y)));
        vec3 light=mix(vec3(.10,.07,.16),mix(vec3(1.05,.40,.06),vec3(1.5,1.05,.46),smoothstep(.9,-.5,r+m.y*.5)),warm);
        light*=1.-.70*warm*guest(vec2(m.x*1.1+.55*sin(clock*.23+w.x*30.),m.y*.9+.95),.10);
        c=mix(c,c*.50,(1.-smoothstep(1.02,1.28,r))*.75);
        c=mix(c,vec3(.26,.10,.055)*(lux+.25)*(1.1-.5*m.y),1.-smoothstep(1.02-aa,1.02+aa,r));
        c=mix(c,mix(light,vec3(.20,.075,.045),bar),pane);
      }
    }
    c+=mix(vec3(.8,.34,.40),shine,.6)*edge*.20;

  }else if(tag==${DOOR}.){
    // c0 = across, how high, 1 on the inside. A blue petal with a window.
    vec2 m=(c0.rg-vec2(0.,.60))*vec2(.094,.196)/.0235;
    float r=length(m),aa=fwidth(r)*1.2,way=c0.r*5.5/(.35+.65*sqrt(max(0.,1.-c0.g*.95)));
    float fibre=texture2D(cloudy,vec2(way*.16,c0.g*.10)).b,vein=1.-smoothstep(.0,.36,abs(fract(way)-.5));
    vec3 silk=mix(vec3(.060,.045,.34),vec3(.20,.15,.70),.10+.55*fibre+.40*c0.r*c0.r)*(1.-.28*vein);
    if(c0.b>.5)c=silk*(lux*.5+vec3(.95,.42,.16)*(.5+.4*welcome));
    else{
      c=silk*(lux*1.25+.05)+vec3(.9,.30,.20)*fibre*(1.-vein)*.10*(1.+dark)+mix(vec3(.42,.36,.95),shine,.3)*edge*.35;
      vec3 light=mix(vec3(1.10,.42,.06),vec3(1.5,1.05,.46),smoothstep(.9,-.5,r+m.y*.5));
      light*=1.-.65*guest(vec2(m.x*1.1+.5*sin(clock*.31),m.y*.9+.95),.10);
      float bar=1.-smoothstep(.07,.07+aa,min(abs(m.x),abs(m.y)));
      c*=1.-.45*(1.-smoothstep(1.05,1.4,r));
      c=mix(c,vec3(.50,.40,.80)*(lux+.10)*(1.+.4*m.y),1.-smoothstep(1.08-aa,1.08+aa,r));
      c=mix(c,mix(light,vec3(.16,.10,.36),bar),1.-smoothstep(.82-aa,.82+aa,r));
    }

  }else if(tag==${HALL}.){
    // The bulb is made of coats, and the hall runs through them one by one.
    float deep=c0.r;vec2 h=vec2(p.x-foot.x,p.y);
    c=mix(vec3(.50,.110,.050),vec3(.98,.46,.13),smoothstep(.01,.19,deep));
    float coat=fract(deep/.034);
    c*=deep<.192?.62+.46*smoothstep(0.,.9,coat):1.;
    if(deep>.190){
      // At the back a small round door stands ajar, with the light behind it.
      float r=length((h-vec2(0.,.064))/vec2(.046,.056)),aa=fwidth(r);
      c*=.74+.26*smoothstep(1.7,1.,r);
      c=mix(c,vec3(.34,.085,.050),1.-smoothstep(1.20,1.20+aa,r));
      c=mix(c,mix(vec3(1.10,.52,.13),vec3(1.5,1.12,.52),smoothstep(1.,.1,r)),1.-smoothstep(1.,1.+aa,r));
    }
    c*=(.68+.34*welcome+.16*dark)*(.66+.34*smoothstep(-.012,.045,p.y));

  }else if(tag==${DECK}.){
    // One petal laid down as a gangway. c0 = top, rolled edge or belly, and
    // how far across. Veins run out to the room, the silk swells between them.
    float w=c0.g,below=step(1.5,c0.r),rolled=smoothstep(.15,.9,c0.r)*(1.-smoothstep(1.1,1.8,c0.r)),top=(1.-below)*smoothstep(.80,.97,n.y);
    float wander=texture2D(cloudy,vec2(w*.30,p.z*.75)).r-.5,way=w*(9.-1.5*smoothstep(-.1,.2,p.z))+wander*.45,cell=fract(way)-.5;
    float soft=clamp(fwidth(way)*1.3,0.,1.),fine=way*4.+.8*(texture2D(cloudy,vec2(w*.9,p.z*1.1)).g-.5),hair=abs(fract(fine)-.5);
    float vein=(1.-smoothstep(.0,.34,abs(cell)))*(1.-soft)+.34*soft,thread=(1.-smoothstep(.04,.30,hair))*(1.-clamp(fwidth(fine)*1.3,0.,1.));
    float fibre=texture2D(cloudy,vec2(w*1.15,p.z*.22)).b;
    n=normalize(n+vec3(sin(cell*6.2831853)*-.20*(1.-soft)+(fract(fine)-.5)*.16*(1.-clamp(fwidth(fine)*1.3,0.,1.)),0.,0.)*(1.-rolled*.6));
    facing=max(0.,dot(n,normalize(vec3(moon.x-.30,.72,.46))));
    vec3 dome=hearthLight.rgb*(.66+.34*normalAt.y*(inside?-1.:1.));
    lux=mix(dome+shine*facing*(.30+.70*detail.x)*(1.-.6*wet),lux,buried);
    vec3 silk=mix(vec3(.040,.034,.27),vec3(.120,.090,.50),.20+.80*fibre);
    silk=mix(silk,vec3(.22,.20,.74),smoothstep(.30,1.,abs(w))*.55+.35*rolled);
    // The dark stripe down the middle of every bluebell petal.
    silk*=1.-.38*exp(-w*w*22.)-.15*vein;
    silk+=vec3(.08,.08,.26)*thread*(.2+.3*abs(w));
    silk*=1.-.22*dark;
    c=silk*(lux*1.30+.04);
    if(below>.5)c=silk*(lux*.8+.10)+vec3(.16,.13,.62)*(.20+.30*fibre)*(1.-.6*vein)*(.7+.5*dark);
    // The thin rolled edge lets the light through.
    c+=mix(vec3(.34,.30,1.),shine,.35)*rolled*(.03+.08*facing);
    c+=reflected.rgb*pow(1.-abs(dot(n,d)),4.)*.38*(1.-below);
    // At night the veins carry a little light towards the edge.
    c+=vec3(.10,.22,.95)*thread*dark*.10*(.6+.4*sin(p.z*16.-clock*1.1))*(1.-below);
    // Pollen where everybody walks, as fine as dust.
    float lane=1.-smoothstep(.10,.50,abs(w+.30*wander)),dust=texture2D(cloudy,p.xz*19.).b;
    c=mix(c,vec3(.62,.46,.40)*(lux+.06),top*lane*smoothstep(.35,.75,dust)*.16);
    c+=mix(vec3(.95,.34,.14),vec3(1.,.46,.14),home)*(.16+.55*welcome+.26*dark)*reflected.a*(.65+.5*fibre)*(1.-.5*vein)*(1.-below);
    float guests=clamp(floor((foot.x-p.x-.093)/.076+.5),0.,2.);
    float feet=length(vec2(p.x-foot.x+.093+guests*.076,1.3*(p.z-foot.z+.097)));
    c*=mix(1.,.55+.45*smoothstep(.006,.034,feet),home);
    // Dew, away from the walking line.
    vec2 b=p.xz*40.,at=floor(b);float h=hash(at),size=.09+.24*fract(h*17.);
    vec2 o=(fract(b)-.5-.3*(vec2(fract(h*57.),fract(h*131.))-.5))/size;float r=length(o);
    float here=step(.84-.30*wet,h)*top*smoothstep(.085,.12,abs(p.x-foot.x))*(1.-smoothstep(1.,2.2,length(ray)))*(1.-smoothstep(.85,1.,r));
    c=mix(c,c*(.75+.85*smoothstep(-.8,.9,o.y))+vec3(.03,.04,.12)+shine*.95*(1.-smoothstep(.10,.30,length(o-vec2(-.3,-.34)))),here);
  }else if(tag==${SNAIL}.){
    float slick=pow(max(0.,dot(reflect(d,n),normalize(vec3(moon.x,.7,-.1)))),18.);
    vec3 skin=mix(vec3(.30,.20,.34),vec3(.72,.50,.50),smoothstep(.0,.07,c0.r));
    c=skin*(lux*1.05+.05)*(.72+.5*texture2D(cloudy,vec2(c0.g*3.,c0.b*1.3)).b)+shine*slick*.5+vec3(.7,.5,.7)*edge*.3;
  }else if(tag==${SHELL}.){
    // c0 = along the whorl, round the tube, how old. Lit from inside.
    float grain=texture2D(cloudy,p.xy*1.3+p.z*vec2(.9,1.1)).r;
    float stripe=smoothstep(.30,.62,sin(c0.g*6.2831853*3.+.8)*.5+.5+.3*(grain-.5)),growth=.5+.5*sin(c0.r*130.+3.*grain);
    vec3 horn=mix(vec3(1.,.62,.30),vec3(.42,.12,.16),stripe);
    horn=mix(horn,vec3(.50,.26,.56),c0.b*.7);
    c=horn*lux*(.86+.20*growth)+horn*vec3(1.1,.62,.30)*(.20+.55*dark)*(.7+.3*growth);
    c+=shine*pow(max(0.,dot(reflect(d,n),normalize(vec3(-.35,.72,.55)))),26.)*.55+vec3(.9,.6,.7)*edge*.25;

  }else if(tag==${SHINE}.){
    vec3 r=reflect(d,n);
    c=c0*(lux+.10)+vec3(1.,.97,.92)*pow(max(0.,dot(r,normalize(vec3(-.30,.70,.55)))),50.)*.9+shine*edge*.2;
  }else if(tag==${DRIFT}.){
    // A bright heart in a dim halo.
    vec3 tint=c0.b<1.?vec3(1.,.62,.13):vec3(.34,1.,.86);
    float r=length(c0.rg);
    c=tint*(1.15-.65*r)+(tint+.4)*smoothstep(.7,.1,r);
  }else if(tag==${CAP}.){
    // Little lamps of the burrow. c0 is their colour.
    // c0 = round the cap, how high, which colour. They glow from the gills.
    vec3 tint=c0.b<.99?vec3(.050,.62,.56):vec3(.16,.44,.88);
    float nap=texture2D(cloudy,p.xy*6.1+p.zz*4.7).b;
    float beat=.84+.16*sin(clock*1.1+p.x*5.+c0.b*9.),up=max(0.,c0.g),gill=smoothstep(.02,-.06,c0.g);
    vec3 top=tint*(.10+.16*n.y+.60*pow(1.-up,2.5))*(.75+.5*nap);
    vec3 glow=(tint*1.15+.05)*(.60+.40*sin(c0.r*6.2831853*22.))*(.55+.45*smoothstep(-1.,-.1,c0.g));
    c=mix(top*beat+tint*edge*.55,glow*beat,gill)*(.80+.45*dark);
  }else if(tag==${DRIP}.){
    c=reflected.rgb*.7+vec3(.5,.7,.9)*edge+shine*pow(facing,8.);
  }else c=c0*lux;
`;
export function hollowMaterial(uniforms,options={}){
  return surface(uniforms,options,closeFields,closeVertex,closeFragment,dew);
}
