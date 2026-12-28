// Procedural Web Audio synth for Skee-Roll.
// Never started in create(); lazily initialized on the first active update()
// and routed through PlayWall's shared fading game channel (audioOut).

import { audioOut } from '../kit.js';
import { clamp } from './layout.js';

export function createAudio() {
  const out = audioOut();
  if (!out) return null;

  const { ctx, master, noise } = out;
  const bus = ctx.createGain();
  bus.gain.value = 0.82;
  bus.connect(master);

  // Continuous wooden rolling rumble bed (pitch & volume modulated by ball speed on lane)
  const rollSrc = ctx.createBufferSource();
  rollSrc.buffer = noise;
  rollSrc.loop = true;

  const rollBody = ctx.createBiquadFilter();
  rollBody.type = 'bandpass';
  rollBody.frequency.value = 160;
  rollBody.Q.value = 2.4;

  const rollLow = ctx.createBiquadFilter();
  rollLow.type = 'lowpass';
  rollLow.frequency.value = 380;

  const rollGain = ctx.createGain();
  rollGain.gain.value = 0.0001;

  rollSrc.connect(rollBody).connect(rollLow).connect(rollGain).connect(bus);
  rollSrc.start();

  const activeSources = new Set();
  let disposed = false;
  let lastImpact = 0;

  function playTone(fStart, fEnd, dur, peak, delay = 0, type = 'triangle', pan = 0) {
    if (disposed || activeSources.size >= 40) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const panner = ctx.createStereoPanner();

    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, fStart), t0);
    if (fEnd && fEnd !== fStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, fEnd), t0 + dur);
    }

    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(peak, t0 + Math.min(0.01, dur * 0.15));
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    panner.pan.value = clamp(pan, -0.85, 0.85);
    osc.connect(gain).connect(panner).connect(bus);

    activeSources.add(osc);
    osc.onended = () => {
      activeSources.delete(osc);
      osc.disconnect();
      gain.disconnect();
      panner.disconnect();
    };
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function playNoise(fStart, fEnd, dur, peak, q = 1.4, delay = 0, pan = 0) {
    if (disposed || activeSources.size >= 40) return;
    const t0 = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    const panner = ctx.createStereoPanner();

    src.buffer = noise;
    filter.type = 'bandpass';
    filter.Q.value = q;
    filter.frequency.setValueAtTime(Math.max(60, fStart), t0);
    if (fEnd && fEnd !== fStart) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(60, fEnd), t0 + dur);
    }

    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(peak, t0 + Math.min(0.012, dur * 0.18));
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    panner.pan.value = clamp(pan, -0.85, 0.85);
    src.connect(filter).connect(gain).connect(panner).connect(bus);

    activeSources.add(src);
    src.onended = () => {
      activeSources.delete(src);
      src.disconnect();
      filter.disconnect();
      gain.disconnect();
      panner.disconnect();
    };
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  function playScoreChime(tier, gold, pan) {
    if (tier === 0) {
      // 10: warm single chime
      playTone(523.25, 523.25, 0.28, 0.16, 0, 'triangle', pan);
      playTone(1046.5, 1046.5, 0.18, 0.06, 0.01, 'sine', pan);
    } else if (tier === 1) {
      // 20: warm two-note chime
      playTone(587.33, 587.33, 0.24, 0.15, 0, 'triangle', pan);
      playTone(783.99, 783.99, 0.3, 0.17, 0.065, 'triangle', pan);
    } else if (tier === 2) {
      // 30: bright three-note triad
      const notes = [659.25, 783.99, 1046.5];
      for (let i = 0; i < notes.length; i++) {
        playTone(notes[i], notes[i], 0.28, 0.15, i * 0.055, 'triangle', pan);
      }
    } else if (tier === 3) {
      // 50: sparkling 4-note ascending arcade arpeggio
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
      for (let i = 0; i < notes.length; i++) {
        playTone(notes[i], notes[i], 0.3, 0.15, i * 0.05, 'triangle', pan);
        playTone(notes[i] * 2, notes[i] * 2, 0.16, 0.05, i * 0.05 + 0.01, 'sine', pan);
      }
    } else {
      // 100: celebratory carnival brass + bell fanfare!
      const brass = [523.25, 659.25, 783.99, 1046.5];
      for (let i = 0; i < brass.length; i++) {
        playTone(brass[i] * 0.98, brass[i], 0.42, 0.14, i * 0.055, 'sawtooth', pan);
        playTone(brass[i] * 1.5, brass[i] * 1.5, 0.32, 0.08, i * 0.055 + 0.015, 'triangle', pan);
      }
      playTone(1567.98, 1567.98, 0.52, 0.15, 0.22, 'sine', pan);
      playTone(2093.0, 2093.0, 0.48, 0.11, 0.27, 'sine', pan);
    }

    if (gold) {
      // Golden Ball 2x crystalline shimmer
      playTone(1760, 1760, 0.34, 0.1, 0.08, 'sine', pan);
      playTone(2349.32, 2349.32, 0.4, 0.09, 0.15, 'sine', pan);
    }
  }

  return {
    event(type, p = {}) {
      if (disposed) return;
      const pan = (p.x ?? 0) * 1.9;
      const now = ctx.currentTime;

      switch (type) {
        case 'pickup':
          // Soft wooden ball pickup clunk + rack slide pop
          playTone(230, 390, 0.075, 0.11, 0, 'triangle', pan);
          playTone(540, 420, 0.06, 0.07, 0.06, 'sine', pan);
          if (p.gold) playTone(1318.5, 1760, 0.16, 0.08, 0.03, 'sine', pan);
          break;

        case 'release':
          // Soft wooden placement + initial roll thud
          playTone(145, 78, 0.12, 0.14, 0, 'sine', pan);
          playNoise(520, 220, 0.09, 0.12, 1.8, 0.01, pan);
          break;

        case 'thud':
          if (now < lastImpact) break;
          lastImpact = now + 0.028;
          playTone(165, 82, 0.09, clamp((p.speed ?? 0.6) * 0.12, 0.04, 0.16), 0, 'sine', pan);
          break;

        case 'rail': {
          if (now < lastImpact) break;
          lastImpact = now + 0.025;
          const amp = clamp((p.speed ?? 0.5) * 0.16, 0.05, 0.2);
          playTone(320, 190, 0.075, amp, 0, 'triangle', pan);
          playNoise(1800, 700, 0.05, amp * 0.85, 2.2, 0, pan);
          break;
        }

        case 'launch':
          // Brief rising air whoosh off the curved jump ramp!
          playNoise(320, 1280, 0.22, clamp(0.11 + (p.speed ?? 1.5) * 0.04, 0.12, 0.24), 1.6, 0, pan);
          playTone(240, 460, 0.14, 0.055, 0, 'sine', pan);
          break;

        case 'score':
          playScoreChime(p.tier ?? 0, !!p.gold, pan);
          break;

        case 'gutter':
          playTone(220, 140, 0.14, 0.07, 0, 'triangle', pan);
          break;

        case 'rackComplete': {
          // Quick cheerful carnival bell fanfare
          const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
          for (let i = 0; i < notes.length; i++) {
            playTone(notes[i], notes[i], 0.36, 0.13, i * 0.075, 'triangle', (i - 2) * 0.2);
            playTone(notes[i] * 2, notes[i] * 2, 0.22, 0.055, i * 0.075 + 0.015, 'sine', (i - 2) * 0.2);
          }
          break;
        }

        default:
          break;
      }
    },

    update(rollSpeed) {
      if (disposed) return;
      const now = ctx.currentTime;
      const speedNorm = clamp((rollSpeed - 0.12) / 2.2, 0, 1);
      const targetVol = speedNorm > 0 ? 0.02 + speedNorm * 0.19 : 0.0001;
      const targetFreq = 115 + speedNorm * 265;
      const targetCut = 260 + speedNorm * 620;

      rollGain.gain.setTargetAtTime(targetVol, now, 0.045);
      rollBody.frequency.setTargetAtTime(targetFreq, now, 0.05);
      rollLow.frequency.setTargetAtTime(targetCut, now, 0.05);
    },

    dispose() {
      if (disposed) return;
      disposed = true;
      try {
        rollGain.gain.cancelScheduledValues(ctx.currentTime);
        rollGain.gain.setValueAtTime(0.0001, ctx.currentTime);
        rollSrc.stop();
      } catch {
        // already stopped
      }
      for (const s of activeSources) {
        try {
          s.stop();
        } catch {
          // ignore
        }
        try {
          s.disconnect();
        } catch {
          // ignore
        }
      }
      activeSources.clear();
      rollSrc.disconnect();
      rollBody.disconnect();
      rollLow.disconnect();
      rollGain.disconnect();
      bus.disconnect();
    },
  };
}
