import { Vector3, MathUtils } from 'three';
import { makeStage, advance, tickStage } from './formations.js';
import { BUBBLE, aim, avoidHead, contactTime, intercept, palm, track, RADIUS } from './physics.js';
import { impact, bankDistance } from './chamber.js';

const {clamp,smoothstep}=MathUtils;
export const SPEED=2.45;

export function makeRally(width,height,glassZ,fx,eye=1.35) {
  const s=makeStage(width,height);
  const left=palm('left'),right=palm('right'),head=new Vector3(0,.16,eye);
  const b={p:new Vector3(0,0,-.064),prev:new Vector3(),v:new Vector3(),
    r:Math.min(RADIUS,s.size*.76),surge:0,power:0};
  const state={phase:'assemble',time:0,clock:0,stage:s,orb:b,left,right,head,returns:0};
  const target=new Vector3(),gate=new Vector3(),shot=new Vector3(),dir=new Vector3();
  let selected=left,pause='',crossed=false,bank=0;
  function enter(phase) {
    state.phase=phase;
    state.time=0;
  }
  function doorway(to) {
    const margin=b.r+.012;
    gate.lerpVectors(b.p,to,clamp(-b.p.z/(to.z-b.p.z||1),0,1));
    gate.x=clamp(gate.x,margin-s.half,s.half-margin);
    gate.y=clamp(gate.y,margin-s.roof,s.roof-margin);
    gate.z=0;
    crossed=b.p.z===0;
  }
  // Consume the whole distance budget, even on the frame crossing the glass.
  function travel(to,distance) {
    if(!crossed) {
      const gap=b.p.distanceTo(gate);
      if(gap>distance) {
        b.v.subVectors(gate,b.p).setLength(SPEED);
        b.p.addScaledVector(b.v,distance/SPEED);
        return false;
      }
      b.p.copy(gate);
      distance-=gap; crossed=true;
    }
    dir.subVectors(to,b.p);
    const gap=dir.length();
    b.v.copy(dir).setLength(SPEED);
    if(gap<=distance) {b.p.copy(to);return true;}
    b.p.addScaledVector(b.v,distance/SPEED);
    return false;
  }
  function approach() {
    if(!selected.ready) selected=left.ready?left:right;
    // Commit to one lane for the entire approach. Never chase the palm.
    intercept(target,state,selected,b.r);
    doorway(target);
    enter('incoming');
    b.v.subVectors(crossed?target:gate,b.p).setLength(SPEED);
  }
  function contact(a,z) {
    if(b.p.z<.005) return false;
    const l=left.swing>0?contactTime(b,left,a,z):Infinity;
    const r=right.swing>0?contactTime(b,right,a,z):Infinity;
    if(!Number.isFinite(Math.min(l,r))) return false;
    const h=l<=r?left:right;
    selected=h; left.swing=right.swing=0;
    h.pulse=.19;
    h.contact.copy(b.p).sub(h.p).clampLength(0,.06).add(h.p);
    state.returns++; s.shots++;
    b.surge=.25;
    b.power=smoothstep(-h.v.z,.07,.39);
    aim(shot,s,b,h);
    doorway(shot);
    b.v.subVectors(gate,b.p).setLength(SPEED);
    enter('return');
    fx.sound(b.power>.48?'smash':'touch',b.p.x,0,b.p.y,b.p.z,b.power);
    return true;
  }
  function step(dt,a,z) {
    state.time+=dt; state.clock+=dt;
    tickStage(s,dt,fx);
    b.prev.copy(b.p);
    b.surge=Math.max(0,b.surge-dt);
    if(!s.remaining && state.phase!=='clear') {
      enter('clear'); fx.sound('cheer');
    }
    switch(state.phase) {
      case 'assemble':
        if(state.time>.68) {approach();fx.sound('serve');}
        break;
      case 'incoming': {
        const end=travel(target,SPEED*dt);
        avoidHead(b,head);
        if(contact(a,z)) break;
        if(end || b.p.distanceTo(head)<=BUBBLE+b.r+.001) {
          // A miss banks at safe reach and travels back to the glass.
          // No hovering, no tile credit and no penalty.
          fx.sound('recover',b.p.x);
          enter('recover');
          target.set(0,0,-.045);
          doorway(target);
          b.v.subVectors(gate,b.p).setLength(SPEED);
        }
        break;
      }
      case 'recover':
        if(travel(target,SPEED*dt)) approach();
        break;
      case 'return':
        if(travel(shot,SPEED*dt)) {
          if(impact(s,b,fx)) approach();
          else {
            enter('bank');
            bank=bankDistance(s,b,head);
          }
        }
        break;
      case 'bank':
        if(b.v.z<0) {
          const travelTime=Math.min(dt,bank/SPEED);
          b.p.addScaledVector(b.v,travelTime);
          bank-=SPEED*travelTime;
          if(bank>1e-7) break;
          s.banks++;
          fx.sound('bank',b.p.x,0,b.p.y,b.p.z);
          b.v.negate();
          dt-=travelTime;
        }
        if(b.p.distanceTo(shot)<=SPEED*dt) {
          b.p.copy(shot);
          approach();
        } else b.p.addScaledVector(b.v,dt);
        break;
      case 'clear':
        b.v.setScalar(0);
        b.p.lerp(target.set(0,0,-.064),1-Math.exp(-dt*9));
        if(state.time>1.22) {
          advance(s); enter('assemble'); fx.sound('assemble');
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
    if(!tracked && (state.phase==='incoming'||state.phase==='recover')) {
      pause=state.phase; state.phase='waiting';
    }
    if(state.phase==='waiting') {
      avoidHead(b,head);
      if(!tracked) return;
      state.phase=pause;
      if(pause==='incoming' && b.p.z<=0) approach();
    }
    const n=Math.ceil(dt*144);
    for(let i=0;i<n;i++) step(dt/n,i/n,(i+1)/n);
  }
  return {state,update};
}
