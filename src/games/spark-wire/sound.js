import { audioOut } from '../kit.js';

// Fixed voices, including separate decays for all three strikes. The
// context, noise sample and fading game bus belong to PlayWall.
export function sound() {
  const out = audioOut();
  if (!out) return null;
  const { ctx, master, noise } = out;
  const voices = [];
  function voice(type) {
    const source = type === 'noise' ? ctx.createBufferSource() : ctx.createOscillator();
    const gain = ctx.createGain();
    gain.gain.value = 0;
    if (type === 'noise') {
      source.buffer = noise;
      source.loop = true;
    } else source.type = type;
    source.connect(gain).connect(master);
    source.start();
    const v = { source, env: gain.gain, freq: source.frequency, gain };
    voices.push(v);
    return v;
  }
  const hum = voice('sine'), crackle = voice('noise'), hiss = voice('noise');
  const zap = voice('sawtooth'), bass = voice('square'), ping = voice('sine');
  const bell = Array.from({ length: 6 }, () => voice('sine'));
  const chord = [voice('triangle'), voice('triangle'), voice('triangle')];

  function hit(v, hz, to, peak, decay, delay = 0) {
    const now = ctx.currentTime, t = now + delay;
    const { freq, env } = v;
    if (freq) {
      freq.cancelScheduledValues(now);
      freq.setValueAtTime(hz, t);
      freq.exponentialRampToValueAtTime(to, t + decay);
    }
    env.cancelScheduledValues(now);
    env.setValueAtTime(0, now);
    env.setValueAtTime(0, t);
    env.linearRampToValueAtTime(peak, t + .006);
    env.exponentialRampToValueAtTime(.0001, t + decay);
    env.setValueAtTime(0, t + decay + .005);
  }
  return {
    event(name) {
      if (name === 'grab') hit(ping, 280, 490, .105, .12);
      if (name === 'shock') {
        hit(zap, 149, 82, .27, .31);
        hit(bass, 82, 65, .115, .27);
        hit(hiss, 0, 0, .2, .25);
      }
      if (name === 'caught') {
        hit(zap, 920, 52, .24, .54);
        hit(bass, 155, 37, .16, .56, .075);
        hit(hiss, 0, 0, .185, .45);
      }
      if (name === 'freeze') {
        hit(ping, 1046, 1046, .16, .55);
        hit(bell[0], 1568, 1568, .18, .66, .08);
        hit(bell[1], 2093, 2093, .09, .75, .16);
      }
      if (name === 'win') {
        for (let i = 0; i < 3; i++) {
          hit(bell[2 * i], 1049, 1046, .245, 1.06, i * .217);
          hit(bell[2 * i + 1], 2781, 2773, .091, .55, i * .217);
        }
        hit(chord[0], 392, 392, .13, 1.1, .45);
        hit(chord[1], 494, 494, .12, 1.1, .45);
        hit(chord[2], 587, 587, .12, 1.1, .45);
      }
    },
    update(s, t) {
      const close = s.phase === 'race' && !s.freeze ? Math.max(0, 1 - (s.t - s.spark) / .2) : 0;
      const pulse = .58 + .42 * Math.sin(25 * t);
      const base = s.held && s.phase === 'race' ? .034 : 0;
      hum.freq.setTargetAtTime(102 + close * 218, ctx.currentTime, .035);
      hum.env.setTargetAtTime(base + .074 * pulse * close, ctx.currentTime, .025);
      crackle.env.setTargetAtTime(s.warning * (.015 + .032 * pulse), ctx.currentTime, .015);
    },
    dispose() {
      for (const { source, gain } of voices) {
        source.stop();
        source.disconnect();
        gain.disconnect();
      }
    },
  };
}
