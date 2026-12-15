import * as T from 'three';
import {mesh} from './art.js';
import {pigment} from './hillside.js';

const {sin,cos,PI}=Math;
export const ice=-.13;

// Shared by the lake and the narrow reflected silhouettes on top of it.
export const iceProjection=`
 vec2 iceUV(vec2 p){
   return vec2(.051*p.x,.197*p.y+.021*p.x+.039*sin(1.56*p.x+.52*p.y));
 }`;

// The folded light, stars and last band of mist share one opaque sky pass.
// Sample the pigments along the folds so they hold together in stereo.
export function polarNight(land,clock,grain=pigment(),beam=new T.Vector3()){
 const eclipse={value:0},turn={value:0},flight={value:new T.Vector3()};
 const sky=mesh(land,new T.BoxGeometry(44,44,44),new T.ShaderMaterial({
   side:T.BackSide,depthWrite:false,uniforms:{clock,turn,flight,grain:{value:grain},eclipse,beam:{value:beam},lake:{value:ice}},
   vertexShader:`
    varying vec3 ray,eye;
    varying float ribbonHeight;
    uniform vec3 flight;
    void main(){
      eye=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz;
      ray=position-eye;
      ribbonHeight=normalize(flight-eye).y;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      gl_Position.z=gl_Position.w;
    }`,
   fragmentShader:`
    varying vec3 ray,eye;
    varying float ribbonHeight;
    uniform sampler2D grain;
    uniform float clock,eclipse,lake,turn;
    uniform vec3 beam;
    ${iceProjection}
    void main(){
      vec3 d=normalize(ray);
      // A single horizon for the viewer and the reflected sky. Anchor
      // the frost to the horizontal lake in rail space for both eyes.
      float x=atan(d.x,-d.z), y=abs(d.y);
      vec3 p=eye+d*((lake-eye.y)/min(-.0002,d.y));
      float pixel=max(.00055,fwidth(d.y));
      // The curtain gathers above the far turn, then unwinds as
      // the last car comes home. Leave a pocket of dark around the moon.
      float a=x*6.+clock*.145;
      float fold=sin(a+1.16*sin(1.54*a-clock*.32));
      float u=x+.06*fold+.014*clock;
      float base=.123+.045*fold+.024*sin(a*2.3)-.027*turn;
      // Meet the whale at eye-relative height, including its mirrored sky.
      base=mix(base,ribbonHeight-.052+.021*fold,.88*eclipse);
      vec3 brush=texture2D(grain,vec2(1.73*u,.38*y+.011*clock)).rgb;
      float h=y-base+.018*brush.r;
      float light=smoothstep(-.024,.016,h)*(1.-smoothstep(.014,.15+.17*brush.r,h));
      float hem=1.-smoothstep(.0,.033,abs(h));
      vec3 silk=mix(vec3(.014,.79,.52),vec3(.21,.085,.62),smoothstep(.014,.18,h));
      float moon=length(vec2(x+.304,y-.106));
      float veil=(.035+.72*brush.r*brush.g+.165*brush.b)*(.68+.46*turn);
      veil*=.26+.74*smoothstep(.02,.16,moon);
      vec3 c=mix(vec3(.003,.006,.039),vec3(.066,.124,.257),1.-smoothstep(.0,.19,y));
      c+=silk*(light+.34*hem)*veil;
      c+=vec3(.09,.044,.237)*(1.-smoothstep(.0,.11,abs(y-.196+.065*sin(9.*u))));
      c*=1.-.23*eclipse*smoothstep(.018,.135,y);
      // Scatter the stars within their cells and lose the faint ones in haze.
      vec2 stars=vec2(x,y)*83.;
      float seed=texelFetch(grain,ivec2(mod(floor(stars),128.)),0).b;
      vec2 offset=.27+.46*fract(seed*vec2(63.,137.));
      float r=length(fract(stars)-offset);
      float star=smoothstep(.912,1.,seed)*(1.-smoothstep(.015,max(.158,fwidth(stars.x)*.72),r));
      c+=star*(.57+.21*sin(clock+seed*500.))*smoothstep(.018,.085,y);

      // Last apricot light in the west, two banks of distant hills
      // separated by a narrow ribbon of mist at the waterline.
      float west=1.-smoothstep(.0,.74,abs(x+.21));
      float haze=1.-smoothstep(.0,.068+.018*west,y);
      vec3 dusk=mix(vec3(.256,.246,.463),vec3(.83,.35,.281),west*(.84-.51*turn));
      c=mix(c,dusk,.87*haze*haze);
      float shift=eye.x+eye.z*d.x;
      float farX=x+.009*shift,nearX=x+.026*shift;
      float farBank=.015+.007*sin(15.*farX)+.003*sin(43.*farX)+.0014*sin(149.*farX);
      float ridge=.006+.004*sin(21.*nearX)+.002*sin(47.*nearX)+.001*sin(136.*nearX);
      c=mix(c,vec3(.116,.136,.292),.35*(1.-smoothstep(farBank-pixel,farBank+pixel,y)));
      c=mix(c,vec3(.054,.085,.191),.66*(1.-smoothstep(ridge-pixel,ridge+pixel,y)));
      c+=vec3(.134,.132,.205)*(1.-smoothstep(.0,.006,y));
      float halo=1./(1.+480.*moon*moon);
      c+=vec3(.4,.61,.98)*halo*(.22+.47*halo);
      c+=vec3(1.,.998,.88)*(1.-smoothstep(.014-pixel,.014+pixel,moon));
      if(d.y<0.){
        // Wind scours long, shallow arcs into the snow. The ice itself
        // is still, so fine glints break up the moon without rippling.
        vec3 scratch=texture2D(grain,iceUV(p.xz)).rgb;
        float line=abs(scratch.r+.14*scratch.g-.5);
        float seam=1.-smoothstep(.001,.018,line);
        float frost=smoothstep(.58,.86,scratch.g+.13*scratch.r);
        float shallow=smoothstep(.014,.31,y);
        float grazing=smoothstep(.0,.022,y);
        c=mix(c,mix(c*vec3(.62,.75,.92),vec3(.006,.019,.063),.26+.57*shallow+.15*frost),grazing);
        c+=vec3(.115,.211,.255)*(.39*frost+.18*seam+.14*scratch.r)*shallow;
        vec2 lamp=p.xz-beam.xz;
        float radius=.14+.68*beam.y;
        float path=1.-smoothstep(.0,radius*radius,dot(lamp,lamp));
        c+=vec3(.68,.31,.085)*path*(.18+.42*scratch.g)*smoothstep(.18,.77,-beam.z);
        float glint=exp(-abs(x+.304)*39.)*(.13+frost+.42*seam);
        c+=vec3(.21,.32,.43)*glint*grazing;
      }
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
 }));
 sky.renderOrder=8;
 return {grain,eclipse,turn,flight};
}

// Let a patch of sky briefly resolve into a back and two flukes. The
// continuous volume gives different contours to each eye. No eyes, scales,
// particle trail or solid surface. Only the lit folds are ever drawn.
export function whale(land,clock,grain){
 const points=[],indices=[],ribbons=[];
 function sweep(rings,side=0,fin=false){
   const start=points.length/3,n=fin?6:side?8:18;
   rings.forEach(([x,y,z,w,h],i)=>{
     for(let j=0;j<n;j++){
       const a=j*2*PI/n;
       ribbons.push(fin?T.MathUtils.smoothstep(x,-.84,.54):0);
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
   sweep([[1.45,.116,0,.122,.063],[1.53,.116,.12,.199,.07],
     [1.616,.123,.34,.183,.057],[1.71,.164,.54,.127,.038],
     [1.89,.21,.728,.009,.009]],side);
   // Sweep each pectoral out from the shoulder, then back into a
   // twisting length of light. Its tip trails well beyond the tail.
   const fin=[[-.94,-.12,.272*side,.092,.061],[-.80,-.18,.424*side,.164,.093],
     [-.58,-.28,.624*side,.207,.095],[-.31,-.36,.85*side,.176,.081]];
   for(let i=0;i<=20;i++){
     const f=i/20,w=1-f;
     fin.push([-.07+f*(side>0?3.18:2.76),-.375+.42*f,
       side*(1.04+.29*sin(f*PI)),.123*w+.003,(.03+.037*cos(6*f)**2)*w+.002]);
   }
   sweep(fin,0,true);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('ribbon',new T.Float32BufferAttribute(ribbons,1));
 g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setIndex(indices);
 g.computeVertexNormals();
 const progress={value:0};
 const visitor=mesh(land,g,new T.ShaderMaterial({
   transparent:true,depthWrite:false,uniforms:{clock,progress,grain:{value:grain},strength:{value:1}},
   vertexShader:`
     uniform float clock;
     attribute float ribbon;
     varying vec3 p;
     varying float edge,silk;
     void main(){
       p=position;silk=ribbon;
       // A stroke runs down the spine. The flexible tips follow last.
       float tail=smoothstep(-.66,1.66,p.x)*(1.-silk);
       float tip=tail*abs(p.z);
       float stroke=clock*1.13-1.42*p.x-.76*tip;
       vec3 q=p;
       q.y+=(.042+.25*tail)*sin(stroke)+.063*abs(p.z)*sin(clock*.62);
       q.x-=.068*tail*cos(stroke);
       float floatPhase=clock*1.31-2.66*p.x+.84*p.z;
       q.y+=silk*(.18*sin(floatPhase)+.066*sin(1.66*floatPhase));
       q.z+=silk*.21*cos(floatPhase);
       vec4 eye=modelViewMatrix*vec4(q,1.);
       vec3 n=normal;
       n.x+=tail*.51*cos(stroke)*n.y;
       edge=1.-abs(dot(normalize(normalMatrix*n),normalize(eye.xyz)));
       gl_Position=projectionMatrix*eye;
     }`,
   fragmentShader:`
     varying vec3 p;
     varying float edge,silk;
     uniform float clock,progress,strength;
     uniform sampler2D grain;
     void main(){
       vec2 uv=vec2(p.x+.26*p.z,p.y);
       vec3 brush=texture2D(grain,uv*vec2(.54,.72)-vec2(clock*.047,0.)).rgb;
       float fold=.6*p.x+.16*sin(4.*p.x-clock*.68);
       float strand=sin(26.*(p.y+.1*fold+.09*brush.r)-clock*.81);
       float lace=smoothstep(.33,.88,brush.r*.74+strand*.21+edge*.69);
       float phase=brush.g*.55+.18*sin(2.*p.x-clock*.67);
       // Form from the nose back, then leave a last glimmer on the flukes.
       float wave=progress-.028*p.x;
       float presence=smoothstep(.065,.235,wave)*(1.-smoothstep(.745,.905,wave));
       float opacity=presence*smoothstep(.19,.68,phase+.54*presence)*(.14+.69*lace);
       vec3 ink=mix(vec3(.048,.105,.286),vec3(.077,.79,.61),lace);
       ink+=vec3(.66,.84,.93)*smoothstep(.62,.98,edge)*brush.r;
       ink+=silk*mix(vec3(.135,.39,.52),vec3(.38,.11,.71),.5+.5*strand);
       opacity=mix(opacity,presence*(.51+.33*lace),silk);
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
 return (u,t,ceiling=2.46)=>{
   progress.value=u;
   visitor.visible=echo.visible=u>0&&u<1;
   // The horizon is clear above the settlement. Stretch the wings
   // across the curtain and fit their vertical sweep to the opening.
   const span=T.MathUtils.clamp(ceiling-.48,.77,3.06);
   visitor.scale.set(1.32+.18*span,.55*span,.48*span);
   visitor.position.set(8.1-16.2*u,.48+.48*span+.076*sin(PI*u),-9.74+.19*cos(PI*u));
   visitor.rotation.set(.29+.136*sin(PI*u)+.072*sin(.63*t),-.14+.18*cos(PI*u),
     -.053*cos(PI*u)+.019*sin(t));
   if(echo.visible){
     echo.position.copy(visitor.position);
     echo.quaternion.copy(visitor.quaternion);
     echo.scale.copy(visitor.scale);
   }
   return visitor.position;
 };
}
