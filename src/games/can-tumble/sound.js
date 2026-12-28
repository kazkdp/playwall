// Pure Web Audio carnival sound effects wired to PlayWall's shared game channel
// (`audioOut().master`). Never starts in create(): initialised lazily on first
// update/event and silenced automatically when the game exits.
import { audioOut, PENTA } from '../kit.js';

export function createSound() {
  let out = null;
  let lastClatter = 0;

  function ready() {
    if (out === null) out = audioOut() || false;
    return out || null;
  }

  function tone({ type = 'sine', f = 440, f2 = null, at = 0, a = 0.004, d = 0.2, peak = 0.14 }) {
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
    osc.start(t);
    osc.stop(t + a + d + 0.025);
  }

  function noise({ type = 'bandpass', f = 1400, f2 = null, q = 1.6, at = 0, a = 0.004, d = 0.12, peak = 0.1 }) {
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
    src.start(t);
    src.stop(t + a + d + 0.025);
  }

  // Metallic tin-can clatter with rising combo chime pitch.
  function clatter(combo = 1, kind = 'can', soft = false) {
    const o = ready();
    if (!o) return;
    const now = o.ctx.currentTime;
    if (now - lastClatter < 0.028) return;
    lastClatter = now;

    const note = PENTA[Math.min(PENTA.length - 1, Math.max(0, (combo - 1) % PENTA.length))];
    const heavy = kind === 'heavy';
    const gain = soft ? 0.055 : 0.13;

    // Bright tin ring partials (inharmonic metallic pair) + rising melodic chime.
    const base = heavy ? 290 : 720 + Math.min(combo, 8) * 45;
    tone({ type: 'triangle', f: base, f2: base * 0.94, d: heavy ? 0.22 : 0.15, peak: gain * 0.85 });
    tone({ type: 'sine', f: base * 1.47, f2: base * 1.42, d: 0.11, peak: gain * 0.55 });
    if (!soft) {
      tone({ type: 'sine', f: note, d: 0.22, peak: 0.095 });
      noise({ type: 'bandpass', f: heavy ? 900 : 2800, f2: 1200, q: 2.8, d: 0.075, peak: gain * 0.75 });
    }
  }

  return {
    grab() {
      tone({ type: 'sine', f: 300, f2: 470, d: 0.065, peak: 0.08 });
    },
    throw(thrown) {
      if (!thrown) return;
      noise({ type: 'bandpass', f: 650, f2: 1450, q: 1.2, d: 0.09, peak: 0.065 });
      tone({ type: 'sine', f: 220, f2: 340, d: 0.07, peak: 0.045 });
    },
    hit(kind) {
      if (kind === 'heavy') {
        tone({ type: 'triangle', f: 165, f2: 95, d: 0.18, peak: 0.18 });
        noise({ type: 'bandpass', f: 1100, q: 2.0, d: 0.09, peak: 0.12 });
      } else {
        tone({ type: 'triangle', f: 340, f2: 190, d: 0.1, peak: 0.13 });
        noise({ type: 'bandpass', f: 2200, q: 1.8, d: 0.06, peak: 0.11 });
      }
    },
    knock(combo, kind) {
      clatter(combo, kind, false);
    },
    land(speed, kind) {
      if (speed < 0.65) return;
      clatter(1 + Math.floor(Math.min(5, speed)), kind, true);
    },
    cascade() {
      // Metallic clang when a flying can bangs against a heavy striped can.
      tone({ type: 'square', f: 260, f2: 210, d: 0.11, peak: 0.075 });
      tone({ type: 'sine', f: 590, f2: 530, d: 0.1, peak: 0.06 });
    },
    gold() {
      // Sparkling confetti pop burst.
      noise({ type: 'bandpass', f: 2400, f2: 900, q: 1.1, d: 0.14, peak: 0.14 });
      [4, 6, 8, 9].forEach((idx, i) => {
        tone({ type: 'triangle', f: PENTA[idx], at: i * 0.045, d: 0.24, peak: 0.1 });
      });
    },
    thud(speed) {
      const k = Math.min(1, speed / 3.5);
      tone({ type: 'sine', f: 145, f2: 72, d: 0.08, peak: 0.11 * k });
      noise({ type: 'lowpass', f: 520, q: 0.8, d: 0.055, peak: 0.06 * k });
    },
    clear() {
      // Bright brass carnival bell + cheerful arpeggio!
      [0, 0.14].forEach((at, k) => {
        const g = k === 0 ? 0.16 : 0.12;
        tone({ type: 'sine', f: 1318.5, at, a: 0.002, d: 0.55, peak: g });
        tone({ type: 'sine', f: 2637.0, at, a: 0.002, d: 0.38, peak: g * 0.55 });
        tone({ type: 'triangle', f: 3955.5, at, a: 0.002, d: 0.22, peak: g * 0.3 });
      });
      [0, 2, 4, 5, 7].forEach((idx, i) => {
        tone({ type: 'triangle', f: PENTA[idx], at: 0.06 + i * 0.075, d: 0.28, peak: 0.095 });
      });
    },
    rise() {
      // Subtle mechanical wooden slide-up purr.
      tone({ type: 'sine', f: 180, f2: 330, d: 0.28, peak: 0.05 });
      noise({ type: 'bandpass', f: 540, f2: 880, q: 1.5, d: 0.22, peak: 0.035 });
    },
  };
}
