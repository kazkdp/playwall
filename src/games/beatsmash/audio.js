// Beat Smash sound: a small Web Audio synthesiser and drum machine, no audio
// files. Everything is scheduled on AudioContext.currentTime, so the blocks
// (which move on the same clock, see now()) stay exactly on the beat.
// Uses the wall's shared AudioContext and master gain (kit.audioOut()).
//
// Instruments: kick, snare, clap, hat, warm sub bass, soft pad chords, and three
// lead voices (marimba, synth pop pluck, kalimba). Songs crossfade on two
// alternating buses; block notes, chimes and stream shimmer go to their own
// bus. An AnalyserNode after the mix feeds the wall equaliser.
// 3D (polish pass): when the wall gives us the SDK player's AudioListener, the
// whole synth runs on the listener's AudioContext (one clock for music and
// notes) and a smashed block's note and chime play from where it was smashed,
// through a small pool of three.js PositionalAudio emitters (the SDK's
// AudioSource only plays files). Without a listener: the wall's shared stereo
// context (kit.audioOut()).
import { Group, PositionalAudio } from '@iwsdk/core';
import { audioOut } from '../kit.js';
import { chord, freq } from './songs.js';

const LOOKAHEAD = 0.2;   // schedule drums/bass/pads this far ahead (s)
const FADE = 0.7;        // song crossfade (s)

const EMITTERS = 4;

function listenerOut(listener) {
  try {
    const L = typeof listener === 'function' ? listener() : listener;
    if (!L?.context || !L.getInput) return null;
    const ctx = L.context, noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const master = ctx.createGain(); master.gain.value = .55; master.connect(L.getInput());
    return { ctx, master, noise, L, own: master };
  } catch { return null; }
}

export function createBeatAudio({ listener = null, parent = null } = {}) {
  const out = (parent && listenerOut(listener)) || audioOut();
  // The game clock: AudioContext time when audio runs (offset so it never
  // jumps), otherwise frame time (no audio, or a suspended context).
  let clock = 0, off = 0, wasRunning = false;
  const ctx = out?.ctx ?? null;
  const running = () => !!ctx && ctx.state === 'running';
  const toCtx = t => t - off;

  if (!ctx) {
    const nop = () => {};
    return {
      tick(dt) { clock += dt; return clock; }, now: () => clock, running: () => false, spatial: () => false,
      startSong: nop, update: nop, note: nop, chime: nop, levels: () => false,
      sustain: () => null, sustainSet: nop, sustainStop: nop, dispose: nop,
    };
  }

  const { master, noise } = out;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14; comp.ratio.value = 3; comp.attack.value = .004; comp.release.value = .2;
  const analyser = ctx.createAnalyser(); analyser.fftSize = 512; analyser.smoothingTimeConstant = .6;
  const mix = ctx.createGain(); mix.gain.value = .95;
  mix.connect(comp); comp.connect(analyser); analyser.connect(master);
  const buses = [ctx.createGain(), ctx.createGain()];
  for (const b of buses) { b.gain.value = 0; b.connect(mix); }
  const fxBus = ctx.createGain(); fxBus.gain.value = 1; fxBus.connect(mix);
  let busI = 0;
  // positional emitters for smashed notes (only with the SDK listener)
  const emitters = [];
  if (out.L) {
    try {
      for (let i = 0; i < EMITTERS; i++) {
        const anchor = new Group(); parent.add(anchor);
        const input = ctx.createGain(); input.gain.value = 1.5;
        const pa = new PositionalAudio(out.L); pa.setRefDistance(.7); pa.setRolloffFactor(1.1); pa.setNodeSource(input);
        anchor.add(pa); emitters.push({ anchor, input, pa });
      }
    } catch { emitters.length = 0; }
  }
  let emitNext = 0;
  const spot = pos => { if (!pos || !emitters.length) return fxBus; const e = emitters[emitNext]; emitNext = (emitNext + 1) % emitters.length; e.anchor.position.copy(pos); return e.input; };

  // every scheduled source, so dispose() can stop what is still waiting
  const live = new Set();
  const keep = (node, stopAt) => { live.add(node); node.onended = () => live.delete(node); node.stop(stopAt); };
  const env = (g, t, peak, a, d) => {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    return t + a + d + .03;
  };
  function osc(type, f, t) { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); return o; }
  function noiseSrc(t) { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; s.loopStart = 0; s.loopEnd = noise.duration; return s; }

  // ---- drums ----
  function kick(t, v, dest) {
    const o = osc('sine', 150, t), g = ctx.createGain();
    o.frequency.exponentialRampToValueAtTime(44, t + .13);
    o.connect(g).connect(dest); o.start(t); keep(o, env(g, t, .95 * v, .003, .32));
    const c = osc('triangle', 900, t), cg = ctx.createGain(); // soft beater click
    c.frequency.exponentialRampToValueAtTime(200, t + .02);
    c.connect(cg).connect(dest); c.start(t); keep(c, env(cg, t, .08 * v, .001, .025));
  }
  function snare(t, v, dest) {
    const s = noiseSrc(t), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = .7;
    s.connect(f).connect(g).connect(dest); s.start(t, Math.random() * .5); keep(s, env(g, t, .32 * v, .002, .15));
    const o = osc('triangle', 200, t), og = ctx.createGain();
    o.frequency.exponentialRampToValueAtTime(140, t + .08);
    o.connect(og).connect(dest); o.start(t); keep(o, env(og, t, .18 * v, .002, .08));
  }
  function clap(t, v, dest) {
    const s = noiseSrc(t), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'bandpass'; f.frequency.value = 1300; f.Q.value = 1.3;
    s.connect(f).connect(g).connect(dest); s.start(t, Math.random() * .5);
    g.gain.setValueAtTime(0.0001, t);
    for (let i = 0; i < 3; i++) { const ti = t + i * .011; g.gain.setValueAtTime(.4 * v, ti); g.gain.exponentialRampToValueAtTime(.05 * v, ti + .009); }
    g.gain.setValueAtTime(.38 * v, t + .034); g.gain.exponentialRampToValueAtTime(0.0001, t + .22);
    keep(s, t + .25);
  }
  function hat(t, v, dest) {
    const s = noiseSrc(t), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'highpass'; f.frequency.value = 7200;
    s.connect(f).connect(g).connect(dest); s.start(t, Math.random() * .5); keep(s, env(g, t, .09 * v, .001, .045));
  }
  // ---- bass and pads ----
  function bass(t, m, dur, v, dest) {
    const f = freq(m), lp = ctx.createBiquadFilter(), g = ctx.createGain();
    lp.type = 'lowpass'; lp.frequency.value = 420; lp.Q.value = .8;
    const a = osc('sine', f, t), b = osc('triangle', f, t), bg = ctx.createGain(); bg.gain.value = .35;
    a.connect(lp); b.connect(bg).connect(lp); lp.connect(g).connect(dest);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(.42 * v, t + .012);
    g.gain.exponentialRampToValueAtTime(.26 * v, t + .1); g.gain.setValueAtTime(.26 * v, t + Math.max(.11, dur - .06));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + .05);
    a.start(t); b.start(t); keep(a, t + dur + .08); keep(b, t + dur + .08);
  }
  function pad(t, root, tones, dur, v, soft, dest) {
    const lp = ctx.createBiquadFilter(), g = ctx.createGain();
    lp.type = 'lowpass'; lp.frequency.value = soft ? 900 : 1400; lp.Q.value = .5;
    lp.connect(g).connect(dest);
    const peak = .05 * v;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + Math.min(.35, dur * .3));
    g.gain.setValueAtTime(peak, t + dur * .8); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + .35);
    for (const s of tones) {
      for (const det of [-7, 7]) {
        const o = osc(soft ? 'triangle' : 'sawtooth', freq(root + 24 + s), t); o.detune.value = det;
        o.connect(lp); o.start(t); keep(o, t + dur + .4);
      }
    }
  }
  // ---- lead voices (block notes) ----
  function lead(kind, t, m, v, dest) {
    const f = freq(m);
    if (kind === 'pop') {
      const o = osc('square', f, t), o2 = osc('sawtooth', f * 2, t), lp = ctx.createBiquadFilter(), g = ctx.createGain(), g2 = ctx.createGain();
      lp.type = 'lowpass'; lp.Q.value = 2; lp.frequency.setValueAtTime(3800, t); lp.frequency.exponentialRampToValueAtTime(700, t + .3);
      g2.gain.value = .25; o.connect(lp); o2.connect(g2).connect(lp); lp.connect(g).connect(dest);
      o.start(t); o2.start(t); const end = env(g, t, .2 * v, .004, .42); keep(o, end); keep(o2, end);
    } else if (kind === 'kalimba') {
      const o = osc('triangle', f, t), g = ctx.createGain(), p = osc('sine', f * 5.4, t), pg = ctx.createGain();
      o.connect(g).connect(dest); p.connect(pg).connect(dest);
      o.start(t); p.start(t); keep(o, env(g, t, .34 * v, .003, 1.1)); keep(p, env(pg, t, .07 * v, .001, .07));
    } else { // marimba: warm sine with a quick wooden overtone
      const o = osc('sine', f, t), g = ctx.createGain(), p = osc('sine', f * 4, t), pg = ctx.createGain();
      o.connect(g).connect(dest); p.connect(pg).connect(dest);
      o.start(t); p.start(t); keep(o, env(g, t, .4 * v, .002, .65)); keep(p, env(pg, t, .12 * v, .001, .06));
    }
  }
  // The matching-colour sparkle: a little bell an octave and a fifth up.
  function chimeAt(t, m, dest = fxBus) {
    const f = freq(m);
    [[2, .1, .9], [3, .06, .7], [4.02, .04, .4]].forEach(([k, peak, d], i) => {
      const o = osc('sine', f * k, t + i * .035), g = ctx.createGain();
      o.connect(g).connect(dest); o.start(t + i * .035); keep(o, env(g, t + i * .035, peak, .002, d));
    });
  }

  // ---- the song scheduler ----
  let song = null, t0 = 0, step = 0, bus = null;
  function scheduleSong(horizon) {
    if (!song) return;
    const s16 = song.spb / 4;
    for (;;) {
      const swing = (step % 2) * song.swing * s16;
      const t = t0 + step * s16 + swing;
      if (t > horizon) break;
      const ct = toCtx(t), bar = step % 16, beat = Math.floor(step / 4);
      if (ct >= ctx.currentTime - .01) {
        const D = song.drums;
        if (D.kick[bar] === 'x') kick(ct, 1, bus);
        if (D.snare[bar] === 'x') snare(ct, song.lead === 'kalimba' ? .55 : .8, bus);
        if (D.clap[bar] === 'x') clap(ct, 1, bus);
        if (D.hat[bar] === 'x') hat(ct, bar % 4 === 0 ? 1 : .7, bus);
        const lb = ((beat - 4) % song.loop + song.loop) % song.loop; // melody loop beat (4 intro beats)
        const name = song.chordAt[lb], c = chord(name);
        const b = song.bass[bar];
        if (b && b !== '.') {
          const iv = b === '5' ? 7 : b === '8' ? 12 : b === '3' ? c.tones[1] : 0;
          let n = 1; while (n < 16 - bar && song.bass[bar + n] === '.') n++;
          bass(ct, c.root + iv, Math.min(n, 6) * s16 * .92, 1, bus);
        }
        // pad: on every chord change (and at the very start)
        if (step % 4 === 0 && (beat === 0 || song.chordAt[(lb + song.loop - 1) % song.loop] !== name || lb === 0)) {
          let len = 1; while (len < song.loop && song.chordAt[(lb + len) % song.loop] === name && (lb + len) % song.loop !== 0) len++;
          pad(ct, c.root, c.tones, len * song.spb, song.pad, song.lead === 'kalimba', bus);
        }
      }
      step++;
    }
  }

  // ---- stream shimmer: a held chord that swells while a hand is in the stream ----
  function sustain(m, minor) {
    const g = ctx.createGain(), trem = ctx.createGain(), lfo = osc('sine', 6.5, ctx.currentTime), lfoG = ctx.createGain();
    g.gain.value = 0.0001; trem.gain.value = .8; lfoG.gain.value = .2;
    lfo.connect(lfoG).connect(trem.gain); g.connect(trem).connect(fxBus);
    const oscs = [lfo];
    for (const [k, type, det] of [[1, 'sine', 0], [minor ? 1.1892 : 1.2599, 'triangle', 5], [1.4983, 'sine', -5], [2, 'triangle', 9]]) {
      const o = osc(type, freq(m) * k, ctx.currentTime); o.detune.value = det; o.connect(g); oscs.push(o);
    }
    for (const o of oscs) { o.start(); live.add(o); }
    return { g, oscs };
  }

  return {
    // Advance the game clock; call once a frame. Returns the time.
    tick(dt) {
      if (ctx.state === 'suspended') ctx.resume?.().catch?.(() => {});
      const run = running();
      if (run && !wasRunning) off = clock - ctx.currentTime;
      clock = run ? ctx.currentTime + off : clock + dt;
      wasRunning = run;
      return clock;
    },
    now: () => clock,
    running,
    // Start a song at game time `start` (beat 0 = first intro beat), fading the old one out.
    startSong(s, start) {
      const t = ctx.currentTime;
      if (bus) { bus.gain.cancelScheduledValues(t); bus.gain.setValueAtTime(Math.max(.0001, bus.gain.value), t); bus.gain.exponentialRampToValueAtTime(.0001, t + FADE); }
      busI = 1 - busI; bus = buses[busI];
      bus.gain.cancelScheduledValues(t); bus.gain.setValueAtTime(.0001, t); bus.gain.exponentialRampToValueAtTime(1, t + FADE * .6);
      song = s; t0 = start; step = 0;
    },
    update() { if (running()) scheduleSong(clock + LOOKAHEAD); },
    // A melody note at game time t (v: 1 for a smashed block, ~.2 for background).
    // pos (game group coordinates, optional): play it from there.
    note(m, t, v, kind, pos = null) { if (running()) lead(kind, Math.max(ctx.currentTime, toCtx(t)), m, v, spot(pos)); },
    chime(m, t, pos = null) { if (running()) chimeAt(Math.max(ctx.currentTime, toCtx(t)), m, spot(pos)); },
    spatial: () => emitters.length > 0,
    // Fill `buf` (Uint8Array) with the mix's spectrum; false without audio.
    levels(buf) { if (!running()) return false; analyser.getByteFrequencyData(buf); return true; },
    bins: analyser.frequencyBinCount, sampleRate: ctx.sampleRate,
    sustain(m, minor) { return running() ? sustain(m, minor) : null; },
    sustainSet(v, k) { if (!v) return; const t = ctx.currentTime; v.g.gain.setTargetAtTime(Math.max(.0001, .11 * k), t, .06); },
    sustainStop(v) {
      if (!v) return; const t = ctx.currentTime;
      v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(.0001, t, .12);
      for (const o of v.oscs) { try { o.stop(t + .7); } catch { /* already stopped */ } o.onended = () => live.delete(o); }
    },
    dispose() {
      const t = ctx.currentTime;
      song = null;
      for (const n of live) { try { n.onended = null; n.stop(t); } catch { /* not started or stopped */ } }
      live.clear();
      for (const e of emitters) { try { e.pa.disconnect(); } catch { /* not playing */ } try { e.pa.getOutput().disconnect(); } catch { /* gone */ } e.input.disconnect(); e.anchor.parent?.remove(e.anchor); }
      emitters.length = 0;
      for (const n of [...buses, fxBus, mix, comp, analyser, out.own]) { try { n?.disconnect(); } catch { /* gone */ } }
    },
  };
}
