import { audioOut } from '../kit.js';

const notes = [392, 494, 587, 659, 784, 880, 988, 1175];
const tune = [0, 2, 4, 2, 1, 3, 2, 0, 2, 4, 5, 6, 4, 3, 2, 1];
export function soundscape() {
  const bus = audioOut();
  if (!bus) return null;
  const { ctx, master, noise } = bus,
    out = ctx.createGain();
  out.gain.value = 0.56;
  out.connect(master);
  const sources = [];
  function voice(type, hz, gain, filter) {
    const osc = type === 'noise' ? ctx.createBufferSource() : ctx.createOscillator();
    if (type === 'noise') {
      osc.buffer = noise;
      osc.loop = true;
    } else {
      osc.type = type;
      osc.frequency.value = hz;
    }
    const amp = ctx.createGain();
    amp.gain.value = gain;
    if (filter) {
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = filter;
      osc.connect(f).connect(amp);
    } else osc.connect(amp);
    amp.connect(out);
    osc.start();
    sources.push(osc);
    return { osc, vol: amp.gain };
  }
  const surf = voice('noise', 0, 0.01, 630),
    sugar = voice('noise', 0, 0.001, 4110);
  const motor = voice('triangle', 78, 0.023),
    flock = Array.from({ length: 4 }, () => voice('sawtooth', 310, 0, 1350));
  const bells = Array.from({ length: 14 }, () => voice('sine', 440, 0));
  let next = 0,
    sheep = 0,
    beat = 0,
    wait = 0;
  function note(f, delay = 0, length = 0.3, gain = 0.13, end = f) {
    const v = bells[next++ % bells.length],
      time = ctx.currentTime + delay;
    v.osc.frequency.cancelScheduledValues(time);
    v.osc.frequency.setValueAtTime(f, time);
    v.osc.frequency.exponentialRampToValueAtTime(end, time + length);
    v.vol.cancelScheduledValues(time);
    v.vol.setValueAtTime(0.0001, time);
    v.vol.linearRampToValueAtTime(gain, time + 0.012);
    v.vol.exponentialRampToValueAtTime(0.0001, time + length);
  }
  function bleat(id, delay = 0) {
    const v = flock[sheep++ % 4],
      time = ctx.currentTime + delay,
      f = 283 + id * 31;
    v.osc.frequency.cancelScheduledValues(time);
    v.vol.cancelScheduledValues(time);
    v.vol.setValueAtTime(0, time);
    v.vol.linearRampToValueAtTime(0.071, time + 0.03);
    v.osc.frequency.setValueAtTime(f * 0.65, time);
    for (let i = 0; i < 8; i++) {
      v.osc.frequency.linearRampToValueAtTime(f * (1.21 - 0.04 * i + 0.085 * (i % 2)), time + 0.041 * (i + 1));
      v.vol.linearRampToValueAtTime(i % 2 ? 0.064 : 0.037, time + 0.041 * (i + 1));
    }
    v.vol.linearRampToValueAtTime(0, time + 0.405);
  }
  function bell(combo) {
    const f = notes[Math.min(combo + 1, 6)];
    note(f, 0, 0.51);
    note(f * 2.013, 0, 0.24, 0.045);
    note(f * 1.5, 0.098, 0.42);
  }
  return {
    bleat,
    bell,
    pop() {
      note(385, 0, 0.2, 0.2, 1330);
    },
    burst() {
      note(720, 0, 0.31, 0.21, 104);
      bleat(0, 0.13);
    },
    count() {
      for (let i = 0; i < 4; i++) note(i === 3 ? 1046 : 523, 0.7 * i, 0.29, 0.146);
    },
    finish() {
      for (let i = 0; i < 8; i++) note(notes[i], i * 0.112, 0.74, 0.16);
      for (let i = 0; i < 4; i++) bleat(i, i * 0.129 + 0.8);
      note(784, 1.46, 0.95);
      note(988, 1.46, 0.95);
      note(1175, 1.46, 0.95);
    },
    update(s, dt, t) {
      const time = ctx.currentTime,
        p = s.wind.speed;
      motor.osc.frequency.setTargetAtTime(62 + p * 112, time, 0.093);
      sugar.vol.setTargetAtTime(0.012 + 0.111 * p, time, 0.05);
      surf.vol.setTargetAtTime(0.045 + 0.023 * Math.sin(t * 1.5), time, 0.12);
      if (s.phase === 'playing') {
        wait -= dt;
        if (wait <= 0) {
          wait = s.elapsed > 33 ? 0.157 : s.elapsed > 19 ? 0.218 : 0.276;
          const f = notes[tune[beat % 16]];
          note(f, 0, 0.21, 0.046);
          if (beat % 2 === 0) note(beat % 8 === 0 ? 98 : 147, 0, 0.26, 0.083);
          beat++;
        }
      }
    },
    dispose() {
      for (const node of sources) {
        node.stop();
        node.disconnect();
      }
      out.disconnect();
    },
  };
}
