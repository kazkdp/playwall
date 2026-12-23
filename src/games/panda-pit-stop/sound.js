import { PositionalAudio } from '@iwsdk/core';
import { audioOut } from '../kit.js';
import { rear, clamp, ROUND } from './race.js';

// Share the SDK head listener. Web Audio provides sample slicing, rate
// automation, and immediate cancellation when a tool leaves its nut.
export function sound(parent, listener, pit) {
  const ear = listener?.(),
    fallback = ear ? null : audioOut(),
    ctx = ear?.context ?? fallback?.ctx;
  if (!ctx) return null;
  const outputs = [],
    sources = new Set(),
    volume = ctx.createGain();
  volume.gain.value = 0.64;
  volume.connect(ear ? ear.getInput() : fallback.master);
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate),
    data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = 2 * Math.random() - 1;
  function bus(x, z) {
    const out = ctx.createGain();
    let speaker = null;
    if (ear) {
      speaker = new PositionalAudio(ear);
      speaker.setRefDistance(0.58);
      speaker.setRolloffFactor(0.62);
      speaker.setNodeSource(out);
      speaker.setVolume(volume.gain.value);
      speaker.position.set(x, 0.088, z);
      parent.add(speaker);
    } else out.connect(volume);
    const item = { out, speaker };
    outputs.push(item);
    return item;
  }
  const car = bus(0, pit),
    field = bus(0, -1),
    drivers = [bus(rear(0), pit + 0.15), bus(rear(1), pit + 0.15)];
  // Decode only inside the active pod. The two files share the lifetime of
  // the listener binding. Procedural feedback works even if decoding fails.
  const request = new AbortController();
  async function load(url) {
    try {
      const response = await fetch(url, { signal: request.signal });
      if (response.ok) {
        const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
        if (!request.signal.aborted) return buffer;
      }
    } catch {
      // Closing during a fetch, or a platform without Vorbis support.
    }
    return null;
  }
  // Workshop timeline in seconds. Idle 0–1.8, undo 1.8–3.8, tighten 3.8–5,
  // impact 5–5.75, spring 5.75–7.35 and grandstand 7.35–11.75.
  let workshop,
    score,
    music,
    exhaust,
    crowd,
    duckUntil = 0;
  const ratchets = [null, null];
  load(new URL('./workshop.ogg', import.meta.url)).then((buffer) => {
    workshop = buffer;
  });
  load(new URL('./alpine-swing.ogg', import.meta.url)).then((buffer) => {
    score = buffer;
  });

  function clip(buffer, out, start, length, level, rate = 1, loop = false) {
    if (!buffer || sources.size >= 56) return null;
    const source = ctx.createBufferSource(),
      amp = ctx.createGain(),
      now = ctx.currentTime;
    source.buffer = buffer;
    source.playbackRate.value = rate;
    source.loop = loop;
    source.loopStart = start;
    source.loopEnd = start + length;
    source.connect(amp).connect(out);
    amp.gain.setValueAtTime(0, now);
    amp.gain.linearRampToValueAtTime(level, now + 0.004);
    const handle = {
      rate: source.playbackRate,
      gain: amp.gain,
      fade(seconds = 0.018) {
        const t = ctx.currentTime;
        amp.gain.cancelScheduledValues(t);
        amp.gain.setTargetAtTime(0, t, seconds / 4);
        source.stop(t + seconds);
      },
    };
    sources.add(source);
    source.onended = () => {
      sources.delete(source);
      source.disconnect();
      amp.disconnect();
    };
    if (loop) source.start(now, start);
    else {
      const end = now + length / rate;
      amp.gain.setValueAtTime(level, end - Math.min(0.045, (length / rate) * 0.35));
      amp.gain.linearRampToValueAtTime(0, end);
      source.start(now, start, length);
    }
    return handle;
  }

  function mix(r, paused, speed) {
    const now = ctx.currentTime;
    if (!exhaust && workshop) exhaust = clip(workshop, car.out, 0, 1.8, 0, 1, true);
    if (exhaust) {
      const quiet = paused || r.phase === 'prize' || r.phase === 'parade';
      exhaust.rate.setTargetAtTime(0.9 + r.kind * 0.056 + speed * 1.14, now, 0.065);
      exhaust.gain.setTargetAtTime(quiet ? 0 : 0.135 + speed * 0.24, now, 0.044);
    }
    if (!r.timed || paused || r.phase === 'prize') {
      music?.fade(0.08);
      music = null;
      return;
    }
    if (!music && score && r.time > 0) {
      const offset = ROUND - r.time;
      music = clip(score, volume, offset, score.duration - offset, 0.4);
    }
    if (music) {
      const duck = ratchets[0] || ratchets[1] || now < duckUntil;
      music.gain.setTargetAtTime(duck ? 0.21 : 0.4, now, duck ? 0.025 : 0.18);
    }
  }
  function voice(out, type, from, to, level, duration, delay = 0) {
    if (sources.size >= 56) return;
    const hiss = type === 'air',
      source = hiss ? ctx.createBufferSource() : ctx.createOscillator();
    const amp = ctx.createGain(),
      t = ctx.currentTime + delay;
    let node = source;
    if (hiss) {
      source.buffer = noise;
      source.loop = true;
      node = ctx.createBiquadFilter();
      node.type = 'bandpass';
      node.Q.value = 0.78;
      source.connect(node);
    } else source.type = type;
    node.frequency.setValueAtTime(from, t);
    node.frequency.exponentialRampToValueAtTime(to, t + duration * 0.93);
    amp.gain.setValueAtTime(0.00001, t);
    amp.gain.exponentialRampToValueAtTime(level, t + 0.007);
    amp.gain.exponentialRampToValueAtTime(0.00001, t + duration);
    node.connect(amp).connect(out);
    sources.add(source);
    source.onended = () => {
      sources.delete(source);
      source.disconnect();
      node.disconnect();
      amp.disconnect();
    };
    source.start(t);
    source.stop(t + duration + 0.01);
  }
  function engine(channel) {
    const amp = ctx.createGain(),
      filter = ctx.createBiquadFilter(),
      tones = [];
    amp.gain.value = 0;
    filter.type = 'lowpass';
    filter.connect(amp).connect(channel.out);
    for (let i = 0; i < 3; i++) {
      const osc = ctx.createOscillator();
      osc.type = i === 2 ? 'sawtooth' : 'triangle';
      osc.connect(filter);
      osc.start();
      sources.add(osc);
      tones.push(osc);
    }
    return (hz, gain, x, z) => {
      channel.speaker?.position.set(x, 0.08, z);
      const t = ctx.currentTime;
      filter.frequency.setTargetAtTime(hz * 4, t, 0.036);
      amp.gain.setTargetAtTime(gain, t, 0.037);
      tones[0].frequency.setTargetAtTime(hz, t, 0.028);
      tones[1].frequency.setTargetAtTime(hz * 1.51, t, 0.027);
      tones[2].frequency.setTargetAtTime(hz * 2.02, t, 0.027);
    };
  }
  const motor = engine(car),
    passing = engine(field);
  const last = [0, 0],
    lockPitch = [640, 810];
  let z = -1,
    next = 0;
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  function event(name, i, r) {
    const out = drivers[i]?.out ?? car.out;
    if (name === 'slip' || name === 'pop' || name === 'lock') {
      ratchets[i]?.fade();
      ratchets[i] = null;
    }
    switch (name) {
      case 'brake':
        voice(out, 'air', 3000, 450, 0.24, 0.54);
        voice(out, 'triangle', 1420, 520, 0.068, 0.38);
        voice(out, 'sine', 1100, 810, 0.043, 0.23, 0.06);
        break;
      case 'seat':
        clip(workshop, out, 5.096, 0.41, 0.58, 1.06 + 0.07 * i);
        voice(out, 'sine', 175, 61, 0.2, 0.142);
        break;
      case 'lift':
        voice(out, 'air', 540, 3900, 0.21, 0.19);
        voice(out, 'triangle', 155, 310, 0.087, 0.12);
        voice(out, 'sine', 244, 64, 0.16, 0.099, 0.08);
        break;
      case 'motor': {
        const undo = r.wheels[i].stage === 'worn';
        const rate = (undo ? 1.21 : 0.95) + i * 0.06;
        ratchets[i] = clip(workshop, out, undo ? 2.64 : 4.17, 0.63, 0.58, rate);
        voice(out, 'air', 900, 5100, 0.18, 0.098);
        break;
      }
      case 'slip':
        voice(out, 'air', 2600, 300, 0.105, 0.14);
        break;
      case 'snap':
        voice(out, 'air', 3300, 1100, 0.14, 0.066);
        voice(out, 'triangle', 1250, 640, 0.07, 0.052);
        break;
      case 'pop':
        duckUntil = ctx.currentTime + 0.21;
        voice(out, 'triangle', 1700, 372, 0.083, 0.14);
        voice(out, 'air', 3700, 900, 0.15, 0.17);
        for (let k = 0; k < 3; k++) voice(out, 'sine', 194, 62, 0.19 - k * 0.042, 0.137, 0.128 + 0.176 * k);
        break;
      case 'lock':
        voice(out, 'triangle', 233, 59, 0.18, 0.1);
        clip(workshop, out, 5.096, 0.24, 0.49, 1.31 + i * 0.07);
        voice(out, 'sine', lockPitch[i], lockPitch[i] * 2, 0.098, 0.25);
        duckUntil = ctx.currentTime + 0.26;
        break;
      case 'ready':
        // A double squeak from the driver, followed by the relay dropping.
        voice(out, 'sine', 655, 1380, 0.119, 0.18, 0.08);
        voice(out, 'triangle', 1160, 866, 0.079, 0.23, 0.21);
        clip(workshop, out, 5.835, 0.19, 0.39, 0.83);
        break;
      case 'restart':
        crowd?.fade(0.16);
        clip(workshop, volume, 5.81, 0.52, 0.56, 1.38);
        break;
      case 'rush':
        voice(volume, 'air', 2000, 4300, 0.08, 0.08);
        voice(volume, 'sine', 899, 899, 0.064, 0.087, 0.03);
        voice(volume, 'sine', 1343, 1343, 0.067, 0.13, 0.104);
        break;
      case 'launch':
        clip(workshop, out, 5.093, 0.38, 0.54, 0.79);
        voice(out, 'triangle', 460, 1480, 0.064, 0.32);
        voice(out, 'air', 800, 3500, 0.22, 0.44);
        voice(out, 'sine', 156, 48, 0.245, 0.21);
        break;
      case 'spring':
        voice(out, 'air', 639, 2884, 0.19, 0.29);
        voice(out, 'triangle', 76, 293, 0.11, 0.42);
        voice(out, 'sine', 185, 54, 0.18, 0.085);
        break;
      case 'ratchet':
        clip(workshop, out, 5.843, 0.102, 0.58, 1.2 + Math.random() * 0.1);
        voice(out, 'triangle', 901, 381, 0.065, 0.061);
        break;
      case 'park':
        clip(workshop, out, 6.21, 0.5, 0.55, 0.9);
        voice(out, 'sine', 192, 80, 0.1, 0.1);
        break;
      case 'choose':
        voice(out, 'triangle', 988, 186, 0.086, 0.037);
        voice(out, 'air', 3400, 1900, 0.085, 0.045);
        break;
      case 'finish':
        for (const ratchet of ratchets) ratchet?.fade();
        ratchets.fill(null);
        // Two reeds on the finish horn.
        voice(volume, 'triangle', 425, 407, 0.082, 0.55);
        voice(volume, 'triangle', 534, 498, 0.058, 0.58);
        break;
      case 'prize':
        clip(workshop, volume, 5.8, 0.68, 0.48, 1.25);
        voice(volume, 'sine', 490, 1920, 0.081, 0.39);
        voice(volume, 'sine', 2130, 2090, 0.056, 0.71, 0.18);
        break;
    }
  }
  function cheer(big) {
    if (workshop) {
      crowd?.fade(0.15);
      crowd = clip(
        workshop,
        volume,
        big ? 7.35 : 7.47,
        big ? 4.4 : 1.04,
        big ? 0.45 : 0.205,
        big ? 1 : 1.08 + Math.random() * 0.12,
      );
      return;
    }
    voice(volume, 'air', 732, 1880, 0.27, big ? 1.43 : 0.45);
    for (let j = 0; j < (big ? 12 : 4); j++) {
      const f = 350 + Math.random() * 387;
      voice(volume, 'triangle', f, f * 1.48, 0.018, big ? 0.88 : 0.32, j * 0.028);
    }
  }
  return {
    event,
    cheer,
    update(t, dt, r, p, leader, toy, paused) {
      const v = clamp((leader.z - z) / Math.max(0.001, dt), -2.3, 2.3);
      z = leader.z;
      const progress = r.age / r.duration,
        parade = r.phase === 'parade',
        prize = r.phase === 'prize';
      const speed = r.phase === 'in' ? 1 - clamp(progress) ** 3 : r.phase === 'out' ? clamp(r.age * 3) : 0;
      mix(r, paused, speed);
      const idle = 1.8 * Math.sin(34 * t) + 2.8 * Math.cos(21 * t);
      motor(
        67 + idle + speed * 114 + 23 * Math.sin(p.z * 3),
        parade || prize || paused ? 0 : (exhaust ? 0.006 : 0.017) + 0.016 * speed,
        p.x,
        p.z,
      );
      passing(117 + 13 * v + idle, paused || (prize && toy.state !== 'run') ? 0 : 0.01, leader.x, z);
      if (parade && r.age > next && next < 0.315 * r.history.length) {
        next = r.age + 0.315;
        voice(volume, 'triangle', 250, 98, 0.034, 0.33);
      } else if (!parade) next = 0;
      for (let i = 0; i < 2; i++) {
        const w = r.wheels[i];
        if (w.owner < 0) continue;
        if (ratchets[i]) {
          const rate = w.stage === 'loose' ? 0.94 + 0.54 * w.progress : 1.25 - 0.43 * w.progress;
          ratchets[i].rate.setTargetAtTime(rate + 0.06 * i, ctx.currentTime, 0.021);
          continue;
        }
        if (t < last[i]) continue;
        const out = drivers[i].out;
        const pitch = w.stage === 'loose' ? 1570 - 550 * w.progress : 770 + w.progress * 800;
        voice(out, 'air', 5050, 2700, 0.156, 0.064);
        voice(out, 'triangle', pitch, pitch * 0.38, 0.114, 0.052);
        voice(out, 'sine', 293, 70, 0.153, 0.042);
        last[i] = t + 0.041;
      }
    },
    dispose() {
      request.abort();
      workshop = score = music = exhaust = crowd = null;
      ratchets.fill(null);
      for (const src of sources) {
        src.onended = null;
        src.stop();
        src.disconnect();
      }
      sources.clear();
      volume.disconnect();
      for (const { speaker, out } of outputs) {
        if (speaker) {
          speaker.disconnect();
          speaker.gain.disconnect();
          speaker.removeFromParent();
        }
        out.disconnect();
      }
    },
  };
}
