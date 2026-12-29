import { PositionalAudio } from 'three';
import { LIMIT, random } from './settings.js';

// Frequency, decay, amplitude, noise mix, pitch ratio at the tail.
const timbres={
  pick:[549,.086,.061,.31,.78], toss:[390,.16,.045,.94,1.8],
  land:[202,.105,.11,.53,.64],grow:[770,.055,.056,.39,.82],
  lock:[430,.18,.079,.37,1.48],chime:[1236,.43,.052,.018,1],
  click:[1040,.069,.058,.68,.57],bridge:[630,.092,.073,.54,.72],
  heavy:[265,.115,.086,.72,.7],lever:[410,.088,.086,.47,.66],
  bell:[1570,.49,.066,.026,.998],bounce:[260,.14,.091,.46,.62],
  roll:[172,.098,.034,.96,.7],hit:[196,.19,.145,.59,.49],
  return:[880,.37,.049,.18,.38],finish:[655,.44,.06,.032,1.5]
};
export function sounds(parent,listener){
  const voices=[],rng=random(31);
  let ctx,lastClick=-1,ended=false,peak=0;
  function open(){
    const ear=listener?.();
    if(!ear?.context||ctx||ended)return;
    ctx=ear.context;
    const noise=ctx.createBuffer(1,Math.round(ctx.sampleRate*.4),ctx.sampleRate);
    const data=noise.getChannelData(0);
    for(let i=0;i<data.length;i++)data[i]=rng()*2-1;
    for(let i=0;i<LIMIT.voices;i++){
      const speaker=new PositionalAudio(ear);
      speaker.setRefDistance(.92);speaker.setRolloffFactor(.75);
      speaker.panner.panningModel='equalpower';
      const bus=ctx.createGain(),tone=ctx.createOscillator(),rustle=ctx.createBufferSource();
      const filter=ctx.createBiquadFilter(),a=ctx.createGain(),b=ctx.createGain();
      a.gain.value=b.gain.value=0;
      rustle.buffer=noise;rustle.loop=true;filter.type='bandpass';filter.Q.value=.78;
      tone.connect(a).connect(bus);rustle.connect(filter).connect(b).connect(bus);
      speaker.setNodeSource(bus);parent.add(speaker);
      tone.start();rustle.start();
      voices.push({speaker,tone,rustle,filter,a,b,bus,end:0});
    }
    if(ctx.state==='suspended')ctx.resume().catch(()=>{});
  }
  function envelope(g,time,peak,d){
    g.cancelScheduledValues(time);g.setValueAtTime(0,time);
    g.linearRampToValueAtTime(peak,time+.002);
    g.exponentialRampToValueAtTime(.00001,time+d);
    g.setValueAtTime(0,time+d+.001);
  }
  function play(event,p,index=0,dy=0){
    if(ended||!ctx)return;
    const time=ctx.currentTime;
    if(event==='grow'||event==='heavy'||event==='click'){
      if(time-lastClick<.019)return;
      lastClick=time;
    }
    let v=voices[0],busy=0;
    for(const a of voices){if(a.end<v.end)v=a;if(a.end>time)busy++;}
    if(busy===LIMIT.voices)return;
    peak=Math.max(peak,busy+1);
    const [f,d,k,n,ratio]=timbres[event];
    const pitch=f*(event==='grow'?1+(index%12)*.039:.94+.12*rng());
    v.speaker.position.set(p.x,p.y+dy,p.z);
    v.filter.frequency.setValueAtTime(pitch*2.4,time);
    v.tone.frequency.setValueAtTime(pitch,time);v.tone.frequency.exponentialRampToValueAtTime(pitch*ratio,time+d);
    envelope(v.a.gain,time,k*(1-n),d);envelope(v.b.gain,time,k*n*2.8,d*.77);v.end=time+d+.002;
  }
  return {open,play,get peak(){return peak;},dispose(){
    ended=true;
    for(const v of voices){
      v.tone.stop();v.rustle.stop();
      v.speaker.disconnect();v.speaker.gain.disconnect();v.speaker.removeFromParent();
      for(const node of [v.tone,v.rustle,v.filter,v.a,v.b,v.bus])node.disconnect();
    }
    voices.length=0;
  }};
}
