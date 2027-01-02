import { V } from './layout.js';
import { Clay,TAU,random } from './craft.js';
import { inlay } from './inlay.js';

export const glaze=u=>inlay(u,`
  // The snowy crown recedes to the cut edge as the hand passes.
  if(kind>.4){
    p.y=mix(p.y,-.003,b);
    p.x*=1.-b;
  }
`,`
  if(kind<.1){
    float lake=.5+.5*sin(sky.x*6.+sky.z*3.+position.z*33.);
    pigment=base*(.58+.52*lake)+vec3(.36,.7,1.)*(.04+.45*rim*rim+
      .23*smoothstep(.12,.19,sky.y))+.45*pow(shine,28.);
  }else if(kind<.4) pigment=base*(1.+.35*rim);
  else pigment=base*(.7+.19*sun)+.085*rim;
`);

// Fine dendrites frozen into the top. Branches share a single plane.
function star(g,x,z,r,col){
  for(let i=0;i<6;i++){
    const a=i*TAU/6,c=Math.cos(a)*r,s=Math.sin(a)*r;
    const p=(u,v)=>V(x+c*u-s*v,.00045,z+s*u+c*v);
    g.cord([p(0,0),p(1,0)],.00068,col,4);
    for(const side of [-1,1])g.cord([p(.52,0),p(.76,side*.24)],.00048,col,4);
  }
}

export function rime(parent,s,u){
  const f=s.track.ice,g=new Clay(),{mat,bands}=glaze(u),rand=random(527);
  const d=f.length/f.floes.length;
  const blue=f.violet?0x7843cc:0x107dc0,deep=f.violet?0x381365:0x113065;
  for(let i=0;i<f.floes.length;i++){
    const z=i*d;
    // A level pane with a jagged, much deeper keel below the waterline.
    g.tag=i;
    const cut=.04+rand()*.039;
    const rows=[[-.068,0,0xeaffff],[-.073,-.007,0x72fafa],[-.064,-.033,blue],
      [-.031,-cut,deep],[.014,-cut-.02,0x58d6ff],[.067,-.036,blue],
      [.075,-.008,0x62faff],[.068,0,0xeaffff],[.05,0,blue],[.02,0,deep],[-.022,0,blue],[-.053,0,0x42caee]];
    g.grid(rows.length,4,(u,v,k)=>{
      const [x,y,c]=rows[k],edge=v===0||v===1;
      const j=y&&!edge?(rand()-.5)*.012:0;
      const depth=edge&&k===3?-.052:edge&&k===4?-.072:y;
      g.vertex(x+j,depth+j*.5,z+v*d,c,.65+.49*rand());
    });
    for(const side of [-1,1]){
      const x=side*.072;
      g.lathe(x,-.02,z+d*.5,[[-cut,0],[-.025,.011,.012,blue],[.013,.009,.016],[.029,0,0,0xf2ffff]],0x67dafa,5,.16);
    }
    g.tag=i+.25;
    star(g,.026*Math.sin(i*2),z+d*.5,.37*d,0xbcfaff);
    for(let j=0;j<6;j++)g.bean((rand()-.5)*.114,0,z+rand()*d,.0017,.001,.0017,0xe3ffff,5,3);
    g.tag=i+.5;
    g.grid(12,6,(u,v)=>{
      const a=u*TAU;
      g.vertex(.072*Math.cos(a),.004+(.009+rand()*.008)*Math.sin(a),z+v*d,
        Math.sin(a)>.45?0xe1f0ff:0x8fb2e0);
    });
    for(let j=0;j<8;j++)g.bean((rand()-.5)*.125,.017,z+rand()*d,.004,.004,.004,0xf0ffff,5,3);
  }
  const m=g.mesh(parent,mat);m.position.copy(f.start);
  return k=>{
    m.scale.setScalar(k);
    for(let i=0;i<f.floes.length;i++)bands[i]=f.floes[i].clear;
  };
}
