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
export function createAudioEngine(listener) {
  const active = new Set();
  let master,
    buffer,
    last = -Infinity,
    index = 0,
    disposed = false;
  function pop(p, r) {
    const ear = listener?.(),
      ctx = ear?.context;
    if (disposed || !ctx || active.size >= 6) return;
    if (!master) {
      const samples = snap(ctx.sampleRate);
      buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate);
      buffer.copyToChannel(samples, 0);
      master = ctx.createGain();
      master.gain.value = 0.12;
      master.connect(ear.getInput());
    }
    const t = ctx.currentTime;
    index = t - last < 0.32 ? Math.min(index + 1, 5) : 0;
    last = t;
    const source = ctx.createBufferSource(),
      pan = ctx.createPanner();
    source.buffer = buffer;
    source.playbackRate.value = (0.11625 / r) ** 1.6 * 2 ** ([0, 2, 4, 7, 9, 12][index] / 12);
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
  }
  return {
    pop,
    dispose() {
      disposed = true;
      for (const release of active) release.stop();
      master?.disconnect();
      buffer = null;
    },
  };
}
