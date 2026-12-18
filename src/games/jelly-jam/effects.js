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
    chime(kind,i=1) {
      if (kind==='glass') {
        pop(i,1230,2290,.132,.038);
        pop(i,1890,0,.19,.032,0,true);
      }
      if (kind==='pass') pop(1,388,890,.274,.113);
      if (kind==='boost') pop(2,314,1800,.339,.105);
      if (kind==='pad') {
        pop(2,616+i*220,211,.102,.107);
        pop(2,260+i*122,758,.16,.057,.056);
      }
      if (kind==='seat' && i===1) {
        pop(1,800,697,.22,.064);
        pop(1,812,734,.29,.083,.175);
        pop(1,1540,0,.26,.045,.16,true);
      }
      if (kind==='sneeze') pop(0,1920,0,.28,.16,0,true);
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
