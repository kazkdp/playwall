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
  let lastTarget=null, lastGold=0, lastLook=0, lastPour=-1, lastTwirl=0, nextToy=0;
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
      tone(ducks[i],1175,1175,.065,.38,1.34);
      tone(ducks[i],1760,1760,.042,.52,1.39);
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
      const [me,rival,mint]=race.ducks;
      if(jet.on && jet.target && jet.target!==lastTarget && t>=nextToy) {
        nextToy=t+.18;
        switch(jet.target.type) {
          case 'bell':
            tone(spray,1318,1316,.12,1.01);
            tone(spray,1977,1975,.054,.64);
            break;
          case 'gate':
            tone(spray,456,810,.067,.21,0,'triangle');
            tone(spray,812,1221,.067,.26,.076,'triangle');
            break;
          case 'mill':
            for(let j=0;j<6;j++) tone(spray,289,119,.094,.11,j*.071,'triangle');
            break;
          case 'flower':
            tone(spray,787,1470,.089,.33);
            break;
          case 'fountain': hiss(spray,2280,.28,.84); break;
        }
      }
      lastTarget=jet.on?jet.target:null;
      if(me.gold>lastGold) {
        tone(ducks[0],784,1047,.038,.22);
        tone(ducks[0],1175,1568,.041,.28,.08);
      }
      lastGold=me.gold;
      if(rival.look>lastLook) {
        squeak(1);
        for(let k=0;k<5;k++) hiss(ducks[1],4870,.12,.047,k*.08);
      }
      lastLook=rival.look;
      if(mint?.twirl>lastTwirl) squeak(2);
      lastTwirl=mint?.twirl??0;
      if(race.pour>=0 && lastPour<0) {
        tone(falls,128,267,.12,.47,0,'triangle');
        tone(falls,209,92,.091,.35,.19,'triangle');
        hiss(falls,1442,.44,1.42,.49);
        hiss(ducks[0],699,.38,1.11,.69);
      }
      lastPour=race.pour;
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
