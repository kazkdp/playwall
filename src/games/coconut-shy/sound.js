// Procedural Web Audio sound engine for Coconut Shy.
// Wired to PlayWall's shared `audioOut().master` game channel.
// Never started in `create()` — initialised lazily on the first active `update()`,
// and disconnects/stops all active nodes cleanly on `dispose()`.
import { audioOut, PENTA } from '../kit.js';

export function createSound() {
  let out = null;
  let disposed = false;
  let lastRattle = 0;
  let lastCurtain = 0;
  const liveNodes = new Set();

  function ready() {
    if (disposed) return null;
    if (out === null) out = audioOut() || false;
    return out || null;
  }

  function track(src, gain) {
    const entry = { src, gain };
    liveNodes.add(entry);
    src.onended = () => {
      liveNodes.delete(entry);
      try { gain.disconnect(); } catch {}
    };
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
    track(osc, g);
    osc.start(t);
    osc.stop(t + a + d + 0.025);
  }

  function noise({ type = 'bandpass', f = 1400, f2 = null, q = 1.6, at = 0, a = 0.003, d = 0.12, peak = 0.1 }) {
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
    track(src, g);
    src.start(t);
    src.stop(t + a + d + 0.025);
  }

  // Rising marimba/bell combo chime for consecutive hits without missing.
  function comboChime(streak = 1) {
    const idx = Math.min(PENTA.length - 1, Math.max(0, streak - 1));
    const note = PENTA[idx];
    // Warm wooden marimba fundamental + bright bell overtone.
    tone({ type: 'triangle', f: note, d: 0.24, peak: 0.115 });
    tone({ type: 'sine', f: note * 2, d: 0.12, peak: 0.045 });
  }

  return {
    grab() {
      // Crisp wooden ball clack pickup from the trough.
      tone({ type: 'triangle', f: 340, f2: 520, d: 0.055, peak: 0.085 });
      noise({ type: 'bandpass', f: 1600, q: 2.4, d: 0.032, peak: 0.045 });
    },

    throw(thrown) {
      if (!thrown) return;
      noise({ type: 'bandpass', f: 580, f2: 1420, q: 1.1, d: 0.085, peak: 0.065 });
      tone({ type: 'sine', f: 210, f2: 330, d: 0.065, peak: 0.04 });
    },

    peg(streak = 1, isGold = false, cause = 'direct') {
      if (cause === 'tip') {
        // Comedic wood-cup tip-off plop + rising marimba combo pitch!
        tone({ type: 'triangle', f: 320, f2: 195, d: 0.11, peak: 0.11 });
        comboChime(streak);
      } else {
        // Punchy woody THWACK / CRACK: resonant hollow coconut knock + crisp wood splinter crack!
        tone({ type: 'triangle', f: 265, f2: 118, a: 0.002, d: 0.11, peak: 0.22 });
        tone({ type: 'sine', f: 590, f2: 310, a: 0.002, d: 0.075, peak: 0.14 });
        noise({ type: 'bandpass', f: 2100, f2: 950, q: 1.9, a: 0.002, d: 0.068, peak: 0.18 });
        comboChime(streak);
      }
      if (isGold) {
        // Extra golden crown firework shimmer cascade!
        noise({ type: 'bandpass', f: 2800, f2: 1100, q: 1.2, at: 0.02, d: 0.16, peak: 0.13 });
        [4, 6, 8, 9].forEach((nIdx, i) => {
          tone({ type: 'triangle', f: PENTA[nIdx], at: 0.03 + i * 0.045, d: 0.28, peak: 0.105 });
          tone({ type: 'sine', f: PENTA[nIdx] * 1.5, at: 0.03 + i * 0.045, d: 0.16, peak: 0.04 });
        });
      }
    },

    bonk(streak = 1) {
      // Loud hollow comic metallic BONK! when popping a striped tin helmet off.
      tone({ type: 'triangle', f: 410, f2: 265, a: 0.002, d: 0.24, peak: 0.21 });
      tone({ type: 'sine', f: 675, f2: 520, a: 0.002, d: 0.18, peak: 0.14 });
      tone({ type: 'square', f: 985, f2: 870, a: 0.002, d: 0.085, peak: 0.055 });
      noise({ type: 'bandpass', f: 2600, f2: 1200, q: 2.5, a: 0.002, d: 0.055, peak: 0.14 });
      comboChime(streak);
    },

    graze() {
      // Initial glancing wood-on-husk brush + startled wobble start.
      tone({ type: 'triangle', f: 420, f2: 280, d: 0.07, peak: 0.12 });
      noise({ type: 'bandpass', f: 1850, q: 2.2, d: 0.05, peak: 0.08 });
    },

    rattle(intensity = 0.6) {
      const o = ready();
      if (!o) return;
      const now = o.ctx.currentTime;
      if (now - lastRattle < 0.055) return;
      lastRattle = now;
      const f = 360 + intensity * 190;
      tone({ type: 'triangle', f, f2: f * 0.78, a: 0.002, d: 0.048, peak: 0.085 * intensity });
      noise({ type: 'bandpass', f: 1400, q: 3.0, d: 0.025, peak: 0.045 * intensity });
    },

    curtain(speed = 2.0, isCoconut = false) {
      const o = ready();
      if (!o) return;
      const now = o.ctx.currentTime;
      if (now - lastCurtain < 0.04) return;
      lastCurtain = now;
      // Soft damped canvas fabric THUMP!
      const k = Math.min(1, Math.max(0.25, speed / 3.4));
      tone({ type: 'sine', f: isCoconut ? 115 : 138, f2: 58, a: 0.004, d: 0.095, peak: 0.13 * k });
      noise({ type: 'lowpass', f: 440, q: 0.9, a: 0.004, d: 0.075, peak: 0.085 * k });
    },

    post(speed = 2.0) {
      const k = Math.min(1, Math.max(0.25, speed / 3.2));
      tone({ type: 'triangle', f: 490, f2: 340, a: 0.002, d: 0.065, peak: 0.11 * k });
      noise({ type: 'bandpass', f: 1550, q: 2.8, d: 0.035, peak: 0.065 * k });
    },

    clear() {
      // Celebratory brass carnival bell chime + bright ascending fanfare!
      [0, 0.13].forEach((at, k) => {
        const g = k === 0 ? 0.16 : 0.115;
        tone({ type: 'sine', f: 1318.5, at, a: 0.002, d: 0.56, peak: g });
        tone({ type: 'sine', f: 2637.0, at, a: 0.002, d: 0.38, peak: g * 0.55 });
        tone({ type: 'triangle', f: 3955.5, at, a: 0.002, d: 0.22, peak: g * 0.30 });
      });
      [0, 2, 4, 5, 7].forEach((idx, i) => {
        tone({ type: 'triangle', f: PENTA[idx], at: 0.06 + i * 0.065, d: 0.25, peak: 0.095 });
      });
    },

    drop() {
      // Clean mechanical wooden post retraction slide.
      tone({ type: 'sine', f: 280, f2: 140, d: 0.22, peak: 0.05 });
    },

    rise() {
      // Playful bouncy pop-up as fresh 5 coconuts spring back onto the lane!
      tone({ type: 'triangle', f: 220, f2: 440, d: 0.20, peak: 0.065 });
      noise({ type: 'bandpass', f: 640, f2: 1080, q: 1.6, d: 0.16, peak: 0.03 });
    },

    dispose() {
      disposed = true;
      for (const entry of liveNodes) {
        try { entry.src.stop(); } catch {}
        try { entry.gain.disconnect(); } catch {}
      }
      liveNodes.clear();
      out = null;
    },
  };
}
