// Fruit Slice sounds, all synthesised (no audio files).
// 3D: with the SDK player's AudioListener (the wall passes listener()), each
// sound plays from where it happens through a small pool of three.js
// PositionalAudio emitters in the room group: a slice at the fruit, the
// pufferfish where it is, a whoosh at your hand, the fanfare from the score
// board. The SDK's AudioSource only plays files, so the synth feeds
// PositionalAudio directly (as Potion Pour does). Without a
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
    return { blade: nop, thud: nop, crit: nop, streakUp: nop, cloudLaunch: nop, zap: nop, whoosh: nop, slice: nop, launch: nop, frost: nop, rainbowHit: nop, rainbowBurst: nop, fanfare: nop, gameOver: nop, restart: nop, dispose: nop };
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
  // Blade hum: one voice per hand that never stops while the game runs: wind
  // noise through a band-pass plus two low detuned saws, loudness and pitch
  // following the hand's speed (silent when still), heard at the hand.
  const blades = {}, bladeEmitters = [];
  function bladeVoice(side) {
    if (blades[side]) return blades[side];
    let anchor = null, dest = flat;
    if (emitters.length) {
      anchor = new Group(); parent.add(anchor);
      const g = ctx.createGain(); g.gain.value = 1.4;
      const pa = new PositionalAudio(L); pa.setRefDistance(0.5); pa.setRolloffFactor(1); pa.setNodeSource(g); anchor.add(pa);
      bladeEmitters.push({ anchor, pa, g }); dest = g;
    }
    const n = ctx.createBufferSource(); n.buffer = noise; n.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.6; bp.frequency.value = 700;
    const ng = ctx.createGain(); ng.gain.value = 0;
    n.connect(bp).connect(ng).connect(dest);
    const base = side === 'left' ? 82 : 98;
    const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(); o1.type = o2.type = 'sawtooth'; o1.frequency.value = base; o2.frequency.value = base * 1.012;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 400; lp.Q.value = 2;
    const og = ctx.createGain(); og.gain.value = 0;
    o1.connect(lp); o2.connect(lp); lp.connect(og).connect(dest);
    n.start(); o1.start(); o2.start();
    for (const x of [n, o1, o2]) live.add(x);
    return (blades[side] = { anchor, n, bp, ng, o1, o2, lp, og, base });
  }
  return {
    // every frame: hand speed (m/s) and where it is; power 1..4 (the streak) makes it fiercer
    blade(side, speed, p, power = 1) {
      const v = bladeVoice(side), t = ctx.currentTime;
      if (v.anchor && p) v.anchor.position.set(p.x, p.y, p.z);
      const k = Math.max(0, Math.min(1, (speed - 0.35) / 2.6)), pw = 1 + (power - 1) * 0.18;
      v.ng.gain.setTargetAtTime(0.09 * k * k * pw, t, 0.03);
      v.bp.frequency.setTargetAtTime(500 + 2600 * k * pw, t, 0.03);
      v.og.gain.setTargetAtTime(0.03 * k * pw, t, 0.04);
      v.lp.frequency.setTargetAtTime(300 + 1500 * k, t, 0.04);
      v.o1.frequency.setTargetAtTime(v.base * (1 + 0.6 * k) * pw, t, 0.05); v.o2.frequency.setTargetAtTime(v.base * 1.012 * (1 + 0.6 * k) * pw, t, 0.05);
    },
    // airy whoosh when a hand moves fast; k 0..1 how fast
    whoosh(k = 0.5, p) { at(p); hiss({ f: 500 + 900 * k, f2: 2400 + 1600 * k, q: 0.8, a: 0.05, d: 0.22, peak: 0.025 + 0.035 * k }); },
    // The cut, in three layers: a bright metal "shhing", a meaty chop (deeper
    // for heavy fruit) and a wet sound of its own for each kind of fruit; then
    // a pentatonic note that climbs with the streak (and a chord for a combo).
    slice(combo = 1, p, kind = 'squish', mass = 1, streak = 0) {
      at(p);
      // shhing: a very short bright hiss and an inharmonic metal ring
      hiss({ f: 7000, q: 0.7, type: 'highpass', d: 0.05, peak: 0.09 });
      const ring = 1 + Math.random() * 0.06;
      [2380, 3517, 5240].forEach((f, i) => tone({ f: f * ring, f2: f * ring * 0.97, d: 0.16 + i * 0.05, peak: 0.028 / (i + 1) }));
      // chop
      const low = 1 / Math.sqrt(mass);
      tone({ f: 210 * low, f2: 55 * low, d: 0.11 + 0.04 * mass, peak: 0.16 });
      hiss({ f: 900 * low, f2: 200, q: 0.8, type: 'lowpass', d: 0.06, peak: 0.1 });
      // the fruit's own wet sound
      if (kind === 'thunk') { hiss({ f: 1400, f2: 180, q: 1.5, type: 'lowpass', d: 0.28, peak: 0.16 }); tone({ f: 95, f2: 48, d: 0.2, peak: 0.14 }); }
      else if (kind === 'spray') { hiss({ f: 3000, f2: 7000, q: 0.9, type: 'highpass', a: 0.01, d: 0.3, peak: 0.07 }); hiss({ f: 1600, f2: 500, q: 2.5, d: 0.12, peak: 0.1 }); }
      else if (kind === 'crack') { hiss({ f: 2600, q: 5, d: 0.03, peak: 0.16 }); hiss({ f: 1800, q: 6, at: 0.025, d: 0.03, peak: 0.1 }); hiss({ f: 500, f2: 260, q: 1.2, type: 'lowpass', at: 0.05, d: 0.35, peak: 0.07 }); }
      else if (kind === 'ice') { [4186, 5274, 6272].forEach((f, i) => tone({ f, at: i * 0.02, d: 0.3, peak: 0.03 })); hiss({ f: 6000, q: 3, d: 0.2, peak: 0.05 }); }
      else { hiss({ f: 1500, f2: 320, q: 2.4, d: 0.15, peak: 0.13 }); }
      const i = Math.min(PENTA.length - 1, combo >= 2 ? 2 + combo + Math.min(3, Math.floor(streak / 6)) : (note = (note + 1 + Math.floor(Math.random() * 2)) % 5) + Math.min(4, Math.floor(streak / 5)));
      marimba(PENTA[i] / 2, 0.012, 0.1);
      if (combo >= 2) { marimba(PENTA[Math.max(0, i - 2)] / 2, 0.04, 0.07); marimba(PENTA[Math.min(PENTA.length - 1, i + 2)] / 2, 0.08, 0.07); }
    },
    // a critical cut: a bigger ringing "KSHING", a bell and a deep drop
    crit(p) {
      at(p);
      hiss({ f: 5000, f2: 9000, q: 0.6, type: 'highpass', d: 0.18, peak: 0.12 });
      [1760, 2637, 3520, 5274].forEach((f, i) => tone({ f, f2: f * 0.985, at: 0.01 + i * 0.015, d: 0.6, peak: 0.04 }));
      tone({ f: 110, f2: 40, at: 0.02, d: 0.45, peak: 0.2 });
    },
    // the streak multiplier goes up (level 2..4)
    streakUp(level, p) {
      at(p);
      [0, 2, 4].forEach((k, i) => tone({ f: PENTA[Math.min(PENTA.length - 1, k + level * 2)], type: 'triangle', at: i * 0.06, d: 0.35, peak: 0.07 }));
      hiss({ f: 800, f2: 6000, q: 1, a: 0.12, d: 0.2, peak: 0.04 });
    },
    // a heavy half lands on the floor
    thud(mass = 1, p) {
      at(p);
      tone({ f: 120 / Math.sqrt(mass), f2: 50, d: 0.12, peak: Math.min(0.12, 0.04 * mass) });
      hiss({ f: 400, q: 0.8, type: 'lowpass', d: 0.07, peak: Math.min(0.08, 0.03 * mass) });
    },
    // the Storm Cloud drifts in: a far grumbling rumble and a grumpy "hmph"
    cloudLaunch(p) {
      at(p);
      hiss({ f: 160, f2: 90, q: 0.7, type: 'lowpass', a: 0.25, d: 1.3, peak: 0.2 });
      tone({ f: 70, f2: 45, a: 0.2, d: 1.0, peak: 0.08, vib: 8, vibF: 9 });
      tone({ f: 330, f2: 220, type: 'triangle', at: 0.5, d: 0.25, peak: 0.05, vib: 20, vibF: 22 });
    },
    // touched: an electric zap, a crack of thunder and a patter of rain
    zap(p) {
      at(p);
      tone({ f: 58, type: 'sawtooth', d: 0.35, peak: 0.08, vib: 30, vibF: 60 });
      tone({ f: 1200, f2: 300, type: 'square', d: 0.12, peak: 0.03 });
      for (let i = 0; i < 6; i++) hiss({ f: 3000 + Math.random() * 3000, q: 4, at: Math.random() * 0.25, d: 0.02, peak: 0.08 });
      hiss({ f: 800, f2: 120, q: 0.6, type: 'lowpass', at: 0.08, d: 0.9, peak: 0.22 });
      hiss({ f: 5000, q: 0.5, type: 'highpass', at: 0.3, a: 0.2, d: 1.2, peak: 0.03 });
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
      for (const v of Object.values(blades)) for (const x of [v.n, v.o1, v.o2]) { try { x.stop(); } catch { /* stopped */ } }
      for (const e of [...emitters, ...bladeEmitters]) { try { e.pa.disconnect(); } catch { /* not connected */ } try { e.g.disconnect(); } catch { /* gone */ } e.anchor.removeFromParent(); }
    },
  };
}
