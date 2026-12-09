// Beach Catch: every sound is synthesised here with Web Audio (no files, no network).
// Two buses into the wall's shared AudioContext (kit.audioOut):
//  - ambient: a gentle stereo, head-locked surf + breeze bed through its own DynamicsCompressor;
//  - effects: 3D sounds through HRTF PannerNodes placed in head-local space (the game converts the
//    wall-local point with the SDK head's pose), also compressed: inflatable thumps and PONKs,
//    sand skids, rising pentatonic marimba chimes on rally passes, the companion's chirps.
// The shared context stays open for the wall; dispose() stops and disconnects every node made here.
import { audioOut, PENTA } from '../kit.js';

export function createBeachAudio() {
  let bus = null, disposed = false;
  const live = new Set();
  function out() {
    if (bus || disposed) return bus;
    const o = audioOut();
    if (!o) return null;
    const { ctx, master, noise } = o;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.knee.value = 10; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.2;
    const fx = ctx.createGain(); fx.gain.value = 0.95;
    fx.connect(comp).connect(master);
    // ambient bed: its own compressor, quiet
    const aComp = ctx.createDynamicsCompressor();
    aComp.threshold.value = -30; aComp.ratio.value = 3;
    const amb = ctx.createGain(); amb.gain.value = 0;
    amb.connect(aComp).connect(master);
    amb.gain.setTargetAtTime(0.5, ctx.currentTime, 1.5);
    const nodes = [];
    const waves = (pan, lp, rate, depth, base) => {
      const src = ctx.createBufferSource(); src.buffer = noise; src.loop = true;
      src.playbackRate.value = 0.5 + Math.random() * 0.1;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp;
      const g = ctx.createGain(); g.gain.value = base;
      const lfo = ctx.createOscillator(); lfo.frequency.value = rate;
      const lg = ctx.createGain(); lg.gain.value = depth;
      lfo.connect(lg).connect(g.gain);
      const p = ctx.createStereoPanner(); p.pan.value = pan;
      src.connect(f).connect(g).connect(p).connect(amb);
      src.start(); lfo.start();
      nodes.push(src, f, g, lfo, lg, p);
    };
    // a low, distant sea under everything (the waves on the sand bring their own wash)
    waves(-0.6, 420, 0.085, 0.02, 0.04);
    waves(0.6, 480, 0.11, 0.02, 0.035);
    // breeze: high, soft, slowly moving
    {
      const src = ctx.createBufferSource(); src.buffer = noise; src.loop = true;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2400; f.Q.value = 0.6;
      const g = ctx.createGain(); g.gain.value = 0.012;
      const p = ctx.createStereoPanner();
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.05;
      lfo.connect(p.pan);
      src.connect(f).connect(g).connect(p).connect(amb);
      src.start(); lfo.start();
      nodes.push(src, f, g, p, lfo);
    }
    bus = { ctx, fx, comp, amb, aComp, noise, nodes };
    return bus;
  }

  // a 3D voice: a panner at head-local p (or plain when p is null)
  function voice(b, p, gain = 1) {
    const g = b.ctx.createGain(); g.gain.value = gain;
    if (p) {
      const pn = b.ctx.createPanner();
      pn.panningModel = 'HRTF'; pn.distanceModel = 'inverse'; pn.refDistance = 0.8; pn.rolloffFactor = 0.7;
      pn.positionX.value = p.x; pn.positionY.value = p.y; pn.positionZ.value = p.z;
      g.connect(pn).connect(b.fx);
      return { in: g, nodes: [g, pn] };
    }
    g.connect(b.fx);
    return { in: g, nodes: [g] };
  }
  function track(nodes, src, stopAt) {
    const rec = { nodes, src };
    live.add(rec);
    src.onended = () => { live.delete(rec); for (const n of nodes) { try { n.disconnect(); } catch { /* gone */ } } };
    src.stop(stopAt);
  }
  function tone(p, { type = 'sine', f = 440, f2 = 0, at = 0, a = 0.004, d = 0.2, peak = 0.1 }) {
    const b = out(); if (!b) return;
    const t = b.ctx.currentTime + at, v = voice(b, p);
    const o = b.ctx.createOscillator(), g = b.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + a + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    o.connect(g).connect(v.in); o.start(t);
    track([o, g, ...v.nodes], o, t + a + d + 0.03);
  }
  function hiss(p, { type = 'bandpass', f = 1200, f2 = 0, q = 1, at = 0, a = 0.004, d = 0.2, peak = 0.08 }) {
    const b = out(); if (!b) return;
    const t = b.ctx.currentTime + at, v = voice(b, p);
    const s = b.ctx.createBufferSource(), fl = b.ctx.createBiquadFilter(), g = b.ctx.createGain();
    s.buffer = b.noise; s.playbackRate.value = 0.7 + Math.random() * 0.3; fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t);
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + a + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    s.connect(fl).connect(g).connect(v.in); s.start(t);
    track([s, fl, g, ...v.nodes], s, t + a + d + 0.03);
  }

  let chimeStep = 0;
  return {
    start() { out(); },
    // inflatable ball thump (soft, round), k 0..1
    thump(p, k = 1) {
      tone(p, { f: 150, f2: 70, a: 0.004, d: 0.16, peak: 0.16 * k });
      hiss(p, { type: 'lowpass', f: 700, d: 0.07, peak: 0.05 * k });
    },
    // Round 4 (Kas: are we happy with the hit sound? No: the old PONK was a synth beep).
    // A beach ball hit as layers: the skin's slap (a short bright noise click), the hollow body
    // ringing (two resonant band-passes on noise, falling a little as the vinyl relaxes) and a
    // soft low thump. k 0..1.4 = how hard (louder, brighter, a touch higher); pitch for who hits
    // it (a kick is deeper, a header lighter).
    hit(p, k = 1, pitch = 1) {
      const kk = Math.max(0.3, Math.min(1.4, k)), f = pitch * (0.92 + kk * 0.1);
      hiss(p, { type: 'highpass', f: 2200 + kk * 1400, a: 0.001, d: 0.025 + kk * 0.01, peak: 0.07 * kk });
      hiss(p, { type: 'bandpass', f: 250 * f, f2: 200 * f, q: 7, a: 0.002, d: 0.13 + kk * 0.05, peak: 0.34 * kk });
      hiss(p, { type: 'bandpass', f: 560 * f, f2: 470 * f, q: 6, a: 0.002, d: 0.08, peak: 0.16 * kk });
      tone(p, { f: 120 * f, f2: 62 * f, a: 0.002, d: 0.12, peak: 0.12 * kk });
    },
    // a new best run: a bright rising flourish with a sparkle on top
    newBest() {
      for (let i = 0; i < 6; i++) tone(null, { type: 'triangle', f: PENTA[2 + i] ?? 1568, at: i * 0.075, d: 0.3, peak: 0.06 });
      tone(null, { f: 2093, at: 0.48, d: 0.6, peak: 0.05 });
      hiss(null, { type: 'highpass', f: 6000, at: 0.45, a: 0.05, d: 0.6, peak: 0.025 });
    },
    // a wave washing up the sand (k: its size 0..1.6, dur: surge seconds), then the backwash
    wash(p, k = 1, dur = 1.6) {
      hiss(p, { type: 'lowpass', f: 1400, f2: 500, a: dur * 0.35, d: dur * 0.9, peak: 0.05 * k });
      hiss(p, { type: 'bandpass', f: 2600, f2: 1500, q: 0.5, at: dur * 0.15, a: dur * 0.4, d: dur * 0.7, peak: 0.018 * k });
      hiss(p, { type: 'bandpass', f: 3800, f2: 2200, q: 0.6, at: dur * 0.9, a: 0.4, d: 1.8, peak: 0.012 * k });
    },
    skid(p) { hiss(p, { f: 900, f2: 380, q: 0.7, a: 0.02, d: 0.32, peak: 0.08 }); },
    step(p) { hiss(p, { f: 650, q: 1.2, a: 0.003, d: 0.05, peak: 0.018 }); },
    floor(p, k = 1) { tone(p, { f: 120, f2: 60, d: 0.18, peak: 0.13 * k }); },
    pop(p) {
      for (let i = 0; i < 5; i++) tone(p, { f: PENTA[4 + i], at: i * 0.045, d: 0.25, peak: 0.05 });
      hiss(p, { f: 5000, q: 0.5, d: 0.12, peak: 0.04 });
    },
    // warm rising pentatonic marimba: a little higher every pass in the rally
    chime(big = false) {
      const n = PENTA[Math.min(PENTA.length - 1, chimeStep % 7 + 1)];
      chimeStep++;
      tone(null, { f: n, d: 0.5, peak: 0.07 }); tone(null, { f: n * 4, d: 0.12, peak: 0.02 });
      if (big) for (let i = 0; i < 4; i++) tone(null, { f: PENTA[2 + i * 2] ?? 1568, at: 0.09 * (i + 1), d: 0.45, peak: 0.06 });
    },
    resetChime() { chimeStep = 0; },
    // the companion's chirps
    chirp(kind, p) {
      switch (kind) {
        case 'wave': tone(p, { f: 880, f2: 1320, d: 0.12, peak: 0.07 }); tone(p, { f: 1320, f2: 990, at: 0.13, d: 0.14, peak: 0.07 }); break;
        case 'happy': tone(p, { f: 1046, d: 0.1, peak: 0.07 }); tone(p, { f: 1568, at: 0.1, d: 0.16, peak: 0.07 }); break;
        case 'surprised': tone(p, { type: 'triangle', f: 700, f2: 1700, d: 0.16, peak: 0.08 }); break;
        case 'dizzy': tone(p, { f: 990, f2: 520, d: 0.5, peak: 0.07 }); tone(p, { f: 930, f2: 480, at: 0.05, d: 0.5, peak: 0.03 }); break;
        case 'cheer': for (let i = 0; i < 4; i++) tone(p, { f: PENTA[3 + i], at: i * 0.07, d: 0.12, peak: 0.06 }); break;
        case 'sad': tone(p, { f: 660, f2: 440, d: 0.35, peak: 0.06 }); tone(p, { f: 520, f2: 330, at: 0.32, d: 0.45, peak: 0.05 }); break;
        case 'sob': for (let i = 0; i < 3; i++) tone(p, { type: 'triangle', f: 760 - i * 40, f2: 560 - i * 40, at: i * 0.2, d: 0.16, peak: 0.05 }); break;
        case 'ask': tone(p, { f: 784, f2: 1175, d: 0.2, peak: 0.06 }); break;
        default: tone(p, { f: 990, d: 0.1, peak: 0.05 });
      }
    },
    dispose() {
      disposed = true;
      for (const r of live) { try { r.src.onended = null; r.src.stop(); } catch { /* done */ } for (const n of r.nodes) { try { n.disconnect(); } catch { /* gone */ } } }
      live.clear();
      if (bus) {
        for (const n of bus.nodes) { try { n.stop?.(); } catch { /* done */ } try { n.disconnect(); } catch { /* gone */ } }
        for (const n of [bus.fx, bus.comp, bus.amb, bus.aComp]) { try { n.disconnect(); } catch { /* gone */ } }
        bus = null;
      }
    },
  };
}
