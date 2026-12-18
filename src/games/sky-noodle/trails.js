import { Vector3 } from '@iwsdk/core';
import { cutout } from '../kit.js';
import { TAU,ease } from './flight.js';
import { side, relayTime, passageTime } from './courses.js';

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

// Two control points along the normals keep the light moving through
// each opening even when the next turn is across the player's room.
function path(start,end,dir,u) {
  const v=1-u;
  p.lerpVectors(start.center,end.center,u*u*(3-2*u));
  p.addScaledVector(start.normal,3*u*v*v*dir*start.radius);
  p.addScaledVector(end.normal,-3*v*u*u*dir*end.radius);
}

function guide(s,stamp) {
  const gate=s.hoop,t=s.time;
  if(s.recalling || (s.pilot.z>0 && s.pilot.distanceToSquared(gate.pilot)>1.44**2))return;
  const dir=s.direction || (gate.index===0?1:-1);
  const next=s.gates[(gate.index+dir+s.gates.length)%s.gates.length];
  // A few travelling beads pick out the bend beyond the gold rim.
  for(let i=0;i<9;i++){
    const u=(i+t*2.4)%9/9;
    path(gate,next,dir,u);
    const w=.031*(gate.radius*(1-u)+next.radius*u);
    stamp(p,w,w,t,2,ice,.74*Math.sin(u*Math.PI));
  }
  // After a pause or miss, show the way back through the current face.
  if(s.hint>0 && s.hand) {
    const face=side(s.pos,gate)>0?1:-1;
    for(let i=0;i<9;i++) {
      const u=(i+t*6)%9/9;
      p.lerpVectors(s.pos,gate.center,u);
      p.addScaledVector(gate.normal,face*.32*gate.radius*Math.sin(u*Math.PI));
      const w=.034*gate.radius;
      stamp(p,w,w,t,0,gold,s.hint*(1-s.alignment)*Math.sin(u*Math.PI));
    }
  }
}

function passage(s,gate,stamp) {
  const age=s.time-gate.hit;
  if(age>passageTime)return;
  const u=age/passageTime, power=gate.precision;
  right.crossVectors(vertical,gate.normal).normalize();
  up.crossVectors(gate.normal,right);
  along.copy(gate.normal).multiplyScalar(gate.stream);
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
  const next=s.gates[(gate.index+s.direction+s.gates.length)%s.gates.length];
  q.subVectors(gate.contact,gate.center);
  for(let i=0;i<10;i++) {
    const f=age/relayTime-i*.026;
    if(f<0 || f>=1)continue;
    path(gate,next,s.direction,f);
    p.addScaledVector(q,1-f);
    const w=(gate.radius*(1-f)+next.radius*f)*(.115-.009*i);
    stamp(p,w,w,0,i?2:0,i?gold:cream,(1-.091*i)*(1-ease((f-.88)/.12)));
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
  if(s.hand && s.press===0){
    // A small leading star shows the actual destination. Two beads
    // between the eyes and the star make a depth reversal readable.
    const lag=s.aim.distanceTo(s.pos), k=ease((lag-.018)/.064);
    if(k>0){
      const w=.022*s.scale;
      stamp(s.aim,w*1.75,w*1.75,t,4,ice,k*.44);
      stamp(s.aim,w,w,-t,0,cream,k);
      for(let i=1;i<=2;i++){
        p.lerpVectors(s.pos,s.aim,i/3);
        stamp(p,w*.37,w*.37,t,0,ice,k*.7);
      }
    }
  }
  guide(s,stamp);
  for(const gate of s.gates)passage(s,gate,stamp);
}
