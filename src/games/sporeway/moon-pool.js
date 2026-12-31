import { TAU,random } from './craft.js';
import { V } from './layout.js';
import { BARK,BLADE,OAK,DEW } from './acorn-village.js';
import { MOSS } from './grove-floor.js';
import { cushion } from './moss.js';
import { SHELF } from './lantern-grove.js';

export const POOL=39,SPILL=40,FOAM=41,LILY=42;
const {sin,cos,PI}=Math;
const oak=0x73412a,brass=0xedab56;
export const rimHeight=x=>-.294+.031*sin(x*7.1)+.016*sin(x*14.);

// The room-side planking ends exactly on the stencil. Keep the worn top
// level and split the boards on the same plane as the walkers' feet.
export function pier(g,x,a,b){
  const c=x-.116,count=Math.max(1,Math.round((b-a)/.075));
  for(let j=0;j<count;j++){
    const depth=(b-a)/count,z=a+j*depth,w=.243+.003*cos(j*7);
    g.tag=SHELF;
    g.grid(8,1,(u,v,i)=>{
      const width=i<4?-1:1;
      const y=[-.046,-.008,0,0,0,0,-.008,-.046][i];
      const edge=[1,1,.97,.93,.93,.97,1,1][i];
      g.vertex(c+width*w*edge,y,z+depth*v,j%2?0xd88946:0xd79754);
    });
    for(const [d,dir] of [[z,1],[z+depth,-1]]){
      g.grid(1,2,(u,v,i,k)=>{
        g.vertex(c+(u-.5)*(k===2?.454:.482),[-.046,-.008,0][k],
          d+dir*[0,0,.0004][k],k?0xb86c34:oak);
      },false);
    }
    if(j%2)continue;
    g.tag=OAK;
    for(const side of [-1,1]){
      const X=c+side*.209,Z=z+.5*depth;
      g.lathe(X,0,Z,[[-.003,.009],[.001,.008],[.003,0]],brass,6);
    }
  }
  g.tag=OAK;
  for(const s of [-1,1]){
    const X=c+s*.156;
    const start=g.pos.length;
    g.cord([V(X,-.065,a),V(X,-.065,b)],.035,oak,8);
    if(a===0){
      g.cord([V(X,-.217,.014),V(X,-.167,b*.31),V(X,-.067,b*.87)],
        [.025,.018,.025],oak,7);
    }else{
      for(const z of [a+.06,-.08])g.cord([V(X,-.51,z),V(X,-.061,z)],[.046,.039],oak,8);
    }
    for(let i=start+2;i<g.pos.length;i+=3)g.pos[i]=Math.max(a,Math.min(b,g.pos[i]));
  }
}
function lilies(g,x,z,r,flower){
  g.tag=LILY;
  g.grid(14,2,(u,v)=>{
    const a=(u*.936+.018)*TAU;
    g.vertex(x+r*v*sin(a),-.235+.006*v*v*(1+sin(3*a)),z+r*v*cos(a),0x36ac8a,.65+.4*v);
  },false);
  if(!flower)return;
  for(let j=0;j<11;j++){
    const a=j*TAU/11,k=j%2?.63:1;
    g.grid(2,4,(u,v)=>{
      const w=.23*r*(2*u-1)*sin(v*PI);
      const d=r*k*.61*v;
      g.vertex(x+d*sin(a)+w*cos(a),-.224+r*(v*v*(.9-k*.5)+.19*v),
        z+d*cos(a)-w*sin(a),v>.6?0xffcde9:0xf174b0);
    },false);
  }
  g.tag=DEW;g.bean(x,-.205,z,.022,.029,.021,0xffcf51,7,4);
}
function cascade(g,x,y,z,width,rand){
  g.tag=SPILL;
  g.grid(16,8,(u,t)=>{
    const spread=width*(1+.16*sin(4*t)+t*.47);
    const ripple=.012*sin(29*u+4*t);
    g.vertex(x+(u-.5)*spread,y-(y+.25)*t*t,z+.16*(1-(1-t)**4)+ripple,
      u<.09||u>.91?0xabefff:0x43bdde,.68+.42*rand());
  },false);
  g.tag=FOAM;
  for(let i=0;i<25;i++){
    const r=.009+.034*rand();
    g.bean(x+(rand()-.5)*width*1.53,-.235+rand()*.019,z+.18+rand()*.068,r,r*.79,r,0xb4fcff,6,3);
  }
}
export function water(g,x,home){
  const rand=random(home?649:819);
  g.tag=POOL;
  g.grid(28,17,(u,v)=>g.vertex((u-.5)*10,-.243,-.001-v*6,0x248fbb),false);
  g.tag=BARK;
  g.grid(32,1,(u,v)=>g.vertex(7*u-3.5,-.236-2*v,-.002,0x392437),false);
  for(const side of [-1,1]){
    g.tag=BARK;
    const points=[V(side*1.074,-.47,-1.58),V(side*1.184,.063,-1.824),
      V(side*1.57,.91,-2.13),V(side*1.424,1.954,-2.356),V(side*.107,2.65,-2.606)];
    g.cord(points,[.42,.301,.169,.123,.026],0x524363,11);
    for(let j=0;j<13;j++){
      const z=-.456-j*.268,h=-.235+rand()*.15+(j>4?.22:0);
      const a=side*(.95+rand()*.31+.17*sin(j)+.14*j);
      g.tag=BARK;
      g.bean(a,h-.23,z,.39,.281,.339,0x594766,8,4,.13);
      g.tag=MOSS;cushion(g,a,h+.018,z,.361,.12,.328,j*7,8);
      g.tag=BLADE;
      for(let i=0;i<5;i++)g.leaf(a,h+.054,z,i*2.4,.18,.064,.195*rand(),0x45a68a);
    }
  }
  if(!home){
    for(let i=0;i<18;i++){
      g.tag=43+i/18;
      g.bean(-.532+.062*sin(5*i),-.236,-.503+.049*cos(4*i),.005,.009,.005,0xe3faff,4,2);
    }
    // Mill race, wooden trough and twin falls behind the wheel.
    g.tag=OAK;
    for(const side of [-1,1]){
      const X=-.808+side*.092;
      g.cord([V(-1.48+side*.1,.636,-1.88),V(X,.398,-.994),V(X,.354,-.693)],.035,oak,6);
      g.cord([V(X,.356,-.737),V(X,-.425,-.749)],.026,oak,6);
    }
    g.tag=SPILL;
    g.grid(5,2,(u,v,i,j)=>g.vertex([-1.48,-.808,-.808][j]+(u-.5)*.177,
      [.63,.385,.34][j],[-1.88,-.994,-.692][j],0x77deff),false);
    cascade(g,-.808,.34,-.692,.177,rand);
    cascade(g,-1.134,.127,-1.258,.247,rand);
  }else{
    cascade(g,-.996,.144,-1.587,.294,rand);
    cascade(g,-.758,-.062,-1.448,.153,rand);
  }
  for(let i=0;i<17;i++){
    const a=-.101-.68*rand(),z=-.086-rand()*.89;
    if(!home && z<-.26 && a<-.266)continue;
    lilies(g,a,z,.056+.063*rand(),i%4===1);
  }
  lilies(g,-.313,-.174,.087,true);
  // Exposed roots hold the houses above the water at a low eye height.
  g.tag=BARK;
  for(const side of [-1,1]){
    g.cord([V(x+side*.169,-.122,-.248),V(x+side*.209,-.17,-.203),
      V(x+side*.331,-.246,-.19),V(x+side*.467,-.41,-.11)],[.111,.074,.043,.021],0x674032,9);
  }
  if(home){
    g.cord([V(-1.39,-.348,-2.198),V(-1.193,.188,-2.254),V(-.782,.598,-2.48)],
      [.26,.158,.079],0x714135,9);
    g.cord([V(-1.259,-.146,-2.224),V(-.683,.033,-1.968),V(-.317,.391,-1.844)],
      [.169,.123,.064],0x714135,9);
  }
}

// A narrow overflow links the pond to the front of the crag. Keep it
// between two mossy shoulders, in front of the stone but short of the
// construction sockets. On shallow surveys compress depth alone.
export function runnel(g,l,home){
  const floor=l.floor-l.y,depth=Math.min(.192,l.sill*.91);
  const x=home?-.168:-.113;
  const top=rimHeight(x);
  const course=(t,s)=>{
    const y=top+(floor-top)*t;
    const w=.046+.019*t+.011*sin(11*t);
    const z=depth*(.024+.84*(1-(1-t)**12)+.019*cos(13*t+s));
    return V(x+w*s+.041*sin(6*t),y,z);
  };
  g.tag=SPILL;
  g.grid(10,18,(u,t)=>{
    const p=course(t,2*u-1);
    g.vertex(p.x,p.y,p.z,u===0||u===1?0xbfe7ff:0x368bbe,.68+.19*sin(26*u));
  },false);
  for(const side of [-1,1]){
    g.tag=BARK;
    const branch=[];
    for(let j=0;j<=10;j++){
      const p=course(j*.093,side*1.64);
      p.z*=.88;
      branch.push(p);
    }
    const first=g.pos.length;
    g.cord(branch,[.046,.042,.036,.044,.036,.029,.032,.021,.019,.012,.004],0x72443b,7);
    for(let j=2;j<10;j+=2){
      const p=branch[j];
      g.tag=MOSS;cushion(g,p.x,p.y,p.z,.051,.067,.022,j,6);
      g.tag=BLADE;
      g.leaf(p.x,p.y,p.z,side*1.44,.077,.021,.017,0x72b54c);
    }
    for(let i=first;i<g.pos.length;i+=3){
      g.pos[i+1]=Math.max(floor,Math.min(-.209,g.pos[i+1]));
      g.pos[i+2]=Math.max(.002,Math.min(depth,g.pos[i+2]));
    }
  }
}
