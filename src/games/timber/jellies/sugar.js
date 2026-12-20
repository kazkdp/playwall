import { EqualStencilFunc, Matrix4, ShaderMaterial, Vector3, Vector4 } from 'three';

// SNACK SMASH! host adaptation: every recessed jelly material reads the
// portal mask (stencil bit 0x80, ref 128) and may clip at the glass plane.
// Define CLIP_NEAR (room half) or CLIP_FAR (recessed half) and point
// uniforms.uGlass at the host's glass matrix for a jelly that crosses z = 0.
export function windowed(material) {
  material.stencilWrite = true;
  material.stencilRef = 128;
  material.stencilFunc = EqualStencilFunc;
  material.stencilFuncMask = 0x80;
  material.stencilWriteMask = 0;
  return material;
}
const glassClip = `
  #if defined(CLIP_NEAR)
    if (vGlassZ < 0.) discard;
  #elif defined(CLIP_FAR)
    if (vGlassZ >= 0.) discard;
  #endif
`;

// All palettes below are display RGB. Convert once on output so that XR and
// the ordinary sRGB framebuffer agree, independent of the room's lighting.
export const finish = `
  gl_FragColor = vec4(pow(clamp(c,0.,1.),vec3(2.2)),1.);
  #include <colorspace_fragment>
`;
export const vertex = `
  varying vec3 p, n, view;
  void main() {
    p = position;
    vec4 mv = modelViewMatrix * vec4(position, 1.);
    n = normalMatrix * normal;
    view = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }
`;

const fingertipLimit = 10;
const jellyVertex = `
  varying vec3 p, n, view;
  varying vec2 parallax;
  varying float vGlassZ;
  uniform mat4 uGlass;
  #ifdef GUEST
    attribute float pattern;
    varying vec3 tint;
    varying float trim;
    uniform float species;
    uniform float clock, kind, surprise, delight;
  #endif
  uniform float height, press, offsetX, wobble, front, pokeX, pokeY;
  uniform vec3 pull;
  uniform float ripple;
  uniform int fingerCount;
  uniform vec4 fingers[${fingertipLimit}];
  void main() {
    p = position;
    vec3 pt = position, N = normal;
    // Dimple directly under the finger, with a broader shoulder on release.
    float y = max(0.,p.y/height);
    vec2 delta = p.xz - vec2(offsetX*.68, .03);
    float broad = fingerCount>0 ? .47 : 1.;
    float dent = broad*(1.-front)*press * .11 * smoothstep(.59,1.,y) * exp(-19.*dot(delta,delta));
    pt.y -= dent;
    N.xz -= N.y * 38. * dent * delta;
    if (front>.5 && p.z>0.) {
      vec2 contact = p.xy-vec2(pokeX,pokeY);
      float dimple = broad*press*.138*smoothstep(.02,.22,p.z)*exp(-32.*dot(contact,contact));
      pt.z -= dimple;
      N.xy -= N.z * 64.*dimple*contact;
    }
    // A narrow depression displaces a ring of material at each fingertip.
    // Bound the total displacement near overlapping joints.
    vec2 dents=vec2(0.);
    for(int j=0;j<${fingertipLimit};j++) {
      if(j>=fingerCount) break;
      vec4 tip=fingers[j];
      bool top=tip.z>0.;
      vec2 d=(top ? p.xz : p.xy)-tip.xy;
      float shell=top ? smoothstep(.59,.92,y) : smoothstep(.02,.18,p.z);
      float r2=dot(d,d);
      float core=.077*exp(-150.*r2), bulge=.023*exp(-42.*r2);
      float weight=tip.w*shell;
      vec2 slope=(300.*core-84.*bulge)*weight*d;
      if(top) {
        dents.x+=(core-bulge)*weight;
        N.xz-=N.y*slope;
      } else {
        dents.y+=(core-bulge)*weight;
        N.xy-=N.z*slope;
      }
    }
    pt.yz-=clamp(dents,vec2(-.03),vec2(.095));
    if (ripple<.68) {
      vec3 origin=front>.5 ? vec3(pokeX,pokeY,.32) : vec3(offsetX,height,.02);
      vec3 v=position-origin;
      float dist=length(v);
      float waveFront=dist-ripple*1.86;
      float energy=exp(-4.5*ripple-25.*waveFront*waveFront)*smoothstep(.0,.19,y);
      pt+=normal*.022*sin(24.*waveFront)*energy;
      N-=v/(dist+.001)*.48*cos(24.*waveFront)*energy;
    }
    // The waist lags behind the crown as the jelly springs back. Pin the
    // base, widen the belly and correct the normal for the changing slope.
    float k = 6.283*y;
    float wave = 1. - wobble*sin(k);
    N.y += dot(N.xz,p.xz)*wobble*6.283*cos(k)/height;
    pt.xz *= wave;
    // A grabbed crown moves with the hand. Hold the feet on the board
    // and correct the normal for the slope of the stretched surface.
    float v=clamp((y-.07)/.72,0.,1.);
    float slope=6.*v*(1.-v)/(.72*height);
    N.y=(N.y-slope*dot(N.xz,pull.xz))/max(.35,1.+slope*pull.y);
    pt+=pull*v*v*(3.-2.*v);
    #ifdef GUEST
      tint = pow(color,vec3(1./2.2));
      trim = pattern;
      float side = sign(p.x);
      float kick = .08 + .16*surprise + .1*delight;
      if (species > 4.5) {
        // Propagate a curling wave along each arm, leaving the root fixed.
        if (trim>1.5) {
          float h=smoothstep(.29,.65,length(p.xz));
          float beat=clock*6.1+7.*p.x+4.*p.z;
          pt.y+=h*(.039+.072*surprise+.048*delight)*(.72+sin(beat));
          pt.xz*=1.+h*(.076*cos(beat)+.21*press);
        }
      } else if (species > 3.5) {
        if (trim>1.5) {
          float h=max(0.,abs(p.x)-.327);
          float lift=sin(clock*6.+side*.16)*kick+.33*surprise-.31*press;
          pt.y+=h*lift;
          pt.z+=h*h*(1.3*cos(clock*6.)+1.7*press);
          N.x-=side*(lift*N.y+2.6*h*cos(clock*6.)*N.z);
        } else if (trim>.5) {
          pt.x+=max(0.,-p.z-.21)*.58*sin(clock*6.);
        }
      } else if (species > 2.5) {
        if (trim>2.5) {
          float h=max(0.,p.y-.73);
          pt.x+=h*(.24*sin(clock*6.+side)+side*(press-.43*surprise));
          pt.z+=h*1.8*wobble;
        } else if (trim>1.5) {
          float h=max(0.,abs(p.x)-.26);
          float flutter=sin(clock*25.)*(.52+.36*surprise+.22*delight);
          pt.z+=h*flutter;
          pt.y+=h*(.25*flutter+.52*surprise);
          N.x-=side*flutter*(N.z+.25*N.y);
        }
      } else if (kind < .5) {
        if (trim > 1.5) {
          float h = max(0.,p.y-.71);
          pt.y += h*(.18*sin(5.*clock+abs(p.x)*9.) + .54*surprise - .56*press);
          pt.x += h*.22*sin(clock*5.);
        } else if (trim > .5) {
          pt.y += max(0.,abs(p.x)-.38)*sin(8.*clock)*kick*3.;
          pt.x += max(0.,-p.z-.25)*.21*sin(5.*clock);
        }
      } else if (kind < 1.5 && trim > 1.5) {
        float h = max(0.,p.y-.766);
        float bend = .19*sin(clock*4.+side) + .56*press + 2.6*wobble;
        pt.x += side*h*h*bend;
        pt.z += h*h*(.42*sin(clock*4.8+side)-.74*surprise);
        N.y -= side*2.*h*bend*N.x;
      } else if (kind > 1.5 && trim > 1.5) {
        float h = max(0.,abs(p.x)-.37);
        pt.y += h*kick*1.7*sin(7.*clock+10.*p.y);
        pt.z += h*(.27*cos(5.*clock+5.*p.y) + .76*surprise);
      }
    #endif
    vGlassZ = (uGlass * modelMatrix * vec4(pt,1.)).z;
    vec4 mv = modelViewMatrix * vec4(pt,1.);
    parallax = normalize(-mv.xyz * mat3(modelViewMatrix)).xy;
    n = normalMatrix * N;
    view = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }
`;

// The face lives on the curved front of the jelly. Distance fields keep the
// eyelids, lip bevel, blush and tongue sharp through every shape of the mouth.
const face = `
  float ink(float d) {
    float aa = max(fwidth(d)*.66,.001);
    return 1. - smoothstep(-aa,aa,d);
  }
  float oval(vec2 q, vec2 radii) { return (length(q/radii)-1.)*min(radii.x,radii.y); }
  float lid(vec2 q, float slope) {
    float x = clamp(q.x, -.054,.054);
    return length(q - vec2(x,slope*x*x*12.)) - .012 + .004*abs(x)/.054;
  }
  vec3 portrait(vec3 c) {
    float bass = 1.-step(.5,kind), mango = step(1.5,kind);
    vec2 q = vec2(p.x,(p.y - height*(.62-.026*bass-.039*mango+.024*press))*(1.-.16*press));
    #ifdef GUEST
      q.y += height*(.62-.026*bass-.039*mango) - (bass>.5 ? .368 : mango>.5 ? .439 : .519);
      q.x *= bass>.5 ? .79 : mango>.5 ? .72 : .98;
      if (species>2.5) {
        q.y -= bass>.5 ? .036 : mango>.5 ? .012 : .015;
        q.x *= mango>.5 ? 1.16 : 1.;
      }
    #endif
    q.y += q.x*mix(.035,-.08,mango);
    q.x -= gaze*.03;
    q.x *= 1.+.14*squeeze;
    vec2 a = vec2(abs(q.x), q.y);
    vec3 dark = vec3(.116,.042,.094);
    vec2 cheek = a - vec2(.227,-.023);
    c = mix(c,vec3(1.,.35,.29),(.32+.38*delight)*exp(-dot(cheek,cheek)*244.));
    c += vec3(.19,.16,.14)*exp(-dot(cheek,cheek)*308.);
    if (mango > .5) {
      float freckles = min(length(cheek-vec2(-.023,.014)),
                        min(length(cheek-vec2(.009,-.01)),length(cheek-vec2(.03,.022))));
      c = mix(c,vec3(.88,.29,.035),ink(freckles-.011)*.83);
    }
    vec2 e = a - vec2(.166-.007*bass,.119-.018*bass);
    float closed = max(blink,smoothstep(.06,.56,song));
    // A little one-eyed grin when the orange singer is tickled.
    closed *= 1. - mango*step(0.,q.x)*smoothstep(.58,.98,delight)*(1.-blink);
    float curve = mix(.85,-.94,step(.5,kind));
    curve = mix(curve,1.,sleepy);
    float line = lid(e,curve);
    vec2 eye = (e - vec2(sign(q.x)*gaze*.021,.008*attention+up*.024))/(1.+.115*attention+.33*surprise);
    float openEye = oval(eye,vec2(.041,.057));
    #ifdef GUEST
      openEye = oval(eye, vec2(.047,.064));
      if (kind>.5 && kind<1.5) {
        float nose = species>3.5 ? oval(a-vec2(.038,.036),vec2(.012,.016))
                                 : oval(q-vec2(0.,.033),vec2(.035,.022));
        c=mix(c,vec3(.62,.027,.158),ink(nose));
        if (species<3.) c+=.34*ink(length(q-vec2(-.009,.039))-.009);
        c=mix(c,vec3(.39,.052,.164),ink(lid(e-vec2(.041,.033),-.57)+.007)*.86);
      }
    #endif
    float shape = mix(openEye,line,closed);
    c *= 1. - .28*exp(-abs(shape)*84.);
    vec3 glass = dark + vec3(.28,.2,.23)*exp(-abs(shape+.006)*200.)*smoothstep(-.01,.04,e.y);
    glass += (1.-closed)*vec3(.31,.159,.105)*smoothstep(.009,.049,-eye.y);
    glass += (1.-closed)*.98*ink(length(eye-vec2(-sign(q.x)*.011,.021))-.013);
    glass += (1.-closed)*.65*ink(length(eye-vec2(.012,-.006))-.005);
    c = mix(c,glass,ink(shape));
    // The bass raises his eyebrows as he takes a breath.
    float brow = lid(e-vec2(.006,.104+song*.021+surprise*.032),-.49)+.005;
    c = mix(c,vec3(.29,.046,.45),bass*.79*ink(brow));
    // A deep round operatic O for the bass, upturned smiles for the other two.
    float mouth = mix(max(song,surprise*.54),.21,sleepy);
    float w = mix(.086+.02*attention,.148-.076*bass+.008*mango,mouth);
    w += .012*delight;
    w=mix(w,.064,clamp(surprise+.64*roundVowel,0.,1.));
    float h = .012 + mouth*(.128-.033*bass);
    vec2 m = q - vec2(0.,-.034-.03*mouth);
    float u = m.x/w;
    m.y -= (1.-bass*mouth)*.037*min(u*u,1.);
    m.x *= 1.-clamp(m.y,-.1,.1)*mouth*(1.-bass)*1.6;
    float d = oval(m,vec2(w,h));
    c *= 1.-.4*exp(-abs(d)*87.);
    c+=vec3(.19,.149,.137)*exp(-abs(d-.008)*155.)*smoothstep(.008,.051,m.y);
    c += vec3(.34,.27,.27)*exp(-abs(d-.009)*310.)*smoothstep(.0,.09,-m.y);
    vec3 inside = mix(vec3(.57,.045,.135),vec3(.17,.013,.084),smoothstep(-.13,.045,m.y));
    float tongue = oval(m+vec2(.006,h*(.94-.16*delight)),vec2(.105-.053*bass,h*.61));
    vec3 pink = mix(vec3(.82,.08,.19),vec3(1.,.46,.55),smoothstep(-h,-.32*h,m.y));
    pink-=vec3(.106,.137,.138)*exp(-abs(m.x-.008)*254.)*smoothstep(-h,-.43*h,m.y);
    inside = mix(inside,pink,ink(tongue)*smoothstep(.14,.52,mouth));
    inside = mix(inside,dark,1.-smoothstep(.0,.013,-d));
    return mix(c,inside,ink(d));
  }
`;

const jellyFragment = `
  varying vec3 p, n, view;
  varying vec2 parallax;
  varying float vGlassZ;
  uniform vec3 base, light, foot;
  #ifdef GUEST
    varying vec3 tint;
    varying float trim;
    uniform float species;
  #endif
  uniform float kind, height, song, blink, press, sleepy, gaze, faceOn, attention, delight;
  uniform float clock, surprise, up, roundVowel, squeeze, rainbow, brightness;
  ${face}
  float softbox(vec3 N,vec3 axis,vec3 widths) {
    vec3 q = (N - normalize(axis))/widths;
    return dot(q,q);
  }
  void main() {
    ${glassClip}
    vec3 N = normalize(n), V = normalize(view);
    vec3 R = reflect(-V,N);
    float a = clamp(dot(N,V),0.,1.), edge = 1.-a;
    float v = faceOn > .5 ? p.y/height : .5+.5*N.y;
    float below = 1.-smoothstep(.01,.36,v);
    float bounce = smoothstep(.48,1.,v);
    vec3 c = mix(base,light,.78*bounce);
    c *= .76+.18*a+.099*N.x+.095*N.y;
    // A broad patch of backlighting stays visible through the belly.
    float belly = exp(-9.*(v-.32)*(v-.32)-6.*p.x*p.x);
    c += vec3(.06,.031,.022)*belly;
    float inner=abs(dot(N,normalize(vec3(-.52,.32,-.7))));
    c += (.052+.045*song)*foot*smoothstep(.65,.98,inner);
    c*=1.-.137*smoothstep(.11,.42,edge)*(1.-smoothstep(.42,.76,edge));
    c += (.042+.14*below)*vec3(.9,.85,1.)*pow(edge,.7);
    c = mix(c,foot,below*.94);
    c += foot*.2*pow(max(0.,-N.y),2.);
    // Thin brightly coloured inner rim, caustic near the base and the
    // reflected light of the other two plinths. No transmission pass.
    c += (.44*light+vec3(.20,.16,.16))*edge*edge;
    c += vec3(.56,.4,.36)*pow(edge,5.);
    c += (.16+.13*song)*light*exp(-abs(a-.31)*18.)*below;
    c += vec3(.13,.09,.14)*exp(-abs(a-.46)*54.)*smoothstep(.34,1.,1.-v);
    c += (.025+song*.051)*vec3(1.,.68,.35)*below;
    c += vec3(.15,.17,.2)*exp(-abs(v-.12-.055*sin(19.*p.x))*97.)*below;
    c += vec3(.17,.2,.22)*exp(-abs(R.y+.54)*46.)*below;
    c *= 1.-.25*(1.-smoothstep(.025,.136,v));
    c += vec3(.043,.015,.06)*smoothstep(.92,1.,sin(46.*p.x+16.*sin(v*4.4)))*below;
    #ifdef GUEST
      if (trim>.5) {
        c = tint*(.77+.18*a+.12*N.y) + (.21+.52*tint)*edge*edge + .05*light;
      } else {
        if (species>4.5) {
          // A pale scalloped collar, and small rings under the outer skin.
          c=mix(c,vec3(1.,.61,.88),.74*ink(p.y-.178-.03*cos(p.x*31.)));
          vec2 spot=vec2(abs(p.x)-.305,p.y-.596);
          float pearl=min(abs(length(spot)-.034),abs(length(spot+vec2(.066,-.059))-.017));
          c+=vec3(.39,.48,.72)*ink(pearl-.008);
        } else if (species>3.5) {
          float bib=ink(p.y-.332+p.x*p.x*1.76);
          c=mix(c,vec3(1.,.57+.26*a,.21)+.12*cos(57.*(p.y+.67*p.x*p.x)),.94*bib);
          vec2 scale=vec2(abs(p.x)-.308,p.y-.583);
          c+=vec3(.34,.43,.04)*ink(abs(scale.x)+.66*abs(scale.y)-.028);
          c+=vec3(.23,.28,.08)*ink(length(scale+vec2(-.034,.059))-.016);
        } else if (species>2.5) {
          float wrap=p.y+.28*p.x*p.x-.049*p.z;
          float band=min(abs(wrap-.274)-.034,abs(wrap-.166)-.034);
          c=mix(c,vec3(.225,.048,.106)+.175*a+.12*edge,.93*ink(band));
          c+=vec3(.14,.19,.03)*ink(abs(band)-.006);
        } else {
          float bib = 1.-smoothstep(.0,.017,p.y-(kind<.5 ? .214 : .25)+p.x*p.x*.76+.014*cos(24.*p.x));
          c = mix(c, vec3(.87,1.,1.)*(.78+.2*a)+.08*foot,.89*bib);
          vec2 freckles = vec2(abs(p.x)-.329,p.y-(kind<.5 ? .463 : .638));
          float marks=min(length(freckles)-.024,length(freckles-vec2(.054,-.042))-.015);
          c += vec3(.33,.24,.19)*ink(marks);
        }
      }
    #endif
    // Studio strip highlights move with the eye, including each XR eye.
    float box = softbox(R,vec3(-.78,.8,-.34),vec3(.45,.15,.62));
    float spot = softbox(R,vec3(.74,.47,-.46),vec3(.17,.55,.28));
    float rim = softbox(R,vec3(.22,.66,-.74),vec3(.88,.09,.18));
    float spec = min(box,min(spot,rim));
    c += vec3(.25,.26,.31)*exp(-spec*.37);
    c = mix(c,vec3(1.,.999,1.),.84*(1.-smoothstep(.44,1.,spec)));
    float dotLight = softbox(R,vec3(-.92,.4,.01),vec3(.11,.095,.11));
    c += vec3(.8)*exp(-dotLight*1.7);
    c += vec3(.26,.24,.32)*exp(-abs(R.x+.81)*24.)*max(0.,-R.z);
    if (rainbow>0.) {
      vec3 prism=.58+.41*cos(6.283*(v*.82+p.x*.36-clock*.53+vec3(.0,.665,.333)));
      c+=rainbow*.79*(prism-mix(base,light,.78*bounce))*(.53+.47*a);
    }
    c+=brightness*(vec3(.21,.142,.03)+edge*vec3(.45,.28,.015));
    if (faceOn>.5 && p.z>0.) {
      // Curved internal reflection arcs and a honey-coloured kick from
      // the proscenium. No transmission, shadow map or fullscreen pass.
      vec2 lens=p.xy-parallax*.029;
      float arc=abs(length((lens-vec2(.01,.39))*vec2(.78,1.18))-.344);
      float shine=exp(-arc*128.)*smoothstep(.22,.395,abs(p.x));
      c+=vec3(.21,.27,.29)*shine;
      float window=softbox(R,vec3(-.9,.398,-.24),vec3(.13,.34,.21));
      c+=vec3(.39,.35,.51)*exp(-window);
      c+=vec3(.14,.113,.098)*exp(-abs(R.y+.65)*32.)*smoothstep(.17,.34,abs(lens.x));
      c+=vec3(.24,.16,.07)*exp(-abs(R.y-.09)*21.)*edge*edge;
      // A few air bubbles suspended below the shell, seen from each eye.
      // Keep the face clear. The glints get larger as a note swells.
      vec2 drift=vec2(.01*sin(clock*2.+v*13.),-.042*clock+.076*press);
      vec2 st = mat2(10.,3.8,-3.8,10.)*(p.xy + drift - parallax*.057) + vec2(kind*2.1,kind*4.2);
      vec2 cell = floor(st);
      vec2 seed = fract(sin(vec2(dot(cell,vec2(18.7,41.2)),dot(cell,vec2(7.7,82.6))))*236.8);
      vec2 b = fract(st)-.24-.52*seed;
      float radius = .044+.092*seed.y+.015*song;
      float visible = step(.67,seed.x) * max(smoothstep(.241,.34,abs(p.x)),1.-smoothstep(.25,.39,v));
      float d = length(b)-radius;
      c *= 1.-.068*visible*(1.-smoothstep(-.045,.0,d));
      c += visible*(.155*exp(-abs(d)*36.) + .48*exp(-length(b+vec2(.41,-.5)*radius)*28.));
      #ifdef GUEST
        if (trim<.5) c = portrait(c);
      #else
        c = portrait(c);
      #endif
    }
    ${finish}
  }
`;

const palette = [
  [[.615,.063,.902],[.746,.36,1.],[.84,.139,.99]],
  [[.015,.79,.747],[.01,.938,.964],[.02,1.,.70]],
  [[1.,.455,.023],[1.,.546,.068],[1.,.666,.021]],
];

export function candy(kind, height, faceOn = true, recessed = true) {
  const [base, light, foot] = palette[kind].map(rgb => new Vector3(...rgb));
  const params = { base, light, foot, kind, height, faceOn: +faceOn, offsetX: 0,
    press: 0, song: 0, blink: 0, sleepy: 0, gaze: 0, wobble: 0, delight: 0, attention: 0,
    front:0, pokeX:0, pokeY:0, clock:0, up:0, surprise:0, roundVowel:0,
    squeeze:0, rainbow:0, brightness:0,
    pull:new Vector3(),ripple:2, uGlass:new Matrix4(), fingerCount:0, fingers:Array.from({length:fingertipLimit},()=>new Vector4()) };
  const m = new ShaderMaterial({
    vertexShader: jellyVertex, fragmentShader: jellyFragment,
    uniforms: Object.fromEntries(Object.entries(params).map(([k, value]) => [k, { value }])),
  });
  return recessed ? windowed(m) : m;
}

// Borrow live expression uniforms, but keep a separate translucent
// colour ramp for each sculpt. All appendages use this same shader.
export function guestSkin(source, glass, species) {
  const ramps = [
    [[.026,.34,.96],[.19,.8,1.],[.06,.61,1.]],
    [[.99,.046,.293],[1.,.55,.69],[1.,.178,.391]],
    [[.28,.84,.037],[.73,1.,.113],[.127,.91,.452]],
    [[1.,.53,.018],[1.,.88,.16],[1.,.38,.03]],
    [[.98,.085,.155],[1.,.391,.153],[1.,.14,.36]],
    [[.376,.105,.904],[.65,.46,1.],[.95,.314,.91]],
  ];
  const [base,light,foot] = ramps[species].map(c => ({value:new Vector3(...c)}));
  return windowed(new ShaderMaterial({
    vertexShader:jellyVertex, fragmentShader:jellyFragment,
    uniforms:{ ...source.uniforms,base,light,foot,species:{value:species},uGlass:{value:glass} },
    vertexColors:true, defines:{ GUEST:'',CLIP_FAR:'' },
  }));
}

// The same skin for the room half of a jelly that rides across the glass.
// It shares every uniform with the recessed half, never the stencil.
export function roomHalf(material) {
  material.defines = { ...material.defines, CLIP_FAR: '' };
  material.needsUpdate = true;
  return new ShaderMaterial({ vertexShader: jellyVertex, fragmentShader: jellyFragment,
    uniforms: material.uniforms, defines: { CLIP_NEAR: '' } });
}

export function gold() {
  return windowed(new ShaderMaterial({ vertexShader: vertex, fragmentShader: `
    varying vec3 p, n, view;
    void main() {
      vec3 N=normalize(n), R=reflect(-normalize(view),N);
      float gleam = .5+.5*sin(2.5*R.x+3.*sin(3.8*R.y+R.z*4.)+p.x*6.);
      vec3 c=mix(vec3(.89,.455,.022),vec3(1.08,.91,.30),.24+.74*gleam);
      c += vec3(.27,.34,.84)*(pow(gleam,8.)*.66 + .84*smoothstep(.55,.91,N.y));
      c += vec3(.4,.39,.15)*pow(1.-abs(dot(N,normalize(view))),2.);
      ${finish}
    }
  ` }));
}
