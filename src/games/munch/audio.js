// Pure procedural 3D Spatial Web Audio synthesizer & Katamari-style Adaptive Music Groove
// for Monster Munch v2 (IWSDK 1.2.0).
// - Adaptive 4-layer world music routes directly to head-locked non-spatial stereo so head turns never pan it.
// - Triple PositionalAudio emitters: floor pit (floorBus), monster mouth (monsterBus), and bare-hand / prop
//   interaction point (handBus) for tactile grab clicks, throw whooshes, scoop rustles & room-wall ricochets.
import { Object3D, PositionalAudio } from '@iwsdk/core';
import { audioOut, PENTA } from '../kit.js';

const WORLD_GROOVES = {
  toytown: {
    bpm: 112,
    bass: [130.81, 0, 196.0, 0, 146.83, 0, 164.81, 196.0],
    melody: [523.25, 0, 659.25, 587.33, 783.99, 0, 659.25, 0],
    sparkle: [1046.5, 0, 0, 783.99, 0, 880.0, 0, 1046.5],
    wave: 'triangle',
  },
  candyland: {
    bpm: 118,
    bass: [174.61, 0, 220.0, 0, 196.0, 0, 261.63, 0],
    melody: [698.46, 783.99, 0, 880.0, 987.77, 0, 880.0, 783.99],
    sparkle: [1396.91, 0, 1046.5, 0, 1174.66, 0, 1318.51, 0],
    wave: 'sine',
  },
  neonspace: {
    bpm: 122,
    bass: [146.83, 146.83, 0, 220.0, 174.61, 0, 196.0, 220.0],
    melody: [587.33, 0, 739.99, 880.0, 0, 783.99, 659.25, 0],
    sparkle: [1174.66, 880.0, 0, 1318.51, 0, 1174.66, 987.77, 0],
    wave: 'triangle',
  },
  icekingdom: {
    bpm: 104,
    bass: [196.0, 0, 246.94, 0, 164.81, 0, 220.0, 0],
    melody: [783.99, 0, 987.77, 0, 1174.66, 987.77, 880.0, 0],
    sparkle: [1567.98, 0, 0, 1174.66, 0, 1318.51, 0, 1567.98],
    wave: 'sine',
  },
};

export function createMunchAudio({ parent = null, getListener = null } = {}) {
  let ctx = null;
  let floorBus = null;
  let monsterBus = null;
  let handBus = null;
  let musicBus = null;
  let noiseBuf = null;
  let ownsCtx = false;
  let disposed = false;

  let floorHolder = null;
  let monsterHolder = null;
  let handHolder = null;
  let floorPA = null;
  let monsterPA = null;
  let handPA = null;

  let lastBumpAt = 0;
  let lastPopAt = 0;
  let lastChompAt = 0;
  let lastSqueakAt = 0;
  let lastCreakAt = 0;
  let lastClatterAt = 0;
  let lastCollapseAt = 0;
  let lastHoverAt = 0;
  let lastScoopAt = 0;
  let lastRicochetAt = 0;

  let musicStepTimer = 0;
  let musicStepIndex = 0;
  let musicStepsPlayed = 0;
  const activeNodes = new Set();

  function buildNoiseBuffer(audioCtx) {
    const buf = audioCtx.createBuffer(1, audioCtx.sampleRate, audioCtx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
    return buf;
  }

  function ensure() {
    if (disposed) return false;
    if (ctx && floorBus && monsterBus && handBus && musicBus) {
      if (ctx.state === 'suspended') {
        try { ctx.resume(); } catch { /* gesture required */ }
      }
      return true;
    }

    try {
      const listener = getListener?.();
      if (listener?.context && parent) {
        ctx = listener.context;
        noiseBuf = buildNoiseBuffer(ctx);
        ownsCtx = false;

        floorBus = ctx.createGain();
        floorBus.gain.value = 0.90;
        floorHolder = new Object3D();
        parent.add(floorHolder);
        floorPA = new PositionalAudio(listener);
        floorPA.setRefDistance(0.65);
        floorPA.setRolloffFactor(1.05);
        floorPA.setNodeSource(floorBus);
        floorHolder.add(floorPA);

        monsterBus = ctx.createGain();
        monsterBus.gain.value = 0.95;
        monsterHolder = new Object3D();
        parent.add(monsterHolder);
        monsterPA = new PositionalAudio(listener);
        monsterPA.setRefDistance(0.85);
        monsterPA.setRolloffFactor(0.9);
        monsterPA.setNodeSource(monsterBus);
        monsterHolder.add(monsterPA);

        // 3rd spatial emitter for bare-hand grabs, throws, pinata whacks & wall ricochets
        handBus = ctx.createGain();
        handBus.gain.value = 0.92;
        handHolder = new Object3D();
        parent.add(handHolder);
        handPA = new PositionalAudio(listener);
        handPA.setRefDistance(0.45);
        handPA.setRolloffFactor(1.15);
        handPA.setNodeSource(handBus);
        handHolder.add(handPA);

        // Head-locked non-spatial stereo music bus (never routed through monsterBus!)
        musicBus = ctx.createGain();
        musicBus.gain.value = 0.20;
        const stereoOut = typeof listener.getInput === 'function' ? listener.getInput() : ctx.destination;
        musicBus.connect(stereoOut);

        if (ctx.state === 'suspended') {
          try { ctx.resume(); } catch { /* optional */ }
        }
        return true;
      }

      const shared = audioOut();
      if (shared && shared.ctx) {
        ctx = shared.ctx;
        noiseBuf = shared.noise;
        floorBus = ctx.createGain();
        floorBus.gain.value = 0.85;
        floorBus.connect(shared.master);
        monsterBus = ctx.createGain();
        monsterBus.gain.value = 0.85;
        monsterBus.connect(shared.master);
        handBus = ctx.createGain();
        handBus.gain.value = 0.88;
        handBus.connect(shared.master);
        musicBus = ctx.createGain();
        musicBus.gain.value = 0.20;
        musicBus.connect(shared.master);
        ownsCtx = false;
      } else {
        const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!AC) return false;
        ctx = new AC();
        noiseBuf = buildNoiseBuffer(ctx);
        floorBus = ctx.createGain();
        floorBus.gain.value = 0.5;
        floorBus.connect(ctx.destination);
        monsterBus = ctx.createGain();
        monsterBus.gain.value = 0.5;
        monsterBus.connect(ctx.destination);
        handBus = ctx.createGain();
        handBus.gain.value = 0.52;
        handBus.connect(ctx.destination);
        musicBus = ctx.createGain();
        musicBus.gain.value = 0.16;
        musicBus.connect(ctx.destination);
        ownsCtx = true;
      }

      if (ctx.state === 'suspended') {
        try { ctx.resume(); } catch { /* optional */ }
      }
      return true;
    } catch {
      ctx = null;
      floorBus = null;
      monsterBus = null;
      handBus = null;
      musicBus = null;
      return false;
    }
  }

  function setEmitterPositions(vx, fy, vz, mx, my, mz) {
    if (floorHolder) floorHolder.position.set(vx, fy + 0.05, vz);
    if (monsterHolder) monsterHolder.position.set(mx, my, mz);
  }

  function setHandEmitterPosition(hx, hy, hz) {
    if (handHolder) handHolder.position.set(hx, hy, hz);
  }

  function track(node) {
    activeNodes.add(node);
    node.onended = () => {
      activeNodes.delete(node);
      try { node.disconnect(); } catch { /* already disconnected */ }
    };
    return node;
  }

  function busFor(where) {
    if (where === 'music') return musicBus;
    if (where === 'hand') return handBus || floorBus;
    return where === 'monster' ? monsterBus : floorBus;
  }

  function tone({ where = 'floor', type = 'sine', f = 440, f2 = null, at = 0, a = 0.006, d = 0.16, peak = 0.14 }) {
    if (!ensure()) return;
    const out = busFor(where);
    if (!out) return;
    const t = ctx.currentTime + at;
    const osc = track(ctx.createOscillator());
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(28, f), t);
    if (f2) osc.frequency.exponentialRampToValueAtTime(Math.max(28, f2), t + a + d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    osc.connect(g).connect(out);
    osc.start(t);
    osc.stop(t + a + d + 0.02);
  }

  function noise({ where = 'floor', filter = 'bandpass', f = 1400, f2 = null, q = 1.4, at = 0, a = 0.005, d = 0.12, peak = 0.12 }) {
    if (!ensure() || !noiseBuf) return;
    const out = busFor(where);
    if (!out) return;
    const t = ctx.currentTime + at;
    const src = track(ctx.createBufferSource());
    const biq = ctx.createBiquadFilter();
    const g = ctx.createGain();
    src.buffer = noiseBuf;
    biq.type = filter;
    biq.Q.value = q;
    biq.frequency.setValueAtTime(Math.max(40, f), t);
    if (f2) biq.frequency.exponentialRampToValueAtTime(Math.max(40, f2), t + a + d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    src.connect(biq).connect(g).connect(out);
    src.start(t);
    src.stop(t + a + d + 0.02);
  }

  // ---- KATAMARI-STYLE ADAPTIVE 4-LAYER PROCEDURAL MUSIC GROOVE (Head-locked Stereo) ----
  function updateMusic(dt, { themeId = 'toytown', stage = 0, active = true } = {}) {
    if (disposed || !active) return;
    const groove = WORLD_GROOVES[themeId] || WORLD_GROOVES.toytown;
    const bpmBoost = stage >= 3 ? 1.09 : (1.0 + stage * 0.02);
    const stepDur = (60 / (groove.bpm * bpmBoost)) * 0.5;
    musicStepTimer += dt;
    if (musicStepTimer < stepDur) return;
    musicStepTimer -= stepDur;

    const step = musicStepIndex % 8;
    musicStepIndex = (musicStepIndex + 1) % 32;
    musicStepsPlayed++;

    if (!ensure()) return;

    const bassNote = groove.bass[step];
    if (bassNote > 0) {
      tone({ where: 'music', type: 'sine', f: bassNote, f2: bassNote * 0.99, a: 0.008, d: stepDur * 0.85, peak: 0.24 });
    }
    if (step % 2 === 1) {
      noise({ where: 'music', filter: 'highpass', f: 4200, q: 1.0, a: 0.002, d: 0.032, peak: stage >= 2 ? 0.055 : 0.032 });
    }

    if (stage >= 1) {
      const mel = groove.melody[step];
      if (mel > 0) {
        tone({ where: 'music', type: groove.wave, f: mel, a: 0.007, d: stepDur * 0.95, peak: 0.14 });
      }
    }

    if (stage >= 2) {
      const sp = groove.sparkle[step];
      if (sp > 0) {
        tone({ where: 'music', type: 'sine', f: sp, a: 0.005, d: stepDur * 1.1, peak: 0.085 });
      }
      if (step === 2 || step === 6) {
        tone({ where: 'music', type: 'triangle', f: 880, f2: 440, a: 0.002, d: 0.035, peak: 0.075 });
      }
    }

    if (stage >= 3 && (step === 0 || step === 4)) {
      const lift = groove.melody[step] || groove.melody[0];
      if (lift > 0) {
        tone({ where: 'music', type: 'sine', f: lift * 1.5, a: 0.006, d: stepDur * 1.35, peak: 0.09 });
      }
    }
  }

  // ---- BARE-HAND TACTILE AUDIO SUBSTITUTES (Spatialized at handBus!) ----
  function playHandHover() {
    if (!ensure()) return;
    const now = ctx.currentTime;
    if (now - lastHoverAt < 0.11) return;
    lastHoverAt = now;
    tone({ where: 'hand', type: 'sine', f: 1180, f2: 1480, a: 0.002, d: 0.032, peak: 0.045 });
  }

  function playHandGrab() {
    tone({ where: 'hand', type: 'triangle', f: 420, f2: 840, a: 0.002, d: 0.045, peak: 0.11 });
    noise({ where: 'hand', filter: 'bandpass', f: 2400, f2: 1200, q: 2.0, a: 0.002, d: 0.025, peak: 0.06 });
  }

  function playHandThrow(speed = 2.0) {
    const boost = Math.min(2.2, Math.max(0.6, speed * 0.45));
    noise({ where: 'hand', filter: 'bandpass', f: 650 * boost, f2: 2100 * boost, q: 1.2, a: 0.006, d: 0.11, peak: 0.09 });
    tone({ where: 'hand', type: 'sine', f: 260 * boost, f2: 520 * boost, a: 0.004, d: 0.075, peak: 0.065 });
  }

  function playScoopRustle() {
    if (!ensure()) return;
    const now = ctx.currentTime;
    if (now - lastScoopAt < 0.10) return;
    lastScoopAt = now;
    noise({ where: 'hand', filter: 'bandpass', f: 1350, f2: 680, q: 1.4, a: 0.004, d: 0.065, peak: 0.065 });
    tone({ where: 'hand', type: 'triangle', f: 340 + Math.random() * 160, f2: 240, a: 0.003, d: 0.04, peak: 0.045 });
  }

  function playWallRicochet() {
    if (!ensure()) return;
    const now = ctx.currentTime;
    if (now - lastRicochetAt < 0.07) return;
    lastRicochetAt = now;
    const f = 320 + Math.random() * 180;
    tone({ where: 'hand', type: 'triangle', f, f2: f * 0.52, a: 0.002, d: 0.07, peak: 0.12 });
    noise({ where: 'hand', filter: 'bandpass', f: 1400, f2: 520, q: 1.8, a: 0.002, d: 0.04, peak: 0.075 });
  }

  function playMidLevelCatch(seq = 0) {
    const note = PENTA[seq % PENTA.length];
    noise({ where: 'monster', filter: 'lowpass', f: 1200, f2: 260, q: 1.2, a: 0.003, d: 0.08, peak: 0.13 });
    tone({ where: 'monster', type: 'triangle', f: note * 0.65, f2: note * 1.15, a: 0.004, d: 0.11, peak: 0.14 });
    tone({ where: 'monster', type: 'sine', f: note * 1.5, at: 0.055, a: 0.005, d: 0.16, peak: 0.095 });
  }

  // ---- CORE FLOOR / MONSTER SFX ----
  function playSwallow(streak = 1, tier = 0, isIce = false) {
    const idx = Math.min(PENTA.length - 1, (Math.max(1, streak) - 1) % PENTA.length);
    const octave = streak > PENTA.length ? 1.5 : 1.0;
    const base = PENTA[idx] * octave * (1 - tier * 0.055);
    tone({ where: 'floor', type: 'sine', f: base * 0.56, f2: base * 1.18, a: 0.006, d: 0.11, peak: 0.12 + tier * 0.012 });
    tone({ where: 'floor', type: 'triangle', f: base * 1.45, f2: base * 0.92, at: 0.032, a: 0.004, d: 0.07, peak: 0.055 });
    if (isIce) {
      tone({ where: 'floor', type: 'sine', f: base * 2.0, at: 0.01, a: 0.003, d: 0.22, peak: 0.055 });
    }
    if (tier >= 4) {
      tone({ where: 'floor', type: 'sine', f: 140 - tier * 10, f2: 52, a: 0.005, d: 0.22, peak: 0.16 });
      noise({ where: 'floor', filter: 'lowpass', f: 420, f2: 140, q: 1.0, a: 0.004, d: 0.14, peak: 0.10 });
    }
  }

  function playHeavyCreak(tier = 5) {
    if (!ensure()) return;
    const now = ctx.currentTime;
    if (now - lastCreakAt < 0.24) return;
    lastCreakAt = now;
    const f = Math.max(70, 140 - tier * 11);
    tone({ where: 'floor', type: 'triangle', f, f2: f * 0.76, a: 0.02, d: 0.22, peak: 0.095 });
    noise({ where: 'floor', filter: 'bandpass', f: 380, f2: 240, q: 2.2, a: 0.015, d: 0.18, peak: 0.05 });
  }

  function playSwatClatter(isBounce = false) {
    if (!ensure()) return;
    const now = ctx.currentTime;
    if (now - lastClatterAt < 0.06) return;
    lastClatterAt = now;
    const f = isBounce ? (520 + Math.random() * 240) : (680 + Math.random() * 320);
    tone({ where: 'hand', type: 'triangle', f, f2: f * 0.58, a: 0.003, d: 0.065, peak: isBounce ? 0.08 : 0.11 });
    noise({ where: 'hand', filter: 'bandpass', f: 2100, f2: 900, q: 1.5, a: 0.002, d: 0.045, peak: isBounce ? 0.045 : 0.075 });
  }

  function playTowerCollapse() {
    if (!ensure()) return;
    const now = ctx.currentTime;
    if (now - lastCollapseAt < 0.18) return;
    lastCollapseAt = now;
    [620, 490, 740, 420].forEach((f, i) => {
      tone({ where: 'floor', type: 'triangle', f, f2: f * 0.62, at: i * 0.042, a: 0.003, d: 0.075, peak: 0.10 });
      noise({ where: 'floor', filter: 'bandpass', f: 1600, f2: 650, q: 1.6, at: i * 0.042, a: 0.002, d: 0.045, peak: 0.055 });
    });
  }

  function playBounceWave() {
    tone({ where: 'floor', type: 'sine', f: 160, f2: 680, a: 0.006, d: 0.22, peak: 0.15 });
    tone({ where: 'floor', type: 'triangle', f: 240, f2: 960, at: 0.04, a: 0.006, d: 0.18, peak: 0.10 });
  }

  function playNestedTreasure() {
    noise({ where: 'floor', filter: 'bandpass', f: 1200, f2: 3200, q: 1.2, a: 0.003, d: 0.11, peak: 0.11 });
    [659.25, 783.99, 1046.5, 1318.51].forEach((f, i) => {
      tone({ where: 'floor', type: 'sine', f, at: 0.02 + i * 0.04, a: 0.004, d: 0.22, peak: 0.09 });
    });
  }

  function playCravingDelight() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      tone({ where: 'monster', type: 'triangle', f, f2: f * 1.06, at: i * 0.05, a: 0.006, d: 0.18, peak: 0.11 });
    });
    tone({ where: 'monster', type: 'sine', f: 420, f2: 980, at: 0.18, a: 0.008, d: 0.16, peak: 0.095 });
  }

  function playWaterfallPour() {
    const notes = [392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];
    for (let i = 0; i < notes.length; i++) {
      tone({ where: 'monster', type: 'triangle', f: notes[i] * 0.92, f2: notes[i], at: i * 0.068, a: 0.005, d: 0.14, peak: 0.085 });
    }
    noise({ where: 'monster', filter: 'bandpass', f: 1400, f2: 700, q: 1.4, at: 0.05, a: 0.02, d: 0.36, peak: 0.06 });
  }

  function playTierUp(tier = 1) {
    const rootIdx = Math.min(4, Math.max(0, tier - 1));
    const notes = [PENTA[rootIdx], PENTA[rootIdx + 2], PENTA[rootIdx + 4], PENTA[Math.min(PENTA.length - 1, rootIdx + 5)]];
    notes.forEach((freq, i) => {
      tone({ where: 'floor', type: 'triangle', f: freq, at: i * 0.055, a: 0.012, d: 0.34, peak: 0.11 });
      tone({ where: 'floor', type: 'sine', f: freq * 2, at: i * 0.055 + 0.02, a: 0.01, d: 0.22, peak: 0.035 });
    });
  }

  function playBump() {
    if (!ensure()) return;
    const now = ctx.currentTime;
    if (now - lastBumpAt < 0.16) return;
    lastBumpAt = now;
    tone({ where: 'floor', type: 'sine', f: 165, f2: 245, a: 0.005, d: 0.09, peak: 0.065 });
    tone({ where: 'floor', type: 'sine', f: 245, f2: 140, at: 0.065, a: 0.004, d: 0.08, peak: 0.045 });
  }

  function playRunawaySqueak() {
    if (!ensure()) return;
    const now = ctx.currentTime;
    if (now - lastSqueakAt < 0.35) return;
    lastSqueakAt = now;
    tone({ where: 'floor', type: 'sine', f: 740, f2: 1180, a: 0.004, d: 0.055, peak: 0.055 });
  }

  function playPinataPop(where = 'floor') {
    noise({ where, filter: 'bandpass', f: 1600, f2: 4200, q: 1.0, a: 0.003, d: 0.14, peak: 0.14 });
    [587.33, 783.99, 1046.5, 1318.51].forEach((f, i) => {
      tone({ where, type: 'triangle', f, at: 0.03 + i * 0.045, a: 0.005, d: 0.20, peak: 0.09 });
    });
  }

  function playMagnetRush() {
    [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, i) => {
      tone({ where: 'floor', type: 'sine', f, f2: f * 1.12, at: i * 0.04, a: 0.01, d: 0.28, peak: 0.08 });
    });
  }

  function playRocketIgnite() {
    noise({ where: 'floor', filter: 'bandpass', f: 900, f2: 3400, q: 1.6, a: 0.01, d: 0.26, peak: 0.11 });
    tone({ where: 'floor', type: 'sawtooth', f: 180, f2: 520, a: 0.015, d: 0.22, peak: 0.05 });
  }

  function playNoseBoop() {
    tone({ where: 'monster', type: 'sine', f: 420, f2: 880, a: 0.005, d: 0.08, peak: 0.14 });
    [540, 680, 600, 820].forEach((f, i) => {
      tone({ where: 'monster', type: 'triangle', f, f2: f * 1.15, at: 0.08 + i * 0.06, a: 0.006, d: 0.08, peak: 0.095 });
    });
  }

  function playFeedReady() {
    tone({ where: 'monster', type: 'sawtooth', f: 92, f2: 128, a: 0.04, d: 0.36, peak: 0.055 });
    tone({ where: 'monster', type: 'sine', f: 118, f2: 78, a: 0.03, d: 0.40, peak: 0.13 });
    [420, 560, 480, 680].forEach((freq, i) => {
      tone({ where: 'monster', type: 'triangle', f: freq, f2: freq * 1.18, at: 0.14 + i * 0.075, a: 0.008, d: 0.09, peak: 0.10 });
    });
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      tone({ where: 'monster', type: 'sine', f: freq, at: 0.32 + i * 0.05, a: 0.01, d: 0.35, peak: 0.08 });
    });
  }

  function playCannonPop(seq = 0, isRocket = false) {
    if (!ensure()) return;
    const now = ctx.currentTime;
    if (!isRocket && now - lastPopAt < 0.034) return;
    lastPopAt = now;
    const f = isRocket ? 260 : 320 + ((seq * 47) % 340);
    tone({ where: 'floor', type: isRocket ? 'sawtooth' : 'sine', f, f2: f * (isRocket ? 3.2 : 2.15), a: 0.003, d: isRocket ? 0.15 : 0.065, peak: isRocket ? 0.085 : 0.11 });
    noise({ where: 'floor', filter: 'bandpass', f: isRocket ? 2600 : 1900, f2: 900, q: 1.8, a: 0.002, d: isRocket ? 0.12 : 0.04, peak: isRocket ? 0.09 : 0.05 });
  }

  function playChomp(seq = 0) {
    if (!ensure()) return;
    const now = ctx.currentTime;
    if (now - lastChompAt < 0.068) return;
    lastChompAt = now;
    const note = PENTA[seq % PENTA.length] * 0.5;
    noise({ where: 'monster', filter: 'lowpass', f: 1100, f2: 240, q: 1.2, a: 0.003, d: 0.075, peak: 0.12 });
    tone({ where: 'monster', type: 'triangle', f: note * 1.25, f2: note * 0.62, a: 0.004, d: 0.09, peak: 0.13 });
  }

  function playMegaBurp() {
    tone({ where: 'monster', type: 'sawtooth', f: 112, f2: 64, a: 0.025, d: 0.34, peak: 0.095 });
    tone({ where: 'monster', type: 'triangle', f: 145, f2: 78, at: 0.05, a: 0.02, d: 0.32, peak: 0.12 });
    noise({ where: 'monster', filter: 'bandpass', f: 340, f2: 180, q: 2.2, at: 0.02, a: 0.02, d: 0.30, peak: 0.08 });
    noise({ where: 'monster', filter: 'highpass', f: 1800, f2: 5200, q: 0.8, at: 0.14, a: 0.005, d: 0.24, peak: 0.11 });
    noise({ where: 'monster', filter: 'bandpass', f: 2400, f2: 800, q: 1.2, at: 0.42, a: 0.004, d: 0.22, peak: 0.08 });
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
    chord.forEach((f, i) => {
      tone({ where: 'monster', type: 'triangle', f, at: 0.18 + i * 0.06, a: 0.01, d: 0.46, peak: 0.12 });
      tone({ where: 'monster', type: 'sine', f: f * 2, at: 0.20 + i * 0.06, a: 0.01, d: 0.30, peak: 0.04 });
    });
  }

  function playLevelSpring() {
    playWaterfallPour();
  }

  function dispose() {
    disposed = true;
    for (const node of activeNodes) {
      try { node.stop(); } catch { /* already stopped */ }
      try { node.disconnect(); } catch { /* already disconnected */ }
    }
    activeNodes.clear();

    if (floorPA) {
      try { floorPA.disconnect(); } catch { /* ignore */ }
      floorPA.removeFromParent();
      floorPA = null;
    }
    if (monsterPA) {
      try { monsterPA.disconnect(); } catch { /* ignore */ }
      monsterPA.removeFromParent();
      monsterPA = null;
    }
    if (handPA) {
      try { handPA.disconnect(); } catch { /* ignore */ }
      handPA.removeFromParent();
      handPA = null;
    }
    if (floorHolder) { floorHolder.removeFromParent(); floorHolder = null; }
    if (monsterHolder) { monsterHolder.removeFromParent(); monsterHolder = null; }
    if (handHolder) { handHolder.removeFromParent(); handHolder = null; }

    for (const b of [musicBus, floorBus, monsterBus, handBus]) {
      if (!b) continue;
      try {
        if (ctx) b.gain.setValueAtTime(0.0001, ctx.currentTime);
        b.disconnect();
      } catch { /* ignore */ }
    }
    musicBus = null;
    floorBus = null;
    monsterBus = null;
    handBus = null;

    if (ownsCtx && ctx) {
      try { ctx.close(); } catch { /* ignore */ }
    }
    ctx = null;
    noiseBuf = null;
  }

  return {
    setEmitterPositions,
    setHandEmitterPosition,
    updateMusic,
    playHandHover,
    playHandGrab,
    playHandThrow,
    playScoopRustle,
    playWallRicochet,
    playMidLevelCatch,
    playSwallow,
    playHeavyCreak,
    playSwatClatter,
    playTowerCollapse,
    playBounceWave,
    playNestedTreasure,
    playCravingDelight,
    playWaterfallPour,
    playTierUp,
    playBump,
    playRunawaySqueak,
    playPinataPop,
    playMagnetRush,
    playRocketIgnite,
    playNoseBoop,
    playFeedReady,
    playCannonPop,
    playChomp,
    playMegaBurp,
    playLevelSpring,
    dispose,
    get musicStepsPlayed() { return musicStepsPlayed; },
    get hasHandEmitter() { return Boolean(handHolder || handBus); },
  };
}
