import { audioOut } from '../kit.js';

// Reusable voices on PlayWall's fading game bus. No new nodes on a hit.
export function sounds() {
  const out = audioOut();
  if (!out) return null;
  const { ctx, master, noise } = out;
  const voices = [];
  for (let i=0;i<12;i++) {
    const gain = ctx.createGain(), noisy = i>=9;
    const source = noisy ? ctx.createBufferSource() : ctx.createOscillator();
    let pitch;
    if (noisy) {
      source.buffer = noise; source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass'; pitch = filter.frequency;
      source.connect(filter); filter.connect(gain);
    } else {
      source.type = i%2 ? 'triangle' : 'sine';
      pitch = source.frequency; source.connect(gain);
    }
    gain.gain.value = 0; gain.connect(master); source.start();
    voices.push({source,pitch,gain});
  }
  let tone = 0, hiss = 0;
  function play(from,to,d,level,noisy=false) {
    const v = voices[noisy ? 9+hiss++%3 : tone++%9];
    const at = ctx.currentTime, k = .91+.18*Math.random(), amp = v.gain.gain;
    v.pitch.cancelScheduledValues(at);
    v.pitch.setValueAtTime(from*k,at);
    v.pitch.exponentialRampToValueAtTime(to*k,at+d);
    amp.cancelScheduledValues(at);
    amp.setValueAtTime(.0001,at);
    amp.linearRampToValueAtTime(level,at+.003);
    amp.exponentialRampToValueAtTime(.0001,at+d);
    amp.setValueAtTime(0,at+d+.001);
  }
  return {
    cue(type,i) {
      const level = i ? .052 : .135;
      switch (type) {
        case 'clack': play(520,165,.071,level); play(2450,950,.05,level,true); break;
        case 'snap': play(840,290,.062,level); break;
        case 'tick': play(1560,1150,.046,.036); break;
        case 'gulp': play(145,630,.154,level); break;
        case 'gold': play(1050,2150,.42,.08); break;
        case 'burst': play(400,4300,.56,.14,true); break;
        case 'sneeze': play(790,91,.33,.175); play(5600,460,.45,.38,true); break;
        case 'win': play(330,1300,.42,.15); play(900,5500,.35,.12,true); break;
      }
    },
    dispose() {
      for (const v of voices) {
        v.source.stop(); v.source.disconnect(); v.gain.disconnect();
      }
      voices.length = 0;
    },
  };
}
