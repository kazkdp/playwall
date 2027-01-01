import {Vector3} from 'three';
import {clamp,clear,ease,finite} from '../placement.js';
import {axis,knob} from './layout.js';

const grip=h=>h.hand?h.shape?.curl:(h.active?1:0);
const palm=h=>h.hand?h.shape?.palm:h;
const valid=(p,eye,s)=>finite(p)&&p.y>s.floor+.04&&p.y<eye.y+.7&&eye.distanceTo(p)<1.35;

export const drumRadius=.049, sheaveRadius=.039;
export function mechanism(l,cue){
  const s={mode:'lift',compact:false,control:null,phase:'ready',elapsed:0,time:0,cycle:1,owner:null,tracked:false,near:0,
    lever:new Vector3(),lift:1,turn:0,angle:0,drum:0,pulley:0,tip:0,net:new Vector3(),submersion:0,
    speed:0,swivelSpeed:0,sway:0,wet:0,opening:l.hole,placementValid:true,captured:[],slide:[],rescued:0,babies:0,
    misses:0,fish:[]};
  const last=new Vector3();
  let source,lost=0,line=1,steer=0,armed=false,dipped=false,velocity=0,auto=false;
  function phase(name){
    if(s.phase!==name){s.elapsed=0;s.phase=name;}
  }
  function brake(){
    s.tracked=false;s.speed=0;line=s.lift;steer=s.turn;armed=false;
  }
  function release(){
    brake();s.owner=null;lost=0;
  }
  // SDK grab translates a rigid body on select. This ratchet instead needs
  // curl hysteresis, relative travel and a second axis behind a detent.
  function input(dt,hands,eye,scan){
    s.near=0;
    let owner=null,best=.116;
    for(const h of hands){
      const p=palm(h);
      if(!valid(p,eye,scan)||!Number.isFinite(grip(h))||!clear(scan,p.x,p.y,p.z,.038))continue;
      // With no room for a protruding control, use a relaxed closed
      // hand in clear personal space. Never ask for a reach into the wall.
      const d=s.compact&&!s.control ? eye.distanceTo(p)*.145 : s.lever.distanceTo(p);
      if(s.compact&&!s.control&&(p.z<scan.glass+.07||p.z>eye.z+.08||eye.distanceTo(p)>.78))continue;
      s.near=Math.max(s.near,ease((.19-d)/.12));
      if(s.owner===h.id){owner=h;break;}
      if(!s.owner&&grip(h)>=.34&&d<best){owner=h;best=d;}
    }
    if(!owner){
      brake();
      if(s.owner&&(lost+=dt)>.58)release();
      return;
    }
    const p=palm(owner);
    if(!s.owner){
      s.owner=owner.id;source=owner.hand;owner.buzz?.(.17,36);cue('grasp',s.lever);
    }
    if(source!==owner.hand||grip(owner)<.17||((!s.compact||s.control)&&s.lever.distanceTo(p)>.32)){release();return;}
    if(!s.tracked||last.distanceTo(p)>.135){
      brake();last.copy(p);lost=0;s.tracked=true;return;
    }
    const dy=p.y-last.y,dx=(last.x-p.x)*l.side;
    last.copy(p);
    const gate=s.captured.length&&s.lift>.974;
    if(gate){
      if(!armed){steer=s.turn;armed=true;}
      else steer=clamp(steer+dx/.107,-.045,1);
    }else{armed=false;steer=0;}
    if(s.turn<.002&&steer<.17)line=clamp(line+dy/.19);
    else line=1;
    const resistance=s.submersion>0&&s.submersion<1;
    const aim=line>.964?1:line<.024?0:line;
    const rate=dt*(resistance?1.24:1.82);
    s.lift+=clamp((aim-s.lift)*(1-Math.exp(-31*dt)),-rate,rate);
    if(Math.abs(aim-s.lift)<.001)s.lift=aim;
    const goal=steer<.17?0:steer>.79?1:steer;
    s.turn+=clamp((goal-s.turn)*(1-Math.exp(-22*dt)),-1.56*dt,1.56*dt);
    if(s.turn<.002)s.turn=0;
    if(s.turn>.981){
      auto=true;s.turn=1;release();phase('docked');owner.buzz?.(.31,75);cue('latch',s.net);
    }
  }
  function pose(){
    knob(s.lever,s.control||l,s.lift,s.turn);
    s.angle=-l.side*(l.close?-1:1)*l.arc*s.turn;
    axis(s.net,l,s.turn).y=l.bottom+(l.high-l.bottom)*s.lift;
    s.drum=(s.net.y-l.high)/drumRadius;s.pulley=(s.net.y-l.high)/sheaveRadius;
    s.submersion=clamp((l.hole.y-s.net.y+.43*l.half)/(.45*l.half));
  }
  pose();
  function step(dt,hands,eye,scan){
    s.time+=dt;s.elapsed+=dt;
    const before=s.net.y,old=s.turn,prev=s.speed,age=s.elapsed;
    if(!auto)input(dt,hands,eye,scan);
    else if(s.phase==='docked'&&age>.24)phase('tipping');
    else if(s.phase==='tipping'){
      s.tip=1.08*ease(age/.84);
      if(age>=.84)phase('delivering');
    }else if(s.phase==='delivering'&&!s.captured.length&&!s.slide.length)phase('returning');
    else if(s.phase==='returning'){
      s.tip=1.08*(1-ease(age/.68));
      s.turn=1-ease((age-.55)/1.32);
      if(age>=1.87){
        if(s.rescued===5){phase('reunion');cue('family',l.exit);}
        else{phase('ready');auto=false;}
      }
    }else if(s.phase==='reunion'&&age>=6.2){
      s.cycle++;s.rescued=s.babies=s.misses=0;phase('ready');auto=false;
    }
    pose();
    s.speed=(s.net.y-before)/dt;
    velocity+=(-105*s.sway-13*velocity)*dt+clamp(s.speed-prev,-1,1)*.094;
    s.sway=clamp(s.sway+velocity*dt,-.015,.015);
    s.wet=Math.max(s.submersion,s.wet-dt*.29);
    if(s.submersion>.95)dipped=true;
    if(s.submersion===0&&dipped){
      s.misses=s.captured.length?0:s.misses+1;dipped=false;
    }
    if(!auto){
      phase(s.turn?'swinging':s.lift===1?s.captured.length?'raised':'ready':
        s.speed>.001?'lifting':s.submersion>=.99?'submerged':'lowering');
      if((s.lift===1||s.lift===0)&&s.speed)cue('stop',s.lever);
    }
    s.swivelSpeed=(s.turn-old)*l.arc/dt;
  }
  return {s,step,release,position:pose};
}
