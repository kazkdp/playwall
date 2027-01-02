import { DataTexture,DoubleSide,ShaderMaterial } from 'three';
import { toRay,wash } from './ocean-light.js';

export const COMB=1,WAX=2,HONEY=3,BARK=4,MOSS=5,LEAF=6,DECK=7,HALL=8,DOOR=9,PEARL=10,
  DRIFT=13,DROP=14,SWARM=15;

// One texel per room. Keep the old single-precision choices of filling
// and tenant. Even and odd rows are staggered, so a pair of columns uses
// just one texel. Each comb has its own 32 x 128 tile.
const pictures=new WeakMap();
const f=Math.fround,fract=x=>x-Math.floor(x);
function pick(x,y){
  const a=fract(f(x*f(.1031))),b=fract(f(y*f(.103))),c=fract(f(x*f(.0973)));
  const sum=f(f(f(a*f(b+f(33.33)))+f(b*f(c+f(33.33))))+f(c*f(a+f(33.33))));
  return fract(f(f(f(a+sum)+f(b+sum))*f(c+sum)));
}
export function* hiveMaps(cloudy){
  if(pictures.has(cloudy))return pictures.get(cloudy);
  const {data,width:n}=cloudy.image,mask=n-1;
  function sample(u,v){
    const x=fract(u)*n-.5,y=fract(v)*n-.5,i=Math.floor(x),j=Math.floor(y),s=x-i,t=y-j;
    const a=(i&mask)*4,b=((i+1)&mask)*4,p=(j&mask)*n*4,q=((j+1)&mask)*n*4;
    return ((data[p+a]*(1-s)+data[p+b]*s)*(1-t)+(data[q+a]*(1-s)+data[q+b]*s)*t)/255;
  }
  const rooms=new Uint8Array(320*1280*4);
  let start=performance.now();
  for(let seed=1;seed<=97;seed++){
    for(let y=-64;y<64;y++){
      let at=4*(seed%10*32+320*(Math.floor(seed/10)*128+y+64));
      for(let x=-32+(y&1);x<32;x+=2){
        const k=pick(x+seed*17,y+seed*17);
        const other=pick(f(f(f(y*f(1.7))+seed*5)+3),f(f(f(x*f(1.7))+seed*5)+3));
        const group=sample(x*.043+seed*.31,y*.043+seed*.31);
        rooms[at++]=Math.round(255*k);
        rooms[at++]=Math.round(255*other);
        rooms[at++]=Math.round(255*group);
        rooms[at++]=Math.round(255*fract(k*7));
      }
    }
    if(performance.now()-start>=2){yield;start=performance.now()}
  }
  yield;
  const stars=new Uint8Array(128*128*4);
  for(let i=0;i<128*128;i++){
    const k=fract(52.98*fract((i%128-64)*.06711+(Math.floor(i/128)-64)*.00584));
    stars[4*i]=255*fract(k*47);stars[4*i+1]=255*fract(k*91);
    stars[4*i+2]=255*k;stars[4*i+3]=255*fract(k*313)**4;
  }
  const maps={rooms:{value:new DataTexture(rooms,320,1280)},stars:{value:new DataTexture(stars,128,128)}};
  for(const {value} of Object.values(maps)){value.userData.shared=true;value.needsUpdate=true}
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
  uniform sampler2D cloudy;
  uniform vec4 sunPath,weather;
  uniform vec3 foot;
  varying highp vec3 ray;
`;
const tone=`
  vec3 sunDir(){return normalize(vec3(sunPath.x,sunPath.y,-1.));}
  // The colour of far air. Distant trees and combs melt into exactly this.
  vec3 airTone(vec3 d){
    float dark=sunPath.w,gold=sunPath.z,glow=max(0.,dot(d,sunDir()));
    vec3 zenith=mix(mix(vec3(.030,.190,.290),vec3(.075,.105,.240),gold),vec3(.006,.013,.052),dark);
    vec3 middle=mix(mix(vec3(.070,.270,.275),vec3(.330,.165,.130),gold),vec3(.022,.050,.120),dark);
    vec3 rim=mix(mix(vec3(.600,.440,.150),vec3(.800,.320,.070),gold),vec3(.110,.095,.140),dark);
    vec3 low=mix(mix(vec3(.045,.185,.195),vec3(.200,.105,.140),gold),vec3(.014,.030,.066),dark);
    vec3 c=mix(middle,zenith,smoothstep(.12,.85,d.y));
    c=mix(c,rim,exp(-abs(d.y-.02)*(d.y>.02?4.2:5.))*(.28+.72*pow(glow,2.5)));
    c=mix(c,low,smoothstep(.02,-.62,d.y));
    c+=mix(vec3(1.,.62,.20),vec3(.10,.16,.34),dark)*(.20*pow(glow,7.)+.34*pow(glow,42.));
    return mix(c,vec3(.235,.300,.290)*(1.-.5*dark)*(.75+.5*smoothstep(-.3,.6,d.y)),weather.x*.72);
  }
`;
const air=tone+`
  // Long fingers of light fan out from the sun and turn very slowly.
  float shafts(vec3 d){
    vec2 s=d.xy/max(.12,-d.z)-sunPath.xy;
    float far=length(s);vec2 w=s/max(.001,far);
    float a=texture2D(cloudy,w*.31+vec2(.0011,.0007)*clock).r,b=texture2D(cloudy,w*.83-vec2(.0016,.0009)*clock).g;
    return smoothstep(.42,.80,a*.62+b*.44)*exp(-far*.85)*smoothstep(.0,.16,far)*(1.-.92*sunPath.w)*(1.-.9*weather.x);
  }
  // A rolling sea of mist, far below the boughs. Trunks sink into the same one.
  vec3 misted(vec3 d,vec3 c,vec3 eyeAt){
    float dark=sunPath.w;
    vec2 p=eyeAt.xz+d.xz*(4.6+eyeAt.y)/max(.03,-d.y+.05);
    float near=1./(1.+.0030*dot(p,p));
    float a=texture2D(cloudy,p*vec2(.046,.034)+vec2(.0016,.0007)*clock).r,b=texture2D(cloudy,p*vec2(.120,.085)+.16*a-vec2(.0031,.0010)*clock).g;
    float billow=a*.62+b*.40;
    vec3 crest=mix(mix(vec3(.34,.44,.38),vec3(.62,.31,.18),sunPath.z),vec3(.060,.090,.160),dark);
    vec3 mist=mix(airTone(vec3(d.x,-.5,d.z)),crest,smoothstep(.30,.84,billow));
    return mix(c,mist,near*smoothstep(-.02,-.14,d.y)*(1.-.5*weather.x));
  }
  vec3 shaftTone(){return mix(vec3(.42,.38,.20),vec3(.72,.34,.10),sunPath.z);}
`;

const skyFields=`
  varying mediump vec4 skyLight,cloudLight,shade,beam;
`;
export function hiveSky(uniforms,test){
  return new ShaderMaterial({...test,uniforms,side:DoubleSide,depthWrite:false,
    vertexShader:head+skyFields+air+`
      void main(){
        vec3 p=position,eyeAt;
        ${toRay}
        vec3 d=normalize(ray),base=airTone(d);
        float dark=sunPath.w,glow=max(0.,dot(d,sunDir()));
        skyLight=vec4(base,0.);
        shade=cloudLight=vec4(0.);
        if(d.y<-.02)skyLight.rgb=misted(d,base,eyeAt);
        if(d.y>-.09){
          vec2 uv=d.xy/(1.15-d.z);
          float big=texture2D(cloudy,uv*vec2(.95,1.25)+vec2(.0016*clock,0.)+.13).r;
          float h=(d.y-.16)*5.;
          skyLight.a=big;
          shade=vec4(mix(base*.78,airTone(vec3(d.x,.02,d.z)),.35),.10*exp(-h*h));
          cloudLight=vec4(mix(mix(vec3(.66,.68,.56),vec3(.88,.46,.25),sunPath.z),vec3(.10,.13,.23),dark),pow(glow,12.)*.7);
        }
        beam=vec4(shaftTone()*shafts(d)*.62,smoothstep(-.02,.12,d.y));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_Position.z=gl_Position.w*.99999;
      }`,
    fragmentShader:head+skyFields+`
      uniform sampler2D stars;
      void main(){
        vec3 d=normalize(ray);
        float dark=sunPath.w,clear=1.-.9*weather.x;
        float glow=dot(d,normalize(vec3(sunPath.xy,-1.)));
        mediump vec3 c=skyLight.rgb+vec3(1.5,1.05,.48)*smoothstep(.9972,.9984,glow)*clear*(1.-dark);
        vec2 uv=d.xy/(1.15-d.z),grid=uv*70.;
        float aa=clamp(fwidth(grid.x),.05,.4);
        if(dark>.25&&d.y>0.){
          vec4 star=texelFetch(stars,ivec2(floor(grid))+64,0);
          float k=star.b;
          vec2 spot=fract(grid)-.5-.6*(star.rg-.5);
          c+=mix(vec3(1.,.90,.70),vec3(.70,.85,1.),fract(k*29.))*step(.72,k)*(1.-smoothstep(0.,aa*1.3,length(spot)))*(.06/aa)
            *(.4+1.6*star.a)*smoothstep(.02,.3,d.y)*smoothstep(.25,.9,dark)*clear*(.72+.28*sin(clock*1.5+k*120.));
        }
        if(d.y>-.02){
          vec2 q=vec2(uv.x*.95+.0016*clock,uv.y*1.25);
          float puff=texture2D(cloudy,q*2.7+.1*skyLight.a-vec2(.0011*clock,0.)).g;
          float body=skyLight.a*.60+puff*.34+.07;
          float thick=smoothstep(.56,.86,body);
          mediump vec3 cloud=mix(cloudLight.rgb,shade.rgb,smoothstep(.1,.9,thick*.9+.35*(puff-.5)));
          cloud+=mix(vec3(1.,.62,.2),vec3(.1,.14,.2),dark)*cloudLight.a*(1.-thick);
          c=mix(c,cloud,smoothstep(.54,.68,body+shade.a)*beam.a*clear*.86);
        }
        c+=beam.rgb;
        ${wash}
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`});
}

const motion=`
  float tag0=floor(part+.5),seed0=fract(part+.5);
  if(tag0==${LEAF}.){
    // Each leaf swings from its stalk, the tip most of all.
    float s=pigment.b*40.,k=pigment.g;
    p.x+=k*k*(.010+.045*wind)*sin(clock*1.1+s);
    p.z+=k*k*(.014+.050*wind)*sin(clock*.83+s*1.7);
  }else if(tag0==${DRIFT}.){
    float s=seed0*83.,u=fract(clock*(.016+.0006*fract(s*7.))+s*.13);
    p.x+=-.5+1.2*u+.10*sin(clock*.5+s)+wind*.25*u;
    p.y+=.16*sin(clock*.37+s*2.)+.06*sin(clock*.9+s);
    p.z+=.12*cos(clock*.31+s);
    if(u<.04||u>.94)p.y-=40.;
  }else if(tag0==${DROP}.){
    // A slow drop swells, lets go and falls into the mist.
    float u=fract(clock*.11+seed0*7.),fall=max(0.,u-.55)/.45;
    p.y-=.035*smoothstep(0.,.5,u)+3.2*fall*fall;
  }else if(tag0==${SWARM}.){
    float s=seed0*97.,a=clock*(.35+.3*fract(s))+s;
    p.x+=(.5+.5*fract(s*3.))*sin(a)+.05*sin(clock*3.1+s*5.);
    p.y+=.28*sin(a*.7+s)+.04*sin(clock*4.3+s);
    p.z+=.45*cos(a*.9);
  }
  if(tag0>=${DRIFT}.)local=p;
`;
const cells=`
  // Flat floors and flat ceilings: hexagons one unit from middle to wall.
  vec4 hexagon(vec2 p){
    const vec2 s=vec2(3.4641016,2.);
    vec2 a=mod(p,s)-s*.5,b=mod(p-s*.5,s)-s*.5;
    vec2 g=dot(a,a)<dot(b,b)?a:b;
    return vec4(g,floor((p-g)/vec2(1.7320508,1.)+.5));
  }
  float hexEdge(vec2 q){q=abs(q);return max(q.y,dot(q,vec2(.8660254,.5)));}
  // How far along the slope w a ray inside a cell goes before its wall.
  float wallAt(vec2 q,vec2 w,float R,out float floorward){
    float a=w.y,b=dot(w,vec2(.8660254,.5)),e=dot(w,vec2(.8660254,-.5));
    float ta=(R-sign(a)*q.y)/max(1e-3,abs(a));
    float tb=(R-sign(b)*dot(q,vec2(.8660254,.5)))/max(1e-3,abs(b));
    float te=(R-sign(e)*dot(q,vec2(.8660254,-.5)))/max(1e-3,abs(e));
    float t=min(ta,min(tb,te));
    floorward=t==ta?-sign(a):t==tb?-.5*sign(b):.5*sign(e);
    return t;
  }
  // How many of the windows are lit: a few by day, all of them at night.
  float awake(){return clamp(.24+.62*sunPath.w+.20*sunPath.z+.022*weather.z+.15*weather.w,0.,1.);}
`;

// Flat combs carry their own axes. Only the curved entrance needs the
// interpolated normal for its cell coordinates. Keep the lighting in
// object space, including when one of the banks is mirrored.
const fields=`
  uniform sampler2D rooms;
  varying highp vec3 pigment,local;
  varying highp float id;
  varying mediump vec3 norm,low;
  varying mediump vec4 frontLit,backLit,light,accent,mist;
  varying mediump vec4 haze;
  varying highp vec4 pattern;
`;
const light=`
  vec3 d=normalize(ray),sun=sunDir();
  float dark=sunPath.w,gold=sunPath.z,away=max(0.,-local.z);
  float facing=dot(n,normalize(vec3(sun.x-.25,.66,.40)));
  vec3 dome=mix(mix(vec3(.40,.50,.48),vec3(.46,.36,.38),gold),vec3(.075,.105,.220),dark);
  low=mix(mix(vec3(.84,.70,.44),vec3(.94,.46,.19),gold),vec3(.10,.15,.30),dark)*(1.-.65*weather.x);
  float pool=smoothstep(.36,.66,texture2D(cloudy,local.xy*.34+local.z*vec2(.21,-.17)+.0035*clock).g);
  vec3 key=low*(.35+.75*pool);
  float through=0.;
  if(tag0==${LEAF}.||tag0==${BARK}.||tag0==${MOSS}.)through=dot(-n,normalize(vec3(sun.x,.25,-1.)));
  frontLit=vec4(dome*(.64+.36*n.y)+key*max(0.,facing),max(0.,through));
  backLit=vec4(dome*(.64-.36*n.y)+key*max(0.,-facing),max(0.,-through));
  float edge=1.-abs(dot(n,d));
  light=vec4(pool,edge*edge*edge,facing,0.);
  accent=vec4(0.);
  pattern=vec4(local.xy*1.3+local.z*vec2(.9,1.1),local.xy*6.1+local.zz*4.7);
  if(tag0==${COMB}.){
    float turn=seed0>.6?0.:pigment.b;
    vec2 along=vec2(cos(turn),-sin(turn));
    pattern.zw=seed0>.6?pigment.rb/.0285:vec2(dot(local.xz,along),local.y)/pigment.r;
    float fall=fract(pigment.g),shelter=.34+.66*smoothstep(.0,.40,fall);
    frontLit.rgb*=shelter;backLit.rgb*=shelter;
    light.a=(.05+.62*pool*pool+.16*fall)*(1.-.90*dark)*(1.-.62*weather.x)*(.35+.65*shelter);
    accent=vec4(along,dot(n,normalize(vec3(sun.x-.45,.45,.62))),dot(n.xz,vec2(along.y,-along.x)));
  }else if(tag0==${HONEY}.||tag0==${DROP}.){
    vec3 r=reflect(d,n);
    accent.rgb=airTone(normalize(vec3(r.x,abs(r.y)+.1,-abs(r.z))));
    accent.a=pow(max(0.,dot(r,normalize(vec3(sun.x,.55,-.35)))),14.)*.35;
    light.a=dot(normalize(n.xz+1e-4),normalize(vec2(-.5,.87)));
  }else if(tag0==${BARK}.){
    light.a=texture2D(cloudy,pattern.xy).r;
  }else if(tag0==${LEAF}.){
    accent.rgb=airTone(normalize(vec3(d.x,.5,d.z)))*light.y*.28;
  }else if(tag0==${PEARL}.){
    vec3 r=reflect(d,n);
    accent.rgb=airTone(normalize(vec3(r.x,abs(r.y)+.1,-1.)))*light.y*.5;
  }else if(tag0==${DECK}.){
    accent.rgb=dome;
    vec2 door=vec2(local.x-foot.x,(local.z-mix(-.68,-.07,home))*.75);
    accent.a=exp(-dot(door,door)*26.);
  }else if(tag0==${WAX}.||tag0==${DOOR}.){
    vec3 door=local-vec3(foot.x,.10,mix(-.72,-.07,home));
    accent.a=exp(-dot(door,door)*55.);
  }
  mist=haze=vec4(0.);
  if(local.z<0.){
    float reach=max(0.,length(local*vec3(.7,.5,1.))-.75);
    if(reach>0.){
      float sink=0.;
      if(local.y<-.65&&away>.9){
        float grain=texture2D(cloudy,pattern.xy).r;
        sink=smoothstep(-.9,-4.4,local.y+.5*(grain-.5))*smoothstep(.9,3.2,away);
      }
      float f=max(1.-exp(-reach*(.090+.060*weather.y+.11*weather.x)),sink);
      vec3 far=airTone(normalize(vec3(d.x,max(d.y,-.55),d.z)));
      if(sink>.01)far=mix(far,misted(d,far,eyeAt),sink);
      mist=vec4(far,f);
      haze.a=.42*(1.-sink);
    }
    if(away>.9)haze.rgb=shaftTone()*shafts(d)*.72*smoothstep(.9,5.,away);
  }
`;
function surface(uniforms,options,body,extra=''){
  return new ShaderMaterial({uniforms,vertexColors:true,side:DoubleSide,...options,
    vertexShader:head+fields+air+`
      attribute float part;
      void main(){
        vec3 p=position,n=normal,eyeAt;
        local=p;norm=n;pigment=color;id=part;
        ${motion}
        ${toRay}
        ${light}
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:head+fields+cells+extra+`
      void main(){
        bool inside=!gl_FrontFacing;
        mediump vec4 litFace=inside?backLit:frontLit;
        mediump vec3 lux=litFace.rgb;
        float tag=floor(id+.5),part=fract(id+.5),dark=sunPath.w,gold=sunPath.z;
        float edge=light.y,pool=light.x,through=litFace.a,self=0.;
        vec3 p=local,d=normalize(ray),n=normalize(inside?-norm:norm),c0=pigment;
        vec3 sun=normalize(vec3(sunPath.xy,-1.));
        mediump vec3 c;
        ${body}
        c=mix(c,mist.rgb,mist.a*(1.-haze.a*self))+haze.rgb;
        ${wash}
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`});
}

const comb=`
  if(tag==${COMB}.){
    bool round0=part>.6;
    float size=round0?.0285:c0.r,fall=fract(c0.g);
    vec2 q=pattern.zw;
    float px=max(fwidth(q.x),fwidth(q.y)),blur=smoothstep(.34,1.05,px);
    vec4 h=hexagon(q);
    // Wrap the outer rows inside this comb, never into a neighbouring tile.
    int seed=int(floor(c0.g));
    ivec2 at=ivec2(seed%10*32,seed/10*128)+(ivec2(floor(h.z*.5)+16.,h.w+64.) & ivec2(31,127));
    vec4 room=texelFetch(rooms,at,0);
    vec3 grainMap=texture2D(cloudy,pattern.xy).rgb;
    float grain=grainMap.r,nap=grainMap.b,pick=room.r;
    float glass=light.a*(.72+.9*grain*grain);
    vec3 wax=mix(vec3(.300,.135,.045),vec3(.700,.290,.058),smoothstep(.05,.7,fall+.5*(grain-.5)));
    vec3 honeyed=mix(vec3(.92,.48,.060),vec3(1.00,.40,.036),gold);
    float e=hexEdge(h.xy),soft=px*.9+.015;
    float lit=step(room.g,awake()*(.12+.42*smoothstep(.34,.66,room.b)))*step(.024,size);
    float walls=smoothstep(.80-soft,.80+soft,e);
    vec3 rimWax=wax*(lux*.72+.07)+honeyed*glass*.30;
    rimWax*=.84+.26*smoothstep(.99,.84,e)+.18*(nap-.5);
    vec3 cell;
`;
// The nearest boughs and the doorway have real wells. Across the gap
// between trees the same chart supplies flat, lit cells. No camera LOD.
const wells=`
    vec3 along=vec3(accent.x,0.,accent.y),inward=vec3(accent.y,0.,-accent.x);
    vec3 upward=vec3(0.,1.,0.);
    if(round0){inward=-n;along=normalize(cross(vec3(0.,1.,-.35),n));upward=cross(n,along);}
    vec2 w=vec2(dot(d,along),dot(d,upward))/max(.16,dot(d,inward));
    if(lit>.5){
      // Somebody's home. A golden room with its own floor and back wall.
      float side,deep=1.7+.8*pick,t=wallAt(h.xy,w,.84,side),hit=min(t,deep);
      vec2 r=h.xy+w*hit;
      float lampAt=length(vec3(r-vec2(.0,.34),(hit-deep*.72)*.8));
      vec3 glowing=mix(vec3(.98,.34,.040),vec3(1.05,.50,.105),pick);
      cell=glowing*(.52+1.25/(1.+lampAt*(1.15+lampAt*(.57+lampAt*.51))))*(t<deep?.66+.26*side:1.);
      // A shelf-high shadow of whoever lives here, bobbing by the lamp.
      if(pick>.42&&px<.16){
        vec2 m=h.xy+w*deep*.66;
        if(t>deep*.66){
          m.x-=.34*sin(clock*.23+pick*40.);m.y+=.83-.035*abs(sin(clock*1.9+pick*9.));
          float stem=max(abs(m.x)-.135-.05*smoothstep(.3,.0,m.y),abs(m.y-.27)-.27);
          vec2 k=vec2(m.x/.37,(m.y-.50)/.34);
          float cap=max(length(k)-1.,-.12-k.y);
          float body=1.-smoothstep(0.,px*1.5+.02,min(stem,cap*.34));
          cell=mix(cell,cap<stem*3.?vec3(.42,.060,.020):vec3(.36,.15,.05),body*.90);
        }
      }
      cell*=.86+.06*dark+.18*welcome;
      self=1.;
    }else if(pick<.46){
      // Sealed with a pillow of pale wax.
      vec2 slope=h.xy*smoothstep(.2,.85,e);
      float round=clamp(.62+.5*dot(slope,normalize(vec2(sun.x-.3,.9))),0.,1.2);
      cell=mix(vec3(.96,.445,.110),vec3(.76,.300,.058),nap)*(lux*.80*round+.03)+honeyed*glass*.42*(.7+.3*round);
    }else{
      // Brim full. Look down into the amber, darker where it is deeper.
      float side,brim=.10+.34*room.a,t=wallAt(h.xy,w,.84,side);
      if(t<brim){
        cell=wax*(lux*.44+.03)*(.62+.38*side)+honeyed*glass*.36;
      }else{
        vec2 r=h.xy+w*brim;float re=hexEdge(r);
        float depth=(.55+.6*fract(pick*13.))*(1.-.35*re*re);
        vec2 bend=r*.34*smoothstep(.25,.84,re);
        float bed=grainMap.g;
        cell=honeyed*(.13+1.12*glass)*(1./(1.+depth*(vec3(.20,.62,1.1)+depth*vec3(.022,.24,.86))))*(.66+.75*bed);
        cell+=honeyed*lux*.16;
        // The sky rides on the meniscus, and one bright window of light.
        vec3 up=normalize(vec3(bend*.9,1.));
        float shine=pow(1.-max(0.,dot(up,normalize(vec3(-w,1.)))),2.);
        cell+=mix(vec3(.055,.19,.25),vec3(.016,.032,.088),dark)*(.05+.45*shine);
        vec2 s=r-vec2(-.34,.36)+w*.07;
        cell+=vec3(1.,.93,.74)*(1.-smoothstep(.06,.17+px,length(s*vec2(.75,1.5))))*(.26-.12*dark);
      }
    }

`;
const distant=`
    if(lit>.5){
      cell=mix(vec3(.98,.34,.040),vec3(1.05,.50,.105),pick)*(.86+.06*dark+.18*welcome)*(.85-.26*h.y);
      self=1.;
    }else if(pick<.46){
      float up=.62+.5*h.y*smoothstep(.2,.85,e);
      cell=mix(vec3(.96,.445,.110),vec3(.76,.300,.058),nap)*(lux*.80*up+.03)+honeyed*glass*.42*(.7+.3*up);
    }else{
      cell=honeyed*((.13+1.12*glass)*vec3(.86,.64,.47)*(.66+.75*grainMap.g)+lux*.16)+.012;
    }
`;
const rim=`
    vec3 average=honeyed*glass*.56+wax*lux*.34+vec3(1.,.48,.10)*awake()*.16*(.25+dark);
    c=mix(mix(cell,rimWax,walls),average*(.86+.4*(grain-.5)),blur);
    self*=1.-walls;
    // The rolled edge is smooth, the cells only open to the front.
    float rolled=round0?1.-smoothstep(.10,.34,abs(dot(n,d))):1.-smoothstep(.34,.62,abs(accent.w));
    c=mix(c,wax*(lux*.66+.05)+honeyed*glass*.55,rolled);self*=1.-rolled;
    // At night the homes light the wax round them.
    c+=vec3(.95,.30,.035)*(.03+.15*dark)*awake()*(.15+1.1*grain*grain)*(1.-.4*blur)*(1.-self*.7);
    c+=low*edge*.10;
    // One side turns from the sun, so a great comb looks round.
    c*=mix(.50,1.,max(smoothstep(-.35,.72,inside?-accent.z:accent.z),self*.8));
    if(p.z>.001)c*=.60;
`;

const honey=`
  }else if(tag==${HONEY}.||tag==${DROP}.){
    // c0 = thickness across, distance along the flow, how fast it runs.
    float thick=c0.r,run=c0.g,speed=c0.b;
    float slide=run-clock*.045*speed;
    float fold=texture2D(cloudy,vec2(thick*.35+p.x*2.1,slide*.11)).r,silk=texture2D(cloudy,vec2(p.x*2.6+.5*fold,slide*.23)).g;
    vec3 m=normalize(n+vec3((fold-.5)*.9+(silk-.5)*.16,(fold-.5)*.5,0.)*(.25+.45*min(1.,speed)));
    float body=clamp(thick*.80+.55*(fold-.5)+.12*(silk-.5),0.,1.);
    vec3 glowIn=mix(vec3(1.10,.42,.030),vec3(.56,.135,.004),body);
    c=glowIn*(.10+(.24+.42*pool)*(1.-.86*dark)*(1.-.5*weather.x))+glowIn*lux*.22;
    c+=vec3(1.,.36,.05)*awake()*dark*.17*(1.-body*.8);
    vec3 r=reflect(d,m);
    c+=accent.rgb*(.07+.62*edge);
    c+=vec3(1.,.90,.66)*pow(max(0.,dot(r,normalize(vec3(-.30,.62,.62)))),36.)*(.60-.30*dark);
    c+=low*accent.a;
    // Long wet lights run down every rope.
    float line=max(0.,inside?-light.a:light.a);
    line*=line;line*=line;line*=line;line*=line;line*=line;
    c+=vec3(1.,.78,.36)*line*line*.38*(1.-.8*dark)*step(.3,speed);
    self=.55*step(.3,speed);
    if(p.z>-.03)c*=.66;
`;
const trees=`
  }else if(tag==${BARK}.||tag==${MOSS}.){
    float facing=max(0.,inside?-light.z:light.z);
    float grain,nap,fuzz;
    c=vec3(0.);
    if(tag==${BARK}.){
      float angle=atan(n.x,n.z);
      float furrow=texture2D(cloudy,vec2(angle*.55+p.x*.4,p.y*.13+p.z*.07)).r;
      vec3 plate=texture2D(cloudy,vec2(angle*1.7,p.y*.52+.2*furrow)).rgb;
      nap=plate.b;grain=light.a;
      float crack=smoothstep(.36,.62,furrow*.45+plate.g*.55+.12*(nap-.5));
      c=c0*(lux*.92+.03)*(.34+.90*crack)*(.84+.32*nap);
      c+=low*edge*(.16+.4*through)*(1.-.5*dark)*smoothstep(-.5,.3,n.y);
      c*=mix(.52,1.,smoothstep(-.75,.35,n.y));
      fuzz=clamp(smoothstep(.18,.62,n.y+.55*(grain-.5)+.20*(nap-.5))*c0.g*7.,0.,1.);
    }else{
      grain=texture2D(cloudy,pattern.xy).r;
      nap=texture2D(cloudy,pattern.zw).b;
      fuzz=1.;
    }
    vec3 green=mix(vec3(.050,.130,.022),vec3(.200,.290,.040),smoothstep(.15,.95,nap*.6+.45*grain));
    green=green*(lux*1.15+.05)*(.72+.45*nap)+vec3(.42,.52,.10)*edge*(.38+.4*facing)*(1.-.8*dark);
    c=mix(c,green,fuzz);
  }else if(tag==${LEAF}.){
    float grain=texture2D(cloudy,pattern.xy).r,nap=texture2D(cloudy,pattern.zw).b;
    // Across the blade, root to tip, and which leaf this is.
    float u=c0.r*2.-1.,t=c0.g,seed=c0.b,a=abs(u);
    float w=(t-a*.34)*9.,vein=abs(fract(w)-.5),sf=.01+min(.5,fwidth(w));
    float rib=max(1.-smoothstep(.03,.05+sf,vein),1.-smoothstep(.02,.05,a));
    rib*=1.-.6*smoothstep(.15,.6,sf);
    vec3 young=mix(vec3(.130,.300,.060),vec3(.420,.400,.055),fract(seed*7.)),old=mix(vec3(.065,.200,.075),vec3(.62,.24,.030),step(.80,fract(seed*3.)));
    vec3 blade=mix(old,young,smoothstep(.2,.8,grain+.3*(seed-.5)));
    c=blade*lux*(.84+.3*nap)*(1.-.25*rib);
    // With the sun behind them they burn green and gold.
    c+=mix(blade*vec3(2.3,2.2,1.1),vec3(.9,.42,.06),.25*gold)*(.22+.85*through)*(.35+.75*pool)*(1.-.55*rib)*(1.-.88*dark)*(1.-.6*weather.x);
    c+=accent.rgb;
    c*=.84;
  }else if(tag==${DRIFT}.){
    c=c0*mix(1.15,1.7,dark)*(.75+.25*sin(clock*1.7+part*90.));self=.6;
  }else if(tag==${SWARM}.){
    c=mix(c0*(lux+.25),vec3(1.3,.72,.20),dark)*(.8+.2*sin(clock*9.+part*70.));self=.5*dark;
  }else c=c0*lux;
`;
export function hiveCanopy(uniforms,options={}){
  return surface(uniforms,options,comb+distant+rim+honey+trees);
}

const close=`
  }else if(tag==${WAX}.||tag==${DOOR}.){
    float nap=texture2D(cloudy,pattern.zw).b;
    float glass=(.35+.55*pool)*(1.-.9*dark)*(1.-.6*weather.x);
    c=c0*(lux*.78+.05)*(.86+.28*nap)+vec3(1.,.42,.05)*glass*.20;
    c+=vec3(1.,.44,.10)*edge*(.10+.25*welcome);
    if(tag==${DOOR}.){
      float thin=c0.b;
      // Seven capped cells in a wax ring, each a small pillow.
      vec2 q=c0.rg*3.1;vec4 h=hexagon(q);
      float e=hexEdge(h.xy),in0=smoothstep(.17,.25,thin),pick=hash(h.zw+3.);
      float seam=smoothstep(.72,.98,e)*in0;
      float lean=dot(h.xy*smoothstep(.25,.9,e),normalize(vec2(sun.x-.3,.9)))*in0;
      c0=mix(vec3(.80,.40,.095),mix(vec3(.90,.52,.16),vec3(.76,.36,.075),pick),in0);
      c=c0*(lux*(.66+.34*lean)+.04)*(.86+.28*nap)*(1.-.42*seam);
      thin=in0*(.35+.65*pick)*(1.-.8*seam)*(.45+.9*thin);
      // The cap is thin: the hall shows through as a soft lantern.
      c+=vec3(1.,.42,.06)*(.16+.4*welcome+.36*dark)*(.35+.9*thin);
    }
    c+=vec3(1.,.38,.06)*accent.a*(.22+.6*welcome+.35*dark);
  }else if(tag==${PEARL}.){
    // Each arrival wakes more of the string, the festival all of it.
    float on=max(step(fract(c0.r*24.*.618+.1),.12+weather.z/12.),weather.w);
    vec3 r=reflect(d,n);
    c=mix(vec3(.70,.20,.010),vec3(1.10,.46,.045),smoothstep(.5,-.9,dot(n,normalize(vec3(-.2,.8,.3)))))*(lux*.55+.16);
    c+=vec3(1.,.36,.03)*on*(.30+.35*dark+.3*welcome)*(.55+.45*abs(dot(n,d)));
    c+=vec3(1.,.92,.72)*pow(max(0.,dot(r,normalize(vec3(-.30,.62,.62)))),30.)*.75+accent.rgb;
    self=.4*on;
`;
const passage=`
  }else if(tag==${DECK}.){
    vec3 dome=accent.rgb*(.64+.36*n.y);
    float grain=texture2D(cloudy,pattern.xy).r,nap=texture2D(cloudy,pattern.zw).b;
    // c0 = top, rim or belly, and how far across.
    const float size=.0172;
    float rimward=smoothstep(.15,.85,c0.r)*(1.-smoothstep(1.15,1.85,c0.r)),below=step(1.5,c0.r);
    vec2 q=(p.xz-vec2(foot.x-.114,0.))/size;
    vec4 h=hexagon(q);
    float e=hexEdge(h.xy),px=max(fwidth(q.x),fwidth(q.y)),soft=px*.9+.02,blur=smoothstep(.45,1.3,px);
    float pick=hash(h.zw+7.),walls=smoothstep(.80-soft,.80+soft,e);
    vec2 w=d.xz/(abs(d.y)+.12);
    float glass=(.20+.50*pool)*(1.-.88*dark)*(1.-.6*weather.x);
    vec3 honeyed=mix(vec3(.95,.46,.055),vec3(1.,.38,.034),gold),rimWax=mix(vec3(.66,.28,.058),vec3(.82,.42,.105),nap);
    // Where feet pass every cell is capped and polished pale.
    float across=(h.z*1.7320508*size)/.246,lane=1.-smoothstep(.34,.80,abs(across)+.34*(pick-.5));
    vec3 cell;
    if(below>.5){
      // Empty brood cells, one behind the other into the dark.
      float side,t=wallAt(h.xy,w,.84,side),deep=1.3+1.6*pick;
      cell=rimWax*(dome*.30+low*.06+.03)*(.55+.45*side)*exp(-min(t,deep)*.8)+honeyed*(.03+.34*glass+.16*dark*awake())*pick*pick;
      c=mix(cell,rimWax*(dome*.85+low*.20+.05)+honeyed*glass*.14,walls);
      c=mix(c,rimWax*(dome*.4+.04)+honeyed*glass*.1,blur);
    }else{
      vec2 tilt=h.xy*smoothstep(.25,.86,e)*(1.-blur);
      vec3 m=normalize(n+vec3(tilt.x,0.,tilt.y)*.55);
      float lit=max(0.,dot(m,normalize(vec3(sun.x-.25,.66,.40))));
      vec3 cap=mix(mix(vec3(.56,.225,.048),vec3(.70,.32,.080),pick),vec3(.74,.41,.140),lane*.6)*(.88+.24*nap);
      cell=cap*(dome*.72+low*lit*(.35+.62*pool)+.03)+honeyed*glass*.10;
      if(pick>.30+.9*lane){
        // Brim full: an amber well with the sky lying on it.
        float side,brim=.16+.3*fract(pick*7.),t=wallAt(h.xy,w,.84,side);
        vec2 r=h.xy+w*min(t,brim);
        float bed=texture2D(cloudy,h.zw*.37+r*.16+w*.2).r;
        vec3 well=honeyed*(.16+.85*glass+.25*lux)*exp(-(.5+.7*fract(pick*13.))*vec3(.20,.66,1.2))*(.62+.8*bed);
        vec2 s=r-vec2(-.30,.30)+w*.1;
        well+=vec3(1.,.93,.74)*(1.-smoothstep(.05,.18+px,length(s*vec2(.8,1.5))))*(.34-.14*dark);
        well+=airTone(normalize(vec3(d.x,.5,d.z)))*(.05+.35*pow(1.-abs(d.y),4.));
        cell=mix(t<brim?rimWax*(lux*.5+.03)*(.6+.4*side):well,cell,blur*.5);
      }
      vec3 ridge=mix(vec3(.62,.285,.070),vec3(.56,.27,.080),lane)*(lux*.62+.04);
      c=mix(cell,ridge,walls*(1.-blur)*(.95-.45*lane));
      // Settled pollen along the trodden middle, very fine.
      float dust=texture2D(cloudy,p.xz*23.).b*texture2D(cloudy,p.xz*7.).g;
      c+=vec3(.24,.15,.04)*lux*lane*smoothstep(.22,.50,dust)*.55;
      // The rim is rolled wax that lets the light through.
      vec3 roll=rimWax*(lux*.80+.05)+honeyed*(glass*.34+.05)+vec3(1.,.85,.55)*pow(max(0.,dot(reflect(d,n),normalize(vec3(-.30,.62,.62)))),22.)*.30*(1.-.5*dark);
      c=mix(c,roll,rimward);
      c*=mix(1.,.72,smoothstep(.55,1.,c0.g)*(1.-rimward));
    }
    c+=vec3(.95,.32,.035)*.13*dark*awake()*(.4+grain);
    c+=airTone(normalize(vec3(d.x,.35,d.z)))*pow(1.-abs(dot(n,d)),4.)*.30;
    c+=(vec3(1.,.40,.07)*.30+c*1.5)*(.22+.55*welcome+.34*dark)*accent.a;
    float guest=clamp(floor((foot.x-p.x-.093)/.076+.5),0.,2.);
    float feet=length(vec2(p.x-foot.x+.093+guest*.076,1.3*(p.z-foot.z+.097)));
    c*=mix(1.,.55+.45*smoothstep(.006,.034,feet),home);
  }else if(tag==${HALL}.){
    // c0 = depth, which way round, back wall. A round room lined with lamplit
    // cells. Another door stands open at the far end.
    float deep=smoothstep(.0,.20,c0.r),back=smoothstep(.80,.98,c0.b);
    vec2 h=vec2(p.x-foot.x,p.y-.085);
    vec2 q=mix(vec2(c0.g*.8660254,c0.r/.0115),h/.0135,step(.5,back));
    vec4 k=hexagon(q);float e=hexEdge(k.xy),pick=hash(k.zw+2.),px=max(fwidth(q.x),fwidth(q.y));
    float seam=smoothstep(.70,.95,e)*(1.-smoothstep(.3,1.,px));
    float lamp=exp(-dot(h-vec2(0.,.045),h-vec2(0.,.045))*150.);
    c=mix(vec3(.34,.105,.014),vec3(.80,.345,.055),deep)*(.60+.55*pick);
    c+=vec3(.75,.40,.10)*lamp*deep*.75;
    c=mix(c,c*vec3(.46,.38,.30),seam);
    vec2 far=h-vec2(.004,-.026);
    float gate=max(abs(far.y)*1.05,dot(abs(far),vec2(.8660254,.5)))-.030,line=fwidth(h.x)+.0007;
    c=mix(c,vec3(.42,.15,.022),back*(1.-smoothstep(.0055-line,.0055+line,gate)));
    c=mix(c,vec3(1.10,.52,.105)*(1.-.35*smoothstep(.01,-.03,far.y)),back*(1.-smoothstep(-line,line,gate)));
    c*=(.66+.34*welcome+.22*dark)*(.72+.28*smoothstep(-.01,.06,p.y));
    self=.8;
  }else c=c0*lux;
`;
const detail=`
  float hash(vec2 p){
    vec3 v=fract(p.xyx*vec3(.1031,.103,.0973));
    v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);
  }
`;
export function hiveMaterial(uniforms,options={}){
  return surface(uniforms,options,comb+wells+rim+close+honey+passage,tone+detail);
}
