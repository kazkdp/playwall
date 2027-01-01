// Two-second slots, first the Captain, then the Kraken. One speaking
// character at a time. The song clock never waits for the voice bank.
const ends=[1.52,1.3,1.52,.92,.99,.9,1.55,1,1,1.2,1.12,1.19,1.05,1.18,
  1.45,1.5,1.14,1.49,1.49,1.17,1.41,1.57,1.22];
export function voices(out,url,duck) {
  if (!out) {
    const mute=()=>{};
    return { say:mute, hush:mute, drum:mute, squeak:mute, pulse:mute, drop:mute, pop:mute, cue:mute, laugh:mute, win:mute, dispose:mute };
  }
  const {ctx,master}=out;
  const abort=new AbortController(), voice=ctx.createGain();
  voice.gain.value=1.05;
  voice.connect(master);
  let clips=null,speaking=null;
  fetch(url,{signal:abort.signal}).then(response=>response.arrayBuffer())
    .then(data=>abort.signal.aborted?null:ctx.decodeAudioData(data))
    .then(buffer=>{if(!abort.signal.aborted)clips=buffer;})
    .catch(error=>{if(!abort.signal.aborted)console.warn('Boombox Run voice clips unavailable',error);});
  function hush(){
    if(!speaking)return;
    speaking.onended=null;speaking.stop();speaking.disconnect();speaking=null;
    duck(0);
  }
  function say(id){
    if(!clips||speaking)return false;
    const clip=ctx.createBufferSource();
    clip.buffer=clips;
    clip.connect(voice);
    clip.onended=()=>{clip.disconnect();speaking=null;};
    speaking=clip;
    duck(ends[id]-.12);
    clip.start(0,id*2+.1,ends[id]);
    return true;
  }
  const pool=Array.from({length:8},(_,i)=>{
    const osc=ctx.createOscillator(), env=ctx.createGain(), pan=ctx.createStereoPanner();
    env.gain.value=0; osc.type=i%2?'triangle':'sine';
    osc.connect(env).connect(pan).connect(master); osc.start();
    return {osc, env, pan};
  });
  let cursor=0;
  function bark(from,to,length,volume,side=0,delay=0) {
    const {osc,env,pan}=pool[cursor++%pool.length];
    const t=ctx.currentTime+delay, gain=env.gain, pitch=osc.frequency;
    pitch.cancelScheduledValues(ctx.currentTime);
    pitch.setValueAtTime(from,t); pitch.exponentialRampToValueAtTime(to,t+length);
    pan.pan.value=side;
    gain.cancelScheduledValues(ctx.currentTime); gain.setValueAtTime(.0001,ctx.currentTime);
    gain.setValueAtTime(.0001,t); gain.linearRampToValueAtTime(volume,t+.008);
    gain.exponentialRampToValueAtTime(.0001,t+length);
  }
  return {
    say,hush,
    drum(side){bark(side<0?147:228,side<0?43:87,.33,.51,.58*side);bark(460,127,.067,.18,side*.58);},
    squeak(){bark(322,1340,.21,.2);bark(1300,210,.25,.2,0,.16);},
    pulse(){ bark(540,680,.26,.085); },
    drop(){ bark(178,39,.53,.66); bark(750,143,.23,.2); },
    pop(side){ bark(260,1250,.135,.3,side*.46); bark(131,63,.135,.36); },
    cue(pose){ const side=pose==='leanL'?-.85:pose==='leanR'?.85:0;
      bark(490,side?800:145,.28,.25,side); },
    laugh(){ bark(317,86,.32,.27); bark(640,480,.11,.13,0,.19); bark(690,425,.16,.15,0,.33); },
    win(){ bark(220,970,.45,.28); bark(777,1560,.26,.17,0,.12); },
    dispose(){ abort.abort();hush();clips=null;voice.disconnect();
      for(const {osc,env,pan} of pool){ osc.stop(); osc.disconnect(); env.disconnect(); pan.disconnect(); } }
  };
}
