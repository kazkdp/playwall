import { Vector3 } from '@iwsdk/core';
import { beat, clamp, cues, danceTurn, smooth } from './score.js';
import { mirror } from './gestures.js';

// Reactions decay in real time. Demonstrations, warnings, the four looks
// and the last wave follow media time even in Hyperspeed.
export function stage(state,cones){
  const act={cones,mirror:[null,null],kicks:[0,0],hat:new Vector3(),nose:new Vector3()};
  const readL=mirror(),readR=mirror();
  let last=-1,hello=0,steal=false,knotted=false,finalAt=0,nextGoggles=0;
  function reset(){
    last=-1;knotted=false;finalAt=0;
    act.kicks[0]=act.kicks[1]=0;
    act.copy=act.trip=act.bonk=act.glance=act.demo=act.peek=0;
    act.flop=act.tangle=act.self=act.smack=act.goggles=0;
    act.travel=act.wavePower=0;act.waveAge=-1;
    act.prompt=act.statue=-1;act.practice=null;
    act.side=act.drumSide=1;
    act.wasFull=false;act.returns=0;act.taught=false;
    nextGoggles=3+Math.floor(Math.random()*3);
  }
  reset();
  function wave(power,side){
    act.drumSide=side;act.waveAge=.001;act.wavePower=power;act.travel=0;
    if(state.finalBy)finalAt=state.time;
  }
  function impact(say){
    act.smack=1;
    act.returns++;
    if(act.returns===nextGoggles){
      act.goggles=2.63;
      nextGoggles+=6+Math.floor(Math.random()*5);
      say(16);
    } else if(act.returns===2||Math.random()<.14)say(15);
  }
  function animate(dt,age,left,right,base){
    for(let i=0;i<2;i++)act.kicks[i]=Math.max(0,act.kicks[i]-dt*4.9);
    act.bonk=Math.max(0,act.bonk-dt*3.5);
    act.trip=Math.max(0,act.trip-dt*1.22);
    act.smack=Math.max(0,act.smack-dt*3.4);
    act.self=Math.max(0,act.self-dt*1.94);
    act.tangle=Math.max(0,act.tangle-dt*.67);
    act.flop=Math.max(0,act.flop-dt*.65);
    act.goggles=Math.max(0,act.goggles-dt);
    act.peek=Math.max(0,act.peek-dt*2.4);
    if(act.waveAge>0){
      act.waveAge+=dt;
      act.travel=state.finalBy?clamp((state.time-finalAt)/Math.max(.001,cues.outroStart-finalAt)):
        clamp(act.waveAge/(act.wavePower<.5?.46:.8));
    }
    act.mirror[0]=readL(left,base,dt);
    act.mirror[1]=readR(right,base,dt);
    act.glance=state.phase==='waiting'?smooth((age%6-3.6)*3)*smooth((5.5-age%6)*3):0;
  }
  function direct(age,sound,drum){
    const t=state.time,b=(t-cues.beatOffset)/beat;
    const prev=last;last=t;
    act.demo=0;act.prompt=-1;act.practice=null;act.statue=-1;
    if(state.phase==='waiting'){
      if(age>=hello&&sound.say(0))hello=age+9;
      if(age>3.7&&!steal)steal=sound.say(14);
      return 'highfive';
    }
    const wavy=act.mirror[0].wave>0||act.mirror[1].wave>0;
    act.copy=danceTurn(t)?Math.max(act.mirror[0].lift,act.mirror[1].lift):0;
    if(!knotted&&act.copy>.46&&(wavy||act.mirror[0].lift+act.mirror[1].lift>1.27)){
      knotted=true;act.tangle=1;sound.say(18);
    }
    if(!act.copy)knotted=false;
    if(state.powered&&!act.wasFull&&t<cues.lastBlast){
      act.flop=1;sound.pulse();wave(.43,1);
    }
    act.wasFull=state.powered;
    if(state.phase==='intro'){
      if(prev<2.94&&t>=2.94&&t<3.3)sound.say(1);
      if(b<4)return 'wave';
      if(b<8&&!wavy)return 'listen';
      if(b<16)return 'copy';
      if(b<24){
        if(!act.taught&&prev<10.10&&t>=10.10&&t<10.5)sound.say(2);
        if(!act.taught){
          act.prompt=b<20?0:1;
          const u=(b-16)%4;
          act.demo=smooth(u/1.3)*smooth((3.8-u)/2.3);
          const tap=cues.beatOffset+(b<20?17.5:21.5)*beat;
          if(prev<tap&&t>=tap&&u<2.3)drum(act.prompt,true);
        }
      } else if(state.strike&&b>=26.5){
        act.prompt=1;act.practice=state.target;
        act.demo=smooth((b-26.5)/1.12);
      }
    }
    if(state.phase==='freeze'){
      if(prev<110.36&&t>=110.36&&t<110.63)sound.say(19);
      if(t<cues.turnUp){
        act.statue=state.freeze.index;
        return 'freeze';
      }
      act.prompt=2;
      return 'cheer';
    }
    if(state.phase==='outro'){
      if(prev<177.55&&t>=177.55)sound.say(state.concert%2?12:21);
      return t>=cues.highFive?'highfive':'victory';
    }
    if(t>=cues.lastBlast){
      if(prev<cues.lastBlast&&t<cues.lastBlast+.49)sound.say(9);
      if(prev<cues.lastBlast+1.45&&t>=cues.lastBlast+1.45&&!state.finalBy)sound.say(2);
      act.prompt=2;
      act.demo=state.finalBy?act.kicks[0]:.18+.28*Math.cos((t-cues.lastBlast)*Math.PI/beat)**2+
        .51*smooth((t-cues.outroStart+1.05)/.53);
      return 'cheer';
    }
    if(prev<59.25&&t>=59.25&&t<59.7&&state.dodges)sound.say(17);
    if(prev<74.08&&t>=74.08&&t<74.5&&state.dodges)sound.say(7);
    if(prev<83.8&&t>=83.8&&t<84.1)sound.say(8);
    if(t>=cues.calmStart&&t<cues.freezeStart&&state.powered&&state.blasts===0){
      act.prompt=0;
      act.demo=.28+.59*smooth(Math.sin(b*Math.PI*.5));
      if(prev<102.39&&t>=102.39&&t<102.72)sound.say(2);
    }
    if(danceTurn(t)||t>=cues.calmStart&&t<cues.freezeStart)return 'copy';
    return null;
  }
  return {act,reset,wave,impact,animate,direct};
}
