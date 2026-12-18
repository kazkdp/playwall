import { Vector3 } from '@iwsdk/core';
import { cutout } from '../kit.js';
import { TAU,ease } from './flight.js';
import { side } from './courses.js';

const gold=0xffbe42, cream=0xfff9cc, ice=0x82fffa;
const p=new Vector3(), q=new Vector3(), along=new Vector3();
const right=new Vector3(), up=new Vector3(), vertical=new Vector3(0,1,0);

// An open-hand silhouette only appears while waiting for tracking.
// Its small forward sweep previews the first flight through the glass.
export function invitation(parent) {
  const hand=cutout(.115,.128,(g,w,h)=>{
    g.scale(w/110,h/130); g.lineCap='round'; g.lineJoin='round';
    const palm=new Path2D('M40 118 Q22 105 8 72 C3 57 14 53 22 66 L31 77 L24 30 Q25 16 37 26 L44 55 L44 13 Q49 3 57 12 L59 51 L66 20 Q75 11 80 23 L76 58 L87 39 Q97 35 99 47 L90 87 Q86 106 74 117 Z');
    g.fillStyle='rgba(48,43,94,.85)'; g.fill(palm);
    g.lineWidth=4; g.strokeStyle='#fff9d4'; g.stroke(palm);
    g.fillStyle='#ffdc55';
    g.fill(new Path2D('M59 64 Q63 78 77 80 Q63 83 59 98 Q55 83 42 80 Q56 78 59 64'));
  });
  hand.renderOrder=7; parent.add(hand);
  return s=>{
    hand.visible=!s.hand && s.lost>.51 && s.eye.z>.46;
    if(!hand.visible)return;
    const u=(s.time*.52)%1;
    hand.material.opacity=.88*ease((s.lost-.51)*2)*ease(u*6)*ease((1-u)*6);
    hand.position.set(.039*s.scale,(-.113+.064*ease(u))*s.scale,Math.min(s.eye.z-.35,.212-.15*ease(u)));
    hand.rotation.z=.19;
    hand.scale.setScalar(s.scale);
  };
}

function guide(s,stamp) {
  const gate=s.hoop,t=s.time,r=gate.radius;
  // In free flight leave the player just a small steering light.
  // Inside the circuit the threads and depth cues take over.
  if(s.recalling || (s.pilot.z>0 && s.pilot.distanceToSquared(gate.pilot)>1.44**2))return;
  const dir=side(s.pos,gate)>0?-1:1;
  along.copy(gate.normal).multiplyScalar(dir);
  right.crossVectors(vertical,along).normalize();
  up.crossVectors(along,right);
  // A moving constellation actually travels through the bore. Viewed
  // end-on it shrinks or expands, giving the same cue in either direction.
  const pulse=(t*.76)%1;
  for(let i=0;i<19;i++) {
    const f=(pulse+i/19)%1;
    const glow=ease(1-i/19);
    p.lerpVectors(s.pos,gate.center,f);
    p.addScaledVector(along,-.27*r*Math.sin(f*Math.PI));
    const size=(.034+.048*glow+.024*s.hint)*r;
    stamp(p,size,size,t,0,cream,(.51+.49*glow)*ease(f*8));
  }
  for(let j=0;j<3;j++){
    const u=(pulse+j/3)%1;
    const intensity=Math.sin(u*Math.PI)*(.49+.49*s.hint);
    q.copy(gate.center).addScaledVector(along,(u-.44)*r*2.17);
    for(let i=0;i<10;i++) {
      const a=TAU*i/10+t*.61;
      const w=(.19+.54*Math.abs(2*u-1))*r;
      p.copy(q).addScaledVector(right,Math.cos(a)*w).addScaledVector(up,Math.sin(a)*w);
      stamp(p,.065*r,.065*r,t,0,gold,intensity);
    }
  }
  // The leading light traces the way to the next ring beyond the gate.
  const next=s.gates[(gate.index+(s.direction || (gate.index===0?1:-1))+s.gates.length)%s.gates.length];
  for(let i=0;i<22;i++){
    const f=(i/22+t*.31)%1;
    p.lerpVectors(gate.center,next.center,f);
    p.addScaledVector(along,r*.53*Math.sin(f*Math.PI));
    const k=r*(.017+.035*ease(1-(1+pulse-f)%1*4));
    stamp(p,k,k,t,0,ice,.63);
  }
}

export function lights(s,stamp) {
  const t=s.time;
  if(s.hand && s.link>.004) {
    q.copy(s.palm); q.y+=.022; q.z=Math.min(q.z,s.ceiling+.016);
    stamp(q,.036,.036,t,4,gold,.56*s.link);
    stamp(q,.012,.012,t,0,cream,s.link);
    for(let i=0;i<25;i++) {
      const u=(i/25+t*.66)%1;
      p.lerpVectors(q,s.pos,u);
      p.y+=.028*Math.sin(Math.PI*u);
      const w=.002+.006*u;
      stamp(p,w,w,t,0,gold,s.link*.84);
    }
  }
  // Answer the crossing with a short echo at the steering hand.
  if(s.hand && s.struck) {
    const age=(t-s.struck.hit)/.39;
    if(age<1) {
      q.copy(s.palm); q.y+=.022; q.z=Math.min(q.z,s.ceiling+.016);
      const w=.018+.046*(1-(1-age)**2);
      stamp(q,w,w,0,5,cream,(1-ease(age))*(.65+.32*s.struck.precision));
    }
  }
  if(s.hand && s.press>0){
    // Fill the circle as the player holds for recall. A short hold
    // simply lets them shift the steering hand to a comfortable spot.
    for(let i=0;i<24;i++){
      const a=i*TAU/24;
      p.copy(s.palm); p.y+=.066+.037*Math.cos(a); p.x+=.037*Math.sin(a);
      const lit=i/24<s.press;
      stamp(p,lit?.009:.005,lit?.009:.005,t,0,lit?gold:ice,lit?1:.55);
    }
  }
  if(s.hand && s.press===0){
    // A small leading star shows the actual destination. Two beads
    // between the eyes and the star make a depth reversal readable.
    const lag=s.aim.distanceTo(s.pos), k=ease((lag-.018)/.064);
    if(k>0){
      const w=.022*s.size;
      stamp(s.aim,w*1.75,w*1.75,t,4,ice,k*.44);
      stamp(s.aim,w,w,-t,0,cream,k);
      for(let i=1;i<=2;i++){
        p.lerpVectors(s.pos,s.aim,i/3);
        stamp(p,w*.37,w*.37,t,0,ice,k*.7);
      }
    }
  }
  guide(s,stamp);
  for(const gate of s.gates) {
    const age=t-gate.hit;
    if(age>.74)continue;
    const k=1-ease(age/.74);
    right.crossVectors(vertical,gate.normal).normalize();
    up.crossVectors(gate.normal,right);
    for(let i=0;i<36;i++){
      const a=i*TAU/36+t*.52,r=gate.radius*(1.03+.77*(1-k));
      p.copy(gate.center).addScaledVector(right,r*Math.cos(a)).addScaledVector(up,r*Math.sin(a));
      stamp(p,.089*r,.089*r,a,0,i%2?cream:ice,k);
    }
  }
}
