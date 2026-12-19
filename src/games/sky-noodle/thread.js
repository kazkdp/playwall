import { Vector3 } from '@iwsdk/core';
import { clamp, damp, ease } from './flight.js';

// Illuminate separated points between the active palm and the head.
// Only brightness travels. Nothing leads Pip or points to a ring.
export function handLights() {
  const last=new Vector3(), point=new Vector3(), a=new Vector3(), b=new Vector3();
  const pulses=new Vector3();
  let owner=null, controller=false, motion=0, connected=0;
  return (s,dt,stamp)=>{
    if(s.runState==='finish' || !s.hand || s.recalling || s.adjusting || s.press>0) {
      owner=null;
      return;
    }
    const {palm,pos,eye}=s;
    if(owner!==s.hand || controller!==s.controller) {
      owner=s.hand; controller=s.controller;
      last.copy(palm);
      connected=motion=0;
      pulses.setScalar(-2);
    }
    const speed=dt>0?palm.distanceTo(last)/dt:0;
    last.copy(palm);
    const moving=ease((speed-.008)/.16);
    motion+=(moving-motion)*damp(moving>motion?13:3.6,dt);
    connected+=dt;
    const light=ease(connected/.16)*Math.max(motion,1-ease((connected-.4)/.75));
    // A ring sends a brighter pulse back to the palm. Preserve quick pairs.
    pulses.addScalar(-dt/.32).clampScalar(-2,1);
    if(s.events.includes('ring'))pulses.set(1,pulses.x,pulses.y);
    if(light<.01 && pulses.x<-.15)return;

    // Space dots in the viewer's field of view. Leave a gap at both
    // ends and fade away when looking straight down the connection.
    const near=a.subVectors(palm,eye).length(), far=b.subVectors(pos,eye).length();
    if(near<.245 || far<.245)return;
    const span=a.normalize().distanceTo(b.normalize());
    const visible=ease((span-.045)/.08)*(1-ease((span-1.3)/.38));
    if(!visible)return;
    const steps=clamp(Math.round(span/.038),3,16);
    const phase=(connected%1.45)/.95;
    for(let i=1;i<steps;i++) {
      const u=i/steps;
      const f=u*near/((1-u)*far+u*near);
      point.lerpVectors(palm,pos,f);
      const distance=point.distanceTo(eye);
      const gap=Math.min(Math.abs(u-pulses.x),Math.abs(u-pulses.y),Math.abs(u-pulses.z));
      const echo=1-ease(gap/.18), flow=1-ease(Math.abs(u-phase)/.22);
      const w=distance*(.011+.003*flow+.005*echo);
      const alpha=visible*ease((distance-.245)/.08)*(light*(.62+.28*flow)+.9*echo);
      stamp(point,w,w,0,2,echo>.45?0xfff6bd:0xffc451,alpha);
    }
  };
}
