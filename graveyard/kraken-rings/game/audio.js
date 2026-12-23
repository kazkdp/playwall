import { PositionalAudio } from '@iwsdk/core';
import { audioOut } from '../kit.js';

// Four bars in G, answered by a variation. Each step is a swinging
// eighth note. Leave space for the player's own pentatonic score melody.
const scale=[392,440,494,587.33,659.25,784,880,987.77,1174.66];
const chords=[
  [98,246.94,293.66,392], [82.41,196,246.94,329.63],
  [130.81,196,261.63,329.63], [110,220,293.66,369.99],
];
const tune=[
  3,0,5,0,4,0,2,0,   0,2,3,0,1,0,0,0,
  1,0,3,0,5,4,0,0,   0,1,2,0,4,0,0,0,
  0,3,5,0,6,0,4,0,   5,0,0,3,0,2,0,0,
  1,0,3,0,5,0,4,3,   0,2,0,4,0,1,0,0,
];

// Build a short reusable mallet, plucked string, bass and hardwood knock.
// Slightly inharmonic partials decay independently, as on physical bars.
function instrument(ctx,hz,seconds,partials){
  const rate=24000;
  const buffer=ctx.createBuffer(1,Math.ceil(rate*seconds),rate);
  const pcm=buffer.getChannelData(0);
  for(const [ratio,strength,decay] of partials) {
    const w=2*Math.PI*hz*ratio/rate, damp=Math.exp(-1/(rate*decay));
    let a=strength;
    for(let i=0;i<pcm.length;i++,a*=damp) pcm[i]+=a*Math.sin(w*i);
  }
  for(let j=0;j<96;j++){
    pcm[j]*=j/96;
    pcm[pcm.length-1-j]*=j/96;
  }
  return {buffer,hz};
}

// The IWSDK listener carries the live Web Audio mix. Three positional
// emitters localise the character and the most recent ring on each side.
export function band(root,listener) {
  const ear=listener?.(), fallback=ear?null:audioOut(), ctx=ear?.context??fallback?.ctx;
  if(!ctx) return null;
  const active=new Set(), outputs=[];
  const destination=ear?.getInput()??fallback.master;
  function bus(level,target=destination){
    const gain=ctx.createGain(); gain.gain.value=level;
    gain.connect(target);outputs.push(gain);
    return gain;
  }
  const mix=bus(.76), music=bus(.01,mix), shore=bus(.64,mix);
  const emitters=[];
  function emitter(x,y,z){
    if(!ear) return mix;
    const input=ctx.createGain(), speaker=new PositionalAudio(ear);
    speaker.setRefDistance(.95); speaker.setRolloffFactor(.48);
    speaker.setVolume(.84); speaker.setNodeSource(input);
    speaker.position.set(x,y,z); root.add(speaker);
    emitters.push(speaker); outputs.push(input);
    return input;
  }
  const voice=emitter(0,0,-.39);
  const sides=[emitter(-.28,-.21,.22),emitter(.28,-.21,.22)];
  function local(p) {
    if(!p || !ear) return mix;
    const side=p.x<0?0:1;
    emitters[side+1].position.copy(p);
    return sides[side];
  }

  const pan=instrument(ctx,493.88,.79,[[1,.65,.151],[2.01,.19,.083],[3.99,.14,.033],[5.32,.079,.015]]);
  const strings=instrument(ctx,294,.43,[[1,.46,.089],[2,.26,.055],[3,.13,.05],[4.03,.051,.031],[6.1,.039,.008]]);
  const bass=instrument(ctx,110,.62,[[1,.57,.146],[2,.28,.091],[3,.094,.061]]);
  const knock=instrument(ctx,450,.177,[[1,.49,.026],[1.61,.23,.022],[2.32,.16,.018],[4.9,.105,.009]]);
  const noise=ctx.createBuffer(2,72000,24000);
  for(let ch=0;ch<2;ch++){
    const pcm=noise.getChannelData(ch);
    for(let i=0;i<pcm.length;i++) pcm[i]=Math.random()*2-1;
  }

  // Track scheduled sources as well as sounding ones. No timer can fire
  // after the portal closes and the SDK's listener stays connected.
  function play(src,amp,out,delay,filter=null){
    const node=filter??src;
    if(filter) src.connect(filter);
    node.connect(amp);amp.connect(out);
    active.add(src);
    src.onended=()=>{
      active.delete(src); src.disconnect(); filter?.disconnect(); amp.disconnect();
    };
    src.start(ctx.currentTime+delay);
  }
  function note(inst,freq,level,delay=0,out=mix) {
    const src=ctx.createBufferSource(), amp=ctx.createGain();
    src.buffer=inst.buffer;
    src.playbackRate.value=freq/inst.hz;
    amp.gain.value=level;
    play(src,amp,out,delay);
  }
  function sweep(start,end,length,level,delay=0,out=mix,type='sine'){
    const at=ctx.currentTime+delay, air=type==='noise';
    const src=air?ctx.createBufferSource():ctx.createOscillator();
    const filter=air?ctx.createBiquadFilter():null;
    if(air){
      src.buffer=noise; filter.type='bandpass'; filter.Q.value=.74;
      src.loop=!length;
    } else src.type=type;
    const f=(filter??src).frequency;
    f.setValueAtTime(start,at);
    const amp=ctx.createGain();
    amp.gain.setValueAtTime(.00001,at);
    amp.gain.linearRampToValueAtTime(level,at+(length?Math.min(.019,length*.103):.83));
    if(length){
      f.exponentialRampToValueAtTime(end,at+length*.71);
      amp.gain.exponentialRampToValueAtTime(.00001,at+length);
    }
    play(src,amp,out,delay,filter);
    if(length) src.stop(at+length+.01);
  }
  function bubble(out,f,delay=0,level=.075){
    sweep(f*.59,f*1.22,.095,level,delay,out);
    sweep(f*1.25,f*2,.046,level*.24,delay,out);
  }
  function laugh(happy){
    const pitch=happy?470:328;
    for(let i=0;i<3;i++){
      const f=pitch*(i===1?1.19:i===2?.91:1);
      sweep(f,f*.65,.181,.058,i*.122,voice,'triangle');
      sweep(f*2.01,f*1.67,.12,.014,i*.122+.011,voice);
    }
    bubble(voice,pitch*1.26,.32,.041);
  }

  // The music bus dips for feedback. A new hit extends the dip instead
  // of multiplying the attenuation or repeatedly snapping the gain.
  function duck(seconds){
    const at=ctx.currentTime;
    music.gain.cancelScheduledValues(at);
    music.gain.setTargetAtTime(.26,at,.023);
    music.gain.setTargetAtTime(.71,at+seconds,.102);
  }
  function groove(step,delay,fast){
    const bar=(step>>3)%4, i=step%8, chord=chords[bar];
    const f=tune[step%tune.length];
    if(f) note(pan,scale[f-1],.063,delay,music);
    if(i===0 || i===4 || i===7) note(bass,chord[0]*(i===4?1.5:1),i===7?.062:.116,delay,music);
    if(i===2 || i===5 || (fast&&i===7)){
      for(let k=1;k<=3;k++) note(strings,chord[k],.044,delay+.012*k,music);
    }
    if(i===0 || i===3 || i===6) note(knock,i===0?204:312,.048,delay,music);
    if(i%2 || fast) sweep(6150,3600,.082,i%2?.039:.018,delay,music,'noise');
  }

  sweep(473,473,0,.067,0,shore,'noise');
  sweep(2100,2100,0,.021,.08,shore,'noise');
  // A long, quiet swell can breathe independently of the music, even
  // before the first pickup. Keep this LFO out of the audible path.
  const swell=ctx.createOscillator(), depth=ctx.createGain();
  swell.frequency.value=.213; depth.gain.value=.19;
  swell.connect(depth);depth.connect(shore.gain);swell.start();
  if(ctx.state==='suspended' && !('startRendering' in ctx)) ctx.resume().catch(()=>{});
  let step=0,next=0,gull=ctx.currentTime+2,splashAt=0,riseAt=0,playing=false,disposed=false;
  return {
    event(name,s,r,h){
      const out=local(name==='grab'?h?.pos:r?.p??r?.base);
      switch(name){
        case 'grab':
          note(knock,538,.18,0,out);note(knock,817,.078,.03,out);break;
        case 'throw':
          sweep(1900,528,.226,.072,0,out,'noise');break;
        case 'wood':
          note(knock,274,.255,0,out);note(knock,427,.084,.047,out);
          laugh(false);break;
        case 'rise':
          if(s.clock>=riseAt){
            bubble(out,510);bubble(out,680,.077,.049);
            sweep(910,2710,.29,.072,0,out,'noise');riseAt=s.clock+.16;
          }
          break;
        case 'pop':
          bubble(out,840);note(knock,700,.082,0,out);break;
        case 'splash':
          if(s.clock>=splashAt){
            sweep(2860,360,.39,.159,0,out,'noise');
            bubble(out,430,.016);bubble(out,711,.086,.048);bubble(out,581,.17,.031);
            splashAt=s.clock+.42;
            if(s.face==='smirk') sweep(304,504,.31,.038,0,voice,'triangle');
          }
          break;
        case 'tick':
          note(knock,384,.132); note(pan,scale[2+Math.floor(s.age/.7)],.104);break;
        case 'play':
          next=ctx.currentTime;step=0;
          note(pan,784,.16);note(pan,1175,.112,.098);break;
        case 'prize':
          bubble(out,680);laugh(true);break;
        case 'score': case 'triple': {
          duck(.235);
          note(knock,355,.161,0,out);
          const rootNote=scale[Math.min(8,s.combo)];
          note(pan,rootNote,.194,0,out);note(pan,rootNote*1.5,.099,.084,out);
          if(r.gold) {
            note(pan,1568,.086,.16,out);
            note(pan,1976,.069,.225,out);
          }
          if(name==='triple') {
            for(let j=2;j<7;j++) note(pan,scale[j],.115,j*.067);
            laugh(true);
          } else sweep(323,676,.236,.035,.054,voice);
          break;
        }
        case 'dance':
          for(const [j,f] of [392,494,587,784,659,880].entries()) note(pan,f,.126,j*.11);
          note(knock,201,.194,.3,voice);sweep(330,1047,.48,.062,.335,voice,'triangle');
          break;
        case 'reveal':
          for(const [j,f] of [392,587,784,988,1175,1568].entries()) note(pan,f,.119,.056*j);
          sweep(1800,5350,.71,.057,0,voice,'noise');laugh(true);
          break;
      }
    },
    update(s){
      const now=ctx.currentTime;
      if(now>=gull){
        sweep(1250,1850,.156,.014,.03,voice);
        sweep(1770,1060,.303,.013,.158,voice);
        gull=now+6+Math.random()*6;
      }
      const on=s.tracking && (s.phase==='play'||s.phase==='practice'||s.phase==='lesson');
      if(playing!==on) {
        playing=on;
        music.gain.cancelScheduledValues(now);
        music.gain.setTargetAtTime(on?.71:.001,now,on?.082:.049);
        next=now;
      }
      if(!on) return;
      if(next<now-.09)next=now;
      const fast=s.time>=25;
      while(next<now+.102){
        const delay=Math.max(0,next-now);
        groove(step,delay,fast);
        next+=(fast?.226:.267)*(step%2?.91:1.09);
        step++;
      }
    },
    dispose(){
      if(disposed)return;
      disposed=true;
      swell.stop();swell.disconnect();depth.disconnect();
      for(const src of active){src.stop();src.disconnect();}
      active.clear();
      for(const source of emitters){
        source.disconnect();source.gain.disconnect();source.removeFromParent();
      }
      for(const gain of outputs)gain.disconnect();
    },
  };
}
