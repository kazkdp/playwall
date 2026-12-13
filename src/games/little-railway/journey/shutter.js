import * as T from 'three';
import {mesh} from './art.js';

// A wall-mounted tambour. UVs travel with the bottom rail and disappear
// under the lintel, so the wood grain never stretches to fill the opening.
export function shutter(root,w,h,y,sfx){
 const amount={value:0};
 const screen=mesh(root,new T.PlaneGeometry(w+.72,h+.72),new T.ShaderMaterial({
   stencilWrite:true,stencilRef:128,stencilFunc:T.EqualStencilFunc,
   uniforms:{amount,overscan:{value:new T.Vector2(.72/w,.72/h)},aspect:{value:w/h}},
   vertexShader:`varying vec2 st;uniform float amount;uniform vec2 overscan;
   void main(){
     st=vec2(.5)+(uv-.5)*(1.+overscan)+vec2(0.,(amount-1.)*(1.+overscan.y*.5));
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
   fragmentShader:`varying vec2 st;uniform float amount,aspect;
   void main(){
     if(st.y<0.&&amount<1.)discard;
     vec2 q=vec2((st.x-.5)*aspect,st.y-.50);
     float row=st.y*14.;
     float f=fract(row);
     float grain=sin(490.*st.y+sin(q.x*13.+floor(row))*2.+3.*sin(q.x*4.));
     vec3 c=mix(vec3(.115,.029,.021),vec3(.36,.123,.043),
       .53+.12*grain+.21*cos(floor(row)*75.));
     c*=.54+.46*smoothstep(0.,.12,f);
     c+=vec3(.18,.073,.024)*smoothstep(.91,.98,f);
     vec3 metal=vec3(.77,.388,.085);
     float edge=min(st.x,1.-st.x);
     if(abs(edge-.02)<.016||abs(st.y-.034)<.039)c=vec3(.014,.074,.074);
     if(abs(edge-.032)<.003||abs(st.y-.058)<.004)c=metal;
     if(length(vec2((edge-.016)*aspect,(f-.5)/14.))<.006)c=metal;
     float d=length(q);
     if(d<.137)c=vec3(.012,.059,.065);
     if(abs(d-.137)<.006||abs(d-.115)<.002)c=metal;
     if(d<.104&&abs(abs(q.x)+abs(q.y)*.72-.063)<.007)c=metal;
     if(d<.019)c=vec3(1.,.74,.29);
     gl_FragColor=vec4(c*(1.-.45*length(q)),1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
   }`
 }),0,-y,-.102);
 screen.name='Brass and cedar shutter';screen.visible=false;
 let last=0;
 return (time,swap)=>{
   if(!last)sfx.noise({f:630,f2:166,d:.83,peak:.061});
   if(last<.91&&time>=.91){
     swap();
     sfx.tone({f:134,f2:78,d:.24,peak:.09});
     sfx.tone({f:784,d:.85,peak:.032,at:.18});
   }
   if(last<1.22&&time>=1.22)sfx.noise({f:240,f2:740,d:.97,peak:.05});
   amount.value=T.MathUtils.smoothstep(time,0,.86)-T.MathUtils.smoothstep(time,1.22,2.21);
   screen.visible=time<2.21;
   last=screen.visible?time:0;
   return !screen.visible;
 };
}
