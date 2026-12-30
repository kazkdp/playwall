import { Vector3, MathUtils } from 'three';
import { makeStage, advance, tickStage, WALL } from './formations.js';
import { BUBBLE, aim, avoidHead, contactTime, intercept, palm, track, RADIUS } from './physics.js';
import { RAIL, tunnel } from './chamber.js';

const {clamp,smoothstep}=MathUtils;
export const SPEED=2.45;
const SERVE=WALL+.21;

export function makeRally(width,height,glassZ,fx,eye=1.35) {
  const s=makeStage(width,height);
  const left=palm('left'),right=palm('right'),head=new Vector3(0,.16,eye);
  const b={p:new Vector3(0,0,SERVE),prev:new Vector3(),v:new Vector3(),
    r:Math.min(RADIUS,s.size*.83),behind:false,surge:0,power:0};
  const state={phase:'assemble',time:0,clock:0,stage:s,orb:b,left,right,head,returns:0};
  const target=new Vector3(),gate=new Vector3(),shot=new Vector3();
  let selected=left;
  function enter(phase) {
    state.phase=phase;
    state.time=0;
  }
  function send(to) {
    b.v.subVectors(to,b.p).setLength(SPEED);
  }
  function doorway(to) {
    const margin=b.r+RAIL;
    gate.lerpVectors(b.p,to,clamp(-b.p.z/(to.z-b.p.z||1),0,1));
    gate.x=clamp(gate.x,margin-s.half,s.half-margin);
    gate.y=clamp(gate.y,margin-s.roof,s.roof-margin);
    gate.z=0;
    send(gate);
  }
  function chooseLane() {
    if(!selected.ready || selected.parked) {
      const other=selected===left?right:left;
      if(other.ready) selected=other;
    }
    intercept(target,state,selected,b.r);
  }
  // Unfold the next bank across the rail. If the reflected shot would
  // reach a wall before the mouth, aim through its mirror image. This
  // keeps the room trajectory continuous with the final tunnel segment.
  function exitAxis(p,v,hand,extent) {
    const limit=extent-b.r-RAIL, side=Math.sign(v);
    const k=-b.p.z/(target.z-b.p.z);
    const mirrored=p+(2*side*limit-hand-p)*k;
    if(side*(p-b.p.z*v/b.v.z)>limit && side*mirrored>limit &&
      side*mirrored<3*limit && Math.abs(hand)<limit) return mirrored;
    return clamp(p+(hand-p)*k,-limit,limit);
  }
  function returnLane() {
    chooseLane();
    gate.set(exitAxis(b.p.x,b.v.x,target.x,s.half),
      exitAxis(b.p.y,b.v.y,target.y,s.roof),0);
    send(gate);
  }
  function approach() {
    send(target);
    enter('incoming');
  }
  function contact(a,z) {
    const l=contactTime(b,left,a,z,head),r=contactTime(b,right,a,z,head);
    const f=Math.min(l,r);
    if(!Number.isFinite(f)) return Infinity;
    const h=l<=r?left:right;
    if(b.prev.z+(b.p.z-b.prev.z)*f<.012) return Infinity;
    b.p.lerpVectors(b.prev,b.p,f);
    selected=h;
    h.parked=h.v.lengthSq()<.06**2;
    h.atHit.copy(h.p); h.tilt.copy(h.n);
    h.pulse=.19;
    h.contact.copy(b.p).sub(h.p).clampLength(0,.06).add(h.p);
    state.returns++; s.shots++;
    b.surge=.25;
    b.power=smoothstep(-h.v.z,.07,.39);
    aim(shot,s,b,h);
    doorway(shot);
    enter('return');
    fx.sound(b.power>.48?'smash':'touch',b.p.x,0,b.p.y,b.p.z,b.power);
    return f;
  }
  function miss() {
    fx.sound('recover',b.p.x);
    target.set(-Math.sign(b.p.x||1)*s.half*.29,-s.roof*.28,SERVE);
    doorway(target);
    enter('recover');
  }
  function flight(dt,a,z) {
    // Carry unused time across every impact and glass crossing. Hand TOI
    // must use the same fraction of the tracking frame as the ball segment.
    for(let i=0;i<7 && dt>1e-8;i++) {
      if(state.phase==='tunnel') {
        dt=tunnel(s,b,fx,dt,returnLane);
        if(dt<0) return;
        approach();
        a=z-dt/frameTime;
        continue;
      }
      const incoming=state.phase==='incoming';
      const dest=incoming || state.phase==='retry'?target:gate;
      const duration=b.p.distanceTo(dest)/SPEED;
      const slice=Math.min(dt,duration);
      b.prev.copy(b.p);
      if(slice===duration) b.p.copy(dest);
      else b.p.addScaledVector(b.v,slice);
      let elapsed=slice;
      if(incoming) {
        avoidHead(b,head);
        const f=contact(a,a+slice/frameTime);
        if(f<=1) elapsed*=f;
        else if(slice===duration || b.p.distanceTo(head)<=BUBBLE+b.r+.001) miss();
      } else if(slice===duration) {
        if(state.phase==='return') {
          send(shot);
          b.behind=false;
          enter('tunnel');
        } else if(state.phase==='recover') {
          send(target);
          enter('retry');
        } else if(state.phase==='retry') {
          chooseLane();
          doorway(target);
          enter('serve');
        } else approach();
      }
      dt-=elapsed;
      a+=elapsed/frameTime;
    }
  }
  function step(dt,a,z) {
    state.time+=dt; state.clock+=dt;
    tickStage(s,dt,fx);
    b.surge=Math.max(0,b.surge-dt);
    if(!s.remaining && state.phase!=='clear') {
      enter('clear'); fx.sound('cheer');
    }
    switch(state.phase) {
      case 'assemble':
        if(state.time>.68 && (left.ready || right.ready)) {
          chooseLane(); doorway(target);
          enter('serve'); fx.sound('serve');
        }
        break;
      case 'clear':
        b.v.setScalar(0);
        b.p.lerp(target.set(0,0,SERVE),1-Math.exp(-dt*9));
        if(state.time>1.22) {
          advance(s); enter('assemble'); fx.sound('assemble');
        }
        break;
      default: flight(dt,a,z);
    }
    avoidHead(b,head);
  }
  let frameTime=0;
  function update(delta,hands=[],stale=false) {
    if(!(delta>0) || state.phase==='disposed') return;
    const dt=frameTime=Math.min(.055,delta);
    track(left,hands,dt,glassZ,stale || delta>.12);
    track(right,hands,dt,glassZ,stale || delta>.12);
    const n=Math.ceil(dt*144);
    for(let i=0;i<n;i++) step(dt/n,i/n,(i+1)/n);
  }
  return {state,update};
}
