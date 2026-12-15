import * as T from 'three';
import {mesh,kit} from './art.js';
import {pigment} from './hillside.js';

const {sin,cos,PI}=Math;

// The folded light, stars and last band of mist share one opaque sky pass.
// Sample the pigments along the folds so they hold together in stereo.
export function polarNight(land,clock,grain=pigment()){
 const sky=mesh(land,new T.BoxGeometry(44,44,44),new T.ShaderMaterial({
   side:T.BackSide,depthWrite:false,uniforms:{clock,grain:{value:grain}},
   vertexShader:`
    varying vec3 ray;
    void main(){
      ray=position-(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      gl_Position.z=gl_Position.w;
    }`,
   fragmentShader:`
    varying vec3 ray;
    uniform sampler2D grain;
    uniform float clock;
    void main(){
      vec3 d=normalize(ray);
      float x=atan(d.x,-d.z), y=d.y;
      float a=x*6.+clock*.17;
      float fold=sin(a+1.16*sin(1.54*a-clock*.32));
      float u=x+.06*fold+.014*clock;
      float base=.073+.035*fold+.027*sin(a*2.3);
      vec3 brush=texture2D(grain,vec2(1.73*u,.38*y+.011*clock)).rgb;
      float h=y-base+.018*brush.r;
      float light=smoothstep(-.028,.016,h)*(1.-smoothstep(.014,.16+.17*brush.r,h));
      float hem=1.-smoothstep(.0,.052,abs(h));
      vec3 ice=mix(vec3(.009,.84,.53),vec3(.14,.07,.56),smoothstep(.014,.18,h)+.12*sin(a));
      vec3 c=mix(vec3(.006,.008,.056),vec3(.055,.16,.29),1.-smoothstep(-.08,.16,y));
      c+=ice*(light+.31*hem)*(.07+.62*brush.r*brush.g+.23*brush.b);
      c+=vec3(.13,.065,.28)*(1.-smoothstep(.0,.1,abs(y-.18+.065*sin(9.*u))));
      vec2 stars=vec2(x,y)*83.;
      float seed=texelFetch(grain,ivec2(mod(floor(stars),128.)),0).b;
      float r=length(fract(stars)-.5);
      c+=smoothstep(.91,1.,seed)*(1.-smoothstep(.015,max(.17,fwidth(stars.x)*.72),r))*(.78+.22*sin(clock+seed*500.));
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
 }));
 sky.renderOrder=8;
 return grain;
}

// A vanishing blue back, a ribbed pearl belly, tapered pectoral fins and
// paired flukes. Bend the whole silhouette in one draw, including its stars.
export function whale(land,clock){
 const k=kit(land,true);
 const rings=[[-1.43,.035,.083],[-1.31,.26,.065],[-1.04,.376,.042],[-.6,.43,0],
   [-.14,.393,-.022],[.33,.297,-.03],[.82,.177,-.007],[1.32,.069,.078],[1.54,.05,.14]];
 const xyz=[],rgb=[];
 function vertex(i,j,shade){
   const [x,r,y]=rings[i],a=j*PI/10;
   xyz.push(x,y+r*cos(a),r*.81*sin(a));
   const color=new T.Color(shade);
   const edge=Math.max(0,1-i/8);
   color.multiplyScalar(.62+.38*edge);
   rgb.push(...color.toArray());
 }
 for(let i=0;i<rings.length-1;i++)for(let j=0;j<20;j++){
   const m=Math.min(j,19-j);
   const shade=m<2?0x80daec:m<4?0x36749f:m<6?0x223567:m===6?0xffd78a:m%2?0x9adeef:0xe0faff;
   for(const [u,v] of [[0,0],[0,1],[1,1],[0,0],[1,1],[1,0]])vertex(i+u,j+v,shade);
 }
 const body=new T.BufferGeometry();
 body.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
 body.computeVertexNormals();
 k.add(body,0xffffff,0,0,0,0,0,0,rgb);
 k.add(new T.SphereGeometry(.085,10,6),0xb1ecff,-1.423,.083,0);
 for(const sign of [-1,1]){
   k.add(new T.SphereGeometry(1,10,6).scale(.28,.05,.5),0x6dd5ee,1.51,.14,.36*sign,0,-.24*sign,.41*sign);
   k.add(new T.SphereGeometry(1,10,6).scale(.55,.083,.164),0x52a1c8,.036,-.314,.43*sign,-.49,0,-.53*sign);
 }
 k.add(new T.SphereGeometry(.044,10,6),0xfff3ae,-.94,.014,.323);
 k.add(new T.SphereGeometry(.027,8,5),0x101638,-.949,.017,.352);
 for(let i=0;i<39;i++){
   const j=2+i%5,a=.45+1.22*(.5+.5*sin(i*53));
   const [x,r,y]=rings[j];
   k.add(new T.OctahedronGeometry(i%5?.013:.026),0xfff6b4,x+.19*sin(i*4),y+r*cos(a),.83*r*sin(a));
 }
 const swimmer=k.finish(true);
 swimmer.name='Star swimmer';
 swimmer.material.side=T.DoubleSide;
 swimmer.material.onBeforeCompile=shader=>{
   shader.uniforms.clock=clock;
   shader.vertexShader='uniform float clock;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    vec3 transformed=position;
    // A line of starlight travels from head to tail.
    float wave=sin(clock*1.48-position.x*1.6);
    transformed.y+=.34*smoothstep(-.34,1.7,position.x)*wave;
   `);
   shader.vertexShader=shader.vertexShader.replace('#include <color_vertex>',`
     #include <color_vertex>
     vColor.rgb+=vec3(.06,.26,.24)*smoothstep(.09,.39,position.y)*(.62+.38*sin(clock*1.48-position.x*1.6));
   `);
 };
 return (t,glow)=>{
   const u=(t+8)%32/32;
   const x=10-21*u,y=1.76+.15*sin(t*.47),z=-9.68+.51*sin(t*.24);
   const fade=Math.min(1,u*10,(1-u)*10);
   swimmer.scale.setScalar(.86*fade);
   swimmer.position.set(x,y,z);
   swimmer.rotation.z=-.15*cos(t*.47);
   for(let i=0;i<21;i++){
     glow(x+1.26+.09*i,y+.3*sin(i*7.1-t*1.7),z+.13*cos(i),fade*(.026+.047*(1-i/21)));
   }
   return swimmer.position;
 };
}
