import { STONE,LEAVES,INK } from './pigment.js';
import { BRIDGE,DECK,DECK_DROP,ARCH_RADIUS,archHeight,course } from './course.js';

const {sin,cos,PI,max,min}=Math;

// Layered outlines for the broken rock shelf, rounded shrubs and tapering
// cypresses. Broad planes catch warm light above cool, undercut bases.
const profiles={
  slab:[[-.95,.79],[-.38,1.03],[.46,.98],[.9,.69],[1,0]],
  shrub:[[-.86,.60],[-.23,1],[.47,.94],[.83,.62],[1,0]],
  spire:[[-.97,.23],[-.73,.83],[-.55,.57],[-.39,1],[-.18,.72],[.02,.91],
    [.19,.52],[.35,.78],[.42,.51],[.58,.55],[.79,.33],[.89,.36],[1,0]],
};

export function bankDetails(b,level,random) {
  const shadows=[];
  function form(shape,p,rx,ry,rz,lit=1,sides=8) {
    const leaf=shape!=='slab',profile=profiles[shape];
    const [x,y,z]=p,phase=random()*6.28,base=b.xyz.length/3;
    const slope=.22*sin(phase*2),skew=.18*cos(phase*3);
    b.patch(leaf?LEAVES:STONE,p,rx,ry,rz,phase);
    for(let i=0;i<sides;i++) {
      const a=2*PI*i/sides+.6*phase;
      const dx=cos(a),dz=sin(a),bump=1+.19*sin(3*a+phase)+.088*sin(5*a);
      for(let j=0;j<profile.length;j++) {
        const [h,r]=profile[j];
        const ring=r*bump*(leaf?.83+.34*random():.98+.08*random());
        const cap=j===profile.length-1;
        const px=dx*ring, pz=dz*ring;
        const py=h+(cap?0:slope*px+skew*pz+.14*random());
        // Bury the lower ring, especially on the steep water side
        // of limestone shelves. Keep the irregular top silhouette.
        const baseY=j===0 ? -.38*rx : 0;
        const face=leaf ? .32+.62*h-.39*dx+.14*dz : .07+.72*h-.41*dx-.03*dz;
        const sun=cap ? 1 : min(1,max(0,face));
        const col=leaf ? 0xfff4cc : 0xcbd1d3;
        const k=b.pt([x+rx*(px+skew*h),y+ry*py+baseY,z+rz*pz],col,lit*(.58+.61*sun));
        // Cooler lower faces and seams in the limestone.
        const shadow=1-sun;
        b.rgb[3*k]*=1-.56*shadow;
        b.rgb[3*k+1]*=1-.22*shadow;
        b.rgb[3*k+2]*=1+.46*shadow;
        if(!j) continue;
        const next=base+((i+1)%sides)*profile.length+j;
        b.idx.push(k-1,next-1,k);
        if(!cap) b.idx.push(k,next-1,next);
      }
    }
    shadows.push({x:x+.32*rx,z:z-.14*rz,rx:2.18*rx,rz:2.06*rz,dark:.84});
  }

  function ledge([x,y,z],r,tall=.58) {
    form('slab',[x,y-.07*r,z],r,tall*r,.76*r);
    // Chip off a smaller lip on the water side. Leave stretches of
    // grass between the big grouped outcrops.
    if(r>.15) {
      form('slab',[x+.56*r,y-.18*r,z+.59*r],.61*r,.26*r,.44*r,.91);
      form('shrub',[x+.49*r,y+.53*tall*r,z-.41*r],.59*r,.38*r,.46*r);
    }
  }

  function hedge([x,y,z],size,spire=false) {
    // One painted crown per distant clump. Staggered groups read as
    // little woods against a field, without modelling the hidden lobes.
    if(z< -8 && !spire) {
      form('shrub',[x,y+.18*size,z],size,.62*size,.81*size,1.1,5);
      return;
    }
    if(spire) {
      form('spire',[x,y+.80*size,z],.364*size,1.12*size,.37*size,1.04,6);
      return;
    }
    form('shrub',[x,y+.26*size,z],size,.76*size,.87*size);
    form('shrub',[x-.53*size,y+.39*size,z+.27*size],.69*size,.54*size,.66*size,1.12,6);
    form('shrub',[x+.52*size,y+.11*size,z+.34*size],.62*size,.46*size,.58*size,.92,5);
  }

  function bridge() {
    const {x}=course(BRIDGE);
    const pos=(t,y,z)=>[x+ARCH_RADIUS*t,level+y,-BRIDGE+z];
    const lip=t=>DECK-DECK_DROP*t*t;
    // Staggered voussoirs, a separate sunlit coping and an unbroken,
    // shaded intrados. Fill the back face for a lean across the opening.
    const count=28;
    for(let j=0;j<count;j++) {
      const t=sin(PI*(j/count-.5)),u=sin(PI*((j+1)/count-.5));
      const pt=(s,top,z)=>pos(s,top?lip(s):archHeight(s),z);
      const block=pt((t+u)*.5,1,0);
      b.patch(STONE,block,.76,.34,.39,j*.24);
      const front=.154+.018*random();
      const a=pt(t,0,front),c=pt(u,0,front),d=pt(u,1,front),e=pt(t,1,front);
      b.quad(a,c,d,e,0xffe8bc,.79+.24*random());
      b.quad(pt(t,0,-.15),pt(u,0,-.15),pt(u,1,-.15),pt(t,1,-.15),0x807984);
      b.quad(pt(t,0,.174),pt(u,0,.174),pt(u,0,-.15),pt(t,0,-.15),0x565666);
      b.quad(pt(t,1,.174),pt(u,1,.174),pt(u,1,-.15),pt(t,1,-.15),0xffe9b3,1.22);
      b.paper=INK;
      b.line(0x656052,a,e,.005,.003,4);
      b.line(0xf7cf8f,e,d,.019,.019,5);
      b.line(0x69723e,pt(t,1,-.125),pt(u,1,-.125),.029,.029,4);
    }
    for(const side of [-1,1]) {
      const foot=pos(1.09*side,.18,0);
      b.patch(STONE,foot,.22,.37,.31,side);
      // Slightly battered masonry foot. Embed its toe below water
      // and the last course in the turf on either side of the deck.
      for(let i=0;i<5;i++) {
        const c=pos(side*(1.13-.009*i),.009+.106*i,0);
        b.box([0x59665d,0x8e9084,0xaca89b,0xb6b4a1,0xccc1a9][i],
          ...c,.395-.018*i,.108,.51-.016*i);
      }
      for(let j=0;j<5;j++) {
        const t=side*(.48+.133*j);
        hedge(pos(t,lip(t)+.006,.16),.062+.044*random());
      }
    }
    b.paper=INK;
    for(let i=0;i<65;i++) {
      const t=(i%2?1:-1)*(.54+.58*random());
      const p=pos(t,lip(t)+.04+.061*random(),.232+.038*random());
      const [x,y,z]=p;
      b.tri([x-.019,y,z],[x+.019,y,z],[x,y+.034,z+.011],
        i%5===0?0xffdf82:i%3?0x989aef:0xffe4f7);
    }
    shadows.push({x:x+.05,z:-BRIDGE-.08,rx:1.68,rz:.72,dark:.78});
  }
  return {ledge,hedge,bridge,shadows};
}
