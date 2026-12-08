// Floor is Lava sounds, all synthesised with Web Audio (no audio files).
// Everything runs through this game's own bus: a DynamicsCompressor into the
// wall's shared context (kit.audioOut), so loud moments stay punchy without
// clipping. Each world has its own bed (a filtered-noise texture, a drone,
// sometimes a slow swell), its own little sparkle sounds, its own musical
// scale for the gem sockets (each gem rings the next note up) and its own
// cartoon fall-in sound: SIZZLE-BOING (lava), SPLASH-BLOOP (ocean),
// WARP-WHOOSH (space), SQUELCH-BOING (slime), CRACK-SPLASH (ice).
// No buzzers: a cracking stone only ticks softly in its last two seconds.
// dispose() stops and disconnects everything this game started (the wall's
// shared context stays open).
import { audioOut, PENTA } from '../kit.js';

export function createLavaAudio(worlds) {
  const out = audioOut();
  const nop = () => {};
  if (!out) return new Proxy({}, { get: () => nop });
  const { ctx, master, noise } = out;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -18; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
  const bus = ctx.createGain(); bus.gain.value = 1.1;
  bus.connect(comp).connect(master);
  const live = new Set();
  const track = n => { live.add(n); n.onended = () => { live.delete(n); try { n.disconnect(); } catch { /* gone */ } }; return n; };
  const resume = () => { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); };
  const env = (g, t, a, d, peak) => {
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); return t + a + d + 0.03;
  };
  function tone({ f, f2, type = 'sine', at = 0, a = 0.005, d = 0.25, peak = 0.12 }) {
    const t = ctx.currentTime + at, o = track(ctx.createOscillator()), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + a + d);
    o.connect(g).connect(bus); o.start(t); o.stop(env(g, t, a, d, peak));
  }
  function hiss({ f, f2, q = 1, type = 'bandpass', at = 0, a = 0.005, d = 0.2, peak = 0.1 }) {
    const t = ctx.currentTime + at, s = track(ctx.createBufferSource()), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise; s.loop = true; fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t);
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + a + d);
    s.connect(fl).connect(g).connect(bus); s.start(t, Math.random() * 0.5); s.stop(env(g, t, a, d, peak));
  }
  const bell = (f, at = 0, peak = 0.1) => { tone({ f, at, d: 0.5, peak }); tone({ f: f * 2.01, at, d: 0.25, peak: peak * 0.35 }); tone({ f: f * 4, at, d: 0.06, peak: peak * 0.25 }); };

  // the bed: filtered noise + one or two drones, crossfaded on a world shift
  const bed = ctx.createBufferSource(); bed.buffer = noise; bed.loop = true;
  const bedF = ctx.createBiquadFilter(); const bedG = ctx.createGain(); bedG.gain.value = 0;
  bed.connect(bedF).connect(bedG).connect(bus);
  const hum = ctx.createOscillator(); hum.type = 'sine';
  const hum2 = ctx.createOscillator(); hum2.type = 'sine';
  const humG = ctx.createGain(), hum2G = ctx.createGain(); humG.gain.value = 0; hum2G.gain.value = 0;
  hum.connect(humG).connect(bus); hum2.connect(hum2G).connect(bus);
  bed.start(); hum.start(); hum2.start(); live.add(bed); live.add(hum); live.add(hum2);
  let P = worlds[0].audioProfile, sparkleT = 0.3, beat = 0, step = 0, swellT = 0;
  // groove: a soft pattern in the world's scale, a little busier each level
  const PAT = [0, -1, 2, -1, 4, 2, -1, 7, 5, -1, 4, -1, 2, 4, -1, 0];

  function setWorld(i) {
    P = worlds[i].audioProfile;
    const b = P.bed, t = ctx.currentTime;
    bedG.gain.setTargetAtTime(0.0001, t, 0.15);
    bedF.type = b.noise; bedF.frequency.setTargetAtTime(b.f, t + 0.2, 0.1); bedF.Q.setTargetAtTime(b.q, t + 0.2, 0.1);
    bedG.gain.setTargetAtTime(b.gain, t + 0.35, 0.8);
    hum.frequency.setTargetAtTime(b.drone, t, 0.3); humG.gain.setTargetAtTime(b.droneGain, t + 0.2, 0.8);
    hum2.frequency.setTargetAtTime(b.drone2 ?? b.drone * 1.5, t, 0.3); hum2G.gain.setTargetAtTime(b.drone2 ? b.droneGain * 0.7 : 0, t + 0.2, 0.8);
  }

  const SPARKLE = {
    crackle: () => hiss({ f: 1500 + Math.random() * 3500, q: 4, d: 0.015 + Math.random() * 0.03, peak: 0.02 + Math.random() * 0.03 }),
    bubble: () => { const f = 300 + Math.random() * 500; tone({ f, f2: f * 2.2, d: 0.06, peak: 0.025 }); },
    twinkle: () => tone({ f: P.scale[4 + ((Math.random() * 4) | 0)] * 2, d: 0.35, peak: 0.012 }),
    bloop: () => { const f = 150 + Math.random() * 200; tone({ f, f2: f * 0.6, type: 'triangle', d: 0.1, peak: 0.03 }); },
    chime: () => tone({ f: P.scale[(Math.random() * 8) | 0] * 4, d: 0.4, peak: 0.008 }),
  };
  const BURN = {
    // lava: SIZZLE... BOING! and a hiss of steam
    sizzle() {
      hiss({ f: 5000, f2: 2500, q: 0.6, d: 0.55, peak: 0.18 });
      tone({ f: 180, f2: 720, type: 'triangle', at: 0.18, a: 0.01, d: 0.35, peak: 0.16 });
      hiss({ f: 1800, f2: 600, q: 0.8, at: 0.4, a: 0.05, d: 0.9, peak: 0.07 });
    },
    // ocean: SPLASH... BLOOP
    splash() {
      hiss({ f: 2500, f2: 400, q: 0.5, type: 'lowpass', a: 0.01, d: 0.5, peak: 0.22 });
      tone({ f: 220, f2: 520, at: 0.22, d: 0.18, peak: 0.14 }); tone({ f: 160, f2: 420, at: 0.36, d: 0.16, peak: 0.08 });
    },
    // space: WARP... WHOOSH
    warp() {
      tone({ f: 900, f2: 90, type: 'sawtooth', d: 0.45, peak: 0.05 }); tone({ f: 600, f2: 60, d: 0.5, peak: 0.12 });
      hiss({ f: 300, f2: 4000, q: 1.2, at: 0.3, a: 0.05, d: 0.4, peak: 0.1 });
    },
    // slime: SQUELCH... BOING
    squelch() {
      hiss({ f: 300, f2: 1200, q: 8, type: 'lowpass', d: 0.25, peak: 0.25 }); tone({ f: 90, f2: 60, type: 'triangle', d: 0.25, peak: 0.12 });
      tone({ f: 200, f2: 800, type: 'triangle', at: 0.25, d: 0.35, peak: 0.15 });
    },
    // ice: CRACK... SPLASH
    crack() {
      hiss({ f: 6000, q: 0.5, type: 'highpass', d: 0.06, peak: 0.25 }); tone({ f: 1800, f2: 600, type: 'square', d: 0.05, peak: 0.04 });
      hiss({ f: 2000, f2: 300, q: 0.5, type: 'lowpass', at: 0.12, a: 0.01, d: 0.5, peak: 0.2 });
    },
  };

  setWorld(0);
  return {
    resume, setWorld,
    // every frame: level number, playing?
    tick(dt, level, playing) {
      sparkleT -= dt;
      if (sparkleT <= 0) { sparkleT = 0.08 + Math.random() * 0.35; SPARKLE[P.sparkle]?.(); }
      const b = P.bed;
      if (b.swell) { swellT += dt; bedG.gain.setTargetAtTime(b.gain * (1 + b.swell * Math.sin(swellT * 0.6) * 2), ctx.currentTime, 0.4); }
      if (!playing) return;
      beat -= dt;
      if (beat <= 0) {
        const bpm = Math.min(136, 98 + level * 3); beat += 60 / bpm / 2;
        const k = PAT[step % PAT.length]; step++;
        if (k >= 0) bell(P.scale[k] / 2, 0, 0.035 + Math.min(0.025, level * 0.003));
        if (step % 4 === 1) tone({ f: 70, f2: 40, d: 0.18, peak: 0.1 }); // soft kick
        if (level >= 5 && step % 2 === 0) hiss({ f: 7000, q: 2, d: 0.03, peak: 0.012 + Math.min(0.02, level * 0.0015) });
      }
    },
    // a stone grinding up / sinking
    grind(k = 1) { resume(); hiss({ f: 160, f2: 90, q: 1.4, type: 'lowpass', a: 0.15, d: 0.9 * k, peak: 0.2 }); tone({ f: 55, f2: 38, type: 'triangle', a: 0.1, d: 0.8 * k, peak: 0.09 }); },
    crack() { resume(); hiss({ f: 220, f2: 120, q: 2, a: 0.2, d: 1.2, peak: 0.1 }); },
    // a soft tick in a cracking stone's last two seconds
    tick2() { tone({ f: 1400, type: 'triangle', d: 0.03, peak: 0.03 }); },
    sink() { hiss({ f: 900, f2: 200, q: 1, d: 0.7, peak: 0.12 }); tone({ f: 90, f2: 40, d: 0.5, peak: 0.12 }); },
    // the core spits a gem out
    launch(i = 0) { resume(); tone({ f: 80, f2: 45, type: 'sawtooth', at: i * 0.2, d: 0.4, peak: 0.06 }); tone({ f: 500, f2: 1400, at: i * 0.2 + 0.1, d: 0.3, peak: 0.05 }); },
    land() { tone({ f: P.scale[5] * 2, d: 0.25, peak: 0.04 }); },
    near() { tone({ f: P.scale[7] * 2, d: 0.12, peak: 0.02 }); },
    // grab: a crystalline CHING
    grab() {
      resume();
      tone({ f: 2637, d: 0.6, peak: 0.09 }); tone({ f: 3951, at: 0.005, d: 0.45, peak: 0.05 }); tone({ f: 5274, at: 0.01, d: 0.25, peak: 0.03 });
      hiss({ f: 8000, q: 3, d: 0.06, peak: 0.08 });
    },
    whoosh(k = 1) { hiss({ f: 600, f2: 2400, q: 1.2, a: 0.02, d: 0.22, peak: 0.08 + 0.06 * k }); },
    swat() { hiss({ f: 400, f2: 3000, q: 1, a: 0.01, d: 0.18, peak: 0.16 }); tone({ f: 200, f2: 600, type: 'triangle', d: 0.12, peak: 0.1 }); },
    // gem into the core: a burst, then socket i fills with the next note up
    hit(i = 0, streak = 1) {
      resume();
      hiss({ f: 6000, f2: 1500, q: 0.8, d: 0.4, peak: 0.16 }); tone({ f: 110, f2: 40, d: 0.5, peak: 0.22 });
      const f = P.scale[Math.min(7, i)];
      tone({ f, type: 'triangle', at: 0.1, d: 0.7, peak: 0.1 }); tone({ f: f * 2, at: 0.1, d: 0.5, peak: 0.04 });
      if (streak > 2) tone({ f: f * 1.5, type: 'triangle', at: 0.18, d: 0.5, peak: 0.04 });
    },
    miss() { hiss({ f: 3000, f2: 800, q: 1, d: 0.25, peak: 0.08 }); tone({ f: P.scale[3], at: 0, d: 0.2, peak: 0.04 }); },
    fizzle() { hiss({ f: 2500, f2: 500, q: 0.7, d: 0.6, peak: 0.12 }); },
    burn() { resume(); BURN[P.burn]?.(); },
    // stepping off a stone (only a ripple; the burn is separate)
    plip() { tone({ f: P.scale[0], f2: P.scale[0] * 0.7, d: 0.12, peak: 0.04 }); },
    leap() { hiss({ f: 500, f2: 1600, q: 1.5, a: 0.03, d: 0.25, peak: 0.05 }); },
    pop() { tone({ f: 300, f2: 900, d: 0.08, peak: 0.12 }); hiss({ f: 2500, q: 2, d: 0.1, peak: 0.08 }); bell(P.scale[6], 0.04, 0.05); },
    charge() { tone({ f: 120, f2: 480, type: 'sawtooth', a: 0.3, d: 1.2, peak: 0.04 }); },
    zap() { tone({ f: 1200, f2: 300, type: 'square', d: 0.2, peak: 0.04 }); },
    shatter() { for (let i = 0; i < 6; i++) tone({ f: 2200 + Math.random() * 2500, at: Math.random() * 0.15, d: 0.08, peak: 0.04 }); tone({ f: 300, f2: 120, d: 0.3, peak: 0.08 }); },
    heal() { resume(); [0, 2, 4, 7].forEach((k, i) => bell(P.scale[k], i * 0.08, 0.06)); },
    levelClear() { resume(); [0, 2, 4, 7].forEach((k, i) => bell(P.scale[k], i * 0.08, 0.08)); },
    // the Sanctuary beacon: a held chord
    beacon() { resume(); [0, 2, 4].forEach((k, i) => { tone({ f: P.scale[k], type: 'triangle', at: i * 0.05, a: 0.3, d: 2.2, peak: 0.06 }); tone({ f: P.scale[k] * 2, at: i * 0.05, a: 0.3, d: 1.6, peak: 0.02 }); }); },
    // the world shifts: a rising portal sweep
    shift() { resume(); hiss({ f: 200, f2: 6000, q: 0.8, a: 0.1, d: 1.0, peak: 0.14 }); tone({ f: 110, f2: 880, a: 0.05, d: 1.0, peak: 0.08 }); },
    // the Mega-Eruption finale
    finale(newBest) {
      resume();
      tone({ f: 70, f2: 30, type: 'sawtooth', d: 1.2, peak: 0.2 }); hiss({ f: 400, f2: 3000, q: 0.6, a: 0.2, d: 1.2, peak: 0.12 });
      const seq = [[0, 0.3], [2, 0.44], [4, 0.58], [7, 0.78], [9, 0.98]];
      for (const [k, at] of seq) tone({ f: PENTA[k], type: 'triangle', at, d: 0.32, peak: 0.1 });
      [0, 4, 7].forEach(k => tone({ f: PENTA[k], type: 'triangle', at: 1.2, d: 1.3, peak: newBest ? 0.09 : 0.06 }));
      for (let i = 0; i < 30; i++) hiss({ f: 3000 + Math.random() * 4000, q: 5, at: 0.5 + Math.random() * 2.5, d: 0.05, peak: 0.04 });
    },
    restart() { resume(); [0, 2, 4, 7].forEach((k, i) => bell(P.scale[k], i * 0.07, 0.08)); },
    dispose() {
      for (const n of live) { try { n.stop(); } catch { /* not started */ } try { n.disconnect(); } catch { /* gone */ } }
      live.clear();
      for (const n of [bedF, bedG, humG, hum2G, bus, comp]) { try { n.disconnect(); } catch { /* gone */ } }
    },
  };
}
