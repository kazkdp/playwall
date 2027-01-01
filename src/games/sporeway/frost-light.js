import { BackSide,DataTexture,DoubleSide,CustomBlending,ConstantAlphaFactor,OneMinusConstantAlphaFactor,GreaterDepth,LinearFilter,LinearMipmapLinearFilter,RepeatWrapping,ShaderMaterial } from 'three';
import { paint,random } from './craft.js';
import { toRay,wash } from './ocean-light.js';
import { CORE } from './garden.js';

// Light and every material of Frostlight Lake. The northern lights, the stars
// and everything frozen into the ice are worked out along the view ray. Ice is
// drawn as real ice: each facet bends the sky behind it and mirrors the sky in
// front, so it changes with every move of the head.
export const ICE=-.056,SLAB=.062;
export const SNOW=1,SPIRE=2,GLASS=3,FERN=4,DECK=6,HALL=7,DOOR=8,PEAK=9,WHALE=10,MARIMO=11,FLAKE=12,BUBBLE=13,CUT=14,BLOCK=15,TUNNEL=16;

// What is frozen into the lake, as one tileable picture: long cracks, a finer
// net of them, and bubbles caught on their way up.
// Made a few rows at a time, since it takes a tenth of a second.
export function* iceMap(){
  const n=256,rand=random(9173),data=new Uint8Array(n*n*4),{min,max,hypot,sin,PI}=Math;
  function* net(cells,thin,channel,gap){
    const seeds=Float32Array.from({length:cells*cells*3},rand);
    for(let k=0;k<n*n;k++){
      if(k%(n*10)===n*10-1)yield;
      const a=k%n/n*2*PI,b=Math.floor(k/n)/n*2*PI;
      const x=((k%n)/n+.018*sin(b*2+a)+.006*sin(a*5))*cells,y=(Math.floor(k/n)/n+.018*sin(a*3)+.006*sin(b*7+a))*cells;
      const X=Math.floor(x),Y=Math.floor(y);
      let best=9,bx=0,by=0,id=0;const near=[];
      for(let j=-1;j<2;j++)for(let i=-1;i<2;i++){
        const c=((Y+j+cells)%cells*cells+(X+i+cells)%cells)*3,dx=X+i+seeds[c]-x,dy=Y+j+seeds[c+1]-y,d=dx*dx+dy*dy;
        near.push([dx,dy,seeds[c+2]]);if(d<best){best=d;bx=dx;by=dy;id=seeds[c+2]}
      }
      let edge=9;
      for(const [dx,dy,s] of near){
        const len=hypot(dx-bx,dy-by);
        // Some neighbours never parted, so the cracks end and wander.
        if(len>1e-4&&(s*7+id*7)%1>gap)edge=min(edge,((dx+bx)*(dx-bx)+(dy+by)*(dy-by))/(2*len));
      }
      data[k*4+channel]=255*max(0,1-edge*thin)**1.5;
    }
  }
  yield* net(4,13,0,.18);yield* net(11,6,1,.45);
  for(let i=0;i<150;i++){
    const x=rand()*n,y=rand()*n,r=1.6+6*rand()**2.4;
    for(let j=-9;j<10;j++)for(let k=-9;k<10;k++){
      const at=(((Math.floor(y)+j+n)%n)*n+(Math.floor(x)+k+n)%n)*4+2,d=hypot(Math.floor(x)+k-x,Math.floor(y)+j-y)/r;
      data[at]=max(data[at],255*max(0,min(1,(1-d)*r))*(.45+.55*min(1,d*d)));
    }
  }
  for(let k=0;k<n*n;k++)data[k*4+3]=255*rand();
  const map=new DataTexture(data,n,n);
  map.wrapS=map.wrapT=RepeatWrapping;map.magFilter=LinearFilter;map.minFilter=LinearMipmapLinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;
  return map;
}

const head=`
  uniform float veil,wind,home,flare;
  uniform sampler2D cloudy,frozen;
  uniform vec3 foot;
  uniform vec4 whale;
  varying vec3 ray,eyeAt;
`;
const common=`
  precision highp float;
  uniform float clock,night,harvest,welcome;
  uniform vec4 sunPath,weather;
`;
const air=`
  vec3 sunDir(){return normalize(vec3(sunPath.x,sunPath.y,-1.));}
  float lights(){return smoothstep(.25,.85,sunPath.w)*(1.-.55*weather.x);}
  // The colour of far air. Distant peaks melt into exactly this.
  vec3 airTone(vec3 d){
    float dark=sunPath.w,up=max(d.y,0.),glow=max(0.,dot(d,sunDir()));
    dark=pow(dark,.65);
    vec3 zenith=mix(vec3(.045,.100,.250),vec3(.003,.006,.034),dark);
    vec3 middle=mix(vec3(.200,.240,.440),vec3(.004,.015,.050),dark);
    vec3 ember=mix(vec3(.62,.50,.62),vec3(1.10,.42,.27),sunPath.z);
    vec3 rim=mix(vec3(.300,.330,.520),ember,.22+.78*pow(glow,4.));
    rim=mix(rim,vec3(.003,.042,.088)+vec3(.50,.15,.14)*sunPath.z*pow(glow,6.),smoothstep(.1,.85,dark));
    vec3 c=mix(middle,zenith,smoothstep(.10,.75,up));
    c=mix(c,rim,exp(-up*6.));
    return c+vec3(.002,.030,.022)*lights()*exp(-up*3.);
  }
  // One curtain: a sharp hem that wanders, rays that fade upwards, green
  // below and violet where the air runs out. Each drifts on its own.
  vec3 curtain(vec2 uv,float k,float hem,float slope,float tall){
    float x=uv.x*(1.-.16*k)+.37*k;
    float lazy=x*4.1+k*2.3+clock*.021,fold=.5+.5*sin(lazy*1.7+1.3*sin(lazy*.9+k));
    float bend=hem+slope*uv.x+.045*sin(lazy)+.030*fold+.007*sin(x*23.+fold*5.+clock*.07);
    float h=uv.y-bend;
    if(h<-.03)return vec3(0.);
    float reed=texture2D(cloudy,vec2((x+.10*fold)*2.7/(1.+.7*h)-.0021*clock,.13+k*.41)).g;
    float thread=texture2D(cloudy,vec2((x+.16*fold)*6.1/(1.+.7*h)+.0032*clock,.71-k*.23)).r;
    float glow=texture2D(cloudy,vec2(x*.38-.0024*clock,.57+k*.19+.0016*clock)).g;
    float rays=smoothstep(.18,.86,reed*.62+thread*.42);
    float len=tall*(.30+.95*rays);
    float body=smoothstep(-.010,.014,h)*exp(-max(h,0.)/len);
    vec3 tone=mix(vec3(.035,.60,.27),vec3(.03,.32,.38),smoothstep(.02,.13,h));
    tone=mix(tone,vec3(.30,.09,.52),smoothstep(.08,.30,h+.05*(reed-.5)));
    tone+=vec3(.46,.06,.22)*exp(-abs(h-.002)*150.)*.5;
    return tone*body*(.22+1.05*rays)*smoothstep(.24,.72,glow);
  }
  vec3 curtains(vec3 d){
    float on=lights();
    if(on<.01||d.y<0.)return vec3(0.);
    vec2 uv=d.xy/(1.15-d.z)+vec2(.10*home,0.);
    vec3 c=curtain(uv,0.,.120,.12,.15)+curtain(uv,1.,.235,-.06,.12)*.62;
    return c*on*(1.+.55*flare)*smoothstep(.0,.07,d.y);
  }
  vec3 heavens(vec3 d){return airTone(d)+curtains(d);}
  // The same sky in a hurry, for what is seen bent and broken inside the ice.
  vec3 glimpse(vec3 d){
    vec2 uv=d.xy/(1.15-d.z)+vec2(.10*home,0.);
    float x=uv.x,lazy=x*4.1+clock*.021,h=uv.y-.120-.12*x-.045*sin(lazy)-.015-.015*sin(lazy*1.7+1.3*sin(lazy*.9));
    float rays=smoothstep(.25,.75,texture2D(cloudy,vec2(x*2.7/(1.+.7*h)-.0021*clock,.13)).g);
    vec3 tone=mix(vec3(.035,.55,.27),vec3(.24,.10,.48),smoothstep(.06,.30,h));
    return airTone(d)+tone*smoothstep(-.02,.03,h)*exp(-max(h,0.)/(.06+.14*rays))*(.15+.75*rays)*lights()*(1.+.55*flare);
  }
`;
// Light from the whole sky on something solid, and from the two doors.
const lamps=`
  vec3 doorAt(){return vec3(foot.x,.075,mix(-.90,-.20,home));}
  // Where the lamp itself hangs.
  vec3 heartAt(){return vec3(foot.x,.09,mix(-1.25,-.26,home));}
  vec3 skyLight(vec3 n){
    float dark=sunPath.w;
    vec3 soft=mix(vec3(.34,.40,.58),vec3(.022,.040,.098),pow(dark,.6))*(.50+.42*n.y);
    vec3 moon=vec3(.088,.130,.215)*max(0.,dot(n,normalize(vec3(-.50,.62,.60))))*mix(.9,1.,dark);
    vec3 green=vec3(.008,.185,.135)*lights()*(1.+.4*flare)*max(0.,.25+dot(n,normalize(vec3(.12,.62,-.78))));
    vec3 low=mix(vec3(.60,.30,.34),vec3(1.,.44,.28),sunPath.z)*max(0.,.15+dot(n,normalize(vec3(sunPath.x,.28,-.55))))*(1.-.90*pow(dark,.6));
    return soft+moon+green+low;
  }
  vec3 doorLight(vec3 p,vec3 n,float reach){
    vec3 to=doorAt()-p;float q=dot(to,to);
    return vec3(1.,.47,.15)*(.40+.55*welcome+.30*sunPath.w)*exp(-q*reach)*(.45+.55*max(0.,dot(n,normalize(to))));
  }
`;
const deep=`
  vec3 deepTone(vec3 d){
    vec3 c=mix(vec3(.001,.006,.026),vec3(.004,.085,.135),smoothstep(-.75,.14,d.y));
    float shaft=texture2D(cloudy,vec2(d.x*.70-.24*d.y+.0016*clock,.27)).r,thin=texture2D(cloudy,vec2(d.x*1.7-.52*d.y-.0022*clock,.71)).r;
    c+=mix(vec3(.08,.30,.38),vec3(.010,.150,.125),sunPath.w)*smoothstep(.50,.86,shaft)*(.15+1.1*thin)*smoothstep(-.66,.12,d.y);
    return c*mix(1.05,.55,sunPath.w);
  }
`;
const hash=`float hash(vec2 p){vec3 v=fract(p.xyx*vec3(.1031,.103,.0973));v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);}`;

export function frostSky(uniforms,test){
  return new ShaderMaterial({...test,uniforms,side:DoubleSide,depthWrite:false,
    vertexShader:head+`
      void main(){
        vec3 p=position;
        ${toRay}
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_Position.z=gl_Position.w*.99999;
      }`,
    fragmentShader:common+head+air+deep+`
      void main(){
        vec3 d=normalize(ray);
        float entry=eyeAt.y+d.y*eyeAt.z/max(.0001,-d.z);
        vec3 c;
        if(entry>${ICE}){
          d=normalize(vec3(d.x,max(d.y,.0),d.z));
          float dark=sunPath.w,up=d.y;
          vec2 uv=d.xy/(1.15-d.z);
          c=airTone(d);
          // Stars, filtered so they never crawl when the head moves.
          vec2 grid=uv*82.,cell=floor(grid);
          float k=fract(52.98*fract(dot(cell,vec2(.06711,.00584))));
          vec2 spot=fract(grid)-.5-.6*(vec2(fract(k*47.),fract(k*91.))-.5);
          float aa=clamp(fwidth(grid.x),.05,.4),dust=texture2D(cloudy,uv*.9+.3).r;
          float star=step(.80-.28*smoothstep(.45,.8,dust),k)*(1.-smoothstep(0.,aa*1.25,length(spot)))*(.06/aa)*(.30+1.7*pow(fract(k*313.),5.));
          c+=mix(vec3(.70,.86,1.),vec3(1.,.86,.74),fract(k*29.))*star*smoothstep(.05,.3,up)*smoothstep(.15,.7,dark)*1.7*(.75+.25*sin(clock*1.3+k*120.));
          c+=vec3(.045,.040,.100)*smoothstep(.42,.9,dust)*smoothstep(.1,.5,up)*dark;
          c+=curtains(d);
          // One more curtain that the lake is too soft to show.
          c+=curtain(uv,2.,.350,.22,.16)*.45*lights()*(1.+.5*flare)*smoothstep(.0,.07,up);
        }else c=deepTone(d);
        ${wash}
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`});
}

// A metre of clear black ice. Cracks are sheets that hang down into it, so
// they are looked up again at every depth along the bent ray.
const within=`
  vec3 insideIce(vec2 p,vec2 go,float away,vec3 tint){
    float near=1.-smoothstep(3.,9.,away);
    vec3 c=vec3(0.);
    float veilOf=0.;
    vec4 top=texture2D(frozen,p*.62);
    c+=vec3(.62,.86,.95)*(top.r*.85+.16*texture2D(frozen,p*1.13+.3).g)*(.35+.65*near);
    float crowd=smoothstep(.42,.62,texture2D(cloudy,p*.31+.2).r)*near;
    if(near>.01)for(int i=1;i<3;i++){
      vec2 q=p+go*.07*float(i);
      veilOf+=texture2D(frozen,q*.62).r*(.95-.27*float(i));
      c+=vec3(.55,.90,.95)*texture2D(frozen,q*2.7+.37*float(i)).b*(.38-.12*float(i))*crowd;
    }
    return (c+vec3(.10,.55,.62)*veilOf*.62)*tint;
  }
`;
export function lakeMaterial(uniforms,test){
  return new ShaderMaterial({...test,uniforms,side:DoubleSide,
    vertexShader:head+`
      varying vec3 local;
      void main(){
        vec3 p=position;local=p;
        ${toRay}
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:common+head+`varying vec3 local;`+air+lamps+deep+hash+within+`
      void main(){
        vec3 d=normalize(ray);
        float away=length(ray);
        vec2 p=local.xz;
        vec3 c,tint=mix(vec3(.80,.95,1.10),vec3(.30,.62,.66),sunPath.w)*(1.+.35*lights()*flare);
        if(gl_FrontFacing){
          float broad=texture2D(cloudy,p*vec2(.16,.23)+.4).r,fine=texture2D(cloudy,p*vec2(.9,1.7)).g,grit=texture2D(cloudy,p*3.3).b;
          // Blown snow lies in long thin tongues.
          float dusting=smoothstep(.60,.72,broad*.74+.28*mix(fine,.5,smoothstep(1.,4.,away))+.05*grit);
          vec2 tilt=.010*(texture2D(cloudy,p*.55).rg-.5)+.006*(vec2(fine,grit)-.5);
          vec3 n=normalize(vec3(tilt.x,1.,tilt.y*1.6));
          vec3 into=refract(d,vec3(0.,1.,0.),.763);
          vec2 go=into.xz/max(.2,-into.y);
          float shade=texture2D(cloudy,(p+go*.3)*.28).g;
          c=mix(vec3(.003,.030,.050),vec3(.010,.145,.170),shade)*mix(1.2,.72,sunPath.w);
          // Somebody very big is passing underneath.
          vec2 o=p+go*.34-whale.xy;float ca=cos(whale.z),sa=sin(whale.z);
          o=vec2(o.x*ca-o.y*sa,o.x*sa+o.y*ca);
          float hull=length(vec2(o.x/(.125-.10*smoothstep(-.05,-.50,o.y)),o.y/.50));
          float flukes=length(vec2(o.x/.16,(o.y+.50+.5*abs(o.x))/.045));
          float shadow=max(1.-smoothstep(.72,1.10,hull),1.-smoothstep(.6,1.2,flukes));
          c*=1.-.80*shadow;
          vec2 spot=o*34.;float h=hash(floor(spot));
          c+=vec3(.10,.72,.66)*step(.74,h)*(1.-smoothstep(.10,.38,length(fract(spot)-.5)))*shadow*(.35+.5*sunPath.w);
          c+=insideIce(p,go,away,tint);
          vec3 r=reflect(d,n);r.y=abs(r.y)+.003;
          float mirror=mix(.07,1.,pow(1.-clamp(-dot(d,n),0.,1.),3.2));
          c=mix(c,heavens(normalize(r)),mirror*(1.-.72*dusting));
          vec3 to=vec3(p.x,${ICE},p.y);
          vec3 snow=vec3(.80,.89,1.)*skyLight(vec3(0.,1.,0.))*(.80+.30*grit);
          c=mix(c,snow,dusting*(.62+.25*fine));
          c+=doorLight(to,vec3(0.,1.,0.),5.)*(.30+.5*dusting+.35*mirror);
          // Loose snow snakes across the lake when the wind comes.
          float snake=texture2D(cloudy,p*vec2(.45,1.9)+vec2(.13,.012)*clock).r;
          c=mix(c,skyLight(vec3(0.,1.,0.))*1.15,smoothstep(.52,.80,snake)*(.03+.55*wind)*smoothstep(.5,2.2,away));
          c+=vec3(.42,.72,.78)*smoothstep(.012,.0,-p.y)*mix(.55,.30,sunPath.w);
          c=mix(c,airTone(normalize(vec3(d.x,.012,d.z))),smoothstep(3.,14.5,away)*(.80+.18*weather.y));
        }else{
          // From below the lake is a ceiling of light with every crack drawn on it.
          vec4 s=texture2D(frozen,p*.62);
          float cloud=texture2D(cloudy,p*.8).r;
          c=mix(vec3(.04,.30,.36),vec3(.03,.42,.34),lights())*(.5+.9*cloud)+vec3(.35,.75,.75)*(s.r*.8+.25*texture2D(frozen,p*1.13+.3).g);
          c*=mix(1.1,.72,sunPath.w);
          c=mix(c,deepTone(vec3(d.x,.0,d.z)),smoothstep(.5,4.5,away));
        }
        ${wash}
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`});
}

// Frost grows over a pane in ferns, from the edge inwards. `q` is how far
// along the edge and how far in, in metres, `soft` how much one pixel covers.
const etching=`
  float chance(float x){return fract(sin(x*12.9898+4.1)*43758.55);}
  float etched(vec2 q,float cell,float soft){
    float k=floor(q.x/cell),r=chance(k),len=cell*(1.1+2.2*r),t=q.y/len;
    if(t<0.||t>1.)return 0.;
    float u=abs(q.x/cell-k-.5+t*(chance(k+7.)-.5)*1.5),wide=.56*pow(1.-t,.8)*(.35+.65*smoothstep(0.,.3,t));
    float aa=soft*9./cell,line=(q.y-u*cell*.9)/cell*9.;
    float barb=mix(smoothstep(.30-aa,.30+aa,abs(fract(line)-.5)),.26,smoothstep(.2,.7,aa));
    return max(smoothstep(.07+aa*.1,.02,u),barb*smoothstep(wide,wide*.72,u))*smoothstep(1.,.72,t);
  }
  // A pane of the lake itself, lifted out and laid down as a doorstep. Snow
  // lies along its sides, frost grows in from there, and where everybody
  // walks it is polished until the door shines in it.
  vec3 pane(vec3 p,vec3 d,vec3 n,vec3 lux,vec2 kind,float grain,float nap){
    float dark=sunPath.w,side=p.x-foot.x+.114,lane=p.x-foot.x,up=smoothstep(.35,.80,n.y);
    float bend=clamp((abs(side)-.150)/.115,0.,1.);
    float inSide=.235-abs(side),inFront=foot.z-p.z-foot.z*.55*(1.-sqrt(1.-bend*bend));
    vec3 tint=mix(vec3(.72,.92,1.02),vec3(.32,.66,.68),dark)*(1.+.35*lights()*flare);
    vec3 snow=vec3(.80,.89,1.)*skyLight(vec3(n.x*.8,max(.2,n.y),n.z*.8))*(.82+.28*nap);
    vec3 into=refract(d,n,.763);
    vec2 go=into.xz/max(.28,abs(into.y));
    float shade=texture2D(cloudy,p.xz*1.3+go*.05).g;
    vec3 c=mix(vec3(.003,.040,.070),vec3(.010,.185,.215),shade)*mix(1.35,.90,dark);
    // Sharp cracks on top, each a pale sheet that hangs down into the ice.
    vec2 q=p.xz*1.55+.7;
    float fine=texture2D(frozen,q*1.7+.3).g;
    c+=tint*(vec3(.55,.82,.90)*(.60*smoothstep(.42,.95,texture2D(frozen,q).r)+.16*smoothstep(.4,1.,fine))
      +vec3(.05,.34,.38)*(texture2D(frozen,q+go*.030).r*.62+texture2D(frozen,q+go*.065).r*.36)
      +vec3(.40,.72,.76)*(texture2D(frozen,q*2.3+go*.06+.37).b*.30+texture2D(frozen,q*3.1+go*.14+.71).b*.18)*smoothstep(.45,.66,grain));
    // The sawn edge lets the light out.
    float rimmed=smoothstep(.0,.10,kind.x)*(1.-up);
    vec3 cut0=mix(vec3(.16,.62,.68),vec3(.015,.20,.29),clamp(kind.x*1.1,0.,1.))*mix(.95,.46,dark)*(.65+.6*grain);
    cut0+=tint*(smoothstep(.35,1.,texture2D(frozen,vec2(p.x+p.z,p.y*1.2+.1)*4.1+d.xy*.06).r)*.20+.30*texture2D(frozen,vec2(p.x-p.z,p.y)*6.+d.xy*.16).b*smoothstep(.4,.7,grain));
    c=mix(c,cut0,rimmed*smoothstep(-.75,-.30,n.y));
    if(n.y<-.2)c=c*1.25+vec3(.010,.095,.100)*(.6+1.3*shade)*mix(1.2,.8,dark);
    vec3 r=reflect(d,n);
    float mirror=.055+.72*pow(1.-clamp(-dot(d,n),0.,1.),3.4);
    c=mix(c,glimpse(normalize(vec3(r.x,abs(r.y)+.02,-abs(r.z)))),mirror*.85);
    if(up>.01&&r.z<-.04){
      float wall=mix(-1.35,-.11,home);
      vec2 at=(p+r*(wall-p.z)/r.z).xy-vec2(foot.x,0.);
      at.x+=.016*(grain-.5)+.010*(nap-.5);
      float gate=smoothstep(.060,-.050,length(vec2(at.x,max(0.,at.y-mix(.06,.10,home))))-mix(.15,.085,home));
      float hut=smoothstep(.06,-.12,length(at+vec2(0.,.05))-mix(.24,.42,home));
      float shine=max(gate*mix(.85,.55,home),hut*.24)*min(1.,mirror*1.3+.22)*up;
      c=mix(c,vec3(1.,.40,.085)*(.45+.35*welcome+.25*dark),shine);
    }
    c+=doorLight(p,n,26.)*.20;
    // Two people came this way on skates.
    float trail=p.z*9.,off=lane+.012*sin(trail*.7),soft=fwidth(p.x)+fwidth(p.z);
    float mark=max(smoothstep(.0012+soft,.0004,abs(off-.021-.010*sin(trail))),smoothstep(.0012+soft,.0004,abs(off+.020-.008*sin(trail*1.3+2.))))*min(1.,.0016/soft);
    c+=snow*mark*.40*up;
    // Frost, thick at the edge and worn away in the middle.
    float ferns=0.;
    if(up>.01){
      ferns=max(etched(vec2(p.z+.3*sign(side),inSide),.036,soft),.75*etched(vec2(p.z*1.1+.62,inSide*1.5),.023,soft));
      ferns=max(ferns,max(etched(vec2(p.x+3.,inFront),.030,soft),.75*etched(vec2(p.x*1.1+5.,inFront*1.6),.019,soft)));
    }
    float rime=smoothstep(.060,.0,min(inSide,inFront*1.3)+.030*(grain-.5));
    float worn=smoothstep(.055,.10,abs(lane)+.05*(grain-.5));
    float film=(.10+.16*smoothstep(.45,.75,grain))*worn;
    c=mix(c,snow,clamp(film+ferns*.62+rime*.35,0.,1.)*up);
    c=mix(c,snow+doorLight(p,n,17.)*.8,smoothstep(.10,.55,kind.y+.3*(nap-.5))*smoothstep(-.1,.25,n.y));
    return c;
  }
`;

const motion=`
  float tag0=floor(part+.5),seed0=fract(part+.5);
  if(tag0==${FERN}.){
    // Stiff with frost: only the tips tremble.
    float s=pigment.b*40.;
    p.x+=pigment.g*(.004+.020*wind)*sin(clock*1.3+s+p.y*2.);
  }else if(tag0==${FLAKE}.){
    float s=seed0*83.,u=fract(clock*(.030+.012*fract(s*7.))+s*.13);
    p.y+=.55-1.5*u;
    p.x+=.10*sin(clock*.55+s)+.05*sin(clock*1.3+s*3.)+wind*.35*(u-.5);
    p.z+=.10*cos(clock*.43+s);
    p.y=max(p.y,${ICE}+.01);
  }else if(tag0==${BUBBLE}.){
    float s=seed0*61.,u=fract(clock*(.05+.02*fract(s*3.))+s);
    p.y=mix(p.y,${ICE}-${SLAB}-.01,u);p.x+=.02*sin(clock*1.7+s+u*9.);
  }else if(tag0==${WHALE}.){
    // Modelled along +Z at the origin. The tail beats slowly, up and down.
    float back=smoothstep(.12,-.62,p.z);
    p.y+=.075*back*back*sin(clock*.95+p.z*3.2)+.012*sin(clock*.95+1.2);
    float a=whale.z;
    p=vec3(whale.x+p.x*cos(a)+p.z*sin(a),p.y+whale.w,whale.y-p.x*sin(a)+p.z*cos(a));
    n=vec3(n.x*cos(a)+n.z*sin(a),n.y,-n.x*sin(a)+n.z*cos(a));
  }
  if(tag0>=${WHALE}.&&tag0<${CUT}.)local=p;
`;
const flaws=`
  float flaws(vec2 q,vec2 slip,float grain){
    vec4 near0=texture2D(frozen,q*1.2+slip*.03);
    return near0.g*.55+texture2D(frozen,q*1.7+slip*.085+.4).r*.55+.75*near0.b*smoothstep(.45,.7,grain);
  }
`;
const skin=`
  vec3 p=local,d=normalize(ray);
  float tag=floor(id+.5),part=fract(id+.5),dark=sunPath.w,away=max(0.,-p.z);
  vec3 c0=pigment;
  float grain=texture2D(cloudy,p.xz*1.3+p.y*vec2(.8,1.1)).r,nap=texture2D(cloudy,p.xz*6.3+p.yy*4.7).b;
  float entry=eyeAt.y+d.y*eyeAt.z/max(.0001,-d.z);
  bool under=p.y<${ICE}-.002&&p.z<0.&&(entry<${ICE}||p.y<${ICE}-.03);
  if(tag==${SPIRE}.)n=normalize(cross(dFdx(p),dFdy(p)));
  if(dot(n,d)>0.)n=-n;
  float face=clamp(-dot(n,d),0.,1.),edge=pow(1.-face,3.);
  vec3 lux=skyLight(n);
  if(tag==${SPIRE}.||tag==${GLASS}.||tag==${BLOCK}.){
    // c0: which facet (or how thick), height from root to tip, lamp + shade.
    float lamp=floor(c0.b),shade=fract(c0.b),t=c0.g;
    bool flat0=tag==${SPIRE}.;
    vec3 wave=flat0?n:normalize(n+.42*(vec3(grain,nap*.5+.25,1.-grain)-.5));
    float joint=0.,own=.5;
    if(tag==${BLOCK}.){
      // Sawn blocks of lake ice, laid in rounds. Each leans its own way.
      vec3 q=p-vec3(foot.x,-.10,${CORE});
      float row=atan(q.y,length(q.xz))*6.4,k=floor(row),turn=atan(q.x,-q.z)*.15915494+.5;
      float count=max(5.,floor(19.*cos(min(1.45,(k+.5)/6.4)))),across=turn*count+.5*mod(k,2.)+k*.23;
      vec2 cell=vec2(fract(across),fract(row))-.5;
      own=hash(vec2(mod(floor(across),count)+k*7.,k+3.));
      float aa=max(fwidth(row),.004);
      float rim0=max(abs(cell.x)+.5-.5,abs(cell.y));
      joint=smoothstep(.455-aa,.475+aa,rim0+.014*(nap-.5));
      vec3 east=normalize(cross(vec3(0.,1.,0.),n)+1e-4),north=cross(n,east);
      vec2 puff0=pow(abs(cell)*2.,vec2(5.))*sign(cell);
      wave=normalize(n+east*(.34*puff0.x+.34*(own-.5))+north*(.34*puff0.y+.34*(fract(own*17.)-.5))+.10*(vec3(grain,nap,grain)-.5));
    }
    vec3 into=refract(d,wave,.76);
    // The way through: the sky behind, bent and dyed by the ice.
    float thick=flat0?1.25-.75*t+.5*shade:.55+1.3*c0.r;
    thick*=.55+.75*edge+.45*face;
    vec3 seen=glimpse(normalize(vec3(into.x,abs(into.y)*.7+.20+.10*shade,-abs(into.z)-.1)));
    if(lamp>.5&&!flat0)seen*=.25;
    vec3 dye=exp(-vec3(1.9,.52,.36)*thick);
    c=(seen*1.3+skyLight(vec3(0.,.6,-.8))*.16)*dye;
    c+=vec3(.004,.050,.075)*thick*mix(1.5,.42,dark)*(tag==${GLASS}.?2.4:1.);
    // Flaws and feathers frozen inside, at two depths.
    vec2 q=flat0?vec2(c0.r*.16+shade*3.,p.y*.52):p.xy*.8+p.z*vec2(.5,.3);
    vec2 slip=into.xy/max(.35,abs(dot(into,n)));
    float flaw=flaws(q,slip,grain);
    float milk=smoothstep(.55,.95,grain*.7+.5*(1.-t)*(flat0?1.:.4));
    c+=(flaw*.38+milk*.14)*(lamp>.5&&!flat0?.5:1.)*(lux+.02)*vec3(.75,1.,1.05);
    // Somebody has a light on in there.
    if(lamp>.5){
      float on=lamp<1.5?1.:.10+.90*max(weather.w,smoothstep(lamp-2.85,lamp-2.,weather.z));
      float core=flat0?exp(-pow((t-.20)*3.3,2.))*(.35+.65*face):exp(-dot(p-heartAt(),p-heartAt())*mix(5.,15.,home))*(.30+.70*face);
      if(tag==${BLOCK}.)core=exp(-dot(p-heartAt(),p-heartAt())*7.5)*(.35+.65*max(0.,-dot(d,wave)))*(.95+.75*own)*(1.-.75*joint);
      if(tag==${BLOCK}.){
        // Whoever has come home goes about in there. One shadow each.
        float wide=0.;
        for(int i=0;i<3;i++){
          float f=float(i),here=smoothstep(f+.3,f+1.,weather.z);
          vec2 q=vec2(p.x-foot.x-(f<.5?-.215:f<1.5?.205:-.300)-.022*sin(clock*(.21+.05*f)+f*2.),p.y-.006-.003*abs(sin(clock*1.7+f)));
          float cap0=length(vec2(q.x,(q.y-.062)*(q.y<.062?3.:1.25))),stem=max(abs(q.x)-.014,abs(q.y-.030)-.034);
          wide=max(wide,here*max(smoothstep(.040,.026,cap0),smoothstep(.012,-.004,stem)));
        }
        core*=1.-.62*wide;
      }
      c*=1.-.85*min(1.,core*on*1.5);
      c+=mix(vec3(1.,.22,.030),vec3(1.,.37,.065),min(1.,core*1.3))*core*on*(.50+.55*dark+.45*welcome)*(1.+.5*flaw)*(.93+.07*sin(clock*1.7+lamp*3.));
      c+=vec3(.90,.30,.06)*core*core*on*.20;
    }
    if(joint>0.)c=mix(c,vec3(.80,.90,1.)*lux+vec3(1.,.46,.14)*.16*(.4+dark)*exp(-dot(p-heartAt(),p-heartAt())*9.),joint*.85);
    vec3 r=reflect(d,wave);
    c=mix(c,glimpse(normalize(vec3(r.x,abs(r.y)+.02,-abs(r.z)))),(.045+.80*pow(1.-face,4.))*(1.-joint));
    c+=vec3(.75,.88,1.)*pow(max(0.,dot(r,normalize(vec3(-.45,.60,.66)))),60.)*(flat0?.30:.8);
    if(flat0){
      // Bright seams where two facets meet.
      float w=abs(fract(c0.r)-.5)*2.,aa=fwidth(c0.r)*2.;
      float seam=smoothstep(1.-.05-aa,1.-.01,w)*(1.-.7*smoothstep(.05,.5,aa));
      c+=vec3(.30,.54,.58)*(.25+lux*1.3+.10*lights())*seam;
      // Hoarfrost creeps up from the foot.
      float hoar=smoothstep(.30,.0,t+.20*(grain-.5))*.75;
      c=mix(c,vec3(.78,.90,1.)*lux*(.75+.4*nap),hoar);
    }
    float cap=smoothstep(.62,.86,n.y+.28*(grain-.5)+(tag==${GLASS}.?.10:tag==${BLOCK}.?.02:0.));
    c=mix(c,vec3(.84,.91,1.)*skyLight(vec3(0.,1.,0.))*(.86+.2*nap),cap*.94);
  }else if(tag==${SNOW}.||tag==${PEAK}.){
    // Fine ripples left by the wind, blue in the hollows.
    float ripple=sin(p.z*36.+p.x*9.+9.*grain)*(1.-smoothstep(.6,2.6,away));
    vec3 tone=mix(vec3(.52,.68,.97),vec3(.90,.94,1.),.45+.45*grain+.06*ripple);
    if(tag==${PEAK}.){
      float rock=smoothstep(.72,.40,n.y+.50*(texture2D(cloudy,p.xy*.34+p.z*.1).g-.5));
      tone=mix(vec3(.80,.88,1.),vec3(.13,.17,.27),rock*.80);
      // First and last light catch only the summits.
      c=tone*lux*1.15+tone*vec3(1.,.36,.30)*smoothstep(1.2,3.4,p.y)*sunPath.z*(1.-.78*dark)*.75*max(0.,.35+n.x*sign(sunPath.x+.05));
    }else{
      c=tone*lux*(.90+.14*nap+.05*ripple);
      c+=vec3(.06,.13,.24)*edge*(.5+lux);
      c*=mix(1.,c0.r,.75);
      c+=tone*doorLight(p,n,8.);
      // Crystals on the lake bed light the ground they stand on.
      if(tag==${SNOW}.)c+=vec3(1.,.36,.07)*c0.g*(.30+.25*dark)*(.7+.6*grain);
      // Crystals that flash one at a time as the head moves.
      float close=1.-smoothstep(.8,2.2,length(ray));
      if(close>.01&&n.y>.1){
        vec2 g1=(p.xz+p.y*vec2(.7,.4))*170.;float h=hash(floor(g1));
        float flash=pow(max(0.,sin(h*640.+dot(d,vec3(41.,67.,23.)))),22.);
        c+=vec3(.75,.92,1.)*step(.90,h)*flash*(1.-smoothstep(.18,.48,length(fract(g1)-.5)))*close*(.5+lux)*.8;
      }
    }
  }else if(tag==${DECK}.){
    c=pane(p,d,n,lux,c0.rg,grain,nap);
    // Soft shade under whoever waits at home.
    float guest=clamp(floor((foot.x-p.x-.093)/.076+.5),0.,2.);
    float feet=length(vec2(p.x-foot.x+.093+guest*.076,1.3*(p.z-foot.z+.097)));
    if(n.y>.5)c*=mix(1.,.45+.55*smoothstep(.006,.036,feet),home);
  }else if(tag==${FERN}.){
    // Hoarfrost feathers: white at the edge, lit right through by the sky.
    vec3 body=mix(vec3(.46,.68,.90),vec3(1.05,1.10,1.15),c0.g*.55+.45*c0.r);
    c=body*lux*(.30+1.05*c0.g*c0.g+.45*c0.r*c0.g+.2*nap);
    c+=mix(vec3(.62,.34,.36)*(.3+sunPath.z),vec3(.02,.20,.17)*(.2+lights()),smoothstep(.2,.7,dark))*(.30+.75*pow(max(0.,dot(d,normalize(vec3(sunPath.x*.5,.34,-1.)))),3.))*body;
    c+=body*edge*.16*(.4+lux*2.)+body*lux*.45*smoothstep(.55,1.,c0.r);
    c+=body*doorLight(p,n,7.)*1.2;
    float close=1.-smoothstep(.8,2.4,length(ray));
    vec2 g1=(p.xy+p.z*vec2(.6,.5))*120.;float h=hash(floor(g1));
    c+=vec3(.8,.95,1.)*step(.86,h)*pow(max(0.,sin(h*640.+dot(d,vec3(41.,67.,23.)))),18.)*(1.-smoothstep(.18,.48,length(fract(g1)-.5)))*close*.55;
    if(p.z<0.)c*=.50+.50*smoothstep(0.,.16,p.y-(${ICE})+c0.g*.2);
  }else if(tag==${DOOR}.){
    // Staves of deep blue ice, so it is found at once in the amber wall. The
    // round window has a snowflake for bars.
    float stave=p.x*22.+.02,mid=fract(stave)-.5,own=chance(floor(stave));
    vec3 m=normalize(n+vec3(.55*pow(abs(mid)*2.,4.)*sign(mid),0.,0.)+.12*(vec3(grain,nap,.5)-.5));
    vec3 into=refract(d,m,.76);
    c=mix(vec3(.006,.060,.150),vec3(.020,.190,.300),own*.5+.5*grain)*mix(1.25,.80,dark);
    c+=vec3(.35,.70,.80)*(texture2D(frozen,p.xy*1.9+own*3.+into.xy*.04).r*.16+texture2D(frozen,p.xy*3.+own+into.xy*.09).g*.10)*(.4+lux*2.);
    c+=c*lux*1.6;
    c*=1.-.65*smoothstep(.43,.49,abs(mid));
    vec3 r=reflect(d,m);
    c=mix(c,glimpse(normalize(vec3(r.x,abs(r.y)+.02,-abs(r.z)))),.05+.6*pow(1.-face,4.));
    vec2 w=p.xy-vec2(.090,.122);float far=length(w),aa=fwidth(far);
    float turn=abs(fract(atan(w.x,w.y)*.954930+.5)-.5)/.954930,along=far*cos(turn),off=far*sin(turn);
    // Six arms, each with two pairs of twigs that point outwards.
    float twig=min(max(abs(along-.0100-off*.6)*.86,off-.0052),max(abs(along-.0185-off*.6)*.86,off-.0068));
    float bar=max(min(off,twig),along-.0285);
    float lead=smoothstep(.0013+aa,.0013-aa*.3,bar);
    vec3 pane0=mix(vec3(1.,.66,.26),vec3(1.,.36,.07),smoothstep(.0,.034,far))*(.72+.30*welcome+.30*dark)*(.85+.3*grain);
    pane0=mix(pane0,vec3(.02,.09,.17),lead*.9);
    c=mix(pane0,c,smoothstep(.0315-aa,.0315+aa,far));
    c+=vec3(1.,.38,.08)*.30*exp(-max(0.,far-.0315)*70.)*step(.0315,far);
    float frame=smoothstep(.0052+aa,.0052-aa,abs(far-.0345));
    c=mix(c,vec3(.80,.90,1.)*(lux*(.9+.5*nap)+.03),frame);
    // Frost has climbed up from the doorstep and settled round the rim.
    float climb=etched(vec2(p.x+1.,p.y+.008),.022,fwidth(p.x)+fwidth(p.y));
    c=mix(c,vec3(.80,.90,1.)*lux,max(climb*.6,.65*smoothstep(.030,.0,p.y+.02*(grain-.5))));
  }else if(tag==${TUNNEL}.){
    // The barrel goes on into the distance: a ray followed down a round
    // passage with ribs of ice and a lantern at every rib.
    vec2 o=vec2(p.x-foot.x+.02,p.y-(${ICE})-.118),g=d.xy/max(.05,-d.z);
    const float R=.205;
    float A=dot(g,g),B=dot(o,g),C=dot(o,o)-R*R,run=(-B+sqrt(max(0.,B*B-A*C)))/max(A,1e-5);
    float fall=(-.115-o.y)/min(-1e-4,g.y);
    bool ground=g.y<0.&&fall<run;
    run=min(run,ground?fall:run);
    vec2 wall=o+g*run;
    float ang=atan(wall.x,wall.y),soft=texture2D(cloudy,vec2(ang*.5,run*.55)).r,thin=texture2D(cloudy,vec2(ang*1.6+run*.3,run*1.7)).g;
    float pool=exp(-pow(fract(run/.80+.62)-.5,2.)*12.)*exp(-run*.25)+.30*(1.-exp(-run*.6)),high=.5+.5*cos(ang);
    // Blue ice between the lanterns, amber round each of them.
    c=vec3(.020,.150,.215)*(.5+1.1*soft)+vec3(1.,.40,.085)*pool*(.16+.62*high)*(.6+.8*thin);
    c+=vec3(.25,.50,.52)*texture2D(frozen,vec2(ang*.16,run*.4)).r*.22;
    if(ground){
      float trod=texture2D(cloudy,vec2(wall.x*2.6,run*1.1)).g;
      c=vec3(.70,.86,1.)*(.05+.16*trod)+vec3(1.,.44,.12)*(.05+.24*pool)*(.5+trod);
    }
    c*=.75+.55*welcome;
    for(int i=0;i<3;i++){
      float z0=(float(i)+.38)*.80;
      vec2 l=o+g*z0-vec2(.012*sin(clock*.8+float(i)*2.),.120);
      if(z0<run+.02)c+=vec3(1.,.66,.26)*(smoothstep(.017,.010,length(l*vec2(1.,.8)))*1.1+.30*exp(-length(l)*24.));
    }
    c=mix(c,vec3(1.,.50,.14)*(.85+.25*welcome),1.-exp(-run*.30));
    c*=1.-.5*smoothstep(R-.045,R,length(o));
  }else if(tag==${HALL}.){
    // A snug round room with a lamp deep inside. c0.r is how far in.
    float in0=smoothstep(.0,.20,c0.r)*(1.-c0.g);
    c=mix(vec3(.95,.40,.11),vec3(1.,.50,.16),in0)*(.34+.42*welcome+.24*dark)*(.80+.25*grain);
    c*=mix(1.,.62+.38*smoothstep(.0,.09,p.y),in0);
    // Rounds of ice blocks, a second way through at the back, and a lamp.
    vec2 q=vec2(p.x-foot.x,p.y);
    float row=p.y*26.,brick=abs(fract((q.x+p.z*.8)*15.+.5*mod(floor(row),2.))-.5);
    c*=1.-.22*max(smoothstep(.42,.48,abs(fract(row)-.5)),smoothstep(.44,.49,brick))*in0;
    float inner=max(abs(q.x)-.040*sqrt(max(0.,1.-pow(max(0.,q.y)/.118,3.))),q.y-.118);
    float deepIn=smoothstep(.15,.19,c0.r);
    c=mix(c,c*vec3(.55,.36,.28),smoothstep(.016,.004,inner)*deepIn);
    c=mix(c,vec3(1.,.60,.20)*(1.05-3.*q.y),smoothstep(.002,-.003,inner)*deepIn);
    c+=vec3(1.,.72,.36)*(.05*in0+.80*exp(-dot(q-vec2(0.,.150),q-vec2(0.,.150))*2600.)*deepIn);
  }else if(tag==${WHALE}.){
    // Mottled back, pale belly, a few lights along the flank.
    float up=smoothstep(-.35,.45,normalize(norm).y);
    float fleck=smoothstep(.50,.66,texture2D(cloudy,c0.rg*vec2(2.2,3.4)).g);
    c=mix(vec3(.80,.95,1.),mix(vec3(.46,.66,.76),vec3(.090,.190,.290),fleck),up)*(.20+.42*max(0.,n.y*.6+.4));
    c+=vec3(.07,.40,.42)*edge;
    vec2 q=vec2(c0.r*16.,c0.g*26.);float h=hash(floor(q)+3.);
    c+=vec3(.15,1.,.86)*step(.80,h)*(1.-smoothstep(.10,.34,length(fract(q)-.5)))*up*(.30+.7*dark)*step(c0.b,.5)*(.6+.4*sin(clock*.9+c0.g*9.));
    if(c0.b>.5)c=c0.b>1.5?vec3(.01,.02,.03)+pow(max(0.,dot(reflect(d,n),normalize(vec3(-.3,.8,.5)))),14.)*.9:vec3(.95,.90,.76)*(.55+.45*sin(c0.g*90.+c0.r*12.566)*.3);
  }else if(tag==${MARIMO}.){
    float fur=texture2D(cloudy,c0.rg*vec2(5.,2.5)).b;
    c=mix(vec3(.010,.070,.055),vec3(.070,.300,.150),fur*.9+.2*n.y)*(.18+.95*max(0.,n.y*.7+.3))+vec3(.06,.42,.32)*pow(edge,1.5)*(.25+.5*fur);
    c+=vec3(1.,.42,.08)*c0.b*(.12+.5*edge)*(.4+.8*fur);
  }else if(tag==${CUT}.){
    // The slab itself, sawn through at the glass.
    float y=(p.y-(${ICE}))/-${SLAB};
    vec2 slip=d.xy/max(.3,-d.z);
    float b=(texture2D(frozen,p.xy*3.7+slip*.02).b*.5+texture2D(frozen,p.xy*5.3+slip*.08+.3).b*.3)*smoothstep(.45,.62,texture2D(cloudy,p.xy*.9).r);
    float band=texture2D(cloudy,vec2(p.x*.25,p.y*9.)).g;
    float s=texture2D(frozen,vec2(p.x*.62,.0)+slip*.03).r+.6*texture2D(frozen,vec2(p.x*1.4,p.y*.5)+slip*.05).g;
    c=mix(vec3(.12,.56,.66),vec3(.01,.17,.26),y)*mix(1.,.36,dark)*(.45+.5*grain+.5*band);
    c+=vec3(.55,.85,.90)*(b+.45*s)*(.16+lux);
    c+=vec3(.6,.9,.95)*smoothstep(.12,.0,y)*.35;
    c+=doorLight(p,vec3(0.,0.,1.),14.)*.5;
  }else if(tag==${BUBBLE}.){
    c=vec3(.45,.85,.90)*(.22+1.3*edge);
  }else{
    c=vec3(.80,.92,1.)*(.35+lux*1.6);
    c+=doorLight(p,vec3(0.,0.,1.),5.);
  }
  if(under&&tag!=${CUT}.){
    float depth0=smoothstep(0.,1.1,${ICE}-p.y);
    c*=mix(vec3(.62,.95,.98),vec3(.25,.62,.74),depth0)*mix(1.25,1.,dark);
    vec2 q=p.xz+p.y*vec2(.42,-.31);
    float lace=1.-smoothstep(.0,.15,abs(texture2D(cloudy,q*1.1+.008*clock).r-texture2D(cloudy,q*1.3-.007*clock).g));
    c+=c*lace*vec3(.2,.6,.5)*max(0.,.3+.7*n.y)*(1.-.7*depth0);
    c=mix(c,deepTone(d),1.-exp(-(tag==${WHALE}.?.16:.75)*max(0.,length(vec3(p.x*.4,p.y*.2,p.z))-.08)));
  }else if(p.z<0.){
    float murk=1.-exp(-(.060+.045*weather.y)*max(0.,length(p)-1.));
    if(murk>0.)c=mix(c,airTone(normalize(vec3(d.x,max(d.y,.01),d.z))),murk*(tag==${SPIRE}.?.82:.94));
    float mist=weather.y*smoothstep(.9,5.,away)*(1.-smoothstep(.0,.55+.35*grain,p.y));
    if(mist>0.)c=mix(c,airTone(normalize(vec3(d.x,.02,d.z))),.62*mist);
  }
`;
export function frostMaterial(uniforms,options={}){
  return paint(uniforms,head,motion+toRay,skin+wash,options,head+air+lamps+deep+within+etching+flaws);
}
// Everything that stands on the lake again, upside down. Drawn after the ice
// and only where something nearer is already there, so it lands on the ice.
export function frostMirror(uniforms,test){
  return paint(uniforms,head+'varying float above;',motion+`
    above=p.y-(${ICE});
    p.y=${ICE}-above;n.y=-n.y;
    ${toRay}
  `,`
    if(above<.004)discard;
    vec3 seen=normalize(ray);
    vec2 hit=eyeAt.xz+seen.xz*(eyeAt.y-(${ICE}))/max(.0001,-seen.y);
    // Snow on the ice covers the reflection.
    if(texture2D(cloudy,hit*vec2(.16,.23)+.4).r*.74+.28*mix(texture2D(cloudy,hit*vec2(.9,1.7)).g,.5,smoothstep(1.,4.,length(hit-eyeAt.xz)))>.64)discard;
  `+skin.replace(/bool under=[^;]*;/,'bool under=false;').replace('i<3;i++','i<0;i++').replace('c=mix(c,glimpse(','c=mix(c,airTone(')+'c*=.86;'+wash,{...test,side:BackSide,depthFunc:GreaterDepth,depthWrite:false,
    blending:CustomBlending,blendSrc:ConstantAlphaFactor,blendDst:OneMinusConstantAlphaFactor,blendAlpha:.56},head+'varying float above;'+air+lamps+deep+within+etching+flaws);
}
