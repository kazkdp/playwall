import { Vector3 } from '@iwsdk/core';
import { cutout } from '../kit.js';
import { TAU,ease } from './flight.js';
import { side } from './courses.js';
import { passageTime } from './circuit.js';

const gold=0xffbe42, cream=0xfff9cc, ice=0x82fffa;
const p=new Vector3(), along=new Vector3();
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
    hand.visible=!s.run?.ended && (s.teach || (!s.hand && s.lost>.51)) && s.eye.z>.46 && !s.rush.active;
    if(!hand.visible)return;
    const u=(s.time*.52)%1;
    hand.material.opacity=.88*(s.teach?1:ease((s.lost-.51)*2))*ease(u*6)*ease((1-u)*6);
    hand.position.set(.039*s.scale,(-.113+.064*ease(u))*s.scale,Math.min(s.eye.z-.35,.212-.15*ease(u)));
    hand.rotation.z=.19;
    hand.scale.setScalar(s.scale);
  };
}

// Two small glints meet on the part of the lip leading to the next
// ring. Project its centre onto this plane from the player's viewpoint.
function gather(s,stamp) {
  const u=s.approach;
  if(u<.02 || (s.rush.active?s.rush.visible:s.visible)<2)return;
  const q=s.hoop, n=q.normal;
  const next=s.gates[1];
  right.crossVectors(vertical,n).normalize();
  up.crossVectors(n,right);
  along.subVectors(next.center,s.eye);
  const denominator=along.dot(n), distance=side(s.eye,q);
  if(Math.abs(denominator)>.001 && distance*denominator<0)
    along.multiplyScalar(-distance/denominator).add(s.eye).sub(q.center);
  else along.subVectors(next.center,q.center);
  const exit=Math.atan2(along.dot(up),along.dot(right));
  const face=distance>0?1:-1;
  for(let i=0;i<6;i++)for(let sign=-1;sign<=1;sign+=2) {
    const angle=exit+sign*(2.65*(1-ease(u*1.16))+.078*i);
    const size=q.radius*(i?.056:.105);
    p.copy(q.center).addScaledVector(n,q.radius*q.depth*face)
      .addScaledVector(right,1.022*q.radius*Math.cos(angle))
      .addScaledVector(up,1.022*q.radius*Math.sin(angle));
    stamp(p,size,size,angle,i?2:0,i?gold:cream,ease(u*3)*(1-i*.15));
  }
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

// Star seeds lie along the best line. They twinkle while the leg is next and
// shrink into Pip as he scoops them up.
function starlight(s,stamp) {
  const next=s.hoop.index;
  for(const q of s.seeds) {
    if(q.got || q.leg<next)continue;
    const far=q.leg-next, distance=q.p.distanceTo(s.eye);
    const fade=far===0?1:far===1?.72:.36;
    const caught=q.taken<0?1:Math.max(.2,1-q.taken*4);
    const beat=1+.16*Math.sin(s.time*5-q.slot*1.1);
    const size=Math.max(.018,.021*distance)*beat*caught;
    stamp(q.p,size*1.9,size*1.9,0,4,gold,.42*fade);
    stamp(q.p,size,size,s.time*1.3+q.slot,0,far?ice:cream,fade);
  }
}

export function lights(s,stamp) {
  const t=s.time;
  if(s.seeds)starlight(s,stamp);
  // A broken ripple peels off the glass in the direction of flight.
  // Use the existing spark batch and leave the centre open for Pip.
  const u=(t-s.portal.time)/.35;
  if(u>=0 && u<1){
    const r=s.scale*(.044+.165*u*(2-u));
    const direction=s.portal.direction;
    for(let i=0;i<20;i++){
      const a=TAU*i/20+direction*u*.33;
      p.copy(s.portal.point);
      p.x+=r*Math.cos(a); p.y+=r*Math.sin(a);
      p.z+=direction*s.scale*(.004+u*u*(.06+.025*Math.sin(3*a)));
      stamp(p,s.scale*(i%5?.021:.032),.004*s.scale,a+Math.PI/2,2,
        i%5?ice:cream,.85*(1-ease(u)));
    }
  }
  if(s.adjusting){
    // A pause sign replaces the filling recall circle while re-gripping.
    for(let sign=-1;sign<=1;sign+=2){
      p.copy(s.palm); p.y+=.098; p.x+=sign*.010;
      stamp(p,.010,.034,0,2,ice,.92);
    }
  }else if(s.hand && s.press>0){
    // A still hold fills the recall circle.
    for(let i=0;i<24;i++){
      const a=i*TAU/24;
      p.copy(s.palm); p.y+=.066+.037*Math.cos(a); p.x+=.037*Math.sin(a);
      const lit=i/24<s.press;
      stamp(p,lit?.009:.005,lit?.009:.005,t,0,lit?gold:ice,lit?1:.55);
    }
  }
  if(!s.run?.ended)gather(s,stamp);
  for(let i=0;i<s.all.length;i++)passage(s,s.all[i],stamp);
}
