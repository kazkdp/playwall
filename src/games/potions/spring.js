import { mix } from './valley-mesh.js';
import { saturate } from './valley-layout.js';

// Pool, two drops and the split ribbons share a single opaque draw. The bed
// and bank stay visible around the edges at grazing angles. In the pool UV.x
// records depth below the waterline. Each falling ribbon has its own UV flow.
export function buildSpring(b,l) {
  const {water,ground,spring,bank,scale,falls,lip,landing}=l;
  const {vertex,start,grid}=b;
  start('Spring pool','water');
  grid(20,52,(u,v)=>{
    const d=mix(.204,3.45,v);
    const x=spring(d)+(2*u-1)*(bank(d)+l.width(d)*.114);
    const depth=saturate((water-ground(x,d))/(.15*scale));
    vertex([x,water,-d],0x107377,1,depth,-1);
  });
  start('Falling water','water');
  function ribbon(upper,offset,width,forward,seed) {
    const from=upper?lip:2.76, to=upper?2.76:landing;
    const x0=upper?-.054:.04, x1=.04;
    const y0=upper?1:.47, y1=upper?.47:0;
    grid(8,14,(u,t)=>{
      const edge=(2*u-1)*width*(.92+.23*t);
      const x=mix(x0,x1,t)+offset+edge+.009*Math.sin(t*9+seed+5*u);
      const d=mix(from,to,t)+(upper?.018*t:-.024*(1-t))+.041*edge*edge/(width*width)*Math.sin(Math.PI*t)
        +.011*Math.sin(16*u+seed)-forward*Math.sin(Math.PI*t);
      const spill=.046*Math.cos(u*9+seed)*Math.exp(-10*t);
      const y=mix(y0,y1,t*t)+.013*Math.sin(t*Math.PI)*Math.cos(7*u+seed)
        +(upper ? -.024*t : .018*(1-t)+spill*.43-.011*t);
      vertex(falls(x,y,d),0x95eaff,1,u,t);
    });
  }
  // Carry the sheets back over the lip so looking down into either
  // cascade reveals the feeder channel instead of a cut edge.
  for(const [x,y,d,r] of [[-.054,1,lip,.18],[.04,.47,2.76,.19]]) {
    grid(8,3,(u,t)=>vertex(falls(x+(2*u-1)*r,y+.003,d+.24*(1-t)-.037*t),0x95eaff,1,u,t*.12));
  }
  ribbon(true,0,.174,0,2);
  ribbon(true,-.198,.018,.044,3);
  ribbon(false,0,.197,0,4);
  ribbon(false,.117,.069,.067,9);
  ribbon(false,-.216,.036,.046,6);
}

export const WATER = /* glsl */ `
  uniform vec3 impact;
  uniform float frost;
  vec3 water(vec3 p,vec3 view,vec2 st) {
    float t=time*(1.-.32*frost);
    if(st.y>=0.) {
      float phase=st.x*30.+sin(77.*st.x+4.*st.y)+1.6*sin(6.*st.y-t*3.);
      float rush=st.y*24.-t*9.;
      float threads=sin(phase+.78*sin(rush))+sin(phase*2.91+cos(rush));
      float froth=smoothstep(.57,1.,st.y)+.35*(1.-smoothstep(0.,.25,st.y));
      float lace=sin(22.*st.x+1.7*sin(13.*st.y-t*4.));
      vec3 c=mix(vec3(.038,.21,.37),vec3(.52,.84,.96),.47+.21*threads);
      c+=vec3(.45,.53,.56)*(.56*froth+.25*lace+.10*sin(rush+phase));
      c*=.69+.28*smoothstep(.0,.29,st.y);
      return mix(c,vec3(.59,.90,1.)+.22*sign(threads),.45*frost);
    }
    vec2 q=p.xz;
    float r=length(q-impact.xz);
    float rings=sin(73.*r-5.8*t)*exp(-4.4*r);
    float chop=sin(q.x*53.+t*.65)*cos(q.y*19.-t*.85)+.59*sin(dot(q,vec2(63.,71.))+t);
    float current=sin(67.*q.y+1.72*sin(26.*q.x+1.3*t)+t*3.1+chop);
    vec2 ripple=vec2(.041*sin(q.x*39.+q.y*21.+t*2.6)+.03*current,
                      .063*sin(q.y*68.+1.4*sin(17.*q.x)+chop-t*3.7)+.09*rings);
    vec3 n=normalize(vec3(ripple.x,1.,ripple.y));
    vec3 reflected=reflect(-view,n);
    float fresnel=pow(1.-clamp(dot(view,n),0.,1.),3.);
    vec3 sky=texture2D(art,vec2(.544+.083*sin(reflected.x*6.),clamp(.47+.65*reflected.y,.42,.855))).rgb;
    vec3 c=mix(vec3(.10,.68,.43),vec3(.007,.18,.22),st.x);
    c=mix(c,sky*vec3(.59,.84,1.),.08+.46*fresnel);
    float sun=pow(max(0.,dot(reflected,normalize(vec3(.42,.33,-.85)))),290.);
    c+=sun*vec3(1.02,.89,.34)*(.5+.46*current)+.018*current;
    float rim=1.-smoothstep(.0,.19,st.x);
    float foam=1.-smoothstep(.1,.25,r+.05*current);
    c+=vec3(.74,.98,1.)*(.54*foam+.34*max(0.,rings)+rim*(.32+.13*current));
    c+=enchant*.09*(1.+current);
    return mix(c,vec3(.32,.81,1.)+.1*current,.38*frost);
  }
`;
