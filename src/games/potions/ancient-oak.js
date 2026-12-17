// Two overlapping grain directions at a fork. Work in the oak's master
// metres, independent of the atlas seams and the final PlayWall fit.
export const OAK_FRAME = /* glsl */ `
  varying vec3 woodN,rest;
  varying vec4 woodT,grain;
  varying vec4 growth;
  varying vec4 across;
  varying float dapple;
`;

export const OAK_GRAIN = /* glsl */ `
  attribute vec3 cambium;
  attribute float exposure;
  void grainLayout() {
    rest=cambium;
    float x=rest.x,y=rest.y,z=rest.z;
    // The main seam curls from the left root over the saddle and up
    // the right fork. Let the far side turn back into the canopy.
    float curl=smoothstep(-.38,.43,y);
    float back=smoothstep(.36,.69,y)*(1.-smoothstep(.44,.62,x));
    vec2 trunk=vec2(x-.53*curl+.14*back+.17*z-.89*max(0.,y-.29),y+.34*x-.24*z);
    vec2 limb;
    float blend,turn;
    if(y<-.13) {
      // Flare the ridges down and out along individual buttress roots.
      float fan=1.+2.23*(-.13-y);
      limb=vec2(1.34*x/fan+.17*z,y-.48*abs(x)-.53*z);
      turn=atan(-2.23*x/fan);
      blend=smoothstep(.13,.42,-y);
    } else if(x<0.) {
      if(y<.19 && x<-.25) {
        limb=vec2(y+.31*x+.16*z+.012*sin(12.*x),-x+.24*z);
        turn=-1.35;
        blend=smoothstep(.25,.47,-x)*smoothstep(-.13,.0,y);
      } else {
        limb=vec2(.66*x+y-.023*sin(12.*y)+.18*z,y-.63*x);
        turn=-.94;
        blend=smoothstep(.05,.25,y)*smoothstep(.0,.29,-x);
      }
    } else {
      // The projecting elbow points at the viewer. Use depth to
      // distinguish it from the climbing limb immediately behind it.
      float elbow=smoothstep(.083,.141,z)*smoothstep(.40,.515,x);
      limb=y<.442 ? vec2(-y+.18*x+.17*z+.036*sin(14.*x),x+.24*z) : vec2(x+.18*z,y);
      turn=1.44*elbow;
      blend=max(elbow,smoothstep(.45,.64,y)*(1.-smoothstep(.58,.74,x)));
    }
    grain=vec4(trunk,limb)*vec4(1.65,1.54,1.73,1.66);
    float axis=atan(1.02*sin(3.14*curl)+.89*step(.29,y)-.53*sin(3.14*back));
    across=vec4(cos(axis),-sin(axis),cos(turn),-sin(turn));
    // Moss follows exposed sills and collects in the low crotch. Keep
    // the drier tips, carved opening and central rack comparatively clean.
    float ledge=1.-smoothstep(.016,.089,abs(y-.168-.55*abs(x)));
    float crook=(1.-smoothstep(.012,.078,abs(y-.088+.051*sin(9.*x))))*smoothstep(.24,.44,-x);
    float toes=smoothstep(.29,.51,-y)*smoothstep(.13,.48,abs(x));
    float wet=max(max(ledge,crook),max(.78*toes,.74*smoothstep(.37,.56,y)));
    growth=vec4(blend,wet,normal.y,exposure);
  }
`;

export const ANCIENT_OAK = /* glsl */ `
  uniform sampler2D oakSurface,oakPlates;
  uniform float oakDetail,plateDetail;

  vec2 slope(vec2 grad,vec2 axis) {
    return axis*grad.x+vec2(-axis.y,axis.x)*grad.y;
  }

  // Old cuts expose tightly spaced, eccentric growth rings and a
  // few fine drying checks. Fade the small rings at distance.
  vec3 endWood(vec2 q,float noise,float width) {
    float r=length(q+vec2(.14,-.046))+.083*(noise-.52);
    float line=abs(fract(8.4*r+.15*sin(14.*r))-.5);
    float rings=(1.-smoothstep(.02,.16+width,line))*(1.-smoothstep(.24,.68,width));
    float check=min(abs(q.y-.40*q.x),abs(q.x+.17*q.y));
    float split=(1.-smoothstep(.0,.036,check))*smoothstep(.43,.84,r);
    return vec3(.405,.171,.048)*(.57+.49*noise+.14*r-.34*rings-.49*split);
  }

  vec3 shadeOak(vec3 wood) {
    vec4 data=texture2D(oakSurface,st);
    float ao=mix(1.,data.b,oakDetail);
    float rough=mix(.87,data.a,oakDetail);
    vec2 xy=(data.rg*2.-1.)*oakDetail;
    vec3 n=normalize(woodN);
    vec3 t=normalize(woodT.xyz-n*dot(n,woodT.xyz));
    vec3 b=cross(n,t)*woodT.w;
    vec3 raised=normalize(n*sqrt(max(.015,1.-dot(xy,xy)))+t*xy.x+b*xy.y);

    vec3 a=texture2D(oakPlates,grain.xy).rgb;
    vec3 l=texture2D(oakPlates,grain.zw).rgb;
    vec2 drift=rest.xy+rest.z*vec2(.42,-.51);
    float grit=mix(.50,texture2D(oakPlates,drift*2.43).a,plateDetail);
    float panel=(1.-smoothstep(.05,.22,abs(rest.y-.57*rest.x)))
               *(1.-smoothstep(.11,.35,abs(rest.x)));
    vec3 h=p-heartCentre;
    float basin=length(h.xz/vec2(.078,.060));
    float bowl=(1.-smoothstep(.91,1.43,basin))*(1.-smoothstep(.025,.095,abs(h.y)));
    vec3 cut=rest-vec3(-.747,.096,.199);
    vec2 q=vec2(dot(cut,vec3(.72,0.,.69)),cut.y+.18*cut.x)/.062;
    float end=(1.-smoothstep(.83,1.04,length(q)+.10*(grit-.5)))*
        (1.-smoothstep(.059,.085,length(cut)));
    vec3 knot=rest-vec3(-.487,.418,.117);
    if(length(knot)<.055) {
      q=knot.xy/vec2(.026,.024);
      end=1.-smoothstep(.74,1.05,length(q)+.15*(grit-.5));
    }
    float wear=max(bowl,end);
    // Ease the relief at the join between grain directions. Deep
    // cuts on two different axes would cross each other here.
    float fork=growth.x*(1.-growth.x);
    float strength=(1.-.59*panel)*(1.-1.68*fork)*(1.-wear)*plateDetail;
    float plate=mix(.56,mix(a.r,l.r,growth.x),strength);
    vec2 bevel=mix(slope(a.gb-.5,across.xy),slope(l.gb-.5,across.zw),growth.x);
    vec3 relief=vec3(bevel,0.);
    raised=normalize(raised+strength*.91*(relief-n*dot(n,relief)));
    float crack=(1.-smoothstep(.015,.47,plate))*(.83-.37*smoothstep(.37,.72,grit));
    float face=smoothstep(.48,.87,plate);
    // Split bark is dark umber. Worn ridges pick up a little copper.
    wood*=mix(vec3(.24,.17,.19),vec3(1.08,.89,.75),1.-crack);
    wood*=.94+.49*face+.28*(grit-.5);
    float pixel=length(fwidth(rest));
    if(end>0.) wood=mix(wood,endWood(q,grit,102.*pixel),end);
    ao*=1.-.49*crack;

    float field=.68*growth.y+.47*growth.z+.97*(grit-.52)+.14*crack;
    float fertile=(1.-wear)*plateDetail;
    float moss=smoothstep(.68,.96,field)*fertile;
    float lichen=smoothstep(.43,.87,field)*smoothstep(.62,.87,grit)*fertile;
    vec3 carpet=mix(vec3(.019,.027,.004),vec3(.118,.137,.017),smoothstep(.30,.84,grit));
    wood=mix(wood,carpet,moss);
    wood+=vec3(.103,.111,.021)*lichen;

    vec3 view=normalize(eye-p);
    vec3 sun=vec3(-.68,.66,.32);
    float lit=max(0.,dot(raised,sun));
    float sky=.5+.5*n.y;
    float gap=(.58+.56*dapple)*growth.w;
    float rim=1.-clamp(dot(n,view),0.,1.);
    float blue=max(0.,dot(raised,vec3(.83,.38,-.40)));
    float open=mix(.13,1.,ao);
    float foot=smoothstep(-.65,-.56,rest.y);
    vec3 fill=mix(vec3(.31,.35,.53),vec3(1.21,1.25,1.52),sky);
    vec3 direct=gap*lit*vec3(4.34,3.49,2.34);
    vec3 light=fill*open*(.71+.29*growth.w)+(direct+key*1.45)*(.35+.65*ao);
    vec3 c=wood*light*(1.-.41*panel)*(.46+.54*foot);
    float polish=1.-rough;
    float shine=max(0.,dot(raised,normalize(sun+view)));
    float gloss=pow(shine,9.+71.*polish*polish);
    c+=vec3(1.,.78,.47)*gloss*lit*gap*open*(.024+.28*polish*polish+.047*face);
    c+=rim*rim*open*(vec3(.062,.224,.32)*blue+vec3(.26,.153,.049)*lit);

    c+=spill*(.12+.68*wood)*(.55+.45*ao+.24*raised.z);
    if(dot(h,h)<.0289) {
      float pool=1.-smoothstep(.002,.074,abs(h.y));
      float inner=1.-smoothstep(.86,1.62,basin);
      float facing=max(0.,dot(raised,normalize(vec3(.0,.018,.0)-h)));
      // The lip rolls forward to radius 1.5. Catch the worn top,
      // leaving a dark throat behind the liquid and bark underneath.
      float lip=1.-smoothstep(.007,.029,abs(h.y-.016));
      float cutFace=(1.-smoothstep(.17,.37,abs(basin-1.31)))*lip;
      float bands=.76+.114*sin(basin*56.+grit*4.)+.23*grit;
      float notch=smoothstep(.22,.49,grit);
      c*=1.-.39*inner*(1.-cutFace);
      c+=vec3(.316,.128,.024)*cutFace*bands*(.43+.64*notch+.52*lit);
      c+=vec3(.092,.039,.012)*cutFace*smoothstep(.33,.91,n.y);
      c+=nectarLight*inner*pool*(.23+.31*facing+.32*polish);
    }
    return c;
  }
`;
