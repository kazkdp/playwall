import { ShaderMaterial } from 'three';
import { windowed } from './art.js';

// Opaque, stereo-safe candy lighting. Use each eye's reflection vector for
// the softboxes, tinted edge light and the apparent depth of solid sweets.
export function glaze(mood, glass) {
  return windowed(new ShaderMaterial({
    vertexColors: true,
    uniforms: { ...mood.uniforms, uGlass: { value: glass } },
    vertexShader: `
      uniform mat4 uGlass;
      attribute float finish, pattern;
      varying vec3 P, N, C, eye, localN;
      varying float surface, seed, glassZ, hit;
      void main(){
        P = position;
        N = localN = normal;
        C = color;
        surface = finish;
        seed = fract(pattern);
        // The short warm edge flash travels with just the compressed piece.
        hit = floor(pattern);
        vec4 p = vec4(position, 1.);
        #ifdef USE_INSTANCING
          p = instanceMatrix * p;
          mat3 m = mat3(instanceMatrix);
          N = m * (normal / max(vec3(1.e-7),vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))));
        #endif
        #ifdef USE_INSTANCING_COLOR
          if (min(color.r,min(color.g,color.b)) > .999) C *= instanceColor;
        #endif
        glassZ = p.z;
        eye = (uGlass * vec4(cameraPosition,1.)).xyz - p.xyz;
        gl_Position = projectionMatrix * modelViewMatrix * p;
      }`,
    fragmentShader: `
      varying vec3 P, N, C, eye, localN;
      varying float surface, seed, glassZ, hit;
      uniform vec3 uSky, uSun, uGround, uRim;
      uniform float uNight;
      float hash(vec2 p) {
        vec3 q = fract(vec3(p.xyx) * vec3(.1031,.103,.0973));
        q += dot(q, q.yzx + 33.33);
        return fract((q.x + q.y) * q.z);
      }
      float noise(vec2 p) {
        vec2 a=floor(p), f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),
                   mix(hash(a+vec2(0,1)),hash(a+vec2(1)),f.x),f.y);
      }
      float spot(vec2 p, float r) {
        vec2 i=floor(p);
        float size = length(fract(p)-.28-.44*vec2(hash(i),hash(i+4.)));
        return 1.-smoothstep(r*.56,r,size);
      }
      float sq(float x){return x*x;}
      void main() {
        // Oversize toppings and the squash animation can extend past the
        // collision envelope on the return swing. Keep them behind glass.
        if (glassZ > 0.) discard;
        vec3 n=normalize(N), v=normalize(eye), c=C;
        vec3 L=normalize(vec3(-.58,.8,.61));
        float edge=1.-clamp(dot(n,v),0.,1.);
        float rim=sq(edge), y=P.y;
        vec2 uv=vec2(atan(P.x,P.z)/6.283185+.5, y);
        vec2 q=P.xz + vec2(.46,-.81)*y + seed;
        float gloss=.38, power=55., translucence=.15, occlusion=1.;
        if(surface<1.5){
          // The outer griddle crust curls under around a pale, porous middle.
          float toast=noise(q*7.)*.7+noise(q*19.)*.3;
          float side=1.-smoothstep(.35,.93,abs(localN.y));
          float seam=smoothstep(.035,.41,abs(y+.015)+.18*(toast-.5));
          vec3 crust=mix(vec3(.24,.055,.004),vec3(.98,.366,.043),toast);
          vec3 inside=mix(vec3(.94,.435,.11),vec3(1.,.74,.36),toast);
          c=mix(crust,inside,side*(1.-.86*seam));
          vec2 pore=uv*vec2(71.,6.)+seed*3.;
          c*=1.-.17*spot(pore,.21)*step(.57,hash(floor(pore)))*side;
          c*=.85+.19*noise(q*38.);
          // Thin caramel band on the griddle edge and a flecked golden crust.
          float band=abs(y-.327-.037*sin(uv.x*32.+seed*11.)-.024*toast);
          c*=.94+.09*seed-.22*side*(1.-smoothstep(.005,.073,band));
          c+=side*vec3(.21,.114,.024)*(1.-smoothstep(.0,.063,abs(band-.084)));
          occlusion=1.-.69*side*(1.-smoothstep(-.49,-.17,y));
          // Fine bubbles, a warm baked rim and patchy butter on the cut face.
          float top = smoothstep(.57,.96,localN.y);
          c=mix(c,c*vec3(1.34,1.12,.9),top*smoothstep(.25,.46,length(P.xz)));
          c+=vec3(.13,.045,.012)*top*smoothstep(.44,.71,toast);
          // Rounded pinholes and a buttery lip soften the edges between layers.
          float pits=spot(uv*vec2(42.,4.)+seed*7.,.204)*side;
          c*=1.-.2*pits;
          c+=vec3(.117,.064,.015)*side*(1.-smoothstep(.02,.138,abs(y-.126)));
          gloss=.09+.22*top*smoothstep(.52,.72,toast); power=21.; translucence=.24;
        } else if(surface<2.5){
          c*=vec3(.84,.60,.51)+vec3(.54,.72,.6)*smoothstep(-.28,.42,y);
          c+=vec3(.28,.088,.002)*sq(1.-abs(n.y));
          c+=.29*C*exp(-abs(dot(n,v)-.39)*15.);
          c+=vec3(.26,.12,.032)*spot(uv*vec2(38.,6.)-.13*v.xy,.115);
          float syrup=smoothstep(.53,.94,abs(localN.z)+abs(localN.x));
          c+=vec3(.21,.086,.014)*syrup*sq(sin(uv.x*31.416+seed*5.+y*.42));
          c+=.18*C*rim;
          gloss=1.22; power=67.; translucence=.53;
        } else if(surface<3.5){
          if(C.r>.8 && C.b<.02 && C.g<.52) {
            float peel=spot(uv*vec2(67.,32.),.24);
            c*=.96+.13*noise(q*32.)-.16*peel;
          } else if(C.r>.8 && C.b>.02 && C.g<.16) {
            vec2 u=uv*vec2(11.,5.);
            u.x+=.5*mod(floor(u.y),2.);
            float pit=length((fract(u)-.5)*vec2(1.,.7));
            c*=.52+.48*smoothstep(.1,.23,pit);
            c=mix(c,vec3(1.,.67,.14),1.-smoothstep(.074,.13,pit));
          }
          c*=.69+.5*smoothstep(-.4,.26,y);
          gloss=.71; power=104.; translucence=.45;
        } else if(surface<4.5){
          c*=.93+.07*localN.y;
          c+=vec3(.21,.15,.08)*rim;
          gloss=.37; power=42.; translucence=.31;
        } else if(surface<5.5){
          vec3 r=reflect(-v,n);
          c*=.39+.6*smoothstep(-.1,.24,r.y)+.51*sq(sin(6.*r.x));
          gloss=1.; power=120.;
        } else if(surface<7.5){
          // Saturated core, soft transmitted colour at the foot, tiny
          // suspended bubbles in the gel and cut facets in rock candy.
          vec2 g=P.xy+.27*P.z;
          if(surface>6.5){
            vec2 facet=g*vec2(3.,4.)+vec2(.31*y,.59*P.x);
            facet.x+=.41*floor(facet.y);
            float tile=hash(floor(facet)+step(fract(facet.x),fract(facet.y))*.61);
            c=mix(c,c.bgr,.16*tile)*(.57+.56*tile);
            c+=.44*smoothstep(.72,1.,tile)*rim;
            c+=.38*sq(max(0.,cos(9.*g.x+3.*y+v.x*1.2)))*C;
            c+=vec3(.64,.86,1.)*spot(g*4.+.1*v.xy,.065);
          } else {
            float bubbles=spot(g*6.-.05*v.xy,.14)*step(.53,hash(floor(g*6.)));
            c+=bubbles*.34;
          }
          c*=.52+1.4*sq(y+.18)+rim;
          c+=vec3(.7,.9,1.)*(1.-smoothstep(.001,.027,abs(abs(P.x+.025*v.x)-.42)))*.38;
          c+=C*.48*exp(-sq((y+.34)*10.));
          gloss=1.; power=95.; translucence=.64;
        } else if(surface<8.5){
          float baked=noise(q*14.);
          c*=.77+.38*baked;
          c*=.58+.42*smoothstep(.226,.376,y);
          c*=1.-.21*spot(P.xy*vec2(15.,28.),.28);
          vec2 lattice=abs(fract(vec2(P.x+y,P.x-y)*7.)-.5);
          c*=1.-.17*(1.-smoothstep(.04,.113,min(lattice.x,lattice.y)));
          gloss=.12; power=23.;
        } else if(surface<9.5){
          float swirl=abs(sin((P.x+.128*sin(9.*P.y))*24.+seed));
          float drizzle=smoothstep(.87,.98,swirl)*smoothstep(.31,.43,P.z);
          c=mix(c,vec3(1.,.891,.647),drizzle*.91);
          gloss=.9; power=76.; translucence=.38;
        } else if(surface<10.5){
          float wave=.072*sin(uv.x*12.566);
          float stripe=abs(y+wave);
          vec3 enamel=mix(vec3(.017,.058,.41),vec3(.73,.009,.163),C.r);
          c=mix(c,enamel,smoothstep(.143,.16,stripe));
          c+=.11*vec3(.68,.93,1.)*smoothstep(.59,.95,cos(uv.x*37.70+y*14.));
          c=mix(c,vec3(.88,1.,1.),1.-smoothstep(.011,.023,abs(stripe-.218)));
          c+=.34*spot(uv*vec2(26.,10.),.195);
          gloss=.87; power=86.;
        } else if(surface<11.5){
          // Chantilly filling, jam and alternating bands of sponge.
          float line=abs(y+.07+.014*cos(uv.x*44.));
          c=mix(C*.83,vec3(1.,.827,.52),smoothstep(.085,.105,line)*.58);
          c*=.83+.27*noise(q*29.);
          c=mix(c,vec3(1.,.956,.83),1.-smoothstep(.055,.08,line));
          c=mix(c,vec3(.72,.013,.09),1.-smoothstep(.015,.026,line));
          gloss=.15; power=25.;
        } else if(surface<12.5){
          float scoop=noise(q*14.);
          c*=.74+.39*scoop;
          c=mix(c,vec3(.241,.036,.046),smoothstep(.69,.772,scoop)*.57);
          c*=.82+.24*smoothstep(-.31,.18,y);
          gloss=.18; power=25.; translucence=.36;
        } else if(surface<13.5){
          float line=abs(y+.082);
          float stripe=step(.5,fract(P.x*5.+y*5.));
          c=mix(c,vec3(1.,.95,.82),.85*stripe*smoothstep(.19,.21,line));
          c*=.8+.2*cos(y*12.);
          gloss=.74;
        } else if(surface<14.5){
          c*=.65+.48*smoothstep(-.49,.35,y);
          c+=vec3(.129,.041,.009)*rim;
          c+=.125*C*smoothstep(.86,1.,cos(22.*P.x+sin(P.z*8.)));
          gloss=.76; power=84.;
        } else if(surface<15.5){
          float lace=1.-smoothstep(.15,.25,abs(y));
          c*=.76+.31*noise(q*34.)-.32*lace*spot(uv*vec2(74.,10.),.32);
          c+=.11*lace+.16*rim;
          c+=vec3(.44,.29,.21)*spot(q*23.,.135);
          c=mix(c,vec3(.99,.79,.68),.62*smoothstep(.96,1.,cos(28.*P.x+7.*P.z))*smoothstep(.23,.37,y));
          gloss=.22; translucence=.38;
        } else if(surface<16.5){
          c*=.64+.52*noise(q*24.)-.29*spot(q*33.,.29);
          gloss=.19; power=33.;
        } else if(surface<17.5){
          float radius=length(P.xz);
          float slice=abs(fract(uv.x*10.)-.5);
          float pith=1.-smoothstep(.009,.027,slice*radius);
          c*=.82+.23*noise(q*25.);
          c=mix(c,vec3(1.,.96,.67),pith*(1.-smoothstep(.394,.441,radius)));
          c+=.26*spot(uv*vec2(85.,7.),.22);
          float segments=smoothstep(.45,.86,abs(localN.y));
          c+=vec3(.29,.156,.019)*segments*sq(cos(uv.x*125.66+radius*4.));
          c=mix(c,vec3(1.,.293,.011),.76*smoothstep(.439,.47,radius));
          gloss=.55; power=64.; translucence=.54;
        } else if(surface>20.5){
          // The rind wraps the outside only. White pith borders both cut faces.
          float r=length(P.xz);
          float band=cos(uv.x*87.965+.47*sin(y*10.+uv.x*37.699)+.34*sin(y*23.+seed));
          vec3 rind=mix(vec3(.009,.23,.044),vec3(.58,.946,.054),smoothstep(-.35,.39,band));
          c=mix(c,vec3(.84,1.,.52),smoothstep(.367,.424,r));
          float cut=y+.021*sin(uv.x*31.416);
          c=mix(c,rind,smoothstep(.438,.461,r)*(1.-smoothstep(.04,.133,cut)));
          c=mix(c,C,smoothstep(.19,.26,cut)*smoothstep(.414,.45,r));
          c*=.83+.26*noise(q*26.);
          gloss=.49; power=58.; translucence=.42;
        } else if(surface>19.5){
          vec2 paper=uv*vec2(16.,4.);
          float dotMask=length((fract(paper)-.5)*vec2(1.,.91));
          c=mix(c,vec3(1.,.93,.64),1.-smoothstep(.134,.198,dotMask));
          c=mix(c,vec3(1.,.5,.069),smoothstep(.178,.199,abs(y+.247)));
          gloss=.27;
        } else if(surface>18.5){
          vec2 fruit=(P.xy+vec2(.096,.084))*vec2(1.,1./.71);
          float radius=length(fruit);
          float vein=abs(fract(atan(fruit.y,fruit.x)*1.4324)-.5)*radius;
          c=mix(vec3(1.,.26,.014)+.29*noise(fruit*66.),vec3(1.,.94,.58),
            1.-smoothstep(.003,.009,vein));
          gloss=.69; translucence=.4;
        } else {
          // Crosshatched biscuit on the broad faces and visibly darker
          // baked edges on the cut sides of the wafer.
          vec2 grid=vec2(P.x+P.z,P.y-P.z*.32)*vec2(5.,14.);
          vec2 diamond=abs(fract(vec2(grid.x+grid.y,grid.x-grid.y))-.5);
          float edgeDist=min(diamond.x,diamond.y);
          float ridge=1.-smoothstep(.06,.18,edgeDist);
          c*=.58+.42*ridge+.16*noise(q*18.);
          c+=vec3(.22,.12,.052)*ridge;
          gloss=.15; power=28.;

        }
        vec3 r=reflect(-v,n);
        float key=clamp((dot(n,L)+.29)/1.29,0.,1.);
        vec3 ambient=mix(uGround,uSky,n.y*.5+.5);
        vec3 col=c*(.21+.25*ambient+.74*key*mix(uSun,vec3(1.),.52));
        // A warm bounce inside each rounded silhouette and a cool rim.
        col+=translucence*sqrt(c)*(.32*rim+.28*max(0.,-n.y));
        col*=occlusion;
        col*=.69+.31*smoothstep(-.51,-.29,y);
        vec3 strip=normalize(vec3(.79,.35,.45));
        float spec=pow(max(0.,dot(n,normalize(L+v))),power);
        float box=exp(-sq((r.y-.48)*10.)-sq((r.x+.42)*2.8))*smoothstep(.05,.6,r.z);
        float kicker=pow(max(0.,dot(strip,r)),power*.46);
        col+=gloss*(vec3(1.,.985,.915)*(spec*1.35+.69*box)+vec3(.66,.89,1.)*kicker);
        col+=mix(vec3(.97,.84,.69),uRim,.65)*rim*edge*(.07+.48*gloss);
        // Softbox ribbon and a second cool pin light like the jelly skins.
        float ribbon = exp(-sq((r.y-.68)*16.)-sq((r.x-.17)*2.5));
        float pin = exp(-sq((r.x+.79)*18.)-sq((r.y-.34)*15.));
        col += gloss*vec3(.83,.91,1.)*(.43*ribbon+.71*pin)*smoothstep(.1,.8,r.z);
        col+=uRim*uNight*rim*.105;
        col+=hit*(.09+.22*rim)*vec3(1.,.52,.1);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  }));
}
