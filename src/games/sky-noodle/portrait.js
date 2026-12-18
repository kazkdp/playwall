// Iris colours, soft socket shadows and ink are authored in linear light.
// The eyelid travels over the cornea, so closing the eye never scales its pupil.
export const portrait = `
  uniform vec4 expression; // left lid, right lid, pupil size, mouth
  uniform vec4 focus;      // gaze x/y, brow lift, cheek flush
  float fill(float d, float aa){ return 1.-smoothstep(-aa,aa,d); }
  float spot(vec2 p, vec2 center, vec2 size){
    vec2 q = (p-center)/size;
    return exp(-dot(q,q));
  }
  vec3 facePaint(vec2 pos, vec3 coat, vec3 view, float aa) {
    float s = sign(pos.x);
    vec2 q = vec2(abs(pos.x),pos.y);
    float lid = s<0. ? expression.x : expression.y;
    vec2 local = (q-vec2(.445,.029))/vec2(.307,.324);
    local.y -= local.x*.112;
    float radius = length(local);
    vec3 cream = vec3(1.,.829,.62);
    float mask = min( length((q-vec2(.17,-.493))/vec2(.699,.339))-1., radius-1.256 );
    vec3 c = mix(coat,cream,1.-smoothstep(-.14,.21,mask));
    c *= 1.-.17*spot(q,vec2(.21,.571),vec2(.35,.19));
    c = mix(c,vec3(1.,.283,.255),(.51+.31*focus.w)*spot(q,vec2(.602,-.277),vec2(.218,.102)));
    float freckle = min(length(q-vec2(.525,-.274))-.016,length(q-vec2(.601,-.307))-.012);
    freckle = min(freckle,length(q-vec2(.67,-.261))-.019);
    c = mix(c,vec3(1.,.95,.74),fill(freckle,aa));
    float dots = min(length(q-vec2(.148,-.229))-.011,length(q-vec2(.192,-.257))-.009);
    c = mix(c,vec3(.86,.35,.144),fill(dots,aa));
    // The small light blaze between the eyes is Pip's birthmark.
    c = mix(c,vec3(1.,.91,.57), fill(q.x*1.9+abs(q.y-.227)-.068,aa));
    float brow = length(vec2((q.x-.471)*.22,q.y-.432-focus.z*.061+.89*pow(abs(q.x-.465),2.)))-.038;
    c = mix(c,vec3(.035,.216,.198),fill(brow,aa));
    vec3 cocoa = vec3(.071,.023,.041);
    float lip = -.47 + .05*pow(abs(q.x/.302),2.)-.031*sin(min(1.,q.x/.302)*3.141593);
    float gap = expression.w*(1.-smoothstep(.014,.204,q.x))*.113;
    float mouth = max(max(q.y-lip-.009,lip-.01-gap-q.y),q.x-.298);
    c = mix(c,cocoa,fill(mouth,aa));
    if(gap>.018 && mouth<0.) {
      c = mix(c,vec3(1.,.27,.32),fill(length((q-vec2(0.,lip-gap-.024))*vec2(.59,1.))-.052,aa));
    }
    if(radius<1.35){
      float x = local.x, y = local.y;
      float h = sqrt(max(0.,1.-x*x));
      float crease = .198-.35*x*x;
      float upper = mix(h,crease,lid), lower = mix(-h*.925,crease,lid);
      float dist = max(abs(x)-1.,max(y-upper,lower-y));
      float fuzz = aa*3.5;
      float lash = max(abs(y-upper)-(.052+.046*max(0.,x)),abs(x)-1.);
      float wing = max(abs(y-(.016+.66*(x-1.)-.19*lid))-.068,max(.95-x,x-1.17));
      float line = min(lash,wing);
      c = mix(c,vec3(.69,.321,.195),.36*exp(-abs(line)*6.));
      vec2 pupil = local - vec2(-.102+s*focus.x*.16,focus.y*.158-.039);
      float r = length(pupil*vec2(1.08,1.));
      vec3 iris = mix(vec3(.049,.315,.229),vec3(1.,.425,.063),smoothstep(.1,.92,r));
      float spokes = sin(atan(pupil.y,pupil.x)*38.+r*3.);
      iris *= (.93+.11*spokes) * (.46+.58*smoothstep(-.22,.74,-pupil.y));
      iris = mix(iris,vec3(.091,.033,.03),smoothstep(.79,.92,r));
      iris = mix(iris,vec3(.009,.004,.023),fill(r-expression.z,fuzz));
      iris += vec3(.068,.13,.173)*spot(pupil,vec2(0.,.37),vec2(.78,.36));
      vec3 cornea = mix(iris,vec3(1.,.924,.796),smoothstep(.908,.928,r));
      cornea *= 1.-.51*smoothstep(.52,1.,1.-(upper-y));
      vec2 glint = vec2(-s*.254,.342)+view.xy*vec2(s,.7)*.104;
      cornea += vec3(1.28,1.12,.96)*fill(length(pupil-glint)-.155,fuzz);
      cornea += vec3(.94,1.,1.)*fill(length(pupil-glint-vec2(.34*s,-.1))-.062,fuzz);
      cornea += vec3(.88,.55,.11)*spot(pupil,vec2(.203,-.717),vec2(.19,.066));
      c = mix(c,cornea,fill(dist,fuzz)*(1.-smoothstep(.944,1.,lid)));
      c = mix(c,vec3(.037,.009,.019),fill(line,fuzz));
    }
    return c;
  }
`;
