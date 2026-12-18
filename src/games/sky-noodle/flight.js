import { Vector3 } from '@iwsdk/core';
import { airspace, passes, side, start } from './courses.js';
import { pilotInput, steering, assistance } from './steering.js';

export const TAU=2*Math.PI;
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const ease=v=>{ v=clamp(v,0,1); return v*v*(3-2*v); };
export const damp=(rate,dt)=>1-Math.exp(-rate*dt);
let visits=0;
export function nextVisit(){ return visits++%4; }

export function createFlight(width,height,random=Math.random,visit=0,glass=-.018) {
  const space=airspace(width,height,glass), {gates,scale}=space;
  const input=pilotInput(), steer=steering(start,width), help=assistance();
  const eye=new Vector3(), prev=new Vector3(), delta=new Vector3();
  const pos=space.toWorld(start,new Vector3()), vel=new Vector3();
  const events=[];
  const s={
    mode:'idle',time:0,phase:0, hand:null, palm:new Vector3(), pilot:steer.cursor,
    pos,vel,scale,ceiling:.4, gates,hoop:gates[0],direction:0,count:0,lap:0,
    events,struck:null,alignment:0,flash:0,sky:visit%4,growth:0,size:.84,tilt:0,opening:0,blink:0,
    joy:0,wave:0,sneeze:0,paddle:0,still:1,search:0,ink:0,
    lost:0,hint:0,link:0,wind:0,royal:0,celebration:0,variation:0,
  };
  let flying=false, waiting=0, roll=0, wake=0, nextBlink=1.63;
  let nudge=false, quiet=0, sneezeAt=Infinity, lastSide=0, acceptedAt=0;

  function pass(q) {
    if(!s.direction) s.direction=q.index===0?1:-1;
    // Reward head placement at the actual plane intersection. Every
    // clean crossing counts, with a richer response near the centre.
    const miss=q.contact.distanceTo(q.center)/q.radius;
    q.precision=1-ease((miss-.24)/.68);
    q.hit=s.time;
    s.struck=q;
    s.flash=1;
    events.push('ring');
    s.count++;
    if(s.count===gates.length) {
      s.count=0; s.lap++;
      s.celebration=1; sneezeAt=s.time+.52;
      s.sky=(s.sky+1)%4;
      s.variation=random()<.19?1+(s.lap%3):0;
      events.push('lap');
    }
    s.hoop=gates[(q.index+s.direction+gates.length)%gates.length];
    lastSide=0; waiting=0; nudge=false;
  }

  function fly(dt,control) {
    if(control.reset) {
      space.toWorld(steer.cursor,pos);
      steer.reset(control.palm);
      vel.setScalar(0); lastSide=0; acceptedAt=s.time;
      return;
    }
    prev.copy(pos);
    space.toWorld(steer.move(control.palm,dt),pos);
    // At launch either end of the circuit is open. Push into the sky
    // or pull into the room. The first clean pass sets the lap direction.
    if(!s.direction) {
      const a=gates[0],b=gates.at(-1);
      s.hoop=pos.z>glass+.028?b:a;
    }
    help(prev,pos,s.hoop,space,steer);
    delta.subVectors(pos,prev);
    vel.lerp(delta.multiplyScalar(1/dt),damp(19,dt));
    const q=s.hoop, d=side(pos,q);
    if(passes(prev,pos,q,q.contact)) pass(q);
    else {
      if(Math.sign(d)!==Math.sign(lastSide) && lastSide && Math.abs(d)>.001) waiting=Math.max(waiting,2.2);
      if(d) lastSide=d;
      waiting+=dt;
    }
  }

  function expression(dt,control) {
    const speed=vel.length(), t=s.time;
    const gate=s.hoop, d=side(pos,gate);
    const offset=Math.sqrt(Math.max(0,pos.distanceToSquared(gate.center)-d*d));
    const centred=1-ease((offset/gate.radius-.33)/.78);
    const proximity=1-ease(Math.abs(d)/(gate.radius*1.8));
    s.alignment=control?centred*proximity:0;
    quiet=speed>.069?0:quiet+dt;
    s.still+=(ease((quiet-.04)/.43)-s.still)*damp(10,dt);
    s.search=flying && !control?ease((s.lost-.27)*2):0;
    s.wave=flying?ease((t-wake)*4)*ease((1.16-t+wake)*3):.35*(1+Math.sin(4*t));
    s.hint=ease((waiting-.82)/1.53);
    if(waiting>4.1 && !nudge){ events.push('question'); nudge=true; }
    s.link=control?Math.max(ease((acceptedAt+2.2-t)*1.4),s.hint*.35):0;
    s.opening=flying?ease((t-wake)*2.4):0;
    s.joy=Math.max(s.flash,.61*s.celebration,s.wave*.47);
    if(t>nextBlink+.18)nextBlink=t+1.72+random()*2.82;
    s.blink=Math.max(ease(s.sneeze*2),Math.sin(Math.PI*clamp((t-nextBlink)/.16,0,1)));
    s.paddle+=dt*(4.36+Math.min(7,speed*4.35)+s.joy*3.14);
    roll+=((control?.roll??0)-roll)*damp(8,dt);
    const bank=clamp(-.37*vel.x+roll*.46,-.69,.69);
    s.tilt+=(bank+.125*s.still*Math.sin(t*2.68)-s.tilt)*damp(7,dt);
    s.wind+=(clamp(speed/1.23,0,1)-s.wind)*damp(7,dt);
    s.ink=.32+.58*s.wind+.10*s.flash;
    s.growth+=((s.count+.9*s.celebration*6)-s.growth)*damp(3.15,dt);
    s.royal=Math.max(.67*s.celebration,.09*s.growth);
    const distance=eye.z-pos.z;
    s.size+=(clamp(.55+.36*distance,.66,1.32)+s.growth*.011-s.size)*damp(10,dt);
  }

  function step(deltaTime,hands=[],touches=[],eyeZ=.8,eyeX=0,eyeY=.22) {
    const dt=Number.isFinite(deltaTime)?clamp(deltaTime,0,.05):0;
    events.length=0;
    if(!dt)return s;
    const valid=Number.isFinite(eyeZ+eyeX+eyeY);
    if(valid)eye.set(eyeX,eyeY,eyeZ);
    s.time+=dt; s.phase+=dt;
    s.flash=Math.max(0,s.flash-dt*2.15);
    s.sneeze=Math.max(0,s.sneeze-dt*2.44);
    s.celebration=Math.max(0,s.celebration-dt*.35);
    if(s.time>=sneezeAt){ s.sneeze=1; sneezeAt=Infinity; events.push('sneeze'); }
    s.ceiling=eye.z-.35;
    const control=input(valid && eye.z>.46?hands:[],eye,dt);
    s.hand=control?.id??null;
    s.lost=control?0:s.lost+dt;
    if(control) s.palm.copy(control.palm);
    const mode=control?'flight':flying?'hover':'idle';
    if(s.mode!==mode){ s.mode=mode; s.phase=0; }
    if(!flying){
      space.place(eye.x,eye.y,eye.z);
      space.toWorld(start,pos);
      if(control){
        flying=true; wake=s.time;
        events.push('hello');
      }
    }
    // If the viewer leans into the course, shorten just the room end.
    // Reprojection and hand reacquisition must never count as a pass.
    const changed=space.fit(eye.z);
    if(changed) {
      space.toWorld(steer.cursor,pos);
      if(control)control.reset=true;
    }
    if(control) fly(dt,control);
    else vel.setScalar(0);
    pos.z=Math.min(pos.z,s.ceiling);
    expression(dt,control);
    return s;
  }
  return {state:s,step};
}
