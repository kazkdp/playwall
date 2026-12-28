// Bake one mono rubber snap per game. Each hit uses one spatial voice, even
// though the pressure thump, torn skin and resonant tail overlap.
export function snap(rate, gold = false) {
  const samples = new Float32Array(Math.ceil(rate * (gold ? 0.26 : 0.18)));
  let noise = 0,
    seed = 173;
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate;
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    noise += 0.46 * (seed / 2147483648 - 1 - noise);
    const phase = 2 * Math.PI * (142 * t + 5.1 * (1 - Math.exp(-t / 0.012)));
    const body = 0.62 * Math.sin(phase) * Math.exp(-t / 0.032);
    const skin = 0.48 * noise * Math.exp(-t / 0.009);
    const ring = 0.18 * Math.sin(phase * 2.62) * Math.exp(-t / 0.048);
    const fade = Math.min(1, t / 0.0018, (samples.length - 1 - i) / (rate * 0.012));
    // The golden balloon has its own low pressure tail, keeping the initial
    // crack as quick as an ordinary pop.
    const tail = gold
      ? 0.27 * Math.sin(2 * Math.PI * (107 * t + 1.4 * (1 - Math.exp(-t / 0.019)))) * Math.exp(-t / 0.067)
      : 0;
    samples[i] = fade * (body + skin + ring + tail);
  }
  return samples;
}
// Each sound is a single reusable mono buffer. Keep the pressure snap up
// front and let the softer rubber sounds leave space for the next contact.
const durations = {
  zip: 0.45,
  jet: 0.88,
  grab: 0.104,
  home: 0.29,
  flood: 0.84,
  bounce: 0.14,
  rub: 0.116,
  stretch: 0.205,
};
const warmup = [
  ['pop', 'bounce', 'rub'],
  ['grab', 'home', 'stretch', 'zip'],
  ['flood', 'gold', 'jet'],
];
function cueSamples(rate, kind) {
  const out = new Float32Array(Math.round(rate * durations[kind]));
  let phase = 0,
    air = 0,
    low = 0,
    seed = 157;
  for (let i = 0; i < out.length; i++) {
    const u = i / (out.length - 1);
    const envelope = Math.sin(Math.PI * u) ** 2;
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    const noise = seed / 2147483648 - 1;
    if (kind === 'jet') {
      // Fluttering rubber over a falling hiss, travelling with the open neck.
      const flutter = Math.sin(27 * u + 1.8 * Math.sin(8 * u));
      phase += (2 * Math.PI * (196 + 290 * (1 - u) + 68 * flutter)) / rate;
      air += (0.37 + 0.16 * flutter) * (noise - air);
      low += 0.07 * (air - low);
      out[i] = Math.min(1, 32 * u) * (1 - u) ** 0.62 * (0.47 * (air - low) + 0.14 * Math.sin(phase));
      continue;
    }
    if (kind === 'zip' || kind === 'flood') {
      const pull = kind === 'zip';
      // A soft band of rushing air. Narrow it again as the string slips through the ring.
      const rise = pull ? Math.min(1, u * 1.33) : 1 - u;
      air += (0.09 + 0.39 * rise * rise) * (noise - air);
      low += 0.055 * (air - low);
      out[i] = envelope * (air - low) * (pull ? 0.73 : 0.61) * (pull ? 1 : 1 + 0.16 * Math.sin(34 * u));
      continue;
    }
    const t = i / rate;
    const attack = Math.min(1, t / 0.004);
    let hz, gain;
    if (kind === 'grab') {
      hz = 300 + 330 * Math.exp(-t / 0.012);
      gain = 0.38 * attack * Math.exp(-t / 0.024);
    } else if (kind === 'home') {
      hz = 690 + 680 * Math.exp(-t / 0.006);
      gain = 0.36 * attack * Math.exp(-t / 0.083);
    } else if (kind === 'bounce') {
      hz = 125 + 140 * Math.exp(-t / 0.018);
      gain = 0.17 * attack * Math.exp(-t / 0.036);
    } else {
      hz =
        kind === 'stretch' ? 231 + 224 * u + 11 * Math.sin(21 * u) : 334 + 72 * Math.sin(7 * u) + noise * 66;
      gain = envelope * (kind === 'stretch' ? 0.105 : 0.06);
    }
    phase += (2 * Math.PI * hz) / rate;
    const body = Math.sin(phase) + 0.21 * Math.sin(phase * 2.03) * Math.exp(-t / 0.047);
    out[i] = gain * body * Math.min(1, (out.length - 1 - i) / (0.012 * rate));
  }
  return out;
}

export function createAudioEngine(listener) {
  const active = new Set();
  const prepared = [0, 0, 0];
  let master,
    buffers = {},
    last = -Infinity,
    index = 0,
    disposed = false;
  function buffer(ctx, kind) {
    if (buffers[kind]) return buffers[kind];
    const pop = kind === 'pop' || kind === 'gold';
    const rate = pop ? ctx.sampleRate : Math.min(ctx.sampleRate, 24000);
    const samples = pop ? snap(rate, kind === 'gold') : cueSamples(rate, kind);
    const result = ctx.createBuffer(1, samples.length, rate);
    result.copyToChannel(samples, 0);
    buffers[kind] = result;
    return result;
  }

  function play(p, r, kind = 'pop', finale = false) {
    const ear = listener?.(),
      ctx = ear?.context;
    if (disposed || !ctx) return;
    // Leave capacity for immediate touches when a room is crowded.
    const ambient = kind === 'rub' || kind === 'bounce' || kind === 'stretch';
    if (ambient && active.size >= 2) return;
    if (kind !== 'pop' && kind !== 'home' && kind !== 'jet' && active.size >= 4) return;
    if (active.size >= 6) {
      if (finale || kind === 'home' || kind === 'jet') active.values().next().value.stop();
      else return;
    }
    if (!master) {
      master = ctx.createGain();
      master.gain.value = 0.12;
      master.connect(ear.getInput());
    }
    const t = ctx.currentTime;
    if (kind === 'pop') {
      index = t - last < 0.32 ? Math.min(index + 1, 5) : 0;
      last = t;
    }
    const source = ctx.createBufferSource(),
      pan = ctx.createPanner();
    source.buffer = buffer(ctx, finale ? 'gold' : kind);
    // A short rise on successive pops, capped well below an octave. Ease
    // down the mix during a flurry without delaying the first transient.
    master.gain.setTargetAtTime?.(0.12 / (1 + 0.09 * active.size), t, 0.006);
    if (kind === 'pop')
      source.playbackRate.value = finale
        ? 0.93
        : (0.98 + Math.random() * 0.04) * (0.11625 / r) ** 1.25 * (1 + 0.057 * index);
    else if (kind !== 'zip' && kind !== 'flood') source.playbackRate.value = 0.959 + Math.random() * 0.082;
    pan.panningModel = 'HRTF';
    pan.refDistance = 1;
    pan.rolloffFactor = ambient ? 1 : 0.55;
    pan.positionX.value = p.x;
    pan.positionY.value = p.y;
    pan.positionZ.value = p.z;
    source.connect(pan).connect(master);
    function release() {
      if (!active.delete(release)) return;
      source.onended = null;
      source.disconnect();
      pan.disconnect();
    }
    active.add(release);
    source.onended = release;
    release.stop = () => {
      source.stop();
      release();
    };
    source.start(t);
    if (kind === 'zip' || kind === 'jet')
      return (position) => {
        if (!active.has(release)) return;
        pan.positionX.value = position.x;
        pan.positionY.value = position.y;
        pan.positionZ.value = position.z;
      };
  }
  return {
    // Spread preparation over the intro instead of synthesising on contact.
    // If the listener is not ready yet, playback still primes on demand.
    warm(level) {
      const kind = warmup[level][prepared[level]];
      if (!kind || disposed) return;
      const ctx = listener?.()?.context;
      if (ctx) {
        buffer(ctx, kind);
        prepared[level]++;
      }
    },
    pop: (p, r, finale) => play(p, r, 'pop', finale),
    cue: (p, kind) => play(p, 0, kind),
    dispose() {
      disposed = true;
      for (const release of active) release.stop();
      master?.disconnect();
      buffers = {};
    },
  };
}
