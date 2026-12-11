// Spatial 3D Procedural Web Audio Engine for Sky Rescue (zero audio file fetches).
// Ported from src/games/slingshot/audio.js for the tactile phantom-haptic elastic stretch,
// fiber notch clicks, full-charge hum, and release twang — extended with pentatonic balloon
// pops, comical deflating airship sputters, rubbery jelly boings/splats, Flumpkin chirps,
// village cheers, and sparkling living-room firework bursts.
import { Group, PositionalAudio } from '@iwsdk/core';
import { PENTA, sfx } from '../kit.js';

const POOL_SIZE = 8;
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

function jitter(v, pct = 0.05) {
  return v * (1 + (Math.random() * 2 - 1) * pct);
}

export function createSkyRescueAudio({ listener = null, parent = null } = {}) {
  let lastNotchIdx = -1;
  let disposed = false;
  let popCd = 0;
  let chirpCd = 0;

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

      // Layer A: Thick braided rubber groan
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

      // Layer B: Creaking stitched leather fibers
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

      // Layer C: Resonant harmonic Full-Charge Lock Hum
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

      // 2. 8-Voice 3D Positional One-Shot Pool
      for (let i = 0; i < POOL_SIZE; i++) {
        const node = new Group();
        spatialRoot.add(node);
        const pa = new PositionalAudio(al);
        pa.setRefDistance(1.2);
        pa.setRolloffFactor(0.75);
        const bus = ctx.createGain();
        bus.gain.value = 1.0;
        pa.setNodeSource(bus);
        node.add(pa);
        pool.push({ node, audio: pa, bus });
      }

      // 3. Gentle Sky Breeze Ambient Bed
      const breezeNode = new Group();
      breezeNode.position.set(0, 0.2, -3.5);
      spatialRoot.add(breezeNode);
      const breezeAudio = new PositionalAudio(al);
      breezeAudio.setRefDistance(2.4);
      breezeAudio.setRolloffFactor(0.4);

      const breezeNoise = ctx.createBufferSource();
      breezeNoise.buffer = getNoiseBuffer(ctx);
      breezeNoise.loop = true;

      const breezeBp = ctx.createBiquadFilter();
      breezeBp.type = 'bandpass';
      breezeBp.frequency.value = 420;
      breezeBp.Q.value = 1.0;

      const breezeLfo = ctx.createOscillator();
      breezeLfo.type = 'sine';
      breezeLfo.frequency.value = 0.12;
      const breezeLfoDepth = ctx.createGain();
      breezeLfoDepth.gain.value = 120;
      breezeLfo.connect(breezeLfoDepth).connect(breezeBp.frequency);

      const breezeGain = ctx.createGain();
      breezeGain.gain.value = 0.014;

      breezeNoise.connect(breezeBp).connect(breezeGain);
      breezeAudio.setNodeSource(breezeGain);
      breezeNode.add(breezeAudio);
      breezeNoise.start();
      breezeLfo.start();

      ambientBed = {
        node: breezeNode,
        audio: breezeAudio,
        gain: breezeGain,
        sources: [breezeNoise, breezeLfo],
      };

      spatialReady = true;
    } catch {
      spatialReady = false;
    }
    return spatialReady;
  }

  function acquireBusAt(pos) {
    if (disposed || !ensureSpatial() || !spatialCtx || spatialCtx.state === 'closed') return null;
    if (spatialCtx.state === 'suspended') {
      try { spatialCtx.resume(); } catch { /* ignore */ }
    }
    const slot = pool[poolCursor];
    poolCursor = (poolCursor + 1) % POOL_SIZE;
    if (pos && Number.isFinite(pos.x)) {
      slot.node.position.set(pos.x, pos.y, pos.z);
    } else {
      slot.node.position.set(0, 0, -2);
    }
    return slot;
  }

  function emitTone(o, slot = null) {
    if (disposed) return;
    if (!slot || !spatialCtx || spatialCtx.state === 'closed') {
      sfx.tone(o);
      return;
    }
    try {
      const t = spatialCtx.currentTime + (o.at ?? 0);
      const a = o.a ?? 0.005;
      const d = o.d ?? 0.18;
      const peak = o.peak ?? 0.16;
      const osc = spatialCtx.createOscillator();
      const g = spatialCtx.createGain();
      osc.type = o.type ?? 'sine';
      osc.frequency.setValueAtTime(Math.max(25, o.f ?? 440), t);
      if (o.f2) osc.frequency.exponentialRampToValueAtTime(Math.max(25, o.f2), t + a + d);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
      g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
      osc.connect(g).connect(slot.bus);
      osc.start(t);
      osc.stop(t + a + d + 0.025);
    } catch { /* ignore */ }
  }

  function emitNoise(o, slot = null) {
    if (disposed) return;
    if (!slot || !spatialCtx || spatialCtx.state === 'closed') {
      sfx.noise(o);
      return;
    }
    try {
      const t = spatialCtx.currentTime + (o.at ?? 0);
      const a = o.a ?? 0.005;
      const d = o.d ?? 0.15;
      const peak = o.peak ?? 0.12;
      const src = spatialCtx.createBufferSource();
      src.buffer = getNoiseBuffer(spatialCtx);
      const filt = spatialCtx.createBiquadFilter();
      filt.type = o.type ?? 'bandpass';
      filt.Q.value = o.q ?? 1.4;
      filt.frequency.setValueAtTime(Math.max(60, o.f ?? 1200), t);
      if (o.f2) filt.frequency.exponentialRampToValueAtTime(Math.max(60, o.f2), t + a + d);
      const g = spatialCtx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
      g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
      src.connect(filt).connect(g).connect(slot.bus);
      src.start(t);
      src.stop(t + a + d + 0.025);
    } catch { /* ignore */ }
  }

  // ---- Slingshot Phantom-Haptic Stretch & Release ----
  function updateStretchAudio(tension, pullSpeed, pouchPos, pulling) {
    const t = Number.isFinite(tension) ? Math.max(0, Math.min(1, tension)) : 0;
    const spd = Number.isFinite(pullSpeed) ? Math.max(0, Math.min(3.5, pullSpeed)) : 0;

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
            emitTone({ type: 'triangle', f: 440, f2: 554, a: 0.003, d: 0.14, peak: 0.11 }, slot);
            emitTone({ type: 'sine', f: 880, a: 0.004, d: 0.18, peak: 0.06 }, slot);
          } else {
            const f = 175 + notchIdx * 85;
            emitTone({ type: 'triangle', f: jitter(f, 0.04), f2: f * 1.18, a: 0.002, d: 0.042, peak: 0.065 + t * 0.035 }, slot);
            emitNoise({ type: 'bandpass', f: 900 + notchIdx * 420, q: 4.5, a: 0.002, d: 0.030, peak: 0.038 }, slot);
          }
        }
      }
    } else {
      lastNotchIdx = -1;
    }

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
      stretchVoice.groanOsc.frequency.setTargetAtTime(76 + t * 124, now, 0.03);
      stretchVoice.groanFilter.frequency.setTargetAtTime(220 + t * 760 + moveEnergy * 240, now, 0.03);
      stretchVoice.groanGain.gain.setTargetAtTime(0.014 * t + 0.042 * moveEnergy * (0.35 + t * 0.65), now, 0.04);
      stretchVoice.creakFilter.frequency.setTargetAtTime(680 + t * 1450, now, 0.03);
      stretchVoice.creakGain.gain.setTargetAtTime(0.048 * moveEnergy * (0.25 + t * 0.75), now, 0.035);
      const lockAmt = Math.max(0, (t - 0.88) / 0.12);
      stretchVoice.lockGain.gain.setTargetAtTime(lockAmt * 0.038, now, 0.05);
    } catch { /* ignore */ }
  }

  function playTwang(tension, pos = null) {
    const t = Number.isFinite(tension) ? Math.max(0.25, Math.min(1, tension)) : 0.6;
    const slot = acquireBusAt(pos);
    emitTone({ type: 'triangle', f: 112 + t * 76, f2: 48, a: 0.003, d: 0.28, peak: 0.24 * t }, slot);
    emitTone({ type: 'sine', f: 245 + t * 145, f2: 108, a: 0.003, d: 0.18, peak: 0.14 * t }, slot);
    emitNoise({ type: 'bandpass', f: 880, f2: 2800, q: 1.3, a: 0.006, d: 0.15, peak: 0.13 * t }, slot);
  }

  function playReloadClunk(pos = null) {
    const slot = acquireBusAt(pos);
    emitTone({ type: 'triangle', f: 210, f2: 135, a: 0.003, d: 0.065, peak: 0.08 }, slot);
    emitTone({ type: 'sine', f: 520, f2: 680, at: 0.02, a: 0.003, d: 0.075, peak: 0.05 }, slot);
  }

  function playTriSplit(pos = null) {
    const slot = acquireBusAt(pos);
    emitTone({ type: 'sine', f: 660, f2: 1220, a: 0.004, d: 0.12, peak: 0.13 }, slot);
    emitTone({ type: 'triangle', f: 880, f2: 1480, at: 0.03, a: 0.004, d: 0.11, peak: 0.10 }, slot);
  }

  // ---- Sky Rescue Gameplay Sounds ----
  function playBalloonPop(chainIdx = 0, pos = null) {
    if (popCd > 0) return;
    popCd = 0.022;
    const slot = acquireBusAt(pos);
    const note = PENTA[Math.min(PENTA.length - 1, chainIdx % PENTA.length)];
    // Crisp latex snap + rising pentatonic marimba pop!
    emitNoise({ type: 'bandpass', f: 2100 + chainIdx * 160, q: 2.2, a: 0.002, d: 0.042, peak: 0.18 }, slot);
    emitTone({ type: 'sine', f: jitter(note, 0.015), f2: note * 1.18, a: 0.003, d: 0.14, peak: 0.16 }, slot);
    emitTone({ type: 'triangle', f: note * 0.5, f2: note * 0.35, a: 0.002, d: 0.06, peak: 0.09 }, slot);
  }

  function playParachuteDeploy(pos = null) {
    const slot = acquireBusAt(pos);
    emitNoise({ type: 'bandpass', f: 700, f2: 1600, q: 1.4, a: 0.01, d: 0.18, peak: 0.12 }, slot);
    emitTone({ type: 'triangle', f: 523.25, f2: 783.99, a: 0.01, d: 0.22, peak: 0.12 }, slot);
    emitTone({ type: 'sine', f: 1046.5, at: 0.08, a: 0.005, d: 0.24, peak: 0.10 }, slot);
  }

  function playJellySplat(pos = null) {
    const slot = acquireBusAt(pos);
    // Wet rubbery boing + juicy splash!
    emitTone({ type: 'sine', f: 185, f2: 430, a: 0.006, d: 0.14, peak: 0.20 }, slot);
    emitTone({ type: 'sine', f: 410, f2: 220, at: 0.09, a: 0.006, d: 0.16, peak: 0.14 }, slot);
    emitNoise({ type: 'bandpass', f: 1350, f2: 480, q: 2.8, a: 0.004, d: 0.14, peak: 0.14 }, slot);
  }

  function playJellyTrap(pos = null) {
    const slot = acquireBusAt(pos);
    // Comical wobbly *bloo-oo-oing!*
    emitTone({ type: 'sine', f: 130, f2: 290, a: 0.008, d: 0.16, peak: 0.22 }, slot);
    emitTone({ type: 'sine', f: 290, f2: 155, at: 0.14, a: 0.008, d: 0.22, peak: 0.16 }, slot);
    emitTone({ type: 'triangle', f: 195, f2: 260, at: 0.26, a: 0.01, d: 0.18, peak: 0.10 }, slot);
  }

  function playAirshipHit(pos = null) {
    const slot = acquireBusAt(pos);
    emitTone({ type: 'triangle', f: 160, f2: 88, a: 0.004, d: 0.18, peak: 0.22 }, slot);
    emitNoise({ type: 'bandpass', f: 950, f2: 380, q: 2.0, a: 0.004, d: 0.12, peak: 0.16 }, slot);
  }

  function playAirshipDeflate(pos = null) {
    const slot = acquireBusAt(pos);
    // Comical sputtering balloon airship *pfffrrrrrt!* corkscrewing away
    for (let i = 0; i < 6; i++) {
      const at = i * 0.085;
      const f = 320 - i * 32 + (i % 2) * 55;
      emitTone({ type: 'sawtooth', f, f2: f * 0.72, at, a: 0.006, d: 0.08, peak: 0.12 - i * 0.014 }, slot);
      emitNoise({ type: 'bandpass', f: 1400 - i * 140, q: 3.0, at, a: 0.004, d: 0.075, peak: 0.09 - i * 0.01 }, slot);
    }
  }

  function playFlumpkinChirp(mood = 'happy', pos = null) {
    if (chirpCd > 0) return;
    chirpCd = 0.12;
    const slot = acquireBusAt(pos);
    if (mood === 'panic') {
      emitTone({ type: 'sine', f: 680, f2: 1120, a: 0.008, d: 0.11, peak: 0.11 }, slot);
      emitTone({ type: 'sine', f: 1080, f2: 860, at: 0.09, a: 0.008, d: 0.09, peak: 0.08 }, slot);
    } else {
      emitTone({ type: 'sine', f: 580, f2: 960, a: 0.006, d: 0.09, peak: 0.11 }, slot);
      emitTone({ type: 'sine', f: 880, f2: 1280, at: 0.08, a: 0.006, d: 0.12, peak: 0.10 }, slot);
    }
  }

  function playDriftAway(pos = null) {
    const slot = acquireBusAt(pos);
    // Comical fading "whoooaaa!"
    emitTone({ type: 'sine', f: 740, f2: 410, a: 0.03, d: 0.45, peak: 0.10 }, slot);
    emitTone({ type: 'triangle', f: 760, f2: 390, at: 0.04, a: 0.03, d: 0.42, peak: 0.05 }, slot);
  }

  function playVillageCheer(pos = null) {
    const slot = acquireBusAt(pos);
    [0, 2, 4, 5].forEach((idx, k) => {
      emitTone({ type: 'triangle', f: PENTA[idx], at: k * 0.065, a: 0.005, d: 0.22, peak: 0.12 }, slot);
    });
  }

  function playAmmoCatch(pos = null) {
    const slot = acquireBusAt(pos);
    emitTone({ type: 'sine', f: 587.33, f2: 880, a: 0.005, d: 0.12, peak: 0.13 }, slot);
    emitTone({ type: 'triangle', f: 1174.66, at: 0.07, a: 0.005, d: 0.18, peak: 0.12 }, slot);
  }

  function playFireworkLaunch(pos = null) {
    const slot = acquireBusAt(pos);
    emitTone({ type: 'sine', f: 420, f2: 1580, a: 0.015, d: 0.34, peak: 0.10 }, slot);
    emitNoise({ type: 'bandpass', f: 1800, f2: 3400, q: 2.2, a: 0.01, d: 0.28, peak: 0.08 }, slot);
  }

  function playFireworkBurst(pos = null) {
    const slot = acquireBusAt(pos);
    emitTone({ type: 'triangle', f: 165, f2: 48, a: 0.003, d: 0.26, peak: 0.22 }, slot);
    emitNoise({ type: 'bandpass', f: 1600, f2: 520, q: 1.1, a: 0.004, d: 0.32, peak: 0.18 }, slot);
    // Sparkling crackles
    for (let i = 0; i < 4; i++) {
      const f = PENTA[5 + (i % 4)];
      emitTone({ type: 'sine', f: jitter(f, 0.05), at: 0.05 + i * 0.055, a: 0.002, d: 0.11, peak: 0.08 }, slot);
    }
  }

  function playAirshipHorn(pos = null, isBoss = false) {
    const slot = acquireBusAt(pos);
    const f = isBoss ? 110 : 165;
    // Cheerful brass zeppelin "tooo-tooot!" entry telegraph
    emitTone({ type: 'sawtooth', f, f2: f * 0.96, a: 0.025, d: 0.18, peak: 0.09 }, slot);
    emitTone({ type: 'triangle', f: f * 1.5, f2: f * 1.48, a: 0.025, d: 0.18, peak: 0.06 }, slot);
    emitTone({ type: 'sawtooth', f: f * 1.12, f2: f * 1.06, at: 0.22, a: 0.025, d: 0.28, peak: 0.10 }, slot);
    emitTone({ type: 'triangle', f: f * 1.68, f2: f * 1.62, at: 0.22, a: 0.025, d: 0.28, peak: 0.07 }, slot);
  }

  function playOverchargeFire(pos = null) {
    const slot = acquireBusAt(pos);
    emitTone({ type: 'sine', f: 880, f2: 1760, a: 0.004, d: 0.16, peak: 0.14 }, slot);
    emitTone({ type: 'triangle', f: 523.25, f2: 1046.5, at: 0.02, a: 0.004, d: 0.20, peak: 0.12 }, slot);
  }

  function playWeakSpotCrit(pos = null) {
    const slot = acquireBusAt(pos);
    // Resonant bell + juicy amber jelly tank detonation!
    emitTone({ type: 'triangle', f: 220, f2: 70, a: 0.003, d: 0.24, peak: 0.24 }, slot);
    emitTone({ type: 'sine', f: 783.99, f2: 1567.98, a: 0.003, d: 0.22, peak: 0.16 }, slot);
    emitNoise({ type: 'bandpass', f: 1450, f2: 420, q: 1.8, a: 0.004, d: 0.22, peak: 0.18 }, slot);
  }

  function playCopterSpin(pos = null) {
    const slot = acquireBusAt(pos);
    // Comical maple-seed brass rotor snap + descending whirl!
    emitTone({ type: 'triangle', f: 540, f2: 180, a: 0.004, d: 0.34, peak: 0.16 }, slot);
    emitNoise({ type: 'bandpass', f: 1800, f2: 620, q: 2.6, a: 0.005, d: 0.26, peak: 0.12 }, slot);
  }

  function playStormPop(pos = null) {
    const slot = acquireBusAt(pos);
    // Electric zap into a bright rainbow harp arpeggio!
    emitNoise({ type: 'bandpass', f: 2400, f2: 800, q: 2.4, a: 0.003, d: 0.12, peak: 0.15 }, slot);
    [2, 4, 6, 8].forEach((idx, k) => {
      emitTone({ type: 'sine', f: PENTA[idx], at: 0.03 + k * 0.045, a: 0.003, d: 0.20, peak: 0.11 }, slot);
    });
  }

  function playPinataBurst(pos = null) {
    const slot = acquireBusAt(pos);
    // Joyful sparkling wind-chime cascade!
    [4, 5, 6, 7, 8, 9].forEach((idx, k) => {
      emitTone({ type: 'triangle', f: PENTA[idx], at: k * 0.038, a: 0.002, d: 0.24, peak: 0.12 }, slot);
    });
  }

  function playPortalPop(pos = null) {
    const slot = acquireBusAt(pos);
    // Playful dimensional "bloop-shimmer!" when a toy copter pops through the PlayWall glass
    emitTone({ type: 'sine', f: 340, f2: 880, a: 0.006, d: 0.14, peak: 0.15 }, slot);
    emitTone({ type: 'triangle', f: 680, f2: 1320, at: 0.04, a: 0.005, d: 0.16, peak: 0.10 }, slot);
  }

  function playCopterVolley(pos = null) {
    const slot = acquireBusAt(pos);
    // Crisp, joyful paddle-swat + rising turbo rocket whistle back through the window!
    emitTone({ type: 'triangle', f: 240, f2: 110, a: 0.002, d: 0.09, peak: 0.22 }, slot);
    emitTone({ type: 'sine', f: 460, f2: 1480, at: 0.02, a: 0.008, d: 0.28, peak: 0.15 }, slot);
    emitNoise({ type: 'bandpass', f: 1600, f2: 3200, q: 1.8, at: 0.01, a: 0.004, d: 0.18, peak: 0.12 }, slot);
  }

  // ---- Feel pack (2026-12-11): comic rubber sounds, the parachute "wheee", birds ----
  function playRubberSqueak(pos = null) {
    const slot = acquireBusAt(pos);
    emitTone({ type: 'sine', f: jitter(1500, 0.06), f2: 2400, a: 0.004, d: 0.07, peak: 0.07 }, slot);
    emitTone({ type: 'sine', f: jitter(2100, 0.06), f2: 1600, a: 0.004, d: 0.06, peak: 0.05, at: 0.07 }, slot);
  }

  // a deflating-balloon raspberry: two detuned buzzy saws sliding down + breathy hiss
  function playRaspberry(pos = null) {
    const slot = acquireBusAt(pos);
    const f = jitter(230, 0.12);
    emitTone({ type: 'sawtooth', f, f2: f * 0.42, a: 0.01, d: 0.7, peak: 0.05 }, slot);
    emitTone({ type: 'square', f: f * 1.03, f2: f * 0.45, a: 0.01, d: 0.65, peak: 0.025 }, slot);
    emitNoise({ type: 'bandpass', f: 1600, f2: 700, q: 1.1, a: 0.01, d: 0.6, peak: 0.04 }, slot);
  }

  function playWheee(pos = null) {
    const slot = acquireBusAt(pos);
    const f = jitter(620, 0.1);
    emitTone({ type: 'sine', f, f2: f * 2.1, a: 0.02, d: 0.42, peak: 0.07 }, slot);
    emitTone({ type: 'triangle', f: f * 1.5, f2: f * 3.0, a: 0.02, d: 0.38, peak: 0.03 }, slot);
  }

  function playBoing(pos = null) {
    const slot = acquireBusAt(pos);
    emitTone({ type: 'triangle', f: 140, f2: 420, a: 0.005, d: 0.28, peak: 0.12 }, slot);
    emitTone({ type: 'sine', f: 420, f2: 260, a: 0.005, d: 0.2, peak: 0.05, at: 0.12 }, slot);
  }

  function playBirdChirp(pos = null) {
    const slot = acquireBusAt(pos);
    const f = jitter(2900, 0.12);
    emitTone({ type: 'sine', f, f2: f * 1.3, a: 0.004, d: 0.06, peak: 0.03 }, slot);
    emitTone({ type: 'sine', f: f * 1.1, f2: f * 1.45, a: 0.004, d: 0.05, peak: 0.025, at: 0.09 }, slot);
  }

  // a soft rising click every few cm of pull, so the stretch can be heard (hands have no rumble)
  function playTensionTick(tension = 0, pos = null) {
    const slot = acquireBusAt(pos);
    const f = 520 + tension * 900;
    emitTone({ type: 'triangle', f, f2: f * 1.04, a: 0.002, d: 0.035, peak: 0.05 + tension * 0.05 }, slot);
  }

  // ---- Background music (Kas 2026-12-11): a light festival tune, generated, no files ----
  // 8 bars at 104 BPM in C major pentatonic: music-box melody, soft triangle bass, a shaker
  // on the off-beats. Scheduled a little ahead each frame; quiet under the effects.
  const MEL = [ // semitones from C5 per 8th note, -99 = rest (8 bars x 8)
    0, 4, 7, 9, 7, -99, 4, -99, 2, 4, 2, 0, -3, -99, 0, -99,
    0, 4, 7, 12, 9, -99, 7, -99, 9, 7, 4, 2, 4, -99, -99, -99,
    7, 9, 12, 9, 7, -99, 4, -99, 2, 4, 7, 4, 2, -99, 0, -99,
    4, 2, 0, -3, 0, -99, 2, 4, 2, -99, 0, -99, 0, -99, -99, -99,
  ];
  const BASS = [0, 0, -5, -5, -3, -3, -5, -5]; // per bar, semitones from C3
  const EIGHTH = 60 / 104 / 2;
  let musicGain = null;
  let musicNext = 0;
  let musicStep = 0;
  let musicOn = true;
  const C5 = 523.25;
  const C3 = 130.81;
  const semi = (base, n) => base * Math.pow(2, n / 12);

  function musicVoice(type, f, t, d, peak) {
    const osc = spatialCtx.createOscillator();
    const g = spatialCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    osc.connect(g).connect(musicGain);
    osc.start(t);
    osc.stop(t + d + 0.03);
  }

  function tickMusic() {
    if (!musicOn || disposed) return;
    if (!spatialCtx) ensureSpatial();
    if (!spatialCtx || spatialCtx.state !== "running") return;
    try {
      if (!musicGain) {
        musicGain = spatialCtx.createGain();
        musicGain.gain.value = 0.05;
        musicGain.connect(spatialCtx.destination);
        musicNext = spatialCtx.currentTime + 0.1;
      }
      const now = spatialCtx.currentTime;
      if (musicNext < now) musicNext = now + 0.05;
      while (musicNext < now + 0.25) {
        const t = musicNext;
        const i = musicStep % MEL.length;
        const n = MEL[i];
        if (n > -99) {
          musicVoice('sine', semi(C5, n), t, 0.42, 0.5);           // music-box bell
          musicVoice('triangle', semi(C5, n + 12), t, 0.12, 0.12); // sparkle on top
        }
        if (i % 8 === 0) musicVoice('triangle', semi(C3, BASS[(i / 8) % BASS.length]), t, EIGHTH * 3.5, 0.55);
        if (i % 8 === 4) musicVoice('triangle', semi(C3, BASS[Math.floor(i / 8) % BASS.length] + 7), t, EIGHTH * 1.8, 0.35);
        musicStep++;
        musicNext += EIGHTH;
      }
    } catch { musicOn = false; }
  }

  function tick(dt) {
    if (popCd > 0) popCd = Math.max(0, popCd - dt);
    if (chirpCd > 0) chirpCd = Math.max(0, chirpCd - dt);
    tickMusic();
  }

  function dispose() {
    try { musicGain?.disconnect(); } catch { /* ignore */ }
    musicGain = null;
    if (disposed) return;
    disposed = true;
    try {
      if (stretchVoice) {
        for (const s of stretchVoice.sources) { try { s.stop(); } catch { /* ignore */ } }
        try { stretchVoice.audio.disconnect(); } catch { /* ignore */ }
      }
      if (ambientBed) {
        for (const s of ambientBed.sources) { try { s.stop(); } catch { /* ignore */ } }
        try { ambientBed.audio.disconnect(); } catch { /* ignore */ }
      }
      for (const p of pool) {
        try { p.audio.disconnect(); } catch { /* ignore */ }
      }
      if (spatialRoot) spatialRoot.removeFromParent();
    } catch { /* ignore */ }
    pool.length = 0;
    stretchVoice = null;
    ambientBed = null;
    spatialRoot = null;
  }

  return {
    updateStretchAudio,
    playTwang,
    playReloadClunk,
    playTriSplit,
    playBalloonPop,
    playParachuteDeploy,
    playJellySplat,
    playJellyTrap,
    playAirshipHit,
    playAirshipDeflate,
    playAirshipHorn,
    playOverchargeFire,
    playWeakSpotCrit,
    playCopterSpin,
    playStormPop,
    playPinataBurst,
    playPortalPop,
    playCopterVolley,
    playFlumpkinChirp,
    playDriftAway,
    playVillageCheer,
    playAmmoCatch,
    playFireworkLaunch,
    playFireworkBurst,
    playRubberSqueak,
    playRaspberry,
    playWheee,
    playBoing,
    playBirdChirp,
    playTensionTick,
    tick,
    dispose,
  };
}
