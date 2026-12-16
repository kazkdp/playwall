import { mix } from './valley-mesh.js';
import { saturate } from './valley-layout.js';

// Keep the pond quiet between visits. UV.x records depth below the
// waterline and UV.y keeps reflections away from the edge of the bank.
export function buildSpring(b,l) {
  const {water,ground,spring,bank,scale}=l;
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
}

export const WATER = /* glsl */ `
  uniform vec3 flightOrigin;
  uniform vec4 pondCall;
  uniform float frost,springLight;
  uniform vec4 lilyPads[6];
  vec3 water(vec3 p,vec3 view,vec2 st) {
    float t=time*(.38-.12*frost);
    vec2 q=p.xz;
    float depth=min(st.x,smoothstep(.02,.31,-st.y-1.));
    float chop=sin(q.x*53.+t*.65)*cos(q.y*19.-t*.85)+.59*sin(dot(q,vec2(63.,71.))+t);
    float drift=sin(dot(q,vec2(14.,23.))+t*.67)+.63*cos(27.*q.x-9.*q.y-t*.83);
    float current=sin(42.*q.y+2.2*drift+t*2.3+chop);
    vec2 ripple=vec2(.016*sin(q.x*24.+q.y*15.+t*2.2)+.007*current,
                      .011*sin(q.y*28.+1.3*drift+.32*chop-t*2.));
    vec3 n=normalize(vec3(ripple.x,1.,ripple.y));
    vec3 reflected=reflect(-view,n);
    float fresnel=pow(1.-clamp(dot(view,n),0.,1.),3.);
    vec3 sky=texture2D(art,vec2(.544+.083*sin(reflected.x*6.),clamp(.47+.65*reflected.y,.42,.855))).rgb;
    // Follow the reflected ray to the same fixed tree line as the sky.
    // Small surface ripples break up the silhouette without moving the bank.
    vec2 hit=p.xy+reflected.xy*(5.45+p.z)/max(.15,-reflected.z);
    vec4 trees=treeLine(hit);
    sky=mix(sky,trees.rgb,trees.a*.86);
    vec3 c=mix(vec3(.061,.321,.286),vec3(.008,.135,.128),depth);
    c=mix(c,sky*vec3(.59,.84,1.),.099+.34*fresnel);
    float lace=1.-smoothstep(.02,.27,abs(drift+.57*chop));
    c+=vec3(.044,.057,.031)*lace*(1.-depth)*smoothstep(.02,.19,depth);
    float sun=pow(max(0.,dot(reflected,normalize(vec3(.42,.33,-.85)))),290.);
    c+=sun*vec3(.60,.54,.29)*(.23+.17*current+.055*drift)+.007*current;
    float rim=1.-smoothstep(.0,.29,depth);
    c*=1.-.33*rim;
    float traces=sin(38.*depth-3.*t+drift)*rim;
    c+=vec3(.74,.98,1.)*.026*max(0.,traces);
    // Two soft rings mark the start of a courier flight. Only the
    // current fruit colours the water, never an unrelated new pour.
    if(pondCall.w>=0.) {
      float u=pondCall.w;
      float r=length(q-flightOrigin.xz);
      float front=.76*u*(1.65-.65*u)-r;
      float pair=1.-smoothstep(.001,.027,min(abs(front),abs(front-.098)));
      float fade=smoothstep(0.,.13,u)*(1.-smoothstep(.42,1.,u));
      c+=mix(pondCall.rgb,vec3(1.),.19)*(.53*pair*fade*depth);
    }
    // Pad contact follows the same fitted centres as the instanced draw.
    // Once several flowers are open, a few lights shimmer under the water.
    float shade=0.,opening=0.;
    for(int i=0;i<6;i++){
      vec4 pad=lilyPads[i];
      vec2 d=(q-pad.xy)/pad.z;
      float rr=dot(d,d);
      shade=max(shade,1.-smoothstep(.68,1.48,rr));
      if(pad.w>0. && pad.w<1.) {
        float ring=abs(sqrt(rr)-(.77+1.55*pad.w));
        opening+=pad.w*(1.-pad.w)*(1.-smoothstep(.02,.14,ring));
      }
    }
    c*=1.-.39*shade;
    c+=vec3(.54,.71,.42)*opening;
    if(springLight>0.) {
      vec2 tiled=q*3.5+ripple*.68;
      float seed=sin(dot(floor(tiled),vec2(41.65,71.74)));
      vec2 point=fract(tiled)-.5-.28*vec2(sin(.94*t+seed*5.),cos(.75*t+seed*8.));
      float dist=dot(point,point);
      float breathe=smoothstep(.55,1.,sin(t+seed*13.));
      c+=vec3(.99,.89,.42)*springLight*depth*breathe*(1.-shade)*
        (.94*(1.-smoothstep(.0002,.0024,dist))+.23*(1.-smoothstep(.0,.035,dist)));
    }
    c+=enchant*.035*(1.+current);
    return mix(c,vec3(.32,.81,1.)+.1*current,.23*frost);
  }
`;
