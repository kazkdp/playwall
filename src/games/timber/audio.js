import { audioOut } from '../kit.js';

const SCALES = [
  [261.63, 293.66, 329.63, 392, 440],
  [261.63, 329.63, 369.99, 392, 493.88],
  [293.66, 329.63, 392, 440, 523.25],
  [349.23, 440, 523.25, 659.25, 783.99],
];
// Low and high fundamental, first and second formants, in worker order.
const VOWELS = [
  [210, 290, 520, 1150], [520, 780, 420, 2450],
  [185, 245, 380, 920], [340, 490, 680, 1850],
];
const FINALE = [0, 2, 3, 5, 4, 6, 7, 8, 5, 3, 2, 4, 5, 7, 8, 10];
const CHORD = [261.63, 523.25, 196, 392];

export function pitch(index, degree) {
  return SCALES[index][degree % 5] * 2 ** Math.min(3, Math.floor(degree / 5));
}

// A fixed bank on the wall's shared output. After the first update, even
// long cascades only schedule AudioParams on existing voices.
export function foley(mood, output = audioOut) {
  let ctx, bus, breeze, hum, root, fifth, filter, strain;
  let armed = false, sounding = false, tick = 0, vortex = false;
  const whip = [];
  const tones = [], noise = [], metal = [], melody = [], vocals = [];
  function start() {
    armed = true;
    const out = output();
    if (!out) return;
    ctx = out.ctx;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    bus = ctx.createGain();
    bus.gain.value = .64;
    bus.connect(out.master);
    function voice(type) {
      const amp = ctx.createGain();
      amp.gain.value = 0;
      amp.connect(bus);
      const hiss = type === 'noise';
      const src = hiss ? ctx.createBufferSource() : ctx.createOscillator();
      const filter = hiss ? ctx.createBiquadFilter() : null;
      let f1, f2;
      if (type === 'vowel' || type === 'harmony') {
        src.type = type === 'vowel' ? 'sawtooth' : 'triangle';
        f1 = ctx.createBiquadFilter();
        f2 = ctx.createBiquadFilter();
        f1.type = f2.type = 'bandpass';
        f1.Q.value = 3.2; f2.Q.value = 5;
        src.connect(f1).connect(amp);
        src.connect(f2).connect(amp);
      } else if (hiss) {
        src.buffer = out.noise;
        src.loop = true;
        filter.type = 'bandpass';
        filter.Q.value = 1.6;
        src.connect(filter).connect(amp);
      } else {
        src.type = 'sine';
        src.connect(amp);
      }
      let mod, depth;
      if (type === 'fm') {
        mod = ctx.createOscillator();
        depth = ctx.createGain();
        depth.gain.value = 0;
        mod.connect(depth).connect(src.frequency);
        mod.start();
      }
      src.start();
      return { src, amp, filter, f1, f2, mod, depth, freq: (filter || src).frequency, until: 0 };
    }
    for (let i = 0; i < 13; i++) tones.push(voice('tone'));
    for (let i = 0; i < 5; i++) noise.push(voice('noise'));
    for (let i = 0; i < 3; i++) metal.push(voice('fm'));
    for (let i = 0; i < 3; i++) melody.push(voice('tone'));
    for (let i = 0; i < 2; i++) vocals.push(voice('vowel'));
    for (let i = 0; i < 2; i++) vocals.push(voice('harmony'));
    whip.push(voice('noise'));
    whip[0].filter.type = 'highpass';
    root = ctx.createOscillator();
    fifth = ctx.createOscillator();
    root.type = 'sawtooth';
    fifth.type = 'triangle';
    root.detune.value = -8;
    fifth.detune.value = 7;
    root.frequency.value = pitch(mood.index, 0);
    fifth.frequency.value = root.frequency.value * 1.5;
    filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 2.4;
    filter.frequency.value = 520;
    strain = ctx.createGain();
    strain.gain.value = 0;
    filter.connect(strain).connect(bus);
    root.connect(filter);
    fifth.connect(filter);
    root.start();
    fifth.start();
    breeze = voice('noise');
    breeze.freq.value = 460;
    breeze.filter.Q.value = .66;
    breeze.amp.gain.setTargetAtTime(.012, ctx.currentTime, .7);
    hum = voice('fm');
    hum.freq.value = 392;
    hum.mod.frequency.value = 587.33;
    hum.depth.gain.value = 80;
  }

  function note(bank, f, end, volume, length, delay = 0, attack = .004) {
    let v = bank[0];
    for (let i = 1; i < bank.length; i++) if (bank[i].until < v.until) v = bank[i];
    const t = ctx.currentTime + delay;
    // Keep earlier scheduled notes on this voice when sequencing a fanfare.
    const now = bank === melody ? t : ctx.currentTime;
    v.until = t + length;
    const gain = v.amp.gain;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(.0001, now);
    gain.setValueAtTime(.0001, t);
    gain.exponentialRampToValueAtTime(volume, t + attack);
    gain.exponentialRampToValueAtTime(.0001, v.until);
    gain.setValueAtTime(0, v.until + .002);
    v.freq.cancelScheduledValues(now);
    v.freq.setValueAtTime(f, t);
    v.freq.exponentialRampToValueAtTime(end, v.until);
    if (v.mod) {
      v.mod.frequency.setValueAtTime(f * 1.417, t);
      v.depth.gain.cancelScheduledValues(now);
      v.depth.gain.setValueAtTime(f * 1.65, t);
      v.depth.gain.exponentialRampToValueAtTime(3, t + length * .6);
    }
  }

  function syllable(v, id, t, length, start, end, volume) {
    const profile = VOWELS[id], low = profile[0], range = profile[1] - low;
    v.until = t + length;
    v.f1.frequency.cancelScheduledValues(t);
    v.f2.frequency.cancelScheduledValues(t);
    v.f1.frequency.setValueAtTime(profile[2], t);
    v.f2.frequency.setValueAtTime(profile[3], t);
    v.freq.cancelScheduledValues(t);
    v.freq.setValueAtTime(low + start * range, t);
    v.freq.exponentialRampToValueAtTime(low + end * range, t + length * .73);
    v.freq.linearRampToValueAtTime(low + end * range * .72, v.until);
    const gain = v.amp.gain;
    gain.cancelScheduledValues(t);
    gain.setValueAtTime(0, t);
    gain.linearRampToValueAtTime(volume, t + length * .15);
    gain.linearRampToValueAtTime(volume * .79, t + length * .64);
    gain.linearRampToValueAtTime(0, v.until);
  }

  // The two pairs answer one another. Leave a little space for a launch
  // already in progress, without allowing old calls to queue for seconds.
  function sing(event, id) {
    const now = ctx.currentTime;
    if (event === 'whee') {
      const v = vocals[id % 2];
      syllable(v, id, Math.max(now, Math.min(now + .22, v.until + .006)), .27, 0, 1, .25);
      return;
    }
    const start = event === 'cheer' ? now + .18 : now;
    for (let i = 0; i < 4; i++) {
      const v = vocals[i % 2];
      if (event === 'giggle') {
        const t = start + i * .114;
        syllable(v, i, t, .086, .27, .97, .22);
        syllable(v, i, t + .11, .103, .8, .18, .21);
      } else if (event === 'gasp') {
        syllable(v, i, start + i * .064, .12, 0, 1, .19);
      } else if (event === 'ooh') {
        // Cog/Pip settle on C4/C5, Bramble/Tumble on G3/G4.
        const vowel = VOWELS[i], hz = i < 2 ? 261.63 : 196;
        const end = (hz * (1 + i % 2) - vowel[0]) / (vowel[1] - vowel[0]);
        syllable(v, i, start + (i >> 1) * .39, .38, 0, end, .24);
      } else syllable(v, i, start + i * .109, .21, .12, 1, .26);
    }
  }

  function silence() {
    if (!sounding) return;
    const now = ctx.currentTime, gain = strain.gain;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(gain.value, now);
    gain.linearRampToValueAtTime(0, now + .03);
    sounding = false;
    tick = 0;
  }

  function play(event, value = 0, kind) {
    if (!ctx) return;
    const key = mood.index;
    switch (event) {
      case 'gasp': case 'ooh': case 'whee': case 'cheer': case 'giggle':
        sing(event, value);
        break;
      case 'crown':
        note(tones, 106, 34, .48, .74, 0, .015);
        note(metal, 148, 110, .23, 1.26);
        note(tones, pitch(key, 8), pitch(key, 8), .107, .94, .045);
        break;
      case 'charm':
        for (let i = 0; i < 3; i++) {
          const f = pitch(key, 6 + value % 3 + i * 2);
          note(tones, f, f, .078, .35, .27 + i * .072);
        }
        break;
      case 'firework':
        note(tones, 590 + value * 37, 2310, .055, .32, 0, .23);
        note(noise, 2700, 310, .18, .19, .32);
        note(tones, 146, 42, .16, .18, .32);
        note(noise, 4510, 2490, .088, .14, .38);
        break;
      case 'finale':
        for (let i = 0; i < FINALE.length; i++) {
          const f = pitch(key, FINALE[i]);
          note(melody, f, f, .139, i === 15 ? .57 : .3, .119 * i);
        }
        // Two answering pairs open into a sustained four-part chord.
        for (let i = 0; i < 4; i++) {
          const v = vocals[i], profile = VOWELS[i];
          const root = (CHORD[i] - profile[0]) / (profile[1] - profile[0]);
          syllable(v, i, ctx.currentTime + .13 + i * .162, .41, 0, root, .24);
          syllable(v, i, ctx.currentTime + 1.04, .38, .1, root, .19);
          syllable(v, i, ctx.currentTime + 1.49, .76, .05, root, .22);
        }
        break;
      case 'whistle':
        note(tones, 1690, 1860, .079, .085);
        note(tones, 2160, 2030, .066, .16, .097);
        note(noise, 2600, 2250, .028, .18);
        break;
      case 'lock':
        note(metal, 198, 115, .30, .16);
        note(noise, 2600, 950, .18, .052);
        note(tones, pitch(key, 8), pitch(key, 8), .14, .36, .021);
        break;
      case 'charge':
        note(metal, pitch(key, 5), pitch(key, 5), .18, .38);
        note(tones, pitch(key, 5) * 1.5, pitch(key, 5) * 1.5, .13, .45, .026);
        break;
      case 'snap':
        silence();
        note(tones, 112, 44, .22 + .34 * value, .26);
        note(whip, 2200, 7200, .09 + .12 * value, .24, 0, .025);
        if (kind) {
          for (let i = 0; i < 4; i++) {
            const freq = pitch(key, 5 + i * 2);
            note(tones, freq, freq, .114, .51, i * .04);
            note(tones, freq * 2.01, freq * 2, .043, .23, i * .04);
          }
        }
        break;
      case 'rhythm': {
        const f = pitch(key, Math.min(8, value));
        note(tones, 182, 52, .34, .19);
        note(metal, f, f, .16, .21);
        note(tones, f * 2, f * 2, .079, .14, .08);
        break;
      }
      case 'combo': {
        const f = pitch(key, Math.floor(value / 4) % 5);
        note(tones, f, f, .067, .17);
        if (value > 8) note(tones, f * 1.5, f * 1.5, .042, .21);
        if (value > 18) note(tones, f * 2, f * 2, .052, .26, .029);
        break;
      }
      case 'dial':
        for (let i = 0; i < 4; i++) {
          note(noise, 1950 - 150 * i, 720, .078, .031, i * .047);
          note(tones, 630 + 90 * i, 412, .061, .052, i * .047);
        }
        note(metal, 988, 984, .106, .94, .19);
        note(tones, 1480, 1480, .079, .85, .212);
        break;
      case 'nudge':
        note(metal, 494, 472, .048, .26);
        note(tones, 1056, 1033, .034, .15);
        break;
      case 'glass': {
        const f = pitch(key, value % 5) * 2;
        note(tones, f, f * 1.005, .089, .42);
        note(tones, f * 2, f * 2, .027, .16);
        break;
      }
      case 'boing':
        note(tones, 116 + value * 25, 676, .21, .21);
        note(tones, 405, 99, .092, .17, .025);
        break;
      case 'fling':
      case 'spin':
        note(noise, 230, 2200, .17, .49, 0, .085);
        note(metal, 850, 1240, .066, .64);
        break;
      case 'clear':
      case 'oneshot':
        for (let i = 0; i < (event === 'oneshot' ? 7 : 5); i++) {
          const f = pitch(key, i === 6 ? 10 : i);
          note(melody, f, f, .135, i === 6 ? .56 : .24, i * .085);
          note(tones, f * 2, f * 2, .036, .08, i * .085);
        }
        break;
      case 'clatter': {
        const k = Math.min(1, value / 3.5);
        if (kind === 'stone') {
          note(tones, 156, 67, .18 * k, .14);
          note(noise, 780, 240, .15 * k, .105);
        } else {
          const f = pitch(key, Math.min(4, Math.floor(k * 5)));
          note(tones, f * 1.05, f, .10 * k, .073);
          note(noise, 1960, 820, .095 * k, .049);
        }
        break;
      }
      case 'impact': {
        const k = Math.max(.4, Math.min(1, value / 5));
        note(tones, 139, 40, .46 * k, .26);
        note(noise, 2600, 660, .36 * k, .12);
        note(noise, 820, 270, .22 * k, .25, .025);
        note(tones, 384, 208, .12 * k, .09, .069);
        break;
      }
      case 'domino': {
        const f = pitch(key, value);
        note(tones, f, f, .155, .32);
        if (f < 4000) note(tones, 4 * f, 4 * f, .041, .076);
        break;
      }
      case 'gong':
        note(metal, 184, 177, .29, 2.4);
        note(tones, 279, 274, .14, 1.5);
        note(tones, 522, 511, .09, 1.1);
        break;
      case 'bell':
        note(metal, 828, 824, .20, 1.55);
        note(tones, 1242, 1241, .125, 1.21);
        note(tones, 1650, 1650, .085, 1.3);
        break;
      case 'clang':
        note(metal, 445, 373, .24, .67);
        note(tones, 198, 74, .23, .14);
        break;
      case 'fuse': note(noise, 3100, 6900, .14, .24, 0, .16); break;
      case 'pop':
        note(noise, 1600, 510, .31, .19);
        note(tones, 380, 81, .3, .22);
        break;
      case 'build': note(tones, 220 + value * 55, 152 + value * 44, .084, .098); break;
    }
  }

  function stop(v) {
    v.src.stop(); v.src.disconnect(); v.amp.disconnect(); v.filter?.disconnect();
    v.f1?.disconnect(); v.f2?.disconnect();
    if (v.mod) { v.mod.stop(); v.mod.disconnect(); v.depth.disconnect(); }
  }
  return {
    play,
    update(dt, prog, spinning = false) {
      if (!armed) start();
      if (!ctx) return;
      if (spinning !== vortex) {
        vortex = spinning;
        hum.amp.gain.setTargetAtTime(vortex ? .061 : 0, ctx.currentTime, .049);
        hum.freq.setTargetAtTime(vortex ? 784 : 392, ctx.currentTime, .27);
        breeze.freq.setTargetAtTime(vortex ? 1400 : 460, ctx.currentTime, .26);
      }
      if (prog <= .01) { silence(); return; }
      const now = ctx.currentTime, hz = pitch(mood.index, 0);
      if (!sounding) strain.gain.cancelScheduledValues(now);
      sounding = true;
      root.frequency.setTargetAtTime(hz, now, .04);
      fifth.frequency.setTargetAtTime(hz * 1.5 * (1 + prog * .015), now, .04);
      filter.frequency.setTargetAtTime(520 + prog * 4400, now, .04);
      strain.gain.setTargetAtTime(.055 + prog * .115, now, .04);
      tick -= dt;
      if (prog > .25 && tick <= 0) {
        const f = 440 + prog * 510;
        note(noise, f * 3, f, .065, .036);
        note(metal, f, f * .71, .052, .048);
        tick = Math.max(0, tick + 1 / 14);
      }
    },
    dispose() {
      if (!ctx) return;
      tones.forEach(stop); noise.forEach(stop); metal.forEach(stop);
      vocals.forEach(stop); melody.forEach(stop);
      stop(whip[0]); stop(breeze); stop(hum);
      root.stop(); fifth.stop(); root.disconnect(); fifth.disconnect();
      filter.disconnect(); strain.disconnect(); bus.disconnect();
      ctx = null;
    },
  };
}
