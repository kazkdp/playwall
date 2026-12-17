// Two overlapping grain directions at a fork. Work in the oak's master
// metres, independent of the atlas seams and the final PlayWall fit.
import { SUN_DIRECTION } from './lighting.js';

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
    // Broader, uneven slabs across the rising bough. Keep the
    // short, finer grain where the wood fans into the buttresses.
    float heel=smoothstep(.22,.54,-y);
    grain=vec4(trunk,limb)*mix(vec4(1.03,1.33,1.09,1.32),vec4(1.57,1.69,1.43,1.56),heel);
    float axis=atan(1.02*sin(3.14*curl)+.89*step(.29,y)-.53*sin(3.14*back));
    across=vec4(cos(axis),-sin(axis),cos(turn),-sin(turn));
    // Moss follows exposed sills and collects in the low crotch. Keep
    // the drier tips, carved opening and central trunk comparatively clean.
    float ledge=1.-smoothstep(.016,.089,abs(y-.168-.55*abs(x)));
    float crook=(1.-smoothstep(.012,.078,abs(y-.088+.051*sin(9.*x))))*smoothstep(.24,.44,-x);
    float toes=smoothstep(.29,.51,-y)*smoothstep(.13,.48,abs(x));
    float shelf=max(ledge,crook);
    float wet=max(shelf,max(.81*toes,.66*smoothstep(.37,.56,y)));
    wet*=.92+.12*sin(x*28.+5.*z)*cos(y*13.-8.*z);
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
    float grit=mix(.50,texture2D(oakPlates,drift*1.35).a,plateDetail);
    vec3 h=(p-heartCentre)/treeScale;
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
    float strength=(1.-1.68*fork)*(1.-wear)*plateDetail;
    float plate=mix(.56,mix(a.r,l.r,growth.x),strength);
    vec2 bevel=mix(slope(a.gb-.5,across.xy),slope(l.gb-.5,across.zw),growth.x);
    // The plate slopes are authored in the unreflected master frame.
    vec3 relief=vec3(-bevel.x,bevel.y,0.);
    raised=normalize(raised+strength*1.23*(relief-n*dot(n,relief)));
    float crack=(1.-smoothstep(.015,.47,plate))*(.83-.37*smoothstep(.37,.72,grit));
    float face=smoothstep(.48,.87,plate);
    // Split bark is dark umber. Worn ridges pick up a little copper.
    wood*=mix(vec3(.22,.22,.36),vec3(1.06,.83,.75),1.-crack);
    wood*=.79+.72*face+.17*(grit-.5);
    float pixel=length(fwidth(rest));
    if(end>0.) wood=mix(wood,endWood(q,grit,102.*pixel),end);
    ao*=1.-.49*crack;

    float field=.86*growth.y+.49*growth.z+.53*(grit-.52)+.09*crack;
    float fertile=(1.-wear)*plateDetail;
    float moss=smoothstep(.62,.87,field)*fertile;
    float lichen=smoothstep(.51,.87,field)*smoothstep(.69,.92,grit)*fertile;
    vec3 carpet=mix(vec3(.016,.029,.004),vec3(.115,.151,.021),smoothstep(.23,.84,grit));
    wood=mix(wood,carpet,moss);
    wood+=vec3(.077,.081,.017)*lichen;

    vec3 view=normalize(eye-p);
    vec3 sun=${SUN_DIRECTION};
    float lit=max(0.,dot(mix(raised,n,.18),sun));
    float bevelLight=max(0.,dot(raised-n,sun))*strength*(1.-moss);
    float sky=.5+.5*n.y;
    float gap=(.49+.71*dapple)*growth.w;
    float rim=1.-clamp(dot(n,view),0.,1.);
    float blue=max(0.,dot(raised,vec3(.83,.38,-.40)));
    float open=mix(.13,1.,ao);
    float foot=smoothstep(-.65,-.56,rest.y);
    vec3 fill=mix(vec3(.17,.22,.41),vec3(1.08,1.19,1.47),sky);
    vec3 direct=gap*lit*vec3(4.97,3.91,2.21);
    vec3 light=fill*open*(.42+.58*growth.w)+(direct+key*1.28)*(.24+.76*ao);
    vec3 c=wood*light*(.29+.71*foot);
    c+=vec3(.36,.177,.054)*bevelLight*gap*open*(.31+.69*face);
    c+=vec3(.013,.022,.04)*blue*blue*(1.-lit)*open;
    float polish=1.-rough;
    float shine=max(0.,dot(raised,normalize(sun+view)));
    float gloss=pow(shine,9.+71.*polish*polish);
    c+=vec3(1.,.78,.47)*gloss*lit*gap*open*(.024+.28*polish*polish+.047*face);
    c+=rim*rim*open*(vec3(.062,.224,.32)*blue+vec3(.26,.153,.049)*lit);

    // Light the seams between plates as the sap climbs the exposed bark.
    c+=spill*(.12+.18*crack+.68*wood)*(.55+.45*ao+.24*raised.z);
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
      // Reflected caustic under the rim, driven by the actual liquid
      // colour. The deep part of the bowl stays shaded between feeds.
      float waterline=1.-smoothstep(.002,.034,abs(h.y-.006+.006*(grit-.5)));
      c+=nectarLight*inner*pool*(.31+.71*facing+.38*polish+.88*waterline);
    }
    return c;
  }
`;
