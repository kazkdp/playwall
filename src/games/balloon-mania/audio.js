// Balloon Mania — Dual-bus procedural Web Audio engine:
//   Bus 1 (Master Stereo + Compressor): Nonstop 118 BPM carnival-electro groove
//         + tight 75 Hz (40 ms decay) phantom-haptic sub-thump on every pop.
//   Bus 2 (3D Spatial Panner Pool): Soft latex boops, 6 ms 2.8 kHz rubber-snap
//         pops, aerodynamic silk ribbon whooshes, climbing pentatonic harp/chime
//         arpeggios (blooming into warm harmonic swells at 5+), pneumatic floor
//         pit THWUMP! blasts, wall hiss, Boom detonations, and valve-slam fanfare.
// Zero external audio files. Never starts audio inside create(); starts on first update().

const PENTATONIC_HZ = [
  523.25, // C5
  587.33, // D5
  659.25, // E5
  783.99, // G5
  880.00, // A5
  1046.50, // C6
  1174.66, // D6
  1318.51, // E6
  1567.98, // G6
  1760.00, // A6
  2093.00, // C7
];

// 16-step carnival-electro groove patterns (118 BPM)
const BASS_SEQ = [130.81, 0, 0, 130.81, 146.83, 0, 164.81, 0, 196.00, 0, 164.81, 0, 146.83, 0, 130.81, 110.00];
const MARIMBA_SEQ = [523.25, 0, 659.25, 587.33, 0, 783.99, 659.25, 0, 880.00, 0, 783.99, 659.25, 587.33, 0, 659.25, 0];

export function createAudioEngine(listener) {
  let ctx = listener?.context || null;
  let ownsCtx = false;
  let ready = false;
  let disposed = false;

  let masterIn = null;
  let comp = null;
  let masterGain = null;
  let musicGain = null;
  let musicFilter = null;
  let noiseBuf = null;
  let panners = [];
  let panIdx = 0;

  // Lookahead groove scheduler state
  const BPM = 118;
  const STEP_S = 60 / BPM / 4; // 16th note
  let nextStepTime = 0;
  let stepIdx = 0;
  let intensity = 0.2; // 0..1 smoothly escalates Beats 1 -> 2 -> 3
  let hissCd = 0;
  let whooshCd = 0;

  function ensureInit() {
    if (ready || disposed) return ready;
    try {
      if (!ctx) {
        const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!AC) return false;
        ctx = new AC();
        ownsCtx = true;
      }
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      masterIn = ctx.createGain();
      masterIn.gain.value = 1.0;

      comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -10;
      comp.knee.value = 12;
      comp.ratio.value = 4.5;
      comp.attack.value = 0.003;
      comp.release.value = 0.09;

      masterGain = ctx.createGain();
      masterGain.gain.value = 0.78;

      musicGain = ctx.createGain();
      musicGain.gain.value = 0.24;

      musicFilter = ctx.createBiquadFilter();
      musicFilter.type = 'lowpass';
      musicFilter.frequency.value = 18000;
      musicFilter.Q.value = 1.1;

      musicGain.connect(musicFilter);
      musicFilter.connect(masterIn);
      masterIn.connect(comp);
      comp.connect(masterGain);
      masterGain.connect(ctx.destination);

      // Pre-build 0.6 s white noise buffer once (zero runtime allocation)
      const len = Math.floor(ctx.sampleRate * 0.6);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

      // Pre-allocate 8 spatial 3D HRTF panners
      panners = [];
      for (let i = 0; i < 8; i++) {
        const p = ctx.createPanner();
        p.panningModel = 'HRTF';
        p.distanceModel = 'inverse';
        p.refDistance = 0.65;
        p.maxDistance = 12;
        p.rolloffFactor = 1.05;
        p.connect(masterIn);
        panners.push(p);
      }

      nextStepTime = ctx.currentTime + 0.06;
      ready = true;
      return true;
    } catch {
      return false;
    }
  }

  function nextPanner(worldPos) {
    const p = panners[panIdx];
    panIdx = (panIdx + 1) % panners.length;
    if (worldPos) {
      const t = ctx.currentTime;
      if (p.positionX) {
        p.positionX.setValueAtTime(worldPos.x, t);
        p.positionY.setValueAtTime(worldPos.y, t);
        p.positionZ.setValueAtTime(worldPos.z, t);
      } else if (p.setPosition) {
        p.setPosition(worldPos.x, worldPos.y, worldPos.z);
      }
    }
    return p;
  }

  // ---- Nonstop 118 BPM Carnival-Electro Groove Scheduler ----
  function scheduleStep(time, step, energy) {
    // 1. Bouncy toy-factory sub kick on beats 0, 4, 8, 12 (plus syncopated 14 at high energy)
    if (step % 4 === 0 || (energy > 0.65 && step === 14)) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(118, time);
      osc.frequency.exponentialRampToValueAtTime(44, time + 0.085);
      g.gain.setValueAtTime(0.42 + energy * 0.16, time);
      g.gain.exponentialRampToValueAtTime(0.001, time + 0.13);
      osc.connect(g);
      g.connect(musicGain);
      osc.start(time);
      osc.stop(time + 0.14);
    }

    // 2. Crisp off-beat carnival shaker / hi-hat (scales smoothly with intensity)
    if ((step % 2 === 1 && energy > 0.15) || (step % 4 === 2 && energy > 0.45)) {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = step % 4 === 2 ? 7800 : 5400;
      const g = ctx.createGain();
      const amp = (step % 4 === 2 ? 0.12 : 0.06) * (0.4 + energy * 0.6);
      g.gain.setValueAtTime(amp, time);
      g.gain.exponentialRampToValueAtTime(0.001, time + 0.04);
      src.connect(hp);
      hp.connect(g);
      g.connect(musicGain);
      src.start(time, Math.random() * 0.2, 0.045);
    }

    // 3. Warm wooden marimba arpeggio (always upbeat & playful)
    const mHz = MARIMBA_SEQ[step];
    if (mHz > 0) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(mHz, time);
      g.gain.setValueAtTime(0.14 + energy * 0.08, time);
      g.gain.exponentialRampToValueAtTime(0.001, time + 0.12);
      osc.connect(g);
      g.connect(musicGain);
      osc.start(time);
      osc.stop(time + 0.13);
    }

    // 4. Funky rubber synth bassline (enters Beat 2+, pumps harder in Beat 3)
    const bHz = BASS_SEQ[step];
    if (bHz > 0 && energy > 0.30) {
      const osc = ctx.createOscillator();
      const flt = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(bHz, time);
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(580 + energy * 680, time);
      flt.frequency.exponentialRampToValueAtTime(210, time + 0.12);
      g.gain.setValueAtTime(0.16 * Math.min(1, (energy - 0.22) * 1.6), time);
      g.gain.exponentialRampToValueAtTime(0.001, time + 0.14);
      osc.connect(flt);
      flt.connect(g);
      g.connect(musicGain);
      osc.start(time);
      osc.stop(time + 0.15);
    }

    // 5. Shimmering carnival bell stab on beat 0 & 8 during Beat 3 flood!
    if (energy > 0.72 && (step === 0 || step === 8)) {
      const notes = step === 0 ? [523.25, 659.25, 783.99] : [587.33, 739.99, 880.00];
      for (const n of notes) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(n * 2, time);
        g.gain.setValueAtTime(0.045, time);
        g.gain.exponentialRampToValueAtTime(0.001, time + 0.24);
        osc.connect(g);
        g.connect(musicGain);
        osc.start(time);
        osc.stop(time + 0.25);
      }
    }
  }

  return {
    update(dt, targetIntensity = 0.25, slowMoActive = false) {
      if (disposed) return;
      if (!ready && !ensureInit()) return;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
        return;
      }
      intensity += (targetIntensity - intensity) * Math.min(1, dt * 3.0);
      if (hissCd > 0) hissCd -= dt;
      if (whooshCd > 0) whooshCd -= dt;

      // Smooth dreamy low-pass filter sweep during Frost Slow-Mo bullet time!
      if (musicFilter) {
        const targetCutoff = slowMoActive ? 780 : 18000;
        const cur = musicFilter.frequency.value;
        musicFilter.frequency.setTargetAtTime(targetCutoff, ctx.currentTime, slowMoActive ? 0.08 : 0.14);
        if (Math.abs(cur - targetCutoff) < 2) musicFilter.frequency.value = targetCutoff;
      }

      const lookahead = ctx.currentTime + 0.10;
      if (nextStepTime < ctx.currentTime - 0.25) {
        nextStepTime = ctx.currentTime + 0.04;
      }
      const stepDur = slowMoActive ? STEP_S * 1.45 : STEP_S;
      while (nextStepTime < lookahead) {
        scheduleStep(nextStepTime, stepIdx, intensity);
        nextStepTime += stepDur;
        stepIdx = (stepIdx + 1) % 16;
      }
    },

    // State 1 (Slow Open Palm): gentle rubbery boop / soft latex squeak
    boop(worldPos) {
      if (!ensureInit() || ctx.state !== 'running') return;
      const t = ctx.currentTime;
      const dest = nextPanner(worldPos);
      // Soft rubbery bounce pitch rise
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const base = 245 + Math.random() * 65;
      osc.frequency.setValueAtTime(base, t);
      osc.frequency.exponentialRampToValueAtTime(base * 1.55, t + 0.055);
      osc.frequency.exponentialRampToValueAtTime(base * 1.12, t + 0.095);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.18, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.10);
      osc.connect(g);
      g.connect(dest);
      osc.start(t);
      osc.stop(t + 0.11);

      // Tiny subtle latex friction chirp
      const sq = ctx.createOscillator();
      const sg = ctx.createGain();
      sq.type = 'triangle';
      sq.frequency.setValueAtTime(1250 + Math.random() * 260, t);
      sq.frequency.exponentialRampToValueAtTime(1680, t + 0.032);
      sg.gain.setValueAtTime(0.045, t);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
      sq.connect(sg);
      sg.connect(dest);
      sq.start(t);
      sq.stop(t + 0.04);
    },

    // State 2 (Direct Poke / Quick Slap): Layered phantom-haptic percussive pop!
    //   - Spatial 6 ms rubber-snap noise transient at ~2.8 kHz + cavity drop
    //   - Master-bus tight 75 Hz sub-thump (40 ms decay) so the pop is FELT
    pop(worldPos, isChain = false) {
      if (!ensureInit() || ctx.state !== 'running') return;
      const t = ctx.currentTime;
      const dest = nextPanner(worldPos);

      // 1. Ultra-tight 6 ms rubber-snap transient at ~2.8 kHz
      const snap = ctx.createBufferSource();
      snap.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2800 + (Math.random() - 0.5) * 320, t);
      bp.Q.value = 1.5;
      const snapG = ctx.createGain();
      snapG.gain.setValueAtTime(isChain ? 0.72 : 0.95, t);
      snapG.gain.exponentialRampToValueAtTime(0.001, t + 0.010); // crisp 6-10 ms snap
      snap.connect(bp);
      bp.connect(snapG);
      snapG.connect(dest);
      snap.start(t, Math.random() * 0.25, 0.014);

      // 2. Localized air-cavity pressure drop
      const cav = ctx.createOscillator();
      const cavG = ctx.createGain();
      cav.type = 'triangle';
      cav.frequency.setValueAtTime(560 + Math.random() * 140, t);
      cav.frequency.exponentialRampToValueAtTime(135, t + 0.034);
      cavG.gain.setValueAtTime(isChain ? 0.34 : 0.48, t);
      cavG.gain.exponentialRampToValueAtTime(0.001, t + 0.038);
      cav.connect(cavG);
      cavG.connect(dest);
      cav.start(t);
      cav.stop(t + 0.042);

      // 3. Master-bus clean 75 Hz sub-thump (40 ms decay) -> felt physical punch
      const sub = ctx.createOscillator();
      const subG = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(84, t);
      sub.frequency.exponentialRampToValueAtTime(58, t + 0.042);
      subG.gain.setValueAtTime(isChain ? 0.28 : 0.44, t);
      subG.gain.exponentialRampToValueAtTime(0.001, t + 0.044);
      sub.connect(subG);
      subG.connect(masterIn);
      sub.start(t);
      sub.stop(t + 0.048);
    },

    // State 3 (Fast Whip / Silk Ribbon): silky aerodynamic shhhwiiip whoosh
    ribbonWhoosh(worldPos, speed = 2.0) {
      if (!ensureInit() || ctx.state !== 'running' || whooshCd > 0) return;
      whooshCd = 0.14;
      const t = ctx.currentTime;
      const dest = nextPanner(worldPos);
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 2.6;
      const peakF = Math.min(3400, 1450 + speed * 420);
      bp.frequency.setValueAtTime(620, t);
      bp.frequency.exponentialRampToValueAtTime(peakF, t + 0.065);
      bp.frequency.exponentialRampToValueAtTime(780, t + 0.18);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.28, t + 0.045);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
      src.connect(bp);
      bp.connect(g);
      g.connect(dest);
      src.start(t, Math.random() * 0.2, 0.21);
    },

    // State 3 (Silk Ribbon Cleave): Crystalline rising pentatonic harp/chime arpeggio
    // Completely replaces blunt rubber pop; blooms into warm harmonic swell on 5+ multi-slices!
    ribbonChime(worldPos, strokeIndex = 0) {
      if (!ensureInit() || ctx.state !== 'running') return;
      const t = ctx.currentTime;
      const dest = nextPanner(worldPos);
      const idx = Math.min(PENTATONIC_HZ.length - 1, Math.max(0, strokeIndex));
      const hz = PENTATONIC_HZ[idx];

      // Crystalline harp fundamental + shimmering 2x harmonic overtone
      const osc = ctx.createOscillator();
      const harm = ctx.createOscillator();
      const g = ctx.createGain();
      const hg = ctx.createGain();
      osc.type = 'sine';
      harm.type = 'triangle';
      osc.frequency.setValueAtTime(hz, t);
      harm.frequency.setValueAtTime(hz * 2.0, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.32, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      hg.gain.setValueAtTime(0.11, t);
      hg.gain.exponentialRampToValueAtTime(0.001, t + 0.14);

      osc.connect(g);
      harm.connect(hg);
      g.connect(dest);
      hg.connect(dest);
      osc.start(t);
      harm.start(t);
      osc.stop(t + 0.36);
      harm.stop(t + 0.16);

      // Tiny silky air slice shimmer
      const air = ctx.createBufferSource();
      air.buffer = noiseBuf;
      const hp = ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(3800 + idx * 240, t);
      hp.Q.value = 3.2;
      const ag = ctx.createGain();
      ag.gain.setValueAtTime(0.12, t);
      ag.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
      air.connect(hp);
      hp.connect(ag);
      ag.connect(dest);
      air.start(t, Math.random() * 0.25, 0.055);

      // Warm harmonic Maj9 chord swell on 5+ multi-slice streaks!
      if (strokeIndex >= 4) {
        const chord = [523.25, 659.25, 783.99, 987.77, 1174.66];
        for (const n of chord) {
          const pad = ctx.createOscillator();
          const pg = ctx.createGain();
          pad.type = 'sine';
          pad.frequency.setValueAtTime(n, t);
          pg.gain.setValueAtTime(0.001, t);
          pg.gain.linearRampToValueAtTime(0.07, t + 0.045);
          pg.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
          pad.connect(pg);
          pg.connect(masterIn);
          pad.start(t);
          pad.stop(t + 0.58);
        }
      }
    },

    // Giant Boom Balloon detonation: deep living-room shock drop + golden chime burst
    boomDetonate(worldPos) {
      if (!ensureInit() || ctx.state !== 'running') return;
      const t = ctx.currentTime;
      const dest = nextPanner(worldPos);

      // Deep cinematic chest-felt sub drop on master bus
      const sub = ctx.createOscillator();
      const subG = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(115, t);
      sub.frequency.exponentialRampToValueAtTime(36, t + 0.24);
      subG.gain.setValueAtTime(0.75, t);
      subG.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      sub.connect(subG);
      subG.connect(masterIn);
      sub.start(t);
      sub.stop(t + 0.30);

      // Spatialized low-pass shockwave burst
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2400, t);
      lp.frequency.exponentialRampToValueAtTime(240, t + 0.24);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.68, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      src.connect(lp);
      lp.connect(ng);
      ng.connect(dest);
      src.start(t, 0, 0.28);

      // Golden brass power chord accent
      for (const hz of [523.25, 783.99, 1046.5]) {
        const o = ctx.createOscillator();
        const og = ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(hz, t);
        og.gain.setValueAtTime(0.10, t);
        og.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
        o.connect(og);
        og.connect(masterIn);
        o.start(t);
        o.stop(t + 0.38);
      }
    },

    // Wall chamber pressurized hiss (Beat 1 crack & Beat 3 redline)
    wallHiss(worldPos, amp = 0.22) {
      if (!ensureInit() || ctx.state !== 'running' || hissCd > 0) return;
      hissCd = 0.28;
      const t = ctx.currentTime;
      const dest = nextPanner(worldPos);
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(3400, t);
      bp.frequency.exponentialRampToValueAtTime(5200, t + 0.22);
      bp.Q.value = 1.8;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(amp, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      src.connect(bp);
      bp.connect(g);
      g.connect(dest);
      src.start(t, 0, 0.36);
    },

    // Subterranean floor pit telegraphing pneumatic rattle
    pitTelegraph(worldPos) {
      if (!ensureInit() || ctx.state !== 'running') return;
      const t = ctx.currentTime;
      const dest = nextPanner(worldPos);
      for (let i = 0; i < 4; i++) {
        const dt = i * 0.075;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(160 + i * 38, t + dt);
        osc.frequency.exponentialRampToValueAtTime(92, t + dt + 0.045);
        g.gain.setValueAtTime(0.11, t + dt);
        g.gain.exponentialRampToValueAtTime(0.001, t + dt + 0.05);
        osc.connect(g);
        g.connect(dest);
        osc.start(t + dt);
        osc.stop(t + dt + 0.055);
      }
    },

    // Subterranean floor pit THWUMP! pneumatic air cannon blast
    pitLaunch(worldPos) {
      if (!ensureInit() || ctx.state !== 'running') return;
      const t = ctx.currentTime;
      const dest = nextPanner(worldPos);

      // Deep pneumatic THWUMP!
      const thump = ctx.createOscillator();
      const tg = ctx.createGain();
      thump.type = 'sine';
      thump.frequency.setValueAtTime(155, t);
      thump.frequency.exponentialRampToValueAtTime(48, t + 0.14);
      tg.gain.setValueAtTime(0.58, t);
      tg.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
      thump.connect(tg);
      tg.connect(masterIn);
      thump.start(t);
      thump.stop(t + 0.19);

      // Upward rushing air cannon whoosh from the floor pit
      const air = ctx.createBufferSource();
      air.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(340, t);
      bp.frequency.exponentialRampToValueAtTime(1450, t + 0.18);
      bp.Q.value = 1.2;
      const ag = ctx.createGain();
      ag.gain.setValueAtTime(0.42, t);
      ag.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      air.connect(bp);
      bp.connect(ag);
      ag.connect(dest);
      air.start(t, 0, 0.26);
    },

    // Celebratory heavy brass valve slam + joyful harmonic fanfare on wave clear
    valveSlam(worldPos) {
      if (!ensureInit() || ctx.state !== 'running') return;
      const t = ctx.currentTime;
      const dest = nextPanner(worldPos);

      // Heavy mechanical brass slam
      const slam = ctx.createOscillator();
      const sg = ctx.createGain();
      slam.type = 'triangle';
      slam.frequency.setValueAtTime(185, t);
      slam.frequency.exponentialRampToValueAtTime(42, t + 0.14);
      sg.gain.setValueAtTime(0.52, t);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      slam.connect(sg);
      sg.connect(dest);
      slam.start(t);
      slam.stop(t + 0.18);

      // Celebratory ascending carnival fanfare arpeggio
      const fanfare = [523.25, 659.25, 783.99, 1046.50, 1318.51];
      for (let i = 0; i < fanfare.length; i++) {
        const dt = 0.06 + i * 0.065;
        const o = ctx.createOscillator();
        const og = ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(fanfare[i], t + dt);
        og.gain.setValueAtTime(0.001, t + dt);
        og.gain.linearRampToValueAtTime(0.18, t + dt + 0.012);
        og.gain.exponentialRampToValueAtTime(0.001, t + dt + 0.42);
        o.connect(og);
        og.connect(masterIn);
        o.start(t + dt);
        o.stop(t + dt + 0.44);
      }
    },

    // Slow-Mo Frost Balloon cleave: crystalline ice chime shimmer + silky time-warp glide
    frostTrigger(worldPos) {
      if (!ensureInit() || ctx.state !== 'running') return;
      const t = ctx.currentTime;
      const dest = nextPanner(worldPos);
      // Silky downward time-stretch sub glide
      const sub = ctx.createOscillator();
      const sg = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(220, t);
      sub.frequency.exponentialRampToValueAtTime(52, t + 0.36);
      sg.gain.setValueAtTime(0.36, t);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.40);
      sub.connect(sg);
      sg.connect(masterIn);
      sub.start(t);
      sub.stop(t + 0.42);

      // Sparkling icy crystalline chime arpeggio
      const ice = [1046.5, 1318.5, 1568.0, 2093.0, 2637.0];
      for (let i = 0; i < ice.length; i++) {
        const dt = i * 0.032;
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(ice[i], t + dt);
        g.gain.setValueAtTime(0.16, t + dt);
        g.gain.exponentialRampToValueAtTime(0.001, t + dt + 0.42);
        o.connect(g);
        g.connect(dest);
        o.start(t + dt);
        o.stop(t + dt + 0.44);
      }
    },

    // Escalating 5-hit Golden Pinata Boss bell + rubber punch
    pinataHit(worldPos, hitNum = 1, maxHp = 5) {
      if (!ensureInit() || ctx.state !== 'running') return;
      const t = ctx.currentTime;
      const dest = nextPanner(worldPos);
      const scale = [523.25, 659.25, 783.99, 987.77, 1318.51];
      const hz = scale[Math.min(scale.length - 1, Math.max(0, hitNum - 1))];
      // Punchy rubber body thump
      const sub = ctx.createOscillator();
      const sg = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(115 + hitNum * 12, t);
      sub.frequency.exponentialRampToValueAtTime(58, t + 0.06);
      sg.gain.setValueAtTime(0.42, t);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      sub.connect(sg);
      sg.connect(masterIn);
      sub.start(t);
      sub.stop(t + 0.08);
      // Gilded carnival bell overtone climbing with each hit (1..maxHp)
      for (const mul of [1, 1.5, 2.0]) {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = mul === 1 ? 'triangle' : 'sine';
        o.frequency.setValueAtTime(hz * mul, t);
        g.gain.setValueAtTime((0.20 / mul) * (0.75 + 0.25 * (hitNum / maxHp)), t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
        o.connect(g);
        g.connect(dest);
        o.start(t);
        o.stop(t + 0.30);
      }
    },

    // Golden Pinata Boss 5th-hit mega explosion + celebratory golden chord
    pinataBreak(worldPos) {
      this.boomDetonate(worldPos);
      this.valveSlam(worldPos);
    },

    // Physically slappable red-enamel brass wall button: chunky mechanical clank + steam vent!
    buttonSlap(worldPos) {
      if (!ensureInit() || ctx.state !== 'running') return;
      const t = ctx.currentTime;
      const dest = nextPanner(worldPos);
      const clank = ctx.createOscillator();
      const cg = ctx.createGain();
      clank.type = 'square';
      clank.frequency.setValueAtTime(320, t);
      clank.frequency.exponentialRampToValueAtTime(72, t + 0.075);
      cg.gain.setValueAtTime(0.32, t);
      cg.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
      clank.connect(cg);
      cg.connect(dest);
      clank.start(t);
      clank.stop(t + 0.09);

      const hiss = ctx.createBufferSource();
      hiss.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2800, t);
      bp.frequency.exponentialRampToValueAtTime(4800, t + 0.18);
      bp.Q.value = 1.6;
      const hg = ctx.createGain();
      hg.gain.setValueAtTime(0.30, t + 0.02);
      hg.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      hiss.connect(bp);
      bp.connect(hg);
      hg.connect(dest);
      hiss.start(t + 0.02, 0, 0.25);
    },

    // Open-Palm Boom Balloon bowling fling swoosh!
    bowlingLaunch(worldPos) {
      if (!ensureInit() || ctx.state !== 'running') return;
      const t = ctx.currentTime;
      const dest = nextPanner(worldPos);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(170, t);
      osc.frequency.exponentialRampToValueAtTime(420, t + 0.11);
      g.gain.setValueAtTime(0.28, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      osc.connect(g);
      g.connect(dest);
      osc.start(t);
      osc.stop(t + 0.14);
    },

    // Two-Hand Clap Smash: crisp double-palm acoustic CRACK + chest-felt radial sub-BOOM!
    clapSmash(worldPos) {
      if (!ensureInit() || ctx.state !== 'running') return;
      const t = ctx.currentTime;
      const dest = nextPanner(worldPos);

      // Double-slap transient crack (2 layered micro-bursts 12 ms apart like a real thunderclap)
      for (let k = 0; k < 2; k++) {
        const dt = k * 0.012;
        const src = ctx.createBufferSource();
        src.buffer = noiseBuf;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(k === 0 ? 1950 : 3350, t + dt);
        bp.Q.value = 1.4;
        const g = ctx.createGain();
        g.gain.setValueAtTime(k === 0 ? 0.92 : 0.78, t + dt);
        g.gain.exponentialRampToValueAtTime(0.001, t + dt + 0.026);
        src.connect(bp);
        bp.connect(g);
        g.connect(dest);
        src.start(t + dt, Math.random() * 0.2, 0.032);
      }

      // Deep 62 Hz chest-felt shockwave sub-boom on master bus
      const sub = ctx.createOscillator();
      const sg = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(132, t);
      sub.frequency.exponentialRampToValueAtTime(48, t + 0.15);
      sg.gain.setValueAtTime(0.68, t);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      sub.connect(sg);
      sg.connect(masterIn);
      sub.start(t);
      sub.stop(t + 0.20);

      // Bright celebratory spark chord ping
      for (const hz of [523.25, 783.99, 1318.51]) {
        const o = ctx.createOscillator();
        const og = ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(hz, t + 0.01);
        og.gain.setValueAtTime(0.11, t + 0.01);
        og.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
        o.connect(og);
        og.connect(masterIn);
        o.start(t + 0.01);
        o.stop(t + 0.28);
      }
    },

    // Theatrical carnival brass fanfare horn on Golden Pinata Boss arrival!
    pinataEntrance(worldPos) {
      if (!ensureInit() || ctx.state !== 'running') return;
      const t = ctx.currentTime;
      const dest = nextPanner(worldPos);
      const phrase = [
        { dt: 0.00, dur: 0.13, notes: [261.63, 392.00] },         // C4 + G4 pickup
        { dt: 0.14, dur: 0.13, notes: [329.63, 523.25] },         // E4 + C5 step
        { dt: 0.28, dur: 0.46, notes: [392.00, 523.25, 659.25] }, // G4 + C5 + E5 heroic carnival blast!
      ];
      for (const step of phrase) {
        for (const hz of step.notes) {
          const osc = ctx.createOscillator();
          const flt = ctx.createBiquadFilter();
          const g = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(hz, t + step.dt);
          flt.type = 'lowpass';
          flt.frequency.setValueAtTime(620, t + step.dt);
          flt.frequency.exponentialRampToValueAtTime(2400, t + step.dt + 0.045);
          flt.frequency.exponentialRampToValueAtTime(1150, t + step.dt + step.dur);
          flt.Q.value = 2.2;
          g.gain.setValueAtTime(0.001, t + step.dt);
          g.gain.linearRampToValueAtTime(0.11, t + step.dt + 0.018);
          g.gain.exponentialRampToValueAtTime(0.001, t + step.dt + step.dur);
          osc.connect(flt);
          flt.connect(g);
          g.connect(dest);
          osc.start(t + step.dt);
          osc.stop(t + step.dt + step.dur + 0.03);
        }
      }
    },

    dispose() {
      disposed = true;
      ready = false;
      try {
        for (const p of panners) p.disconnect();
        panners = [];
        musicGain?.disconnect();
        musicFilter?.disconnect();
        masterIn?.disconnect();
        comp?.disconnect();
        masterGain?.disconnect();
        if (ownsCtx && ctx && ctx.state !== 'closed') {
          ctx.close().catch(() => {});
        }
      } catch {
        // Ignore teardown errors on already-closed context
      }
    },
  };
}
