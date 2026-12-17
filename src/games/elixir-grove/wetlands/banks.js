// The receiving plant grows out of the low shelf. Further back both
// banks, the arch and the open water use the skiff's own cross sections.
import { DoubleSide, Float32BufferAttribute, Mesh, ShaderMaterial } from 'three';
import { clip, localEye, rng } from './sky.js';
import { Paint } from './paint.js';
import { ground, shelfDepth, shelfRise, soilPoint } from './meadow.js';
import { BRIDGE, course } from './course.js';
import { GUST } from '../breeze.js';

const {PI,abs,sin,cos,max,min}=Math,turn=2*PI;
const clamp=x=>max(0,min(1,x));
function grid(b,m,n,point) {
  for(let j=0;j<=n;j++) for(let i=0;i<=m;i++) {
    const a=point(i/m,j/n);
    if(i && j) b.idx.push(a-m-2,a-m-1,a,a-m-2,a,a-1);
  }
}

// Denser cross sections around the first two bends. Both edges run
// under the grass, so the channel stays closed even at glancing angles.
const rows=112;
const depth=t=>.82+31*t*(.21+.79*t);
function river(parent,params) {
  const b=new Paint();
  grid(b,2,rows,(u,t)=>{
    const d=depth(t),{x,width}=course(d);
    return b.pt([x+(2*u-1)*width*1.045,params.level.value,-d],0xffffff,u);
  });
  const m=new ShaderMaterial({side:DoubleSide,uniforms:params,
    vertexShader:`
      attribute vec3 dye;
      varying vec3 wp,eye;
      varying float crossStream;
      void main(){
        ${localEye}
        wp=position;
        crossStream=2.*dye.r-1.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(wp,1.);
      }`,
    fragmentShader:`
      ${clip}
      uniform float clock;
      uniform vec3 ferry,drink;
      varying float crossStream;
      void main(){
        edge();
        float d=-wp.z,u=crossStream;
        float shoal=smoothstep(.36,1.,abs(u));
        float wave=sin(11.*d+3.*sin(5.*u+d)+1.4*sin(9.*u-3.*d)+.57*clock);
        float trace=sin(39.*d-2.1*wave+sin(17.*u+d)+.73*clock);
        float shimmer=sin(21.*u-5.*d+.52*clock);
        float glint=smoothstep(.86,1.,trace)*smoothstep(.33,.97,wave)*smoothstep(.11,.52,shimmer);
        float shallow=.5+.5*sin(19.*u+1.4*wave+6.*d);
        vec3 base=mix(vec3(.086,.38,.405),vec3(.35,.66,.53),shoal);
        base+=vec3(.027,.066,.056)*(shallow+.48*wave+.26*trace);
        base+=vec3(.046,.11,.096)*smoothstep(.52,.99,abs(u))*shallow;
        base+=.72*glint*vec3(.39,.32,.19)*(1.-smoothstep(3.,8.,d));
        base+=drink*max(0.,1.-length(wp.xz-ferry.xz)*2.)*.27;
        vec3 far=mix(vec3(.26,.62,.72),vec3(.64,.79,.78),smoothstep(11.,28.,d));
        gl_FragColor=vec4(mix(base,far,smoothstep(2.8,15.,d)),1.);
      }`,
  });
  const mesh=new Mesh(b.geo(),m);
  mesh.name='Glassvine river';
  parent.add(mesh);
}

function bridge(b,level) {
  const {x}=course(BRIDGE);
  const point=(t,lip,z)=>[x+1.29*t,level+(lip?.98-.23*t*t:.13+.68*Math.sqrt(max(0,1-t*t))),-BRIDGE+z];
  for(let i=0;i<24;i++) {
    const t=2*i/24-1,u=t+1/12;
    const p=(v,k)=>point(v,k,.19),q=(v,k)=>point(v,k,-.19);
    b.quad(p(t,0),p(u,0),p(u,1),p(t,1),i%3?0xae8c68:0x987859);
    b.quad(p(t,0),p(u,0),q(u,0),q(t,0),0x574939);
    b.quad(p(t,1),p(u,1),q(u,1),q(t,1),0xd6b37e);
    b.line(0xe8c485,p(t,1),p(u,1),.042);
    if(i%3===0) {
      const [a,y,z]=p(t,1);
      b.box(0xa47c57,a,y+.07,z,.066,.165,.064);
      b.oval(0x91ab3b,a,y,z+.028,.15,.055,.095,6,3);
    }
  }
  for(const s of [-1,1]) b.box(0x947052,x+1.285*s,level+.3,-BRIDGE,.32,.85,.48);
}

export function banks(parent,params,grassReach=0) {
  const b=new Paint(),random=rng(82537);
  const size=params.size.value,scale=params.metric.value,level=params.level.value;
  const w=size.x*scale.x,h=size.y*scale.y;
  const reach=shelfDepth(w)/scale.z,rise=shelfRise(w,h)/scale.y;
  const flex=[];
  const soil=soilPoint(w,h);
  function still() {
    while(flex.length<b.xyz.length/3) flex.push(0);
  }
  // The far edge rolls down to meet the river. The low patch beneath the
  // bellflowers is also sampled by the petiole in wall coordinates.
  function shelf(x,t) {
    // Seal the first underwater edge well inside the bank, including
    // at extreme aspect ratios and a low viewing angle.
    const surface=-.5*size.y+rise*ground(x,t);
    const y=max(surface,level+.043*clamp(t*2)-max(0,.55-t)*.75);
    const roll=clamp((t-.77+.047*cos(17*x)+.074*sin(8*x))/.32);
    return [x*size.x,t===0 ? -.5*size.y : y+(level-.098-y)*roll*roll,-t*reach];
  }
  grid(b,76,36,(u,t)=>{
    const x=(u-.5)*2.08,v=t*1.3;
    const earth=Math.hypot((x+.285)*1.32,(v-.37)*.52)<.065;
    const sun=.54+.23*sin(16*x+5*v)+.18*cos(21*x-9*v)+.12*cos(53*x+7*v);
    const trim=clamp(abs(x)*2.9);
    const col=earth?0x70482b:v>1.01?0x355848:sun>.75?0x92a737:sun>.47?0x658338:0x426335;
    return b.pt(shelf(x,v),col,(.74+.19*trim+.19*random())*(1.+.19*sun));
  });
  // A shallow skirt meets the real floor. Reuse the exact front grid
  // vertices so leaning down can't open a gap through to passthrough.
  const edgeX=u=>((21+34*u)/76-.5)*2.08;
  function verge(x,t) {
    const margin=clamp(1-(x/.466)**2);
    const edge=margin**.62*(.73+.08*cos(27*x)+.079*sin(73*x)+.036*cos(127*x));
    const z=t*edge*grassReach;
    const y=min(.012,.08*grassReach)*sin(t*PI)*edge;
    return [x*size.x,-.5*size.y+y/scale.y,z/scale.z];
  }
  if(grassReach>0) grid(b,34,5,(u,t)=>{
    const x=edgeX(u);
    const light=.54+.23*sin(16*x)+.18*cos(21*x)+.12*cos(53*x);
    const k=b.pt(verge(x,t),light>.75?0x92a737:light>.47?0x658338:0x426335,
      (.82+.18*cos(34*x+5*t))*(1-.53*t**5));
    if(t===0) {
      const bank=21+Math.round(34*u);
      for(let j=0;j<3;j++) b.rgb[k*3+j]=b.rgb[bank*3+j];
    }
    return k;
  });
  function hillside(side,d,r) {
    const {x,width}=course(d);
    const shoulder=clamp((d-.82)/1.34);
    const surf=1-Math.exp(-3.3*r);
    const form=.54+.16*cos(d*1.23+side*.83)+.14*sin(1.83*r+.84*d)+.08*sin(3.1*d+5*r);
    const rolling=surf*(.16+form*(.18+.102*min(d,10))*clamp(r*.42));
    const bridgeFoot=.67*max(0,1-abs(d-BRIDGE)*.55)*surf;
    const y=level-.03+shoulder*(rolling+bridgeFoot+.08*surf);
    return [x+side*(width*(.964+.023*sin(10*d+side))+.99*r),y,-d];
  }
  for(const side of [-1,1]) {
    grid(b,24,rows,(u,t)=>{
      const d=depth(t),r=u*(.8+u*(7+.7*d));
      const p=hillside(side,d,r);
      const light=.49+.28*sin(3.5*r+side*d*2)+.17*cos(d*4.2-r)+.17*random();
      const dye=r<.055?0x526c58:r<.1?0xbcb079:light>.74?0xacb949:light>.43?0x7f9e3b:0x477346;
      return b.pt(p,dye,.82+.16*random()+.11*light);
    });
  }
  bridge(b,level);

  // Flatter, broken slate profiles. Sink the dark layer into the ground.
  function stone([x,y,z],r) {
    b.oval(0x344a39,x,y,z,1.17*r,.43*r,.8*r,6,2);
    b.oval(random()<.5?0xa49b7c:0x828576,x,y+.22*r,z,r,r*.51,r*.69,6,3,.19);
    if(random()<.6) b.oval(0x8a9c43,x-.19*r,y+.62*r,z,.7*r,.21*r,.56*r,6,3);
  }
  for(const side of [-1,1]) {
    for(let i=0;i<27;i++) {
      const a=random(),t=i<15?.08+.24*a:.55+.26*a;
      stone(shelf(side*(.35+.12*random()-.08*sin(t*6)),t),(.025+.092*random()**2)*min(1,size.y));
    }
    for(let i=0;i<52;i++) {
      const d=2.1+random()*9;
      stone(hillside(side,d,.086+.28*random()),.036+.15*random()**2);
    }
    // Woody silhouettes on distant banks only. Leave the bend open.
    for(let i=0;i<56;i++) {
      const d=5+random()*13,r=.66+random()*4.2;
      const [x,y,z]=hillside(side,d,r),a=.12+.37*random();
      const high=i%6===0;
      b.oval(high?0x2f6355:0x547f39,x,y+a*.44,z,high?a*.29:a,high?a*1.87:a*.84,a*.82,6,3,.21);
      if(!high)b.oval(0x91aa3b,x-.24*a,y+a*.84,z,a*.77,a*.5,a*.73,5,2);
    }
  }
  // Short, low swathes of flowers catch sunlight on the inside bends.
  for(const [side,distance,offset] of [[1,5.8,.7],[-1,4.4,.52],[1,2.7,.33],[-1,8,.72]]) {
    for(let i=0;i<55;i++) {
      const r=offset+.44*random();
      const [x,y,z]=hillside(side,distance+.87*random()-.25*r,r);
      b.oval(i%4?0xffdd79:0xffa9af,x,y+.044,z,.029,.029,.036,4,2);
    }
  }
  still();
  // Clumps share the wind field of the room vines. Colour sits mostly
  // at the margins so the jet remains legible through the empty glass.
  function blade([x,y,z],hue,r,lean,flower) {
    const j=b.pt([x-r*.18,y-.16*r,z],hue,.52);
    b.pt([x+r*.18,y-.16*r,z],hue,.74);
    b.pt([x+lean,y+r,z+.13*r],hue,1.15);
    flex.push(0,0,r);
    b.idx.push(j,j+1,j+2);
    if(flower) {
      const a=r*.29;
      b.tri([x+lean-a,y+r,z],[x+lean+a,y+r,z],[x+lean,y+r+a,z+.32*a],flower);
      flex.push(r,r,r);
    }
  }
  for(let i=0;i<1270;i++) {
    const side=random()<.5?-1:1;
    const x=side*(.06+.59*random()),t=.019+.94*random();
    const p=i<780?shelf(x,t):hillside(side,1.91+random()*8.1,.15+random()*2.3);
    const bright=abs(x)>.23 && random()<.56;
    const col=bright?0xcadb54:random()<.51?0x80a53f:0x668b38;
    const r=(.026+random()**2*.095)*(bright?1:.52)*min(1,size.y);
    for(let j=0;j<3;j++) {
      const v=p[0]+(random()-.5)*.082;
      blade([v,p[1]-.007,p[2]],col,r*(.55+random()*.7),r*(j-1.27)*.55,
        j===1 && bright ? (i%4?0xffdf73:0xffc9bd) : 0);
    }
  }
  if(grassReach>0) for(let i=0;i<310;i++) {
    const x=edgeX(random()),t=.06+.91*random();
    const p=verge(x,t);
    const r=min(.034,.20*grassReach)*(.3+.7*random())*(1-.52*t)/scale.y;
    blade(p,i%3?0x70922c:0xacc23a,r,r*(random()-.53),i%19===0?0xffe390:0);
  }
  const g=b.geo();
  g.setAttribute('bend',new Float32BufferAttribute(flex,1));
  const m=new ShaderMaterial({side:DoubleSide,uniforms:{...params,soil:{value:soil}},
    vertexShader:`
      ${GUST}
      uniform vec3 metric,soil;
      uniform vec4 junction;
      uniform float clock,wind,time;
      attribute vec3 dye;
      attribute float bend;
      varying vec3 wp,eye,col;
      void main(){
        ${localEye}
        wp=position;
        vec3 p=wp*metric;
        float gust=gustAt(p);
        wp.x+=bend*(.084*sin(17.*position.x+7.*position.z+1.62*clock)+.12*wind+.34*gust);
        float light=.5+.5*sin(7.*p.x+3.*p.z+.3*wind+sin(7.*p.z));
        col=dye*mix(vec3(.79,.92,1.),vec3(1.17,1.07,.89),light);
        vec3 offset=p-soil;
        float flash=1.-smoothstep(.0,1.34,time-junction.w);
        col+=junction.rgb*.48*flash*max(0.,1.-37.*dot(offset,offset));
        float air=smoothstep(3.,19.,-wp.z);
        col=mix(col,vec3(.55,.75,.79),.9*air);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(wp,1.);
      }`,
    fragmentShader:`
      ${clip}
      varying vec3 col;
      void main(){
        if(wp.z<=0.) edge();
        vec2 p=wp.xz;
        float swirl=sin(32.*p.y+sin(p.x*53.));
        float brush=sin(75.*p.x+24.*p.y+2.3*swirl)*sin(92.*p.y-37.*p.x+1.6*swirl);
        float detail=1.-smoothstep(.003,.038,max(fwidth(p.x),fwidth(p.y)));
        gl_FragColor=vec4(col*(1.+.052*brush*detail),1.);
      }`,
  });
  const mesh=new Mesh(g,m);
  mesh.name='Glassvine meadow and stone crossing';
  parent.add(mesh);
  river(parent,params);
}
