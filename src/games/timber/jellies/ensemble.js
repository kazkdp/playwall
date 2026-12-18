import { clamp, spring, tops } from './play.js';
export const names=['Bumbo','Wiggle','Pip'];
const EMPTY=Object.freeze([]), RATE=[42,31,38];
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

// Optional animation cues. Touch reactions work without any cues.
export function ensemble(layout) {
  const players=tops.map(player);
  const state={layout,players,blend:0,hat:0,hatArc:0,hide:0,baby:0};
  let t=0;
  function animate(p,i,dt,hit,tips,cue) {
    const {x,y,z,s}=layout;
    const target=cue.focus===i, show=cue.dance;
    const squash=cue.squash===i;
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
    p.held=!!hit;
    p.dx=hit?.dx ?? 0;
    if (hit) {
      if (hit.depth>.28 || hit.prop==='hat') p.pat=false;
      stroke(p,t);
    }
    p.front=hit?.down===false;
    p.pokeY=hit?.y ?? 0;
    p.points=hit?.points ?? EMPTY;
    p.grips=hit?.grips ?? EMPTY;
    const pull=hit?.prop==='hat' || hit?.prop==='curl' ? hit.pull : 0;
    p.stretch+=(pull-p.stretch)*ease;
    p.cheeks+=(Number(!!hit?.cheeks)-p.cheeks)*ease;
    p.spin=clamp((t-p.spinAt)/.68);
    p.five=Math.max(0,p.five-dt*2.6);
    p.release*=Math.exp(-dt*6);
    p.ripple=t-p.rippleAt;
    p.tickle=Math.max(0,p.tickle-dt*1.45);
    p.trill=p.tickle*(.5+.5*Math.sin((t-p.onset)*RATE[i]));
    const focus=cue.focus??-1;
    const look=focus<0 ? 0 : Math.sign(focus-i);
    p.glance+=(look-p.glance)*(1-Math.exp(-dt*9));
    p.gaze+=((closest<.88 ? toward : look)-p.gaze)*ease;
    p.gazeY+=((closest<.88 ? up : target ? .67 : 0)-p.gazeY)*ease;
    p.near+=(1-clamp(closest-.46)-p.near)*ease;
    p.blink=clamp(1-Math.abs(((t+i*.84)%(3.8+i*.45))-2.1)*13);
    p.nod=i===0 ? state.inhale*.48 : 0;
    p.surprise=cue.surprise===i ? 1 : 0;
    p.wave=show ? 1 : 0;
    p.dance=show ? Math.sin(9*t+i) : 0;
    p.lift=cue.jump===i ? 1 : 0;
    p.hop=.12*p.lift+.11*state.cheer+.084*p.five+.12*Math.max(0,p.dance);
    const push=hit ? .12+.65*hit.depth : 0;
    spring(p,squash ? .61 : target ? Math.min(push,.21) : push,dt,[1.39,1,.76][i]);
    p.song+=(Number(squash || show || !!hit)-p.song)*ease;
  }

  return {
    state,
    update(dt,pressed,tips,cue=EMPTY) {
      t+=dt;
      state.hint=cue.focus??-1;
      state.glow=.77+.23*Math.cos(t*7);
      state.beat=state.cheer=clamp(cue.cheer??0);
      state.energy=cue.dance ? 1 : state.cheer*.4;
      state.rainbow=clamp(cue.rainbow??0);
      state.inhale=0;
      state.hatArc=clamp(cue.hatArc??0);
      for(let i=0;i<players.length;i++)animate(players[i],i,dt,pressed[i],tips,cue);
      return t;
    },
  };
}
