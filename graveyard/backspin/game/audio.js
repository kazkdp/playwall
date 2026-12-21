import { PositionalAudio } from '@iwsdk/core';

// Synth sources use the SDK listener on the head. Only five panners are
// needed, even when several keys ring together.
export function sound(group, listener) {
  const ctx = listener.context;
  function voice() {
    const audio=new PositionalAudio(listener);
    audio.setRefDistance(.69).setRolloffFactor(.79);
    const input=ctx.createGain();
    audio.setNodeSource(input);
    group.add(audio);
    return {audio,input};
  }
  const wind=voice(), effects=Array.from({length:4},voice);
  const nodes=new Set();
  let index=0;
  const buf=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate), data=buf.getChannelData(0);
  for (let i=0;i<data.length;i++) data[i]=Math.random()*2-1;
  const air=ctx.createBufferSource(), filter=ctx.createBiquadFilter(), hum=ctx.createOscillator();
  const level=ctx.createGain();
  air.buffer=buf; air.loop=true; filter.type='bandpass'; filter.Q.value=2;
  hum.type='sine'; level.gain.value=.032;
  wind.input.gain.value=0;
  air.connect(filter).connect(wind.input);
  hum.connect(level).connect(wind.input);
  air.start(); hum.start();

  function cue(type, pos, combo) {
    const {audio,input}=effects[index++%effects.length];
    audio.position.copy(pos);
    function note(freq,end,len,level,delay=0,wave='sine') {
      const osc=ctx.createOscillator(), gain=ctx.createGain(), t=ctx.currentTime+delay;
      osc.type=wave;
      osc.frequency.setValueAtTime(freq,t);
      osc.frequency.exponentialRampToValueAtTime(end,t+len);
      gain.gain.setValueAtTime(.00001,t);
      gain.gain.exponentialRampToValueAtTime(level,t+.006);
      gain.gain.exponentialRampToValueAtTime(.00001,t+len);
      osc.connect(gain).connect(input);
      nodes.add(osc);
      osc.onended=()=>{ nodes.delete(osc); osc.disconnect(); gain.disconnect(); };
      osc.start(t); osc.stop(t+len+.01);
    }
    if (type==='shield') {
      for (const [i,f] of [461,809,1131,1820,3117].entries()) note(f,f*.97,.61-i*.098,.088/(1+i*.45));
      note(270,76,.17,.15,0,'triangle');
    } else if (type==='key') {
      const f=[659,831,988,1318][Math.min(3,combo-1)];
      note(f,f,.65,.12); note(f*2.01,f*2,.28,.04);
      note(480,91,.51,.069,.07,'triangle'); note(254,569,.21,.058,.21);
    } else if (type==='catch') {
      note(291,99,.12,.12,0,'triangle'); note(980,1320,.26,.05,.03);
    } else if (type==='wave') {
      [392,493.9,587.3].forEach((f,i)=>note(f,f,.63,.055,i*.114));
    } else if (type==='pick') note(390,784,.13,.046);
    else if (type==='throw') note(623,128,.24,.056);
    else if (type==='loop') note(445,573,.25,.038);
  }
  return {
    cue,
    tick(game, t) {
      const f=game.flight, now=ctx.currentTime;
      wind.audio.position.copy(game.pose);
      const k=f && f.mode!=='out' ? f.t : 0;
      const beat=.74+.26*Math.cos(t*42);
      wind.input.gain.setTargetAtTime(f?(.25+.36*k)*beat:0,now,.023);
      filter.frequency.setTargetAtTime(690 + k*1190 + 110*beat,now,.035);
      hum.frequency.setTargetAtTime(152 + k*279 + beat*36,now,.031);
    },
    dispose() {
      for (const src of [air,hum,...nodes]) { src.stop(); src.disconnect(); }
      filter.disconnect(); level.disconnect();
      for (const {audio,input} of [wind,...effects]) {
        audio.disconnect(); audio.gain.disconnect(); input.disconnect();
      }
    },
  };
}
