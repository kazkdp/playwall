import { DoubleSide,ShaderMaterial } from 'three';
import { paint } from './craft.js';
import { toRay,wash } from './ocean-light.js';

// Light, air and every solid material of Dandelion Meadow. The sun stands
// low behind everything, so stalks, leaves and petals are lit from the back
// and glow. The shade between the plants stays deep and green.
export const PETAL=1,STALK=2,LEAF=3,MEAD=4,SPRIG=5,MOSS=6,BUD=7,HALL=8,DOOR=9,DECK=10,BLOOM=11,TUBE=12,
  HEART=13,THREAD=14,SHINE=15,DRIFT=16,LADY=17,PEBBLE=18;
// Bright things roll off softly, so the sun never burns a hole in the view.
export const TO_RAY=toRay,WASH='c=mix(c,.62+.38*(1.-exp((.62-c)/.38)),step(.62,c));'+wash;

export const HEAD=`
  uniform float veil,wind,home,low;
  uniform sampler2D cloudy;
  uniform vec3 foot;
  varying vec3 ray,eyeAt;
`;
// Everything that grows leans together: further up it leans more, and the
// plants beside the path hold still.
export const LEAN=`
  vec3 lean(vec3 p){
    // Whatever stands at the glass holds still: the frame has to stay on the
    // edge of its window, also in a gust.
    float k=max(0.,p.y-low)*smoothstep(.50,1.25,length(vec2(p.x-foot.x,p.z+.35)))*(1.-smoothstep(-.20,-.05,p.z));
    float t=clock*.52+p.z*.45+p.x*.30;
    float g=wind*(.62+.38*sin(p.x*.9-p.z*.7-clock*1.35));
    return k*vec3(.009*sin(t)+.060*g,-.010*g,.007*cos(t*.83)+.012*g);
  }
`;
export const AIR=`
  vec3 sunDir(){return normalize(vec3(sunPath.x,sunPath.y,-1.));}
  vec3 sunTone(){return mix(vec3(1.10,.92,.62),vec3(1.34,.58,.20),sunPath.z)*(1.-.62*sunPath.w);}
  // One lamp for every home that has somebody in it.
  float lit(float k){return k<.5?0.:k<1.5?1.:max(weather.w,smoothstep(k-1.85,k-1.,weather.z));}
  // The colour of far air. Distant plants melt into exactly this.
  vec3 airTone(vec3 d){
    float gold=sunPath.z,dark=sunPath.w,glow=max(0.,dot(d,sunDir()));
    vec3 zenith=mix(mix(vec3(.010,.080,.300),vec3(.030,.045,.210),gold),vec3(.007,.012,.070),dark);
    vec3 middle=mix(mix(vec3(.045,.205,.430),vec3(.190,.135,.300),gold),vec3(.035,.030,.140),dark);
    vec3 rim=mix(mix(vec3(.26,.44,.50),vec3(.74,.30,.120),gold),vec3(.42,.120,.170),dark);
    vec3 base=mix(mix(vec3(.14,.28,.22),vec3(.34,.17,.10),gold),vec3(.085,.055,.120),dark);
    vec3 c=mix(middle,zenith,smoothstep(.12,.85,d.y));
    c=mix(c,rim,exp(-abs(d.y-.04)*(d.y>.04?4.6:3.))*(.55+.45*pow(glow,3.)));
    c=mix(c,base,smoothstep(.0,-.5,d.y));
    return c+sunTone()*(.050*pow(glow,5.)+.13*pow(glow,34.));
  }
  // Sunbeams fan out between the great heads and turn very slowly.
  float beams(vec3 d){
    vec2 s=d.xy/max(.12,-d.z)-sunPath.xy;
    float far=length(s);vec2 w=s/max(.001,far);
    float a=texture2D(cloudy,w*.29+vec2(.0010,.0008)*clock).r,b=texture2D(cloudy,w*.81-vec2(.0015,.0010)*clock).g;
    return smoothstep(.42,.80,a*.62+b*.44)*exp(-far*.95)*smoothstep(.04,.22,far);
  }
`;
const sky=`
  vec3 heavens(vec3 d){
    float gold=sunPath.z,dark=sunPath.w;
    vec3 c=airTone(d),s=sunDir(),shine=sunTone();
    float toward=max(0.,dot(d,s));
    vec2 uv=d.xy/(1.15-d.z);
    // Stars come out over the last of the sunset.
    if(dark>.25){
      vec2 grid=uv*70.,cell=floor(grid);
      float k=fract(52.98*fract(dot(cell,vec2(.06711,.00584))));
      vec2 spot=fract(grid)-.5-.6*(vec2(fract(k*47.),fract(k*91.))-.5);
      float aa=clamp(fwidth(grid.x),.05,.4);
      c+=vec3(.80,.88,1.)*step(.74,k)*(1.-smoothstep(0.,aa*1.25,length(spot)))*(.06/aa)
        *(.3+1.5*pow(fract(k*313.),4.))*smoothstep(.16,.50,d.y)*smoothstep(.25,.6,dark)*(.75+.25*sin(clock*1.5+k*120.));
    }
    // Towers of cloud stand along the horizon, feathers pass high above.
    vec2 q=vec2(uv.x*.62+.0009*clock,uv.y*1.05+.31),to=normalize(s.xy/(1.15-s.z)-uv+.0001)*.035;
    float big=texture2D(cloudy,q).r*.66+texture2D(cloudy,q*2.7+.13).g*.27+texture2D(cloudy,q*4.9).b*.15;
    float lee=texture2D(cloudy,q+to).r*.66+texture2D(cloudy,(q+to)*2.7+.13).g*.27+.075;
    float tower=smoothstep(.63,.86,big+.14*smoothstep(.34,.0,uv.y)-.34*smoothstep(.10,.62,uv.y))*smoothstep(-.02,.05,d.y);
    float open=clamp(.5+(big-lee)*4.2,0.,1.);
    vec3 shade=mix(mix(vec3(.20,.33,.47),vec3(.27,.16,.28),gold),vec3(.085,.065,.160),dark);
    vec3 white=mix(vec3(.66,.72,.74),vec3(.90,.40,.20),gold)*(1.-.66*dark);
    vec3 cloud=mix(shade,white,open*.80)+shine*pow(toward,16.)*.20*(1.-smoothstep(.72,.92,big));
    c=mix(c,mix(cloud,airTone(d),.30*exp(-max(0.,d.y)*7.)),tower*.86);
    float a=texture2D(cloudy,vec2(uv.x*.50+.0016*clock,uv.y*2.3)).r,f=texture2D(cloudy,vec2(uv.x*1.4-.0019*clock+.2*a,uv.y*6.1)).g;
    c=mix(c,white*.92+shine*pow(toward,14.)*.3,smoothstep(.52,.80,a*.66+f*.40)*smoothstep(.14,.42,d.y)*.26*(1.-tower));
    // The sun itself, soft enough to look towards.
    c+=shine*(smoothstep(.9975,.9986,toward)*1.1+.50*pow(toward,420.)+.10*pow(toward,30.));
    return c+shine*beams(d)*.10;
  }
`;
const common=`
  precision highp float;
  uniform float clock,night,harvest,welcome;
  uniform vec4 sunPath,weather;
`;
export function meadowSky(uniforms,test){
  return new ShaderMaterial({...test,uniforms,side:DoubleSide,depthWrite:false,
    vertexShader:HEAD+`
      void main(){
        vec3 p=position;
        ${toRay}
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_Position.z=gl_Position.w*.99999;
      }`,
    fragmentShader:common+HEAD+AIR+sky+`
      void main(){
        vec3 c=heavens(normalize(ray));
        ${WASH}
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`});
}

// Where the great flower of the home springs from, and how it is tipped.
const CROWN={y:.425,z:-.470,r:.150,long:.335,tilt:.30};
const f=x=>x.toFixed(4);
const motion=`
  float tag0=floor(part+.5),k0=part-tag0;
  if(tag0==${BLOOM}.){
    // One petal: position holds (across, root to tip, layer), pigment the
    // way it points. It stands straight up in the bud and arches out.
    vec3 w=position+vec3(0.,0.,40.);
    float lay=w.z,t=w.y,round=pigment.r,key=pigment.g;
    float open=clamp((.14+.86*max(weather.w,smoothstep(0.,12.,weather.z)))*1.5-lay*.5,0.,1.);
    open=clamp(open+.03*sin(clock*.8+key*6.),0.,1.);
    float a=mix(.05+.10*key-.12*(1.-lay),mix(1.04,.10,lay),open),b=mix(.10,mix(.62,.30,lay),open)+.10*(key-.5);
    float len=${f(CROWN.long)}*mix(1.,.74,lay)*(.90+.14*key)*(.80+.20*open);
    float h=(sin(a+b*t)-sin(a))/b*len,r=(cos(a)-cos(a+b*t))/b*len+${f(CROWN.r)}*(1.-.92*lay);
    float half0=.0125*(1.-.3*lay)*pow(max(.0001,sin(3.14159*min(1.,.22+.74*t))),.45);
    vec3 out0=vec3(sin(round),0.,cos(round)),side=vec3(cos(round),0.,-sin(round));
    float th=a+b*t;
    p=out0*r+side*w.x*half0+vec3(0.,h-.006*w.x*w.x,0.);
    n=normalize(out0*-cos(th)+vec3(0.,sin(th),0.)+side*w.x*.35);
    float ca=cos(${f(CROWN.tilt)}),sa=sin(${f(CROWN.tilt)});
    p.yz=vec2(p.y*ca-p.z*sa,p.y*sa+p.z*ca);n.yz=vec2(n.y*ca-n.z*sa,n.y*sa+n.z*ca);
    p+=vec3(foot.x,${f(CROWN.y)},${f(CROWN.z)});
    p.x+=.010*sin(clock*.9+round)*t+.05*wind*t*t;
    p.z=min(p.z,-.012);
  }else if(tag0==${SPRIG}.){
    // k0 is the height up the stem. Waves of wind cross the whole valley.
    float gusty=.5+.5*sin(p.x*.9-p.z*.7-clock*1.35);
    p.x+=k0*(.030*sin(clock*1.3+p.x*2.1+p.z*3.)+.22*wind*gusty);
    p.z+=k0*.022*cos(clock*1.05+p.x*3.+p.z*1.7);
    p.y-=k0*.05*wind*gusty;
  }else if(tag0==${DRIFT}.){
    float s=(k0+.5)*83.,u=clock*(.14+.08*fract(s*3.))+s;
    p+=vec3(.16*sin(u)+.05*sin(u*2.7+s)+.3*wind,.10*sin(u*.77+s*2.)+.03*sin(u*3.1),.13*cos(u*.9+s));
  }else if(tag0==${LADY}.||tag0==${SHINE}.&&k0>.2){
    // She walks up her stalk, turns round at the top and comes down again.
    float u=clock*.0125,way=abs(fract(u)-.5)*2.,turned=smoothstep(.485,.515,fract(u))-smoothstep(.985,1.,fract(u))+1.-smoothstep(0.,.015,fract(u));
    float spin=3.14159*turned+.16*sin(clock*.9);
    vec2 q=vec2(p.x*cos(spin)-p.y*sin(spin),p.x*sin(spin)+p.y*cos(spin));
    vec2 m=vec2(n.x*cos(spin)-n.y*sin(spin),n.x*sin(spin)+n.y*cos(spin));
    float y=mix(${f(.30)},-.42,way),a=.25+.5*sin(y*5.);
    vec3 out1=vec3(sin(a),0.,cos(a)),side1=vec3(cos(a),0.,-sin(a));
    pigment=tag0==${LADY}.?position*20.:pigment;
    p=vec3(bug.x,y,bug.y)+out1*(bug.z+p.z)+side1*q.x+vec3(0.,q.y,0.);
    n=out1*n.z+side1*m.x+vec3(0.,m.y,0.);
  }else if(tag0==${PETAL}.||tag0==${STALK}.||tag0==${LEAF}.||tag0==${HEART}.||tag0==${THREAD}.||tag0==${TUBE}.)p+=lean(p);
  if(tag0==${BLOOM}.||tag0>=${SHINE}.)local=p;
`;
const fields=`
  uniform vec3 bug;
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
const living=`
  vec3 p=local,d=normalize(ray);
  float tag=floor(id+.5),part=id-tag;
  bool inside=!gl_FrontFacing;
  if(tag==${BLOOM}.?dot(n,d)>0.:inside)n=-n;
  vec3 sun=sunDir(),shine=sunTone();
  float dark=sunPath.w,gold=sunPath.z,away=max(0.,-p.z);
  float grain=texture2D(cloudy,p.xy*1.3+p.z*vec2(.9,1.1)).r;
  float nap=texture2D(cloudy,p.xy*6.1+p.zz*4.7).b;
  float edge=pow(1.-abs(dot(n,d)),3.),fine0=length(fwidth(p.xz));
  // Down among the stalks it is dim and green, with pools of sun.
  float under=smoothstep(mix(low,0.,.95),low*.72,p.y)*(1.-.75*smoothstep(1.6,4.5,away));
  vec3 dome=mix(mix(vec3(.25,.40,.52),vec3(.36,.30,.42),gold),vec3(.13,.13,.30),dark)*(.64+.36*n.y);
  float facing=max(0.,dot(n,normalize(vec3(sun.x-.20,.80,.34))));
  float through=max(0.,dot(-n,normalize(vec3(sun.x,.34,-1.))));
  float pool=smoothstep(.40,.66,texture2D(cloudy,p.xz*.42+p.y*vec2(.13,-.10)+.0035*clock).g);
  vec3 lux=dome+shine*facing*(.16+.62*pool);
  lux*=mix(vec3(1.),vec3(.20,.42,.34)+shine*pool*.34,under);
  float sift=mix(1.,.16+.55*pool,under);
  vec3 c0=pigment;
  float self=0.;
  if(tag==${PETAL}.||tag==${BLOOM}.){
    // c0 = root to tip, layer, which flower. The middle is always warmest.
    float t=c0.r,lay=c0.g,key=c0.b,u=part*2.;
    if(tag==${BLOOM}.){key=c0.g;t=c0.b;lay=.4+.3*part;u=0.;}
    float root0=tag==${BLOOM}.?(.50+.50*smoothstep(.05,.75,t))*(.84+.32*fract(key*7.)):1.;
    float fibre=texture2D(cloudy,vec2(u*.9+key*7.,t*.13)).b;
    vec3 silk=mix(vec3(.72,.19,.010),vec3(1.,.55,.022),smoothstep(.05,.62,t));
    silk=mix(silk,vec3(1.05,.80,.10),smoothstep(.55,1.,t)*.75);
    silk=mix(vec3(.10,.26,.045),silk,smoothstep(-.15,.25,t));
    silk*=(.74+.44*fibre)*root0;
    silk*=.86+.34*abs(u);
    c=silk*(lux*.90+.02)*(.58+.42*smoothstep(.0,.5,t))*(inside&&tag==${PETAL}.?.78:1.);
    c+=silk*shine*(through*.95+.12)*sift*(.55+.45*t);
    c+=silk*shine*edge*.40*sift;
    if(tag==${BLOOM}.){
      // The lamp in the heart of the bud runs up into every petal.
      float glow=exp(-t*2.3);
      c+=vec3(1.25,.50,.070)*glow*(.18+.44*welcome+.42*dark);
      self=.3;
    }
  }else if(tag==${STALK}.){
    // c0 = round, root to tip, which plant. A hollow, milky tube.
    float line=texture2D(cloudy,vec2(c0.r*1.9+c0.b*5.,c0.g*.22)).b,rib=.5+.5*sin(c0.r*28.);
    vec3 sap=mix(vec3(.36,.105,.085),vec3(.155,.360,.085),smoothstep(.02,.42,c0.g+.16*line));
    sap=mix(sap,vec3(.44,.56,.24),.20*line+.14*rib);
    sap*=.84+.24*rib;
    c=sap*lux*1.05*(.70+.45*line);
    // The sun comes through the wall: bright at both rims, soft between.
    float wall=pow(1.-abs(dot(n,d)),1.6);
    c+=mix(sap,vec3(.62,.70,.22),.45)*shine*(wall*.85+through*.55+.10)*sift;
  }else if(tag==${LEAF}.){
    // c0 = across, root to tip, which leaf. Veins run out to every tooth.
    float u=(c0.r-.5)*2.,t=c0.g,key=c0.b,a=abs(u);
    float mid0=1.-smoothstep(.030,.10,a);
    float branch=fract(t*8.-.07),vein=(1.-smoothstep(.0,.11,min(branch,1.-branch)))*(1.-a*.6);
    float web=texture2D(cloudy,vec2(u*.7+key*3.,t*1.9)).b,wide=texture2D(cloudy,vec2(u*.2+key,t*.5)).r;
    vec3 green=mix(vec3(.008,.095,.050),vec3(.060,.285,.050),.55*web+.45*wide);
    green=mix(green,vec3(.30,.50,.14),vein*.45);
    green=mix(green,vec3(.50,.44,.22),mid0*.5);
    // A thin paler rim, as on every young leaf.
    green=mix(green,vec3(.34,.46,.16),smoothstep(.86,1.,a)*.45);
    c=green*lux*1.12*(.80+.25*web);
    c+=mix(vec3(.25,.60,.060),vec3(.42,.38,.050),gold*.5)*through*(.25+.60*web)*(1.-.45*vein)*shine*sift*(1.-.6*mid0);
    c+=shine*pow(max(0.,dot(reflect(d,n),normalize(vec3(sun.x,.52,-.55)))),14.)*.20*sift;
    c+=mix(vec3(.18,.34,.30),shine,.35)*edge*.24*sift;
    // Dew, each drop with the sun in it. None on the walking line.
    vec2 b=(p.xy+p.z*vec2(.3,.8))*mix(40.,26.,min(1.,away)),at=floor(b);float h=hash(at),size=.10+.24*fract(h*17.);
    vec2 o=(fract(b)-.5-.3*(vec2(fract(h*57.),fract(h*131.))-.5))/size;
    float here=step(.86,h)*(1.-smoothstep(1.2,2.4,length(ray)))*(1.-smoothstep(.8,1.,length(o)));
    c=mix(c,c*.55+airTone(vec3(d.x,.5,d.z))*.22,here);
    c+=(shine*1.5*(1.-smoothstep(.10,.34,length(o-vec2(-.28,.36))))+shine*.35*smoothstep(.45,.95,length(o))*step(o.y,0.))*here;
  }else if(tag==${DECK}.){
    // The split stalk. c0 = top, curl or belly, and how far across. Silky
    // ribs run its whole length, as they do inside the stalk they leave by.
    float w=c0.g,below=step(1.52,c0.r),curl=smoothstep(.20,.95,c0.r)*(1.-below),top=(1.-below)*smoothstep(.80,.97,n.y);
    float wander=texture2D(cloudy,vec2(w*.30,p.z*.6)).r-.5,way=w*13.+wander*.5,cell=fract(way)-.5,soft=clamp(fwidth(way)*1.3,0.,1.);
    float rib=(1.-smoothstep(.0,.36,abs(cell)))*(1.-soft)+.34*soft,fibre=.30+.45*texture2D(cloudy,vec2(w*1.05,p.z*.34)).b;
    n=normalize(n+vec3(sin(cell*6.2831853)*-.13*(1.-soft)*(1.-.7*curl),0.,0.));
    facing=max(0.,dot(n,normalize(vec3(sun.x-.20,.80,.34))));
    lux=mix(dome+shine*facing*(.20+.55*pool),lux,below);
    vec3 pith=mix(vec3(.060,.215,.105),vec3(.225,.440,.170),.20+.80*fibre);
    pith=mix(pith,vec3(.42,.52,.27),smoothstep(.45,1.,abs(w))*.45+.08*rib);
    vec3 blush=mix(vec3(.47,.62,.27),vec3(.66,.25,.27),smoothstep(.80,1.35,c0.r+.5*(fibre-.5))*(1.-.6*below)*.75);
    vec3 skin=mix(pith,blush,max(curl,below*.60)*(.80+.20*fibre));
    c=skin*(lux*1.12+.03)*(.88+.16*fibre);
    if(below>.5)c=skin*(lux*.8+.06)+vec3(.30,.38,.10)*shine*(.24+.26*fibre)*(1.-.35*rib);
    // The curl is thin enough for the sun to shine through.
    c+=blush*shine*curl*(.10+.34*through+.26*edge);
    // The cut front: pale, moist and a little fibrous.
    float cut0=smoothstep(.2,.9,c0.b)*(1.-curl);
    c=mix(c,mix(vec3(.38,.50,.22),vec3(.62,.68,.38),fibre)*(lux+.10),cut0*.75);
    c=mix(c,c*.84+airTone(normalize(vec3(d.x,.30,d.z)))*.20,(1.-below)*pow(1.-abs(dot(n,d)),3.));
    // Parachutes have come down on it over the years and left their stars.
    // Where everybody walks only the dust of them remains.
    float lane=1.-smoothstep(.055,.120,abs(p.x-foot.x+.03*wander)),frost=0.;
    for(int i=0;i<2;i++){
      vec2 g=p.xz*(i==0?17.:27.)+float(i)*vec2(.37,.71),at=floor(g);float h=hash(at+float(i)*7.);
      vec2 o=fract(g)-.5-.22*(vec2(fract(h*57.),fract(h*131.))-.5);
      float r=length(o)/(.16+.24*fract(h*17.)*fract(h*17.)+.05),a=atan(o.y,o.x)*2.3873+h*9.,px=fine0*(i==0?17.:27.)*3.;
      float gap=abs(fract(a)-.5)*r*1.3,line=1.-smoothstep(.035,.035+.05+px,gap);
      line=mix(line,.30,smoothstep(.2,.6,px));
      frost=max(frost,step(.44,h)*(line*(1.-smoothstep(.80,1.,r))*(.45+.55*r)+.8*(1.-smoothstep(.05,.13,r))+.10*(1.-smoothstep(.9,1.,r))));
    }
    float glint=.75+.25*sin(clock*.7+p.x*31.+p.z*23.);
    c=mix(c,(dome*1.1+shine*(.42+.35*pool))*vec3(.92,.96,.94),frost*top*(1.-curl)*(1.-lane)*(.25+.45*smoothstep(.15,.9,abs(w)))*glint);
    c=mix(c,vec3(.74,.68,.48)*(lux+.06),top*lane*smoothstep(.35,.75,texture2D(cloudy,p.xz*19.).b)*.24);
    float door=length(vec2(p.x-foot.x,(p.z-mix(-.70,-.07,home))*.75));
    c+=vec3(1.,.50,.13)*(.12+.45*welcome+.30*dark)*exp(-door*door*24.)*(.7+.4*fibre)*(1.-below);
    float guests=clamp(floor((foot.x-p.x-.093)/.076+.5),0.,2.);
    float feet=length(vec2(p.x-foot.x+.093+guests*.076,1.3*(p.z-foot.z+.097)));
    c*=mix(1.,.55+.45*smoothstep(.006,.034,feet),home);
  }else if(tag==${SPRIG}.){
    // Small plants carry their own colour, k0 is the height up the stem.
    float gusty=wind*smoothstep(.55,1.,.5+.5*sin(p.x*.9-p.z*.7-clock*1.35));
    c=c0*(lux*1.05+.02)+c0*shine*(through*.75+.16+gusty*.45)*sift+c0*shine*edge*.5*sift;
    c*=.46+.54*smoothstep(.0,.34,part);
  }else if(tag==${MEAD}.||tag==${MOSS}.){
    vec2 q=p.xz;
    float clump=texture2D(cloudy,q*.47).r,tuft=texture2D(cloudy,q*1.9+p.y).g,speck=texture2D(cloudy,q*5.3+p.yy*3.).b;
    if(tag==${MOSS}.){q+=p.y*vec2(.62,1.);tuft=texture2D(cloudy,q*1.9).g;speck=texture2D(cloudy,q*4.3).b;}
    vec3 green=mix(vec3(.010,.060,.022),vec3(.110,.250,.040),smoothstep(.25,.80,speck*.55+.5*tuft));
    c=green*(lux*1.25+.02)*(.62+.60*speck)+vec3(.20,.34,.12)*edge*.14*sift;
    if(tag==${MEAD}.){
      // Further off the heads close up into drifts of silver down, with a
      // breath of gold where a few are still in flower.
      float far=smoothstep(3.,7.,away);
      float fine=texture2D(cloudy,q*vec2(2.6,3.6)).b;
      vec3 down=mix(vec3(.40,.50,.42),vec3(.80,.82,.78),fine);
      down=mix(down,vec3(.78,.56,.12),smoothstep(.60,.74,texture2D(cloudy,q*.23+.4).g)*.45);
      float cover=smoothstep(.30,.62,clump*.6+fine*.55)*far;
      float wave=wind*smoothstep(.4,1.,sin(p.x*.9-p.z*.7-clock*1.35));
      c=mix(c,down*(dome*1.1+shine*(.34+.30*pool+.4*wave)),cover*.50);
      c*=.62+.38*c0.g;
    }else c*=.55+.45*c0.r;
  }else if(tag==${BUD}.){
    // c0 = round the bud, how far up it. Pointed scales overlap like tiles,
    // each in the shade of the one above it, thin and downy at the rim.
    float turn=c0.r,h=c0.g,row=h*5.2,base=floor(row),seam=1.,rise=0.,shade=1.,which=0.;
    for(int i=0;i<2;i++){
      float at=base-1.+float(i),up=row-at;
      vec2 m=vec2(fract(turn*13.+.5*mod(at,2.))-.5,up*.5);
      float gap=.52*pow(1.-max(0.,m.y*2.-1.),.62)-abs(m.x);
      if(gap>0.){seam=gap;rise=m.y;which=floor(turn*13.+.5*mod(at,2.))+at*3.;break;}
      shade=smoothstep(-.05,.13,-gap);
    }
    float line=texture2D(cloudy,vec2(turn*6.,h*.18)).b,wide=texture2D(cloudy,vec2(turn*2.,h*.3)).r,rim=1.-smoothstep(.0,.13,seam);
    float keel=1.-smoothstep(.0,.10,abs(seam-.5));
    vec3 skin=mix(vec3(.030,.135,.072),vec3(.120,.300,.105),.45*line+.35*rise+.3*wide+.12*fract(which*.37));
    // A grey bloom lies over the older skin, the tips have blushed.
    skin=mix(skin,vec3(.24,.38,.30),.30*smoothstep(.4,.8,nap)*(1.-rise));
    skin=mix(skin,vec3(.44,.17,.17),smoothstep(.70,1.,rise)*.62);
    skin=mix(skin,vec3(.40,.50,.24),rim*.13+.10*keel);
    c=skin*lux*1.16*(.58+.42*shade)*(.84+.3*line);
    c+=mix(skin,vec3(.42,.50,.16),.4)*shine*(edge*.9+through*.5+rim*.03)*sift*shade;
    // Lamplight from the rooms inside comes through the thin parts.
    float lampAt=exp(-pow((h-.52)*2.3,2.)),glowing=lampAt*(.34+.16*rim+.40*(1.-smoothstep(.0,.42,seam)))*(.05+.46*dark+.42*welcome);
    if(h>.42&&h<.80){
      vec2 m=vec2((fract(turn*9.)-.5)*3.+.45*sin(clock*.31+floor(turn*9.)*2.),(h-.52)*8.5-.04*abs(sin(clock*1.9+floor(turn*9.)*4.)));
      glowing*=1.-.5*guest(m,.10)*max(step(abs(floor(turn*9.)-3.),.5),step(abs(floor(turn*9.)-5.),.5)*step(5.,weather.z));
    }
    c+=vec3(1.25,.50,.080)*glowing*(.40+.60*abs(dot(n,d)))*(.5+.5*shade);
    self=.3;
  }else if(tag==${DOOR}.){
    // c0 = across, height, 1 on the inside. A pale petal with a round window:
    // a dandelion clock pressed in it, dark against the lamp behind.
    vec2 q=vec2(c0.r,(c0.g-.50)*2.08);
    float r=length(q),a=atan(q.y,q.x),line=texture2D(cloudy,vec2(c0.r*.9+.3,c0.g*.22)).b;
    vec3 silk=mix(vec3(.46,.40,.36),vec3(.86,.78,.66),.2+.8*line);
    silk=mix(silk,vec3(.58,.20,.24),smoothstep(.45,1.,length(vec2(c0.r,max(0.,c0.g-.45)*1.3)))*.75);
    c=silk*(lux*.95+.10)+silk*vec3(1.,.55,.22)*(.10+.22*dark+.20*welcome);
    float glass=1.-smoothstep(.40,.42,r),ray0=abs(fract(a*2.5464791)-.5)*r*.3927*2.;
    float hair=1.-smoothstep(.010,.026,ray0),web=max(hair*step(r,.34),1.-smoothstep(.055,.075,r));
    // Every ray ends in a little tuft of down.
    float s=(floor(a*2.5464791)+.5)/2.5464791;
    web=max(web,(1.-smoothstep(.030,.050,length(q-vec2(cos(s),sin(s))*.335)))*.55);
    vec3 pane=vec3(1.22,.62,.16)*(.62+.30*dark+.35*welcome)*(1.15-1.1*r);
    c=mix(c,mix(pane,vec3(.20,.085,.030),web*.82),glass);
    c=mix(c,vec3(.20,.085,.060)*(lux+.25),(1.-smoothstep(.016,.034,abs(r-.415))));
    self=.5*glass;
  }else if(tag==${HALL}.){
    float deep=smoothstep(.01,.24,c0.r);
    vec2 h=vec2(p.x-foot.x,p.y-.09);
    c=mix(vec3(.80,.28,.050),vec3(1.16,.68,.18),deep)*(.66+.34*welcome+.20*dark);
    c+=vec3(.30,.26,.10)*exp(-dot(h,h)*190.)*deep;
    c*=.84+.16*smoothstep(-.01,.05,p.y);
    self=.8;
  }else if(tag==${TUBE}.){
    // Inside the hollow stalk. c0 = round, how deep, 1 for the cut edge.
    float line=texture2D(cloudy,vec2(c0.r*3.1,c0.g*.30)).b,deep=c0.g;
    vec3 wall=mix(vec3(.40,.54,.27),vec3(.30,.42,.12),smoothstep(.0,.55,deep))*(.84+.24*line);
    float sunny=.30+.70*smoothstep(-.3,.9,cos(c0.r*3.14159));
    c=wall*(dome*.55+shine*sunny*(.52-.25*smoothstep(.2,1.,deep)));
    // The sun finds its way in further back and fills the passage with gold.
    c+=vec3(1.10,.56,.15)*smoothstep(.06,.55,deep)*(.42+.10*line)*(.8+.35*dark+.4*welcome);
    if(c0.b>.5){
      // The rim, and the ribbons that curl away from it: pith and blush.
      float far=step(1.5,c0.b)*c0.g,fold=.5+.5*sin(c0.r*75.);
      vec3 pith=mix(vec3(.30,.44,.20),vec3(.60,.68,.40),.25+.75*line);
      pith=mix(pith,vec3(.62,.225,.235),smoothstep(.15,.95,far)*.80)*(.90+.14*fold);
      c=pith*(lux*.95+.06)+pith*shine*(through*.85+edge*.55+.06);
    }
    self=.3;
  }else if(tag==${HEART}.){
    // The middle of a clock. c0 = its lamp, how bare it is, which one.
    vec2 q=vec2(atan(n.x,n.z)*3.,n.y*6.);
    float seedy=texture2D(cloudy,q*1.7).b,on=lit(floor(c0.r+.5));
    c=mix(vec3(.30,.13,.040),vec3(.74,.60,.36),smoothstep(.35,.75,seedy))*(lux+.05)+shine*edge*.5;
    c+=vec3(1.25,.48,.09)*on*(.30+.55*dark+.3*welcome);self=.3;
  }else if(tag==${THREAD}.){
    // Stalks of the parachutes, brown seed at the root, silver at the tip.
    c=mix(vec3(.30,.13,.045),vec3(.72,.76,.66),smoothstep(.16,.34,c0.r))*(dome*.8+shine*(.30+.55*pow(max(0.,dot(d,sun)),5.)));
    c+=vec3(1.,.42,.10)*lit(floor(c0.g+.5))*exp(-c0.r*3.)*(.25+.5*dark);
  }else if(tag==${LADY}.){
    // c0 is the place on her back, in units of 5 cm.
    vec3 q=c0;float shell=1.;
    for(int i=0;i<4;i++){
      vec2 s=i==0?vec2(.0,.50):i==1?vec2(.36,.22):i==2?vec2(.30,-.28):vec2(.52,-.06);
      shell=min(shell,smoothstep(.095,.115,length((vec2(abs(q.x),q.y)-s)*vec2(1.,.92))));
    }
    shell*=smoothstep(.008,.018,abs(q.x));
    float front=smoothstep(.62,.64,q.y);
    vec3 red=mix(vec3(.95,.075,.018),vec3(.020,.012,.016),max(1.-shell,front));
    red=mix(red,vec3(.95,.90,.78),front*smoothstep(.10,.08,length(vec2(abs(q.x)-.30,q.y-.72))));
    vec3 r=reflect(d,n);
    c=red*(lux+.16)+shine*pow(max(0.,dot(r,normalize(vec3(-.25,.80,.50)))),40.)*.9+airTone(r)*(.05+.35*edge);
  }else if(tag==${SHINE}.){
    vec3 r=reflect(d,n);
    c=c0*(lux+.10)+shine*pow(max(0.,dot(r,normalize(vec3(-.30,.70,.55)))),40.)*.9+airTone(r)*(.05+.3*edge);
  }else if(tag==${DRIFT}.){
    c=c0*shine*(.5+1.3*smoothstep(-.2,.7,sin(clock*(.9+.4*part)+part*190.)))*(.7+1.2*pow(max(0.,dot(d,sun)),6.));self=.6;
  }else if(tag==${PEBBLE}.){
    c=c0*(lux*1.3+.02)*(.62+.7*nap);
  }else c=c0*lux;
  // Lamplight on whatever grows close to the way in.
  if(tag!=${BUD}.&&tag!=${HALL}.&&tag!=${DECK}.&&tag!=${DOOR}.&&tag!=${BLOOM}.&&tag!=${TUBE}.){
    vec3 door=p-vec3(foot.x-.05,.06,mix(-.70,-.02,home));
    c+=(min(c0,vec3(1.))*.3+.05)*vec3(1.,.46,.12)*exp(-dot(door,door)*9.)*(.10+.7*welcome+.6*dark);
  }
  // Air between here and there, thick with light.
  if(p.z<0.){
    float reach=max(0.,length(vec3(p.x*.7,p.y*.5,p.z))-1.1);
    float f=1.-exp(-reach*(.052+.055*weather.y));
    vec3 far=vec3(0.);
    if(f>0.){far=airTone(normalize(vec3(d.x,max(d.y,.0),d.z)));c=mix(c,far,f*(1.-.4*self));}
    // A low morning mist lies between the stalks.
    if(away>1.2&&away<9.&&p.y<low+.72){
      float roll=texture2D(cloudy,p.xz*vec2(.13,.20)+vec2(.0050,.0013)*clock).r*.66+texture2D(cloudy,p.xz*.52-vec2(.0080,.0020)*clock).g*.38;
      float lake=smoothstep(low+.20+.7*(roll-.30),low-.05,p.y)*smoothstep(1.2,3.,away)*(1.-smoothstep(5.,9.,away));
      c=mix(c,far*vec3(.58,.80,.84)+shine*.08,lake*weather.y*.40);
    }
    if(away>.9)c+=shine*beams(d)*.11*smoothstep(.9,5.,away);
  }
`;
export function meadowMaterial(uniforms,options={}){
  return paint(uniforms,HEAD+LEAN+fields,motion+toRay,living+WASH,options,HEAD+fields+AIR+helpers);
}
