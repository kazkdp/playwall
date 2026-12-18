// Short one-shots only. There is no sustained note, playback or backing track.
export function effects({ctx,noise,outputs,master}) {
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
    amp.connect(outputs?.[i] ?? master);
    amp.gain.setValueAtTime(.0001,at);
    amp.gain.linearRampToValueAtTime(volume,at+.009);
    amp.gain.exponentialRampToValueAtTime(.0001,at+duration);
    live.add(src);
    src.onended=()=>{ live.delete(src);src.disconnect();amp.disconnect(); };
    src.start(at);
    src.stop(at+duration+.01);
  }
  return {
    bounce(i,perfect,giant) {
      const f=[90,201,372][i]*(giant ? .72 : 1);
      pop(i,f,2.65*f,.28,.14,.055);
      pop(i,2.3*f,1.6*f,.19,.074,.162);
      if (perfect) pop(i,1350,1880,.24,.077,.215);
    },
    chime(kind) {
      if (kind==='sneeze') pop(0,1920,0,.28,.16,0,true);
      if (kind==='oops') pop(1,295,181,.26,.087);
      if (kind==='seat' || kind==='win') {
        pop(1,640,890,.21,.088);
        pop(2,850,1260,.22,.07,.098);
      }
      if (kind==='win') {
        for(let i=0;i<12;i++) pop(i%3,1120+i*102,0,.14,.073,i*.076,true);
      }
    },
    hush() {
      for (const src of live) src.stop();
      live.clear();
    },
  };
}
