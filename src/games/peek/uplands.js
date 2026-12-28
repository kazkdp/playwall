import { tau } from './landforms.js';
const {cos,sin,hypot,abs,max,PI}=Math;

function cottage({box,point,quad,tri},x,y,z,s,frost){
  const roof=frost?0xe1f1ff:0xbe492e;
  const v=(a,b,c,col)=>point(x+a*s,y+b*s,z+c*s,col);
  box(x,y+s*.34,z,s*.67,s*.47,s*.48,frost?0x8a4741:0xffdfa6);
  for(const side of [-1,1]){
    const r=.82*side;
    quad(v(r,.71,-.6,roof),v(r,.71,.6,roof),v(0,1.34,.6,roof),v(0,1.34,-.6,roof));
    tri(v(-.67,.77,.48*side,0x7b3c30),v(.67,.77,.48*side,0x7b3c30),v(0,1.34,.48*side,0xaf6248));
    box(x+side*s*.41,y+s*.45,z+s*.49,s*.116,s*.16,s*.02,0xffc649,4);
  }
  box(x,y+s*.27,z+s*.49,.131*s,s*.27,.027*s,0x65383e);
  box(x,y+s*.77,z+s*.49,.68*s,.041*s,.033*s,0x632d32);
  for(const side of [-1,1])box(x+side*.61*s,y+s*.37,z+s*.49,.036*s,.39*s,.033*s,0x633834);
  box(x+.39*s,y+1.1*s,z-.12*s,s*.089,s*.32,s*.089,0x7b3946);
}

function grove(k,height,frost){
  for(let i=0;i<62;i++){
    const a=i*2.4,r=1.48+k.random()*9,x=r*sin(a),z=r*cos(a);
    if(z<0 && abs(x)<r*.65)continue;
    const h=.6+1.95*k.random();
    k.pine(x,height(x,z,r)-.13,z,h,frost);
  }
}

export function alpine(k){
  const {random,point,quad,box,post}=k;
  const height=(x,z,r)=>-.345+max(0,r-.51)*(.075+.061*sin(1.31*x+.52*z)+.034*cos(2*z));
  k.ground(height,(x,z,r)=>r<.9?0xe4f8ff:cos(.87*x+.58*z)>.45?0xc2e2ff:0x91b5e4);
  k.peaks([0x51547c,0x746f9b,0xaa8ea6],true,1.64);
  grove(k,height,true);
  for(const s of [-1,1])for(let j=0;j<7;j++){
    const x=s*(1.25+j*.72),z=-2.6-.84*j;
    k.pine(x,height(x,z,hypot(x,z))-.11,z,(j===0?1.34:.62)+.45*cos(2*j),true);
  }
  for(let i=-4;i<=4;i++){
    const x=i*1.13-.52,z=-6.41-1.34*sin(i*6.81);
    cottage(k,x,height(x,z,hypot(x,z))-.03,z,i===2?.93:.43+.31*random(),true);
  }
  for(const x of [-7.1,7.1]){
    post(x,-.6,-9.2,.084,3.26+.083*x,0x314468);
    box(x,2.66+.083*x,-9.2,.29,.056,.12,0x443961);
  }
  const cable=(x,w)=>point(x,2.66+.083*x+w,-9.2,0x273253);
  quad(cable(-7.1,-.011),cable(7.1,-.011),cable(7.1,.011),cable(-7.1,.011));
  box(0,.26,0,.023,.15,.014,0x232646,14);
  box(0,-.036,0,.28,.19,.164,0xf02a37,14);
  for(let j=-1;j<=1;j++)box(.158*j,.016,.164,.068,.081,.008,0xffd677,14);
  box(0,.167,0,.29,.024,.176,0xfff9ea,14);
  for(let i=0;i<154;i++){
    const a=i*2.4,d=1.07+random()*5,w=.0036*d,x=d*sin(a),z=d*cos(a),y=2.74+random();
    const v=(u,b)=>point(x+w*u*cos(a),y+b*w,z-w*u*sin(a),0xfffaff,1.4,13);
    quad(v(0,1),v(1,0),v(0,-1),v(-1,0));
  }
}

export function pasture(k){
  const {point,tri,quad,profile,random,post,mound}=k;
  function height(x,z,r){
    const t=max(0,r-.48);
    return -.345+t*(.068+.058*sin(.68*x+.51*z)+.032*cos(.84*z));
  }
  k.ground(height,(x,z,r)=>r<1?0x95b33d:sin(x*1.44+z*.78)>.43?0xf6b734:0xa8bb41);
  k.peaks([0x498664,0x598284,0x73839b],false,.77);
  for(let i=0;i<44;i++){
    const a=i*2.4,r=2.5+random()*11,x=r*sin(a),z=r*cos(a);
    if(z<0 && x>-.74*r && x<.51*r)continue;
    const y=height(x,z,r),h=.61+r*.081;
    post(x,y-.17,z,h*.074,h,0x684031,.045,6);
    mound(x,y+.41*h,z,.4*h,.76*h,i%2?0xa4b52f:0x75a742,0x1c6343);
  }
  for(let i=0;i<5;i++){
    const x=1.55+i*.84,z=-7.66+1.23*cos(i*2);
    cottage(k,x,height(x,z,hypot(x,z)),z,.55,false);
  }
  profile(-3.36,-.38,-7.88,[[.73,0,0xc28851],[.48,1.73,0xffeabb],
    [.45,2.38,0xffebc8],[.61,2.38,0x903c37],[0,2.98,0xb93d2e]],16);
  for(let i=0;i<4;i++){
    const a=i*PI/2;
    const v=(x,y,c)=>point(x*cos(a)-y*sin(a),x*sin(a)+y*cos(a),0,c,1,11);
    quad(v(-.032,0,0x653639),v(.032,0,0x653639),v(.032,1.47,0x653639),v(-.032,1.47,0x653639));
    for(let j=0;j<7;j++){
      const y=.38+j*.155,c=j===5?0xd34d33:0xfff4c3;
      quad(v(.031,y,c),v(.29,y,c),v(.29,y+.142,c),v(.031,y+.142,c));
    }
  }
  for(let i=0;i<780;i++){
    const a=i*2.4,d=.52+random()**1.45*8.8,x=sin(a)*d,z=cos(a)*d;
    if(abs(x)<.45 && z<0)continue;
    const y=height(x,z,d)-.038,h=.12+.12*random(),w=d*.006+.016;
    const v=(u,b,c)=>point(x+w*u*cos(a),y+h+b*w,z-w*u*sin(a),c,1,2);
    tri(point(x-w,y,z,0x55722d),point(x+w,y,z,0x55722d),v(.1,0,0xbfd435));
    const c=i%6?0xffcf15:0xfffbac;
    quad(v(-1,.42,c),v(0,-1,0xff8919),v(1,.42,c),v(0,1,0xffed52));
  }
  // A split-rail fence follows the contour towards the mill.
  let prev;
  for(let i=0;i<22;i++){
    const x=-2.94+.38*i,z=-5.22+.42*sin(.51*i),y=height(x,z,hypot(x,z));
    post(x,y-.12,z,.031,.45,0x99542c,.027,6);
    const pair=[.09,.23].map(h=>[point(x,y+h,z,0x89502d),point(x,y+h+.05,z,0xdf8945)]);
    if(prev)for(let j=0;j<2;j++)quad(...prev[j],pair[j][1],pair[j][0]);
    prev=pair;
  }
  k.flock(-4.25,4,-13,0x384b5c);
}

export function canyon(k){
  const {profile,point,quad,random,post}=k;
  k.ground((x,z,r)=>-.345-.93*max(0,r-.46)**2,
    (x,z,r)=>r<.62?0xf4aa59:0xae4933,[0,.22,.47,.69,.85,1.3,1.6,2.35]);
  k.peaks([0xa63645,0xb74952,0x9b4c76],false,.89);
  // Layered sandstone towers and a narrow turquoise river far below.
  function stack(x,z,w,h){
    const rows=[[1.56,-2.5,0x7b304a],[1.1,-1.1,0xb74b43],[.98,-.86,0xf18345],
      [.82,-.83,0xbe4332],[.74,-.45,0x943441],[.69,-.26,0xe16b38],
      [.58,-.24,0xffb459],[.54,-.065,0xb14636],[.58,0,0xfc9552],[0,.015,0xffbf6e]];
    profile(x,h,z,rows.map(([r,t,c])=>[r*w,t*(h+2.4),c]),9,0,.18);
  }
  for(let i=0;i<32;i++){
    const a=i*2.4,d=5+random()*16;
    if(cos(a)>.913)continue;
    stack(sin(a)*d,-cos(a)*d,d*(.09+.13*random()),d*(.06+.39*random()));
  }
  stack(-3.43,-5.52,1.54,1.27);
  stack(4.45,-6.81,1.44,2.54);
  stack(3.34,-6.71,.94,1.65);
  k.disc(-1.23,31,0xb74d35,0);
  const water=(s,t)=>point(s*(.87+.063*t)+1.17*sin(t*.77),-1.2,-t,0x258ca0,1,3);
  for(let j=0;j<54;j++){
    const t=.5*j;
    quad(water(-1,t),water(1,t),water(1,t+.5),water(-1,t+.5));
  }
  for(let i=0;i<26;i++){
    const a=i*2.4,x=.9*sin(a),z=.9*cos(a);
    if(abs(x)<.51)continue;
    k.sprig(x,-.57,z,.35+random()*.28,0x7b9b4d);
  }
  for(const s of [-1,1]){
    const x=s*1.58,z=-2.43;
    stack(x,z,.73,-.69);
    post(x,-.74,z,.096,1.25,0x278275,.074);
    for(const u of [-1,1]){
      post(x+.23*u,-.19,z,.057,.34+.14*s*u,0x469e76);
      const v=(t,h)=>point(x+.23*u*t,h,z,0x34896a);
      quad(v(0,-.25),v(1,-.19),v(1,-.08),v(0,-.13));
    }
  }
  // Hanging stone arch to the east, seen on turning.
  for(let i=0;i<19;i++){
    const a=PI*i/19,b=PI*(i+1)/19;
    const v=(q,r,s,c)=>point(6+s*r*.13,-1.4+r*sin(q),2+r*cos(q),c);
    for(const s of [-1,1])quad(v(a,2.6,s,0x953540),v(b,2.6,s,0x953540),v(b,3.22,s,0xf88642),v(a,3.22,s,0xf88642));
    for(const r of [2.6,3.22])quad(v(a,r,-1,0xaa362a),v(b,r,-1,0xaa362a),v(b,r,1,0xea6b31),v(a,r,1,0xea6b31));
  }
  k.flock(-2.89,2.42,-11,0x44233e);
}

function dragon({point,tri,quad}){
  const v=(x,y,z,c=0x382344)=>point(x,y,z,c,1,9);
  const body=[[-4,.65,0],[-3,.1,.09],[-1.8,-.29,.15],[-.6,.05,.38],[.53,.07,.41],
    [1.1,.32,.21],[1.59,.76,.235],[2.16,.67,.12],[2.44,.69,0]];
  for(let j=1;j<body.length;j++){
    const end=(k,s)=>v(body[k][0],body[k][1]+s*body[k][2],0);
    quad(end(j-1,1),end(j,1),end(j,-1),end(j-1,-1));
  }
  tri(v(1.39,.81,0),v(1.14,1.24,0),v(1.69,.93,0));
  for(const s of [-1,1]){
    const wing=[[.66,.16,0],[.91,1.19,1.21],[.71,1.64,2],[-.83,1.17,2.6],
      [-1.53,.28,2.82],[-.97,.36,1.78],[-1.67,-.08,1.34],[-1.09,.12,.63],[-1.34,-.16,.21]];
    const edge=i=>v(wing[i][0],wing[i][1]*s,wing[i][2]*s,i%2?0x843849:0x492751);
    for(let i=1;i<wing.length;i++)tri(v(.19,.06,0),edge(i-1),edge(i));
  }
}

export function citadel(k){
  const {point,tri,quad,post,box,profile,random}=k;
  const height=(x,z,r)=>-.345+max(0,r-.48)*(.047+.066*sin(x*.8+z*.6));
  k.ground(height,(x,z,r)=>r<.9?0x72995b:0x28665b);
  k.peaks([0x3c486f,0x665681,0x8d6986],false,1.16);
  grove(k,height,false);
  // The capital rises in terraces. Needle roofs and little lit arrow slits
  // show the scale of the inner keep against the lower town.
  profile(.86,-1.12,-10,[[4,0,0x243954],[3.16,2.2,0x68516c],[2.97,2.58,0x407562],[0,2.65,0x709645]],23,0,.09);
  for(const [x,z,h,r] of [[.83,-10.1,3.12,.63],[-.13,-9.87,2.34,.45],[1.86,-10,2.7,.49],
    [-1.19,-9.38,1.51,.37],[2.75,-9.18,1.74,.42],[1.45,-8.74,1.66,.37],[-.25,-8.69,1.4,.35]]){
    const base=1.42,rim=h+base,top=rim+2.44*r;
    post(x,base,z,r,h,0xe4af9b,r*.84,14);
    post(x,rim-.16,z,r*1.12,.21,0xf9cc88,r*1.12,14);
    post(x,rim,z,r*1.29,2.44*r,0x462775,.022,14);
    post(x,top,z,.018,.42,0xfdb152);
    tri(point(x,top+.41,z,0xff4759,1,15),point(x+.4,top+.34,z,0xc71644,1,15),point(x,top+.22,z,0xffb636,1,15));
    for(let j=0;j<4;j++)for(const s of [-1,1])
      box(x+s*r*.31,base+.33+.18*j*h,z+.87*r,.037,.085,.031,0xffc44e,4);
  }
  box(.82,1.68,-7.95,2.31,.44,.28,0x975875);
  for(let i=-9;i<=9;i++)box(.82+i*.24,2.15,-7.92,.066,.099,.26,0xffce8b);
  for(let i=-6;i<=6;i++){
    const x=1.08*i,z=-6.9+random()*2;
    cottage(k,x,height(x,z,hypot(x,z))-.049,z,.33+random()*.37,false);
  }
  for(const side of [-1,1])for(let i=0;i<9;i++){
    const x=side*(1.08+i*.32),z=-3.41-.38*i;
    k.pine(x,height(x,z,hypot(x,z))-.09,z,.74+.82*random());
  }
  // Broad stone stair rising from the roofs to the gatehouse.
  for(let i=0;i<24;i++){
    const x=.82,z=-4.94-i*.12,y=.03+i*.066;
    box(x,y-.33,z,.45,.34,.086,i%2?0xcd956a:0x9b6359);
    for(const s of [-1,1])box(x+.461*s,y-.08,z,.067,.22,.088,0x854961);
  }
  box(.82,1.72,-7.66,.26,.38,.041,0x412644);
  for(let i=0;i<120;i++){
    const x=(i%2?1:-1)*(.5+random()*2.71),z=-random()*4,y=height(x,z,hypot(x,z));
    const w=.012+random()*.018;
    const v=(dx,dy,c)=>point(x+w*dx,y+w*dy,z,c,1.32,2);
    tri(v(-1,0,0x346845),v(1,0,0x346845),v(0,5,0xabca42));
    quad(v(-1,5,0xff5b63),v(0,4,0xbf305a),v(1,5,0xff5b63),v(0,6,0xff9988));
  }
  dragon(k);
}
