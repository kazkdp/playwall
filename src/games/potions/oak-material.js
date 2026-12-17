// Two neighbouring arrivals may overlap. Keep the roaming light on
// vertices. The eight individual paths still shade their own fine cores.
import { SUN_DIRECTION } from './lighting.js';

export const ORCHARD_SPILL = /* glsl */ `
  uniform vec3 glowA,glowB,sourceA,sourceB,heartCentre,nectarLight;
  vec3 reflectedSap(vec3 p) {
    vec3 a=p-sourceA,b=p-sourceB,h=p-heartCentre;
    vec3 fall=max(vec3(0.),1.-vec3(dot(a,a),dot(b,b),dot(h,h))*vec3(45.,45.,17.));
    fall*=fall;
    return glowA*fall.x+glowB*fall.y+nectarLight*fall.z*.43;
  }
`;

export const OAK = /* glsl */ `
  uniform sampler2D oakGrain;
  uniform vec3 heartCentre,nectarLight;
  uniform vec4 rackBands[3];
  uniform vec2 wallSize;
  varying vec3 pos,face,eyeRay,reflected;

  vec3 liveBark(vec2 st,vec3 light,vec3 n) {
    vec2 q=st.yx;
    vec3 relief=texture2D(oakGrain,q).rgb;
    // Recover the transverse direction of the grain even along a root
    // that has turned horizontal. Normalise with an epsilon at end caps.
    vec3 across=dFdx(pos)*dFdy(q.y)-dFdy(pos)*dFdx(q.y);
    across*=inversesqrt(max(1.e-16,dot(across,across)));
    across*=sign(dFdx(q.x)*dFdy(q.y)-dFdy(q.x)*dFdx(q.y));
    vec3 raised=normalize(n+across*(relief.g-.5)*.86+cross(n,across)*(relief.b-.5)*.61);
    float sun=max(0.,dot(raised,vec3(-.48,.72,.5)));
    float edge=max(0.,dot(raised,vec3(.88,.36,.14)));
    // Cross-grain variation breaks up long bands of growth. The broad
    // form is lit by the geometric normal, fine cracks by the relief.
    vec3 flecks=texture2D(oakGrain,pos.xy*2.27+pos.z*1.16).rgb;
    float high=smoothstep(.15,.94,.75*relief.r+.25*flecks.r);
    vec3 wood=mix(vec3(.049,.016,.013),vec3(.226,.083,.035),high*high);
    wood+=vec3(.051,.024,.014)*high;
    float foot=1.-smoothstep(.0,.18,pos.y-heartCentre.y+.16);
    vec3 lamp=vec3(abs(pos.x)-wallSize.x*.4,pos.y-.39*wallSize.y,pos.z-.119);
    float warm=max(0.,1.-dot(lamp,lamp)*10.);
    vec3 fire=vec3(1.06,.53,.16)*warm*warm;
    vec3 shade=vec3(.36,.37,.44)+vec3(.91,.78,.55)*sun+vec3(.17,.26,.35)*edge;
    // Lichen gathers in damp cracks, leaving exposed ridges polished.
    float green=smoothstep(.70,.92,.49*flecks.g+.43*flecks.b+.28*n.y+.11*foot-.19*relief.r);
    wood=mix(wood,vec3(.061,.117,.021)*(.56+flecks.r),green*.88);
    vec3 c=wood*light*(shade+fire);
    c+=vec3(.038,.024,.012)*sun*sun*high*high;
    for(int i=0;i<3;i++) {
      vec4 band=rackBands[i];
      vec2 d=abs(pos.xy-band.xy);
      c*=1.-band.w*(1.-smoothstep(.0,.056,d.y))*(1.-smoothstep(.71*band.z,band.z+.035,d.x));
    }
    // Worn end grain at the rolled lip. The inner wall catches the
    // changing potion colour. Keep the surrounding bark continuous.
    vec3 h=pos-heartCentre;
    if(dot(h,h)<.036) {
      float r=length(h.xz/vec2(.078,.060));
      float cut=1.-smoothstep(.003,.046,abs(h.y));
      float ring=1.-smoothstep(.025,.32,abs(r-1.107));
      float bands=.57+.20*sin(77.*r+relief.r*4.)+.11*sin(163.*r);
      c=mix(c,vec3(.32,.132,.032)*bands,cut*ring*.77);
      c*=.53+.47*smoothstep(.84,1.17,r);
      c+=nectarLight*(.58*ring+.12)*cut;
    }
    return c+reflected*(.09+.28*high);
  }

  vec3 understory(vec2 st,vec3 tint,vec3 n) {
    float back=1.-smoothstep(.23,.9,abs(dot(n,normalize(eyeRay))));
    float key=max(0.,dot(n,${SUN_DIRECTION}));
    if(st.y< -7.5) {
      float t=-8.-st.y, s=abs(st.x);
      float streak=cos(17.*s+3.*t)*(1.-smoothstep(.07,.25,fwidth(st.x)));
      float throat=1.-smoothstep(.09,.56,t);
      vec3 petal=mix(tint,vec3(1.,.42,.064),.78*throat);
      petal*=.68+.48*key+.091*streak;
      petal+=vec3(.16,.088,.066)*(.41*back+smoothstep(.71,1.,t));
      return petal+reflected*.56;
    }
    if(st.y< -5.5) {
      float rim=smoothstep(.78,.99,st.x);
      float rings=.14*cos(st.x*32.)+.064*sin(st.x*68.);
      vec3 enamel=mix(vec3(.34,.072,.02),vec3(.95,.59,.18),rim);
      if(st.y> -6.34) enamel=vec3(.48,.22,.083);
      float lip=1.-smoothstep(.0,.11,abs(st.y+6.45));
      vec3 cap=enamel*tint*(.49+rings+.93*key);
      return cap+vec3(.33,.14,.038)*lip*rim+reflected*(.34+.46*rim);
    }
    if(st.y< -3.5) {
      vec2 xy=vec2(pos.x+pos.z*.55,pos.y-pos.z*.74);
      vec3 velvet=texture2D(oakGrain,xy*3.5).rgb;
      float speck=texture2D(oakGrain,xy.yx*6.7).r;
      float nap=smoothstep(.47,1.,velvet.g+.44*velvet.b+.42*speck-.16);
      float fringe=smoothstep(.64,.97,nap*speck)*key;
      return tint*(.23+.63*key+.72*nap)+vec3(.053,.067,.009)*(back*nap+.55*fringe)+reflected*.25;
    }
    if(st.y< -2.5) return tint*(.69+.49*key)+reflected*.32;
    // The broad oak lobes have a darker crease to either side of a
    // pale rib. Filter the little veins as they turn edge-on in stereo.
    float t=-1.-st.y, s=abs(st.x);
    float phase=4.1*t-.66*s+.21*s*s;
    float w=fwidth(phase);
    float rib=(1.-smoothstep(.01,.065+fwidth(s),s))*(1.-t);
    float vein=1.-smoothstep(.0,.057+.48*w,abs(fract(phase)-.5));
    float fine=1.-smoothstep(.12,.57,w);
    float edge=smoothstep(.74,1.,s);
    float sky=smoothstep(-.36,.83,n.y);
    float lit=smoothstep(.14,.97,key)*smoothstep(.0,.72,t);
    float sun=clamp(.57*sky+.63*lit,0.,1.);
    float crown=smoothstep(.016,.23,tint.g);
    vec3 light=mix(vec3(.19,.40,.47),vec3(1.31,1.09,.69),sun);
    vec3 leaf=tint*light*(.60+.44*crown);
    leaf+=vec3(.006,.023,.016)*(1.-sun)*t;
    leaf*=1.-.16*smoothstep(.01,.19,s)*(1.-smoothstep(.19,.48,s));
    vec3 amber=mix(vec3(.048,.104,.053),vec3(.50,.38,.036),sun)*(.28+.72*crown);
    leaf+=amber*(.34*rib+.17*vein*(1.-s))*fine;
    leaf+=amber*(.19*edge+.23*lit+.17*back)*t;
    leaf+=vec3(.015,.088,.105)*back*back*t*smoothstep(.11,.58,pos.x);
    return mix(leaf,vec3(.55,.88,.95),frost*(.04+.22*edge))+reflected*(.28+.24*back);
  }
`;
