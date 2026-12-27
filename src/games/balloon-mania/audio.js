// A short swept sine per contact. The shared listener follows the SDK headset.
export function createAudioEngine(listener) {
  const active = new Set();
  let master,
    last = -Infinity,
    index = 0,
    disposed = false;
  function pop(p, r) {
    const ear = listener?.(),
      ctx = ear?.context;
    if (disposed || !ctx || active.size >= 6) return;
    if (!master) {
      master = ctx.createGain();
      master.gain.value = 0.52;
      master.connect(ear.getInput());
    }
    const t = ctx.currentTime;
    index = t - last < 0.33 ? (index + 1) % 6 : 0;
    last = t;
    const hz = 410 * (0.15 / r) ** 3 * 2 ** ([0, 2, 4, 7, 9, 12][index] / 12);
    const tone = ctx.createOscillator(),
      amp = ctx.createGain(),
      pan = ctx.createPanner();
    pan.panningModel = 'HRTF';
    pan.refDistance = 1;
    pan.positionX.value = p.x;
    pan.positionY.value = p.y;
    pan.positionZ.value = p.z;
    tone.frequency.setValueAtTime(hz * 1.65, t);
    tone.frequency.exponentialRampToValueAtTime(hz * 0.49, t + 0.086);
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(0.21, t + 0.005);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + 0.105);
    tone.connect(amp).connect(pan).connect(master);
    function release() {
      if (!active.delete(release)) return;
      tone.onended = null;
      tone.stop();
      tone.disconnect();
      amp.disconnect();
      pan.disconnect();
    }
    active.add(release);
    tone.onended = release;
    tone.start(t);
    tone.stop(t + 0.11);
  }
  return {
    pop,
    dispose() {
      disposed = true;
      for (const stop of active) stop();
      master?.disconnect();
    },
  };
}
