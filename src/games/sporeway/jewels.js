import { winding } from './joinery.js';
import { Clay,TAU,spline } from './craft.js';
import { V } from './layout.js';
import { inlay } from './inlay.js';

const gloss=(u,motion)=>inlay(u,motion,`
  if(kind<.1){
    float vein=sin(178.*p.z+71.*p.x+1.4*sin(81.*p.x+63.*p.y));
    pigment*=.94+.1*vein;
    pigment+=vec3(.1,.09,.06)*smoothstep(.92,1.,vein);
  }
  if(kind>.11&&kind<.15)pigment+=base*.54*h;
  if(kind>.3&&kind<.6){
    float edge=rim*rim;
    pigment=base*(.33+1.4*edge+.5*abs(sky.y))
      +vec3(.36,.68,.89)*smoothstep(.38,.8,sky.y)
      +vec3(.91,.98,1.)*(pow(shine,18.)+edge*edge);
  }
`);

// An older vine carries a fine new runner along its bark.
function tendril(g,path,r){
  const points=spline(path,5);
  g.cord(points,r,0x386830,8);
  g.cord(winding(points,points.map(()=>r),0,points.length-1,4,0,45),.0023,0x9fc63d,5);
}

const gold=0xffb840,light=0xffeb9a;
function stone(g,d,z,crown,red){
  const jade=red?0xb13537:0x168581,shade=red?0x591832:0x103452,lip=red?0xff8051:0x6ee2ac;
  const rows=[[-.058,0,jade],[-.059,.41,shade],[-.061,.46,gold],[-.061,.5,shade],[-.060,.76,shade],[-.053,.88,jade],[-.045,.91,shade],[-.043,.92,gold],
    [-.040,.93,jade],[-.016,.97,jade],[-.011,1,shade],[-.008,1,gold],[-.005,.99,lip],[-.001,.94,jade],[0,.89,lip]];
  for(let j=12;j>=0;j--)rows.push([0,.066*j,jade]);
  const shape=t=>Math.sign(t)*Math.pow(Math.abs(t),.48);
  g.grid(24,rows.length-1,(u,v,i,j)=>{
    const [y,r,c]=rows[j],a=u*TAU;
    g.vertex(.088*r*shape(Math.cos(a)),y,z+d*.493*r*shape(Math.sin(a)),c);
  });
  g.tag+=.125;
  for(const x of [-.061,.061,...(crown?[0]:[])]){
    const r=Math.min(d*.32,x?.018:.036);
    const line=Array.from({length:40},(_,j)=>{
      const a=j*.34,k=r*(1-j*.024);
      return V(x+k*Math.cos(a),.0006,z+k*Math.sin(a));
    });
    g.cord(line,x?.0016:.0025,gold,5);
    if(!x)for(let j=0;j<13;j++){
      const a=j*TAU/13;
      g.bean(.04*Math.cos(a),.001,z+.36*d*Math.sin(a),.002,.0015,.002,light,5,3);
    }
  }
}

function flower(g,x,z,r,pink){
  const edge=pink?0xffcbaf:0xd7faff,base=pink?0xbc1447:0x4432b5,mid=pink?0xff6482:0x7c85ff;
  for(let j=0;j<10;j++){
    const a=j*TAU/10,S=Math.sin(a),C=Math.cos(a),long=j%2?1:.85;
    g.grid(6,7,(u,v,i,k)=>{
      const w=(2*u-1)*Math.sin(Math.PI*v*.96)**.65*r*.41,l=v*r*long;
      g.vertex(x+l*C-w*S,-.016*(1-v)-.009*Math.sin(v*Math.PI)+.14*Math.abs(w)+.007*(1-j%2)*v,z+(l*S+w*C)*.81,
        k===7||!i||i===6?edge:k<3?base:i===3?light:mid,i%2?.74:1);
    },false);
  }
  g.bean(x,-.009,z,r*.42,.01,r*.38,gold,14);
  for(let j=0;j<12;j++){
    const a=j*TAU/12;
    g.bean(x+.34*r*Math.cos(a),-.002,z+.32*r*Math.sin(a),.003,.004,.003,light,6,4);
  }
}

function crystal(g,x,y,z,pink){
  g.tag=8.375;
  const rows=[[-.043,0,0x111c65],[-.013,.032,pink?0xe22876:0x1944b3],[.014,.032,pink?0xff995c:0x19dfef],[.046,0,0xffefbb]];
  for(let j=0;j<8;j++)for(let k=0;k<3;k++){
    g.grid(2,2,(u,v)=>{
      const a=TAU*j/8,b=a+TAU/8;
      const at=(i,o)=>rows[i][1]*((1-u)*o(a)+u*o(b));
      g.vertex(x+at(k,Math.sin)*(1-v)+at(k+1,Math.sin)*v,y+rows[k][0]*(1-v)+rows[k+1][0]*v,
        z+at(k,Math.cos)*(1-v)+at(k+1,Math.cos)*v,rows[k+Math.round(v)][2],.68+.35*Math.sin(j*5+k));
    },false);
  }
}

function gutter(g,len,x,blue){
  g.tag=8.75;
  g.grid(22,28,(u,v,i,j)=>{
    const t=u*2-1,w=(.035+.021*Math.sin(Math.PI*v))*(1+.04*Math.sin(43*v));
    g.vertex(x+w*t,.022*t*t,(v-.5)*len-.012*Math.abs(t),
      !i||i===22?0xffd356:i===11?0xe4f274:blue?0x11a687:0x79b828,.81+.16*Math.sin(j*1.54-3*Math.abs(t)));
  },false);
  for(const side of [-1,1])for(let j=1;j<=6;j++){
    g.cord(Array.from({length:6},(_,k)=>{
      const t=k/5,v=(j-.1+.68*t)/7;
      return V(x+side*t*(.035+.021*Math.sin(Math.PI*v)),.022*t*t+.0004,(v-.5)*len-.012*t);
    }),.0009,blue?0x88e7bb:0xe5e765,4);
  }
}

function drop(g,x,y,z,blue){
  g.tag=9.5;
  g.bean(x,y,z,.032,.032,.033,blue?0xcc7aff:0x18cbe5,24,16,.012);
  g.tag=9.625;
  g.bean(x-.019,y+.022,z+.011,.005,.003,.006,0xf5ffff,10,5);
  g.bean(x-.023,y+.021,z-.003,.0025,.0025,.0025,0xffffff,8,4);
}
// Last two slots describe the whole arch. Stretch each pair of vine
// slings from the fixed runners down to the travelling stone.
export const agate=u=>gloss(u,`
  float t=p.z/bands[15];
  p.y+=4.*bands[14]*t*(1.-t);
  if(kind>.7)p.y+=b*clamp((.031-position.y)/.066,0.,1.);
  else p.y+=b;
`);
export function arcade(parent,s,u){
  const f=s.track.arch,g=new Clay(),{mat,bands,heat}=agate(u);
  const d=f.length/f.blocks.length;
  bands[15]=f.length;bands[14]=f.rise;
  for(const side of [-1,1]){
    const x=side*.094;
    g.tag=10.75;
    const rail=Array.from({length:41},(_,j)=>V(x,.031,j*f.length/40));
    g.cord(rail,.006,0x495021);
    g.cord(rail.map((p,j)=>V(x+.006*Math.sin(j*1.5),p.y+.006*Math.cos(j*1.5),p.z)),.002,0xadc432,5);
    for(const z of [0,f.length])g.cord([V(x*.77,-.012,z),V(x,.034,z)],.007,0x657126);
  }
  for(const [i,b] of f.blocks.entries()){
    const z=(i+.5)*d;
    g.tag=i;stone(g,d,z,b.crown,f.red);
    for(const side of [-1,1]){
      const x=side*.094;
      g.tag=i+.125;
      g.bean(side*.061,.004,z,.011,.009,.011,b.crown?0xff7623:light,12,6);
      g.bean(x*.94,-.029,z,.009,.011,.011,gold,9,5);
      g.tag=i+.75;
      for(const end of [-1,1])g.cord([V(x,.031,z+end*d*.21),V(x,-.035,z)],.0038,0x78a136);
      g.tag=10.75;
      g.leaf(x,.029,z,side*1.24,.039,.012,-.036,0x9cca35);
    }
  }
  const m=g.mesh(parent,mat);m.position.copy(f.start);
  return k=>{
    m.scale.setScalar(k);
    for(let i=0;i<f.blocks.length;i++){
      const b=f.blocks[i];
      bands[i]=b.dy;heat[i]=b.crown&&f.left===1?1.7:b.dy?1:0;
    }
  };
}

// A closed flower folds its petals up around its centre. The arm and
// jewel turn together. Stretch one opaque gold filament to the aim point.
export const spectrum=u=>gloss(u,`
  if(i<8){
    vec2 q=p.xz-vec2(0.,h);
    p.xz-=q*(1.-b)*(.47+.41*smoothstep(.024,.06,length(q)));
    p.y+=(length(q)*1.26-.045)*(1.-b);
    pigment*=.61+.39*b;
  }else if(i==8){
    mat2 turn=mat2(b,h,-h,b);
    p.xz=turn*p.xz+vec2(bands[12],heat[12]);
    n.xz=turn*n.xz;
  }else if(i==9){
    vec2 pivot=vec2(bands[12],heat[12]);
    vec2 jewel=pivot+.059*vec2(bands[8],heat[8]);
    p.xz+=mix(jewel,vec2(0.,bands[11]),position.y);
    p.y=mix(.068,-.006,position.y);
    if(heat[11]<.5)p=vec3(jewel.x,.064,jewel.y);
    pigment*=heat[11];
  }
`);
export function blossoms(parent,s,u){
  const f=s.track.prism,g=new Clay(),{mat,bands,heat}=spectrum(u);
  const x=f.pivot.x-f.start.x,z=f.length/2;
  bands[12]=x;heat[12]=z;
  const vine=0x2d7551;
  g.tag=10.75;
  g.cord([V(0,-.027,0),V(0,-.066,z),V(0,-.027,f.length)],.012,vine,9);
  tendril(g,[V(0,-.061,z),V(.65*x,-.084,z+.026),V(x,-.042,z+.02),V(x,.052,z)],.012);
  for(const side of [-1,1])g.leaf(.84*x,-.069,z+.023,side*.82,.076,.014,.05,0x89bc40);
  g.lathe(x,.054,z,[[-.025,.012],[-.01,.022],[0,.019],[.009,.008],[.01,0]],0xd07619);
  g.bean(x,.064,z,.011,.006,.011,f.pink?0xff597a:0x42dcca);
  for(const [i,bud] of f.buds.entries()){
    const at=heat[i]=bud.p.z-f.start.z;
    g.tag=10.75;
    g.lathe(0,-.046,at,[[-.015,0],[-.009,.011],[.013,.021],[.02,.029,.029,0x8ac53a],[.023,0]],vine,12,.09);
    for(const side of [-1,1])g.leaf(0,-.037,at,side*1.32,.079,.023,.008,0x49b264);
    g.tag=i+.25;
    flower(g,0,at,.69*f.length/f.buds.length,f.pink);
  }
  g.tag=8.25;
  g.cord([V(0,.054,0),V(.059,.042,0)],.008,gold,9);
  g.lathe(.059,.048,0,[[-.026,0],[-.024,.016],[-.006,.029],[0,.033],[.004,.031],[.004,.026]],gold);
  crystal(g,.059,.064,0,f.pink);
  g.tag=9.25;
  g.grid(6,1,(a,t)=>g.vertex(.002*Math.sin(a*TAU),t,.002*Math.cos(a*TAU),light));
  const m=g.mesh(parent,mat);m.position.copy(f.start);
  return k=>{
    m.scale.setScalar(k);
    bands[8]=f.sign*Math.cos(f.angle);heat[8]=Math.sin(f.angle);
    bands[11]=z+Math.max(-z,Math.min(z,.166*Math.tan(f.angle)));
    heat[11]=f.left?2.7:0;
    for(let i=0;i<f.buds.length;i++)bands[i]=f.buds[i].bloom;
  };
}

export const waterglass=u=>gloss(u,`
  if(i==8)p.y+=.104-h*(p.z-bands[14])*b;
  else if(i==9)p.yz+=vec2(b,h);
  else if(i==10)p.y+=b;
  else if(i==11)p.y-=.109*b*sin(3.14159265*p.z/h);
  else if(i==12)p.y+=b*clamp((p.y+.151)/.127,0.,1.);
`);
export function runoff(parent,s,u){
  const f=s.track.dew,g=new Clay(),{mat,bands,heat}=waterglass(u);
  const x=f.x-f.start.x,z=f.z-f.start.z,at=z+f.run+.048;
  // Slender overlapping seed pods, each riding the two runners.
  const n=Math.round(f.length/.078),d=f.length/n;
  g.tag=11.75;heat[11]=f.length;
  for(const side of [-1,1]){
    g.cord(Array.from({length:25},(_,j)=>V(side*.049,-.022,f.length*j/24)),.008,0x34472a);
  }
  for(let j=0;j<n;j++){
    const q=(j+.5)*d;
    const tone=f.blue?(j%2?0x4263c9:0x2858a2):(j%2?0x229877:0x3aa351);
    g.bean(0,-.017,q,.088,.018,d*.61,tone,20,9);
    for(const side of [-1,1]){
      g.cord(Array.from({length:9},(_,i)=>{
        const t=i/8;
        return V(t*side*.081,.001-.012*t*t,q+.012*t*t);
      }),.0018,0xffcf54);
      g.bean(side*.07,-.005,q,.009,.008,.007,0xaffaff);
    }
  }
  g.tag=13.75;
  tendril(g,[V(0,-.027,0),V(x*.73,-.086,z+.025),V(x,-.045,z+.035),V(x,.102,z)],.011);
  tendril(g,[V(0,-.027,f.length),V(.56*x,-.109,at),V(x,-.151,at),V(.92*x,-.167,at-.061),
    V(x,-.116,z+.083),V(x,-.055,z+.026)],.01);
  for(let j=0;j<5;j++){
    const t=j/4;
    g.leaf(x,-.122-.035*t,z+.061+t*(at-z-.103),f.side*(1.1+.4*t),.055,.017,.039,0x8db53e);
  }
  g.tag=12.75;
  g.cord([V(x,-.151,at),V(x,-.024,at)],.011,0x82b038,9);
  g.tag=10.25;
  for(let j=0;j<11;j++){
    const a=TAU*j/11;
    g.bean(x+.036*Math.cos(a),-.012,at+.036*Math.sin(a),.004,.007,.004,gold,7,4);
  }
  g.lathe(x,0,at,[[-.029,0],[-.026,.022],[-.016,.037],[-.003,.043],[0,.046,.046,light],[.004,.043,.043,gold],
    [.002,.038],[-.014,.028],[-.019,0]],f.blue?0x733885:0xb9511a,24,.024);
  bands[14]=z;
  const from=g.pos.length;
  gutter(g,f.run,x,f.blue);
  g.bean(x,.004,f.run/2,.026,.013,.014,0xd7841d,12,5);
  g.bean(x,.012,f.run/2,.017,.008,.009,light,12,5);
  for(let i=from;i<g.pos.length;i+=3)g.pos[i+2]+=z+f.run/2;
  drop(g,x,0,0,f.blue);
  const m=g.mesh(parent,mat);m.position.copy(f.start);
  return k=>{
    m.scale.setScalar(k);
    const q=f.travel,lift=f.cup.p.y-f.start.y;
    bands[8]=f.tilt;heat[8]=.088/f.run;
    bands[10]=bands[12]=lift;
    bands[11]=1-f.open;
    heat[9]=z+.029+q*(at-z-.029);
    const high=.136-(heat[9]-z)*f.tilt*heat[8];
    bands[9]=high+(lift+.013-high)*Math.max(0,(q-.8)*5)**2;
  };
}
