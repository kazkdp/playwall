// Beat Flow's groove engine: a nonstop 112 BPM synth-pop track made live with
// Web Audio (no audio files, no network). A lookahead scheduler queues every
// 16th note ~0.25 s ahead on the audio clock (pump(), called each frame), and
// the game's beat clock is pulled onto the audio clock (clock()), so what you
// see lands on what you hear.
// Always on: four-on-the-floor kick, a bouncy bassline over C-G-Am-F,
// off-beat hats and claps. The song's sections change the mix (Chill Wave
// halves the kick, Build rolls the snare, Drop doubles the hats) and the
// player's flow adds layers (pad, bells, octave bass, shimmer).
// Interactive stems: each hand has its own lead arpeggio, always in key with
// the chord, that opens up (gain and filter) while that hand rides a rail and
// plays from the hand (3D). Taiko slaps, jelly boings and the like play from
// where they happen through a small pool of three.js PositionalAudio emitters
// on the SDK player's AudioListener (the SDK's AudioSource only plays files).
// Without a listener everything falls back to stereo on the wall's shared
// context. The music bus goes through a DynamicsCompressor so Quest 3's
// speakers sound punchy and loud without clipping.
// dispose() stops every sound and disconnects every node; the AudioContext is
// shared with the wall (and the SDK), so it is left open.
import { Group, PositionalAudio } from '@iwsdk/core';
import { audioOut } from '../kit.js';
import { BEAT, BAR } from './logic.js';

const STEP = BEAT / 4, LOOK = 0.25, EMITTERS = 6;
const mtof = m => 440 * 2 ** ((m - 69) / 12);
// C - G - Am - F: bass root and the chord's tones (midi)
export const CHORDS = [
  { root: 36, tones: [60, 64, 67] }, { root: 43, tones: [59, 62, 67] },
  { root: 45, tones: [57, 60, 64] }, { root: 41, tones: [57, 60, 65] },
];
export const chordAt = musicT => CHORDS[((Math.floor(musicT / BAR) % 4) + 4) % 4];
const BASS = [0, 0, 12, 0, 0, 12, 0, 7];          // 8ths: bouncy octaves
const ARP = [0, 1, 2, 3, 2, 1, 0, 2];             // 16ths over chord tones (3 = top + 12)
// section mixes
const MIX = {
  idle:   { kick: 1, half: false, hat: 0.7, clap: 0.8, bass: 0.85, pad: 0.6, roll: false, hat16: false },
  warmup: { kick: 1, half: false, hat: 0.7, clap: 0.7, bass: 0.8, pad: 0.4, roll: false, hat16: false },
  groove: { kick: 1, half: false, hat: 0.85, clap: 0.9, bass: 1, pad: 0.6, roll: false, hat16: false },
  build:  { kick: 1, half: false, hat: 0.9, clap: 0.9, bass: 1, pad: 0.8, roll: true, hat16: false },
  drop:   { kick: 1.1, half: false, hat: 1, clap: 1, bass: 1.1, pad: 0.8, roll: false, hat16: true },
  chill:  { kick: 0.8, half: true, hat: 0.5, clap: 0.5, bass: 0.6, pad: 1, roll: false, hat16: false },
  peak:   { kick: 1.1, half: false, hat: 1, clap: 1, bass: 1.1, pad: 1, roll: false, hat16: true },
};

// parent: the room group (wall coordinates); listener(): the SDK AudioListener or null.
export function createBeatAudio({ parent = null, listener = null } = {}) {
  let L = null;
  try { L = typeof listener === 'function' ? listener() : listener; } catch { L = null; }
  const shared = audioOut();
  const ctx = L?.context ?? shared?.ctx ?? null;
  const nop = () => {};
  if (!ctx) {
    return { clock: t => t, pump: nop, setSection: nop, setFlow: nop, ride: nop, taiko: nop, clapDrop: nop, duckDrop: nop, curtain: nop, boing: nop, flowUp: nop, finale: nop, running: () => false, dispose: nop };
  }
  let noise = shared?.ctx === ctx ? shared.noise : null;
  if (!noise) {
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const nodes = [];                       // long-lived nodes, disconnected on dispose
  const keep = n => { nodes.push(n); return n; };
  // master: music + flat effects -> compressor -> makeup -> speakers
  const comp = keep(ctx.createDynamicsCompressor());
  comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
  const makeup = keep(ctx.createGain()); makeup.gain.value = 1.5;
  comp.connect(makeup); makeup.connect(ctx.destination);
  const music = keep(ctx.createGain()); music.gain.value = 0.8; music.connect(comp);
  const flat = keep(ctx.createGain()); flat.gain.value = 0.9; flat.connect(comp);

  // 3D emitters (one-shots), and one per hand for the lead stems
  const spatial = !!(L && parent);
  const emitters = [], anchors = [];
  const emitter = () => {
    const anchor = new Group(); parent.add(anchor); anchors.push(anchor);
    const g = keep(ctx.createGain()); g.gain.value = 1.4;
    const pa = new PositionalAudio(L); pa.setRefDistance(0.8); pa.setRolloffFactor(1); pa.setNodeSource(g);
    anchor.add(pa);
    return { anchor, pa, g };
  };
  if (spatial) for (let i = 0; i < EMITTERS; i++) emitters.push(emitter());
  const lead = {};
  for (const side of ['left', 'right']) {
    const gain = keep(ctx.createGain()); gain.gain.value = 0;
    const filt = keep(ctx.createBiquadFilter()); filt.type = 'lowpass'; filt.frequency.value = 500; filt.Q.value = 6;
    gain.connect(filt);
    let e = null;
    if (spatial) { e = emitter(); filt.connect(e.g); } else filt.connect(flat);
    lead[side] = { gain, filt, e, on: false, offT: -9 };
  }
  let nextE = 0;
  const at = p => {
    if (!spatial || !p) return flat;
    const e = emitters[nextE]; nextE = (nextE + 1) % emitters.length;
    e.anchor.position.set(p.x, p.y, p.z);
    return e.g;
  };

  // ---- voices ----
  const live = new Set();
  const track = n => { live.add(n); n.onended = () => { live.delete(n); try { n.disconnect(); } catch { /* gone */ } }; return n; };
  const env = (g, t, a, d, peak) => {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    return t + a + d + 0.03;
  };
  function osc(dest, t, { f, f2, glide, type = 'sine', a = 0.004, d = 0.2, peak = 0.2, detune = 0, lp = 0, lp2 = 0, q = 1 }) {
    const o = track(ctx.createOscillator()), g = ctx.createGain();
    o.type = type; o.detune.value = detune; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + (glide ?? a + d));
    let tail = g;
    if (lp) {
      const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.Q.value = q; fl.frequency.setValueAtTime(lp, t);
      if (lp2) fl.frequency.exponentialRampToValueAtTime(lp2, t + a + d);
      o.connect(fl); fl.connect(g); tail = g;
    } else o.connect(g);
    tail.connect(dest);
    o.start(t); o.stop(env(g, t, a, d, peak));
    return o;
  }
  function hiss(dest, t, { type = 'bandpass', f = 1500, f2 = 0, q = 1, a = 0.002, d = 0.1, peak = 0.2, off = 0 }) {
    const s = track(ctx.createBufferSource()), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise; s.loop = true; fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t);
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + a + d);
    s.connect(fl); fl.connect(g); g.connect(dest);
    s.start(t, off); s.stop(env(g, t, a, d, peak));
  }
  const kick = (t, k) => { osc(music, t, { f: 155, f2: 44, glide: 0.11, a: 0.002, d: 0.34, peak: 0.95 * k }); hiss(music, t, { type: 'highpass', f: 2500, d: 0.012, peak: 0.18 * k }); };
  const clapHit = (t, k) => { for (let i = 0; i < 3; i++) hiss(music, t + i * 0.011, { f: 1300, q: 0.8, d: i === 2 ? 0.16 : 0.012, peak: 0.32 * k, off: i * 0.1 }); };
  const hat = (t, k, open) => hiss(music, t, { type: 'highpass', f: 7600, d: open ? 0.09 : 0.035, peak: 0.13 * k, off: Math.random() * 0.5 });
  const bassNote = (t, m, k) => osc(music, t, { type: 'sawtooth', f: mtof(m), a: 0.006, d: 0.19, peak: 0.26 * k, lp: 1400, lp2: 220, q: 4 });
  const padChord = (t, ch, k) => { for (let i = 0; i < 3; i++) osc(music, t, { type: 'triangle', f: mtof(ch.tones[i]), a: 0.35, d: BAR - 0.3, peak: 0.035 * k, detune: (i - 1) * 7 }); };
  const bell = (t, m, k, dest = music) => { osc(dest, t, { f: mtof(m), a: 0.003, d: 0.5, peak: 0.06 * k }); osc(dest, t, { f: mtof(m + 19), a: 0.003, d: 0.25, peak: 0.02 * k }); };
  const crash = (t, k, dest = music) => hiss(dest, t, { type: 'highpass', f: 4200, f2: 2600, d: 1.6, peak: 0.22 * k, q: 0.5 });

  // ---- clock & scheduler ----
  let zero = null, nextStep = 0, mix = MIX.idle, flow = 0, musicNow = 0;
  const latency = () => (ctx.outputLatency || ctx.baseLatency || 0);
  function running() { return ctx.state === 'running'; }
  // The game's beat clock, nudged onto the audio clock while audio runs (a
  // stalled or suspended context leaves the game's own clock in charge).
  function clock(musicT) {
    if (!running()) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); zero = null; return musicT; }
    const now = ctx.currentTime - latency();
    if (zero === null) zero = now - musicT;
    const err = now - zero - musicT;
    if (Math.abs(err) > 0.25) { zero = now - musicT; return musicT; }
    return musicT + err * 0.08;
  }
  function playStep(n, t) {
    const s = n % 16, bar = Math.floor(n / 16), ch = CHORDS[bar % 4];
    const m = mix;
    if (s % 4 === 0 && (!m.half || s % 8 === 0)) kick(t, m.kick);
    if (s === 4 || s === 12) clapHit(t, m.clap);
    if (s % 4 === 2) hat(t, m.hat, true);
    else if ((m.hat16 || flow >= 3) && s % 2 === 1) hat(t, m.hat * 0.45, false);
    if (s % 2 === 0) {
      const i = (s / 2) % 8;
      bassNote(t, ch.root + BASS[i], m.bass * (i % 3 === 0 ? 1 : 0.8));
      if (flow >= 3 && i % 4 === 2) bassNote(t, ch.root + 24, m.bass * 0.35);
    }
    if (s === 0 && m.pad > 0) padChord(t, ch, m.pad * (flow >= 1 ? 1.4 : 1));
    if (flow >= 2 && (s === 6 || s === 14)) bell(t, ch.tones[(bar + s) % 3] + 12, 1);
    if (flow >= 4 && s % 2 === 0) bell(t, ch.tones[(s / 2) % 3] + 24, 0.45);
    if (m.roll && bar % 4 === 3 && s >= 8) hiss(music, t, { f: 1800, q: 0.7, d: 0.06, peak: 0.05 + 0.03 * (s - 8) });
    // lead arpeggios: always in key; audible only while a hand rides (or just let go)
    for (const side of ['left', 'right']) {
      const ld = lead[side];
      if (!ld.on && musicNow - ld.offT > 1.2) continue;
      const k = ARP[s % 8], tone = k === 3 ? ch.tones[2] + 12 : ch.tones[k];
      const mm = tone + (side === 'right' ? 12 : 0);
      osc(ld.gain, t, { type: 'sawtooth', f: mtof(mm), a: 0.004, d: 0.14, peak: 0.16, detune: -6 });
      osc(ld.gain, t, { type: 'square', f: mtof(mm), a: 0.004, d: 0.1, peak: 0.06, detune: 7 });
    }
  }
  function pump(musicT) {
    musicNow = musicT;
    const ok = running() && zero !== null;
    while (nextStep * STEP < musicT + LOOK) {
      const st = nextStep * STEP;
      if (ok && st >= musicT - 0.02) playStep(nextStep, zero + st + latency());
      nextStep++;
    }
  }
  const nowT = () => ctx.currentTime + 0.005;
  const curChord = () => chordAt(musicNow);

  return {
    clock, pump, running,
    setSection(name) { mix = MIX[name] ?? MIX.idle; },
    setFlow(level) { flow = level; },
    // a hand riding a rail (on) at p: opens its lead stem, heard from the hand
    ride(side, on, p, amount = 1) {
      const ld = lead[side]; if (!ld) return;
      const t = ctx.currentTime;
      if (on !== ld.on) {
        ld.on = on; if (!on) ld.offT = musicNow;
        ld.gain.gain.setTargetAtTime(on ? 0.9 : 0, t, on ? 0.05 : 0.25);
        ld.filt.frequency.setTargetAtTime(on ? 2400 + 2600 * amount : 450, t, on ? 0.12 : 0.3);
      }
      if (ld.e && p) ld.e.anchor.position.set(p.x, p.y, p.z);
    },
    taiko(p, perfect) {
      const t = nowT(), d = at(p), ch = curChord();
      osc(d, t, { f: 130, f2: 52, glide: 0.16, a: 0.002, d: 0.42, peak: 1.0 });
      osc(d, t, { type: 'triangle', f: 210, f2: 120, glide: 0.08, a: 0.002, d: 0.12, peak: 0.35 });
      hiss(d, t, { type: 'lowpass', f: 900, d: 0.07, peak: 0.6 });
      bell(t, ch.tones[Math.floor(Math.random() * 3)] + 12, perfect ? 2.2 : 1.6, d);
    },
    clapDrop(p) {
      const t = nowT(), ch = curChord();
      crash(t, 1.3, flat);
      hiss(at(p), t, { f: 1600, q: 0.6, d: 0.2, peak: 0.6 });
      for (const m of [ch.root + 12, ...ch.tones]) for (const det of [-7, 7]) osc(flat, t, { type: 'sawtooth', f: mtof(m), a: 0.09, d: 1.3, peak: 0.07, detune: det, lp: 500, lp2: 3200, q: 2 });
    },
    duckDrop() {
      const t = nowT();
      osc(flat, t, { f: 120, f2: 30, glide: 0.8, a: 0.01, d: 0.9, peak: 1.0 });
      hiss(flat, t, { type: 'lowpass', f: 2400, f2: 150, d: 0.8, peak: 0.35 });
      const ch = curChord();
      for (let i = 0; i < 5; i++) bell(t + 0.12 + i * 0.07, ch.tones[i % 3] + 12 + (i >= 3 ? 12 : 0), 1.3, flat);
    },
    curtain(p) {
      const t = nowT();
      hiss(at(p), t, { f: 600, f2: 3000, q: 1.2, a: 0.05, d: 0.35, peak: 0.25 });
      const ch = curChord(); bell(t + 0.1, ch.tones[2] + 12, 1.4, flat); bell(t + 0.2, ch.tones[0] + 24, 1.2, flat);
    },
    // touching a beam: a funny rubbery boing (never a buzzer)
    boing(p, k = 1) {
      const t = nowT(), d = at(p), o = track(ctx.createOscillator()), g = ctx.createGain();
      const lfo = track(ctx.createOscillator()), lg = ctx.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(170, t); o.frequency.linearRampToValueAtTime(430, t + 0.08); o.frequency.exponentialRampToValueAtTime(150, t + 0.5);
      lfo.frequency.value = 17; lg.gain.value = 34; lfo.connect(lg); lg.connect(o.frequency);
      o.connect(g); g.connect(d);
      const end = env(g, t, 0.01, 0.5, 0.32 * k);
      o.start(t); o.stop(end); lfo.start(t); lfo.stop(end);
    },
    flowUp(level) {
      const t = nowT(), ch = curChord();
      for (let i = 0; i <= Math.min(4, level + 1); i++) bell(t + i * 0.06, ch.tones[i % 3] + 12 + (i >= 3 ? 12 : 0), 1.2, flat);
      hiss(flat, t, { f: 3000, f2: 9000, q: 0.8, a: 0.1, d: 0.3, peak: 0.08 });
    },
    finale(best) {
      const t = nowT(), ch = CHORDS[0];
      crash(t, 1.4, flat);
      [0, 1, 2, 3, 4, 5].forEach(i => bell(t + i * 0.11, ch.tones[i % 3] + 12 * (1 + Math.floor(i / 3)), best ? 2 : 1.4, flat));
      for (const m of ch.tones) osc(flat, t + 0.66, { type: 'sawtooth', f: mtof(m), a: 0.1, d: 1.6, peak: 0.07, lp: 600, lp2: 3000 });
    },
    dispose() {
      for (const n of live) { try { n.onended = null; n.stop(); } catch { /* not started */ } try { n.disconnect(); } catch { /* gone */ } }
      live.clear();
      for (const n of nodes) { try { n.disconnect(); } catch { /* gone */ } }
      for (const a of anchors) { for (const c of a.children) { try { c.disconnect?.(); } catch { /* gone */ } } a.removeFromParent(); }
    },
  };
}
