import { Shape, Path, ShapeGeometry } from '@iwsdk/core';
import { rounded, ring, lathe, disc, loft, tau } from './toys.js';
import { yellow, butter, honey, orange, rust, seal, navy, slate, aqua, ivory } from './helmet.js';

// A diving harness wraps around the sides of the ribcage. The double-lobed
// casting rolls in to two open bores. Nothing spans the front of either driver.
export function backpack(kit,body){
  const {joint,add}=kit;
  const pack=joint(body,'stereo',0,45,-42);
  pack.rotation.set(-.13,Math.PI,0,'YXZ');
  const drivers=[],meters=[];
  add(pack,rounded(165,86,46,23,3),honey,0,0,5);
  add(pack,rounded(170,90,36,18,2),navy,0,0,13,.24);
  const perimeter=(r,c,s)=>{
    const x=(49+r)*c;
    const y=Math.abs(x)>49 ? Math.sqrt(Math.max(0,r*r-(Math.abs(x)-49)**2))
      : r-6*Math.cos(x*Math.PI/98)**2;
    return [x,Math.sign(s)*y];
  };
  // Equal angular sampling around a capsule would under-sample the waists.
  const hull=rows=>loft(rows,([r,z],c,s)=>[...perimeter(r,c,s),z],72);
  add(pack,hull([[33,3],[42,7],[49,17],[52,27],[52,36]]),yellow);
  add(pack,hull([[52,36],[51,37],[51,39],[52,40]]),honey);
  add(pack,hull([[52,40],[52,54],[51,60],[48,65],[45,67]]),yellow);
  const baffle=new Shape();
  for(let i=0;i<72;i++){
    const a=i*tau/72;
    baffle[i?'lineTo':'moveTo'](...perimeter(45,Math.cos(a),Math.sin(a)));
  }
  baffle.closePath();
  for(const s of [-1,1]){
    const x=s*49;
    const hole=new Path();hole.absarc(x,0,40,0,tau,true);baffle.holes.push(hole);
    const rim=(profile,color,gloss=.45)=>add(pack,lathe(profile,36).rotateX(Math.PI/2),color,x,0,0,gloss);
    rim([[39,52],[43,65],[43,68],[42,70],[40,71],[37,70],[36,67],[36,56]],honey);
    add(pack,ring(40,2.7,36),butter,x,0,69);
    rim([[38,64],[38,69],[36,71],[32,70],[30,66],[30,50]],seal,.25);
    // Two light pipes with separate low/mid responses. A dark bed keeps
    // the ice-blue highlights readable in sunlight.
    add(pack,ring(34.5,2.75,40),0x083b54,x,0,70,.28);
    add(pack,ring(34.5,2.35,40),0x11cbd7,x,0,71,.13,s<0?-2:-3);
    for(let j=0;j<16;j++){
      const a=j*tau/16;
      add(pack,rounded(1.35,4.5,1.4,.6),navy,x+34.5*Math.cos(a),34.5*Math.sin(a),73,.2,0,0,a+Math.PI/2);
    }
    rim([[33,68],[32,70],[30,71],[28,70],[26,66],[25,61],[24,52]],navy,.19);
    add(pack,ring(28,1,36),slate,x,0,68);
    // Rigid piston in a fixed rubber roll. 7.5 mm travel, recessed even at peak.
    const cone=joint(pack,'woofer',x,0,0);
    drivers.push(cone);
    add(cone,lathe([[27,64],[25,64],[21,59],[15,55],[9,53],[0,53]],36)
      .rotateX(Math.PI/2),0x38486b,0,0,0,.42);
    add(cone,ring(18.5,.72,32),slate,0,0,57.5,.26);
    add(cone,ring(13,1.6),seal,0,0,56,.22);
    add(cone,lathe([[12,54],[12,57],[10,60],[6,62],[0,63]],24)
      .rotateX(Math.PI/2),orange);
    add(cone,disc(4,1.2,16),butter,0,0,63);
    for(let i=0;i<4;i++){
      const a=tau*(i+.5)/4;
      add(pack,disc(1.75,2,10),rust,x+40*Math.cos(a),40*Math.sin(a),71.2);
    }
    add(pack,rounded(10,26,17,4),rust,s*99,0,37);
    add(pack,rounded(10,23,16,4),orange,s*101,0,37);
    for(let j=-1;j<=1;j++)add(pack,rounded(3,2,12,1),ivory,s*105,j*5,37);
  }
  add(pack,new ShapeGeometry(baffle,18),yellow,0,0,67);
  add(pack,rounded(53,16,20,7,2),honey,0,43,42);
  add(pack,rounded(44,11,15,5),orange,0,49,42);
  add(pack,rounded(37,18,5,2.4),seal,0,28,68);
  for(let i=-2;i<=2;i++){
    const bar=joint(pack,'spectrum',i*5.7,21,71);
    meters.push(bar);
    add(bar,rounded(3.8,14,2.5,1),i===0?butter:aqua,0,7,0,.17,.62);
  }
  for(let i=-1;i<=1;i++)
    add(pack,rounded(25-6*i,2.5,2.5,1),honey,0,-28+i*5,67);
  return {drivers,meters};
}
