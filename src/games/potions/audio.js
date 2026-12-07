// Potion Pour — Procedural Web Audio API tactile sound synthesizer.
// Uses the shared audio context from ../kit.js (no audio files or network calls).
import { sfx, audioOut, PENTA } from '../kit.js';

export function createPotionAudio() {
  // Continuous pitch-rising pour stream node (created lazily when pouring starts)
  let pour = null;
  let lastSwoosh = 0;

  function ensurePour() {
    if (pour) return pour;
    const out = audioOut();
    if (!out) return null;
    const { ctx, master, noise } = out;

    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;

    // Bandpass noise for liquid stream body
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 420;
    filter.Q.value = 3.2;

    // Resonant sine glug modulated by a bubbling LFO
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = 340;

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 14;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 45;
    lfo.connect(lfoGain).connect(osc.frequency);

    const oscGain = ctx.createGain();
    oscGain.gain.value = 0.04;

    const masterGain = ctx.createGain();
    masterGain.gain.value = 0.0001;

    src.connect(filter).connect(masterGain);
    osc.connect(oscGain).connect(masterGain);
    masterGain.connect(master);

    src.start();
    osc.start();
    lfo.start();

    pour = { ctx, src, filter, osc, lfo, lfoGain, oscGain, masterGain, active: false };
    return pour;
  }

  return {
    // Update continuous pour synth: `active` bool, `fill01` in [0..1] of receiving bottle.
    updatePour(active, fill01, flow01 = 0.4) {
      if (!active && !pour) return;
      const p = active ? ensurePour() : pour;
      if (!p) return;
      const now = p.ctx.currentTime;
      const clamped = Math.max(0, Math.min(1, fill01));
      // Frequency smoothly climbs as receiving bottle fills from 0% to 100%
      const baseFreq = 260 + clamped * 520;
      p.filter.frequency.setTargetAtTime(baseFreq * 1.35, now, 0.04);
      p.osc.frequency.setTargetAtTime(baseFreq, now, 0.04);
      const flow = Math.max(0, Math.min(1, flow01));
      // Trickle = quick light bubbling; big tip = slow deep glugs, louder
      p.lfo.frequency.setTargetAtTime(14 + clamped * 8 - flow * 8, now, 0.06);
      p.lfoGain.gain.setTargetAtTime(30 + flow * 60, now, 0.06);
      p.filter.Q.setTargetAtTime(3.2 - flow * 1.6, now, 0.06);
      p.masterGain.gain.setTargetAtTime(active ? 0.08 + flow * 0.12 : 0.0001, now, active ? 0.035 : 0.05);
      p.active = active;
    },

    // Crisp glass clink on pickup, shelf return, or toast.
    clink(pitch = 1.0, volume = 0.07) {
      const f1 = 1880 * pitch;
      const f2 = 3140 * pitch;
      sfx.tone({ type: 'sine', f: f1, f2: f1 * 0.99, a: 0.002, d: 0.14, peak: volume });
      sfx.tone({ type: 'sine', f: f2, f2: f2 * 0.99, a: 0.002, d: 0.09, peak: volume * 0.55 });
    },

    // Subtle slosh swoosh when shaking a bottle fast.
    slosh(intensity, nowSec) {
      if (nowSec - lastSwoosh < 0.18) return;
      lastSwoosh = nowSec;
      const k = Math.min(1, intensity);
      sfx.noise({
        type: 'bandpass',
        f: 320 + k * 240,
        f2: 520 + k * 340,
        q: 2.2,
        a: 0.02,
        d: 0.16,
        peak: 0.035 * k,
      });
    },

    // Soft glowing lip-assist chime when entering a valid target zone.
    assistSnap() {
      sfx.tone({ type: 'sine', f: 660, f2: 784, a: 0.004, d: 0.08, peak: 0.028 });
    },

    // Juicy hollow cork pop + bright marimba/bell chord on bottle completion.
    corkAndChord(colorIndex = 0) {
      // Hollow cork pop
      sfx.tone({ type: 'sine', f: 190, f2: 560, a: 0.003, d: 0.08, peak: 0.14 });
      sfx.noise({ type: 'bandpass', f: 1400, f2: 2600, q: 2.0, a: 0.002, d: 0.055, peak: 0.08 });
      // Bright marimba/bell chord
      const root = (colorIndex * 2) % 5;
      [0, 2, 4, 5].forEach((step, k) => {
        const f = PENTA[(root + step) % PENTA.length];
        sfx.tone({ type: 'triangle', f, at: 0.06 + k * 0.055, a: 0.004, d: 0.38, peak: 0.085 });
        sfx.tone({ type: 'sine', f: f * 2, at: 0.06 + k * 0.055, a: 0.004, d: 0.22, peak: 0.028 });
      });
    },

    // Celebratory toast clink + sparkling arpeggio when level is solved.
    toastClink() {
      this.clink(1.05, 0.09);
      setTimeout(() => this.clink(1.22, 0.08), 95);
    },

    // Finale: one bell note per finished potion as it joins the ring
    finaleNote(i = 0) {
      const f = PENTA[(i * 2) % PENTA.length];
      sfx.tone({ type: 'triangle', f, a: 0.004, d: 0.5, peak: 0.08 });
      sfx.tone({ type: 'sine', f: f * 2, a: 0.004, d: 0.3, peak: 0.025 });
    },

    // Finale: rising shimmer while the ring spins
    finaleRise() {
      sfx.noise({ type: 'bandpass', f: 600, f2: 3200, q: 2.5, a: 1.2, d: 0.6, peak: 0.05 });
    },

    // Finale burst: soft boom + bright rising arpeggio
    fanfare() {
      sfx.tone({ type: 'sine', f: 110, f2: 55, a: 0.005, d: 0.6, peak: 0.14 });
      sfx.noise({ type: 'lowpass', f: 1800, f2: 200, a: 0.004, d: 0.5, peak: 0.08 });
      [0, 2, 4, 5, 7, 9].forEach((step, k) => {
        const f = PENTA[step % PENTA.length] * (step >= PENTA.length ? 2 : 1);
        sfx.tone({ type: 'triangle', f, at: 0.05 + k * 0.07, a: 0.004, d: 0.45, peak: 0.08 });
        sfx.tone({ type: 'sine', f: f * 2, at: 0.05 + k * 0.07, a: 0.004, d: 0.3, peak: 0.03 });
      });
    },

    bubblePop(pitch = 1.0) {
      sfx.tone({ type: 'sine', f: 540 * pitch, f2: 1120 * pitch, a: 0.002, d: 0.06, peak: 0.045 });
    },

    buttonClick() {
      sfx.tone({ type: 'triangle', f: 420, f2: 220, a: 0.002, d: 0.055, peak: 0.07 });
      sfx.noise({ type: 'bandpass', f: 1800, q: 2.5, a: 0.001, d: 0.03, peak: 0.035 });
    },

    dispose() {
      if (pour) {
        try {
          pour.masterGain.gain.value = 0;
          pour.src.stop();
          pour.osc.stop();
          pour.lfo.stop();
        } catch { /* already stopped */ }
        pour = null;
      }
    },
  };
}
