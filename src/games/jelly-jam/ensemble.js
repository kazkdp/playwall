import { clamp, spring, tops } from './play.js';
import { total } from './rides.js';
import { names } from './dive.js';

function player(top,i) {
  return { name:names[i],top,held:false,squish:0,speed:0,dx:0,song:0,gaze:0,
    points:[],grips:[],stretch:0,cheeks:0,five:0,fiveSide:0,conduct:0,spin:1,
    spinAt:-5,rippleAt:-5,ripple:0,gazeY:0,dance:0,near:0,sleepy:0,blink:0,
    hop:0,onset:-5,release:0,glance:0,lift:0,pokeY:0,front:false,
    turn:0,direction:0,lastTurn:0,tickle:0,trill:0,pat:false,roll:0,melt:0 };
}

// A sideways stroke can tickle a jelly. Tiny hand-tracking jitters cannot.
function stroke(p,t) {
  const delta=p.dx-p.turn;
  if (Math.sign(delta)===p.direction) p.turn=p.dx;
  else if (Math.abs(delta)>.16) {
    if (p.direction && t-p.lastTurn<1.25) p.tickle=1;
    p.direction=Math.sign(delta);
    p.turn=p.dx;
    p.lastTurn=t;
  }
}

// The cast only reacts to play. The dive clock alone owns the target,
// timing window and progress, including while someone is holding a jelly.
export function ensemble(layout,dive) {
  const players=tops.map(player);
  const state={layout,players,dive,hits:0,blend:0,hat:0,hatArc:0,hide:0,baby:0};
  let t=0,phase='';
  function animate(p,i,dt,hit,tips,entered) {
    const {x,y,z,s}=layout;
    const target=dive.target===i, show=dive.screen==='celebrate';
    const squash=target && dive.phase==='squash';
    const landing=target && dive.phase==='ready' && entered;
    const ease=1-Math.exp(-18*dt);
    let closest=1.5, toward=0, up=0;
    for(const q of tips) {
      const dx=(q.x-x)/s-(i-1), dy=(q.y-y)/s-p.top*.6;
      const dist=Math.hypot(dx,dy,((q.d??q.z)-z)/s);
      if (dist<closest) {
        closest=dist;
        toward=clamp(2*dx,-1,1);
        up=clamp(dy*1.7,-1,1);
      }
    }
    if (hit && !p.held) {
      p.onset=p.rippleAt=t;
      p.pat=i===0 && hit.tuft && hit.depth<.2;
      p.turn=hit.dx;
      p.direction=0;
      if (hit.prop==='five') {p.five=1;p.fiveSide=hit.side;}
    } else if (!hit && p.held) {
      if (p.pat && t-p.onset<.85) p.spinAt=t;
      p.release=.64;
      p.rippleAt=t;
    }
    if (squash && entered) { state.hits++; p.speed=6; p.rippleAt=t; }
    if (landing) { p.speed=dive.giant ? 9 : 5; p.rippleAt=t; p.release=.46; }
    p.held=!!hit;
    p.dx=hit?.dx ?? 0;
    if (hit) {
      if (hit.depth>.28 || hit.prop==='hat') p.pat=false;
      stroke(p,t);
    }
    p.front=hit?.down===false;
    p.pokeY=hit?.y ?? 0;
    p.points=hit?.points ?? [];
    p.grips=hit?.grips ?? [];
    const pull=hit?.prop==='hat' || hit?.prop==='curl' ? hit.pull : 0;
    p.stretch+=(pull-p.stretch)*ease;
    p.cheeks+=(Number(!!hit?.cheeks)-p.cheeks)*ease;
    p.spin=clamp((t-p.spinAt)/.68);
    p.five=Math.max(0,p.five-dt*2.6);
    p.release*=Math.exp(-dt*6);
    p.ripple=t-p.rippleAt;
    p.tickle=Math.max(0,p.tickle-dt*1.45);
    p.trill=p.tickle*(.5+.5*Math.sin((t-p.onset)*[42,31,38][i]));
    const focus=dive.phase==='pass' ? dive.next : dive.target;
    const look=focus<0 ? 0 : Math.sign(focus-i);
    p.glance+=(look-p.glance)*(1-Math.exp(-dt*9));
    p.gaze+=((closest<.88 ? toward : look)-p.gaze)*ease;
    p.gazeY+=((closest<.88 ? up : target ? .67 : 0)-p.gazeY)*ease;
    p.near+=(1-clamp(closest-.46)-p.near)*ease;
    p.blink=clamp(1-Math.abs(((t+i*.84)%(3.8+i*.45))-2.1)*13);
    p.nod=i===0 ? state.inhale*.48 : 0;
    p.surprise=target && dive.phase==='ready' ? clamp(1-dive.age*2) : 0;
    p.wave=show ? 1 : 0;
    p.dance=show ? Math.sin(9*dive.time+i) : 0;
    p.lift=target && dive.phase==='flight' && !dive.from ? Math.sin(Math.PI*clamp(dive.age/.35)) : 0;
    p.hop=.12*p.lift+.11*state.cheer+.084*p.five+.12*Math.max(0,p.dance);
    const push=hit ? .12+.65*hit.depth : 0;
    spring(p,squash ? .61 : target ? Math.min(push,.21) : push,dt,[1.39,1,.76][i]);
    p.song+=(Number(squash || show || !!hit)-p.song)*ease;
  }

  return {
    state,
    update(dt,pressed,tips) {
      t+=dt;
      const show=dive.screen==='celebrate';
      state.hint=dive.phase==='ready' ? dive.target : -1;
      state.glow=state.hint>=0 ? .77+.23*Math.cos(dive.age*7) : 0;
      state.buildup=dive.filled/total;
      state.cheer=dive.phase==='seat' ? Math.sin(Math.PI*clamp(dive.age/.58)) : 0;
      state.beat=state.cheer;
      state.energy=show ? 1 : state.cheer*.4;
      state.rainbow=show ? Math.sin(dive.time*Math.PI/dive.duration) : 0;
      state.party=show ? .96 : 0;
      const first=dive.phase==='drop' && !dive.filled;
      state.inhale=first ? .53*Math.sin(Math.PI*clamp(dive.age/.32)) : 0;
      state.hatArc=first ? .42*Math.sin(Math.PI*clamp((dive.age-.23)/.59)) : 0;
      players.forEach((p,i)=>animate(p,i,dt,pressed[i],tips,phase!==dive.phase));
      phase=dive.phase;
      return t;
    },
  };
}
