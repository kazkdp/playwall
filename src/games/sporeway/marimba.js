import { V } from './layout.js';
import { Clay,TAU } from './craft.js';
import { winding } from './joinery.js';
import { inlay } from './inlay.js';

export const rosewood=u=>inlay(u,`
  if(kind<.4)p.y+=b;
  else if(kind<.7)p.y+=b*smoothstep(-.102,-.032,p.y);
`,`
  if(kind<.1){
    float grain=sin(position.z*625.+sin(position.x*45.)+position.y*190.);
    pigment*=.94+.12*grain;
    pigment+=base*.4*h;
  }else if(kind<.6)pigment+=base*(.25+1.5*h);
`);

export function marimba(parent,s,u){
  const f=s.track.chimes,g=new Clay(),{mat,bands,heat}=rosewood(u);
  const d=f.length/f.keys.length;
  const ink=f.plum?0x501846:0x531423,amber=f.plum?0xe47d72:0xffba4b;
  const gem=f.plum?0xff5891:0x24d8af;
  // A pair of living tendrils, a sliding stem under each sounding bar.
  g.tag=.75;
  for(const side of [-1,1]){
    const x=side*.068;
    const points=Array.from({length:37},(_,j)=>V(x+.007*Math.sin(j*.66),-.112,j*f.length/36));
    g.cord(points,.009,0x444522);
    g.cord(winding(points,points.map(()=>.009),0,36,11,.001),.0028,0x9fac31);
    for(let i=0;i<f.keys.length;i++){
      const z=(i+.5)*d;
      g.leaf(x,-.105,z,side*1.54,.055,.014,.035,0x89c12c);
    }
  }
  for(let i=0;i<f.keys.length;i++){
    const z=(i+.5)*d,w=.114-.023*i/f.keys.length;
    const wood=f.plum?(i%2?0x8a2958:0xb74e69):(i%2?0x9a351a:0xc85520);
    const rows=[[-.037,0,ink],[-.036,.82,ink],[-.031,.95,ink],[-.024,1,wood],
      [-.01,1,wood],[-.007,.99,amber],[-.004,.97,wood],[-.001,.93,amber]];
    for(let j=12;j>=0;j--)rows.push([0,.071*j,wood]);
    const shape=t=>Math.sign(t)*Math.pow(Math.abs(t),.52);
    g.tag=i;
    g.grid(32,rows.length-1,(u,v,k,j)=>{
      const [y,r,c]=rows[j],a=u*TAU;
      g.vertex(w*r*shape(Math.cos(a)),y,z+.478*d*r*shape(Math.sin(a)),c);
    });
    for(const side of [-1,1]){
      const x=side*.068;
      g.tag=i+.25;
      g.bean(x,.001,z,.012,.003,.012,amber,14,5);
      g.bean(x,.003,z,.008,.005,.008,gem,12,6);
      for(let j=0;j<5;j++){
        const a=TAU*j/5;
        g.grid(4,5,(u,v)=>{
          const r=.011+v*.019,q=(u-.5)*Math.sin(v*Math.PI)*.013;
          g.vertex(x+r*Math.cos(a)-q*Math.sin(a),.0006,z+r*Math.sin(a)+q*Math.cos(a),u===.5?0xffed96:amber);
        },false);
      }
      g.tag=i+.5;
      g.cord([V(x,-.032,z),V(x,-.112,z)],.008,0x839533);
    }
  }
  const m=g.mesh(parent,mat);m.position.copy(f.start);
  return k=>{
    m.scale.setScalar(k);
    for(let i=0;i<f.keys.length;i++){
      bands[i]=f.keys[i].lift;heat[i]=f.keys[i].flash;
    }
  };
}
