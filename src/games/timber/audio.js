import { audioOut, PENTA } from '../kit.js';

// A fixed bank on the wall's shared output. After the first update, even
// long cascades only schedule AudioParams on existing voices.
export function foley() {
  let ctx, bus, motor, armed = false, lastMotor = 0, tick = 0;
  const tones = [], noise = [], metal = [];
  function start() {
    armed = true;
    const out = audioOut();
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
      if (hiss) {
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
      return { src, amp, filter, mod, depth, freq: (filter || src).frequency, until: 0 };
    }
    for (let i = 0; i < 13; i++) tones.push(voice('tone'));
    for (let i = 0; i < 5; i++) noise.push(voice('noise'));
    for (let i = 0; i < 3; i++) metal.push(voice('fm'));
    motor = voice('noise');
  }

  function note(bank, f, end, volume, length, delay = 0, attack = .004) {
    let v = bank[0];
    for (let i = 1; i < bank.length; i++) if (bank[i].until < v.until) v = bank[i];
    const now = ctx.currentTime, t = now + delay;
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

  function play(event, value = 0, kind) {
    if (!ctx) return;
    switch (event) {
      case 'clatter': {
        const k = Math.min(1, value / 3.5);
        if (kind === 'stone') {
          note(tones, 156, 67, .18 * k, .14);
          note(noise, 780, 240, .15 * k, .105);
        } else {
          note(tones, 510, 295, .10 * k, .073);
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
        const f = PENTA[value % 5] * 2 ** Math.min(3, Math.floor(value / 5));
        note(tones, f, f, .155, .32);
        note(tones, 4 * f, 4 * f, .041, .076);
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
      case 'whee': note(tones, 670 + 45 * value, 1850, .065, .47, value * .035, .069); break;
      case 'release': note(noise, 420, 1600, .12, .24); break;
      case 'build': note(tones, 220 + value * 55, 152 + value * 44, .084, .098); break;
    }
  }

  function stop(v) {
    v.src.stop(); v.src.disconnect(); v.amp.disconnect(); v.filter?.disconnect();
    if (v.mod) { v.mod.stop(); v.mod.disconnect(); v.depth.disconnect(); }
  }
  return {
    play,
    update(dt, tension, speed) {
      if (!armed) start();
      if (!ctx) return;
      tick -= dt;
      if (tension > .04 && tick <= 0) {
        const f = 190 + tension * 330;
        note(tones, f, f * 1.19, .075, .12);
        note(metal, f * 3, f * 2.9, .034, .09, .024);
        tick = .205 - tension * .112;
      }
      const k = Math.min(1, speed / 5);
      if (Math.abs(k - lastMotor) > .026 || (!k && lastMotor)) {
        motor.amp.gain.setTargetAtTime(.093 * k, ctx.currentTime, .036);
        motor.freq.setTargetAtTime(185 + 610 * k, ctx.currentTime, .04);
        lastMotor = k;
      }
    },
    dispose() {
      if (!ctx) return;
      tones.forEach(stop); noise.forEach(stop); metal.forEach(stop);
      stop(motor); bus.disconnect(); ctx = null;
    },
  };
}
