// Procedural Web Audio carnival synthesizer for Boop-a-Critter.
// Wired to PlayWall's shared `audioOut().master` channel. Never starts in create():
// initialized lazily on first active update and cleanly disconnected on dispose.
import { audioOut } from '../kit.js';

// Bright rising marimba/xylophone carnival pentatonic scale (C5 -> A6).
const MARIMBA_SCALE = [
  523.25, // C5
  587.33, // D5
  659.25, // E5
  783.99, // G5
  880.0,  // A5
  1046.5, // C6
  1174.66,// D6
  1318.51,// E6
  1567.98,// G6
  1760.0, // A6
];

export function createSound() {
  let out = null;
  let disposed = false;
  let lastPop = 0;

  function ready() {
    if (disposed) return null;
    if (out === null) out = audioOut() || false;
    return out || null;
  }

  function tone({ type = 'sine', f = 440, f2 = null, at = 0, a = 0.004, d = 0.18, peak = 0.14 }) {
    const o = ready();
    if (!o) return;
    const { ctx, master } = o;
    const t = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, f), t);
    if (f2) osc.frequency.exponentialRampToValueAtTime(Math.max(30, f2), t + a + d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    osc.connect(g).connect(master);
    osc.onended = () => {
      try { osc.disconnect(); g.disconnect(); } catch { /* ignore */ }
    };
    osc.start(t);
    osc.stop(t + a + d + 0.025);
  }

  function noise({ type = 'bandpass', f = 1400, f2 = null, q = 1.6, at = 0, a = 0.003, d = 0.08, peak = 0.1 }) {
    const o = ready();
    if (!o) return;
    const { ctx, master, noise: buf } = o;
    const t = ctx.currentTime + at;
    const src = ctx.createBufferSource();
    const flt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    src.buffer = buf;
    flt.type = type;
    flt.Q.value = q;
    flt.frequency.setValueAtTime(Math.max(60, f), t);
    if (f2) flt.frequency.exponentialRampToValueAtTime(Math.max(60, f2), t + a + d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    src.connect(flt).connect(g).connect(master);
    src.onended = () => {
      try { src.disconnect(); flt.disconnect(); g.disconnect(); } catch { /* ignore */ }
    };
    src.start(t);
    src.stop(t + a + d + 0.025);
  }

  // Springy rubber BOING using a brief FM pitch wobble for cartoon elasticity.
  function boingVoice(baseF, peak = 0.14) {
    const o = ready();
    if (!o) return;
    const { ctx, master } = o;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const g = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseF, t);
    osc.frequency.exponentialRampToValueAtTime(baseF * 2.55, t + 0.075);
    osc.frequency.exponentialRampToValueAtTime(baseF * 1.9, t + 0.24);

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(26, t);
    lfoGain.gain.setValueAtTime(42, t);
    lfoGain.gain.exponentialRampToValueAtTime(4, t + 0.24);

    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);

    lfo.connect(lfoGain).connect(osc.frequency);
    osc.connect(g).connect(master);

    osc.onended = () => {
      try { lfo.disconnect(); lfoGain.disconnect(); osc.disconnect(); g.disconnect(); } catch { /* ignore */ }
    };
    lfo.start(t);
    osc.start(t);
    lfo.stop(t + 0.28);
    osc.stop(t + 0.28);
  }

  return {
    // Soft wooden pop as a critter emerges from its hole.
    pop(holeId = 0) {
      const o = ready();
      if (!o) return;
      const now = o.ctx.currentTime;
      if (now - lastPop < 0.04) return;
      lastPop = now;
      const f = 225 + (holeId % 4) * 28;
      tone({ type: 'sine', f, f2: f * 1.75, a: 0.003, d: 0.065, peak: 0.06 });
      noise({ type: 'bandpass', f: 980, f2: 1450, q: 2.4, a: 0.002, d: 0.032, peak: 0.035 });
    },

    // Bare-hand slap impact: punchy palm thump + springy rubber BOING! + rising marimba note.
    boop(scaleStep = 1, isBonus = false) {
      const idx = Math.min(MARIMBA_SCALE.length - 1, Math.max(0, scaleStep - 1));
      const note = MARIMBA_SCALE[idx];

      // 1. Crisp bare-hand slap snap + low tactile thump for phantom haptics.
      noise({ type: 'bandpass', f: 1850, f2: 820, q: 1.4, a: 0.002, d: 0.048, peak: 0.13 });
      tone({ type: 'triangle', f: 160, f2: 68, a: 0.002, d: 0.065, peak: 0.15 });

      // 2. Springy rubber BOING!
      boingVoice(165 + idx * 14, 0.13);

      // 3. Rising wooden marimba / xylophone scale chime.
      tone({ type: 'sine', f: note, a: 0.003, d: 0.26, peak: 0.145 });
      tone({ type: 'triangle', f: note * 4, a: 0.002, d: 0.055, peak: 0.045 });
      if (isBonus) {
        tone({ type: 'sine', f: note * 1.5, at: 0.04, a: 0.003, d: 0.24, peak: 0.10 });
      }
    },

    // Distinct comic metallic BONK! when popping a hard hat off a helmeted critter.
    bonk() {
      // Punchy impact snap + hollow metallic hard-hat clang (inharmonic partials).
      noise({ type: 'bandpass', f: 2200, f2: 950, q: 2.1, a: 0.002, d: 0.055, peak: 0.13 });
      tone({ type: 'triangle', f: 420, f2: 365, a: 0.002, d: 0.19, peak: 0.16 });
      tone({ type: 'sine', f: 695, f2: 660, a: 0.002, d: 0.16, peak: 0.115 });
      tone({ type: 'sine', f: 1180, f2: 1120, a: 0.002, d: 0.11, peak: 0.07 });
      // Brief upward spin whistle as the helmet pops into the air.
      tone({ type: 'sine', f: 560, f2: 1220, at: 0.03, a: 0.01, d: 0.14, peak: 0.05 });
    },

    // Bright carnival double-bell chime on simultaneous two-hand twin slap!
    twin() {
      const hits = [0, 0.11];
      for (let k = 0; k < hits.length; k++) {
        const at = hits[k];
        const gain = k === 0 ? 0.15 : 0.13;
        tone({ type: 'sine', f: 1318.51, at, a: 0.002, d: 0.42, peak: gain });
        tone({ type: 'sine', f: 2637.02, at, a: 0.002, d: 0.28, peak: gain * 0.55 });
        tone({ type: 'triangle', f: 3955.53, at, a: 0.002, d: 0.16, peak: gain * 0.28 });
      }
      // Sparkly joyful chord flourish.
      tone({ type: 'triangle', f: 1046.5, at: 0.05, a: 0.004, d: 0.26, peak: 0.08 });
      tone({ type: 'triangle', f: 1567.98, at: 0.10, a: 0.004, d: 0.28, peak: 0.08 });
    },

    // Cheeky squeaky party-horn TOOT! when an un-slapped critter ducks away (zero penalty).
    toot() {
      const o = ready();
      if (!o) return;
      const { ctx, master } = o;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const flt = ctx.createBiquadFilter();
      const g = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(490, t);
      osc.frequency.exponentialRampToValueAtTime(660, t + 0.08);
      osc.frequency.exponentialRampToValueAtTime(580, t + 0.22);
      osc.frequency.exponentialRampToValueAtTime(430, t + 0.30);

      flt.type = 'bandpass';
      flt.Q.value = 4.2;
      flt.frequency.setValueAtTime(1250, t);
      flt.frequency.exponentialRampToValueAtTime(1750, t + 0.12);
      flt.frequency.exponentialRampToValueAtTime(1050, t + 0.30);

      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.11, t + 0.015);
      g.gain.setValueAtTime(0.095, t + 0.21);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);

      osc.connect(flt).connect(g).connect(master);
      osc.onended = () => {
        try { osc.disconnect(); flt.disconnect(); g.disconnect(); } catch { /* ignore */ }
      };
      osc.start(t);
      osc.stop(t + 0.34);

      // Little cheeky giggle blip right after the toot.
      tone({ type: 'sine', f: 740, f2: 960, at: 0.24, a: 0.005, d: 0.06, peak: 0.045 });
      tone({ type: 'sine', f: 860, f2: 1120, at: 0.31, a: 0.005, d: 0.06, peak: 0.04 });
    },

    dispose() {
      disposed = true;
      out = null;
    },
  };
}
