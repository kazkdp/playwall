// Floor is Lava sounds, all synthesised (no audio files). Everything runs
// through this game's own bus: a DynamicsCompressor into the wall's shared
// context (kit.audioOut), so loud moments stay punchy without clipping.
// A low volcanic rumble and magma crackle play the whole time, with a soft
// marimba beat that gets a little busier each wave. No countdown buzzers.
// dispose() stops and disconnects everything this game started (the wall's
// shared context stays open).
import { audioOut, PENTA } from '../kit.js';

export function createLavaAudio() {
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
  const marimba = (f, at = 0, peak = 0.1) => { tone({ f, at, d: 0.4, peak }); tone({ f: f * 4, at, d: 0.06, peak: peak * 0.3 }); };

  // the bed: a deep rumble (filtered noise + a low sine) that never stops
  const bed = ctx.createBufferSource(); bed.buffer = noise; bed.loop = true;
  const bedLp = ctx.createBiquadFilter(); bedLp.type = 'lowpass'; bedLp.frequency.value = 110; bedLp.Q.value = 0.8;
  const bedG = ctx.createGain(); bedG.gain.value = 0;
  bed.connect(bedLp).connect(bedG).connect(bus);
  const hum = ctx.createOscillator(); hum.type = 'sine'; hum.frequency.value = 41;
  const humG = ctx.createGain(); humG.gain.value = 0; hum.connect(humG).connect(bus);
  bed.start(); hum.start(); live.add(bed); live.add(hum);
  bedG.gain.setTargetAtTime(0.32, ctx.currentTime, 1.5); humG.gain.setTargetAtTime(0.05, ctx.currentTime, 1.5);
  let crackle = 0.3, beat = 0, step = 0, rumbleUntil = 0;
  // groove: pentatonic pattern, a little faster and fuller each wave
  const PAT = [0, -1, 2, -1, 4, 2, -1, 7, 5, -1, 4, -1, 2, 4, -1, 0];

  return {
    resume,
    // every frame: wave number and how calm things are (0 over)
    tick(dt, wave, playing) {
      crackle -= dt;
      if (crackle <= 0) { crackle = 0.05 + Math.random() * 0.3; hiss({ f: 1500 + Math.random() * 3500, q: 4, d: 0.015 + Math.random() * 0.03, peak: 0.02 + Math.random() * 0.03 }); }
      if (!playing) return;
      beat -= dt;
      if (beat <= 0) {
        const bpm = Math.min(132, 100 + wave * 4); beat += 60 / bpm / 2;
        const k = PAT[step % PAT.length]; step++;
        if (k >= 0) marimba(PENTA[k] / 2, 0, 0.045 + Math.min(0.03, wave * 0.004));
        if (step % 4 === 1) tone({ f: 70, f2: 40, d: 0.18, peak: 0.12 }); // soft kick
        if (wave >= 3 && step % 2 === 0) hiss({ f: 7000, q: 2, d: 0.03, peak: 0.015 + Math.min(0.02, wave * 0.002) });
      }
      bedG.gain.setTargetAtTime(ctx.currentTime < rumbleUntil ? 0.55 : 0.32, ctx.currentTime, 0.3);
    },
    // a stone grinding up out of the lava / starting to crack
    grind(k = 1) { resume(); hiss({ f: 160, f2: 90, q: 1.4, type: 'lowpass', a: 0.15, d: 0.9 * k, peak: 0.22 }); tone({ f: 55, f2: 38, type: 'triangle', a: 0.1, d: 0.8 * k, peak: 0.1 }); },
    crack() { resume(); hiss({ f: 220, f2: 120, q: 2, a: 0.3, d: 3.2, peak: 0.12 }); tone({ f: 48, type: 'sawtooth', a: 0.4, d: 3, peak: 0.04 }); },
    sink() { hiss({ f: 900, f2: 200, q: 1, d: 0.7, peak: 0.12 }); tone({ f: 90, f2: 40, d: 0.5, peak: 0.12 }); },
    // the core rumbles and spits crystals out
    launch(i = 0) { resume(); rumbleUntil = ctx.currentTime + 1.2; tone({ f: 80, f2: 45, type: 'sawtooth', at: i * 0.25, d: 0.5, peak: 0.08 }); tone({ f: 500, f2: 1400, at: i * 0.25 + 0.15, d: 0.3, peak: 0.06 }); hiss({ f: 1200, f2: 4000, at: i * 0.25 + 0.15, d: 0.3, peak: 0.05 }); },
    land() { [6, 8].forEach((k, i) => tone({ f: PENTA[k], at: i * 0.05, d: 0.25, peak: 0.05 })); },
    grab() { resume(); [5, 7, 9].forEach((k, i) => tone({ f: PENTA[k], at: i * 0.035, d: 0.35, peak: 0.08 })); tone({ f: PENTA[9] * 2, at: 0.08, d: 0.5, peak: 0.03 }); },
    whoosh(k = 1) { hiss({ f: 600, f2: 2400, q: 1.2, a: 0.02, d: 0.22, peak: 0.08 + 0.06 * k }); },
    // crystal into the core: an icy SHATTER-BOOM and a happy chord
    hit(streak = 1) {
      resume();
      hiss({ f: 6000, f2: 1500, q: 0.8, d: 0.5, peak: 0.2 }); tone({ f: 110, f2: 40, d: 0.6, peak: 0.25 }); tone({ f: 60, f2: 30, type: 'triangle', d: 0.8, peak: 0.18 });
      for (let i = 0; i < 10; i++) tone({ f: 2500 + Math.random() * 3000, at: 0.03 + Math.random() * 0.4, d: 0.08, peak: 0.025 });
      const base = Math.min(3, streak - 1);
      [0, 2, 4].forEach((k, i) => tone({ f: PENTA[k + base], type: 'triangle', at: 0.12 + i * 0.07, d: 0.7, peak: 0.07 }));
    },
    miss() { hiss({ f: 3000, f2: 800, q: 1, d: 0.25, peak: 0.08 }); [7, 5].forEach((k, i) => tone({ f: PENTA[k], at: i * 0.08, d: 0.2, peak: 0.04 })); },
    fizzle() { hiss({ f: 2500, f2: 500, q: 0.7, d: 0.6, peak: 0.12 }); },
    // the cartoon burn: SIZZLE... BOING! and a hiss of steam
    sizzle() {
      resume();
      hiss({ f: 5000, f2: 2500, q: 0.6, d: 0.55, peak: 0.18 });
      tone({ f: 180, f2: 720, type: 'triangle', at: 0.18, a: 0.01, d: 0.35, peak: 0.16 });
      tone({ f: 360, f2: 900, type: 'sine', at: 0.22, d: 0.3, peak: 0.06 });
      hiss({ f: 1800, f2: 600, q: 0.8, at: 0.4, a: 0.05, d: 0.9, peak: 0.07 });
    },
    leap() { hiss({ f: 500, f2: 1600, q: 1.5, a: 0.03, d: 0.25, peak: 0.05 }); tone({ f: PENTA[4], f2: PENTA[6], d: 0.2, peak: 0.03 }); },
    pop() { tone({ f: 300, f2: 900, d: 0.08, peak: 0.12 }); hiss({ f: 2500, q: 2, d: 0.1, peak: 0.08 }); marimba(PENTA[7], 0.04, 0.06); },
    waveClear(wave) { resume(); [0, 2, 4, 7, 9].forEach((k, i) => marimba(PENTA[k], i * 0.08, 0.1)); tone({ f: PENTA[4] / 2, type: 'triangle', at: 0.45, d: 0.9, peak: 0.08 }); void wave; },
    golden() { resume(); [4, 7, 9].forEach((k, i) => { tone({ f: PENTA[k], type: 'triangle', at: i * 0.1, d: 0.8, peak: 0.08 }); tone({ f: PENTA[k] * 2, at: i * 0.1 + 0.02, d: 0.5, peak: 0.03 }); }); },
    // the Mega-Eruption finale: a fanfare and fireworks crackle
    finale(newBest) {
      resume();
      tone({ f: 70, f2: 30, type: 'sawtooth', d: 1.2, peak: 0.2 }); hiss({ f: 400, f2: 3000, q: 0.6, a: 0.2, d: 1.2, peak: 0.12 });
      const seq = [[0, 0.3], [2, 0.44], [4, 0.58], [7, 0.78], [9, 0.98]];
      for (const [k, at] of seq) { tone({ f: PENTA[k], type: 'triangle', at, d: 0.32, peak: 0.1 }); tone({ f: PENTA[k] / 2, type: 'sawtooth', at, d: 0.2, peak: 0.02 }); }
      [0, 4, 7].forEach(k => tone({ f: PENTA[k], type: 'triangle', at: 1.2, d: 1.3, peak: newBest ? 0.09 : 0.06 }));
      for (let i = 0; i < 30; i++) hiss({ f: 3000 + Math.random() * 4000, q: 5, at: 0.5 + Math.random() * 2.5, d: 0.05, peak: 0.04 });
    },
    restart() { resume(); [0, 2, 4, 7].forEach((k, i) => marimba(PENTA[k], i * 0.07, 0.1)); },
    dispose() {
      for (const n of live) { try { n.stop(); } catch { /* not started */ } try { n.disconnect(); } catch { /* gone */ } }
      live.clear();
      for (const n of [bedLp, bedG, humG, bus, comp]) { try { n.disconnect(); } catch { /* gone */ } }
    },
  };
}
