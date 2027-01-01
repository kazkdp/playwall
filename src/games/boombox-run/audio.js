import { PositionalAudio } from '@iwsdk/core';
import { audioOut } from '../kit.js';
import guide from './assets/bop.ogg?url';
import { calls, tempo, clamp } from './chart.js';
import { backing, pops } from './groove.js';
import { transport } from './transport.js';

// The development voice reel has 2 s slots. Keep the voice separate from
// the music master and the analysis bus, including the two off-clock offers.
const slots=['hello','copy','up','mirror','oops','swim','both','pop','alert','left','right','done','five'];

export function music(listener,parent){
  const {ctx,master}=audioOut(), clock=transport(ctx,tempo);
  const track=backing(ctx),notes=pops(ctx);
  const bus=ctx.createGain(),analyser=ctx.createAnalyser();
  analyser.fftSize=2048;analyser.smoothingTimeConstant=.25;
  analyser.minDecibels=-85;analyser.maxDecibels=-9;
  const bins=new Uint8Array(8);
  analyser.connect(bus);bus.connect(master);
  const active=new Set(),abort=new AbortController();
  let speech=null,dead=false,bass=0,spokenUntil=0;
  const ready=fetch(guide,{signal:abort.signal}).then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b))
    .then(data=>{if(!dead)speech=data;}).catch(e=>{if(!dead)console.warn('Bop voice unavailable',e);});
  function play(buffer,at,offset,duration,gain=1,out=bus){
    if(!buffer||dead||duration<=0)return;
    const node=ctx.createBufferSource(),g=ctx.createGain();
    node.buffer=buffer;node.connect(g);g.connect(out);g.gain.value=gain;
    active.add(node);
    node.onended=()=>{active.delete(node);node.disconnect();g.disconnect();};
    node.start(at,offset,duration);
    return g.gain;
  }
  function silence(){
    for(const node of active){node.stop();node.disconnect();}
    active.clear();spokenUntil=0;bass=0;
    wash?.mute();
  }
  function say(key){
    spokenUntil=ctx.currentTime+(key==='hello'?1.8:1.15);
    play(speech,ctx.currentTime,slots.indexOf(key)*2,2,.87);
  }
  function schedule(){
    const start=clock.origin,now=ctx.currentTime,offset=clock.seconds;
    const gain=play(track,now,offset,track.duration-offset,.80,analyser);
    for(const e of calls){
      const at=start+tempo.seconds(e.start);
      if(at+1.6<=now||!speech)continue;
      const cut=Math.max(0,now-at);
      play(speech,Math.max(now,at),slots.indexOf(e.voice)*2+cut,1.6-cut,.94);
      if(!gain)continue;
      gain.setValueAtTime(.80,Math.max(now,at-.12));
      gain.linearRampToValueAtTime(.36,Math.max(now,at));
      gain.setValueAtTime(.36,Math.max(now,at+1.23));
      gain.linearRampToValueAtTime(.80,at+1.65);
    }
  }
  const wash=water(listener?.(),parent);
  return {
    ready,clock,say,
    wake(){if(ctx.state==='suspended')ctx.resume().catch(()=>{});},
    start(){silence();clock.start();schedule();},
    pause(){if(clock.pause())silence();},
    resume(){if(clock.resume())schedule();},
    finish(){silence();clock.finish();},
    pop(i){play(notes[i%notes.length],ctx.currentTime,0,.6);},
    wash(p,k){wash?.move(p,k);},
    get talking(){
      if(!speech)return 0;
      if(!clock.playing)return +(ctx.currentTime<spokenUntil);
      const t=clock.seconds;
      return +calls.some(e=>t>=tempo.seconds(e.start)&&t<tempo.seconds(e.start)+1.15);
    },
    pulse(dt){
      if(!clock.playing||ctx.state!=='running')return 0;
      analyser.getByteFrequencyData(bins);
      const bottom=Math.max(1,Math.floor(46*analyser.fftSize/ctx.sampleRate));
      let peak=0;
      for(let i=bottom;i<bins.length&&i*ctx.sampleRate/analyser.fftSize<=145;i++)peak=Math.max(peak,bins[i]);
      const level=clamp((peak-152)/68);
      bass=Math.max(level,bass*Math.exp(-dt*12));
      return bass;
    },
    dispose(){
      dead=true;abort.abort();silence();clock.finish();wash?.dispose();
      analyser.disconnect();bus.disconnect();speech=null;
    },
  };
}

// Reusable filtered rush attached to the SDK's head listener in wall space.
function water(listener,parent){
  if(!listener)return null;
  const ctx=listener.context,pa=new PositionalAudio(listener),source=ctx.createBufferSource();
  const sample=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),data=sample.getChannelData(0);
  for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
  const filter=ctx.createBiquadFilter(),gain=ctx.createGain();
  source.buffer=sample;source.loop=true;filter.type='lowpass';gain.gain.value=0;
  source.connect(filter);filter.connect(gain);
  pa.setNodeSource(gain);pa.setRefDistance(1.1);parent.add(pa);
  let started=false;
  const mute=()=>{gain.gain.cancelScheduledValues(ctx.currentTime);gain.gain.value=0;};
  return {
    mute,
    move(p,k){
      if(!started&&k>0){source.start();started=true;}
      if(!started)return;
      pa.position.copy(p);
      gain.gain.setTargetAtTime(k*.32,ctx.currentTime,.05);
      filter.frequency.value=250+1200*k;
    },
    dispose(){
      if(started)source.stop();
      source.disconnect();filter.disconnect();pa.disconnect();gain.disconnect();pa.gain.disconnect();
      pa.removeFromParent();
    },
  };
}
