import { Matrix4, Vector2, Vector3 } from '@iwsdk/core';
import { audioOut } from '../kit.js';
import song from './assets/tentacle-trouble.mp3?url';
import lines from './assets/crew.mp3?url';
import { stage } from './stage.js';
import { percussion, mittenX } from './gestures.js';
import { soundtrack } from './audio.js';
import { voices } from './voices.js';
import { performanceState, beat, clamp, cues, sample, tracker, contact, targetZ } from './score.js';
import { group as branch, ceramic } from './toys.js';
import { loadModels } from './models.js';
import { aperture, bay } from './bay.js';
import { captain } from './hero.js';
import { railing } from './rail.js';
import { kraken, tentacle } from './kraken.js';
import { barrage, spray } from './catch.js';

export default {
  create({PW,PH,group,room,head}) {
    const noHands=[];
    const glass=room?.glassZ??0;
    const level=branch(group,0,0,glass);
    level.visible=false;
    const world=branch(level), inside=ceramic(true);
    const scale=Math.min(1.24,PW/1.1,PH/.66);
    world.scale.setScalar(scale);
    const crossing={glassInverse:{value:new Matrix4()},halfPane:{value:new Vector2(PW*.5-.01,PH*.5-.01)}};
    const clock={value:0}, swim={value:0};
    aperture(level,PW,PH);
    const ocean=bay(world,inside,clock), hero=captain(ocean.deck,level,inside);
    const sill=railing(level,PW), beast=kraken(world,inside);
    const sweep=tentacle(level,inside,PW,PH,crossing);
    const sprayFx=spray(level,world);
    const game=performanceState(), {state}=game;
    const eye=new Vector3(), base=new Vector3(), button=new Vector3(), party=new Vector3();
    const viewer=tracker(),left=tracker(),right=tracker();
    const show=stage(state,sill.cones), {act}=show;
    state.speakers=sill.cones;
    const drumLeft=percussion(),drumRight=percussion();
    const fish=barrage(level,world,base,viewer,PW,act,{hit,bonk,bounce,collect});
    const element=new Audio();
    element.preload='auto';element.src=song;
    const out=audioOut();
    let opened=false,dead=false,calibrated=false,sound=null,age=0,lastPulse=-1;
    let cheer=0,splat=0,water=false,lastDrum=-1,lastLine=-10,fling=0,outroAge=0,energy=0;
    let gloveArmed=false,fastArmed=false;
    const music=soundtrack(element,out,blocked);
    function blocked(error) {
      console.warn('Boombox Run playback failed',error);
      state.phase='waiting';gloveArmed=fastArmed=false;fish.clear();state.cue=null;
    }
    element.addEventListener('error',blocked);
    loadModels(ocean.boat,fish.roots,inside,swim,crossing,()=>!dead).then(()=>{
      if (!dead) state.ready=true;
    },error=>{
      if (!dead){console.warn('Boombox Run model load failed',error);state.ready=true;}
    });

    // Save space between reactions for the lyrics and for the next warning.
    function quip(id){
      if(state.cue||age-lastLine<6||state.phase==='freeze'||state.time>=cues.lastBlast-1.8)return;
      if(sound.say(id))lastLine=age;
    }
    function hit(p,lane,hand,i) {
      if(hand){game.hit(i);cheer=.32;hand.buzz?.(.25,37);}
      sprayFx.bubbles.burst(p,i===2?46:17);
      if(i===4)sprayFx.stars.burst(p,18);
      if(i===2)sound.squeak();
      if(i===1&&hand&&state.bubbles===0)quip(6);
      sound.pop(lane);
    }
    function collect(p,hand){
      game.collect();hand.buzz?.(.16,23);sound.pop(p.x<0?-1:1);
      sprayFx.stars.burst(p,6);
    }
    function bonk(){
      show.impact(quip);
      sound.drum(1);
    }
    function bounce(trip){
      act.bonk=1;
      if(trip){act.trip=1;quip(10);}
      sound.squeak();
    }
    function drum(i,auto=false){
      if(!auto&&age-lastDrum<.106)return;
      const result=game.drum(auto);
      if(!result)return;
      const side=i?1:-1;
      if(!auto){act.taught=true;lastDrum=age;}
      act.kicks[i]=1;
      sprayFx.bubbles.burst(sill.cones[i],result==='drum'?7:28);
      if(result==='drum'){
        sound.drum(side);
        if(act.wavePower<.5||act.travel>=.68)show.wave(.28,side);
      } else {
        act.kicks[0]=act.kicks[1]=1;
        sound.drop();show.wave(1,side);act.flop=1;cheer=.56;
        if(result==='final')sound.say(13);
        else{sprayFx.splash();quip(22);}
      }
      return true;
    }
    function laugh(wet) {splat=.61;water=wet;sound.laugh();}
    const events={
      launch(e){fish.launch(e);fling=1;},
      warn(pose){
        sound.cue(pose);
        const i=state.time-cues.chorus1Start;
        if(i<5||state.time>153&&state.time<160)
          sound.say(pose==='leanL'?3:pose==='leanR'?4:5);
      },
      judge(ok){
        if(ok){
          cheer=.52;sound.win();
          act.side=state.cue?.pose==='leanL'?1:-1;act.self=1;
          if(state.phase==='finale'&&state.dodges%3===0)act.tangle=1;
        } else laugh(true);
      },
      clear(){fish.clear();state.strike=false;state.fish=state.bubbleTarget=null;},
      wiggle(){
        laugh(false);act.peek=1;
        sprayFx.bubbles.burst(sill.cones[0],9);
        if(state.freeze.index===1)sound.say(20);
      },
      light(i){
        sound.pulse();act.kicks[i%2]=1;
        sprayFx.stars.burst(sill.cones[i%2],7);
      },
      resolution(won){
        if(won){show.wave(1,1);sound.drop();sprayFx.splash();cheer=.72;}
      },
      assist(){drum(1,true);},
      victory(){
        gloveArmed=fastArmed=false;
        outroAge=0;state.charge=1;
        sound.win();sound.say(11);sprayFx.splash();
        party.set(base.x,base.y-.28,Math.min(.138,targetZ(base.z)));
        sprayFx.party(party);
      }
    };
    function start(fast) {
      game.start(fast);fish.clear();sprayFx.clear();show.reset();sound.hush();
      splat=cheer=outroAge=energy=fling=0;gloveArmed=fastArmed=false;lastLine=age-5;lastDrum=age;
      sound.drop();music.play(state.rate);
    }
    function readHead(){
      if (!head) return false;
      level.updateWorldMatrix(true,false);
      crossing.glassInverse.value.copy(level.matrixWorld).invert();
      head.getWorldPosition(eye).applyMatrix4(crossing.glassInverse.value);
      return Number.isFinite(eye.x+eye.y+eye.z)&&eye.z>.05;
    }
    function calibrate() {
      // Capture once, after the wall has actually opened. Ducking cannot
      // lower the rail, neutral pose or the next dodge threshold.
      base.copy(eye);
      state.baseEyeY=base.y;
      sill.rail.position.set(0,base.y-.35,.20);
      world.position.y=Math.max(-PH*.17,Math.min(PH*.12,base.y-.24*scale));
      calibrated=true;
    }
    function handsIn(hands,dt) {
      let l=null,r=null;
      for(let i=0;i<hands.length;i++){
        if(hands[i].id==='left')l=hands[i];else r=hands[i];
      }
      sample(left,l?.shape?.palm??l,dt,glass);sample(right,r?.shape?.palm??r,dt,glass);
      left.buzz=l?.buzz; right.buzz=r?.buzz;
    }
    function offer(replay){
      const p=hero.offer.position;
      p.x=mittenX(base.x,sill.scale,replay);
      p.y=base.y-.137+.012*Math.cos(age*5);
      p.z=Math.min(.44,targetZ(eye.z,p.x-eye.x,p.y-eye.y));
      state.target.x=p.x;state.target.y=p.y;state.target.z=p.z;
    }
    function slap(hand,fast){
      hand.buzz?.(.32,48);start(fast);
    }
    function replayButtons(normal,fast) {
      const p=hero.offer.position;
      if(normal&&!gloveArmed)gloveArmed=!contact(left,p,.16,false)&&!contact(right,p,.16,false);
      if(fast&&!fastArmed)fastArmed=!contact(left,button,.16,false)&&!contact(right,button,.16,false);
      if(fast&&fastArmed){
        if(left.speed>.045&&contact(left,button,.124,false))return slap(left,true);
        if(right.speed>.045&&contact(right,button,.124,false))return slap(right,true);
      }
      if(normal&&gloveArmed&&p.z>0){
        if(left.speed>.045&&contact(left,p,.127,false))return slap(left,false);
        if(right.speed>.045&&contact(right,p,.127,false))return slap(right,false);
      }
    }
    function update(dt,_t,_touches,hands) {
      if(dead||!opened)return;
      if(!readHead()){
        sample(viewer,null,dt);handsIn(noHands,dt);
        drumLeft(left,sill.cones);drumRight(right,sill.cones);
        return;
      }
      if(!calibrated)calibrate();
      age+=dt;clock.value=age;
      sample(viewer,eye,dt);handsIn(hands,dt);
      show.animate(dt,age,left,right,base);
      fling=Math.max(0,fling-dt*3.6);
      splat=Math.max(0,splat-dt);cheer=Math.max(0,cheer-dt);
      energy+=(clamp((left.speed+right.speed)*.67)-energy)*Math.min(1,dt*7);
      const waiting=state.phase==='waiting';
      if(waiting){
        if(Math.floor(age/1.5)!==lastPulse){lastPulse=Math.floor(age/1.5);sound.pulse();}
      } else {
        game.advance(music.time,viewer,left,right,base,events);
        if(state.phase==='outro')outroAge=Math.max(outroAge+dt,(state.time-cues.outroStart)/state.rate);
      }
      const victory=state.phase==='outro';
      const b=waiting?age*1.45:victory?(cues.outroStart-cues.beatOffset+outroAge*state.rate)/beat:
        (state.time-cues.beatOffset)/beat;
      swim.value=b*6;
      const u=state.cue?(state.time-state.cue.t)/beat:-1;
      const direction=show.direct(age,sound,drum);
      const inverse=crossing.glassInverse.value;
      sill.update(b,state,outroAge,act,inverse);
      const a=drumLeft(left,sill.cones),c=drumRight(right,sill.cones);
      if(a>=0&&drum(a))left.buzz?.(.25,37);
      if(c>=0&&drum(c))right.buzz?.(.25,37);
      const high=direction==='highfive';
      if(high)offer(victory);
      const pose=high?direction:state.cue&&u<3.35?state.cue.pose:splat>0?'inkSplat':
        direction??(cheer>0?'cheer':'bounce');
      state.pose=pose;
      sweep.update(u,state.cue?.pose,eye,base,state.safe||state.aligned);
      ocean.update(age,state,act,b);
      beast.update(age,b,state,act,outroAge,fling,inverse);
      act.splat=splat;
      hero.setPose(pose);hero.update(dt,age,b,energy,eye,level,scale,act,water);
      fish.update(state.time,left,right,state);
      sprayFx.update(dt,eye);
      if(victory&&outroAge>.75){
        button.set(0,0,.061);sill.button.localToWorld(button);
        button.applyMatrix4(inverse);
        state.fastTarget=button;
        replayButtons(high,true);
      } else if(waiting&&state.ready)replayButtons(true,false);
    }
    return {
      state,update,
      get ready(){return state.ready;},
      opened(){
        if(opened||dead)return;
        opened=true;level.visible=true;room?.setPortal?.(false);
        sound=voices(out,lines,music.duck);
        if(readHead())calibrate();
      },
      dispose(){
        if(dead)return;
        dead=true;
        element.removeEventListener('error',blocked);
        music.dispose();sound?.dispose();
        // PlaySystem owns this whole tree, including instance buffers. The arm
        // may be using its stencilled material when we leave.
        sweep.dispose();
      }
    };
  },
};
