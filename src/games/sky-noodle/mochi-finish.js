import { ShaderMaterial } from '@iwsdk/core';
import { pane } from './sculpt.js';

// Sculpt supplies local UVs per oval, horn and sail. Keep the tiny details in
// the same draw as their host part and filter them out at sky distances.
export const SAIL=11, SCALES=12, FACE=13, EYE=14, HORN=15, BELLY=16, FIN=17;
export function mochiFinish(uniforms){
  return new ShaderMaterial({
    uniforms:{...uniforms,regal:{value:0},fold:{value:0}},vertexColors:true,
    vertexShader:`
      attribute vec3 surface;
      uniform mat4 toStage;
      uniform float regal;
      varying vec3 point,eye,N,paint,detail;
      void main(){
        vec3 p=position;
        if(surface.z==${HORN}.)p+=vec3(sign(p.x)*.08,.28,-.16)*regal*surface.y;
        point=(toStage*modelMatrix*vec4(p,1.)).xyz;
        eye=(toStage*vec4(cameraPosition,1.)).xyz;
        N=mat3(toStage*modelMatrix)*normal;
        paint=color;
        detail=surface;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      ${pane}
      varying vec3 N,paint,detail;
      uniform float flash,regal,clock,fold;
      const vec3 gold=vec3(1.,.52,.095), pearl=vec3(1.,.91,.66);
      float disc(float d,float radius,float aa){
        return 1.-smoothstep(radius-aa,radius+aa,d);
      }
      float star(vec2 p,float aa){
        vec2 q=sqrt(abs(p));
        return disc(q.x+q.y,1.,aa);
      }
      vec3 jewelEye(vec2 p,float aa){
        float r=length(p);
        vec2 axis=p/max(r,.001);
        float ray=sin(26.*atan(p.y,p.x+.0001)+r*4.);
        vec3 iris=mix(vec3(.018,.027,.16),vec3(.026,.89,.79),smoothstep(-.5,.9,-axis.y));
        iris*=.89+.11*ray*(1.-smoothstep(.02,.11,aa));
        vec3 c=mix(vec3(.035,.009,.076),iris,disc(r,.89,aa));
        c=mix(c,vec3(.013,.005,.041),disc(length((p-vec2(0.,.09))*vec2(1.08,.94)),.66,aa));
        c+=vec3(.14,.13,.32)*smoothstep(.21,.68,p.y)*disc(r,.92,aa);
        c+=vec3(.56,1.,1.)*disc(length(p-vec2(.33,-.52)),.105,aa);
        c+=vec3(1.3)*disc(length(p-vec2(-.29,.36)),.225,aa);
        c+=vec3(1.1)*star((p-vec2(.34,.22))*vec2(4.7,3.8),aa*3.);
        return c;
      }
      void main(){
        clipGlass();
        vec2 uv=detail.xy;
        float aa=max(.001,max(fwidth(uv.x),fwidth(uv.y)));
        float fine=1.-smoothstep(.018,.085,aa);
        vec3 n=normalize(N),view=normalize(eye-point);
        vec3 key=normalize(vec3(-.55,.85,.48));
        float facing=max(0.,dot(n,view)),rim=1.-facing;
        float shine=.035, gloss=29.;
        int kind=int(detail.z+.5);
        vec3 c=paint, glow=vec3(0.);
        if(kind==${EYE}){
          gl_FragColor=vec4(jewelEye(uv,aa),1.);
          #include <colorspace_fragment>
          return;
        }else if(kind==${SAIL}){
          // Peach to raspberry silk with scalloped gold piping, luminous
          // diamonds and a moving caustic that follows the wing fold.
          float x=uv.x,y=uv.y,edge=abs(x-.5)*2.;
          float band=y-.055*edge*edge;
          c=mix(vec3(.31,.032,.28),vec3(1.,.15,.28),smoothstep(.05,.56,y));
          c=mix(c,vec3(1.,.59,.22),smoothstep(.49,.91,y));
          c=mix(c,vec3(.38,.064,.29),smoothstep(.79,.86,band));
          c=mix(c,gold,smoothstep(.948-aa,.966+aa,y));
          float line=disc(abs(band-.753),.013,aa);
          vec2 q=(uv-vec2(.5,.51))*vec2(2.7,6.5);
          float gem=star(q,aa*4.);
          float spots=disc(length(vec2((edge-.52)*.51,(band-.88)*2.1)),.046,aa*1.6);
          float veins=disc(abs(edge+.17*y-.66),.014,aa*2.)*(1.-smoothstep(.3,.73,y));
          glow=pearl*(.43*line+.77*spots+.22*veins)*fine+vec3(1.,.91,.67)*gem;
          float sweep=sin(11.*y-4.*clock+1.7*edge);
          glow+=c*(.21+.16*rim+.09*sweep+.44*fold);
          shine=.12;
        }else if(kind==${SCALES} || kind==${FACE}){
          vec2 tile=uv*(kind==${FACE}?vec2(26.,15.):vec2(19.,12.));
          float row=floor(tile.y);
          tile.x+=.5*mod(row,2.);
          vec2 f=fract(tile)-.5;
          float ridge=f.y+.26-.93*f.x*f.x;
          float mask=kind==${FACE}?smoothstep(.098,.26,min(uv.x,1.-uv.x)):1.;
          mask*=smoothstep(.02,.27,uv.y)*(1.-smoothstep(.81,.98,uv.y));
          float fade=mask*(1.-smoothstep(.24,.82,aa*19.));
          vec3 edge=mix(vec3(.49,.26,1.),vec3(.24,.83,1.),.5+.5*sin(uv.y*11.+rim*4.+clock*.8));
          c*=.76+.34*uv.y;
          c+=edge*(.13+.31*rim)*mask;
          c+=fade*(edge*(.31*disc(abs(ridge),.065,.055)+.08*(.5-f.y))
            -.21*c*disc(abs(ridge+.12),.072,.06));
          glow+=mask*regal*gold*.22;
          shine=.09;
        }else if(kind==1 || kind==${HORN}){
          c*=.69+.38*n.y;
          c+=gold*.65*disc(abs(n.y+.35),.105,.07);
          if(kind==${HORN}){
            float spiral=fract(uv.y*4.4+uv.x);
            c=mix(c,pearl,smoothstep(.59,1.,uv.y));
            c*=1.-.44*fine*disc(abs(spiral-.55),.065,.055);
            glow+=pearl*.44*fine*disc(abs(spiral-.69),.045,.045);
          }
          shine=1.32;gloss=57.;
        }else if(kind==${BELLY}){
          float rib=fract(uv.y*8.);
          c*=1.-.18*fine*disc(abs(rib-.44),.09,.082);
        }else if(kind==${FIN} || kind==8){
          c=mix(c,vec3(1.,.53,.19),uv.y*.78);
          float stripe=disc(abs(uv.y-.65),.04,aa);
          glow+=c*(.09+.32*rim*rim)+pearl*stripe*.24*fine;
        }else if(kind==2){
          glow=.85*c;shine=.4;
        }
        float light=smoothstep(-.88,.91,dot(n,key));
        vec3 lit=c*mix(vec3(.39,.31,.55),vec3(1.14,1.04,1.),light);
        lit+=glow+shine*vec3(1.,.92,.78)*pow(max(0.,dot(n,normalize(view+key))),gloss);
        lit+=vec3(.42,.66,1.)*max(0.,-n.x)*rim*rim*.36;
        lit+=(vec3(1.,.61,.32)*(.24+.32*light)+flash*gold*.6)*rim*rim*rim;
        gl_FragColor=vec4(lit,1.);
        #include <colorspace_fragment>
      }`,
  });
}
