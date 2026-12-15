import * as T from 'three';
import {mesh,pane} from './art.js';

export const closedAt=.86,swapAt=.91;
const opening=1.26,openAt=2.36;

// Sit in the plane of the aperture. Overlap its edges slightly so raster
// rounding on a moving side cannot expose a pixel at a grazing angle.
// Clear our stencil bit under the wood before drawing any scenery. Depth
// also hides the train and the rails passing through the glass.
export function shutter(root,w,h,y,sfx){
 const extent=1.016,amount={value:0};
 const screen=mesh(root,new T.PlaneGeometry(w*extent,h*extent),new T.ShaderMaterial({
   ...pane,stencilWriteMask:128,stencilZPass:T.ZeroStencilOp,
   polygonOffset:true,polygonOffsetFactor:0,polygonOffsetUnits:-2,
   uniforms:{amount,height:{value:h*extent},extent:{value:extent},aspect:{value:w/h}},
   vertexShader:`varying vec2 st;
   uniform float amount,height,extent;
   void main(){
     // Keep the top fixed, rolling full-size boards out of the lintel.
     vec3 v=position;
     v.y+=height*(1.-amount)*(1.-uv.y);
     st=.5+(vec2(uv.x,uv.y*amount)-.5)*extent;
     gl_Position=projectionMatrix*(modelViewMatrix*vec4(v,1.));
   }`,
   fragmentShader:`varying vec2 st;
   uniform float amount,aspect;
   float line(float d,float width,float aa){
     return 1.-smoothstep(width-aa,width+aa,abs(d));
   }
   void main(){
     vec2 q=vec2((st.x-.5)*aspect,st.y-.5);
     float aa=max(.0004,fwidth(q.y)*.72);
     float row=st.y*13.,id=floor(row),f=fract(row);
     float grain=sin(315.*st.y+id*9.+1.7*sin(q.x*9.+id)+.6*sin(q.x*22.));
     vec3 wood=mix(vec3(.102,.025,.014),vec3(.38,.124,.041),
       .48+.11*grain+.2*cos(id*13.9));
     wood*=.45+.55*smoothstep(.0,.13,f);
     wood+=vec3(.12,.061,.023)*smoothstep(.92,.99,f);
     vec3 lacquer=vec3(.011,.065,.065);
     float sheen=1.-smoothstep(.0,.29,abs(q.x+.39*q.y+amount*.74-.61));
     vec3 metal=vec3(.74,.352,.078)+sheen*vec3(.38,.36,.21);
     float edge=(.5-abs(st.x-.5))*aspect;
     float frame=min(edge,st.y*.59);
     vec3 c=mix(lacquer,wood,smoothstep(.035,.045,frame));
     c=mix(c,metal,max(line(frame-.033,.0028,aa),line(frame-.009,.0014,aa)));
     float bolt=length(vec2(edge-.021,(f-.5)/13.));
     c=mix(c,metal,1.-smoothstep(.003,.006,bolt));
     // Enamel winged wheel with three tapered speed lines on each side.
     float d=length(q);
     vec2 wing=vec2(abs(q.x),q.y);
     float bar=0.;
     for(int i=0;i<3;i++){
       float n=float(i);
       float stroke=line(wing.y-.029+n*.025-.12*wing.x,.007,aa);
       bar=max(bar,stroke*(1.-smoothstep(.288-.049*n,.294-.049*n,wing.x)));
     }
     c=mix(c,metal,bar);
     c=mix(c,lacquer,1.-smoothstep(.133-aa,.133+aa,d));
     float rim=max(line(d-.133,.006,aa),line(d-.115,.0018,aa));
     float spoke=min(min(abs(q.x),abs(q.y)),abs(abs(q.x)-abs(q.y))*.707);
     float wheel=max(line(d-.08,.008,aa),line(spoke,.004,aa)*(1.-smoothstep(.074,.08,d)));
     c=mix(c,metal,max(rim,wheel));
     c=mix(c,metal,1.-smoothstep(.024,.027,d));
     float warm=smoothstep(.84,1.,amount);
     c+=vec3(.95,.46,.1)*warm*(1.-smoothstep(.0,.056,d));
     c*=.72+.28*smoothstep(0.,.14,frame);
     c*=1.-.42*smoothstep(.84,1.,st.y+1.-amount);
     gl_FragColor=vec4(c,1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
   }`
 }),0,-y,0);
 screen.name='Brass and cedar shutter';
 screen.renderOrder=-89; // aperture mask is -90
 screen.visible=false;
 let last=0;
 function move(time,swap){
   if(!last)sfx.noise({f:630,f2:166,d:closedAt,peak:.041});
   const ease=T.MathUtils.smoothstep;
   amount.value=ease(time,0,closedAt)-ease(time,opening,openAt);
   screen.visible=time<openAt;
   if(last<closedAt&&time>=closedAt)sfx.tone({f:134,f2:78,d:.24,peak:.069});
   if(last<swapAt&&time>=swapAt){
     swap();
     sfx.tone({f:784,d:.85,peak:.025,at:.18});
   }
   if(last<opening&&time>=opening)sfx.noise({f:240,f2:740,d:1.04,peak:.037});
   last=screen.visible?time:0;
   return !screen.visible;
 }
 return {move,get closed(){return amount.value===1},get bottom(){return (.5-amount.value)*h*extent-y}};
}
