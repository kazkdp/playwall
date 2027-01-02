import { V,clamp } from './layout.js';
import { Clay,TAU } from './craft.js';
import { ring } from './joinery.js';
import { inlay } from './inlay.js';

export const paper=u=>inlay(u,`
  // Local z is distance from the hoop, in units of one pleat.
  if(kind<.5)p.z*=mix(.009,bands[15],h);
  p.z+=b;
`,`
  if(kind<.1){
    float wick=.94+.06*sin(5.*clock+part);
    pigment=base*(.33+h*wick*(.92+.36*rim));
  }else if(kind<.4){
    pigment*=.84+.1*sin(position.x*780.+position.z*4.)+.18*h;
  }else if(kind>.6){
    pigment+=base*(.32+.28*sin(clock*4.));
  }
`);

function hoop(g,z,r,col){
  g.cord(Array.from({length:33},(_,i)=>V(.081*Math.sin(i*TAU/32),-.049+.049*Math.cos(i*TAU/32),z)),r,col,6);
}

export function bellows(parent,s,u){
  const f=s.track.lantern,g=new Clay(),{mat,bands,heat}=paper(u);
  const ink=f.blue?0x25295a:0x6b1c19,gold=0xffba43;
  const tints=f.blue?[ink,0x4a44ca,0x16acdc,0x73edf5,0xfff9bc]:[ink,0xe93214,0xff7312,0xffb126,0xfff2ae];
  for(let i=0;i<f.n;i++){
    g.tag=i;
    g.grid(32,8,(u,v,k,j)=>{
      const a=u*TAU,q=1-.26*Math.sin(v*Math.PI);
      g.vertex(.08*q*Math.sin(a),-.049+.048*q*Math.cos(a),v,tints[Math.min(j,8-j)],k%4?.99:.74);
    });
    // Split bamboo along the crown, with a little pool of light between slats.
    g.tag=i+.25;
    for(const x of [-.044,0,.044]){
      g.grid(8,5,(u,v)=>{
        const a=u*TAU;
        g.vertex(x+.0215*Math.cos(a),-.003+.004*Math.sin(a),v,x?0xc86722:0xffbe59,
          v===0||v===1?.48:.95);
      });
    }
    g.tag=i+.5;
    hoop(g,0,i?.0023:.005,ink);
    for(const side of [-1,1])g.bean(side*.063,-.014,0,.006,.006,.004,gold,8,5);
  }
  g.tag=f.n+.5;
  hoop(g,0,.006,ink);
  g.bean(0,-.049,0,.079,.047,.004,ink,24,10);
  const x=f.side*.098;
  g.tag=f.n+.75;
  ring(g,V(x,-.025,0),.034,.007,gold,26,false);
  for(const side of [-1,1])g.bean(x+side*.033,-.025,0,.009,.012,.009,0x19c9b3);
  // A silk knot and three pendants move with the ring.
  for(let k=-1;k<=1;k++){
    const p=V(x+.008*k,-.104+.012*Math.abs(k),0);
    g.cord([V(x,-.057,0),p],.0025,gold);
    g.bean(p.x,p.y,0,.005,.014,.006,tints[2]);
  }
  const m=g.mesh(parent,mat);m.position.copy(f.start);
  return k=>{
    m.scale.setScalar(k);
    const pitch=f.length/f.n;
    let z=0;
    for(let i=0;i<f.n;i++){
      bands[i]=z;
      heat[i]=clamp(f.open*f.n-i,0,1);
      z+=.009+(pitch-.009)*heat[i];
    }
    bands[f.n]=z;bands[15]=pitch;
  };
}
