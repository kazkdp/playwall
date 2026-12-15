import { mix } from './valley-mesh.js';
import { saturate } from './valley-layout.js';

// Pool, two drops and the split ribbons share a single opaque draw. The bed
// and bank stay visible around the edges at grazing angles. In the pool UV.x
// records depth below the waterline. Each falling ribbon has its own UV flow.
export function buildSpring(b,l) {
  const {water,ground,spring,bank,scale,falls,lip,landing}=l;
  const {vertex,start,grid}=b;
  start('Spring pool','water');
  // Sweep a bank across the exact pool boundary. The two edges of
  // the bank sink below the bed, including at the near end of the sill.
  const cols=32, rows=72;
  const waterline=(u,v)=>{
    const d=mix(.222,3.45,v);
    return [spring(d)+(2*u-1)*(bank(d)+l.width(d)*.114),d];
  };
  grid(cols,rows,(u,v)=>{
    const [x,d]=waterline(u,v);
    const depth=saturate((water-ground(x,d))/(.15*scale));
    const margin=Math.min(u*2,2-2*u,v*6,6-6*v);
    vertex([x,water,-d],0x107377,1,depth,-1-margin);
  });
  start('Moss and wet slate','shore');
  const loop=[];
  for(let i=0;i<cols;i++) loop.push([i/cols,0]);
  for(let i=0;i<rows;i++) loop.push([1,i/rows]);
  for(let i=0;i<cols;i++) loop.push([(cols-i)/cols,1]);
  for(let i=0;i<rows;i++) loop.push([0,(rows-i)/rows]);
  const profile=[[-1,-.24],[-.55,-.018],[-.25,.015],[0,.038],[.46,.027],[1,-.24]];
  grid(loop.length,profile.length-1,(s,t)=>{
    const [u,v]=loop[Math.round(s*loop.length)%loop.length];
    const [x,d]=waterline(u,v);
    const [r,rise]=profile[Math.round(t*(profile.length-1))];
    const wave=Math.sin(x*35+d*16)+.58*Math.cos(x*67-d*29);
    const wide=Math.min(.13*scale,l.width(d)*.145)*(1+.22*wave);
    const dx=(2*u-1)*wide*r;
    // Widen the submerged toe unevenly near the viewer, leaving
    // the crest precisely on the pool edge even at the corners.
    const toe=v===0 && r<0 ? 1.5+.55*Math.cos(8*u+.2)+.24*Math.sin(17*u) : 1;
    const dz=(2*v-1)*Math.min(.063,wide*1.7)*r*toe;
    const y=water+rise*scale*(1+.37*wave);
    vertex([x+dx,y,-d-dz],rise>.02 ? 0x779339 : 0x556562,
      .82+.17*wave+.11*Math.sin(d*48),0,0);
  });
  // Break up the near lip with groups of rounded stones sunk into the bank.
  for(let i=0;i<11;i++) {
    const [x,d]=waterline(.07+.86*(i+.27*Math.sin(4*i))/10,0);
    const r=Math.min(.051*scale,l.width(d)*.057)*(.98+.51*Math.cos(4*i));
    b.mound([x,water+.012*scale,-d-.021-.02*Math.sin(5*i)],r*1.72,r,r,i%4?0x657873:0x919049,6);
  }
  // Small sedges interrupt the silhouette of the bank from a high eye.
  for(const u of [.03,.12,.17,.24,.63,.82,.92,.98]) {
    const [x,d]=waterline(u,0);
    for(let j=0;j<7;j++) {
      const dx=(j-3)*.012*scale, length=scale*(.042+.047*b.rand());
      const y=water+.006*scale, z=-d+.024*(b.rand()-.5);
      grid(1,2,(q,v)=>{
        const curl=v*v*dx;
        vertex([x+dx*.27+curl+(q-.5)*.009*scale*(1-v),y+length*v,
          z+.04*scale*v*v],j%2 ? 0x93af39 : 0x527638,.53+.62*v);
      });
    }
  }
  start('Falling water','water');
  function foamCap(d,y,r) {
    grid(14,5,(u,v)=>{
      const a=u*Math.PI*2;
      const k=(.93+.07*Math.sin(5*a))*v;
      vertex(falls(.04+r*k*Math.cos(a),y+.039*(1-k*k)-.008,d+.094*k*Math.sin(a)),0xffffff,1,u,.94+.06*v);
    });
  }
  foamCap(2.76,.47,.245);
  foamCap(landing,0,.27);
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
    float rings=sin(67.*r-5.4*t+.64*sin(q.x*46.+q.y*18.))*exp(-4.9*r);
    float depth=min(st.x,smoothstep(.02,.31,-st.y-1.));
    float chop=sin(q.x*53.+t*.65)*cos(q.y*19.-t*.85)+.59*sin(dot(q,vec2(63.,71.))+t);
    float drift=sin(dot(q,vec2(14.,23.))+t*.67)+.63*cos(27.*q.x-9.*q.y-t*.83);
    float current=sin(42.*q.y+2.2*drift+t*2.3+chop);
    vec2 ripple=vec2(.041*sin(q.x*39.+q.y*21.+t*2.6)+.03*current,
                      .037*sin(q.y*58.+2.6*drift+chop-t*2.7)+.115*rings);
    vec3 n=normalize(vec3(ripple.x,1.,ripple.y));
    vec3 reflected=reflect(-view,n);
    float fresnel=pow(1.-clamp(dot(view,n),0.,1.),3.);
    vec3 sky=texture2D(art,vec2(.544+.083*sin(reflected.x*6.),clamp(.47+.65*reflected.y,.42,.855))).rgb;
    vec3 c=mix(vec3(.096,.405,.269),vec3(.006,.227,.254),depth);
    c=mix(c,sky*vec3(.59,.84,1.),.065+.34*fresnel);
    float sun=pow(max(0.,dot(reflected,normalize(vec3(.42,.33,-.85)))),290.);
    c+=sun*vec3(.60,.54,.29)*(.41+.34*current+.12*drift)+.012*current;
    float rim=1.-smoothstep(.0,.29,depth);
    c*=1.-.33*rim;
    float traces=sin(38.*depth-3.*t+drift)*rim;
    float foam=1.-smoothstep(.1,.25,r+.05*current);
    c+=vec3(.74,.98,1.)*(.48*foam+.28*max(0.,rings)+.038*max(0.,traces));
    c+=enchant*.09*(1.+current);
    return mix(c,vec3(.32,.81,1.)+.1*current,.38*frost);
  }
`;
