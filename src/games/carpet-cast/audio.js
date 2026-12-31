import { PositionalAudio } from 'three';

// Own the nodes, borrow the listener. No context, voices or audio until play.
export function sound(root,listener,synthesize){
  const voices=[],live=new Set();
  let ctx,noise,bus=0;
  function init(){
    const ear=listener?.();
    if(!ear?.context)return;
    ctx=ear.context;
    noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
    const data=noise.getChannelData(0);
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
    for(let i=0;i<5;i++){
      const speaker=new PositionalAudio(ear), input=ctx.createGain();
      speaker.setNodeSource(input);speaker.setRefDistance(1);
      root.add(speaker); voices.push({speaker,input});
    }
  }
  function play(event,p,kind){
    if(!ctx)init();
    if(!ctx)return;
    const {speaker,input}=voices[bus++%voices.length];
    speaker.position.copy(p);
    function sweep(a,b,d,level,delay=0,air=false){
      const now=ctx.currentTime+delay;
      const gain=ctx.createGain(), source=air?ctx.createBufferSource():ctx.createOscillator();
      let tone=source;
      if(air){
        source.buffer=noise;
        tone=ctx.createBiquadFilter();tone.type='lowpass';source.connect(tone);
      }
      tone.frequency.setValueAtTime(a,now);tone.frequency.exponentialRampToValueAtTime(b,now+d);
      gain.gain.setValueAtTime(.00001,now);
      gain.gain.exponentialRampToValueAtTime(level,now+Math.min(.11,d*.26));
      gain.gain.exponentialRampToValueAtTime(.00001,now+d);
      tone.connect(gain);gain.connect(input);
      source.onended=()=>{source.disconnect();tone.disconnect();gain.disconnect();live.delete(source);};
      live.add(source);source.start(now);
      source.stop(now+d+.02);
    }
    synthesize(event,sweep,kind);
  }
  return {play,dispose(){
    for(const source of live){source.stop();source.disconnect();}
    live.clear();
    for(const {speaker,input} of voices){
      input.disconnect();speaker.panner.disconnect();speaker.gain.disconnect();speaker.removeFromParent();
    }
    voices.length=0;ctx=null;noise=null;
  }};
}
