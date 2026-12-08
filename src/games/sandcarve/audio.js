// Sand Carve: procedural Web Audio synthesizer (zero audio files, zero network).
// - Continuous ASMR sand-digging filtered pink/brown noise modulated by fingertip speed.
// - Climbing pentatonic marimba/kalimba cascade as each marble shoots out of the chute.
// - Rate-limited crisp glass-marble floor clatter (never clips during big floor spills).
// - Spatialized via IWSDK PositionalAudio on player.head's AudioListener when available.

import { PositionalAudio, Group } from '@iwsdk/core';
import { audioOut, sfx, PENTA } from '../kit.js';

// Extended climbing pentatonic scale (2 octaves of warm bright marimba notes)
const MARIMBA_SCALE = [
  ...PENTA,
  2093.0, 2349.32, 2637.02, 3135.96,
];

export function createSandAudio({ parent = null, listener = null } = {}) {
  // The game's own bus for the busy sounds (basin clinks, splashes, hops, the plug, the lock):
  // a gain into a DynamicsCompressorNode into the shared master, so forty marbles landing at
  // once never clip. Made on first use, disconnected on dispose.
  let bus = null;
  function busOut() {
    if (bus) return bus;
    const out = audioOut();
    if (!out) return null;
    const { ctx, master, noise } = out;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -20; comp.knee.value = 12; comp.ratio.value = 6;
    comp.attack.value = 0.003; comp.release.value = 0.18;
    const gain = ctx.createGain();
    gain.gain.value = 0.9;
    gain.connect(comp).connect(master);
    bus = { ctx, gain, comp, noise };
    return bus;
  }
  const env = (g, t, a, d, peak) => {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    return t + a + d + 0.02;
  };
  function btone({ type = 'sine', f = 440, f2 = 0, at = 0, a = 0.003, d = 0.15, peak = 0.06 }) {
    const b = disposed ? null : busOut();
    if (!b) return;
    const t = b.ctx.currentTime + at, o = b.ctx.createOscillator(), g = b.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + a + d);
    o.connect(g).connect(b.gain); o.start(t); o.stop(env(g, t, a, d, peak));
  }
  function bnoise({ type = 'bandpass', f = 1500, f2 = 0, q = 1, at = 0, a = 0.003, d = 0.15, peak = 0.05 }) {
    const b = disposed ? null : busOut();
    if (!b) return;
    const t = b.ctx.currentTime + at, src = b.ctx.createBufferSource(), fl = b.ctx.createBiquadFilter(), g = b.ctx.createGain();
    src.buffer = b.noise; fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t);
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + a + d);
    src.connect(fl).connect(g).connect(b.gain); src.start(t); src.stop(env(g, t, a, d, peak));
  }
  let clinkCd = 0;

  let sandNode = null;
  let sandGain = null;
  let sandBand = null;
  let sandLow = null;
  let sandReady = false;
  let disposed = false;

  // Spatial anchor for chute & floor sounds when IWSDK AudioListener is available
  let spatialAnchor = null;
  let spatialAudio = null;

  // Rate-limiting state for floor clatter, sand crunch/trickle, chute ticks & marimba streak
  let clatterWindowT = 0;
  let clatterCount = 0;
  let lastClatterAt = -1;
  let crunchCd = 0;
  let trickleCd = 0;
  let chuteCd = 0;
  let cascadeIdx = 0;
  let cascadeResetT = 0;

  function ensureSandLoop() {
    if (sandReady || disposed) return sandReady;
    const out = audioOut();
    if (!out) return false;
    const { ctx, master } = out;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    // Generate 2 seconds of smooth pink/brown-weighted grain noise (ASMR sand texture)
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      b3 = 0.850 * b3 + white * 0.085;
      // Blend warm brown rumble with crisp fine-grain hiss
      data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + b3) * 1.45 + white * 0.14));
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 1150;
    band.Q.value = 0.75;

    const low = ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 2600;

    const gain = ctx.createGain();
    gain.gain.value = 0.0001;

    src.connect(band).connect(low).connect(gain).connect(master);
    src.start();

    sandNode = src;
    sandBand = band;
    sandLow = low;
    sandGain = gain;
    sandReady = true;
    return true;
  }

  function ensureSpatial() {
    if (spatialAudio || !parent || !listener) return spatialAudio;
    const lst = typeof listener === 'function' ? listener() : listener;
    if (!lst) return null;
    try {
      spatialAnchor = new Group();
      parent.add(spatialAnchor);
      spatialAudio = new PositionalAudio(lst);
      spatialAudio.setRefDistance(0.5);
      spatialAudio.setMaxDistance(6.0);
      spatialAnchor.add(spatialAudio);
    } catch {
      spatialAudio = null;
    }
    return spatialAudio;
  }

  // Play a short synthesized note, routing to spatialAudio's context if present or shared kit master
  function playMarimbaNote(freq, peak = 0.12, dur = 0.24, pos = null) {
    const out = audioOut();
    if (!out || disposed) return;
    const { ctx, master } = out;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});

    let dest = master;
    const sp = pos ? ensureSpatial() : null;
    if (sp && spatialAnchor && sp.context === ctx) {
      spatialAnchor.position.set(pos.x, pos.y, pos.z);
      dest = sp.getOutput();
    }

    const now = ctx.currentTime;
    // Fundamental woody marimba body
    const osc1 = ctx.createOscillator();
    const g1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);
    g1.gain.setValueAtTime(0.0001, now);
    g1.gain.exponentialRampToValueAtTime(peak, now + 0.004);
    g1.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc1.connect(g1).connect(dest);
    osc1.start(now);
    osc1.stop(now + dur + 0.02);

    // Crisp kalimba/marimba 3.98x harmonic tap (fades very fast for tactile attack)
    const osc2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2.756, now);
    g2.gain.setValueAtTime(0.0001, now);
    g2.gain.exponentialRampToValueAtTime(peak * 0.28, now + 0.002);
    g2.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
    osc2.connect(g2).connect(dest);
    osc2.start(now);
    osc2.stop(now + 0.06);
  }

  return {
    // Call once per frame with carving speed (0 when not actively removing sand).
    setDigIntensity(speed, dt) {
      if (disposed) return;
      clatterWindowT += dt;
      crunchCd = Math.max(0, crunchCd - dt);
      trickleCd = Math.max(0, trickleCd - dt);
      chuteCd = Math.max(0, chuteCd - dt);
      if (clatterWindowT >= 0.12) {
        clatterWindowT = 0;
        clatterCount = 0;
      }
      if (cascadeResetT > 0) {
        cascadeResetT -= dt;
        if (cascadeResetT <= 0) cascadeIdx = 0;
      }

      if (speed <= 0.001) {
        if (sandReady && sandGain) {
          const t = sandGain.context.currentTime;
          sandGain.gain.setTargetAtTime(0.0001, t, 0.035);
        }
        return;
      }

      if (!ensureSandLoop()) return;
      const t = sandGain.context.currentTime;
      const k = Math.min(1, speed / 0.85);
      // Soft ASMR grainy scrape: louder & brighter when swiping faster
      const targetGain = 0.020 + k * 0.075;
      sandGain.gain.setTargetAtTime(targetGain, t, 0.025);
      sandBand.frequency.setTargetAtTime(860 + k * 1220, t, 0.03);
      sandLow.frequency.setTargetAtTime(1950 + k * 2150, t, 0.03);

      // Tactile granular micro-crunch bursts during brisk digging (pseudo-haptic resistance!)
      if (k > 0.25 && crunchCd <= 0) {
        crunchCd = 0.075 + Math.random() * 0.06;
        sfx.noise({
          type: 'bandpass',
          f: 620 + Math.random() * 520,
          q: 2.2,
          a: 0.002,
          d: 0.028,
          peak: 0.018 + k * 0.024,
        });
      }
    },

    // Delicate post-swipe sand trickle tick synced to delayed rim crumbles
    sandTrickle() {
      if (disposed || trickleCd > 0) return;
      trickleCd = 0.09 + Math.random() * 0.06;
      sfx.noise({
        type: 'bandpass',
        f: 2200 + Math.random() * 1100,
        q: 4.0,
        a: 0.001,
        d: 0.018,
        peak: 0.012,
      });
    },

    // Marble rain: a rising sparkle run as the wall bursts open
    rainBurst() {
      if (disposed) return;
      for (let i = 0; i < 8; i++) {
        setTimeout(() => { if (!disposed) playMarimbaNote(MARIMBA_SCALE[Math.min(MARIMBA_SCALE.length - 1, i)] * 2, 0.07, 0.3); }, i * 70);
      }
      sfx.noise({ type: 'bandpass', f: 600, f2: 3200, q: 1.2, a: 0.05, d: 0.9, peak: 0.05 });
    },

    // Soft glass-slide tick when a marble enters the 3D AR chute
    chuteEntry(pos = null) {
      if (disposed || chuteCd > 0) return;
      chuteCd = 0.048;
      const baseF = 1120 + Math.min(8, cascadeIdx) * 45 + Math.random() * 90;
      playMarimbaNote(baseF, 0.036, 0.085, pos);
    },

    // Climbing pentatonic marimba/kalimba plink with harmonic streak shimmer & quota bloom!
    collect(pos = null, golden = false, crossedQuota = false) {
      const streak = cascadeIdx;
      const idx = Math.min(MARIMBA_SCALE.length - 1, streak);
      cascadeIdx = Math.min(MARIMBA_SCALE.length - 1, streak + 1);
      cascadeResetT = 1.25;
      const freq = MARIMBA_SCALE[idx];
      playMarimbaNote(freq, golden ? 0.16 : 0.115, golden ? 0.36 : 0.24, pos);
      // Warm harmonic fifth shimmer on rapid streams (streak 4+) or golden catches
      if (golden || streak >= 3) {
        const shimmerVol = golden ? 0.095 : Math.min(0.068, 0.025 + (streak - 2) * 0.008);
        playMarimbaNote(freq * 1.5, shimmerVol, 0.30, pos);
      }
      // Sparkling celebratory chord bloom the instant the level quota is crossed!
      if (crossedQuota) {
        playMarimbaNote(freq * 1.25, 0.08, 0.38, pos);
        playMarimbaNote(freq * 2.0, 0.075, 0.44, pos);
      }
    },

    // Rate-limited crisp glass-marble clatter on real floor / furniture bounce.
    floorBounce(impactSpeed, pos = null, surface = 'floor') {
      if (disposed || impactSpeed < 0.22) return;
      const out = audioOut();
      if (!out) return;
      const { ctx, master } = out;
      const now = ctx.currentTime;
      if (now - lastClatterAt < 0.022 || clatterCount >= 5) return;
      lastClatterAt = now;
      clatterCount++;

      let dest = master;
      const sp = pos ? ensureSpatial() : null;
      if (sp && spatialAnchor && sp.context === ctx) {
        spatialAnchor.position.set(pos.x, pos.y, pos.z);
        dest = sp.getOutput();
      }

      const k = Math.min(1, (impactSpeed - 0.18) / 2.6);
      const peak = 0.018 + k * 0.068;
      // Warmer resonant glass-on-wood knock for furniture tables vs crisper high clack on floor
      const isTable = surface === 'table';
      const baseF = (isTable ? 1420 : 1920) + Math.random() * (isTable ? 980 : 1480);

      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = isTable ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(baseF, now);
      osc.frequency.exponentialRampToValueAtTime(baseF * 0.76, now + 0.038);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(peak, now + 0.0018);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.044);
      osc.connect(g).connect(dest);
      osc.start(now);
      osc.stop(now + 0.056);
    },

    wakePop() {
      sfx.tone({ type: 'sine', f: 390, f2: 860, a: 0.004, d: 0.11, peak: 0.085 });
      sfx.tone({ type: 'triangle', f: 1180, at: 0.03, a: 0.003, d: 0.09, peak: 0.04 });
    },

    rockTock(strength = 1) {
      const k = Math.min(1, Math.max(0.3, strength));
      sfx.tone({ type: 'triangle', f: 240, f2: 125, a: 0.002, d: 0.055, peak: 0.09 * k });
      sfx.noise({ type: 'bandpass', f: 1450, q: 3.5, a: 0.002, d: 0.045, peak: 0.045 * k });
    },


    gateChime() {
      [2, 4, 7].forEach((n, i) => {
        sfx.tone({ type: 'triangle', f: PENTA[n], at: i * 0.045, a: 0.004, d: 0.22, peak: 0.075 });
      });
    },


    // Soft sandy swoosh when the level smooths itself over and starts again
    smoothOver() {
      sfx.noise({ type: 'bandpass', f: 500, f2: 1400, q: 0.9, a: 0.12, d: 0.55, peak: 0.05 });
      sfx.tone({ type: 'sine', f: 660, f2: 880, at: 0.25, a: 0.01, d: 0.25, peak: 0.035 });
    },

    // Bright rising sparkle when a buried gem is dug free
    gemChime() {
      [0, 4, 7, 9].forEach((n, k) => {
        sfx.tone({ type: 'sine', f: PENTA[n] * 2, at: k * 0.06, a: 0.004, d: 0.32, peak: 0.07 });
      });
    },

    // Each kind of gem has its own voice (Kas 2026-12-07): heard when it locks in, and softly
    // as the level 1 hint. diamond = high glass bell, ruby = warm low chord, emerald = wooden
    // double knock, topaz = sparkly rising run.
    gemVoice(type, vol = 1, at = 0) {
      if (disposed) return;
      const v = vol;
      if (type === 'ruby') {
        [523.25, 659.25, 783.99].forEach((f, k) => sfx.tone({ type: 'triangle', f, at: at + k * 0.03, a: 0.006, d: 0.55, peak: 0.06 * v }));
      } else if (type === 'emerald') {
        [783.99, 1046.5].forEach((f, k) => sfx.tone({ type: 'square', f, at: at + k * 0.11, a: 0.002, d: 0.09, peak: 0.035 * v }));
        [783.99, 1046.5].forEach((f, k) => sfx.tone({ type: 'sine', f: f * 2, at: at + k * 0.11, a: 0.002, d: 0.18, peak: 0.04 * v }));
      } else if (type === 'topaz') {
        [1318.5, 1568, 2093, 2637].forEach((f, k) => sfx.tone({ type: 'sine', f, at: at + k * 0.045, a: 0.003, d: 0.25, peak: 0.05 * v }));
      } else {
        sfx.tone({ type: 'sine', f: 2093, at, a: 0.002, d: 0.7, peak: 0.07 * v });
        sfx.tone({ type: 'sine', f: 3136, at: at + 0.05, a: 0.002, d: 0.6, peak: 0.045 * v });
      }
    },

    // A gem clicks home: a stone thunk, the brass latch turning (two clicks and a short bolt
    // slide), then that gem's own voice (a little tune when every lock is full)
    gemSlot(all = false, type = 'diamond') {
      btone({ type: 'sine', f: 150, f2: 70, a: 0.002, d: 0.14, peak: 0.16 });
      bnoise({ type: 'lowpass', f: 700, a: 0.001, d: 0.06, peak: 0.08 });
      bnoise({ type: 'bandpass', f: 3800, q: 6, at: 0.05, a: 0.001, d: 0.02, peak: 0.07 });
      bnoise({ type: 'bandpass', f: 2600, f2: 1900, q: 3, at: 0.075, a: 0.004, d: 0.07, peak: 0.035 });
      bnoise({ type: 'bandpass', f: 4400, q: 7, at: 0.15, a: 0.001, d: 0.02, peak: 0.08 });
      btone({ type: 'triangle', f: 1046, f2: 1320, at: 0.16, a: 0.002, d: 0.12, peak: 0.06 });
      this.gemVoice(type, 1, 0.22);
      if (all) [0, 2, 4, 7].forEach((n, k) => sfx.tone({ type: 'sine', f: PENTA[n] * 2, at: 0.45 + k * 0.08, a: 0.004, d: 0.35, peak: 0.07 }));
    },


    // The pull-ring catches a gem: a crisp harmonic chord (major triad + octave) as it slorps in
    gemChord(type = 'diamond') {
      const root = { diamond: 659.25, ruby: 523.25, emerald: 587.33, topaz: 783.99 }[type] ?? 659.25;
      [1, 1.25, 1.5, 2].forEach((r, k) => sfx.tone({ type: k === 3 ? 'triangle' : 'sine', f: root * r, at: k * 0.025, a: 0.004, d: 0.7, peak: 0.055 }));
    },

    // Level 1 hint: the waiting gem softly calls with its own voice
    gemHint(type) {
      this.gemVoice(type, 0.55);
    },

    // A jewel lands on the crown; a big shimmer when the crown is full
    crownJewel(full = false) {
      [4, 7, 9].forEach((n, k) => sfx.tone({ type: 'sine', f: PENTA[n] * 2, at: k * 0.05, a: 0.003, d: 0.4, peak: 0.06 }));
      if (full) {
        [0, 2, 4, 5, 7, 9].forEach((n, k) => sfx.tone({ type: 'triangle', f: PENTA[n] * 2, at: 0.25 + k * 0.06, a: 0.004, d: 0.5, peak: 0.07 }));
        sfx.noise({ type: 'bandpass', f: 1200, f2: 4000, q: 1.2, a: 0.05, d: 1.1, peak: 0.05 });
      }
    },

    // Rubbery boing off a bouncy pad
    boing() {
      sfx.tone({ type: 'sine', f: 180, f2: 420, a: 0.003, d: 0.16, peak: 0.09 });
    },


    handBat() {
      sfx.tone({ type: 'sine', f: 680, f2: 1020, a: 0.002, d: 0.07, peak: 0.055 });
    },

    winFanfare() {
      // Bright sparkling pentatonic victory fanfare + soft whoosh
      [0, 2, 4, 5, 7, 9].forEach((n, k) => {
        sfx.tone({ type: 'triangle', f: PENTA[n], at: k * 0.07, a: 0.005, d: 0.36, peak: 0.095 });
      });
      sfx.noise({ type: 'bandpass', at: 0.12, f: 900, f2: 2200, q: 1.2, a: 0.04, d: 0.35, peak: 0.04 });
    },

    // A marble lands in the treasure basin: a glassy clink, a little higher with every marble in
    // it (rate-limited so a downpour stays a shimmer, not a roar)
    basinClink(count = 1, impact = 0.6) {
      if (clinkCd > 0) return;
      clinkCd = 0.035;
      const step = Math.min(14, count) % MARIMBA_SCALE.length;
      const f = MARIMBA_SCALE[step] * (0.98 + Math.random() * 0.04);
      const k = Math.min(1, Math.max(0.35, impact));
      btone({ type: 'sine', f, a: 0.001, d: 0.22, peak: 0.06 * k });
      btone({ type: 'sine', f: f * 2.76, a: 0.001, d: 0.08, peak: 0.025 * k });
      bnoise({ type: 'highpass', f: 5200, a: 0.001, d: 0.02, peak: 0.025 * k });
    },
    // A hand splashes marbles up out of the basin
    splash() {
      bnoise({ type: 'bandpass', f: 2600, f2: 5200, q: 1.4, a: 0.004, d: 0.12, peak: 0.05 });
      btone({ type: 'sine', f: 900, f2: 1500, a: 0.002, d: 0.08, peak: 0.035 });
    },
    // A marble that rolled off hops back into the basin
    hop() {
      btone({ type: 'sine', f: 520, f2: 980, a: 0.003, d: 0.12, peak: 0.04 });
    },
    // The funnel's cork pops out (Deep Dig)
    plugPop() {
      btone({ type: 'sine', f: 420, f2: 1250, a: 0.002, d: 0.07, peak: 0.14 });
      bnoise({ type: 'bandpass', f: 1800, q: 2, a: 0.001, d: 0.05, peak: 0.09 });
      btone({ type: 'triangle', f: 1568, at: 0.08, a: 0.003, d: 0.25, peak: 0.04 });
    },
    // The view slides down to the deeper stage
    panWhoosh() {
      bnoise({ type: 'bandpass', f: 1400, f2: 320, q: 0.9, a: 0.18, d: 0.75, peak: 0.06 });
      btone({ type: 'sine', f: 330, f2: 165, a: 0.2, d: 0.7, peak: 0.035 });
    },
    // Air draft fan pushes a marble
    fanWhoosh() {
      bnoise({ type: 'bandpass', f: 900, f2: 2200, q: 0.8, a: 0.02, d: 0.16, peak: 0.03 });
    },
    // Bouncy mushroom spring
    mushroomBoing() {
      btone({ type: 'sine', f: 160, f2: 480, a: 0.003, d: 0.18, peak: 0.08 });
      btone({ type: 'triangle', f: 320, f2: 960, a: 0.003, d: 0.1, peak: 0.025 });
    },
    tick(dt) {
      clinkCd = Math.max(0, clinkCd - dt);
    },

    dispose() {
      disposed = true;
      if (bus) { try { bus.gain.disconnect(); bus.comp.disconnect(); } catch { /* ignore */ } bus = null; }
      if (sandNode) {
        try { sandNode.stop(); sandNode.disconnect(); } catch { /* already stopped */ }
        sandNode = null;
      }
      if (sandGain) { try { sandGain.disconnect(); } catch { /* ignore */ } sandGain = null; }
      if (sandBand) { try { sandBand.disconnect(); } catch { /* ignore */ } sandBand = null; }
      if (sandLow) { try { sandLow.disconnect(); } catch { /* ignore */ } sandLow = null; }
      if (spatialAudio) { try { spatialAudio.disconnect(); } catch { /* ignore */ } spatialAudio = null; }
      if (spatialAnchor && spatialAnchor.parent) {
        spatialAnchor.parent.remove(spatialAnchor);
        spatialAnchor = null;
      }
    },
  };
}
