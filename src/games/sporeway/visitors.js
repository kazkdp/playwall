import { TAU } from './craft.js';
import { V,ease } from './layout.js';

// Two silhouettes from each bank. All additions ride the cap joint. The
// turned-up underside has its own pleats even at the village scale.
const pearl=0xffefd2,gold=0xffc344,ink=0x372137;
const hats=[
  [0x138498,0x72ffe4], [0x952962,0xff99b5], // oyster and lotus
  [0xb84817,0xffdf44], [0x852041,0xe83d37], // honey drop and queen
  [0x504290,0xaba1ff], [0x127b79,0x93d454], // bell and snail
  [0x5b80ac,0xe0fcfa], [0xdb562a,0xffb544], // nightcap and passenger
  [0x864024,0xc5772c], [0xaa2525,0xff7343], // acorn and elder
  [0x2682ca,0xa5ffff], [0x363580,0xb968ee], // glacier and northern lights
];
export function headdress(g,id){
  const [hem,tip]=hats[id-1],ice=id===11;
  g.tag=8;
  g.grid(36,2,(u,v,i)=>{
    const w=24-16*v,a=u*TAU;
    g.vertex(w*Math.sin(a),49+5*v-2*Math.sin(v*Math.PI),w*Math.cos(a),pearl,i%2?.54:1);
  });
  g.tag=5;
  const rows=[[49,23],[50,25],[52,24],[57,21],[63,17],[67,10],[68,0]];
  if(id===5)rows.splice(3,3,[55,17],[63,13],[71,8]);
  if(id===7)rows.splice(4,3,[64,16],[71,10],[76,6],[75,2]);
  g.grid(ice?10:28,rows.length-1,(u,v,i,j)=>{
    const a=u*TAU,[y,r]=rows[j],flute=Math.cos(a*(id===5?7:5));
    const w=r+flute*(1-v)*(id===5?2:.8);
    g.vertex(w*Math.sin(a)+(id===7?22*v**3:0),y+flute*(1-v)*(id===5?3:1),
      w*Math.cos(a),j<2?hem:tip,ice&&i%2?.55:.76+.3*v+.11*flute);
  });
  const bead=(x,y,z,r,c)=>g.bean(x,y,z,r,r,r,c,6,4);
  const ring=(n,fn)=>{for(let i=0;i<n;i++)fn(Math.sin(i*TAU/n),Math.cos(i*TAU/n),i)};
  g.tag=11;
  switch(id){
    case 1: // A scallop fan with a pearl nestled in the folds.
      g.grid(32,5,(u,v)=>{
        const a=(u-.5)*2.8,r=22*v;
        g.vertex(r*Math.sin(a),64+r*Math.cos(a),-1-5*v+2*v*Math.cos(u*TAU*9),
          v>.8?pearl:0xf38677,.8+.2*Math.cos(u*TAU*9));
      },false);
      bead(0,70,8,6,pearl);break;
    case 2:
      ring(9,(x,z,i)=>g.leaf(0,64,0,i*TAU/9,17,6,11+i%2*4,i%2?0xff8ebb:0xffdfed));
      bead(0,72,0,6,gold);break;
    case 3:
      g.lathe(0,65,0,[[0,6],[5,9],[10,6],[16,2],[20,0]],gold,12);
      ring(7,(x,z,i)=>g.bean(20*x,55,20*z,3,5+i%3,3,gold,6,3));
      bead(-4,72,7,2,pearl);break;
    case 4:
      g.grid(24,3,(u,v,i,j)=>{
        const a=u*TAU,r=12+3*v;
        g.vertex(r*Math.sin(a),63+v*10+(j===3?6*Math.cos(6*a):0),r*Math.cos(a),j===1?0xd47319:gold);
      });
      ring(6,(x,z)=>{bead(x*15,79,z*15,2,gold);bead(x*13,68,z*13,2.3,0x32ffd9)});
      break;
    case 5:
      g.cord([V(0,69,0),V(1,81,0),V(-5,82,0),V(-9,77,0)],[3,2,2,1],0x8eb641,5);
      ring(7,(x,z)=>bead(x*22,47,z*22,2.4,gold));break;
    case 6:{
      const coil=[];
      for(let i=0;i<30;i++){
        const r=1+i*.35;coil.push(V(r*Math.cos(.44*i),72+r*Math.sin(.44*i),8-r*r*.032));
      }
      g.bean(0,72,0,12,12,8,0x97412b);
      g.cord(coil,2,0xffbf66,4);
      for(const x of [-6,6]){
        g.cord([V(x,61,16),V(x*1.5,70,19)],1.1,0xaade55,4);
        bead(x*1.5,70,19,2.2,ink);
      }
      break;
    }
    case 7:
      bead(21,73,0,6,pearl);
      ring(9,(x,z)=>bead(x*22,55,z*22,2,pearl));break;
    case 8:
      g.bean(0,72,0,6,8,6,pearl);
      g.lathe(0,77,0,[[0,0],[0,10],[3,8],[7,4],[8,0]],0xd02b24,12);
      for(const x of [-1,1]){
        bead(x*2.2,74,5.6,1.4,ink);bead(x*4,67,5,2,pearl);bead(x*5,81,4,1.5,pearl);
      }
      break;
    case 9:
      g.lathe(0,59,0,[[0,19],[2,21],[7,17],[12,6],[12,0]],0x633426,18,.04);
      ring(14,(x,z)=>bead(x*17,65,z*17,3,0x96522a));
      g.cord([V(0,69,0),V(1,77,0),V(8,80,0)],2.3,0x623820,6);
      g.leaf(1,76,0,-1.4,18,7,5,0x89b63b);break;
    case 10:
      // Beard follows the stem. The walking stick follows the right hand.
      g.tag=0;
      for(let i=-3;i<=3;i++){
        const x=3*i;
        g.cord([V(x,34,13),V(x,27,17),V(x*.7,16+i*i,18),V(x*.6-3,9+i*i,19)],
          [2,3.4,2,.2],pearl,5);
      }
      g.tag=4;
      g.cord([V(18,0,4),V(18,26,4),V(23,31,4),V(26,28,4)],1.9,0x7a4024,6);
      break;
    case 11:
      ring(7,(x,z,i)=>g.cord([V(x*10,64,z*10),V(x*13,69,z*13),V(x*16,75+4*(i%3),z*16)],
        [3,5,.1],i%2?0x93ebff:0xdbffff,5));break;
    case 12:
      for(const side of [-1,1])for(let i=0;i<3;i++){
        const path=[V(side*7,64,i*5),V(side*16,68,i*5),V(side*(24-i*3),80-i*4,i*5)];
        g.cord(path,[3,4,.15],[0x66ffbf,0x50d4f7,0xff94fa][i],5);
      }
      bead(0,65,14,4,gold);break;
  }
}

// Borrow the same pose controls as the scouts. Never change an actor's
// steering, hand target, wait time or rescue state.
export function habit(id,t,pose,i){
  const {stepPose,gesture,balance}=pose;
  const beat=Math.sin(t*4),sway=Math.sin(t*2),peek=ease(2*sway);
  switch(id){
    case 1:gesture.setZ(i,.1+.9*ease(Math.abs(Math.sin(t*5))*3));break; // pearl blinks
    case 2:balance.setZ(i,.69*sway);gesture.setW(i,-.52*peek);break; // follow the sun
    case 3:stepPose.setZ(i,.11*beat);break; // wobble like jelly
    case 4:stepPose.setW(i,.53*peek);gesture.setX(i,2*peek);break; // royal bow
    case 5:balance.setW(i,1.55*beat);break; // ring
    case 6:gesture.setW(i,.39*peek);balance.setZ(i,.62*beat*peek);break; // search for a trail
    case 7:gesture.setZ(i,.06);gesture.setW(i,.35+.23*sway);gesture.setY(i,1.33);break;
    case 8:gesture.setW(i,-.58*peek);gesture.setY(i,1.88*peek);break; // catch the rider
    case 9:gesture.setY(i,1.96*peek);balance.setW(i,.86*beat*peek);break; // steady helmet
    case 10:gesture.setW(i,.38*Math.sin(t*9)*peek);break; // nod off in threes
    case 11:balance.setW(i,.6*Math.sin(t*29)*peek);gesture.setY(i,.54);break; // shiver
    case 12:gesture.setY(i,1.25+.76*beat);stepPose.setZ(i,.1*Math.abs(beat));break;
  }
}
