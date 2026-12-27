// Bake one mono rubber snap per game. Each hit uses one spatial voice, even
// though the pressure thump, torn skin and resonant tail overlap.
export function snap(rate) {
  const samples = new Float32Array(Math.ceil(rate * 0.18));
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
    samples[i] = fade * (body + skin + ring);
  }
  return samples;
}
// Soft air and rubber squeaks for rescue, distinct from a burst.
function cueSamples(rate, kind) {
  const duration = {
    suction: 0.69,
    grab: 0.115,
    home: 0.31,
    flood: 0.88,
    bounce: 0.14,
    rub: 0.135,
    stretch: 0.24,
  }[kind];
  const out = new Float32Array(Math.round(rate * duration));
  let phase = 0,
    noise = 0;
  for (let i = 0; i < out.length; i++) {
    const u = i / out.length;
    const window = Math.sin(Math.PI * u) ** 2;
    noise += 0.12 * (Math.random() * 2 - 1 - noise);
    let hz = 260 + 200 * u;
    if (kind === 'suction') {
      // A short accelerating rush of air that falls away past the glass.
      out[i] = noise * window * (0.65 + u * 1.75);
      continue;
    }
    if (kind === 'flood') {
      out[i] = window * noise * 1.42;
      continue;
    }
    if (kind === 'bounce') hz = 108 + 123 * Math.exp(-6 * u);
    if (kind === 'rub') hz = 365 + 110 * Math.sin(7 * u) + noise * 80;
    if (kind === 'stretch') hz = 236 + 284 * u + 22 * Math.sin(23 * u);
    if (kind === 'home') hz = 410 + 450 * u - 240 * u * u;
    phase += (2 * Math.PI * hz) / rate;
    const volume = kind === 'rub' ? 0.085 : kind === 'bounce' ? 0.19 : kind === 'stretch' ? 0.135 : 0.31;
    out[i] =
      window * volume * (Math.sin(phase + 0.26 * Math.sin(3 * phase)) + (kind === 'home' ? noise * 1.6 : 0));
  }
  return out;
}
export function createAudioEngine(listener) {
  const active = new Set();
  let master,
    buffers = {},
    last = -Infinity,
    index = 0,
    disposed = false;
  function play(p, r, kind = 'pop', finale = false) {
    const ear = listener?.(),
      ctx = ear?.context;
    if (disposed || !ctx) return;
    // Leave capacity for immediate touches when a room is crowded.
    if (kind !== 'pop' && active.size >= (kind === 'home' || kind === 'suction' ? 4 : 2)) return;
    if (active.size >= 6) {
      if (finale) active.values().next().value.stop();
      else return;
    }
    if (!master) {
      master = ctx.createGain();
      master.gain.value = 0.12;
      master.connect(ear.getInput());
    }
    if (!buffers[kind]) {
      const samples = kind === 'pop' ? snap(ctx.sampleRate) : cueSamples(ctx.sampleRate, kind);
      buffers[kind] = ctx.createBuffer(1, samples.length, ctx.sampleRate);
      buffers[kind].copyToChannel(samples, 0);
    }
    const t = ctx.currentTime;
    if (kind === 'pop') {
      index = t - last < 0.32 ? Math.min(index + 1, 5) : 0;
      last = t;
    }
    const source = ctx.createBufferSource(),
      pan = ctx.createPanner();
    source.buffer = buffers[kind];
    if (kind === 'pop')
      source.playbackRate.value = finale
        ? 0.74
        : (0.985 + Math.random() * 0.03) * (0.11625 / r) ** 1.6 * 2 ** ([0, 2, 4, 7, 9, 12][index] / 12);
    pan.panningModel = 'HRTF';
    pan.refDistance = 1;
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
    if (kind === 'suction')
      return (position) => {
        if (!active.has(release)) return;
        pan.positionX.value = position.x;
        pan.positionY.value = position.y;
        pan.positionZ.value = position.z;
      };
  }
  return {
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
