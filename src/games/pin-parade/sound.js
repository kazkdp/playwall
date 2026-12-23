import { audioOut } from '../kit.js';
import { clamp } from './lane.js';

// Short pitched wood modes, felt, and a speed-controlled noise bed, all
// routed through PlayWall's own fading game channel.
export function orchestra() {
  const out = audioOut();
  if (!out) return;
  const { ctx, noise, master } = out,
    bus = ctx.createGain(),
    playing = new Set();
  bus.gain.value = 0.78;
  bus.connect(master);
  const roll = ctx.createBufferSource(),
    filter = ctx.createBiquadFilter(),
    volume = ctx.createGain();
  roll.buffer = noise;
  roll.loop = true;
  filter.type = 'lowpass';
  filter.Q.value = 3;
  volume.gain.value = 0;
  roll.connect(filter).connect(volume).connect(bus);
  roll.start();
  let nextStep = 0,
    impact = 0,
    cry = 0;
  function voice(f, to, d, amp, delay = 0, type = 'sine', pan = 0) {
    if (playing.size >= 48) return;
    const a = ctx.currentTime + delay,
      g = ctx.createGain(),
      stereo = ctx.createStereoPanner();
    const hiss = type === 'noise';
    const source = hiss ? ctx.createBufferSource() : ctx.createOscillator();
    let pitch;
    if (hiss) {
      source.buffer = noise;
      const body = ctx.createBiquadFilter();
      body.type = 'bandpass';
      body.Q.value = 1.3;
      source.connect(body).connect(g);
      pitch = body.frequency;
    } else {
      source.type = type;
      source.connect(g);
      pitch = source.frequency;
    }
    pitch.setValueAtTime(f, a);
    pitch.exponentialRampToValueAtTime(to, a + d);
    g.gain.setValueAtTime(0.0001, a);
    g.gain.linearRampToValueAtTime(amp, a + Math.min(0.009, d * 0.13));
    g.gain.exponentialRampToValueAtTime(0.0001, a + d);
    stereo.pan.value = clamp(pan, -1, 1);
    g.connect(stereo).connect(bus);
    playing.add(source);
    source.onended = () => {
      playing.delete(source);
      source.disconnect();
      stereo.disconnect();
    };
    source.start(a);
    source.stop(a + d + 0.01);
  }
  function brass(notes, beat) {
    notes.forEach((n, i) => {
      voice(n * 0.975, n, 0.32, 0.115, i * beat, 'triangle');
      voice(n * 1.495, n * 1.5, 0.25, 0.055, i * beat + 0.012);
    });
  }
  function cheer() {
    for (let j = 0; j < 5; j++)
      voice(380 + j * 160, 1360 + j * 85, 0.77, 0.092, j * 0.047, 'noise', j * 0.34 - 0.68);
    voice(750, 1680, 0.48, 0.047, 0.11);
  }
  return {
    event(name, p, k) {
      const pan = (p?.x ?? 0) * 2.3,
        r = 0.86 + Math.random() * 0.29,
        now = ctx.currentTime;
      switch (name) {
        case 'pickup':
          voice(280, 620, 0.084, 0.09, 0, 'sine', pan);
          break;
        case 'roll':
          voice(123, 56, 0.21, 0.2, 0.1, 'sine', pan);
          voice(720, 230, 0.16, 0.27, 0.11, 'noise', pan);
          break;
        case 'return':
          voice(430 * r, 135, 0.14, 0.28, 0, 'noise', pan);
          voice(760, 620, 0.065, 0.066, 0.035, 'triangle', pan);
          voice(177, 154, 0.095, 0.092, 0.074, 'sine', pan);
          break;
        case 'clack': {
          if (now < impact) break;
          impact = now + 0.015;
          const a = clamp(k * 0.095, 0.047, 0.245);
          voice(244 * r, 161 * r, 0.116, a, 0, 'sine', pan);
          voice(788 * r, 643 * r, 0.071, a * 0.64, 0.003, 'triangle', pan);
          voice(3600 * r, 726, 0.08, a * 1.6, 0.006, 'noise', pan);
          voice(344 * r, 222, 0.085, a * 0.45, 0.032 * r, 'sine', pan);
          break;
        }
        case 'fall':
        case 'laugh':
        case 'gold':
          if (now >= cry) {
            voice(890 * r, 430 * r, 0.134, 0.06, 0, 'triangle', pan);
            voice(550 * r, 980 * r, 0.107, 0.052, 0.073, 'sine', pan);
            cry = now + 0.133;
          }
          if (name === 'gold') brass([1046, 1318, 1568], 0.061);
          else if (k > 1) {
            const f = 523 * 2 ** (Math.min(k, 10) / 9);
            voice(f, f, 0.21, 0.067, 0.025 * k);
          }
          break;
        case 'tick':
          voice(432, 401, 0.13, 0.13);
          break;
        case 'go':
          brass([523, 784], 0.08);
          break;
        case 'strike':
          brass([660, 784, 1047, 1318], 0.069);
          cheer();
          break;
        case 'fanfare':
          brass([147, 147, 196, 294, 233, 330], 0.17);
          voice(125, 42, 0.78, 0.26);
          break;
        case 'bossHit':
          voice(186, 41, 0.39, 0.28);
          voice(322 * k, 164, 0.4, 0.128, 0, 'triangle');
          break;
        case 'royal':
          brass([330, 440, 554, 659, 880, 1108, 1318], 0.091);
          cheer();
          break;
        case 'wind':
          brass([1175, 988, 784, 988], 0.081);
          break;
        case 'finish':
          brass([392, 494, 587, 784, 988, 784], 0.148);
          cheer();
          break;
      }
    },
    update(s, tracked) {
      const now = ctx.currentTime;
      let fastest = 0;
      for (const b of s.balls)
        if (tracked && b.mode === 'roll') fastest = Math.max(fastest, Math.hypot(b.vx, b.vz));
      volume.gain.setTargetAtTime(fastest * 0.095, now, 0.046);
      filter.frequency.setTargetAtTime(87 + fastest * 79, now, 0.04);
      roll.playbackRate.value = 0.41 + fastest * 0.24;
      if (now > nextStep && (s.pins.some((p) => p.mode === 'walk') || s.wind)) {
        const deep = s.boss > 0;
        voice(deep ? 110 : 246, deep ? 48 : 106, 0.084, deep ? 0.108 : 0.045);
        voice(1400 + Math.random() * 500, 650, 0.064, 0.065, 0.016, 'noise');
        nextStep = now + (deep ? 0.34 : s.wind ? 0.158 : 0.245);
      }
    },
    dispose() {
      roll.stop();
      roll.disconnect();
      bus.disconnect();
      for (const source of playing) source.stop();
      playing.clear();
    },
  };
}
