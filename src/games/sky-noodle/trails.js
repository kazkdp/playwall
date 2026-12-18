import { Vector3 } from '@iwsdk/core';
import { cutout } from '../kit.js';
import { TAU,ease } from './flight.js';
import { passageTime } from './courses.js';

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

function passage(s,gate,stamp) {
  const age=s.time-gate.hit;
  if(age>passageTime)return;
  const u=age/passageTime, power=gate.precision;
  right.crossVectors(vertical,gate.normal).normalize();
  up.crossVectors(gate.normal,right);
  along.copy(gate.normal).multiplyScalar(gate.stream);
  // A brief light clings to the actual intersection, including edge hits.
  const radius=gate.radius*(.49+.57*ease(u*3));
  stamp(gate.contact,radius,radius,0,4,gold,(.48+.21*power)*(1-ease(u*2.5)));
  // Launch short trails from the seams. Each has real depth, so the
  // head of the trail overtakes the lip in the direction Pip exited.
  for(let i=0;i<8;i++){
    const angle=TAU*(i+.5)/8, x=Math.cos(angle), y=Math.sin(angle);
    const speed=i%2?1.28:1.85;
    for(let j=0;j<5;j++) {
      const f=u-.031*j;
      if(f<0)break;
      const r=gate.radius*(.98+.44*f);
      p.copy(gate.center).addScaledVector(right,r*x).addScaledVector(up,r*y)
        .addScaledVector(along,gate.radius*(f*speed-.09));
      const w=gate.radius*(.061+.029*power)*(1-.14*j);
      stamp(p,w,w,angle,j?2:0,j?gold:cream,(1-ease(u))*(1-.19*j));
    }
  }
}

export function lights(s,stamp) {
  const t=s.time;
  // Answer the crossing with a short echo at the steering hand.
  if(s.hand && s.struck) {
    const age=(t-s.struck.hit)/.39;
    if(age<1) {
      q.copy(s.palm); q.y+=.022; q.z=Math.min(q.z,s.ceiling+.016);
      const w=.017+.027*Math.sin(age*Math.PI);
      const strength=(1-ease(age))*(.65+.32*s.struck.precision);
      stamp(q,w,w,0,4,gold,.54*strength);
      stamp(q,w*.8,w*.8,age,0,cream,strength);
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
  for(const gate of s.gates)passage(s,gate,stamp);
}
