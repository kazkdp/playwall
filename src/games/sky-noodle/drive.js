import { Vector3 } from '@iwsdk/core';
import { clamp, damp, ease } from './flight.js';
import { fitRoad } from './road.js';
import { protect } from './room.js';

// Metres and seconds. Gain applies outside the radial quiet zone.
const quiet=.02, gain=2, reach=.45, response=8, speed=.5;
const push=.25, maxBoost=.8, fade=1, help=.30, horizon=.42;

export function drive(width,height,glass=0){
  const eye=new Vector3(0,.22,glass+1.6),launch=eye.clone();
  let road=fitRoad(width,height,glass,launch);
  const pos=road.sample(0,new Vector3()),vel=new Vector3(),prev=new Vector3();
  const rest=new Vector3(),steer=new Vector3(),command=new Vector3(),gap=new Vector3();
  const gates=road.gates.slice(),events=[];
  const s={
    mode:'idle',time:0,pace:1,visible:3,hand:null,palm:new Vector3(),controller:false,
    pos,vel,eye,launch,scale:1,ceiling:eye.z-.31,gates,all:road.gates,hoop:gates[0],
    road,u:0,boost:0,streak:0,count:0,lap:0,events,portal:{point:new Vector3(),direction:0,time:-1},
    rush:{active:false,axis:new Vector3(0,0,-1),speed:0,pose:0,elapsed:0,energy:0,scroll:0,burst:0},
    struck:null,approach:0,flash:0,bolt:1,unroll:1,pop:0,arrival:0,snap:0,sky:0,growth:0,
    tilt:0,opening:0,blink:0,joy:0,flourish:0,wave:0,sneeze:0,paddle:0,still:1,search:0,
    ink:0,lost:0,hint:0,wind:0,royal:0,celebration:0,press:0,
  };
  const point=h=>h.hand?h.shape?.palm:h;
  function raised(h){
    const p=point(h);
    return p && Number.isFinite(p.x+p.y+p.z) && p.y>eye.y-(h.id===s.hand ? .68 : .58);
  }
  const correction=new Vector3(),motion=new Vector3();
  function place(u){
    const size=road.size(u);
    road.sample(u,pos).addScaledVector(steer,size);
    const q=s.hoop;
    gap.subVectors(q.offset,steer);
    const miss=gap.length()/.22;
    const closing=gap.dot(motion);
    const eta=((q.u-u+1)%1)*road.length/(speed*Math.sqrt(size)*(1+s.boost));
    s.approach=ease(1-eta/horizon)*ease((1.42-miss)/.5);
    if(closing>0 && command.lengthSq()>0 && miss<1.43)
      correction.copy(gap).multiplyScalar(help*ease(1-eta/horizon)*ease(closing/.012)*ease((1.43-miss)/.12));
    pos.addScaledVector(correction,size);
    protect(pos,eye);
  }
  function score(q){
    const miss=pos.distanceTo(q.center)/q.radius;
    if(miss<=1){
      q.contact.copy(pos); q.exit.subVectors(pos,prev).normalize();
      q.stream=q.exit.dot(q.normal)>0?1:-1;
      q.precision=1-ease((miss-.24)/.68);
      q.hit=s.time; s.struck=q; s.streak++; s.count++;
      s.flash=1; s.boost=Math.min(maxBoost,s.boost+push);
      events.push('ring');
    }else s.streak=0;
    gates.push(gates.shift()); s.hoop=gates[0]; s.approach=0;
  }
  let preview=false;
  function step(dt,hands=[],eyePosition=eye,area){
    dt=clamp(dt,0,.05);
    eye.copy(eyePosition);
    events.length=0; s.time+=dt; prev.copy(pos);
    let h=hands.find(h=>h.id===s.hand && raised(h));
    if(!h){
      for(const source of hands){
        if(!raised(source))continue;
        if(!h || point(source).y>point(h).y)h=source;
      }
    }
    s.boost*=Math.exp(-fade*dt);
    s.flash=Math.max(0,s.flash-3*dt);
    if(s.mode==='idle' && (h || !preview)){
      preview=true;
      road=s.road=fitRoad(width,height,glass,launch.copy(eye),area);
      s.all=road.gates; gates.splice(0,gates.length,...s.all); s.hoop=gates[0];
      road.sample(0,prev);
      pos.copy(prev);
    }
    if(h){
      motion.subVectors(point(h),s.palm).multiplyScalar(dt?1/dt:0);
      motion.z=0;
      s.palm.copy(point(h));
      if(h.id!==s.hand || s.controller!==(!h.hand)){
        rest.copy(s.palm);
        motion.setScalar(0);
      }
      correction.multiplyScalar(Math.exp(-18*dt));
      s.hand=h.id; s.controller=!h.hand; s.mode='flight'; s.lost=0;
      command.subVectors(s.palm,rest).z=0;
      const d=command.length();
      command.setLength(clamp((d-quiet)*gain,0,reach));
      steer.lerp(command,damp(response,dt));
      const du=dt*speed*Math.sqrt(road.size(s.u))*(1+s.boost)/road.length;
      const delta=(s.hoop.u-s.u+1)%1;
      // Sample the crossing exactly, even on a long frame. Keep the
      // correction through contact so the head does not snap back.
      if(delta<=du){
        place(s.hoop.u);
        score(s.hoop);
      }
      s.u+=du;
      if(s.u>=1){s.u--; s.lap++;}
      place(s.u);
      if((prev.z>glass)!==(pos.z>glass)){
        const portal=s.portal;
        portal.point.lerpVectors(prev,pos,(glass-prev.z)/(pos.z-prev.z));
        portal.direction=pos.z>glass?1:-1; portal.time=s.time;
        events.push('portal');
        if(portal.direction>0){events.push('breakout');s.flash=1;}
      }
    }else{
      if(s.mode!=='idle')s.mode='hover';
      s.hand=null; s.lost+=dt; s.approach=0;
      protect(pos,eye);
    }
    vel.subVectors(pos,prev).multiplyScalar(dt?1/dt:0);
    s.ceiling=eye.z-.30;
    s.scale=Math.min(1,road.size(s.u)*1.15);
    s.still+=((h?0:1)-s.still)*damp(8,dt);
    s.opening=1-s.still; s.search=s.still;
    s.joy=s.flash; s.snap=s.struck?ease(1-(s.time-s.struck.hit)/.16):0;
    s.blink=Math.max(0,1-Math.abs(s.time%3-2)*13);
    s.paddle+=dt*(4+4*s.opening+6*s.boost);
    s.tilt+=(clamp(-.37*vel.x,-.69,.69)-s.tilt)*damp(7,dt);
    s.wind=s.opening*Math.min(1,.28+1.8*s.boost+.55*ease(1-(s.time-s.portal.time)*2)*Number(s.portal.direction>0));
    s.ink=.32+.58*s.wind+.1*s.flash;
    return s;
  }
  return {state:s,step};
}
