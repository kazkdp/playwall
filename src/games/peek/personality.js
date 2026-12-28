import { ease } from './hunt.js';

// Attention is estimated from the headset's facing direction. No eye
// tracking is required. All times advance only in Pip's open portal.
export function personality(mood){
  return {mood,age:0,next:1.1,peek:0,duck:false,flinch:0,close:0,giggled:false};
}

export function react(p,dt,facing,near,wrong){
  p.age+=dt;
  p.close+=(near-p.close)*(1-Math.exp(-dt*16));
  p.flinch=wrong?1:Math.max(0,p.flinch-dt*2.6);
  const startled=wrong || near>.7 || (p.peek>.69 && facing>.966);
  if(!p.duck && (startled || p.age>p.next+1.5)){
    p.duck=true;
    p.next=p.age+2.4;
  }
  if(p.age>=p.next)p.duck=false;
  const looking=!p.duck && p.age>=p.next;
  p.peek=Math.min(1,Math.max(0,p.peek+dt*(looking?1.68:-5.8)));
  if(!p.giggled && (wrong || (p.age>3.4 && p.peek<.08))){
    p.giggled=true;
    return true;
  }
  return false;
}

// Motion fades to the same reachable high five for every discovery.
export function expression(p,u,side,t){
  const hide=1-u,peek=ease(p.peek)*hide,flinch=p.flinch*hide;
  const wake=p.mood==='sleep'?hide*(1-ease(p.peek))*(1-p.close):0;
  const cover=p.mood==='shy'?hide*(1-.34*peek):0;
  const jolt=Math.sin(Math.PI*u);
  return {
    x:side*(.086*peek-.019*flinch),
    y:.084*peek+.032*flinch-.008*wake+.006*p.close*hide*Math.sin(24*t),
    tilt:-side*(.27*peek+.15*flinch)+.19*wake,
    joy:(p.mood==='glee'?.92:.28)*jolt,
    pose:{hiding:hide,cover,wake,nerves:p.close*hide,
      inhale:Math.max(flinch,p.mood==='startled'?jolt:0),tongue:p.mood==='glee'?jolt:0}
  };
}

// One trick at most per hide. Rotate through the set without repetitions,
// leaving the opening tour and every other successful find straightforward.
const tricks=['decoy','swap','inverted','tiny','escape','spring'];
export function mischief(random=Math.random){
  let next=3,index=Math.floor(random()*tricks.length);
  return found=>{
    if(found===0)next=3;
    if(found<next)return null;
    next=found+2;
    return tricks[index++%tricks.length];
  };
}
export function changeSpot(search,spots){
  const {target,spot,visits}=search;
  if(search.trick!=='swap' || search.revealed || visits[target].moves[spot])return;
  const next=spots.findIndex((_,i)=>i!==spot && !visits[target].moves[i]);
  if(next>=0)search.spot=next;
  search.trick=null;
}
