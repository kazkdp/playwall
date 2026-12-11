// Pure Physical Glass & Acrylic Bead-Clack Web Audio Synthesizer (Zero Background Noise / Zero Hum).
// - 100% SILENT at rest: ZERO continuous noise loops, ZERO continuous oscillator drones.
// - Synthesizes crisp, dry 5-16 ms inharmonic glass/acrylic marble collision clacks
//   (1.5 ms hard transient tick + two non-harmonic glass sphere modal partials) routed
//   through per-hand HRTF PannerNodes and a master DynamicsCompressorNode.
// - Fires discrete clacks strictly proportional to actual finger agitation, pouring streams,
//   two-hand waterfall pooling, fist clashes, and furniture/floor marble bounces.

import { Vector3 } from '@iwsdk/core';
import { audioOut } from '../kit.js';

export function createBeadAudio() {
  let ready = false;
  let disposed = false;

  let ctx = null;
  let compressor = null;
  let masterGain = null;
  let clickImpulseBuf = null; // 2.5 ms tiny sharp transient burst for realistic marble contact snap

  // Two HRTF spatial PannerNodes locked to left (0) and right (1) palm world positions
  const panners = [null, null];
  const clackTimers = [0, 0];

  // Voice rate budgets so 14,000 moving beads sound crisp and vivid without clipping
  let bounceCd = 0;
  let pourCd = 0;
  let activeVoices = 0;
  const MAX_CONCURRENT_VOICES = 14;

  // Scratch vectors for head listener pose (zero per-frame allocations)
  const _headPos = new Vector3();
  const _headFwd = new Vector3();
  const _headUp = new Vector3();

  function ensureInit() {
    if (ready || disposed) return ready;
    const out = audioOut();
    if (!out || !out.ctx) return false;
    ctx = out.ctx;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    try {
      compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 14;
      compressor.ratio.value = 5.0;
      compressor.attack.value = 0.002;
      compressor.release.value = 0.09;

      masterGain = ctx.createGain();
      masterGain.gain.value = 0.90;
      compressor.connect(masterGain);
      masterGain.connect(out.master ?? ctx.destination);

      // Generate a 2.5 ms exponentially-decayed hard contact impulse (NOT a looping noise bed!)
      const len = Math.max(48, Math.floor(ctx.sampleRate * 0.0025));
      clickImpulseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = clickImpulseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const env = Math.exp((-i / len) * 6.5);
        data[i] = (Math.random() * 2 - 1) * env;
      }

      for (let s = 0; s < 2; s++) {
        const panner = ctx.createPanner();
        panner.panningModel = 'HRTF';
        panner.distanceModel = 'inverse';
        panner.refDistance = 0.35;
        panner.maxDistance = 4.5;
        panner.rolloffFactor = 1.25;
        panner.connect(compressor);
        panners[s] = panner;
      }

      ready = true;
      return true;
    } catch {
      return false;
    }
  }

  function updateListener(headObj) {
    if (!ctx || !ctx.listener || !headObj) return;
    const lst = ctx.listener;
    headObj.getWorldPosition(_headPos);
    headObj.getWorldDirection(_headFwd).negate();
    _headUp.set(0, 1, 0).applyQuaternion(headObj.quaternion);
    const now = ctx.currentTime;

    if (lst.positionX) {
      lst.positionX.setValueAtTime(_headPos.x, now);
      lst.positionY.setValueAtTime(_headPos.y, now);
      lst.positionZ.setValueAtTime(_headPos.z, now);
      lst.forwardX.setValueAtTime(_headFwd.x, now);
      lst.forwardY.setValueAtTime(_headFwd.y, now);
      lst.forwardZ.setValueAtTime(_headFwd.z, now);
      lst.upX.setValueAtTime(_headUp.x, now);
      lst.upY.setValueAtTime(_headUp.y, now);
      lst.upZ.setValueAtTime(_headUp.z, now);
    } else if (typeof lst.setPosition === 'function') {
      lst.setPosition(_headPos.x, _headPos.y, _headPos.z);
      lst.setOrientation(_headFwd.x, _headFwd.y, _headFwd.z, _headUp.x, _headUp.y, _headUp.z);
    }
  }

  function updatePannerPos(panner, x, y, z, now) {
    if (!panner) return;
    if (panner.positionX) {
      panner.positionX.setValueAtTime(x, now);
      panner.positionY.setValueAtTime(y, now);
      panner.positionZ.setValueAtTime(z, now);
    } else if (typeof panner.setPosition === 'function') {
      panner.setPosition(x, y, z);
    }
  }

  // Synthesize one ultra-crisp physical glass/acrylic bead clack (5-15 ms total!)
  // sizeNorm: 0 = tiny seed bead (crisp high tick), 1 = chunky glass marble (full resonant clack)
  function spawnClack({ dest, timeOffset = 0, intensity = 0.6, sizeNorm = 0.5, woody = false }) {
    if (!ctx || !dest || disposed || activeVoices >= MAX_CONCURRENT_VOICES) return;
    activeVoices++;

    const now = ctx.currentTime + timeOffset;
    const clampedI = Math.min(1.0, Math.max(0.08, intensity));

    // Larger marbles ring lower (~1.9-3.1 kHz); smaller acrylic/seed beads click higher (~3.6-6.2 kHz)
    const baseFreq = woody
      ? (1350 + (1 - sizeNorm) * 1650) * (0.90 + Math.random() * 0.22)
      : (2150 + (1 - sizeNorm) * 2900) * (0.88 + Math.random() * 0.24);
    // Real solid glass/acrylic spheres ring with inharmonic mode ratios (~1.47x or ~1.64x)
    const ratio = woody ? 1.38 : (Math.random() < 0.5 ? 1.47 : 1.64);
    const decay = woody ? (0.011 + sizeNorm * 0.009) : (0.008 + sizeNorm * 0.011);

    // 1. Primary crisp modal glass ping
    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(baseFreq, now);
    osc1.frequency.exponentialRampToValueAtTime(baseFreq * 0.96, now + decay);

    // 2. Secondary inharmonic overtone for unmistakable hard marble "clack"
    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(Math.min(11000, baseFreq * ratio), now);

    const g1 = ctx.createGain();
    const peak1 = (0.035 + clampedI * 0.115) * (0.85 + Math.random() * 0.3);
    g1.gain.setValueAtTime(0.0001, now);
    g1.gain.exponentialRampToValueAtTime(peak1, now + 0.0009);
    g1.gain.exponentialRampToValueAtTime(0.0001, now + decay);

    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.0001, now);
    g2.gain.exponentialRampToValueAtTime(peak1 * 0.58, now + 0.0007);
    g2.gain.exponentialRampToValueAtTime(0.0001, now + decay * 0.62);

    osc1.connect(g1);
    osc2.connect(g2);
    g1.connect(dest);
    g2.connect(dest);

    // 3. Hard 2 ms dry contact transient impulse (gives the solid acrylic/glass "tock" attack)
    let impSrc = null, impBand = null, impGain = null;
    if (clickImpulseBuf) {
      impSrc = ctx.createBufferSource();
      impSrc.buffer = clickImpulseBuf;
      impBand = ctx.createBiquadFilter();
      impBand.type = 'bandpass';
      impBand.frequency.value = Math.min(8500, baseFreq * 1.15);
      impBand.Q.value = 2.4;
      impGain = ctx.createGain();
      impGain.gain.value = 0.09 + clampedI * 0.24;
      impSrc.connect(impBand);
      impBand.connect(impGain);
      impGain.connect(dest);
      impSrc.start(now);
    }

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + decay + 0.004);
    osc2.stop(now + decay + 0.004);

    osc1.onended = () => {
      activeVoices = Math.max(0, activeVoices - 1);
      try {
        osc1.disconnect(); osc2.disconnect();
        g1.disconnect(); g2.disconnect();
        if (impSrc) { impSrc.disconnect(); impBand.disconnect(); impGain.disconnect(); }
      } catch { /* already disconnected */ }
    };
  }

  function update(dt, tracker, headObj) {
    if (disposed) return;
    bounceCd = Math.max(0, bounceCd - dt);
    pourCd = Math.max(0, pourCd - dt);

    const anyActive =
      tracker.slots[0].active || tracker.slots[1].active || tracker.desktopSlot.active;
    if (!ready) {
      if (anyActive) ensureInit();
      else return;
    }
    if (!ready || !ctx) return;

    updateListener(headObj);
    const now = ctx.currentTime;

    // Strictly discrete HRTF bead-on-bead micro-clacks ONLY when hands actively disturb beads!
    for (let s = 0; s < 2; s++) {
      const panner = panners[s];
      if (!panner) continue;
      let hand = tracker.slots[s];
      if (s === 1 && !hand.active && tracker.desktopSlot.active) {
        hand = tracker.desktopSlot;
      }

      if (!hand.active) {
        clackTimers[s] = 0;
        continue;
      }

      updatePannerPos(panner, hand.worldPalmX, hand.worldPalmY, hand.worldPalmZ, now);

      const speed = Math.min(2.6, hand.speed);
      const agitation = hand.insideDensity * speed;
      // Silent when hand is still (< 0.045 m/s) or out in empty air!
      if (agitation > 0.025) {
        // Rate scales organically from sparse clicks (slow sift) to rapid marble clatter (fast swipe)
        const clacksPerSec = Math.min(34, 4.5 + agitation * 24);
        clackTimers[s] -= dt * clacksPerSec;
        if (clackTimers[s] <= 0) {
          clackTimers[s] = 0.55 + Math.random() * 0.9;
          const intensity = Math.min(1.0, 0.22 + speed * 0.42);
          spawnClack({
            dest: panner,
            intensity,
            sizeNorm: Math.random(),
            woody: false,
          });
          // Fast sifting occasionally fires a tight 9 ms double-click pair like knocking marbles
          if (agitation > 0.45 && Math.random() < 0.45) {
            spawnClack({
              dest: panner,
              timeOffset: 0.008 + Math.random() * 0.012,
              intensity: intensity * 0.72,
              sizeNorm: Math.random(),
              woody: false,
            });
          }
        }
      }
    }
  }

  // Crisp resonant glass-on-table / glass-on-floor marble clack (no musical melodies or hum)
  function playBounceClack(impact = 0.8, sizeNorm = 0.5) {
    if (disposed || bounceCd > 0) return;
    if (!ready && !ensureInit()) return;
    bounceCd = 0.036 + Math.random() * 0.032;
    spawnClack({
      dest: compressor,
      intensity: Math.min(1.0, 0.28 + impact * 0.34),
      sizeNorm,
      woody: true, // crisp solid glass-on-wood/surface clack
    });
  }

  // Rapid tactile cascade of crisp marble clicks when pouring hand-to-hand, pooling in waterfall bowl,
  // or detonating a two-fist / Magic Dip marble shower
  function playCascadeBurst(count = 4, intensity = 0.75, handIdx = -1) {
    if (disposed) return;
    if (count <= 2 && pourCd > 0) return;
    if (!ready && !ensureInit()) return;
    if (count <= 2) pourCd = 0.055;

    const dest = (handIdx === 0 || handIdx === 1) && panners[handIdx] ? panners[handIdx] : compressor;
    const n = Math.min(6, Math.max(1, count));
    for (let i = 0; i < n; i++) {
      spawnClack({
        dest,
        timeOffset: i * (0.014 + Math.random() * 0.016),
        intensity: intensity * (0.65 + Math.random() * 0.35),
        sizeNorm: Math.random(),
        woody: false,
      });
    }
  }

  // Crisp glass marble tap when poking a bottom-left Mode Orb or right-sill Color Droplet
  function playOrbTap(idx = 0, isPalette = false) {
    if (disposed) return;
    if (!ready && !ensureInit()) return;
    const sizeNorm = Math.max(0.15, Math.min(0.95, 0.85 - idx * 0.18));
    spawnClack({ dest: compressor, timeOffset: 0, intensity: 0.72, sizeNorm, woody: false });
    if (!isPalette) {
      spawnClack({ dest: compressor, timeOffset: 0.038, intensity: 0.55, sizeNorm: Math.max(0.1, sizeNorm - 0.18), woody: false });
    }
  }

  function dispose() {
    disposed = true;
    ready = false;
    for (let s = 0; s < 2; s++) {
      if (panners[s]) {
        try { panners[s].disconnect(); } catch { /* ok */ }
        panners[s] = null;
      }
    }
    for (const node of [compressor, masterGain]) {
      if (!node) continue;
      try { node.disconnect(); } catch { /* ok */ }
    }
    compressor = masterGain = clickImpulseBuf = null;
  }

  return {
    update,
    playBounceClack,
    playCascadeBurst,
    playOrbTap,
    dispose,
  };
}
