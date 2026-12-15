import * as T from 'three';
import {mesh} from './art.js';
import {pigment} from './hillside.js';

const {sin,cos,PI}=Math;
export const ice=-.13;

// The folded light, stars and last band of mist share one opaque sky pass.
// Sample the pigments along the folds so they hold together in stereo.
export function polarNight(land,clock,grain=pigment(),eclipse={value:0},beam=new T.Vector3()){
 const sky=mesh(land,new T.BoxGeometry(44,44,44),new T.ShaderMaterial({
   side:T.BackSide,depthWrite:false,uniforms:{clock,grain:{value:grain},eclipse,beam:{value:beam},lake:{value:ice}},
   vertexShader:`
    varying vec3 ray,eye;
    void main(){
      eye=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz;
      ray=position-eye;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      gl_Position.z=gl_Position.w;
    }`,
   fragmentShader:`
    varying vec3 ray,eye;
    uniform sampler2D grain;
    uniform float clock,eclipse,lake;
    uniform vec3 beam;
    void main(){
      vec3 d=normalize(ray);
      // A single horizon for the viewer and the reflected sky. Anchor
      // the frost to the horizontal lake in rail space for both eyes.
      float x=atan(d.x,-d.z), y=abs(d.y);
      vec3 p=eye+d*((lake-eye.y)/min(-.0002,d.y));
      float pixel=max(.00055,fwidth(d.y));
      float a=x*6.+clock*.17;
      float fold=sin(a+1.16*sin(1.54*a-clock*.32));
      float u=x+.06*fold+.014*clock;
      float base=.096+.042*fold+.026*sin(a*2.3);
      vec3 brush=texture2D(grain,vec2(1.73*u,.38*y+.011*clock)).rgb;
      float h=y-base+.018*brush.r;
      float light=smoothstep(-.028,.016,h)*(1.-smoothstep(.014,.16+.17*brush.r,h));
      float hem=1.-smoothstep(.0,.052,abs(h));
      vec3 ice=mix(vec3(.009,.84,.53),vec3(.14,.07,.56),smoothstep(.014,.18,h)+.12*sin(a));
      vec3 c=mix(vec3(.006,.008,.056),vec3(.121,.195,.323),1.-smoothstep(-.025,.17,y));
      c+=ice*(light+.31*hem)*(.07+.62*brush.r*brush.g+.23*brush.b);
      c+=vec3(.13,.065,.28)*(1.-smoothstep(.0,.1,abs(y-.18+.065*sin(9.*u))));
      // Leave the darkest part of the curtain behind the visitor.
      c*=1.-.44*eclipse*smoothstep(.018,.135,y);
      vec2 stars=vec2(x,y)*83.;
      float seed=texelFetch(grain,ivec2(mod(floor(stars),128.)),0).b;
      float r=length(fract(stars)-.5);
      c+=smoothstep(.91,1.,seed)*(1.-smoothstep(.015,max(.17,fwidth(stars.x)*.72),r))*(.78+.22*sin(clock+seed*500.));
      // A pale ribbon of polar twilight and a sliver of distant land.
      float haze=1.-smoothstep(.0,.064,y);
      float ridge=.008+.005*sin(21.*x)+.003*sin(47.*x)+.001*sin(136.*x);
      c=mix(c,vec3(.38,.307,.472),.57*haze);
      c=mix(c,vec3(.129,.167,.284),.69*(1.-smoothstep(ridge-pixel,ridge+pixel,y)));
      c+=vec3(.087,.102,.181)*(1.-smoothstep(.0,.009,y));
      float moon=length(vec2(x+.304,y-.106));
      c+=vec3(.63,.79,1.)*(.32*exp(-moon*25.)+1.-smoothstep(.014-pixel,.014+pixel,moon));
      if(d.y<0.){
        // Wisps of windblown snow and seams in otherwise still glass.
        vec3 scratch=texture2D(grain,p.xz*vec2(.043,.234)).rgb;
        float line=abs(scratch.r+.14*scratch.g-.5);
        float seam=1.-smoothstep(.001,.018,line);
        float frost=smoothstep(.58,.85,scratch.g+.13*scratch.r);
        float shallow=smoothstep(.014,.31,y);
        float grazing=smoothstep(.0,.022,y);
        c=mix(c,mix(c*vec3(.74,.82,.95),vec3(.009,.037,.091),.24+.59*shallow),grazing);
        c+=vec3(.115,.211,.255)*(.51*frost+.21*seam+.19*scratch.r)*shallow;
        vec2 lamp=p.xz-beam.xz;
        float radius=.11+.68*beam.y;
        float path=1.-smoothstep(.0,radius*radius,dot(lamp,lamp));
        c+=vec3(.68,.31,.085)*path*(.18+.42*scratch.g)*smoothstep(.18,.77,-beam.z);
        c+=vec3(.076,.105,.133)*exp(-abs(x+.304)*39.)*(.21+frost)*grazing;
      }
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
 }));
 sky.renderOrder=8;
 return grain;
}

// Let a patch of sky briefly resolve into a back and two flukes. The
// continuous volume gives different contours to each eye. No eyes, scales,
// particle trail or solid surface. Only the lit folds are ever drawn.
export function whale(land,clock,grain){
 const points=[],indices=[];
 function sweep(rings,side=0){
   const start=points.length/3,n=side?8:18;
   rings.forEach(([x,y,z,w,h],i)=>{
     for(let j=0;j<n;j++){
       const a=j*2*PI/n;
       if(side)points.push(x-side*w*sin(a),y+h*cos(a),side*z);
       else points.push(x,y+h*cos(a),z+w*sin(a));
       if(!i)continue;
       const b=start+i*n+j,c=start+i*n+(j+1)%n;
       indices.push(b-n,c-n,b,b,c-n,c);
     }
   });
 }
 sweep([[-1.75,.06,0,.01,.02],[-1.67,.04,0,.22,.22],[-1.42,.04,0,.36,.34],
   [-1.02,.02,0,.43,.43],[-.54,.02,0,.45,.47],[.05,.01,0,.36,.41],
   [.45,.03,0,.27,.305],[.86,.05,0,.165,.18],[1.25,.09,0,.082,.095],[1.51,.12,0,.04,.052]]);
 for(const side of [-1,1]){
   sweep([[1.51,.12,0,.11,.052],[1.59,.11,.22,.24,.062],[1.61,.13,.47,.17,.044],
     [1.74,.22,.73,.01,.01]],side);
   sweep([[-.79,-.16,.29,.18,.075],[-.51,-.25,.55,.19,.055],[-.25,-.36,.72,.11,.04],[.04,-.49,.85,.008,.01]],side);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setIndex(indices);
 g.computeVertexNormals();
 const presence={value:0};
 const visitor=mesh(land,g,new T.ShaderMaterial({
   transparent:true,depthWrite:false,uniforms:{clock,presence,grain:{value:grain},strength:{value:1}},
   vertexShader:`
     uniform float clock;
     varying vec3 p;
     varying float edge;
     void main(){
       p=position;
       float tail=smoothstep(-.51,1.71,p.x);
       float stroke=clock*1.24-1.72*p.x;
       vec3 q=p;
       q.y+=tail*.35*sin(stroke)+.11*abs(p.z)*sin(clock*.62);
       vec4 eye=modelViewMatrix*vec4(q,1.);
       vec3 n=normal;
       n.x+=tail*.60*cos(stroke)*n.y;
       edge=1.-abs(dot(normalize(normalMatrix*n),normalize(eye.xyz)));
       gl_Position=projectionMatrix*eye;
     }`,
   fragmentShader:`
     varying vec3 p;
     varying float edge;
     uniform float clock,presence,strength;
     uniform sampler2D grain;
     void main(){
       vec2 uv=vec2(p.x+.26*p.z,p.y);
       vec3 brush=texture2D(grain,uv*vec2(.54,.72)-vec2(clock*.047,0.)).rgb;
       float fold=.6*p.x+.16*sin(4.*p.x-clock*.68);
       float strand=sin(26.*(p.y+.1*fold+.09*brush.r)-clock*.81);
       float lace=smoothstep(.33,.88,brush.r*.74+strand*.21+edge*.69);
       float phase=brush.g*.55+.18*sin(2.*p.x-clock*.67);
       float opacity=presence*smoothstep(.23,.74,phase+.54*presence)*(.13+.66*lace);
       vec3 ink=mix(vec3(.035,.092,.26),vec3(.131,.74,.71),lace);
       ink+=vec3(.72,.82,.83)*smoothstep(.68,.98,edge)*brush.r;
       ink+=vec3(.45,.31,.12)*smoothstep(.82,.98,brush.b);
       gl_FragColor=vec4(ink,opacity*strength);
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
     }`
 }));
 visitor.name='Aurora tide';

 // Reuse the exact deformed contour. Mirror in the ice plane, with a
 // lower contribution so the broken light reads beneath the steel.
 const mirror=new T.Group();
 mirror.position.y=2*ice;mirror.scale.y=-1;land.add(mirror);
 const echo=mesh(mirror,g,new T.ShaderMaterial({
   vertexShader:visitor.material.vertexShader,fragmentShader:visitor.material.fragmentShader,
   uniforms:{...visitor.material.uniforms,strength:{value:.32}},
   transparent:true,depthWrite:false
 }));
 visitor.visible=echo.visible=false;
 return (u,t,height=1.55)=>{
   presence.value=T.MathUtils.smoothstep(u,0,.34)*(1-T.MathUtils.smoothstep(u,.67,1));
   visitor.visible=echo.visible=presence.value>0;
   const span=T.MathUtils.smoothstep(height,1.36,2.4);
   visitor.scale.setScalar(1.03+.35*span);
   visitor.position.set(5.4-10.8*u,height-.16+.16*sin(PI*u),-9.74+.19*cos(PI*u));
   visitor.rotation.set(.53+.25*sin(.48*t),-.14,-.12*cos(PI*2*u));
   if(echo.visible){
     echo.position.copy(visitor.position);
     echo.quaternion.copy(visitor.quaternion);
     echo.scale.copy(visitor.scale);
   }
   return visitor.position;
 };
}
