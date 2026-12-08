// Terrarium Drop: every sound is synthesised with Web Audio (no audio files,
// no network). It plays through the wall's shared audio context (kit.js) on
// its own bus, so dispose() can silence and disconnect everything this game
// started without touching the wall's own sounds.
import { Group, PositionalAudio } from '@iwsdk/core';
import { audioOut, PENTA } from '../kit.js';

const EMITTERS = 5;

// parent: the game's bowl frame (sounds are placed in it); listener(): the
// SDK's AudioListener on the player's head, or null (then plain stereo).
export function createDropAudio({ parent = null, listener = null } = {}) {
  let L = null;
  try { L = typeof listener === 'function' ? listener() : listener; } catch { L = null; }
  const shared = audioOut();
  const ctx = L?.context ?? shared?.ctx ?? null;
  if (!ctx) {
    const noop = () => {};
    return { plop: noop, boop: noop, merge: noop, chime: noop, harp: noop, clunk: noop, pop: noop, fanfare: noop, warn: noop, whoosh: noop, firework: noop, at: noop, dispose: noop };
  }
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  // 3D: a small pool of PositionalAudio emitters (the SDK's AudioSource only
  // plays files, so the synth feeds three's PositionalAudio on the SDK
  // listener, like Potion Pour). Each sound plays from where it happens.
  const emitters = [];
  let bus;
  if (L && parent) {
    for (let i = 0; i < EMITTERS; i++) {
      const anchor = new Group(); parent.add(anchor);
      const g = ctx.createGain(); g.gain.value = 1.5;
      const pa = new PositionalAudio(L); pa.setRefDistance(0.7); pa.setRolloffFactor(1.1); pa.setNodeSource(g);
      anchor.add(pa);
      emitters.push({ anchor, pa, g });
    }
    bus = emitters[0].g;
  } else {
    bus = ctx.createGain(); bus.gain.value = 0.9; bus.connect(shared.master);
  }
  let nextE = 0;
  // the next sound plays at (x, y, z) in the bowl frame
  function at(x, y, z) {
    if (!emitters.length) return;
    const e = emitters[nextE]; nextE = (nextE + 1) % emitters.length;
    e.anchor.position.set(x, y, z); bus = e.g;
  }
  const live = new Set();
  let lastBoop = 0, lastPlop = 0;

  function track(node, end) {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    live.add(node);
    node.onended = () => live.delete(node);
    node.start(ctx.currentTime + Math.max(0, end.at ?? 0));
    node.stop(ctx.currentTime + Math.max(0, end.at ?? 0) + end.d + 0.05);
  }
  // one note: type, f (Hz), d (s), peak, at (s from now), slide (end freq), attack
  function tone({ type = 'sine', f = 440, d = 0.2, peak = 0.12, at = 0, slide = null, attack = 0.005, dest = bus }) {
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t + d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(peak, 1e-4), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(dest);
    track(o, { at, d });
  }
  // a marimba/kalimba note: a sine with a quick bright overtone
  function mallet(f, at = 0, peak = 0.12, d = 0.5) {
    tone({ type: 'sine', f, d, peak, at });
    tone({ type: 'sine', f: f * 4.01, d: d * 0.18, peak: peak * 0.35, at });
    tone({ type: 'triangle', f: f * 2, d: d * 0.4, peak: peak * 0.25, at });
  }
  function noiseHit({ d = 0.1, peak = 0.1, at = 0, f = 1200, q = 1, type = 'bandpass', slide = null }) {
    const t = ctx.currentTime + at, s = ctx.createBufferSource(), flt = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise; s.loop = true;
    flt.type = type; flt.frequency.setValueAtTime(f, t); flt.Q.value = q;
    if (slide) flt.frequency.exponentialRampToValueAtTime(slide, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(peak, 1e-4), t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(flt); flt.connect(g); g.connect(bus);
    track(s, { at, d });
  }
  const now = () => ctx.currentTime;

  return {
    at,
    // a soft woody plop when a fruit is let go / lands (bigger fruit, lower)
    plop(tier = 0) {
      if (now() - lastPlop < 0.05) return; lastPlop = now();
      const f = 420 - tier * 28;
      tone({ type: 'sine', f: f * 1.6, slide: f * 0.7, d: 0.12, peak: 0.16 });
      noiseHit({ d: 0.05, peak: 0.05, f: 900, q: 2 });
    },
    // a bouncy boop for a knock between fruit
    boop(tier = 0, k = 1) {
      if (now() - lastBoop < 0.07) return; lastBoop = now();
      const f = 300 - tier * 18;
      tone({ type: 'sine', f, slide: f * 1.5, d: 0.09, peak: 0.05 * Math.min(1, k) });
    },
    // a pentatonic chord, climbing with the tier and the chain
    merge(tier = 0, chain = 1) {
      const base = Math.min(PENTA.length - 3, Math.floor(tier * 0.8) + Math.min(3, chain - 1));
      mallet(PENTA[base] / 2, 0, 0.13, 0.6);
      mallet(PENTA[base + 1] / 2, 0.04, 0.09, 0.55);
      mallet(PENTA[base + 2] / 2, 0.08, 0.09, 0.55);
      if (chain > 1) for (let i = 0; i < chain + 1; i++) mallet(PENTA[Math.min(PENTA.length - 1, base + i)], 0.12 + i * 0.07, 0.07, 0.5);
      tone({ type: 'sine', f: 180, slide: 90, d: 0.12, peak: 0.12 }); // the soft squish of two fruit
    },
    // resonant crystal glass when the bowl is slapped
    chime() {
      for (const [f, p, d] of [[1318.5, 0.09, 1.6], [1975.5, 0.05, 1.2], [2637, 0.03, 0.9], [3520, 0.02, 0.7]]) {
        tone({ type: 'sine', f, d, peak: p, attack: 0.002 });
        tone({ type: 'sine', f: f * 1.004, d, peak: p * 0.6, attack: 0.002 });
      }
    },
    // magical harp arpeggio (wildcard, trophy)
    harp(up = true) {
      const seq = [0, 2, 4, 5, 7, 9];
      seq.forEach((k, i) => {
        const f = PENTA[Math.min(PENTA.length - 1, up ? k : 9 - k)];
        tone({ type: 'triangle', f, d: 0.8, peak: 0.07, at: i * 0.06, attack: 0.003 });
        tone({ type: 'sine', f: f * 2, d: 0.4, peak: 0.03, at: i * 0.06 });
      });
    },
    // a deep wooden clunk (the trapdoor) and cascading bounces
    clunk() {
      tone({ type: 'sine', f: 110, slide: 55, d: 0.35, peak: 0.25 });
      tone({ type: 'triangle', f: 180, slide: 90, d: 0.18, peak: 0.12 });
      noiseHit({ d: 0.12, peak: 0.12, f: 400, q: 1.2 });
      for (let i = 0; i < 6; i++) tone({ type: 'sine', f: 260 + Math.random() * 160, slide: 180, d: 0.08, peak: 0.07 * (1 - i / 7), at: 0.35 + i * (0.16 - i * 0.012) });
    },
    // a light pop with a sparkle (fruit popping on the floor, Play Again)
    pop(k = 1) {
      tone({ type: 'sine', f: 600 + Math.random() * 300, slide: 1400, d: 0.07, peak: 0.08 * k });
      noiseHit({ d: 0.06, peak: 0.05 * k, f: 3000, q: 0.8 });
    },
    // a new best score
    fanfare() {
      [0, 2, 4, 7].forEach((k, i) => mallet(PENTA[k], i * 0.12, 0.12, 0.7));
      [4, 7, 9].forEach(k => mallet(PENTA[k], 0.55, 0.1, 1.2));
    },
    // soft overflow warning (gentle, not an alarm)
    warn() { tone({ type: 'triangle', f: 392, d: 0.25, peak: 0.05 }); tone({ type: 'triangle', f: 330, d: 0.3, peak: 0.045, at: 0.18 }); },
    // a soft whoosh (fruit flying in, the trophy launching)
    whoosh() { noiseHit({ d: 0.35, peak: 0.05, f: 500, q: 0.7, slide: 2500 }); },
    // the watermelon finale firework
    firework() {
      noiseHit({ d: 0.5, peak: 0.18, f: 200, q: 0.6, type: 'lowpass', slide: 80 });
      for (let i = 0; i < 10; i++) noiseHit({ d: 0.05, peak: 0.05, f: 4000 + Math.random() * 3000, q: 2, at: 0.2 + Math.random() * 0.6 });
    },
    dispose() {
      for (const n of live) { try { n.onended = null; n.stop(); } catch { /* already stopped */ } }
      live.clear();
      for (const e of emitters) { try { e.g.disconnect(); e.pa.disconnect(); e.anchor.removeFromParent(); } catch { /* gone */ } }
      if (!emitters.length) { try { bus.gain.setValueAtTime(0, ctx.currentTime); bus.disconnect(); } catch { /* gone */ } }
    },
  };
}
