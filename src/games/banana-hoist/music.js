import { PositionalAudio } from '@iwsdk/core';
import { audioOut } from '../kit.js';
import { smooth, unit } from './rope.js';
import { samples } from './samples.js';

const hz=m=>440*2**((m-69)/12);

// Mix local stems and responsive cues through the SDK listener. Schedule
// against its audio clock, with no timers that can outlive the game.
export function band(parent,listener) {
  const clips=samples();
  let mixer;
  return {
    update(race,rope,rig,t,dt) {
      if(mixer===undefined) mixer=makeMixer(parent,listener?.(),clips);
      mixer?.update(race,rope,rig,t,dt);
    },
    dispose() {clips.dispose();mixer?.dispose();},
  };
}

function makeMixer(parent,ear,clips) {
  const fallback=ear?null:audioOut();
  const ctx=ear?.context??fallback?.ctx;
  if(!ctx) return null;
  clips.start(ctx);
  const main=ctx.createGain(), winch=ctx.createGain(), playing=new Set();
  const music=ctx.createGain(), canopy=ctx.createGain();
  music.connect(main);canopy.connect(main);
  music.gain.value=.7;canopy.gain.value=.51;
  // Reserve the centre for the mallet cues. Hoots come from the caller's lane.
  const voices=[.06,-.48,.52].map(pan=>{
    const node=ctx.createStereoPanner();
    node.pan.value=pan;node.connect(main);
    return node;
  });
  main.connect(ear?.getInput()??fallback.master);
  let local;
  if(ear) {
    local=new PositionalAudio(ear);
    local.setRefDistance(.67); local.setRolloffFactor(.76);
    local.setNodeSource(winch); parent.add(local);
  } else winch.connect(main);
  const noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
  const data=noise.getChannelData(0);
  for(let i=0;i<data.length;i++) data[i]=Math.random()*2-1;
  function note(f,end,gain,duration,delay=0,type='sine',bus=main) {
    const at=ctx.currentTime+delay, hiss=type==='noise';
    const src=hiss?ctx.createBufferSource():ctx.createOscillator();
    let sound=src;
    if(hiss) {
      src.buffer=noise;src.loop=true;
      sound=ctx.createBiquadFilter();sound.type='bandpass';sound.Q.value=.78;
      src.connect(sound);
    } else src.type=type;
    sound.frequency.setValueAtTime(f,at);
    const amp=ctx.createGain();
    amp.gain.setValueAtTime(.0001,at);
    amp.gain.exponentialRampToValueAtTime(gain,at+(duration ? .006:.4));
    if(duration) {
      sound.frequency.exponentialRampToValueAtTime(end,at+duration*.86);
      amp.gain.exponentialRampToValueAtTime(.0001,at+duration);
    }
    sound.connect(amp);amp.connect(bus);playing.add(src);
    src.onended=()=>{playing.delete(src);src.disconnect();sound.disconnect();amp.disconnect();};
    src.start(at);
    if(duration) src.stop(at+duration+.025);
    return amp.gain;
  }
  function mallet(n,amp,delay=0) {
    const f=hz(n);
    note(f,f*.997,amp,.32,delay,'triangle');
    note(f*3.97,f*3.97,amp*.34,.066,delay);
  }
  function chatter(i,excited=false) {
    const offset=excited?4.56:[1.31,3.16,.109][i];
    const length=excited ? .85:[.51,.25,.21][i];
    if(clips.play('calls',voices[i],excited ? .26:.49,{offset,length,rate:[1,.91,1.11][i]})) return;
    const f=[654,473,875][i];
    for(let j=0;j<3;j++) note(f*(.82+j*.13),f*(j===2 ? .62:1.62),.034,.114,j*.091,'triangle');
  }
  const river=note(830,830,.046,0,0,'noise');
  const rasp=note(2300,2300,.0001,0,0,'noise',winch);
  let lastTravel=0,light=0,phase='',burst=0,key=0,wound=false;
  let track=null,ambience=null,duck=0,clickAt=-1,lastCall=-3,previousLook=0;
  let take=0, rate=0, scoreGain=-1;
  const catches=[1.795,3.058,4.385,5.743];
  function fadeScore(now) {
    if(!track) return;
    track.gain.cancelScheduledValues(now);
    track.gain.setTargetAtTime(0,now,.064);
    track.source.stop(now+.35);
    track=null;
  }
  return {
    update(race,rope,rig,t,dt) {
      const now=ctx.currentTime, racing=race.phase==='race';
      local?.position.set(rig.x,rig.top,rig.z);
      if(!ambience) ambience=clips.play('canopy',canopy,1,{loop:true});
      const moved=unit(rope.pull/Math.max(.001,dt*.38));
      // Let the three starting notes and the vine swing lead the mix.
      if(phase!==race.phase) {
        const level=race.phase==='count' ? .49:race.phase==='celebrate' ? .3:1;
        winch.gain.setTargetAtTime(level,now,.041);
      }
      rasp.setTargetAtTime(.0001+.039*moved,now,.034);
      river.setTargetAtTime((ambience ? .015:.036)*(1.32-race.scroll),now,.4);
      canopy.gain.setTargetAtTime(racing ? .32:.53,now,.39);
      const tooth=Math.floor(rope.travel/.032);
      if(tooth!==lastTravel && now>clickAt) {
        clickAt=now+.051;
        const caught=clips.play('winch',winch,.39,{offset:tooth%2?1.003:2.239,length:.146,rate:.88+.09*(tooth%4)});
        note(1490,483,caught ? .009:.045,.046,0,'triangle',winch);
        if(!caught) note(4000,670,.083,.044,0,'noise',winch);
        if(tooth%5===0) note(313,144,.016,.23,0,'triangle',winch);
      }
      lastTravel=tooth;
      if(rope.grab) {
        note(264,105,.041,.089,0,'sine',winch);
        clips.play('winch',winch,.45,{offset:.515,length:.155,rate:.85});
      }
      if(rope.stroke) {
        clips.play('winch',winch,.49,{offset:catches[take++%4],length:.31,rate:.88});
      }
      if(race.light!==light && race.light) mallet([0,60,64,67,84][race.light],.096);
      light=race.light;
      if(phase!==race.phase) {
        phase=race.phase;
        if(phase==='celebrate') {
          fadeScore(now);
          if(!clips.play('ribbon',main,.68)) {
            [72,76,79,84,83,81,79,84,88,91].forEach((n,j)=>mallet(n,.09,j*.126));
          }
          note(6200,314,.117,.39,0,'noise');
          clips.play('winch',main,.46,{offset:1.78,length:.36,rate:1.36});
          // The short call lands on the downward swing in the gap after the brass.
          clips.play('calls',voices[race.winner],.54,{offset:4.55,length:.88,delay:1.21});
          note(1360,275,.043,.57,1.1,'noise');
          note(1144,252,.028,.68,3.16,'noise');
        }
        if(phase==='prize') {
          [79,84,88].forEach((n,j)=>mallet(n,.056,j*.09));
          key=0;wound=false;
        }
      }
      if(racing && !track && race.time<41) {
        track=clips.play('ascent',music,.67,{offset:race.time});
        rate=1;
      }
      if(track) {
        // The transport and mix follow tracking loss without restarting the tune.
        const speed=1+.092*smooth((race.lead-76)/21);
        const target=rope.tracked?speed:0;
        if(target!==rate) {
          rate=target;
          track.source.playbackRate.setTargetAtTime(rate,now,rate ? .035:.07);
        }
      }
      if(racing && race.burst>burst) {
        [72,79,84,88,91].forEach((n,j)=>mallet(n,.052,j*.055));
        note(175,1600,.071,.44,0,'noise',winch);
        chatter(0,true);duck=.65;lastCall=t;
      }
      burst=race.burst;
      const look=race.racers[0].look;
      // One reaction for an overtake, even when two rivals exchange places.
      if(racing && look>previousLook && t-lastCall>2.8) {
        chatter(look>1?2:1);lastCall=t;duck=.4;
      }
      if(phase==='ready' && !rope.owner && t-lastCall>6.8) {chatter(0);lastCall=t;}
      previousLook=look;
      duck=Math.max(0,duck-dt);
      const volume=!rope.tracked?0:duck>0 ? .44:.77;
      if(scoreGain!==volume) {
        scoreGain=volume;
        music.gain.setTargetAtTime(volume,now,duck>0 ? .046:.13);
      }
      if(phase==='prize') {
        const click=Math.floor(race.turn*1.6);
        if(click!==key) note(2153,680,.014,.036);
        if(!wound && race.touch) {
          clips.play('winch',main,.55,{offset:2.21,length:.47,rate:1.45});
          mallet(88,.05);
        }
        key=click;wound=race.touch;
      }
    },
    dispose() {
      for(const src of playing) src.stop();
      playing.clear();
      if(local) {local.disconnect();local.gain.disconnect();local.removeFromParent();}
      for(const node of voices) node.disconnect();
      music.disconnect();canopy.disconnect();winch.disconnect();main.disconnect();
    },
  };
}
