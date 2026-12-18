import { PositionalAudio } from '@iwsdk/core';
import { audioOut } from '../kit.js';

// Short one-shots only. There is no sustained note, playback or backing track.
export function effects(listener,stage) {
  const shared=audioOut();
  if(!shared)return null;
  const ears=listener?.();
  const spatial=ears?.context?.state==='running';
  const ctx=spatial?ears.context:shared.ctx;
  const noise=shared.noise;
  const source=spatial?new PositionalAudio(ears):null;
  const master=spatial?ctx.createGain():shared.master;
  if(source) {
    source.setRefDistance(.85);
    source.setVolume(.52);
    source.setNodeSource(master);
    stage.add(source);
  }
  const live=new Set();
  function pop(i,hz,end,duration,volume,delay=0,air=false) {
    if (live.size>=24) return;
    const at=ctx.currentTime+delay;
    const src=air ? ctx.createBufferSource() : ctx.createOscillator();
    const amp=ctx.createGain();
    if (air) {
      src.buffer=noise;
      const filter=ctx.createBiquadFilter();
      filter.type='bandpass';
      filter.frequency.value=hz;
      src.connect(filter).connect(amp);
    } else {
      src.type=i===0 ? 'triangle' : 'sine';
      src.frequency.setValueAtTime(hz,at);
      src.frequency.exponentialRampToValueAtTime(end,at+duration*.66);
      src.connect(amp);
    }
    amp.connect(master);
    amp.gain.setValueAtTime(.0001,at);
    amp.gain.linearRampToValueAtTime(volume,at+.009);
    amp.gain.exponentialRampToValueAtTime(.0001,at+duration);
    live.add(src);
    src.onended=()=>{ live.delete(src);src.disconnect();amp.disconnect(); };
    src.start(at);
    src.stop(at+duration+.01);
  }
  function play(kind) {
    if(kind==='snatch') {
      pop(1,390,780,.127,.10);pop(1,480,1060,.162,.086,.136);
    }
    if(kind==='press')pop(0,303,87,.153,.17);
    if(kind==='grip')pop(1,120,618,.26,.091);
    if(kind==='split') {
      pop(0,648,68,.302,.19);
      for(let j=0;j<5;j++)pop(1,270+j*81,1030+j*152,.154,.081,.055*j);
    }
    if(kind==='pop')pop(1,890,322,.122,.113);
    if(kind==='stolen') {
      for(const delay of [.24,.4]) {
        pop(1,1280,0,.146,.154,delay,true);
        pop(0,198,91,.16,.105,delay);
      }
    }
    if(kind==='blocked'||kind==='rescued'||kind==='caught') {
      pop(1,208,618,.236,.13);
      pop(1,980,974,.32,.085,.197);
    }
    if(kind==='bell') {
      pop(1,850,850,.57,.11);
      pop(1,1275,1275,.85,.074,.138);
    }
    if(kind==='laugh')for(let i=0;i<4;i++)pop(1,630-i*35,270,.132,.128,i*.145);
  }
  return {
    play,
    update(s){source?.position.copy(s.body);},
    dispose() {
      for(const src of live)src.stop();
      live.clear();
      if(source) {
        source.disconnect();master.disconnect();source.removeFromParent();
      }
    },
  };
}
