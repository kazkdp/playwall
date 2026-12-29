import { Vector3, MathUtils } from 'three';
import { makeStage, advance, tickStage, sweepStage, WALL, STAR } from './formations.js';
import { aim, avoidHead, contactTime, intercept, palm, track, RADIUS, SUPER } from './physics.js';
import { chamber } from './chamber.js';

const {clamp,smoothstep}=MathUtils;
const ease=t=>smoothstep(t,0,1);
const needsHand=new Set(['incoming','recover','charge','ready','serve']);
export function makeRally(width,height,glassZ,fx,eye=1.35) {
  const s=makeStage(width,height,eye);
  const left=palm('left'), right=palm('right'), head=new Vector3(0,.16,eye);
  const b={
    p:new Vector3(0,0,-1.12),prev:new Vector3(),v:new Vector3(),
    r:RADIUS,charge:0,surge:0,power:0,spin:0,material:0,
  };
  const state={phase:'opening',time:0,clock:0,stage:s,orb:b,left,right,head,returns:0,
    wave:new Vector3(),duo:0,cooldown:0};
  const solver=chamber(s,b,fx);
  const start=new Vector3(),target=new Vector3(),gate=new Vector3(),shot=new Vector3();
  let selected=left,duration=0,pause='',lastSide=0,nextMiss=0,armed=true,second=null;
  let window=0,first=null,initial=0;
  function enter(phase) {
    state.phase=phase; state.time=0;
    start.copy(b.p);
  }
  function doorway(from,to) {
    gate.lerpVectors(from,to,-from.z/(to.z-from.z || 1));
    const inset=Math.min(b.r+.02,height*.41,width*.41);
    gate.x=clamp(gate.x,inset-width*.5,width*.5-inset);
    gate.y=clamp(gate.y,inset-height*.5,height*.5-inset);
    gate.z=0;
  }
  function approach(charged) {
    if(!selected.valid || (left.valid && right.valid))
      selected=left.valid && (!right.valid || lastSide>0)?left:right;
    intercept(target,state,selected,charged?SUPER:RADIUS);
    enter(charged?'charge':'incoming');
    doorway(start,target);
    duration=Math.max(.23,-start.z/(charged?2.68:3.75));
    fx.sound(charged?'charge':'serve',start.x,0,start.y,start.z);
  }
  function flyIn(dt) {
    const charged=state.phase==='charge', t=state.time;
    if(t<duration) {
      const f=t/duration;
      b.v.subVectors(gate,b.p).divideScalar(duration-t+dt);
      if(charged) {
        b.p.lerpVectors(start,gate,f);
        b.charge=ease(f);
        b.r=RADIUS+(Math.min(SUPER,height*.37,width*.37)-RADIUS)*ease((f-.36)/.64);
      } else solver.cut(dt);
    } else {
      const roomTime=Math.max(.43,target.z/(charged?.84:1.25));
      const f=Math.min(1,(t-duration)/roomTime);
      b.p.lerpVectors(gate,target,f*(1.45-.45*f));
      if(charged) {
        b.charge=1;
        b.r+=(SUPER-b.r)*Math.min(1,dt*9);
      }
      if(f===1) {
        enter(charged?'ready':'recover');
        nextMiss=.26;
      }
    }
    avoidHead(b,head);
    b.v.subVectors(b.p,b.prev).divideScalar(dt);
  }
  function hover(dt) {
    const ready=state.phase==='ready';
    if(!selected.valid) selected=left.valid?left:right;
    intercept(target,state,selected,b.r);
    if(ready) {
      target.y+=.014*Math.sin(state.time*4);
      b.r+=(SUPER-b.r)*Math.min(1,dt*9);
      b.charge=1;
    } else {
      if(state.time>nextMiss) { fx.sound('recover',b.p.x); nextMiss+=2.6; }
      const a=state.time*4.6;
      target.x+=.06*Math.sin(a);
      target.z-=.08*(1-Math.cos(a));
      target.y+=.035*Math.sin(a*2);
    }
    b.p.lerp(target,1-Math.exp(-dt*5));
    avoidHead(b,head);
    b.v.subVectors(b.p,b.prev).divideScalar(dt);
  }
  function pulse(h) {
    h.pulse=.19;
    h.contact.copy(b.p).sub(h.p).clampLength(0,.06).add(h.p);
  }
  function powerPair() {
    if(!armed || state.cooldown>0 || !second?.ready || !first.ready) return;
    pulse(second);
    armed=false; window=0;
    state.cooldown=5; state.duo=.56;
    b.power=1.45;
    b.v.setLength(5.65);
    fx.sound('duo',b.p.x,0,b.p.y,b.p.z);
  }
  function contact(a,z) {
    if(b.p.z<.005 || s.collected===3 && b.charge<.99) return;
    const l=contactTime(b,left,a,z),r=contactTime(b,right,a,z);
    if(!Number.isFinite(Math.min(l,r))) return;
    const h=l<=r?left:right, charged=b.charge>.99;
    pulse(h);
    lastSide=h===left?-1:1;
    state.returns++;
    b.surge=.25; b.material=0;
    b.power=charged?1:smoothstep(-h.v.z,.035,.39);
    b.spin=charged?0:clamp(h.v.x*2.8,-1.15,1.15);
    if(charged) shot.set(0,0,s.star.z);
    else {
      aim(shot,s,b,h,head);
      s.shots++; s.failed++;
      solver.reset();
    }
    doorway(b.p,shot);
    b.v.subVectors(shot,gate).normalize().multiplyScalar(4.54+b.power*.97);
    enter(charged?'launch':'return');
    initial=start.z;
    fx.sound(charged?'super':b.power>.48?'smash':'touch',b.p.x,0,b.p.y,b.p.z,b.power);
    if(!charged) {
      first=h; second=h===left?right:left; window=.082;
      if(Number.isFinite(Math.max(l,r))) powerPair();
    }
  }
  function arena(dt,a,z) {
    const launch=state.phase==='launch';
    if(state.phase==='return' || (launch && b.p.z>0)) {
      const f=Math.min(1,state.time*(launch?3.2+state.time*3:3.8)/Math.max(.001,initial));
      b.p.lerpVectors(start,gate,f);
      if(!launch && window>0) {
        window-=dt;
        if(contactTime(b,second,a,z)<Infinity) powerPair();
      }
      if(f===1 && !launch) enter('arena');
      return;
    }
    if(launch) {
      b.v.subVectors(shot,b.p).setLength(4.1+state.time*5.2);
      const remaining=b.p.distanceTo(shot)/b.v.length();
      solver.cut(Math.min(dt,remaining));
      for(const t of s.tiles) {
        if(t.alive && b.p.distanceToSquared(t)<.45) t.flash=.12;
      }
      if(remaining<=dt) {
        state.wave.copy(b.p);
        sweepStage(s,b.p);
        fx.sound('wave',0,0,0,b.p.z);
        enter('wave');
      }
    } else if(solver.run(dt,state.time)) approach(false);
  }
  function step(dt,a,z) {
    state.time+=dt; state.clock+=dt;
    state.duo=Math.max(0,state.duo-dt);
    state.cooldown=Math.max(0,state.cooldown-dt);
    if(left.ready && right.ready && left.p.distanceToSquared(right.p)>.108) armed=true;
    tickStage(s,dt,fx);
    b.prev.copy(b.p);
    b.surge=Math.max(0,b.surge-dt);
    if(s.collected===3 && !s.wave && !b.charge &&
      (state.phase==='arena'||state.phase==='incoming'||state.phase==='recover'||state.phase==='return')) {
      enter('gather');
      duration=Math.max(.39,start.distanceTo(target.set(0,0,STAR+.35))/4);
      doorway(start,target);
    }
    const t=state.time;
    switch(state.phase) {
      case 'opening':
        if(t>.12) {enter('assemble');fx.sound('assemble');}
        break;
      case 'assemble':
        if(t>.58) {enter('serve');fx.sound('ignite');}
        break;
      case 'serve':
        if(t>.19) approach(false);
        break;
      case 'incoming': case 'charge':
        flyIn(dt);
        if(state.phase!=='charge' || b.p.z>.04) contact(a,z);
        break;
      case 'ready': case 'recover':
        hover(dt); contact(a,z);
        break;
      case 'return': case 'arena': case 'launch': arena(dt,a,z); break;
      case 'gather': {
        const f=ease(t/duration);
        if(start.z>0 && f<.25) b.p.lerpVectors(start,gate,4*f);
        else b.p.lerpVectors(start.z>0?gate:start,target,start.z>0?(f-.25)/.75:f);
        b.v.subVectors(b.p,b.prev).divideScalar(dt);
        if(t>Math.max(duration,.58) && !s.pending) {
          enter('awaken'); fx.sound('unlock',0,0,0,STAR);
        }
        break;
      }
      case 'awaken':
        s.star.z=STAR+.53*ease(t/.73);
        b.p.z=s.star.z+.35;
        b.surge=.18*ease(t/.7);
        if(t>.76) approach(true);
        break;
      case 'wave':
        b.p.z=start.z-.63*ease(t/.57);
        b.charge=1-ease(t/.68); b.r=RADIUS+(SUPER-RADIUS)*b.charge;
        if(t>.83 && !s.remaining) {
          enter('celebrate'); fx.sound('collapse'); fx.sound('cheer');
        }
        break;
      case 'celebrate':
        b.p.lerpVectors(start,shot.set(0,0,-1.12),ease(t/.91));
        if(t>.96) {
          advance(s);
          b.v.setScalar(0); b.power=b.material=0;
          enter('opening'); fx.sound('power');
        }
        break;
    }
    avoidHead(b,head);
  }
  function update(delta,hands=[],stale=false) {
    if(!(delta>0) || state.phase==='disposed') return;
    const dt=Math.min(.055,delta);
    track(left,hands,dt,glassZ,stale || delta>.12);
    track(right,hands,dt,glassZ,stale || delta>.12);
    const tracked=left.ready || right.ready;
    if(!tracked && needsHand.has(state.phase)) {
      pause=state.phase; state.phase='waiting';
    }
    if(state.phase==='waiting') {
      avoidHead(b,head);
      if(!tracked) return;
      state.phase=pause;
      if(pause==='incoming' || pause==='charge') {
        if(b.p.z>=0) enter(pause==='charge'?'ready':'recover');
        else approach(pause==='charge');
      }
    }
    const n=Math.ceil(dt*144);
    for(let i=0;i<n;i++) step(dt/n,i/n,(i+1)/n);
  }
  return {state,update};
}
