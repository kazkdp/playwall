import { DoubleSide,ShaderMaterial } from 'three';
import { paint } from './craft.js';
import { toRay,wash } from './ocean-light.js';

// Light, air and every material of the Lantern Grove. The sun sets behind the
// village on the first visit and the lamps take over: windows, doors, warts
// and gills are all worked out per pixel, so a house costs next to nothing.
export const STEM=1,CAP=2,GILLS=3,PANE=4,HATCH=5,LAND=6,CUT=7,FERN=8,MOSS=9,SHELF=10,DECK=11,HALL=12,LIP=13,
  LANTERN=14,ROPE=15,DRIFT=16,BUTTON=17,ROOT=18,PEBBLE=19,DOOR=20,BEACON=21;
// The lamps along both ledges: side, depth, height. The shader lights the
// velvet under each of them.
export const POSTS=[[[-1,-.60,1],[1,-.60,.92],[-1,-.20,.92],[1,-.20,1]],[[-1,-.055,.95],[1,-.055,1]]];
// Where the mist lies in the valley, from the sill.
export const MIST=-.72;
// Lamps from here on wait for the dark instead of for arrivals.
export const DUSK=20;

const head=`
  uniform float veil,wind,home,low;
  uniform sampler2D cloudy;
  uniform vec3 foot;
  varying vec3 ray,eyeAt;
`;
const air=`
  vec3 sunDir(){return normalize(vec3(sunPath.x,sunPath.y,-1.));}
  vec3 moonDir(){return normalize(vec3(-.34,.50,-1.));}
  float moonUp(){return smoothstep(.50,.90,sunPath.w);}
  vec3 glowTone(){return mix(mix(vec3(1.05,.92,.62),vec3(1.25,.60,.20),sunPath.z),vec3(.34,.62,.80),moonUp());}
  // The colour of far air. The forest melts into exactly this.
  vec3 airTone(vec3 d){
    float dark=sunPath.w,gold=sunPath.z,glow=max(0.,dot(d,sunDir()));
    vec3 zenith=mix(vec3(.030,.150,.215),vec3(.004,.012,.045),dark);
    vec3 middle=mix(vec3(.062,.290,.335),vec3(.008,.042,.082),dark);
    vec3 rim=mix(mix(vec3(.20,.47,.45),vec3(1.08,.54,.22),gold*(.10+.90*pow(glow,5.))),vec3(.018,.088,.118),dark);
    vec3 under=mix(vec3(.060,.185,.165),vec3(.010,.050,.065),dark);
    vec3 c=mix(middle,zenith,smoothstep(.10,.85,d.y));
    c=mix(c,rim,exp(-abs(d.y-.04)*(d.y>.04?4.4:3.4)));
    c=mix(c,under,smoothstep(.02,-.50,d.y));
    c+=vec3(1.05,.60,.22)*(.10*pow(glow,7.)+.30*pow(glow,50.))*(1.-moonUp());
    return mix(c,vec3(.095,.165,.175)*(1.-.62*dark)*(.75+.5*smoothstep(-.3,.6,d.y)),weather.x*.70);
  }
  // Shafts of light fan out between the caps and turn very slowly.
  float beams(vec3 d){
    vec2 to=mix(sunPath.xy,vec2(-.34,.50),moonUp());
    vec2 s=d.xy/max(.12,-d.z)-to;
    float far=length(s);vec2 w=s/max(.001,far);
    float a=texture2D(cloudy,w*.31+vec2(.0011,.0008)*clock).r,b=texture2D(cloudy,w*.87-vec2(.0016,.0010)*clock).g;
    return smoothstep(.40,.80,a*.62+b*.44)*exp(-far*.85)*smoothstep(.03,.22,far)*(1.-.85*weather.x);
  }
`;
const sky=`
  vec3 heavens(vec3 d){
    float dark=sunPath.w,gold=sunPath.z,clear=1.-.92*weather.x;
    vec3 c=airTone(d);
    vec2 uv=d.xy/(1.15-d.z);
    vec2 grid=uv*74.,cell=floor(grid);
    float k=fract(52.98*fract(dot(cell,vec2(.06711,.00584))));
    vec2 spot=fract(grid)-.5-.6*(vec2(fract(k*47.),fract(k*91.))-.5);
    float aa=clamp(fwidth(grid.x),.05,.4);
    c+=mix(vec3(.66,.92,1.),vec3(1.,.86,.66),fract(k*29.))*step(.70,k)*(1.-smoothstep(0.,aa*1.25,length(spot)))*(.06/aa)
      *(.35+1.6*pow(fract(k*313.),4.))*smoothstep(.04,.34,d.y)*smoothstep(.35,1.,dark)*clear*(.72+.28*sin(clock*1.5+k*120.));
    // The sun sits on the far ridge, then a thin moon takes over.
    float b=dot(d,sunDir()),e=fwidth(b)+1e-5;
    c=mix(c,vec3(1.35,.92,.46),smoothstep(.9972-e,.9972+e,b)*clear*(1.-smoothstep(.50,.70,dark)));
    const float R=.085;
    vec3 m=moonDir();float q=dot(d,m),disc=q*q-1.+R*R,w=fwidth(disc)+1e-5,body=smoothstep(-w,w,disc)*step(0.,q)*moonUp();
    if(body>0.){
      vec3 n=(d*(q-sqrt(max(disc,0.)))-m)/R;
      float seas=texture2D(cloudy,n.xy*.24+.37).r,lit=smoothstep(-.10,.35,dot(n,normalize(vec3(.72,-.10,.42))));
      c=mix(c,mix(airTone(d)*1.3,vec3(1.,.95,.78)*(.78+.34*seas),lit),body*clear);
    }
    c+=vec3(.16,.34,.38)*exp(-max(0.,acos(min(1.,q))-R)*9.)*moonUp()*clear*.5;
    // Long feathers of cloud, lit from below while the sun is low.
    float a=texture2D(cloudy,vec2(uv.x*.50+.0014*clock,uv.y*1.9+.1)).r,f=texture2D(cloudy,vec2(uv.x*1.5-.0018*clock+.2*a,uv.y*5.)).g;
    float cover=smoothstep(.46-.20*weather.x,.80,a*.68+f*.38)*smoothstep(.02,.22,d.y);
    vec3 cloud=airTone(d)*mix(.80,1.12,f)+mix(vec3(.55,.20,.07)*gold,vec3(.02,.05,.06),moonUp())*(.08+.92*pow(max(0.,b),5.))*smoothstep(.8,.3,a);
    c=mix(c,cloud,cover*(.50+.45*weather.x));
    return c+glowTone()*beams(d)*mix(.12,.06,dark);
  }
`;
const common=`
  precision highp float;
  uniform float clock,night,harvest,welcome;
  uniform vec4 sunPath,weather;
`;
export function groveSky(uniforms,test){
  return new ShaderMaterial({...test,uniforms,side:DoubleSide,depthWrite:false,
    vertexShader:head+`
      void main(){
        vec3 p=position;
        ${toRay}
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_Position.z=gl_Position.w*.99999;
      }`,
    fragmentShader:common+head+air+sky+`
      void main(){
        vec3 c=heavens(normalize(ray));
        ${wash}
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`});
}

const motion=`
  float tag0=floor(part+.5),k0=part-tag0;
  if(tag0==${FERN}.){
    // k0 is how far up the plant this point is. Nothing at the glass moves.
    float free=k0*smoothstep(-.02,-.16,p.z);
    p.x+=free*(.030*sin(clock*1.2+p.x*2.1+p.z*3.)+.16*wind*(.5+.5*sin(p.x*.9-p.z*.7-clock*1.35)));
    p.y-=free*.04*wind;
  }else if(tag0==${LANTERN}.||tag0==${ROPE}.&&k0>.01){
    // Strings of lamps swing together. k0 is how far they hang free.
    float a=max(0.,k0)*(.020+.085*wind)*sin(clock*1.05+p.x*1.7+p.z*.9);
    p.x+=a;p.z+=.5*a;
  }else if(tag0==${DRIFT}.){
    float s=(k0+.5)*83.,u=clock*(.13+.07*fract(s*3.))+s;
    p+=vec3(.16*sin(u)+.05*sin(u*2.7+s),.12*sin(u*.77+s*2.)+.03*sin(u*3.1),.13*cos(u*.9+s));
  }
  local=p;
`;
const helpers=`
  // Seeds come in 64ths, so that every pixel of a thing agrees on its own.
  float seedOf(float v){return floor(fract(v)*64.+.5)/64.;}
  // Somebody small on the far side of a window: a stalk and a cap.
  float guest(vec2 m,float soft){
    float stem=max(abs(m.x)-.13,abs(m.y+.45)-.42);
    vec2 k=vec2(m.x/.40,(m.y+.02)/.36);
    float cap=max(length(k)-1.,-.10-k.y);
    return 1.-smoothstep(0.,soft,min(stem,cap*.34));
  }
  // Lamp 1 always burns, the next wait for arrivals, the rest for the dark.
  float lit(float k,float seed){
    if(k<.5)return 0.;
    if(k<1.5)return 1.;
    float turn=.10+.50*seed;
    float dusk=smoothstep(turn,turn+.07,sunPath.w+.35*weather.x);
    return k<${DUSK-.5}?max(max(weather.w,smoothstep(k-1.85,k-1.,weather.z)),dusk*step(.72,seed)):dusk;
  }
  // Pale warts in rings round a cap: x is one where there is a wart, y its
  // shade. u goes round once, t runs from the crown to the lip.
  vec2 warts(float u,float t,float seed){
    vec2 found=vec2(0.,1.);
    // Too far away to tell one from the next: their average does not sparkle.
    float far=smoothstep(.030,.070,fwidth(t));
    if(far>.99)return vec2(.20,1.);
    float row=floor(t*5.2);
    for(int j=-1;j<=1;j++){
      float r=row+float(j);if(r<0.||r>4.)continue;
      float count=floor(4.2+r*4.6),mid=(r+.5)/5.2,at=floor(u*count+.37*r);
      for(int i=0;i<=1;i++){
        float cell=at+float(i)*(fract(u*count+.37*r)>.5?1.:-1.);
        float h=fract(sin(mod(cell,count)*12.99+r*78.2+seed*37.)*4375.5);
        vec2 o=vec2((u*count+.37*r-cell-.5-.34*(h-.5))*6.2832/count*max(t,.08),t-mid-.10*(fract(h*17.)-.5));
        float size=(.030+.038*fract(h*57.))*(1.-.45*smoothstep(.7,1.,mid)),d=length(o*vec2(1.,1.15))/size;
        float e=min(.5,fwidth(t)/size*1.2+.02),k=1.-smoothstep(1.-e,1.+e,d+.16*sin(atan(o.y,o.x)*3.+h*9.));
        if(k>found.x)found=vec2(k,.74+.30*(1.-d*d)+.16*o.y/size);
      }
    }
    return mix(found,vec2(.20,1.),far);
  }
  vec3 capTone(float k,float t){
    vec3 rim,crown;
    if(k<.5){rim=vec3(.46,.026,.022);crown=vec3(.74,.072,.034);}
    else if(k<1.5){rim=vec3(.58,.130,.026);crown=vec3(.86,.290,.060);}
    else if(k<2.5){rim=vec3(.72,.300,.050);crown=vec3(1.,.560,.150);}
    else if(k<3.5){rim=vec3(.50,.070,.100);crown=vec3(.82,.215,.165);}
    else if(k<4.5){rim=vec3(.44,.230,.110);crown=vec3(.76,.520,.290);}
    else{rim=vec3(.030,.230,.240);crown=vec3(.110,.560,.500);}
    return mix(crown,rim,smoothstep(.15,.95,t));
  }
`;
const living=`
  vec3 p=local,d=normalize(ray);
  float tag=floor(id+.5),part=id-tag;
  if(!gl_FrontFacing)n=-n;
  vec3 shine=glowTone();
  float dark=sunPath.w,gold=sunPath.z,wet=weather.x,away=max(0.,-p.z),rise=moonUp();
  float grain=texture2D(cloudy,p.xy*1.3+p.z*vec2(.9,1.1)).r;
  float nap=texture2D(cloudy,p.xy*6.1+p.zz*4.7).b;
  float edge=pow(1.-abs(dot(n,d)),3.);
  vec3 back=rise>.5?moonDir():sunDir();
  // Cool light from the open sky, warm light from over one shoulder, and the
  // low sun behind everything.
  vec3 dome=mix(vec3(.235,.335,.345),vec3(.027,.062,.104),dark)*(.62+.38*n.y);
  float facing=max(0.,dot(n,normalize(vec3(-.58,.66,.48)))),through=max(0.,dot(-n,normalize(vec3(back.x,.28,-1.))));
  float pool=smoothstep(.36,.66,texture2D(cloudy,p.xy*.30+p.z*vec2(.19,-.16)+.0030*clock).g);
  vec3 lux=dome+mix(vec3(.92,.66,.36),vec3(.070,.170,.290),clamp(dark*1.25,0.,1.))*facing*(.34+.66*pool)*(1.-.55*wet);
  vec3 c0=pigment;
  float self=0.,lamps=.35+.65*smoothstep(.1,.7,dark);
  if(tag==${STEM}.){
    // c0 = round the stem, height from its foot, fibres + what it is like.
    float seed=seedOf(c0.b),fib=floor(c0.b),h=c0.g;
    float line=texture2D(cloudy,vec2(c0.r*fib*.125+seed,p.y*.22)).b,wide=texture2D(cloudy,vec2(c0.r*2.+seed,p.y*.55)).r;
    vec3 flesh=mix(vec3(.90,.70,.46),vec3(1.,.89,.69),wide*.7+.3*line);
    flesh*=.84+.20*line+.08*nap;
    // Ragged scales in rings, where the young stem burst its skin.
    if(fib>39.){
      float v=h*15.+2.4*wide+.7*line,k=fract(v),zone=smoothstep(.02,.10,h)*(1.-smoothstep(.34,.60,h+.3*(wide-.5)));
      float blur=min(.5,fwidth(v)*1.5+.03);
      flesh*=1.-zone*(.34*smoothstep(.34,.0,k)*smoothstep(0.,blur,k)-.10*smoothstep(.70,1.-blur,k)*(1.-smoothstep(1.-blur,1.,k)))*(1.-smoothstep(.25,.6,blur));
      // The ledge above keeps the light off.
      flesh*=1.-.42*smoothstep(-.34,-.03,p.y)*(1.-smoothstep(-.02,-.005,p.y))*smoothstep(.1,.7,n.z);
    }
    // Old bruises, and moss that climbs out of the ground.
    flesh=mix(flesh,vec3(.50,.27,.12),smoothstep(.62,.84,wide*.8+.3*line-.06)*.45);
    float climb=smoothstep(fib*.0075,-.01,h-fib*(.0062*wide+.0024*line));
    flesh=mix(flesh,mix(vec3(.030,.090,.022),vec3(.16,.27,.045),nap),climb*.92);
    c=flesh*lux*1.06+flesh*shine*through*.10+mix(flesh,shine,.5)*edge*.16;
    c*=(.55+.45*smoothstep(-.02,.16,h))*(1.-.40*smoothstep(.24,.40,part));
    // Thin walls glow a little round a lamplit home.
    c+=flesh*vec3(1.,.40,.10)*(.07+.08*dark)*lamps*(.35+.65*wide);
  }else if(tag==${CAP}.){
    // c0 = round the cap, crown to lip, which colour + seed.
    float seed=seedOf(c0.b),kind=floor(c0.b),t=c0.g;
    float streak=texture2D(cloudy,vec2(c0.r*6.+seed,t*.34)).b,blotch=texture2D(cloudy,vec2(c0.r*2.+seed,t*.7+seed)).r;
    vec3 skin=capTone(kind,t+.30*(blotch-.5))*(.74+.42*streak);
    vec3 r=reflect(d,n);
    float gloss=pow(max(0.,dot(r,normalize(vec3(-.50,.74,.30)))),14.);
    vec2 w=kind<4.5&&kind!=2.?warts(c0.r,t,seed):vec2(0.,1.);
    c=skin*(lux*1.25+.02);
    c+=mix(skin,shine,.35)*(gloss*.42*(1.-.5*dark)+edge*(.34+.9*through));
    // The flesh near the lip is thin and lets the sun through.
    c+=skin*vec3(1.3,.85,.5)*shine*through*smoothstep(.55,1.,t)*.9*(1.-.6*wet);
    c=mix(c,vec3(1.,.93,.76)*w.y*(lux*1.15+.10+.10*through),w.x);
    c=mix(c,vec3(.92,.72,.42)*lux,smoothstep(.965,1.,t)*.75);
    if(kind>4.5)c+=vec3(.05,.52,.46)*(.10+.9*dark)*(.3+.7*t)*(.8+.2*sin(clock*.9+p.x*9.)),self=.5*dark;
  }else if(tag==${GILLS}.){
    // c0 = round the cap, stalk to lip, gills + seed.
    float count=floor(c0.b),seed=seedOf(c0.b),t=c0.g,fine=fwidth(c0.r)*count;
    float split=t>.56?2.:1.,x=c0.r*count;
    float g1=abs(fract(x)-.5)*2.,g2=abs(fract(x+.5)-.5)*2.;
    float blade=mix(smoothstep(.10,.75,g1),.55,smoothstep(.25,.9,fine));
    blade=max(blade,smoothstep(.56,.66,t)*mix(smoothstep(.35,.9,g2),.5,smoothstep(.2,.7,fine))*.8);
    vec3 fleshy=mix(vec3(.34,.135,.060),vec3(.98,.66,.36),blade);
    c=fleshy*(lux*.72+.06)*(.50+.62*t);
    c+=fleshy*shine*(.10+.30*t*t)*(1.-.6*wet)*(1.-.5*rise);
    // At night the gills keep a light of their own, and the lamps below
    // colour them from underneath.
    c+=vec3(.030,.42,.34)*blade*rise*(.18+.42*t)*(.85+.15*sin(clock*.8+p.x*4.+seed*30.));
    c+=fleshy*vec3(1.,.46,.14)*lamps*(1.-t)*(.30+.20*step(length(p-foot),1.6));
    self=.25*rise;
  }else if(tag==${PANE}.){
    // c0 = across, up, lamp + seed. A round window with a room behind it.
    vec2 q=c0.rg;float seed=seedOf(c0.b),on=lit(floor(c0.b),seed),rr=length(q),e=fwidth(rr)*1.1;
    vec3 side=normalize(cross(vec3(0.,1.,0.),n)),in3=d/max(.25,-dot(d,n));
    vec2 deep=q+vec2(dot(in3,side),in3.y)*.55;
    float warm=exp(-dot(deep-vec2(.1,.25),deep-vec2(.1,.25))*1.5);
    vec3 room=mix(vec3(.50,.115,.020),vec3(1.50,.88,.30),warm);
    vec2 m=deep*1.3-vec2(.55*sin(clock*.23+seed*60.),-.25+.03*abs(sin(clock*2.+seed*30.)));
    room*=1.-.72*guest(m,.10+.05*away)*step(.45,seed);
    vec3 glass=airTone(reflect(d,n))*.55+vec3(.020,.030,.035);
    c=mix(glass,room*(.80+.35*lamps),on)+airTone(reflect(d,n))*edge*.35;
    float bar=min(abs(q.x),abs(q.y)),frame=max(1.-smoothstep(.075-e,.075+e,bar),smoothstep(.76-e,.76+e,rr));
    vec3 oak=mix(vec3(.170,.066,.026),vec3(.44,.205,.080),texture2D(cloudy,q*.35+seed).b)*(lux*1.2+.05+vec3(.35,.14,.03)*on*smoothstep(1.,.70,rr));
    oak*=.60+.65*smoothstep(1.,.88,rr);
    c=mix(c,oak,frame);self=on*.55*(1.-frame);
  }else if(tag==${HATCH}.||tag==${DOOR}.){
    // c0 = across, up, lamp + seed. Planks under a round arch.
    vec2 q=c0.rg;float seed=seedOf(c0.b),x=q.x*2.6,gap=abs(fract(x)-.5)*2.,e=fwidth(x)*1.5;
    float body=texture2D(cloudy,vec2(floor(x)*.21+seed+q.x*.5,q.y*.22)).b;
    vec3 oak=mix(vec3(.235,.085,.028),vec3(.62,.285,.095),body)*(.80+.30*hash(vec2(floor(x),seed*9.)));
    oak*=1.-.62*smoothstep(1.-.16-e,1.,gap);
    // The same arch as the outline, drawn a little smaller for the frame.
    float arch=max(abs(q.x),length(vec2(q.x,max(0.,q.y-.95)*1.0)));
    float jamb=tag==${HATCH}.?smoothstep(.74,.80,arch):smoothstep(.88,.93,arch)*.5;
    oak=mix(oak,vec3(.145,.055,.024)*(.8+.6*body),jamb);
    c=oak*(lux*1.25+.04);
    for(int i=0;i<2;i++){float y=abs(q.y-(i==0?.34:1.22)),z=(1.-smoothstep(.055,.085,y))*(1.-jamb)*step(q.x,.25);c=mix(c,vec3(.060,.052,.050)*(lux+.25*edge+.1),z);}
    vec2 o=q-vec2(.0,.98);float peep=length(o),on=lit(floor(c0.b),seed);
    vec3 eye=mix(airTone(reflect(d,n))*.5,mix(vec3(.80,.26,.05),vec3(1.5,.90,.32),exp(-peep*peep*9.)),on);
    c=mix(c,vec3(.13,.05,.02)*(lux+.1),1.-smoothstep(.32,.35,peep));
    c=mix(c,eye,(1.-smoothstep(.235,.265,peep))*step(.035,abs(o.x))*step(.035,abs(o.y)));
    float knob=length(q-vec2(.48,.62));
    c=mix(c,vec3(.95,.58,.16)*(lux+.25),1.-smoothstep(.07,.10,knob));
    c+=vec3(.55,.20,.045)*on*lamps*exp(-q.y*2.6)*.30;
  }else if(tag==${LAND}.||tag==${MOSS}.||tag==${CUT}.){
    vec2 q=p.xz-p.y*vec2(.62,.95);
    float clump=texture2D(cloudy,q*.55).r,tuft=texture2D(cloudy,q*2.3).g,speck=texture2D(cloudy,q*6.7).b;
    vec3 green=mix(vec3(.012,.052,.018),vec3(.150,.285,.040),smoothstep(.22,.80,speck*.50+.55*tuft));
    green=mix(green,vec3(.29,.33,.050),smoothstep(.55,.80,clump)*.55*tuft*1.6);
    c=green*(lux*1.55+.02)*(.55+.75*speck)+mix(vec3(.16,.28,.06),shine*.35,.5)*edge*.30*(.5+speck);
    if(tag!=${MOSS}.){
      // Steep ground shows the soil, with stones and roots in it.
      float layer=texture2D(cloudy,vec2(p.x*.7+p.z*.6,p.y*3.1)).r,crumb=texture2D(cloudy,vec2(p.x+p.z,p.y)*3.3).g;
      vec3 soil=mix(vec3(.075,.036,.020),vec3(.300,.155,.070),crumb*.6+.5*layer)*(.6+.7*nap);
      float steep=tag==${CUT}.?smoothstep(.00,.05,c0.r-.05*tuft-.03*clump):smoothstep(.60,.30,n.y+.42*(tuft-.5)+.30*(clump-.5))*.85;
      c=mix(c,soil*(lux*1.2+.02),steep*.94);
      // Threads of the great mushrooms run through the soil and carry light.
      float a=abs(texture2D(cloudy,vec2(p.x+p.z,p.y)*.62).r-texture2D(cloudy,vec2(p.x-p.z,p.y)*.71+.37).g);
      c+=vec3(.05,.50,.40)*(1.-smoothstep(0.,.016,a))*steep*(.10+.90*smoothstep(.55,1.,sin(p.x*3.1+p.y*2.2-clock*.8+4.*crumb)))*(.25+.75*dark);
      // Trodden earth in front of every door.
      if(tag==${LAND}.){
        c=mix(c,vec3(.34,.200,.090)*(.7+.5*speck)*lux,(1.-steep)*smoothstep(.30,.75,c0.g+.5*(tuft-.5))*.6);
        c+=vec3(1.,.44,.12)*c0.g*c0.g*(.02+.12*dark)*(.2+1.1*speck*tuft)*(1.-.75*steep);
        c*=.36+.64*c0.r;
      }
    }else c*=.55+.45*c0.r;
  }else if(tag==${FERN}.){
    c=c0*(lux*1.45+.04)+c0*vec3(1.3,1.15,.55)*shine*through*.95*(1.-.6*wet)+mix(c0,shine,.4)*edge*.22;
    c*=.42+.58*smoothstep(.0,.30,part);
  }else if(tag==${BUTTON}.){
    // Small mushrooms carry their own colour. The blue ones light up.
    float blue=step(c0.r*1.4,c0.b);
    c=c0*(lux*1.35+.05)*(.62+.38*n.y)+c0*shine*through*.5+mix(c0,shine,.4)*edge*.3;
    c+=c0*blue*(.15+.60*dark)*(.25+.75*smoothstep(-.3,.9,n.y))*(.8+.2*sin(clock*1.1+p.x*7.+p.z*5.));self=.5*blue*dark;
  }else if(tag==${SHELF}.||tag==${DECK}.){
    // Bracket fungus: zones of velvet that follow its edge. q = metres from
    // that edge, under = the gilled side.
    bool deck=tag==${DECK}.;
    float seed=deck?.37:c0.g,x=p.x-foot.x+.114;
    float side=max(0.,c0.r),front=max(0.,c0.g),q=deck?max(0.,-log(exp(-30.*side)+exp(-30.*front))/30.):(1.-c0.r)*.13;
    float under=deck?smoothstep(1.05,1.5,c0.b):1.-smoothstep(.0,.3,n.y);
    float wob=texture2D(cloudy,p.xz*1.3+seed).r-.5,fine=texture2D(cloudy,p.xz*5.+seed).b,pile=texture2D(cloudy,p.xz*19.+seed).g;
    float z=(q+.030*wob)*44.+seed*5.,k=floor(z),f=fract(z),soft=fwidth(z);
    float h0=hash(vec2(k,3.)),h1=hash(vec2(k+1.,3.)),h=mix(h0,h1,smoothstep(.70,1.,f));
    vec3 zone=mix(vec3(.30,.055,.020),vec3(.88,.330,.060),h);
    zone=mix(zone,vec3(.05,.27,.22),step(.72,hash(vec2(k,9.)))*smoothstep(0.,.2,f)*(1.-smoothstep(.65,1.,f))*.8);
    vec3 heart=mix(vec3(.62,.235,.060),vec3(.86,.43,.145),fine);
    vec3 felt=mix(zone,heart,.06+.90*smoothstep(.035,.105,q+.05*wob));
    felt*=.80+.20*fine+.16*pile;
    // Where feet pass the velvet is worn smooth and pale.
    float lane=deck?exp(-pow((p.x-foot.x+.02)/.075,2.)):0.;
    felt=mix(felt,vec3(.96,.62,.30)*(.84+.22*fine),lane*.60);
    felt=mix(felt,vec3(.96,.79,.52),1.-smoothstep(.007,.017,q+.010*wob));
    // Every zone is a low ridge, and light runs over them as one leans.
    vec3 out1=deck?normalize(vec3(sign(x)*exp(-30.*side),0.,exp(-30.*front))+1e-4):vec3(0.);
    vec3 m=normalize(n+out1*.30*sin(f*6.2832)*(1.-lane)*(1.-smoothstep(.04,.11,q))*(1.-smoothstep(.3,.9,soft))+vec3(pile-.5,0.,fine-.5)*.30*(1.-under));
    float key=max(0.,dot(m,normalize(vec3(-.58,.66,.48))));
    vec3 lit0=lux*1.15+mix(vec3(.46,.32,.17),vec3(.05,.10,.16),dark)*(key-facing)*1.6+.05;
    c=felt*lit0;
    c+=mix(felt,shine,.5)*pow(1.-abs(dot(m,d)),3.)*.24;
    // Gills below. They fan out towards the rim and shine at night.
    float fan=deck?x*(62.-34.*smoothstep(.0,-.6,p.z)):(p.x+p.z*.4)*95.;
    float rib=mix(.60,smoothstep(.0,.80,abs(fract(fan)-.5)*2.),(1.-smoothstep(.25,.7,fwidth(fan)))*smoothstep(.006,.05,q)*.75);
    vec3 flesh=mix(vec3(.36,.140,.060),vec3(.86,.55,.29),rib)*(deck?.62+.38*smoothstep(.16,.0,q):1.);
    vec3 below=flesh*(lux*.85+.07)+flesh*shine*.12+vec3(.035,.46,.37)*rib*rise*.20*(.4+.6*pile)+flesh*vec3(1.,.44,.12)*lamps*.10;
    c=mix(c,below,under);
    // The growing lip is thin and keeps a little light of its own.
    float lip=(1.-smoothstep(.004,.020,q))*(1.-under*.6);
    c+=lip*(mix(vec3(1.,.66,.30)*.07,vec3(.10,.50,.42)*.26,rise)+shine*through*.3);
    if(deck){
      float up=1.-under;
      vec3 warm=felt*vec3(1.20,.66,.26);
      c+=warm*dark*up*.16;
      ${POSTS.map((list,home)=>list.map(([s,z])=>`{vec2 o=vec2(p.x-foot.x+.114-(${(s*.207).toFixed(3)}),p.z-(${(z+.008).toFixed(3)}));c+=warm*exp(-dot(o,o)*${home?'95.':'75.'})*(.14+.62*dark)*up*${home?'home':'(1.-home)'};}`).join('')).join('')}
      float door=length(vec2(p.x-foot.x,(p.z-mix(-.70,-.07,home))*.62));
      c+=warm*(.20+.5*welcome+.38*dark)*exp(-door*door*20.)*up;
      float guests=clamp(floor((foot.x-p.x-.093)/.076+.5),0.,2.);
      float feet=length(vec2(p.x-foot.x+.093+guests*.076,1.3*(p.z-foot.z+.097)));
      c*=mix(1.,.55+.45*smoothstep(.006,.034,feet),home*up);
    }
  }else if(tag==${HALL}.){
    // A warm round room, and at its back a second way in to the lamps.
    float deep=smoothstep(.01,.24,c0.r);
    vec2 h=vec2(p.x-foot.x,p.y);
    float rib=.5+.5*cos(atan(h.x,h.y+.02)*26.);
    c=mix(vec3(.52,.145,.034),vec3(1.05,.48,.130),deep)*(.66+.34*welcome+.20*dark)*(.95+.05*rib);
    float wall=smoothstep(.198,.205,c0.r),arch=length(vec2(h.x,max(0.,h.y-.060)*.95)),e=fwidth(arch)+1e-4;
    float inner=(1.-smoothstep(.040-e,.040+e,arch))*wall,ring=(1.-smoothstep(.049-e,.049+e,arch))*wall-inner;
    c=mix(c,vec3(.30,.100,.030),ring);
    c=mix(c,mix(vec3(1.25,.62,.19),vec3(1.45,1.05,.52),exp(-dot(h-vec2(0.,.055),h-vec2(0.,.055))*900.)),inner);
    c*=.62+.38*smoothstep(-.01,.035,p.y);self=.8;
  }else if(tag==${LIP}.){
    // c0 = along the arch, round it, 1 on the thin inner lip.
    float body=texture2D(cloudy,vec2(c0.r*.9,c0.g*.22)).b;
    float turn=abs(fract(c0.r*19.+c0.g)-.5)*2.,cut=smoothstep(.0,.35,turn);
    vec3 oak=mix(vec3(.20,.066,.022),vec3(.66,.300,.100),body)*mix(.45+.55*cut,1.,c0.b);
    oak=mix(oak,vec3(1.,.66,.30),c0.b*.7);
    c=oak*(lux*1.2+.05)+oak*vec3(1.6,.70,.20)*(.25+.6*welcome+.4*dark)*smoothstep(.6,-.5,n.z)+vec3(.5,.3,.14)*edge*.25;
  }else if(tag==${BEACON}.){
    // c0 = foot to crown, round, lamp + seed. Light fills the cap from inside.
    float seed=seedOf(c0.b),on=lit(floor(c0.b),seed),t=c0.r,cap=smoothstep(.40,.47,t);
    vec3 skin=mix(vec3(1.,.82,.56),mix(vec3(.62,.060,.026),vec3(.95,.290,.060),t),cap);
    c=skin*(lux*1.2+.05)+mix(skin,shine,.4)*edge*.35;
    vec3 glow=mix(vec3(1.10,.30,.045),vec3(1.60,.95,.34),pow(abs(dot(n,d)),1.5));
    c=mix(c,glow*(.90+.10*sin(clock*1.7+seed*40.)),on*mix(.35,.80,cap)*(.62+.38*dark));
    self=.5*on;
  }else if(tag==${LANTERN}.){
    // Paper husks with a light inside. c0 = round, top to tip, lamp + seed.
    float seed=seedOf(c0.b),on=lit(floor(c0.b),seed),rib=abs(fract(c0.r*5.)-.5)*2.,v=c0.g;
    float vein=texture2D(cloudy,vec2(c0.r*3.+seed,v*.5)).b;
    vec3 husk=mix(vec3(.92,.300,.050),vec3(.60,.090,.030),smoothstep(.72,1.,rib))*(.72+.45*vein);
    c=husk*(lux*1.1+.05)+husk*shine*through*.7;
    float flame=exp(-pow((v-.52)*2.6,2.));
    c+=mix(vec3(.85,.16,.020),vec3(1.55,.80,.22),flame*(.4+.6*abs(dot(n,d))))*on*(.35+.85*flame)*(.72-.30*smoothstep(.75,1.,rib)+.25*vein)*(.55+.45*lamps)*(.94+.06*sin(clock*3.+seed*40.));
    c=mix(c,vec3(.10,.17,.05)*lux,smoothstep(.10,.04,v));self=on*.7;
  }else if(tag==${ROPE}.||tag==${ROOT}.||tag==${PEBBLE}.){
    c=c0*(lux*1.30+.03)*(.66+.55*nap)+mix(c0,shine,.5)*edge*.20;
    if(tag==${ROOT}.)c=mix(c,vec3(.07,.15,.030)*lux*(.6+nap),smoothstep(.35,.95,n.y)*smoothstep(.40,.62,grain));
  }else if(tag==${DRIFT}.){
    c=c0*(.5+1.5*smoothstep(-.2,.7,sin(clock*(.9+.4*part)+part*190.)))*mix(.9,1.5,dark);self=.7;
  }else c=c0*lux;
  // Doorlight on everything close to the way in.
  if(tag!=${HALL}.&&tag!=${DECK}.&&tag!=${CAP}.&&tag!=${DRIFT}.){
    vec3 door=p-vec3(foot.x-.03,.07,mix(-.69,-.02,home));
    c+=(c*.9+.035)*vec3(1.,.44,.13)*exp(-dot(door,door)*10.)*(.6+1.6*welcome+1.1*dark);
  }
  // Air between here and there. Mist fills the bottom of the valley.
  if(p.z<0.){
    float reach=max(0.,length(vec3(p.x*.7,p.y*.5,p.z))-1.1);
    float f=1.-exp(-reach*(.055+.060*weather.y+.10*wet));
    if(f>0.)c=mix(c,airTone(normalize(vec3(d.x,max(d.y,-.10),d.z))),f*(1.-.55*self));
    // Each layer of air only costs something where it can be seen.
    if(away>1.3&&p.y<${(MIST+.80*.64+.35).toFixed(2)}){
      float roll=texture2D(cloudy,p.xz*vec2(.13,.20)+vec2(.0050,.0013)*clock).r*.66+texture2D(cloudy,p.xz*.52-vec2(.0080,.0020)*clock).g*.38;
      float level=${MIST}+.80*(roll-.40);
      float lake=smoothstep(level+.34,level-.16,p.y)*smoothstep(1.3,3.2,away);
      vec3 milk=airTone(normalize(vec3(d.x,.05,d.z)))*mix(.80,1.14,smoothstep(.35,.75,roll));
      c=mix(c,milk,lake*(.74+.16*weather.y)*(1.-.5*self));
    }
    if(away>.6)c+=shine*beams(d)*mix(.09,.06,dark)*smoothstep(.6,5.,away);
  }
`;
export function groveMaterial(uniforms,options={}){
  return paint(uniforms,head,motion+toRay,living+wash,options,head+air+helpers);
}
