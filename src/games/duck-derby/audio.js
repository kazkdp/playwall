import { PositionalAudio } from '@iwsdk/core';
import { audioOut } from '../kit.js';

// IWSDK's file source cannot play a synthesised stream. Route the synth
// into its head listener using three's panners. Only start on first update.
export function soundscape(parent,listener) {
  const ear=listener?.(), fallback=ear?null:audioOut();
  const ctx=ear?.context??fallback?.ctx;
  if (!ctx) return null;
  const voices=new Set(), outputs=[];
  const noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
  const data=noise.getChannelData(0);
  for(let i=0;i<data.length;i++) data[i]=Math.random()*2-1;
  function channel(x,y,z) {
    const gain=ctx.createGain();
    let source;
    if (ear) {
      source=new PositionalAudio(ear);
      source.setRefDistance(.85); source.setRolloffFactor(.82);
      source.position.set(x,y,z);
      source.setNodeSource(gain);
      parent.add(source);
    } else gain.connect(fallback.master);
    outputs.push({gain,source});
    return gain;
  }
  const falls=channel(-.46,.11,-1.51), spray=channel(0,0,0);
  const ducks=Array.from({length:4},()=>channel(0,0,0));
  function start(src,channel,filter,hz,peak,len,delay=0,end=hz) {
    const now=ctx.currentTime+delay;
    const amp=ctx.createGain();
    const node=filter?ctx.createBiquadFilter():src;
    if (filter) {
      node.type='bandpass'; node.Q.value=.75;
      src.buffer=noise; src.loop=true; src.connect(node);
    }
    node.frequency.setValueAtTime(hz,now);
    amp.gain.setValueAtTime(.0001,now);
    amp.gain.exponentialRampToValueAtTime(peak,now+(len ? .008 : .18));
    if(len){
      amp.gain.exponentialRampToValueAtTime(.0001,now+len);
      node.frequency.exponentialRampToValueAtTime(end,now+len*.86);
    }
    node.connect(amp); amp.connect(channel);
    voices.add(src);
    src.onended=()=>{voices.delete(src); src.disconnect(); node.disconnect(); amp.disconnect();};
    src.start(now);
    if(len) src.stop(now+len+.02);
    return node;
  }
  function tone(out,hz,end,vol,len,delay=0,type='sine'){
    const src=ctx.createOscillator(); src.type=type;
    start(src,out,false,hz,vol,len,delay,end);
  }
  function hiss(out,hz,vol,len=0,delay=0){
    return start(ctx.createBufferSource(),out,true,hz,vol,len,delay,hz*.31);
  }
  function squeak(i){
    const f=[720,542,927,641][i], out=ducks[i];
    tone(out,f*.78,f*1.39,.064,.097,0,'triangle');
    tone(out,f*1.39,f*.79,.051,.141,.06,'triangle');
  }
  hiss(falls,551,.103);
  hiss(falls,2784,.018);
  spray.gain.value=0;
  const nozzle=hiss(spray,3850,.135);
  hiss(spray,1060,.098);
  let tick=0, chirp=1.2, cooldown=0, plip=0, spraying=false, touching=false;
  if(ctx.state==='suspended') ctx.resume().catch(()=>{});
  return {
    splash(i) {
      if (cooldown>0) return;
      hiss(ducks[i],2520,.27,.28);
      tone(ducks[i],221,561,.074,.131);
      squeak(i);
      cooldown=.19;
    },
    start(){
      for(let i=0;i<7;i++) hiss(ducks[1],4890,.13,.049,.056*i);
      tone(ducks[0],783,784,.07,.165);
      tone(ducks[0],1047,1045,.071,.32,.145);
    },
    finish(i) {
      for (const [n,f] of [523,659,784,1047,988,1175,1568].entries()) {
        tone(ducks[i],f,f,.091,.397,n*.117,'triangle');
        tone(ducks[i],f/2,f/2,.09,.34,n*.117);
      }
      hiss(falls,1277,.19,1.42);
      squeak(i);
    },
    update(t,dt,race,jet,models) {
      outputs[1].source?.position.set(jet.x,jet.y,jet.z);
      for(let i=0;i<models.length;i++) outputs[i+2].source?.position.copy(models[i].obj.position);
      if (spraying!==jet.on || touching!==jet.contact) {
        spraying=jet.on; touching=jet.contact;
        spray.gain.setTargetAtTime(jet.on ? .77 : 0,ctx.currentTime,.026);
        nozzle.frequency.setTargetAtTime(jet.contact?1841:3470,ctx.currentTime,.045);
        if(touching) tone(ducks[0],350,761,.037,.128);
      }
      cooldown-=dt;
      if(t>tick && race.phase==='racing' && models[1].obj.visible) {
        hiss(ducks[1],3520,.054,.041);
        tone(ducks[1],1070,752,.013,.06);
        tick=t+.24;
      }
      if(t>chirp) {
        tone(falls,1580,2310,.024,.25);
        tone(falls,2020,1660,.021,.23,.18);
        chirp=t+4+Math.random()*5;
      }
      if(t>plip) {
        tone(falls,410+Math.random()*160,1040,.028,.173);
        plip=t+.23+Math.random()*.84;
      }
    },
    dispose(){
      for(const src of voices) { src.stop(); src.disconnect(); }
      voices.clear();
      for(const {source,gain} of outputs) {
        source?.disconnect(); source?.gain.disconnect(); source?.removeFromParent();
        gain.disconnect();
      }
    },
  };
}
