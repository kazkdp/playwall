// Fruit Slice sounds, all synthesised (no audio files).
// 3D: with the SDK player's AudioListener (the wall passes listener()), each
// sound plays from where it happens through a small pool of three.js
// PositionalAudio emitters in the room group: a slice at the fruit, the
// pufferfish where it is, a whoosh at your hand, the fanfare from the score
// board. The SDK's AudioSource only plays files, so the synth feeds
// PositionalAudio directly (as Potion Pour and Terrarium Drop do). Without a
// listener it falls back to the wall's shared stereo context (kit.audioOut)
// through this game's own bus. dispose() stops and disconnects everything this
// game started without closing the context the wall still uses.
import { Group, PositionalAudio } from '@iwsdk/core';
import { audioOut, PENTA } from '../kit.js';

const EMITTERS = 6;

// parent: the room group (wall coordinates); listener(): the SDK AudioListener or null.
export function createSliceAudio({ parent = null, listener = null } = {}) {
  let L = null;
  try { L = typeof listener === 'function' ? listener() : listener; } catch { L = null; }
  const shared = audioOut();
  const out = L?.context && parent ? { ctx: L.context, master: null, noise: null } : shared;
  if (out && !out.noise) {
    const b = out.ctx.createBuffer(1, out.ctx.sampleRate, out.ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    out.noise = b;
  }
  if (!out) {
    const nop = () => {};
    return { whoosh: nop, slice: nop, launch: nop, frost: nop, rainbowHit: nop, rainbowBurst: nop, critterLaunch: nop, bonk: nop, fanfare: nop, gameOver: nop, restart: nop, dispose: nop };
  }
  const { ctx, master, noise } = out;
  const emitters = [];
  let bus, flat = null;
  if (!master) {
    for (let i = 0; i < EMITTERS; i++) {
      const anchor = new Group(); parent.add(anchor);
      const g = ctx.createGain(); g.gain.value = 1.5;
      const pa = new PositionalAudio(L); pa.setRefDistance(0.7); pa.setRolloffFactor(1.1); pa.setNodeSource(g);
      anchor.add(pa); emitters.push({ anchor, pa, g });
    }
    bus = emitters[0].g;
  } else { flat = ctx.createGain(); flat.gain.value = 0.9; flat.connect(master); bus = flat; }
  let nextE = 0;
  // the next sound plays at p ({x,y,z}, wall coordinates); no p: where the last one was
  const at = p => {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    if (!emitters.length || !p) return;
    const e = emitters[nextE]; nextE = (nextE + 1) % emitters.length;
    e.anchor.position.set(p.x, p.y, p.z); bus = e.g;
  };
  const live = new Set();
  const track = n => { live.add(n); n.onended = () => { live.delete(n); try { n.disconnect(); } catch { /* gone */ } }; return n; };
  const env = (g, t, a, d, peak) => {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    return t + a + d + 0.03;
  };
  function tone({ f, f2, type = 'sine', at = 0, a = 0.005, d = 0.25, peak = 0.12, vib = 0, vibF = 0 }) {
    const t = ctx.currentTime + at, o = track(ctx.createOscillator()), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + a + d);
    if (vib) {
      const l = track(ctx.createOscillator()), lg = ctx.createGain();
      l.frequency.value = vibF; lg.gain.value = vib; l.connect(lg).connect(o.frequency);
      l.start(t); l.stop(t + a + d + 0.05);
    }
    o.connect(g).connect(bus); o.start(t); o.stop(env(g, t, a, d, peak));
  }
  function hiss({ f, f2, q = 1, type = 'bandpass', at = 0, a = 0.005, d = 0.2, peak = 0.1 }) {
    const t = ctx.currentTime + at, s = track(ctx.createBufferSource()), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise; s.loop = true; fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t);
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + a + d);
    s.connect(fl).connect(g).connect(bus); s.start(t, Math.random() * 0.5); s.stop(env(g, t, a, d, peak));
  }
  // marimba-ish: a sine with a quick high partial
  function marimba(f, at = 0, peak = 0.13) {
    tone({ f, at, d: 0.42, peak });
    tone({ f: f * 4, at, d: 0.07, peak: peak * 0.35 });
    tone({ f: f * 2, type: 'triangle', at, d: 0.18, peak: peak * 0.25 });
  }
  let note = 0;
  return {
    // airy whoosh when a hand moves fast; k 0..1 how fast
    whoosh(k = 0.5, p) { at(p); hiss({ f: 500 + 900 * k, f2: 2400 + 1600 * k, q: 0.8, a: 0.05, d: 0.22, peak: 0.025 + 0.035 * k }); },
    // juicy squelch-pop + a pentatonic note; combo n >= 2 climbs and adds a chord
    slice(combo = 1, p) {
      at(p);
      hiss({ f: 1800, f2: 350, q: 2.2, d: 0.14, peak: 0.12 });
      hiss({ f: 5200, f2: 2600, q: 1.2, d: 0.05, peak: 0.05 });
      tone({ f: 320, f2: 120, type: 'sine', d: 0.09, peak: 0.12 });
      const i = combo >= 2 ? Math.min(PENTA.length - 1, 2 + combo) : (note = (note + 1 + Math.floor(Math.random() * 2)) % 6);
      marimba(PENTA[i] / 2, 0.01);
      if (combo >= 2) { marimba(PENTA[Math.max(0, i - 2)] / 2, 0.04, 0.08); marimba(PENTA[Math.min(PENTA.length - 1, i + 2)] / 2, 0.08, 0.08); }
    },
    // a soft pop as a fruit leaves the floor
    launch(p) { at(p); tone({ f: 180, f2: 360, d: 0.12, peak: 0.04 }); hiss({ f: 900, f2: 2000, d: 0.12, peak: 0.015 }); },
    frost(p) {
      at(p);
      [0, 3, 5, 7, 9].forEach((k, i) => tone({ f: PENTA[k] * 2, at: i * 0.07, d: 0.9, peak: 0.05, vib: 6, vibF: 7 }));
      hiss({ f: 7000, f2: 9000, q: 4, a: 0.1, d: 1.4, peak: 0.03 });
      tone({ f: 220, f2: 110, d: 1.6, peak: 0.05 });
    },
    // rising chime per hit (hit 1..3)
    rainbowHit(hit, p) {
      at(p);
      const base = [0, 2, 4, 6][Math.min(3, hit - 1)];
      marimba(PENTA[base], 0, 0.14); marimba(PENTA[base + 2], 0.06, 0.09); tone({ f: PENTA[base] * 2, at: 0.1, d: 0.5, peak: 0.04, vib: 5, vibF: 6 });
      tone({ f: 150, f2: 80, d: 0.18, peak: 0.1 });
    },
    rainbowBurst(p) {
      at(p);
      hiss({ f: 3000, f2: 300, q: 0.7, d: 0.5, peak: 0.16 }); tone({ f: 90, f2: 45, d: 0.4, peak: 0.18 });
      [0, 2, 4, 5, 7, 9].forEach((k, i) => marimba(PENTA[k], 0.08 + i * 0.06, 0.1));
      for (let i = 0; i < 14; i++) hiss({ f: 4000 + Math.random() * 3000, q: 6, at: 0.15 + Math.random() * 0.9, d: 0.05, peak: 0.03 });
    },
    // the animal's cute warning: bzzz then boing
    critterLaunch(p) {
      at(p);
      tone({ f: 170, type: 'sawtooth', d: 0.35, peak: 0.035, vib: 25, vibF: 38 });
      tone({ f: 260, f2: 620, at: 0.33, d: 0.22, peak: 0.09, vib: 30, vibF: 14 });
    },
    // cartoon squeak + boing when a hand bonks it
    bonk(p) {
      at(p);
      tone({ f: 900, f2: 1700, type: 'square', d: 0.09, peak: 0.04 });
      tone({ f: 1500, f2: 700, type: 'square', at: 0.09, d: 0.1, peak: 0.035 });
      tone({ f: 140, f2: 420, at: 0.05, d: 0.35, peak: 0.12, vib: 40, vibF: 16 });
      tone({ f: 90, f2: 60, d: 0.12, peak: 0.12 });
    },
    fanfare(p) {
      at(p);
      const seq = [[0, 0], [2, 0.14], [4, 0.28], [5, 0.42], [7, 0.62]];
      for (const [k, at] of seq) { tone({ f: PENTA[k], type: 'triangle', at, d: 0.32, peak: 0.1 }); tone({ f: PENTA[k] / 2, type: 'sawtooth', at, d: 0.2, peak: 0.02 }); }
      [0, 4, 7].forEach(k => tone({ f: PENTA[k], type: 'triangle', at: 0.85, d: 1.1, peak: 0.07 }));
    },
    // a soft, kind "that's the round" (no harsh fail sound)
    gameOver(p) { at(p); [7, 5, 4, 2].forEach((k, i) => marimba(PENTA[k] / 2, i * 0.16, 0.09)); },
    restart(p) { at(p); [0, 2, 4, 7].forEach((k, i) => marimba(PENTA[k], i * 0.07, 0.1)); },
    dispose() {
      for (const n of live) { try { n.stop(); } catch { /* not started */ } try { n.disconnect(); } catch { /* gone */ } }
      live.clear();
      try { flat?.disconnect(); } catch { /* gone */ }
      for (const e of emitters) { try { e.pa.disconnect(); } catch { /* not connected */ } try { e.g.disconnect(); } catch { /* gone */ } e.anchor.removeFromParent(); }
    },
  };
}
