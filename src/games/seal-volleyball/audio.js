import { PositionalAudio } from '@iwsdk/core';

// The shared SDK AudioListener owns the context. Each short voice cleans itself up.
export function createAudio(parent, listener) {
  const voices = new Set();
  let waterNoise;
  return {
    play(kind, position) {
      const ears = listener?.();
      if (!ears || ears.context.state !== 'running') return;
      const context = ears.context, now = context.currentTime;
      const oscillator = context.createOscillator(), envelope = context.createGain();
      const audio = new PositionalAudio(ears);
      const frequency = { tap: 320, nose: 460, splash: 100 }[kind];
      oscillator.type = kind === 'splash' ? 'triangle' : 'sine';
      oscillator.frequency.setValueAtTime(frequency, now);
      oscillator.frequency.exponentialRampToValueAtTime(frequency * .35, now + .16);
      envelope.gain.setValueAtTime(.001, now);
      envelope.gain.exponentialRampToValueAtTime(.16, now + .007);
      envelope.gain.exponentialRampToValueAtTime(.001, now + .22);
      let spray, filter;
      if (kind === 'splash') {
        if (!waterNoise || waterNoise.sampleRate !== context.sampleRate) {
          waterNoise = context.createBuffer(1, Math.ceil(context.sampleRate * .22), context.sampleRate);
          const samples = waterNoise.getChannelData(0);
          for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
        }
        spray = context.createBufferSource(); spray.buffer = waterNoise;
        filter = context.createBiquadFilter(); filter.type = 'bandpass';
        filter.frequency.setValueAtTime(2300, now);
        filter.frequency.exponentialRampToValueAtTime(650, now + .18);
        spray.connect(filter); filter.connect(envelope); spray.start(now);
      }
      oscillator.connect(envelope); audio.setNodeSource(envelope);
      audio.setRefDistance(.8); audio.position.copy(position); parent.add(audio);
      function finish() {
        if (!voices.delete(finish)) return;
        oscillator.onended = null;
        try { oscillator.stop(); } catch { /* Voice already ended. */ }
        spray?.disconnect(); filter?.disconnect();
        oscillator.disconnect(); audio.disconnect(); audio.gain.disconnect(); audio.removeFromParent();
      }
      voices.add(finish); oscillator.onended = finish;
      oscillator.start(); oscillator.stop(now + .23);
    },
    dispose() { for (const finish of voices) finish(); },
  };
}
