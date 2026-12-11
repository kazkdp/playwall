// Spatial 3D Procedural Web Audio Engine for Slingshot Smash (zero audio file fetches).
// - Uses IWSDK's AudioListener (via PlayWall's listener getter) + Three.js PositionalAudio
//   for true Quest 3 HRTF 3D spatial sound, with clean stereo fallback when listener is absent.
// - Continuous velocity- & tension-modulated rubber/leather stretch voice mounted on the pouch,
//   with discrete fiber notch clicks at 25/50/75% and a resonant harmonic Full-Charge Lock Hum at 92%+.
// - 6-voice 3D positional impact pool so ice chimes, oak splinters, sub-bass limestone crunches,
//   leaning tower creaks, gem chimes, bells, firework bursts, and real-room floor bounces emit from exact 3D points.
import { Group, PositionalAudio } from '@iwsdk/core';
import { PENTA, sfx } from '../kit.js';

const POOL_SIZE = 6;
const NOTCH_THRESHOLDS = [0.25, 0.50, 0.75, 0.94];

let sharedNoiseBuf = null;
function getNoiseBuffer(ctx) {
  if (sharedNoiseBuf && sharedNoiseBuf.sampleRate === ctx.sampleRate) return sharedNoiseBuf;
  const len = Math.max(1, Math.floor(ctx.sampleRate * 1.6));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  sharedNoiseBuf = buf;
  return buf;
}

export function createSlingshotAudio({ listener = null, parent = null } = {}) {
  let stretchCd = 0;
  let impactCd = 0;
  let creakCd = 0;
  let bounceCd = 0;
  let scrapeCd = 0;
  let fizzCd = 0;
  let meadowCd = 0;
  let collapseCd = 0;
  let glassNoteIdx = 0;
  let lastNotchIdx = -1;
  let disposed = false;

  // Spatial Audio Graph State (lazy-initialized once AudioListener is active)
  let spatialReady = false;
  let spatialCtx = null;
  let spatialRoot = null;
  let stretchVoice = null;
  let ambientBed = null;
  const pool = [];
  let poolCursor = 0;

  function resolveListener() {
    if (!listener) return null;
    try {
      return typeof listener === 'function' ? listener() : listener;
    } catch {
      return null;
    }
  }

  function ensureSpatial() {
    if (disposed || spatialReady || !parent) return spatialReady;
    const al = resolveListener();
    const ctx = al?.context;
    if (!al || !ctx) return false;

    try {
      spatialRoot = new Group();
      parent.add(spatialRoot);
      spatialCtx = ctx;

      // 1. Continuous 3D Positional Stretch & Full-Charge Voice (tracks the leather pouch!)
      const pouchNode = new Group();
      spatialRoot.add(pouchNode);
      const pouchAudio = new PositionalAudio(al);
      pouchAudio.setRefDistance(0.35);
      pouchAudio.setRolloffFactor(1.15);

      const masterOut = ctx.createGain();
      masterOut.gain.value = 0;

      // Layer A: Thick braided rubber groan (velocity + tension modulated)
      const groanOsc = ctx.createOscillator();
      groanOsc.type = 'sawtooth';
      groanOsc.frequency.value = 84;
      const groanFilter = ctx.createBiquadFilter();
      groanFilter.type = 'bandpass';
      groanFilter.frequency.value = 260;
      groanFilter.Q.value = 4.2;
      const groanGain = ctx.createGain();
      groanGain.gain.value = 0;
      groanOsc.connect(groanFilter).connect(groanGain).connect(masterOut);
      groanOsc.start();

      // Layer B: Creaking stitched leather fibers (filtered noise modulated by pull velocity)
      const creakNoise = ctx.createBufferSource();
      creakNoise.buffer = getNoiseBuffer(ctx);
      creakNoise.loop = true;
      const creakFilter = ctx.createBiquadFilter();
      creakFilter.type = 'bandpass';
      creakFilter.frequency.value = 900;
      creakFilter.Q.value = 6.2;
      const creakGain = ctx.createGain();
      creakGain.gain.value = 0;
      creakNoise.connect(creakFilter).connect(creakGain).connect(masterOut);
      creakNoise.start();

      // Layer C: Resonant harmonic Full-Charge Lock Hum (swells gently above 90% draw)
      const lockOscA = ctx.createOscillator();
      lockOscA.type = 'sine';
      lockOscA.frequency.value = 220;
      const lockOscB = ctx.createOscillator();
      lockOscB.type = 'triangle';
      lockOscB.frequency.value = 330;
      const lockGain = ctx.createGain();
      lockGain.gain.value = 0;
      lockOscA.connect(lockGain);
      lockOscB.connect(lockGain);
      lockGain.connect(masterOut);
      lockOscA.start();
      lockOscB.start();

      pouchAudio.setNodeSource(masterOut);
      pouchNode.add(pouchAudio);

      stretchVoice = {
        node: pouchNode,
        audio: pouchAudio,
        masterOut,
        groanOsc,
        groanFilter,
        groanGain,
        creakNoise,
        creakFilter,
        creakGain,
        lockOscA,
        lockOscB,
        lockGain,
        sources: [groanOsc, creakNoise, lockOscA, lockOscB],
      };

      // 2. 6-Voice 3D Positional One-Shot Impact Pool
      for (let i = 0; i < POOL_SIZE; i++) {
        const node = new Group();
        spatialRoot.add(node);
        const pa = new PositionalAudio(al);
        pa.setRefDistance(0.75);
        pa.setRolloffFactor(1.1);
        const bus = ctx.createGain();
        bus.gain.value = 1.0;
        pa.setNodeSource(bus);
        node.add(pa);
        pool.push({ node, audio: pa, bus });
      }

      // 3. Gentle Low-Volume Ambient Valley Breeze Bed (mounted softly inside the portal valley)
      const breezeNode = new Group();
      breezeNode.position.set(0, 0.12, -1.65);
      spatialRoot.add(breezeNode);
      const breezeAudio = new PositionalAudio(al);
      breezeAudio.setRefDistance(1.6);
      breezeAudio.setRolloffFactor(0.45);

      const breezeNoise = ctx.createBufferSource();
      breezeNoise.buffer = getNoiseBuffer(ctx);
      breezeNoise.loop = true;

      const breezeLp = ctx.createBiquadFilter();
      breezeLp.type = 'lowpass';
      breezeLp.frequency.value = 540;
      breezeLp.Q.value = 0.7;

      const breezeBp = ctx.createBiquadFilter();
      breezeBp.type = 'bandpass';
      breezeBp.frequency.value = 390;
      breezeBp.Q.value = 1.15;

      const breezeLfo = ctx.createOscillator();
      breezeLfo.type = 'sine';
      breezeLfo.frequency.value = 0.14;
      const breezeLfoDepth = ctx.createGain();
      breezeLfoDepth.gain.value = 135;
      breezeLfo.connect(breezeLfoDepth).connect(breezeBp.frequency);

      const breezeGain = ctx.createGain();
      breezeGain.gain.value = 0.017;

      breezeNoise.connect(breezeLp).connect(breezeBp).connect(breezeGain);
      breezeAudio.setNodeSource(breezeGain);
      breezeNode.add(breezeAudio);
      breezeNoise.start();
      breezeLfo.start();

      ambientBed = {
        node: breezeNode,
        audio: breezeAudio,
        filter: breezeBp,
        gain: breezeGain,
        sources: [breezeNoise, breezeLfo],
      };

      spatialReady = true;
    } catch {
      spatialReady = false;
    }
    return spatialReady;
  }

  function jitter(base, pct = 0.08) {
    return base * (1 + (Math.random() * 2 - 1) * pct);
  }

  function safeTone(opts) {
    try {
      if (!Number.isFinite(opts.f) || opts.f <= 0) return;
      if (opts.f2 !== undefined && (!Number.isFinite(opts.f2) || opts.f2 <= 0)) return;
      if (opts.peak !== undefined && (!Number.isFinite(opts.peak) || opts.peak <= 0)) return;
      sfx.tone(opts);
    } catch { /* audio locked or unavailable */ }
  }

  function safeNoise(opts) {
    try {
      if (!Number.isFinite(opts.f) || opts.f <= 0) return;
      if (opts.peak !== undefined && (!Number.isFinite(opts.peak) || opts.peak <= 0)) return;
      sfx.noise(opts);
    } catch { /* audio locked or unavailable */ }
  }

  // Acquire a 3D positional audio bus placed at `pos` (in wall-local coords); returns null if unavailable
  function acquireBusAt(pos) {
    if (!pos || !ensureSpatial() || !spatialCtx || spatialCtx.state === 'closed') return null;
    if (spatialCtx.state === 'suspended') {
      try { spatialCtx.resume(); } catch { /* ignore */ }
    }
    const slot = pool[poolCursor];
    poolCursor = (poolCursor + 1) % POOL_SIZE;
    const x = Number.isFinite(pos.x) ? pos.x : 0;
    const y = Number.isFinite(pos.y) ? pos.y : 0;
    const z = Number.isFinite(pos.z) ? pos.z : 0;
    slot.node.position.set(x, y, z);
    return { ctx: spatialCtx, bus: slot.bus };
  }

  function emitTone(opts, spatialSlot = null) {
    if (!Number.isFinite(opts.f) || opts.f <= 0) return;
    if (opts.f2 !== undefined && (!Number.isFinite(opts.f2) || opts.f2 <= 0)) return;
    if (!Number.isFinite(opts.peak) || opts.peak <= 0) return;

    if (!spatialSlot) {
      safeTone(opts);
      return;
    }

    try {
      const { ctx, bus } = spatialSlot;
      const t0 = ctx.currentTime + (opts.at ?? 0);
      const a = Math.max(0.002, opts.a ?? 0.004);
      const d = Math.max(0.015, opts.d ?? 0.14);
      const osc = ctx.createOscillator();
      osc.type = opts.type ?? 'sine';
      osc.frequency.setValueAtTime(opts.f, t0);
      if (opts.f2 && opts.f2 > 0) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(16, opts.f2), t0 + a + d);
      }
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(opts.peak, t0 + a);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + d);
      osc.connect(g).connect(bus);
      osc.start(t0);
      osc.stop(t0 + a + d + 0.02);
    } catch {
      safeTone(opts);
    }
  }

  function emitNoise(opts, spatialSlot = null) {
    if (!Number.isFinite(opts.f) || opts.f <= 0) return;
    if (!Number.isFinite(opts.peak) || opts.peak <= 0) return;

    if (!spatialSlot) {
      safeNoise(opts);
      return;
    }

    try {
      const { ctx, bus } = spatialSlot;
      const t0 = ctx.currentTime + (opts.at ?? 0);
      const a = Math.max(0.002, opts.a ?? 0.004);
      const d = Math.max(0.02, opts.d ?? 0.14);
      const src = ctx.createBufferSource();
      src.buffer = getNoiseBuffer(ctx);
      const flt = ctx.createBiquadFilter();
      flt.type = opts.type ?? 'bandpass';
      flt.frequency.setValueAtTime(opts.f, t0);
      if (opts.f2 && opts.f2 > 0) {
        flt.frequency.exponentialRampToValueAtTime(Math.max(40, opts.f2), t0 + a + d);
      }
      flt.Q.setValueAtTime(opts.q ?? 1.5, t0);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(opts.peak, t0 + a);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + d);
      src.connect(flt).connect(g).connect(bus);
      src.start(t0, Math.random() * 0.5, a + d + 0.03);
    } catch {
      safeNoise(opts);
    }
  }

  function tick(dt) {
    if (!spatialReady && !disposed) ensureSpatial();
    if (stretchCd > 0) stretchCd = Math.max(0, stretchCd - dt);
    if (impactCd > 0) impactCd = Math.max(0, impactCd - dt);
    if (creakCd > 0) creakCd = Math.max(0, creakCd - dt);
    if (bounceCd > 0) bounceCd = Math.max(0, bounceCd - dt);
    if (meadowCd > 0) meadowCd = Math.max(0, meadowCd - dt);
    if (collapseCd > 0) collapseCd = Math.max(0, collapseCd - dt);
    if (bellCd > 0) bellCd = Math.max(0, bellCd - dt);
    if (scrapeCd > 0) scrapeCd = Math.max(0, scrapeCd - dt);
    if (fizzCd > 0) fizzCd = Math.max(0, fizzCd - dt);
  }

  // Continuous 3D positional stretch audio driven every frame during pull!
  function updateStretchAudio(tension, pullSpeed, pouchPos, pulling) {
    const t = Number.isFinite(tension) ? Math.max(0, Math.min(1, tension)) : 0;
    const spd = Number.isFinite(pullSpeed) ? Math.max(0, Math.min(3.5, pullSpeed)) : 0;

    // 1. Check discrete tension notch clicks (25%, 50%, 75%, 94% Full-Charge Lock)
    if (pulling) {
      let notchIdx = -1;
      for (let i = 0; i < NOTCH_THRESHOLDS.length; i++) {
        if (t >= NOTCH_THRESHOLDS[i]) notchIdx = i;
      }
      if (notchIdx !== lastNotchIdx) {
        const rising = notchIdx > lastNotchIdx;
        lastNotchIdx = notchIdx;
        if (rising && notchIdx >= 0) {
          const slot = acquireBusAt(pouchPos);
          if (notchIdx === NOTCH_THRESHOLDS.length - 1) {
            // Crisp harmonic brass Full-Charge Lock chime!
            emitTone({ type: 'triangle', f: 440, f2: 554, a: 0.003, d: 0.14, peak: 0.11 }, slot);
            emitTone({ type: 'sine', f: 880, a: 0.004, d: 0.18, peak: 0.06 }, slot);
          } else {
            // Tactile braided-fiber notch click
            const f = 175 + notchIdx * 85;
            emitTone({ type: 'triangle', f: jitter(f, 0.04), f2: f * 1.18, a: 0.002, d: 0.042, peak: 0.065 + t * 0.035 }, slot);
            emitNoise({ type: 'bandpass', f: 900 + notchIdx * 420, q: 4.5, a: 0.002, d: 0.030, peak: 0.038 }, slot);
          }
        }
      }
    } else {
      lastNotchIdx = -1;
    }

    // 2. Drive continuous 3D PositionalAudio rubber/leather synth on the pouch
    if (!ensureSpatial() || !stretchVoice || !spatialCtx || spatialCtx.state === 'closed') return;

    try {
      const now = spatialCtx.currentTime;
      if (pouchPos && Number.isFinite(pouchPos.x)) {
        stretchVoice.node.position.set(pouchPos.x, pouchPos.y, pouchPos.z);
      }

      if (!pulling || t < 0.03) {
        stretchVoice.masterOut.gain.setTargetAtTime(0, now, 0.045);
        stretchVoice.groanGain.gain.setTargetAtTime(0, now, 0.04);
        stretchVoice.creakGain.gain.setTargetAtTime(0, now, 0.04);
        stretchVoice.lockGain.gain.setTargetAtTime(0, now, 0.04);
        return;
      }

      if (spatialCtx.state === 'suspended') {
        try { spatialCtx.resume(); } catch { /* ignore */ }
      }

      const moveEnergy = Math.min(1, spd * 1.65);
      stretchVoice.masterOut.gain.setTargetAtTime(0.85, now, 0.035);

      // Rubber groan pitch rises smoothly with tension; volume reacts to stretch motion + taut hold
      const groanF = 76 + t * 124;
      stretchVoice.groanOsc.frequency.setTargetAtTime(groanF, now, 0.03);
      stretchVoice.groanFilter.frequency.setTargetAtTime(220 + t * 760 + moveEnergy * 240, now, 0.03);
      stretchVoice.groanGain.gain.setTargetAtTime(0.014 * t + 0.042 * moveEnergy * (0.35 + t * 0.65), now, 0.04);

      // Leather fiber creak accentuates rapid stretching
      stretchVoice.creakFilter.frequency.setTargetAtTime(680 + t * 1450, now, 0.03);
      stretchVoice.creakGain.gain.setTargetAtTime(0.048 * moveEnergy * (0.25 + t * 0.75), now, 0.035);

      // Resonant harmonic Full-Charge Lock Hum above 88% draw
      const lockAmt = Math.max(0, (t - 0.88) / 0.12);
      stretchVoice.lockGain.gain.setTargetAtTime(lockAmt * 0.038, now, 0.05);
    } catch { /* audio node guard */ }
  }

  function playStretchTick(tension, pos = null) {
    if (stretchCd > 0) return;
    stretchCd = 0.075;
    const t = Number.isFinite(tension) ? Math.max(0, Math.min(1, tension)) : 0.3;
    const f = 140 + t * 210;
    const slot = acquireBusAt(pos);
    emitTone({ type: 'triangle', f: jitter(f, 0.05), f2: f * 1.16, a: 0.004, d: 0.048, peak: 0.05 + t * 0.05 }, slot);
    emitNoise({ type: 'bandpass', f: 700 + t * 1200, q: 3.5, a: 0.003, d: 0.035, peak: 0.025 + t * 0.025 }, slot);
  }

  function playTwang(tension, pos = null) {
    const t = Number.isFinite(tension) ? Math.max(0.25, Math.min(1, tension)) : 0.6;
    const slot = acquireBusAt(pos);
    // Elastic rubber bass pluck + crisp leather snap + high-velocity launch whoosh
    emitTone({ type: 'triangle', f: 112 + t * 76, f2: 48, a: 0.003, d: 0.28, peak: 0.24 * t }, slot);
    emitTone({ type: 'sine', f: 245 + t * 145, f2: 108, a: 0.003, d: 0.18, peak: 0.14 * t }, slot);
    emitNoise({ type: 'bandpass', f: 880, f2: 2800, q: 1.3, a: 0.006, d: 0.15, peak: 0.13 * t }, slot);
  }

  function playReloadClunk(pos = null) {
    // Crisp leather-and-brass mechanical seating clunk when fresh ammo auto-loads into pouch
    const slot = acquireBusAt(pos);
    emitTone({ type: 'triangle', f: 210, f2: 135, a: 0.003, d: 0.065, peak: 0.09 }, slot);
    emitTone({ type: 'sine', f: 520, f2: 680, at: 0.022, a: 0.003, d: 0.075, peak: 0.055 }, slot);
    emitNoise({ type: 'bandpass', f: 1400, q: 3.2, a: 0.002, d: 0.04, peak: 0.045 }, slot);
  }

  function playAmmoSelect(type, pos = null) {
    const freq = type === 'iron' ? 280 : (type === 'split' ? 660 : 420);
    const slot = acquireBusAt(pos);
    emitTone({ type: 'triangle', f: freq, f2: freq * 1.25, a: 0.005, d: 0.11, peak: 0.12 }, slot);
    emitTone({ type: 'sine', f: freq * 2, a: 0.005, d: 0.09, peak: 0.06 }, slot);
  }

  function playTriSplit(pos = null) {
    const slot = acquireBusAt(pos);
    [0, 2, 4].forEach((n, i) => {
      emitTone({ type: 'triangle', f: PENTA[n + 2], f2: PENTA[n + 4], at: i * 0.025, a: 0.003, d: 0.12, peak: 0.11 }, slot);
    });
    emitNoise({ type: 'highpass', f: 2200, q: 1.5, a: 0.004, d: 0.09, peak: 0.085 }, slot);
  }

  function playMaterialHit(matKey, strength = 0.6, broken = false, pos = null) {
    if (!broken && impactCd > 0) return;
    if (!broken) impactCd = 0.032;
    const s = Number.isFinite(strength) ? Math.max(0.2, Math.min(1, strength)) : 0.6;
    const slot = acquireBusAt(pos);

    if (matKey === 'ice') {
      const note = PENTA[(glassNoteIdx++) % PENTA.length];
      const pitchMul = 2.4;
      emitTone({ type: 'sine', f: jitter(note * pitchMul, 0.02), a: 0.002, d: broken ? 0.36 : 0.16, peak: (broken ? 0.17 : 0.095) * s }, slot);
      if (broken) {
        emitTone({ type: 'triangle', f: jitter(note * (pitchMul + 1), 0.03), at: 0.018, a: 0.002, d: 0.26, peak: 0.11 * s }, slot);
        emitNoise({ type: 'highpass', f: 4200, q: 1.2, a: 0.002, d: 0.24, peak: 0.17 * s }, slot);
        // the bits keep tinkling down after the shatter
        for (let k = 0; k < 4; k++) {
          emitTone({ type: 'sine', f: jitter(PENTA[(glassNoteIdx + k * 2) % PENTA.length] * 3.2, 0.04), at: 0.06 + k * 0.07 + Math.random() * 0.03, a: 0.002, d: 0.16, peak: (0.055 - k * 0.008) * s }, slot);
        }
      } else {
        emitNoise({ type: 'bandpass', f: 4200, q: 4.0, a: 0.002, d: 0.07, peak: 0.085 * s }, slot);
      }
    } else if (matKey === 'wood') {
      emitTone({ type: 'triangle', f: jitter(215, 0.12), f2: 108, a: 0.003, d: 0.10, peak: 0.17 * s }, slot);
      emitNoise({ type: 'bandpass', f: jitter(1150, 0.15), q: 2.2, a: 0.002, d: broken ? 0.18 : 0.065, peak: (broken ? 0.20 : 0.095) * s }, slot);
      if (broken) {
        // sharp crack, a dull body knock, then splinters crackling off
        emitNoise({ type: 'highpass', f: 2800, q: 0.9, a: 0.001, d: 0.035, peak: 0.22 * s }, slot);
        emitTone({ type: 'sine', f: jitter(125, 0.1), f2: 58, a: 0.003, d: 0.17, peak: 0.13 * s }, slot);
        emitNoise({ type: 'bandpass', f: 2450, q: 1.8, at: 0.02, a: 0.002, d: 0.14, peak: 0.13 * s }, slot);
        for (let k = 0; k < 3; k++) {
          emitNoise({ type: 'bandpass', f: jitter(2300, 0.3), q: 3.0, at: 0.05 + k * 0.045 + Math.random() * 0.03, a: 0.001, d: 0.035, peak: (0.08 - k * 0.015) * s }, slot);
        }
      }
    } else if (matKey === 'stone') {
      const lowF = matKey === 'stone' ? 92 : 70;
      emitTone({ type: 'sine', f: jitter(lowF, 0.10), f2: 30, a: 0.004, d: broken ? 0.32 : 0.18, peak: (broken ? 0.30 : 0.19) * s }, slot);
      emitNoise({ type: 'lowpass', f: broken ? 980 : 520, q: 1.0, a: 0.003, d: broken ? 0.28 : 0.12, peak: (broken ? 0.22 : 0.12) * s }, slot);
      if (broken) {
        emitNoise({ type: 'bandpass', f: 1650, f2: 650, q: 1.4, at: 0.045, a: 0.008, d: 0.22, peak: 0.10 * s }, slot);
        // rubble tumbling after the break
        for (let k = 0; k < 4; k++) {
          emitNoise({ type: 'bandpass', f: jitter(900, 0.35), q: 2.2, at: 0.12 + k * 0.08 + Math.random() * 0.04, a: 0.002, d: 0.06, peak: (0.07 - k * 0.012) * s }, slot);
        }
      }
    }
  }



  function playStarPop(starIdx = 0) {
    const idx = Math.max(0, Math.min(2, Math.floor(starIdx)));
    const note = PENTA[idx * 2 + 2] ?? 660;
    safeTone({ type: 'triangle', f: note, f2: note * 1.04, a: 0.003, d: 0.34, peak: 0.16 });
    safeTone({ type: 'sine', f: note * 2, at: 0.015, a: 0.004, d: 0.28, peak: 0.09 });
  }

  function playOutOfShots() {
    [4, 2, 0].forEach((n, i) => {
      safeTone({ type: 'triangle', f: PENTA[n] * 0.72, at: i * 0.11, a: 0.006, d: 0.24, peak: 0.10 });
    });
  }

  function setWorldAmbience(worldDef) {
    if (!worldDef || !ensureSpatial() || !ambientBed || !spatialCtx || spatialCtx.state === 'closed') return;
    try {
      const freq = Number.isFinite(worldDef.breezeFreq) ? worldDef.breezeFreq : 390;
      ambientBed.filter.frequency.setTargetAtTime(freq, spatialCtx.currentTime, 0.35);
    } catch { /* audio node guard */ }
  }

  function playRoomBounce(pos, speed = 1.5, matKey = 'stone') {
    if (bounceCd > 0) return;
    bounceCd = 0.065;
    const s = Math.max(0.22, Math.min(1, speed / 3.8));
    const slot = acquireBusAt(pos);
    const baseF = matKey === 'wood' ? 240 : (matKey === 'ice' ? 1480 : 128);
    emitTone({ type: matKey === 'ice' ? 'sine' : 'triangle', f: jitter(baseF, 0.12), f2: baseF * 0.55, a: 0.002, d: 0.09, peak: 0.16 * s }, slot);
    emitNoise({ type: 'bandpass', f: matKey === 'ice' ? 3600 : 880, q: 1.8, a: 0.002, d: 0.075, peak: 0.11 * s }, slot);
  }

  // A soft grassy thud when a piece or shot lands in the meadow under the platform (1.7 m down, so it is near)
  function playMeadowLanding(pos = null, speed = 4, matKey = 'wood') {
    if (meadowCd > 0) return;
    meadowCd = 0.09;
    const s = Math.max(0.3, Math.min(1, speed / 6));
    const slot = acquireBusAt(pos);
    emitTone({ type: 'sine', f: jitter(88, 0.12), f2: 44, a: 0.004, d: 0.2, peak: 0.13 * s }, slot);
    emitNoise({ type: 'lowpass', f: 420, f2: 150, q: 0.8, a: 0.004, d: 0.2, peak: 0.11 * s }, slot);
    if (matKey === 'ice') emitTone({ type: 'sine', f: jitter(1760, 0.05), at: 0.01, a: 0.002, d: 0.12, peak: 0.04 * s }, slot);
    else if (matKey === 'stone') emitTone({ type: 'sine', f: jitter(62, 0.1), f2: 34, a: 0.006, d: 0.3, peak: 0.08 * s }, slot);
    else emitTone({ type: 'triangle', f: jitter(190, 0.12), f2: 120, a: 0.002, d: 0.05, peak: 0.05 * s }, slot);
  }

  // A fort coming down: several pieces moving at once. A deep rumble with a timber clatter on top
  // (k 0..1 = how much of the fort is going). Once per collapse, the game re-arms it.
  function playCollapse(pos = null, k = 0.5) {
    if (collapseCd > 0) return;
    collapseCd = 1.2;
    const s = Math.max(0.3, Math.min(1, k));
    const slot = acquireBusAt(pos);
    emitTone({ type: 'sine', f: jitter(68, 0.08), f2: 34, a: 0.02, d: 0.6 + 0.4 * s, peak: 0.08 + 0.1 * s }, slot);
    emitNoise({ type: 'lowpass', f: 460, f2: 120, q: 0.8, a: 0.03, d: 0.7 + 0.4 * s, peak: 0.06 + 0.09 * s }, slot);
    const knocks = 3 + Math.round(4 * s);
    for (let i = 0; i < knocks; i++) {
      const at = 0.04 + i * (0.6 / knocks) + Math.random() * 0.05;
      emitTone({ type: 'triangle', f: jitter(250, 0.25), f2: 130, at, a: 0.002, d: 0.06, peak: (0.075 - i * 0.006) * s + 0.02 }, slot);
      emitNoise({ type: 'bandpass', f: jitter(1250, 0.3), q: 2.0, at, a: 0.002, d: 0.045, peak: 0.05 * s + 0.015 }, slot);
    }
  }

  // Timber creak while a piece leans: lean 0..1 raises the pitch and the strain (more lean, tighter groan)
  function playWobbleCreak(pos = null, lean = 0.3, stone = false) {
    if (creakCd > 0) return;
    const k = Math.max(0, Math.min(1, lean));
    creakCd = 0.42 - 0.22 * k;
    const slot = acquireBusAt(pos);
    if (stone) {
      // stone grinds on stone
      emitNoise({ type: 'bandpass', f: jitter(380 + 260 * k, 0.12), f2: 240, q: 2.4, a: 0.03, d: 0.22, peak: 0.05 + 0.04 * k }, slot);
      emitTone({ type: 'sine', f: jitter(70, 0.1), f2: 52, a: 0.03, d: 0.2, peak: 0.04 + 0.03 * k }, slot);
      return;
    }
    const f = jitter(110 + 120 * k, 0.1);
    emitTone({ type: 'sawtooth', f, f2: f * (0.62 + 0.2 * Math.random()), a: 0.04, d: 0.18 + 0.12 * (1 - k), peak: 0.028 + 0.03 * k }, slot);
    emitNoise({ type: 'bandpass', f: 480 + 520 * k, f2: 330, q: 5.2, a: 0.03, d: 0.18, peak: 0.026 + 0.024 * k }, slot);
  }

  // A piece skidding on the deck / floor: short gritty scrape, louder and brighter with speed
  function playScrape(pos = null, speed = 0.5, matKey = 'wood') {
    if (scrapeCd > 0) return;
    scrapeCd = 0.085;
    const s = Math.max(0.15, Math.min(1, speed / 1.6));
    const slot = acquireBusAt(pos);
    const f = matKey === 'stone' ? 700 : (matKey === 'ice' ? 2600 : 1100);
    emitNoise({ type: 'bandpass', f: jitter(f * (0.8 + 0.5 * s), 0.15), q: 3.2, a: 0.01, d: 0.1, peak: 0.05 * s }, slot);
  }

  // Firework box catches: a fizzing fuse spray before the shells go
  function playFuseFizz(pos = null) {
    if (fizzCd > 0) return;
    fizzCd = 0.3;
    const slot = acquireBusAt(pos);
    emitNoise({ type: 'highpass', f: 3800, q: 0.8, a: 0.02, d: 0.55, peak: 0.09 }, slot);
    emitNoise({ type: 'bandpass', f: 1800, f2: 2800, q: 2, a: 0.03, d: 0.45, peak: 0.05 }, slot);
    for (let i = 0; i < 6; i++) {
      emitNoise({ type: 'highpass', f: 5200, q: 1.5, at: Math.random() * 0.5, a: 0.002, d: 0.02, peak: 0.05 }, slot);
    }
  }


  function playExplosion(pos = null) {
    const slot = acquireBusAt(pos);
    emitTone({ type: 'sine', f: 118, f2: 26, a: 0.004, d: 0.52, peak: 0.36 }, slot);
    emitTone({ type: 'triangle', f: 78, f2: 24, a: 0.006, d: 0.44, peak: 0.24 }, slot);
    emitNoise({ type: 'lowpass', f: 1450, f2: 210, q: 0.8, a: 0.005, d: 0.56, peak: 0.30 }, slot);
    emitNoise({ type: 'bandpass', f: 2250, q: 1.2, at: 0.04, a: 0.005, d: 0.34, peak: 0.16 }, slot);
  }

  function playStageClear() {
    [0, 2, 4, 5, 7].forEach((n, i) => {
      safeTone({ type: 'triangle', f: PENTA[n], at: i * 0.075, a: 0.005, d: 0.38, peak: 0.14 });
      safeTone({ type: 'sine', f: PENTA[n] * 2, at: i * 0.075 + 0.01, a: 0.005, d: 0.28, peak: 0.06 });
    });
  }

  function playButtonClick(pos = null) {
    const slot = acquireBusAt(pos);
    emitTone({ type: 'triangle', f: 440, f2: 620, a: 0.004, d: 0.08, peak: 0.095 }, slot);
  }

  function pulseWindGust(strength = 0.8) {
    if (!ensureSpatial() || !ambientBed || !spatialCtx || spatialCtx.state === 'closed') return;
    try {
      const now = spatialCtx.currentTime;
      const s = Math.max(0.2, Math.min(1, Number(strength) || 0.7));
      ambientBed.gain.gain.cancelScheduledValues(now);
      ambientBed.gain.gain.setTargetAtTime(0.017 + 0.036 * s, now, 0.06);
      ambientBed.gain.gain.setTargetAtTime(0.017, now + 0.22, 0.32);
      ambientBed.filter.frequency.setTargetAtTime(640 + 260 * s, now, 0.06);
      ambientBed.filter.frequency.setTargetAtTime(390, now + 0.25, 0.35);
    } catch { /* audio node guard */ }
  }


  // ---- Fort kit toys ----
  // Gem star collected: a bright rising glass chime (a little arpeggio, higher with each gem in a row)
  let gemRun = 0;
  let gemRunT = 0;
  function playGemCollect(pos = null) {
    const slot = acquireBusAt(pos);
    const now = (typeof performance !== 'undefined' ? performance.now() : 0) / 1000;
    gemRun = now - gemRunT < 2.5 ? Math.min(4, gemRun + 1) : 0;
    gemRunT = now;
    const base = PENTA[Math.min(PENTA.length - 5, gemRun)] * 2;
    [0, 2, 4].forEach((n, i) => {
      const f = PENTA[Math.min(PENTA.length - 1, n + gemRun)] * 2;
      emitTone({ type: 'sine', f, at: i * 0.055, a: 0.003, d: 0.5, peak: 0.13 }, slot);
      emitTone({ type: 'sine', f: f * 2.01, at: i * 0.055 + 0.004, a: 0.002, d: 0.3, peak: 0.04 }, slot);
    });
    emitTone({ type: 'triangle', f: base * 3, f2: base * 4, at: 0.16, a: 0.002, d: 0.35, peak: 0.05 }, slot);
    emitNoise({ type: 'highpass', f: 5200, q: 0.7, a: 0.002, d: 0.16, peak: 0.06 }, slot);
  }
  // Brass bell: a deep, resonant BONG (inharmonic bell partials, long decay), with a cooldown
  let bellCd = 0;
  function playBell(pos = null, strength = 1) {
    if (bellCd > 0) return;
    bellCd = 0.35;
    const slot = acquireBusAt(pos);
    const s = Math.max(0.3, Math.min(1, strength));
    const f0 = jitter(196, 0.03);
    // hum, prime, tierce, quint, nominal
    [[0.5, 0.16, 2.6], [1, 0.2, 2.2], [1.19, 0.08, 1.6], [1.5, 0.07, 1.3], [2.0, 0.09, 1.1], [2.66, 0.04, 0.7]].forEach(([m, pk, d]) => {
      emitTone({ type: 'sine', f: f0 * m, a: 0.003, d, peak: pk * s }, slot);
    });
    emitNoise({ type: 'bandpass', f: 2400, q: 1.6, a: 0.002, d: 0.06, peak: 0.08 * s }, slot);
  }
  // Jelly Cube: a rubbery rising "bwoing" while it swells, then a wet pop
  function playJellySwell(pos = null) {
    const slot = acquireBusAt(pos);
    emitTone({ type: 'sine', f: 150, f2: 420, a: 0.02, d: 0.42, peak: 0.22 }, slot);
    emitTone({ type: 'triangle', f: 300, f2: 760, a: 0.02, d: 0.38, peak: 0.08 }, slot);
  }
  function playJellyPop(pos = null) {
    const slot = acquireBusAt(pos);
    emitTone({ type: 'sine', f: 520, f2: 140, a: 0.003, d: 0.16, peak: 0.26 }, slot);
    emitNoise({ type: 'lowpass', f: 1600, f2: 300, q: 0.9, a: 0.003, d: 0.22, peak: 0.22 }, slot);
    emitNoise({ type: 'bandpass', f: 3200, q: 2, at: 0.05, a: 0.003, d: 0.12, peak: 0.07 }, slot);
  }
  // Firework rockets: a rising whistle on launch, a pop and crackle at the burst (in the room)
  function playFireworkLaunch(pos = null) {
    const slot = acquireBusAt(pos);
    emitNoise({ type: 'bandpass', f: 900, f2: 3600, q: 3, a: 0.02, d: 0.7, peak: 0.12 }, slot);
    emitTone({ type: 'sine', f: jitter(1400, 0.1), f2: 2600, a: 0.05, d: 0.6, peak: 0.035 }, slot);
  }
  // shell bursts: a soft round "thup" (not a bomb), then the stars crackle (willows hiss and fall)
  function playFireworkBurst(pos = null, kind = 'peony') {
    const slot = acquireBusAt(pos);
    emitTone({ type: 'sine', f: jitter(190, 0.1), f2: 70, a: 0.003, d: 0.18, peak: 0.16 }, slot);
    emitNoise({ type: 'lowpass', f: 1800, f2: 500, q: 0.7, a: 0.003, d: 0.16, peak: 0.11 }, slot);
    if (kind === 'willow') {
      emitNoise({ type: 'highpass', f: 3000, q: 0.6, at: 0.15, a: 0.3, d: 1.4, peak: 0.05 }, slot);
      return;
    }
    const n = kind === 'crackle' ? 22 : 10;
    for (let i = 0; i < n; i++) {
      emitNoise({ type: 'highpass', f: 4200 + Math.random() * 2600, q: 1.5, at: 0.5 + Math.random() * 0.9, a: 0.002, d: 0.025, peak: 0.04 + Math.random() * 0.04 }, slot);
    }
  }
  // Lantern: brass clank and glass tinkle
  function playLanternShatter(pos = null) {
    const slot = acquireBusAt(pos);
    emitTone({ type: 'triangle', f: 1240, f2: 980, a: 0.002, d: 0.3, peak: 0.08 }, slot);
    emitTone({ type: 'sine', f: 2480, a: 0.002, at: 0.03, d: 0.4, peak: 0.05 }, slot);
    emitNoise({ type: 'highpass', f: 4000, q: 1.2, a: 0.002, d: 0.2, peak: 0.12 }, slot);
  }

  function dispose() {
    disposed = true;
    if (ambientBed) {
      for (const s of ambientBed.sources) {
        try { s.stop(); } catch { /* already stopped */ }
        try { s.disconnect(); } catch { /* ignore */ }
      }
      try { ambientBed.gain.disconnect(); } catch { /* ignore */ }
      try { ambientBed.audio.panner.disconnect(); ambientBed.audio.gain.disconnect(); } catch { /* ignore */ }
      ambientBed = null;
    }
    if (stretchVoice) {
      for (const s of stretchVoice.sources) {
        try { s.stop(); } catch { /* already stopped */ }
        try { s.disconnect(); } catch { /* ignore */ }
      }
      try { stretchVoice.masterOut.disconnect(); } catch { /* ignore */ }
      try { stretchVoice.audio.panner.disconnect(); stretchVoice.audio.gain.disconnect(); } catch { /* ignore */ }
      stretchVoice = null;
    }
    for (const slot of pool) {
      try { slot.bus.disconnect(); } catch { /* ignore */ }
      try { slot.audio.panner.disconnect(); slot.audio.gain.disconnect(); } catch { /* ignore */ }
    }
    pool.length = 0;
    if (spatialRoot) {
      spatialRoot.removeFromParent();
      spatialRoot = null;
    }
    spatialReady = false;
  }

  return {
    tick,
    updateStretchAudio,
    playStretchTick,
    playTwang,
    playReloadClunk,
    playAmmoSelect,
    playTriSplit,
    playMaterialHit,
    playStarPop,
    playOutOfShots,
    setWorldAmbience,
    playRoomBounce,
    playMeadowLanding,
    playCollapse,
    playWobbleCreak,
    playExplosion,
    playStageClear,
    playButtonClick,
    pulseWindGust,
    playGemCollect,
    playBell,
    playJellySwell,
    playJellyPop,
    playFireworkLaunch,
    playFireworkBurst,
    playLanternShatter,
    playScrape,
    playFuseFizz,
    dispose,
  };
}
