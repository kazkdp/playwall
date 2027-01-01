// Dual-Bus Procedural Web Audio Engine for Crystal Rush (IWSDK 1.2.0 / Quest 3).
// - Bus 1 (Head-Locked Stereo Master): DynamicsCompressorNode + Slow-Mo BiquadFilterNode +
//   nonstop lookahead synthwave sequencer (audioCtx.currentTime scheduling) that shifts bassline
//   & tempo per zone and intensifies hi-hat + synth arpeggio layers as streak climbs (1 -> 3 -> 5).
// - Bus 2 (Localized Spatial Emitters): 3 PositionalAudio emitters mounted on `free` (palm launch,
//   crystalline glass shatter / gate collapse, and pitched pentatonic glass-harp chimes).
import { Object3D, PositionalAudio } from '@iwsdk/core';
import { audioOut } from '../kit.js';
import { ZONES, CRYSTAL_PENTA, bpmForZone } from './zones.js';

const LOOKAHEAD_SEC = 0.14;

export function createCrystalAudio({ parent = null, getListener = null } = {}) {
  let ctx = null;
  let ownsCtx = false;
  let disposed = false;

  // Head-locked stereo master chain (music + low-pass slow-mo filter + compressor)
  let compressor = null;
  let musicFilter = null;
  let musicGain = null;

  // Spatialized SFX buses & PositionalAudio emitters
  let palmBus = null;
  let shatterBus = null;
  let chimeBus = null;
  let palmHolder = null;
  let shatterHolder = null;
  let chimeHolder = null;
  let palmPA = null;
  let shatterPA = null;
  let chimePA = null;

  let noiseBuf = null;
  let nextStepTime = 0;
  let stepIndex = 0;
  let beatPulse = 0;
  let currentFilterHz = 12000;

  let lastPopAt = 0;
  let lastShatterAt = 0;
  let lastChimeAt = 0;
  let lastTinkleAt = 0;

  function makeNoiseBuffer(audioCtx) {
    const len = Math.floor(audioCtx.sampleRate * 0.6);
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  function ensure() {
    if (disposed) return false;
    if (ctx && compressor && musicGain && palmBus && shatterBus && chimeBus) {
      if (ctx.state === 'suspended') {
        try { ctx.resume(); } catch { /* awaits gesture */ }
      }
      return true;
    }

    try {
      const listener = getListener?.();
      let stereoDest = null;

      if (listener?.context && parent) {
        ctx = listener.context;
        ownsCtx = false;
        stereoDest = typeof listener.getInput === 'function' ? listener.getInput() : ctx.destination;

        // Localized PositionalAudio emitters
        palmBus = ctx.createGain();
        palmBus.gain.value = 0.85;
        palmHolder = new Object3D();
        parent.add(palmHolder);
        palmPA = new PositionalAudio(listener);
        palmPA.setRefDistance(0.55);
        palmPA.setRolloffFactor(1.1);
        palmPA.setNodeSource(palmBus);
        palmHolder.add(palmPA);

        shatterBus = ctx.createGain();
        shatterBus.gain.value = 0.92;
        shatterHolder = new Object3D();
        parent.add(shatterHolder);
        shatterPA = new PositionalAudio(listener);
        shatterPA.setRefDistance(1.2);
        shatterPA.setRolloffFactor(0.85);
        shatterPA.setNodeSource(shatterBus);
        shatterHolder.add(shatterPA);

        chimeBus = ctx.createGain();
        chimeBus.gain.value = 0.88;
        chimeHolder = new Object3D();
        parent.add(chimeHolder);
        chimePA = new PositionalAudio(listener);
        chimePA.setRefDistance(1.1);
        chimePA.setRolloffFactor(0.85);
        chimePA.setNodeSource(chimeBus);
        chimeHolder.add(chimePA);
      } else {
        const shared = audioOut();
        if (shared?.ctx) {
          ctx = shared.ctx;
          ownsCtx = false;
          stereoDest = shared.master ?? ctx.destination;
        } else if (typeof AudioContext !== 'undefined') {
          ctx = new AudioContext();
          ownsCtx = true;
          stereoDest = ctx.destination;
        } else {
          return false;
        }
        palmBus = ctx.createGain();
        palmBus.gain.value = 0.72;
        shatterBus = ctx.createGain();
        shatterBus.gain.value = 0.78;
        chimeBus = ctx.createGain();
        chimeBus.gain.value = 0.74;
      }

      noiseBuf = makeNoiseBuffer(ctx);

      // Head-locked stereo synthwave bus with DynamicsCompressorNode + slow-mo LPF
      compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -16;
      compressor.knee.value = 18;
      compressor.ratio.value = 5.5;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.16;

      musicFilter = ctx.createBiquadFilter();
      musicFilter.type = 'lowpass';
      musicFilter.frequency.value = 12000;
      musicFilter.Q.value = 1.1;

      musicGain = ctx.createGain();
      musicGain.gain.value = 0.24;

      musicGain.connect(musicFilter);
      musicFilter.connect(compressor);
      compressor.connect(stereoDest);

      if (!palmPA) {
        palmBus.connect(compressor);
        shatterBus.connect(compressor);
        chimeBus.connect(compressor);
      }

      nextStepTime = ctx.currentTime + 0.06;
      if (ctx.state === 'suspended') {
        try { ctx.resume(); } catch { /* gesture required */ }
      }
      return true;
    } catch {
      return false;
    }
  }

  let space = null;
  function placeHolder(holder, x, y, z) {
    if (!holder) return;
    holder.position.set(x, y, z);
    if (space) holder.position.applyMatrix4(space);
  }

  // ---- Nonstop Lookahead Synthwave Groove Scheduler ----

  function scheduleSynthStep(time, step, zoneIndex, streak) {
    const zDef = ZONES[zoneIndex % ZONES.length];
    const step16 = step % 16;

    // 1. Driving 4-on-the-floor punchy synthwave kick (steps 0, 4, 8, 12)
    if (step16 % 4 === 0) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(128, time);
      osc.frequency.exponentialRampToValueAtTime(42, time + 0.11);
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(0.58, time + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, time + 0.18);
      osc.connect(g).connect(musicGain);
      osc.start(time);
      osc.stop(time + 0.20);
      beatPulse = 1.0;
    }

    // 2. Driving 8th-note sawtooth/sub synthwave bass pulse (every even 16th)
    if (step16 % 2 === 0) {
      const bassIdx = (step16 >> 1) % zDef.bassNotes.length;
      const freq = zDef.bassNotes[bassIdx];
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, time);
      lp.type = 'lowpass';
      const accentCut = step16 % 4 === 2 ? 780 : 460;
      lp.frequency.setValueAtTime(accentCut + (streak >= 3 ? 280 : 0), time);
      lp.frequency.exponentialRampToValueAtTime(140, time + 0.14);
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(0.24, time + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, time + 0.17);
      osc.connect(lp).connect(g).connect(musicGain);
      osc.start(time);
      osc.stop(time + 0.19);
    }

    // 3. Streak Layer 1 (streak >= 3): Crisp off-beat synthwave hi-hat + snare clap
    if (streak >= 2 && step16 % 2 === 1 && noiseBuf) {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 6200;
      const g = ctx.createGain();
      const peak = step16 % 4 === 2 ? 0.11 : 0.075;
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(peak, time + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);
      src.connect(hp).connect(g).connect(musicGain);
      src.start(time);
      src.stop(time + 0.055);
    }

    // Backbeat synth snare on steps 4 & 12 when streak >= 3
    if (streak >= 3 && (step16 === 4 || step16 === 12) && noiseBuf) {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1850;
      bp.Q.value = 0.9;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(0.18, time + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, time + 0.12);
      src.connect(bp).connect(g).connect(musicGain);
      src.start(time);
      src.stop(time + 0.13);
    }

    // 4. Streak Layer 2 (arpeggio intensifies at streak >= 3, doubles octave shimmer at streak >= 7)
    const playArp = streak >= 7 ? true : streak >= 3 ? (step16 % 2 === 0) : (step16 % 4 === 0);
    if (playArp) {
      const arpFreq = zDef.arpNotes[step16 % zDef.arpNotes.length] * (streak >= 7 && step16 % 4 === 3 ? 2.0 : 1.0);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = streak >= 7 ? 'square' : 'triangle';
      osc.frequency.setValueAtTime(arpFreq, time);
      const peak = streak >= 7 ? 0.115 : streak >= 3 ? 0.09 : 0.055;
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(peak, time + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, time + 0.11);
      osc.connect(g).connect(musicGain);
      osc.start(time);
      osc.stop(time + 0.125);
    }
  }

  function update(dt, { zoneIndex, streak, slowMoMix, active = true }) {
    beatPulse = Math.max(0, beatPulse - dt * 3.8);
    if (!ensure()) return beatPulse;
    // Prevent lookahead burst queueing before the browser/headset AudioContext is actively running
    if (ctx.state !== 'running') {
      nextStepTime = ctx.currentTime + 0.05;
      return beatPulse;
    }

    // Soften filter & pause driving beat during calm READY / RUN COMPLETE idle states
    const targetHz = !active
      ? 620
      : slowMoMix > 0.05
        ? (280 + (1 - slowMoMix) * 2800)
        : (9500 + Math.min(3500, streak * 450));
    currentFilterHz += (targetHz - currentFilterHz) * (1 - Math.exp(-7.5 * dt));
    if (musicFilter) {
      musicFilter.frequency.setTargetAtTime(currentFilterHz, ctx.currentTime, 0.03);
    }

    if (!active) {
      nextStepTime = ctx.currentTime + 0.06;
      return beatPulse;
    }

    const bpm = bpmForZone(zoneIndex) * (1.0 - slowMoMix * 0.34);
    const stepDur = 60 / bpm / 4; // 16th-note step duration

    // Recover gracefully if tab paused or AudioContext just resumed
    const now = ctx.currentTime;
    if (nextStepTime < now - 0.35) {
      nextStepTime = now + 0.03;
    }

    let safety = 0;
    while (nextStepTime < now + LOOKAHEAD_SEC && safety < 8) {
      scheduleSynthStep(nextStepTime, stepIndex, zoneIndex, streak);
      nextStepTime += stepDur;
      stepIndex++;
      safety++;
    }

    return beatPulse;
  }

  // ---- Spatialized Sound Effects ----

  function playPalmLaunch(x, y, z, mega = false, orbCount = 1) {
    if (!ensure()) return;
    const now = ctx.currentTime;
    if (!mega && now - lastPopAt < 0.045) return;
    lastPopAt = now;
    placeHolder(palmHolder, x, y, z);

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = mega ? 'sawtooth' : 'triangle';
    const baseF = mega ? 210 : (360 + orbCount * 38);
    osc.frequency.setValueAtTime(baseF * 1.45, now);
    osc.frequency.exponentialRampToValueAtTime(mega ? 68 : 145, now + (mega ? 0.24 : 0.11));

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(mega ? 0.42 : 0.26, now + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, now + (mega ? 0.28 : 0.13));
    osc.connect(g).connect(palmBus);
    osc.start(now);
    osc.stop(now + (mega ? 0.30 : 0.15));

    if (mega) {
      // Resonant neon harmonic shimmer for two-hand Mega-Sphere
      const sub = ctx.createOscillator();
      const sg = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(110, now);
      sub.frequency.exponentialRampToValueAtTime(48, now + 0.32);
      sg.gain.setValueAtTime(0.0001, now);
      sg.gain.linearRampToValueAtTime(0.45, now + 0.008);
      sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
      sub.connect(sg).connect(palmBus);
      sub.start(now);
      sub.stop(now + 0.36);
    }
  }

  function playGlassCrack(x, y, z) {
    if (!ensure()) return;
    const now = ctx.currentTime;
    placeHolder(shatterHolder, x, y, z);

    // Crisp dry glass stress-fracture snap (short high-Q transient)
    if (noiseBuf) {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(5200, now);
      bp.frequency.exponentialRampToValueAtTime(2400, now + 0.065);
      bp.Q.value = 3.2;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.22, now + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
      src.connect(bp).connect(g).connect(shatterBus);
      src.start(now);
      src.stop(now + 0.085);
    }

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(2950, now);
    osc.frequency.exponentialRampToValueAtTime(1650, now + 0.055);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
    osc.connect(g).connect(shatterBus);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  function playFloorTinkle(x, y, z) {
    if (!ensure()) return;
    const now = ctx.currentTime;
    if (now - lastTinkleAt < 0.065) return;
    lastTinkleAt = now;
    placeHolder(shatterHolder, x, y, z);

    // Delicate crystalline glass sliver bounce tinkle on the living-room floor
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    const f = 2600 + Math.random() * 2200;
    osc.frequency.setValueAtTime(f, now);
    osc.frequency.exponentialRampToValueAtTime(f * 0.94, now + 0.055);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.045, now + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
    osc.connect(g).connect(shatterBus);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  function playGlassShatter(x, y, z, heavy = false, sizeScale = 1.0) {
    if (!ensure()) return;
    const now = ctx.currentTime;
    if (!heavy && now - lastShatterAt < 0.038) return;
    lastShatterAt = now;
    placeHolder(shatterHolder, x, y, z);

    // Size-tuned acoustic pitch: larger panes sound deeper & richer, smaller panes higher & crisper
    const pitchFactor = Math.max(0.65, Math.min(1.45, 1.15 - (sizeScale - 0.5) * 0.45));

    // 1. Tactile low-mid glass body thump on larger panes
    const body = ctx.createOscillator();
    const bg = ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime((heavy ? 240 : 340) * pitchFactor, now);
    body.frequency.exponentialRampToValueAtTime(95 * pitchFactor, now + (heavy ? 0.14 : 0.08));
    bg.gain.setValueAtTime(0.0001, now);
    bg.gain.linearRampToValueAtTime(heavy ? 0.22 : 0.12, now + 0.003);
    bg.gain.exponentialRampToValueAtTime(0.0001, now + (heavy ? 0.16 : 0.095));
    body.connect(bg).connect(shatterBus);
    body.start(now);
    body.stop(now + 0.18);

    // 2. Crisp high-frequency glass-burst cascade noise
    if (noiseBuf) {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime((heavy ? 3100 : 4500) * pitchFactor, now);
      bp.frequency.exponentialRampToValueAtTime(1400 * pitchFactor, now + (heavy ? 0.34 : 0.18));
      bp.Q.value = 1.75;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(heavy ? 0.36 : 0.24, now + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, now + (heavy ? 0.36 : 0.19));
      src.connect(bp).connect(g).connect(shatterBus);
      src.start(now);
      src.stop(now + (heavy ? 0.38 : 0.21));
    }

    // 3. Sparkling glass shard resonant partials
    const partials = heavy ? 5 : 3;
    for (let k = 0; k < partials; k++) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const at = now + k * 0.016;
      const f = (1750 + Math.random() * 2500) * pitchFactor;
      osc.frequency.setValueAtTime(f, at);
      osc.frequency.exponentialRampToValueAtTime(f * 0.88, at + 0.13);
      g.gain.setValueAtTime(0.0001, at);
      g.gain.linearRampToValueAtTime(0.11, at + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.14);
      osc.connect(g).connect(shatterBus);
      osc.start(at);
      osc.stop(at + 0.155);
    }
  }

  function playCrystalChime(x, y, z, streak) {
    if (!ensure()) return;
    const now = ctx.currentTime;
    if (now - lastChimeAt < 0.03) return;
    lastChimeAt = now;
    placeHolder(chimeHolder, x, y, z);

    const freq = CRYSTAL_PENTA[Math.min(CRYSTAL_PENTA.length - 1, Math.max(0, streak % CRYSTAL_PENTA.length))];
    // Glass-harp fundamental + sparkling 2nd harmonic
    for (let h = 0; h < 2; h++) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = h === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq * (h === 0 ? 1 : 2.003), now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(h === 0 ? 0.28 : 0.10, now + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, now + (h === 0 ? 0.42 : 0.24));
      osc.connect(g).connect(chimeBus);
      osc.start(now);
      osc.stop(now + 0.45);
    }
  }

  function playSwitchSlam(x, y, z) {
    if (!ensure()) return;
    const now = ctx.currentTime;
    placeHolder(shatterHolder, x, y, z);

    // Bright confirm beep + pneumatic door slide whoosh
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.09);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
    osc.connect(g).connect(shatterBus);
    osc.start(now);
    osc.stop(now + 0.17);

    if (noiseBuf) {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(420, now + 0.03);
      bp.frequency.exponentialRampToValueAtTime(1650, now + 0.28);
      bp.Q.value = 1.4;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, now + 0.03);
      ng.gain.linearRampToValueAtTime(0.22, now + 0.06);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.30);
      src.connect(bp).connect(ng).connect(shatterBus);
      src.start(now + 0.03);
      src.stop(now + 0.32);
    }
  }

  function playKeystoneCollapse(x, y, z) {
    if (!ensure()) return;
    const now = ctx.currentTime;
    placeHolder(chimeHolder, x, y, z);
    // Sparkling cascading pentatonic glass-harp chord
    const notes = [0, 2, 4, 6, 8];
    for (let i = 0; i < notes.length; i++) {
      const at = now + i * 0.055;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(CRYSTAL_PENTA[notes[i]], at);
      g.gain.setValueAtTime(0.0001, at);
      g.gain.linearRampToValueAtTime(0.22, at + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.44);
      osc.connect(g).connect(chimeBus);
      osc.start(at);
      osc.stop(at + 0.46);
    }
  }

  function playSlowMoDrop(x, y, z) {
    if (!ensure()) return;
    const now = ctx.currentTime;
    placeHolder(chimeHolder, x, y, z);
    // Deep cinematic bass-drop + golden shimmer chord
    const sub = ctx.createOscillator();
    const sg = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(160, now);
    sub.frequency.exponentialRampToValueAtTime(36, now + 0.65);
    sg.gain.setValueAtTime(0.0001, now);
    sg.gain.linearRampToValueAtTime(0.42, now + 0.01);
    sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);
    sub.connect(sg).connect(musicGain);
    sub.start(now);
    sub.stop(now + 0.75);

    const chord = [880, 1174.66, 1318.51, 1760];
    for (let i = 0; i < chord.length; i++) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(chord[i], now + i * 0.03);
      g.gain.setValueAtTime(0.0001, now + i * 0.03);
      g.gain.linearRampToValueAtTime(0.14, now + i * 0.03 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);
      osc.connect(g).connect(chimeBus);
      osc.start(now + i * 0.03);
      osc.stop(now + 0.88);
    }
  }

  function playWindowSoftThud(x, y, z) {
    if (!ensure()) return;
    const now = ctx.currentTime;
    placeHolder(shatterHolder, x, y, z);
    // Forgiving soft bass thud + gentle sparkle pop (never harsh or punishing)
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(112, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.22);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.30, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
    osc.connect(g).connect(shatterBus);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  function playGiantGateBreak(x, y, z) {
    if (!ensure()) return;
    const now = ctx.currentTime;
    placeHolder(shatterHolder, x, y, z);

    // Monumental sub-bass boom + sparkling cathedral glass shower
    const sub = ctx.createOscillator();
    const sg = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(140, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.85);
    sg.gain.setValueAtTime(0.0001, now);
    sg.gain.linearRampToValueAtTime(0.50, now + 0.01);
    sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.92);
    sub.connect(sg).connect(musicGain);
    sub.start(now);
    sub.stop(now + 0.95);

    playGlassShatter(x, y, z, true);
    playKeystoneCollapse(x, y, z);
  }

  function playPortalBreach(x, y, z) {
    if (!ensure() || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    placeHolder(chimeHolder, x, y, z);

    // Warm resonant glass-membrane pop as a cube emerges across z=0 into room space
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(310, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.14);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    osc.connect(g).connect(chimeBus);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  function playCubeDissolve(x, y, z) {
    if (!ensure() || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    placeHolder(chimeHolder, x, y, z);

    // Soft airy bell whisper on harmless 3.5s room expiry (never punishing)
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1480, now);
    osc.frequency.exponentialRampToValueAtTime(1120, now + 0.16);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.065, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    osc.connect(g).connect(chimeBus);
    osc.start(now);
    osc.stop(now + 0.20);
  }

  function playStreakTierUp(x, y, z, orbCount = 3) {
    if (!ensure() || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    placeHolder(chimeHolder, x, y, z);

    // Electric ascending glass-harp triad when unlocking 3-orb fan or 5-orb starburst
    const notes = orbCount >= 5 ? [783.99, 1046.5, 1318.51, 1567.98] : [523.25, 659.25, 1046.5];
    for (let i = 0; i < notes.length; i++) {
      const at = now + i * 0.042;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(notes[i], at);
      g.gain.setValueAtTime(0.0001, at);
      g.gain.linearRampToValueAtTime(0.16, at + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.34);
      osc.connect(g).connect(chimeBus);
      osc.start(at);
      osc.stop(at + 0.36);
    }
  }

  function playNewRecordFanfare(x, y, z) {
    if (!ensure() || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    placeHolder(chimeHolder, x, y, z);

    // Bright ascending golden glass-harp fanfare chord when passing your personal best
    const notes = [659.25, 880.0, 1046.5, 1318.51, 1760.0];
    for (let i = 0; i < notes.length; i++) {
      const at = now + i * 0.055;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = i === notes.length - 1 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(notes[i], at);
      g.gain.setValueAtTime(0.0001, at);
      g.gain.linearRampToValueAtTime(0.18, at + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.58);
      osc.connect(g).connect(chimeBus);
      osc.start(at);
      osc.stop(at + 0.62);
    }
  }

  function playRunStart(x, y, z) {
    if (!ensure()) return;
    const now = ctx.currentTime;
    placeHolder(chimeHolder, x, y, z);

    // Bright welcoming crystalline bloom when smashing the Start / Play Again Prism
    const notes = [523.25, 659.25, 783.99, 1046.5];
    for (let i = 0; i < notes.length; i++) {
      const at = now + i * 0.045;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = i === notes.length - 1 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(notes[i], at);
      g.gain.setValueAtTime(0.0001, at);
      g.gain.linearRampToValueAtTime(0.18, at + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.48);
      osc.connect(g).connect(chimeBus);
      osc.start(at);
      osc.stop(at + 0.52);
    }
  }

  function playRunComplete(x, y, z) {
    if (!ensure() || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    placeHolder(chimeHolder, x, y, z);

    // Warm, gentle descending glass chord on Run Complete (never harsh or scary!)
    const notes = [783.99, 659.25, 523.25, 392.0];
    for (let i = 0; i < notes.length; i++) {
      const at = now + i * 0.085;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(notes[i], at);
      g.gain.setValueAtTime(0.0001, at);
      g.gain.linearRampToValueAtTime(0.16, at + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.65);
      osc.connect(g).connect(chimeBus);
      osc.start(at);
      osc.stop(at + 0.70);
    }
  }

  let hum, level;
  function charge(power) {
    if (!hum && power && ensure()) {
      hum = ctx.createOscillator();
      level = ctx.createGain();
      level.gain.value = 0;
      hum.type = 'triangle';
      hum.connect(level).connect(compressor);
      hum.start();
    }
    if (!hum) return;
    hum.frequency.setTargetAtTime(86 + 216*power,ctx.currentTime,.04);
    level.gain.setTargetAtTime(power*.055,ctx.currentTime,.025);
  }

  function dispose() {
    if (hum) { hum.stop(); hum.disconnect(); level.disconnect(); }
    disposed = true;
    try {
      if (palmPA) { palmPA.disconnect(); palmPA.removeFromParent(); }
      if (shatterPA) { shatterPA.disconnect(); shatterPA.removeFromParent(); }
      if (chimePA) { chimePA.disconnect(); chimePA.removeFromParent(); }
      if (palmHolder) palmHolder.removeFromParent();
      if (shatterHolder) shatterHolder.removeFromParent();
      if (chimeHolder) chimeHolder.removeFromParent();
      if (musicGain) musicGain.disconnect();
      if (musicFilter) musicFilter.disconnect();
      if (compressor) compressor.disconnect();
      if (palmBus) palmBus.disconnect();
      if (shatterBus) shatterBus.disconnect();
      if (chimeBus) chimeBus.disconnect();
      if (ownsCtx && ctx && ctx.state !== 'closed') ctx.close();
    } catch { /* safe teardown */ }
    ctx = null;
    compressor = null;
    musicFilter = null;
    musicGain = null;
    palmBus = null;
    shatterBus = null;
    chimeBus = null;
    palmHolder = null;
    shatterHolder = null;
    chimeHolder = null;
    palmPA = null;
    shatterPA = null;
    chimePA = null;
    noiseBuf = null;
  }

  return {
    update,
    setSpace(matrix) { space = matrix; },
    charge, playPalmLaunch,
    playGlassCrack,
    playFloorTinkle,
    playGlassShatter,
    playCrystalChime,
    playSwitchSlam,
    playKeystoneCollapse,
    playSlowMoDrop,
    playWindowSoftThud,
    playGiantGateBreak,
    playPortalBreach,
    playCubeDissolve,
    playStreakTierUp,
    playNewRecordFanfare,
    playRunStart,
    playRunComplete,
    dispose,
  };
}
