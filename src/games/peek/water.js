import { tau } from './landforms.js';
const {sin,cos,hypot,PI}=Math;

// A broad water plane under a hand-sized sandbar or a mossy pond bank.
function shore(k,beach){
  k.disc(-.43,36,0x2f8fbd,3);
  k.ground((x,z,r)=>-.345-Math.max(0,r-.5)*(.18+.034*sin(x*5)+.016*sin(z*7)),
    (x,z,r)=>beach?(r<.8?0xffdc9c:0xffefc9):(r<.7?0x237263:0x1a4654),
    [0,.26,.46,.58,.69,.86,1,1.2,1.48]);
  for(let j=0;j<20;j++){
    const a=j*2.4,x=.64*sin(a),z=.64*cos(a);
    if(Math.abs(x)>.43)k.sprig(x,-.405,z,(beach?.068:.16)+.14*k.random(),beach?0x8fbb36:0x45c192);
  }
}

function palm({point,tri,quad,profile},x,y,z,h,lean){
  const rows=[];
  for(let i=0;i<=10;i++){
    const t=i/10,r=h*(.038-.019*t);
    rows.push([r,t*h,i%2?0x79402f:0xb06538,r,lean*t*t]);
  }
  profile(x,y,z,rows,7);
  for(let i=0;i<11;i++){
    const a=i*2.4,scale=h*(.34+.13*cos(3*i));
    const v=(t,w,light)=>{
      const r=scale*t;
      return point(x+lean+r*sin(a)+w*cos(a),y+h+scale*(t*(.74+.41*cos(i))-1.02*t*t)-.62*Math.abs(w),
        z+r*cos(a)-w*sin(a),i%2?0x2eaf57:0x8bb627,light,2);
    };
    for(let j=0;j<6;j++){
      const t=j/6,u=(j+1)/6;
      for(const side of [-1,1]){
        const w=scale*.146*side*sin((t+.04)*PI);
        const a=v(t,0,.69),b=v(t+.028,w,.72),c=v(u,0,1.06);
        if(j<5)quad(a,b,v(u+.035,w*1.08,1.13),c);
        else tri(a,b,c);
      }
    }
  }
}

export function archipelago(k){
  const {point,tri,profile,random,mound,post,quad}=k;
  shore(k,true);
  k.peaks([0x237a7d,0x177e90,0x688caa],false,.69);
  for(let i=0;i<14;i++){
    const a=i*tau/14+.12,d=9+random()*9;
    const x=d*sin(a),z=-d*cos(a),h=i?1.17+random()*3.4:.47;
    mound(x,-.56,z,2.52,h,0x348552,0x19666b,1.86,13);
    mound(x+.81,-.49,z+.22,2,h*.68,0x559734,0x23615a);
  }
  // The high island has a twin waterfall. Place the falls along the
  // front face so the water catches the light above the surf.
  profile(4.34,-.53,-7.42,[[2.29,0,0x25575a],[1.76,.61,0x286658],
    [1.36,2.22,0x315756],[1.49,2.35,0x4e932a],[0,2.59,0x97ba35]],18,0,.21);
  for(let j=0;j<11;j++){
    const a=j*2.4;
    mound(4.34+.87*sin(a),1.91,-7.42+.82*cos(a),.44,.39+.21*sin(j),0x479333,0x216143);
  }
  for(const x of [3.76,4.18]){
    const v=(s,t)=>point(x+s*(.083+.059*t),1.83-2.31*t,-6.35+1.32*Math.sqrt(t),0x96e9ee,1,12);
    for(let j=0;j<8;j++)quad(v(-1,j/8),v(1,j/8),v(1,(j+1)/8),v(-1,(j+1)/8));
    mound(x,-.46,-5,.42,.16,0xe7ffff,0x78fbe4);
  }
  for(const [x,z,r] of [[-2.31,-2.55,1.39],[2.38,-2.13,1.06],[-1.84,2.16,1.16],[2.9,3.52,1.76],[-5.43,-7.65,1.81]]){
    mound(x,-.57,z,r,.36,0xffdf97,0xf3a955);
    for(let i=0;i<4;i++){
      const a=i*2.4;
      mound(x+.57*r*sin(a),-.33,z+.42*r*cos(a),.26*r,.18*r,0x5da73c,0x26693c);
    }
    palm(k,x,-.31,z,1.97*r,-Math.sign(x)*r*.52);
    palm(k,x+.51,-.35,z-.35,1.27*r,Math.sign(x)*r*.31);
    for(let j=0;j<5;j++)k.sprig(x+.8*cos(3*j),-.36,z+.63*sin(3*j),.32+random()*.26,0x4fac2c);
  }
  for(const [x,z,h] of [[-1.89,-6.7,1.07],[.65,-11,.72],[-4,6,.78]]){
    profile(x,-.42,z,[[.27*h,0,0x5f3234,.12*h],[.41*h,.12*h,0xbd6242,.17*h],[0,.123*h,0xffcd71]]);
    post(x,-.38,z,.014,h,0x62373d);
    for(const s of [-1,1]){
      const sail=(a,b)=>point(x+s*a*h,-.42+b*h,z,s<0?0xff744e:0xfff2cc);
      tri(sail(.022,.2),sail(.35,.2),sail(.022,s===1?.97:.76));
    }
  }
  k.flock(-3.2,3.5,-11,0x344976);
}

export function wetland(k){
  shore(k,false);
  const {random,point,quad,tri,profile,mound,post}=k;
  k.peaks([0x2f2c66,0x24245c,0x432874],false,.91);
  // Split trunks with long garlands of narrow leaves descending to the pond.
  for(let j=0;j<18;j++){
    const a=(j+.5)*tau/18,d=j===1||j===16?4.2:8+random()*4;
    const x=d*sin(a),z=-d*cos(a),h=d*(.25+.24*random())*(cos(a)>.95?.43:1);
    mound(x,-.59,z,1.83,.54,0x175654,0x142642);
    profile(x,-.35,z,[[.39,-.1,0x211637],[.19,.39*h,0x312049,.17,.17],
      [.16,.72*h,0x352749,.15,-.07],[.27,.91*h,0x1c1646]],8);
    for(let i=0;i<5;i++){
      const b=i*tau/5,px=x+.32*h*sin(b),pz=z+.32*h*cos(b);
      const y=h*(.78+.09*sin(3*i))-.21;
      mound(px,y,pz,h*.32,h*.32,0x256271,0x153557,h*.29,7);
      for(let m=0;m<9;m++){
        const angle=b+m*.34-1.18;
        const sx=px+h*.24*sin(angle),sz=pz+h*.24*cos(angle),l=h*(.09+.53*random());
        const v=(w,t)=>point(sx+w*cos(angle)+.056*sin(t*4),y-t*l,sz-w*sin(angle),
          t<.2?0x174759:0x319b92,.56+random()*.47,2);
        const tip=v(0,1);
        quad(v(-.05,-.14),v(.06,-.14),v(.039,.46),v(-.021,.41));
        tri(v(-.023,.41),v(.039,.46),tip);
        if(m%3===1)tri(v(0,.58),v(-.09,.61),v(0,.73));
      }
    }
  }
  // A receding chain of paper lanterns across the far bank.
  for(let i=-7;i<=7;i++){
    const x=i*.65+1.22,z=-6.8-.45*cos(i*.42),y=.73+.38*sin(i*.63);
    if(x<-.62 && x>-2.1)continue;
    post(x,y,z,.055,.153,0xffbf57,.055,7,4);
    post(x,y+.15,z,.065,.036,0xb54859,.052,7);
  }
  for(let j=0;j<46;j++){
    const a=j*2.4,r=1.06+random()*3.2,x=r*sin(a),z=r*cos(a);
    if(Math.abs(x)<.42)continue;
    post(x,-.43,z,.066+random()*.17,.014,0x2d8c6b,.16,9);
    if(j%4===0)mound(x,-.415,z,.079,.088,0xff9cdd,0xa2499b);
  }
  for(let i=0;i<162;i++){
    const a=i*2.4,d=1.3+7*random(),x=d*sin(a),z=d*cos(a);
    const y=-.27+1.4*random()**2,w=.006+.003*d;
    const v=(u,t)=>point(x+w*u*cos(a),y+t*w,z-w*u*sin(a),i%3?0xbaf547:0xffd358,1.42,6);
    quad(v(0,-1),v(1,0),v(0,1),v(-1,0));
  }
  for(const s of [-1,1])for(let j=0;j<7;j++){
    const x=s*(.93+random()*.57),z=-1.31+random()*.58,h=.31+.56*random();
    post(x,-.46,z,.013,h,0x36935d,.008,5);
    post(x,h-.49,z,.037,.158,0xffb85b,.026,7,4);
  }
}

// Long, countershaded silhouette with a narrow peduncle, flukes and
// swept pectoral fins. Its loop crosses the open water behind the stacks.
function whale({rings,point,tri}){
  const body=[[-4.5,.09],[-3.7,.19],[-2.7,.42],[-1.34,.74],[.38,1.04],
    [1.85,1.08],[2.84,.81],[3.41,.53],[3.67,.2],[3.72,0]];
  rings(16,body.length,(j,i,a)=>{
    const [x,r]=body[j];
    return point(x,r*cos(a),r*sin(a),cos(a)<-.68?0x78bcca:0x122b57,.8+.32*cos(a),9);
  });
  const v=(x,y,z)=>point(x,y,z,0x0b2854,1,9);
  for(const s of [-1,1]){
    tri(v(-4.08,0,0),v(-5.26,.79*s+.15,s*1.24),v(-4.63,.06,0));
    tri(v(1.37,-.46,s*.67),v(-1.45,-1.34,s*1.86),v(.3,-.6,s*.76));
  }
  tri(v(-2.18,.4,0),v(-1.83,1.12,0),v(-1,.67,0));
}

export function trench(k){
  const {random,point,tri,profile,mound,quad}=k;
  whale(k);
  k.ground((x,z,r)=>-.345-Math.max(0,r-.5)*.32,
    (x,z,r)=>r<1.19?0x63c4bf:0x15668c);
  // Distant rock walls frame a deep channel behind the whale.
  for(const s of [-1,1])for(let i=0;i<8;i++){
    const z=-6-i*2.66,x=s*(5.64+.29*i+1.29*sin(i*4+s)),h=4.85+2.59*cos(5*i+s);
    profile(x,-5,z,[[3.6,0,0x07325a],[2.21,h,0x063455],[1.87,h+1.4,0x15827a],
      [0,h+1.77,0x176b8a]],10,0,.38);
  }
  for(let i=0;i<30;i++){
    const a=i*2.4,r=4.1+random()*15,x=r*sin(a),z=r*cos(a);
    if(Math.abs(x)<r*.39)continue;
    const h=r*(.11+random()*.65),w=r*.24;
    profile(x,-r*.39,z,[[w,0,0x062d50],[w*.88,h*.64,0x16375f],[w*.62,h,0x1a737b],
      [0,h+.16,0x329181]],10,0,.29);
  }
  for(let i=0;i<36;i++){
    const a=i*2.4,r=1.03+random()*3.7,x=r*sin(a),z=r*cos(a);
    if(Math.abs(x)<.64)continue;
    const h=.38+random()*.56,y=-.37-(r-.5)*.32;
    mound(x,y,z,.36,h*.67,0x594e97,0x25336a);
    k.sprig(x+.14,y,z+.16,h*1.29,0x13ae85);
    for(let j=0;j<5;j++){
      const s=j/2-1,b=y+h*.4,c=i%2?0xf46976:0xd782ed;
      const arm=(u,t)=>point(x+s*t*h*.54+u,b+t*h*(.62-.22*s*s),z+.13*sin(j),c,.51+t*.64,2);
      quad(arm(-.04,0),arm(.04,0),arm(.028,1),arm(-.028,1));
      tri(arm(-.024,.53),arm(.024,.71),point(x+s*.51*h+.08,b+.51*h,z+.13*sin(j),c,1,2));
    }
  }
  for(let i=0;i<100;i++){
    const a=i*2.4,r=1.7+random()*7,w=.004*r,x=r*sin(a),z=r*cos(a),y=random()*4-.11;
    const v=(u,t)=>point(x+u*w*cos(a),y+t*w,z-u*w*sin(a),0x7be0ef,1,6);
    quad(v(0,-1),v(1,0),v(0,1),v(-1,0));
  }
  for(let j=0;j<66;j++){
    const x=-3.6+random()*6.4,y=.64+random()*.5+.21*sin(x),z=-5-random()*2.2;
    const v=(u,t)=>point(x+u,y+t,z,0x103264,1,7);
    tri(v(-.073,.037),v(.1,0),v(-.073,-.037));
    tri(v(-.061,0),v(-.114,.038),v(-.114,-.038));
  }
}
