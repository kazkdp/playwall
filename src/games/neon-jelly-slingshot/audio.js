import { audioOut, PENTA } from '../kit.js';

// Short-lived voices share the game's fader. The rubber creak is continuous,
// with pitch under hand control and a ridged, speed-sensitive envelope.
export function sounds() {
  const out = audioOut();
  if (!out) return null;
  const { ctx, master, noise } = out;
  const voices = new Set();
  const bus = ctx.createGain();
  bus.gain.value = .74;
  bus.connect(master);
  const rubber = ctx.createOscillator(), level = ctx.createGain();
  rubber.type = 'triangle'; level.gain.value = 0;
  rubber.connect(level).connect(bus); rubber.start();
  let last = 0;
  function voice(from,to,duration,peak,delay=0,type='sine') {
    const at = ctx.currentTime+delay, gain = ctx.createGain();
    const wet = type === 'noise';
    const src = wet ? ctx.createBufferSource() : ctx.createOscillator();
    const filter = wet ? ctx.createBiquadFilter() : null;
    if (wet) {
      src.buffer = noise;
      filter.type = 'bandpass'; filter.Q.value = 1.4;
      src.connect(filter);
    } else src.type = type;
    const node = filter ?? src;
    node.frequency.setValueAtTime(from,at);
    node.frequency.exponentialRampToValueAtTime(to,at+duration);
    gain.gain.setValueAtTime(.0001,at);
    gain.gain.exponentialRampToValueAtTime(peak,at+.005);
    gain.gain.exponentialRampToValueAtTime(.0001,at+duration);
    node.connect(gain).connect(bus);
    voices.add(src);
    src.onended = () => {
      voices.delete(src); src.disconnect(); filter?.disconnect(); gain.disconnect();
    };
    src.start(at); src.stop(at+duration+.01);
  }
  function mallet(i,delay) {
    const f = PENTA[i];
    voice(f,f,.45,.24,delay);
    voice(f*3.92,f*3.92,.095,.063,delay);
  }
  return {
    draw(pull) {
      if (!pull && !last) return;
      const time = ctx.currentTime;
      const slip = Math.min(1,Math.abs(last-pull)*62);
      rubber.frequency.setTargetAtTime(105+pull*380+9*Math.sin(pull*137),time,.024);
      level.gain.setTargetAtTime(pull*(.022+slip*.085)*(.72+.28*Math.cos(pull*139)),time,.013);
      last = pull;
    },
    launch(pull) {
      voice(230+160*pull,48,.39,.59,0,'triangle');
      voice(119,36,.32,.50); voice(2100,280,.105,.32,0,'noise');
    },
    impact(streak,big) {
      voice(3200,210,.26,.64,0,'noise');
      voice(350,57,.17,.38);
      for (let i=0;i<5;i++) voice(260+i*84,840+i*126,.069,.12,.019*i);
      if (streak) {
        const key = Math.min(6,streak-1);
        mallet(key,.034); mallet(key+1,.106);
        if (big) mallet(key+3,.176);
      }
    },
    clear() {
      for (let i=0;i<4;i++) mallet(i*2+2,.23+.105*i);
    },
    dispose() {
      rubber.stop(); rubber.disconnect(); level.disconnect();
      for (const src of voices) src.stop();
      voices.clear(); bus.disconnect();
    },
  };
}
