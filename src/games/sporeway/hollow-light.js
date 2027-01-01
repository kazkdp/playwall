import { DoubleSide,ShaderMaterial } from 'three';
import { paint } from './craft.js';
import { toRay,wash } from './ocean-light.js';

// Light, air and every material of Bluebell Hollow. The moon, the stars and
// the mist lying in the valley are worked out along the view ray. Petals and
// bulbs are thin: whatever burns inside them shows through.
export const PETAL=1,STALK=2,BLADE=3,EARTH=4,MEAD=5,SPRIG=6,MOSS=7,BULB=8,HALL=9,DOOR=10,DECK=11,SNAIL=12,
  SHELL=13,SHINE=14,DRIFT=15,ROOT=16,CAP=17,STAMEN=18,PEBBLE=19,DRIP=20;
// Where the mist lies in the valley, from the sill.
export const MIST=-.60;

const head=`
  uniform float veil,wind,home;
  uniform sampler2D cloudy;
  uniform vec3 foot;
  varying vec3 ray,eyeAt;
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
const sky=`
  vec3 heavens(vec3 d){
    float dark=sunPath.w,clear=1.-.92*weather.x;
    vec3 c=airTone(d),m=moonDir();
    vec2 uv=d.xy/(1.15-d.z);
    // A pale river of stars leans across the valley.
    float broad=texture2D(cloudy,uv*.90+vec2(.37,.11)).r,fine=texture2D(cloudy,uv*2.9+.3*broad).g;
    float band=uv.y-.46+.62*uv.x+.20*(broad-.5);
    float river=exp(-band*band*26.)*smoothstep(.22,.85,fine*.6+broad*.5);
    float deep=smoothstep(.45,1.,dark)*clear;
    c+=(vec3(.10,.13,.34)+vec3(.20,.09,.22)*fine)*river*deep*.62;
    vec2 grid=uv*78.,cell=floor(grid);
    float k=fract(52.98*fract(dot(cell,vec2(.06711,.00584))));
    vec2 spot=fract(grid)-.5-.6*(vec2(fract(k*47.),fract(k*91.))-.5);
    float aa=clamp(fwidth(grid.x),.05,.4);
    c+=mix(vec3(.72,.86,1.),vec3(1.,.84,.70),fract(k*29.))*step(.72-.20*river,k)*(1.-smoothstep(0.,aa*1.25,length(spot)))*(.06/aa)
      *(.35+1.6*pow(fract(k*313.),4.))*smoothstep(.04,.34,d.y)*(.15+.85*dark)*clear*(.72+.28*sin(clock*1.5+k*120.));
    // The moon is huge and close, so its seas and its bright rays are clear.
    const float R=.185;
    float b=dot(d,m),disc=b*b-1.+R*R,e=fwidth(disc)+1e-5,body=smoothstep(-e,e,disc)*step(0.,b);
    if(body>0.){
      vec3 n=(d*(b-sqrt(max(disc,0.)))-m)/R;
      float seas=texture2D(cloudy,n.xy*.19+vec2(.61,.23)).r,marks=texture2D(cloudy,n.xy*.62+.12*seas).g;
      float sea=smoothstep(.40,.64,seas*.72+marks*.30);
      vec2 q=n.xy-vec2(.22,-.55);float spoke=texture2D(cloudy,normalize(q)*.9+.3).b;
      vec3 rock=mix(vec3(.50,.53,.66),vec3(1.02,.98,.90),sea)*(.90+.18*marks);
      rock+=.22*smoothstep(.55,.75,spoke)*exp(-length(q)*2.6);
      rock*=.74+.30*smoothstep(-.2,.9,dot(n,normalize(vec3(-.45,.5,.75))));
      rock*=mix(vec3(1.),vec3(1.10,.72,.54),clamp(1.25-1.6*dark,0.,1.));
      c=mix(c,rock*1.18+airTone(d)*.10,body*clear*smoothstep(-.04,.10,d.y));
    }
    // Long feathers of cloud pass in front of it and take its light.
    float a=texture2D(cloudy,vec2(uv.x*.55+.0016*clock,uv.y*2.1)).r,f=texture2D(cloudy,vec2(uv.x*1.6-.0019*clock+.2*a,uv.y*5.4)).g;
    float cover=smoothstep(.50-.22*weather.x,.82,a*.68+f*.38)*smoothstep(.02,.20,d.y);
    float near=pow(max(0.,b),14.);
    vec3 cloud=airTone(d)*mix(.66,1.05,f)+silver()*(near*.40+.010)*smoothstep(.75,.35,a);
    c=mix(c,cloud,cover*(.36+.56*weather.x));
    return c+silver()*beams(d)*mix(.06,.055,dark);
  }
`;
const common=`
  precision highp float;
  uniform float clock,night,harvest,welcome;
  uniform vec4 sunPath,weather;
`;
export function hollowSky(uniforms,test){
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
  // One lamp for every home that has somebody in it.
  float lit(float k){return k<.5?0.:k<1.5?1.:max(weather.w,smoothstep(k-1.85,k-1.,weather.z));}
  // Mushroom threads run through the soil. Light travels along them.
  float threads(vec2 q){
    float a=texture2D(cloudy,q*.62).r-texture2D(cloudy,q*.71+.37).g;
    float b=texture2D(cloudy,q*1.55+.2).r-texture2D(cloudy,q*1.43+.61).g;
    return max(1.-smoothstep(.0,.014,abs(a)),.5*(1.-smoothstep(.0,.020,abs(b))));
  }
`;
const living=`
  vec3 p=local,d=normalize(ray);
  float tag=floor(id+.5),part=id-tag;
  bool inside=!gl_FrontFacing;
  if(inside)n=-n;
  vec3 moon=moonDir(),shine=silver();
  float dark=sunPath.w,gold=sunPath.z,wet=weather.x,away=max(0.,-p.z);
  float grain=texture2D(cloudy,p.xy*1.3+p.z*vec2(.9,1.1)).r;
  float nap=texture2D(cloudy,p.xy*6.1+p.zz*4.7).b;
  float edge=pow(1.-abs(dot(n,d)),3.);
  vec3 dome=mix(mix(vec3(.24,.27,.50),vec3(.40,.27,.42),gold),vec3(.085,.130,.310),dark)*(.66+.34*n.y);
  float facing=max(0.,dot(n,normalize(vec3(moon.x-.30,.72,.46))));
  float through=max(0.,dot(-n,normalize(vec3(moon.x,.30,-1.))));
  float pool=smoothstep(.34,.68,texture2D(cloudy,p.xy*.30+p.z*vec2(.19,-.16)+.0030*clock).g);
  vec3 lux=dome+shine*facing*(.22+.55*pool)*(1.-.6*wet);
  vec3 c0=pigment;
  float self=0.;
  // Underneath the turf the lamps of the bulbs are the only light.
  float buried=smoothstep(-.10,-.17,p.y)*step(p.z,.4)*smoothstep(-1.75,-1.45,p.z);
  vec3 hearth=home>.5?vec3(foot.x-.02,-.30,-.30):vec3(.62,-.50,-.30);
  float warmth=exp(-dot(p-hearth,p-hearth)*(home>.5?5.5:9.));
  vec3 ember=vec3(1.,.40,.10)*(warmth*(home>.5?.75+.5*welcome:.62));
  vec3 gloom=vec3(.085,.100,.190)*(.7+.5*n.y)+ember+vec3(.02,.20,.22)*(.35+.3*dark);
  lux=mix(lux,gloom,buried);
  if(tag==${PETAL}.){
    // c0 = petal.across, root to tip, and (which lamp).(which shade of blue).
    float across=fract(c0.r),u=abs(across-.5)*2.,t=c0.g,k=floor(c0.b),hue=fract(c0.b),on=lit(k);
    vec3 rich=mix(vec3(.070,.095,.72),vec3(.200,.070,.66),smoothstep(.15,.85,hue)),pale=mix(vec3(.25,.36,.98),vec3(.47,.30,.94),hue);
    float fibre=texture2D(cloudy,vec2(across*1.15+hue*3.,t*.16)).b,stripe=1.-smoothstep(.02,.20+.1*fibre,u);
    vec3 silk=mix(rich,pale,smoothstep(.50,1.,t)*.72+.30*(fibre-.35)*(1.-stripe)+.24*u*u);
    silk=mix(silk,rich*.62,stripe*(.55-.25*t));
    silk=mix(silk,vec3(.34,.36,.62),smoothstep(.10,.0,t)*.5);
    c=silk*(lux*1.12+.03)*(inside?.55:1.)*(1.-.55*on);
    // Moonlight comes straight through a petal. So does the lamp inside.
    c+=silk*shine*through*(.85-.45*stripe)*(1.-.6*wet);
    c+=mix(pale,shine,.25)*edge*(.20+.20*dark);
    float flame=exp(-pow((t-.42)*3.3,2.));
    vec3 lamp=mix(vec3(.50,.080,.30),vec3(1.15,.44,.090),flame*flame);
    float glowing=on*(.16+.95*flame)*(.80-.34*stripe+.30*fibre);
    if(on>.01&&!inside&&k>.5&&fract(hue*7.3+floor(c0.r)*.37)>.35){
      // Whoever lives here walks up and down by the lamp.
      vec2 m=vec2((across-.5)*1.9+.30*sin(clock*.27+hue*60.),(.66-t)*2.5-.03*abs(sin(clock*2.1+hue*30.)));
      glowing*=1.-.62*guest(m,.10+.05*away)*on;
    }
    c+=lamp*glowing*(inside?1.15:.34+.66*abs(dot(n,d)))*(.66+.34*dark+.25*abs(ring));
    self=on*.62;
  }else if(tag==${STAMEN}.){
    c=c0*(lux*.8+.16+.4*welcome)+c0*.18*dark;self=.3;
  }else if(tag==${STALK}.||tag==${BLADE}.){
    vec3 sap=mix(vec3(.030,.175,.120),vec3(.120,.330,.130),grain);
    if(tag==${BLADE}.){
      // c0 = across, root to tip, which leaf. Long straight veins.
      float u=(c0.r-.5)*2.,lines=texture2D(cloudy,vec2(c0.r*.9+c0.b,c0.g*.10)).b,fold=1.-smoothstep(.0,.10,abs(u));
      sap=mix(vec3(.008,.070,.072),vec3(.045,.215,.095),.55*c0.g+.45*grain);
      sap*=.45+1.0*lines;sap=mix(sap,vec3(.10,.30,.15),fold*.35);
      c=sap*lux*1.15+mix(vec3(.10,.46,.22),vec3(.05,.34,.32),dark)*through*(.25+.75*lines)*shine*(1.-.5*fold)*(1.-.6*wet);
      c+=shine*pow(max(0.,dot(reflect(d,n),normalize(vec3(moon.x,.55,-.25)))),12.)*(.16+.35*wet);
    }else{
      c=mix(sap,vec3(.16,.13,.36),smoothstep(.3,1.3,p.y)*.55)*lux*1.15*(.86+.28*nap);
      c+=vec3(.06,.20,.22)*through;
    }
    c+=mix(vec3(.10,.30,.35),shine,.4)*edge*.26;
  }else if(tag==${SPRIG}.){
    // Small flowers carry their own colour, k0 is the height up the stem.
    float gusty=wind*smoothstep(.55,1.,.5+.5*sin(p.x*.9-p.z*.7-clock*1.35));
    c=c0*(lux*1.22+.06)+c0*shine*through*.75+mix(c0,shine,.4)*edge*.38;
    c*=.50+.50*smoothstep(.0,.30,part);
    c+=c0*shine*gusty*.55;
    // After dark the youngest bells keep a little light of their own.
    c+=vec3(.05,.13,.62)*c0.b*dark*smoothstep(.30,.48,part)*(.30+.25*sin(clock*.6+p.x*3.+p.z*2.));
  }else if(tag==${MEAD}.||tag==${MOSS}.){
    vec2 q=tag==${MOSS}.?p.xy*1.15+p.z*vec2(.62,-.94):p.xz;
    float clump=texture2D(cloudy,q*.47).r,tuft=texture2D(cloudy,q*1.9+p.y).g,speck=texture2D(cloudy,q*5.3+p.yy*3.).b;
    vec3 green=mix(vec3(.006,.052,.046),vec3(.055,.205,.070),smoothstep(.25,.80,speck*.55+.5*tuft));
    c=green*(lux*1.25+.03)*(.62+.60*speck)+vec3(.10,.30,.26)*edge*.16;
    if(tag==${MEAD}.){
      // Further off the flowers close up into one blue haze.
      float haze=c0.r*smoothstep(.9,3.2,max(away,abs(p.x)*1.1-.4))*(.62+.55*smoothstep(.30,.62,clump));
      vec3 blue=mix(vec3(.070,.095,.58),vec3(.23,.14,.70),clump)*(.52+.9*tuft*speck*2.);
      c=mix(c,blue*(lux*1.15+.05)+shine*blue*.22,clamp(haze,0.,.94));
      c*=.42+.58*c0.g;
      if(home>.5&&away<2.){
        // The snail's trail, silver where the moon is on it.
        vec2 s=(q-vec2(-.34,-1.13))/vec2(.60,.37);
        float off=abs(length(s)-1.)*.42;
        float trail=(1.-smoothstep(.004,.040,off))*smoothstep(.40,.75,speck*.6+tuft*.5);
        c+=shine*trail*(.06+.22*pow(max(0.,dot(reflect(d,vec3(0.,1.,0.)),normalize(vec3(moon.x,.35,-1.)))),5.));
      }
    }else c*=.55+.45*c0.r;
  }else if(tag==${EARTH}.||tag==${ROOT}.||tag==${PEBBLE}.){
    bool soil=tag==${EARTH}.;vec2 at=soil?c0.rg:p.xy+p.z*vec2(.7,.9);
    float crumb=texture2D(cloudy,at*2.7).g,layer=texture2D(cloudy,at*vec2(.31,1.7)).r;
    if(soil)nap=texture2D(cloudy,at*6.1).b;
    vec3 base=tag==${EARTH}.?mix(vec3(.085,.046,.040),vec3(.27,.150,.095),crumb*.6+.5*layer):c0;
    if(tag==${PEBBLE}.)base=mix(base*.75,vec3(.050,.155,.085),smoothstep(.30,.75,n.y+.5*(crumb-.5))*.85);
    float cut=0.;
    if(soil){
      // Dark humus under the grass, then bands of clay with grit in them.
      float deep=-.100-p.y;
      base*=mix(.42,1.,smoothstep(.0,.085,deep+.05*(layer-.5)));
      base*=.78+.44*smoothstep(.42,.58,texture2D(cloudy,vec2(at.x*.5,at.y*6.+.25*crumb)).g);
      // Moss hangs over the edge in uneven tongues.
      float hem=.012+.052*smoothstep(.30,.75,texture2D(cloudy,vec2(p.x*1.9,.3)).r)+.016*texture2D(cloudy,vec2(p.x*9.,.7)).g;
      cut=step(-.01,p.z)*smoothstep(hem,hem-.007,deep);
      base=mix(base,mix(vec3(.010,.070,.050),vec3(.060,.22,.080),nap*.6+.5*crumb)*(1.1-.5*deep/hem),cut);
      base*=1.-.55*step(-.01,p.z)*(1.-cut)*smoothstep(hem+.016,hem,deep);
    }
    c=base*(lux*1.35+.02)*(.58+.72*nap*crumb*2.);
    if(tag==${ROOT}.)c*=.80+.35*smoothstep(.35,.65,texture2D(cloudy,vec2(p.y*3.,p.x*9.+p.z*9.)).g);
    c+=(ember*.5+vec3(.05,.08,.16))*edge;
    if(tag==${EARTH}.){
      c+=base*vec3(.10,1.1,1.0)*smoothstep(-.45,-1.05,p.y)*crumb*crumb*(.7+.4*dark)*.55;
      float web=threads(c0.rg)*buried*(1.-cut);
      float pulse=smoothstep(.55,1.,sin(p.x*3.1+p.y*2.2-clock*.85+4.*crumb));
      c+=vec3(.06,.60,.58)*web*(.16+.85*pulse*(.55+.55*dark)+.3*abs(ring))*(.35+.65*smoothstep(.02,.3,away));
    }
  }else if(tag==${BULB}.){
    // c0 = round the bulb, how far up it, which lamp. Paper over ivory.
    float turn=c0.r,h=c0.g,on=lit(floor(c0.b)),key=fract(c0.b);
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
    float lampAt=exp(-pow((h-.47)*3.1,2.)),front=abs(dot(n,d));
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
    self=.6*on;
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
    self=.3;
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
    self=.8;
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
    lux=mix(dome+shine*facing*(.30+.70*pool)*(1.-.6*wet),lux,buried);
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
    c+=airTone(normalize(vec3(d.x,.30,d.z)))*pow(1.-abs(dot(n,d)),4.)*.38*(1.-below);
    // At night the veins carry a little light towards the edge.
    c+=vec3(.10,.22,.95)*thread*dark*.10*(.6+.4*sin(p.z*16.-clock*1.1))*(1.-below);
    // Pollen where everybody walks, as fine as dust.
    float lane=1.-smoothstep(.10,.50,abs(w+.30*wander)),dust=texture2D(cloudy,p.xz*19.).b;
    c=mix(c,vec3(.62,.46,.40)*(lux+.06),top*lane*smoothstep(.35,.75,dust)*.16);
    float door=length(vec2(p.x-foot.x,(p.z-mix(-.68,-.07,home))*.75));
    c+=mix(vec3(.95,.34,.14),vec3(1.,.46,.14),home)*(.16+.55*welcome+.26*dark)*exp(-door*door*26.)*(.65+.5*fibre)*(1.-.5*vein)*(1.-below);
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
    float stripe=smoothstep(.30,.62,sin(c0.g*6.2831853*3.+.8)*.5+.5+.3*(grain-.5)),growth=.5+.5*sin(c0.r*130.+3.*grain);
    vec3 horn=mix(vec3(1.,.62,.30),vec3(.42,.12,.16),stripe);
    horn=mix(horn,vec3(.50,.26,.56),c0.b*.7);
    c=horn*lux*(.86+.20*growth)+horn*vec3(1.1,.62,.30)*(.20+.55*dark)*(.7+.3*growth);
    c+=shine*pow(max(0.,dot(reflect(d,n),normalize(vec3(-.35,.72,.55)))),26.)*.55+vec3(.9,.6,.7)*edge*.25;
    self=.25*dark;
  }else if(tag==${SHINE}.){
    vec3 r=reflect(d,n);
    c=c0*(lux+.10)+vec3(1.,.97,.92)*pow(max(0.,dot(r,normalize(vec3(-.30,.70,.55)))),50.)*.9+shine*edge*.2;
  }else if(tag==${DRIFT}.){
    // A bright heart in a dim halo.
    vec3 tint=c0.b<1.?vec3(1.,.62,.13):vec3(.34,1.,.86);
    float r=length(c0.rg);
    c=tint*(1.15-.65*r)+(tint+.4)*smoothstep(.7,.1,r);self=.7;
  }else if(tag==${CAP}.){
    // Little lamps of the burrow. c0 is their colour.
    // c0 = round the cap, how high, which colour. They glow from the gills.
    vec3 tint=c0.b<.99?vec3(.050,.62,.56):vec3(.16,.44,.88);
    float beat=.84+.16*sin(clock*1.1+p.x*5.+c0.b*9.),up=max(0.,c0.g),gill=smoothstep(.02,-.06,c0.g);
    vec3 top=tint*(.10+.16*n.y+.60*pow(1.-up,2.5))*(.75+.5*nap);
    vec3 glow=(tint*1.15+.05)*(.60+.40*sin(c0.r*6.2831853*22.))*(.55+.45*smoothstep(-1.,-.1,c0.g));
    c=mix(top*beat+tint*edge*.55,glow*beat,gill)*(.80+.45*dark);self=.5;
  }else if(tag==${DRIP}.){
    c=airTone(vec3(d.x,.3,d.z))*.7+vec3(.5,.7,.9)*edge+shine*pow(facing,8.);
  }else c=c0*lux;
  // Doorlight on everything close to the way in.
  if(buried<.5&&tag!=${PETAL}.&&tag!=${BULB}.&&tag!=${HALL}.&&tag!=${DECK}.){
    bool mossy=tag==${MEAD}.||tag==${MOSS}.;
    vec3 door=p-vec3(foot.x-.05,.06,mix(-.66,-.02,home));
    c+=(c0*.4+.10)*vec3(1.,.42,.14)*exp(-dot(door,door)*9.)*(.35+.9*welcome+.5*dark)*(mossy?0.:1.)
      +(mossy?1.:0.)*vec3(.115,.095,.030)*exp(-dot(door,door)*9.)*(.5+welcome+dark);
  }
  // Air between here and there. Mist fills the bottom of the hollow.
  if(p.z<0.&&buried<.99){
    float reach=max(0.,length(vec3(p.x*.7,p.y*.5,p.z))-.9);
    float f=1.-exp(-reach*(.060+.050*weather.y+.10*wet));
    if(f>0.)c=mix(c,airTone(normalize(vec3(d.x,max(d.y,-.10),d.z))),f*(1.-.5*self)*(1.-buried));
    // Each layer of air only costs something where it can be seen.
    if(away>1.9&&p.y<${(MIST+.95*.62+.35).toFixed(2)}){
      float roll=texture2D(cloudy,p.xz*vec2(.13,.20)+vec2(.0050,.0013)*clock).r*.66+texture2D(cloudy,p.xz*.52-vec2(.0080,.0020)*clock).g*.38;
      float level=${MIST}+.95*(roll-.42);
      float lake=smoothstep(level+.34,level-.10,p.y)*smoothstep(1.9,3.4,away);
      vec3 milk=airTone(normalize(vec3(d.x,.06,d.z)))*mix(.86,1.16,smoothstep(.35,.75,roll))+shine*.10*pow(max(0.,dot(normalize(vec3(d.x,moon.y,d.z)),moon)),9.);
      c=mix(c,milk,lake*(.80+.16*weather.y)*(1.-.4*self));
    }
    if(away>.8)c+=shine*beams(d)*mix(.06,.07,dark)*smoothstep(.8,5.,away);
  }
`;
export function hollowMaterial(uniforms,options={}){
  return paint(uniforms,head+fields,motion+toRay,living+wash,options,head+fields+air+helpers);
}
