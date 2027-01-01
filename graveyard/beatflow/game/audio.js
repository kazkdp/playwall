// Beat Flow's interactive stem-completion music engine: three kid-friendly
// procedural tracks synthesized live with Web Audio (no audio files, no network).
// True stem completion (inspired by Fantasia: Music Evolved, Sound Shapes & Rez):
//   - The backing band keeps a warm, cozy foundation (kick, bass, light chords).
//   - Rails own the song's HERO INSTRUMENT stem: riding a rail blooms that song's
//     unique lead voice right out of your hand in 3D; missing or letting go drops
//     it out cleanly (zero harsh off-key notes or buzzers!).
//   - Riding both rails at once unlocks a shimmering Harmony Voice above the lead.
//   - Drums own the backbeat: during drum phrases the backing snare steps aside
//     so every kid slap (quantized cleanly onto the beat!) completes the groove.
//   - Flow levels 0-4 layer extra orchestra parts (warm pad -> shakers -> sparkle
//     counter-melody bells -> buoyant octave party bass).
// Three distinct songs & hero instruments (gentle kid-friendly tempos):
//   1. Neon Bounce (108 BPM, C-G-Am-F)       -> Starlight Synth + Pop Drums
//   2. Starlight Strings (102 BPM, Dm-G-C-Am)-> Bowed Violin & Cello + Marimba
//   3. Rainbow Bells (116 BPM, Am-F-C-G)     -> Sparkle Bells & Flute + Party Drums
import { Group, PositionalAudio } from '@iwsdk/core';
import { audioOut } from '../kit.js';
import { BEAT, BAR } from './logic.js';

const LOOK = 0.25, EMITTERS = 6;
const SIDES = ['left', 'right'];
const mtof = m => 440 * 2 ** ((m - 69) / 12);
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
// 'E5' -> midi; anything else ('.', '-') -> null
export const midi = s => { const m = /^([A-G])(#|b)?(\d)$/.exec(s); return m ? 12 * (+m[3] + 1) + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) : null; };
// a 4-bar melody in eighths ('|' between bars) -> 64 sixteenths of midi note-ons or null
function melody(str) {
  const out = new Array(64).fill(null);
  str.split('|').forEach((bar, b) => bar.trim().split(/\s+/).forEach((x, i) => { out[b * 16 + i * 2] = midi(x); }));
  return out;
}
const pat = s => [...s].map(c => (c === 'x' ? 1 : c === 'o' ? 0.55 : 0));
const _ = null;

export const TRACKS = [
  {
    name: 'Neon Bounce', instrument: 'Starlight Synth', bpm: 108,
    bass: 'saw', chordsound: 'supersaw', lead: 'synth', drumStyle: 'pop',
    palette: { skyTop: 0x050819, skyHorizon: 0x161b48, floorNear: 0x070a1c, floorFar: 0x121942, haloHex: 0x8a7bff },
    chords: [{ root: 36, tones: [60, 64, 67] }, { root: 43, tones: [59, 62, 67] }, { root: 45, tones: [57, 60, 64] }, { root: 41, tones: [57, 60, 65] }],
    kick: pat('x...x...x...x...'), snare: pat('....x.......x...'), hat: pat('..x...x...x...x.'), shaker: pat('xoxoxoxoxoxoxoxo'),
    bassline: [0, _, 0, 12, _, 0, 12, _, 0, _, 0, 12, _, 7, 12, _],
    stab: pat('..x...x...x..x.x'),
    melody: melody('E5 . G5 E5 C6 . G5 . | D5 . G5 D5 B5 . G5 . | C5 . E5 A5 C6 . A5 E5 | F5 . A5 . C6 . A5 G5'),
    chorus: melody('C6 . E6 D6 C6 . G5 . | B5 . D6 C6 B5 . G5 . | A5 . C6 E6 D6 . C6 A5 | A5 . C6 F6 E6 . D6 C6'),
  },
  {
    name: 'Starlight Strings', instrument: 'Bowed Violin', bpm: 102,
    bass: 'pluck', chordsound: 'clav', lead: 'violin', drumStyle: 'marimba',
    palette: { skyTop: 0x11061c, skyHorizon: 0x34133c, floorNear: 0x12081e, floorFar: 0x2c1238, haloHex: 0xd96bff },
    chords: [{ root: 38, tones: [62, 65, 69] }, { root: 43, tones: [59, 62, 65] }, { root: 36, tones: [60, 64, 67] }, { root: 45, tones: [57, 60, 64] }],
    kick: pat('x.....x...x.....'), snare: pat('....x..o....x..o'), hat: pat('x.x.x.x.x.x.x.x.'), shaker: pat('.o.o.o.o.o.o.o.o'),
    bassline: [0, _, _, 12, _, _, 0, _, _, 0, 10, _, 12, _, 7, _],
    stab: pat('.x.x..x..x.x..x.'),
    melody: melody('A5 . - F5 G5 A5 . C6 | B5 . G5 . F5 D5 . - | E5 . G5 . B5 . C6 B5 | A5 . E5 . G5 . A5 -'),
    chorus: melody('D6 . - C6 A5 F5 . A5 | B5 . D6 . F6 D6 . B5 | C6 . E6 . G6 . E6 C6 | E6 . C6 . A5 . C6 E6'),
  },
  {
    name: 'Rainbow Bells', instrument: 'Sparkle Bells', bpm: 116,
    bass: 'square', chordsound: 'arp', lead: 'bells', drumStyle: 'party',
    palette: { skyTop: 0x04121d, skyHorizon: 0x12384c, floorNear: 0x051420, floorFar: 0x0e2f42, haloHex: 0xffc830 },
    chords: [{ root: 45, tones: [57, 60, 64] }, { root: 41, tones: [57, 60, 65] }, { root: 36, tones: [55, 60, 64] }, { root: 43, tones: [55, 59, 62] }],
    kick: pat('x...x...x...x.x.'), snare: pat('....x.......x...'), hat: pat('x.xxx.xxx.xxx.xx'), shaker: pat('x.o.x.o.x.o.x.o.'),
    bassline: [0, 12, 0, 12, 0, 12, 0, 12, 0, 12, 0, 12, 0, 12, 7, 12],
    stab: pat('x.x.x.x.x.x.x.x.'),
    melody: melody('A5 C6 E6 C6 A5 . E5 . | F5 A5 C6 A5 F5 . C6 . | G5 C6 E6 C6 G5 . E6 . | G5 B5 D6 B5 G5 . D6 B5'),
    chorus: melody('E6 . C6 E6 A6 . E6 C6 | F6 . C6 F6 A6 . F6 C6 | G6 . E6 C6 E6 . G6 E6 | D6 . B5 D6 G6 . D6 B5'),
  },
  {
    name: 'Groove Floor', instrument: 'Funky Brass & Bass', bpm: 118,
    bass: 'funk', chordsound: 'funkclav', lead: 'brass', drumStyle: 'disco',
    palette: { skyTop: 0x051512, skyHorizon: 0x163826, floorNear: 0x061614, floorFar: 0x123026, haloHex: 0x4dff6b },
    chords: [{ root: 40, tones: [64, 67, 71] }, { root: 45, tones: [61, 64, 69] }, { root: 36, tones: [60, 64, 67] }, { root: 47, tones: [63, 66, 71] }],
    kick: pat('x...x...x...x...'), snare: pat('....x.......x..o'), hat: pat('x.x.x.x.x.x.x.x.'), shaker: pat('xoxoxoxoxoxoxoxo'),
    bassline: [0, _, 12, 0, _, 12, _, 7, 0, _, 12, _, 0, 7, 10, 12],
    stab: pat('..x..x..x.x..x..'),
    melody: melody('E5 . G5 . B5 G5 E5 . | A5 . G5 E5 C#5 . E5 . | C5 . E5 G5 B5 . G5 . | B5 . A5 F#5 D#5 . F#5 B5'),
    chorus: melody('E6 . D6 B5 G5 . B5 E6 | E6 . C#6 A5 E5 . A5 C#6 | G6 . E6 C6 G5 . C6 E6 | F#6 . D#6 B5 F#5 . B5 D#6'),
  },
];
export const chordAt = (track, musicT) => track.chords[((Math.floor(musicT / BAR) % 4) + 4) % 4];

// section mixes: cozy foundation levels, kick every beat or half, filter
const MIX = {
  idle:   { kick: 0.95, half: false, snare: 0.7, hat: 0.65, bass: 0.85, chord: 0.55, pad: 0.5, lp: 18000 },
  warmup: { kick: 0.95, half: false, snare: 0.65, hat: 0.65, bass: 0.85, chord: 0.5, pad: 0.4, lp: 18000 },
  groove: { kick: 1.0, half: false, snare: 0.85, hat: 0.8, bass: 1.0, chord: 0.72, pad: 0.55, lp: 18000 },
  build:  { kick: 1.0, half: false, snare: 0.85, hat: 0.85, bass: 1.0, chord: 0.82, pad: 0.7, lp: 18000 },
  drop:   { kick: 1.1, half: false, snare: 0.95, hat: 0.95, bass: 1.1, chord: 0.92, pad: 0.8, lp: 18000 },
  chill:  { kick: 0.75, half: true, snare: 0.45, hat: 0.45, bass: 0.6, chord: 0.48, pad: 1.0, lp: 3200 },
  floor:  { kick: 1.2, half: false, snare: 0.55, hat: 0.5, bass: 1.15, chord: 0, pad: 0, lp: 18000 },
  peak:   { kick: 1.1, half: false, snare: 0.95, hat: 0.95, bass: 1.1, chord: 0.95, pad: 1.0, lp: 18000 },
};

// parent: the room group (wall coordinates); listener(): the SDK AudioListener or null.
export function createBeatAudio({ parent = null, listener = null } = {}) {
  let L = null;
  try { L = typeof listener === 'function' ? listener() : listener; } catch { L = null; }
  const shared = audioOut();
  const ctx = L?.context ?? shared?.ctx ?? null;
  const nop = () => {};
  if (!ctx) {
    let stubT = TRACKS[0];
    return {
      clock: t => t, pump: nop, restart: nop, seek: nop, ready: () => true, timeOf: () => null,
      setHarmony: nop, setDrumCue: nop, setRailSoon: nop, dive: nop, lock: nop, pearl: nop,
      setTrack(i) { stubT = TRACKS[((i % TRACKS.length) + TRACKS.length) % TRACKS.length]; },
      setSection: nop, setFlow: nop, ride: nop, taiko: nop, clapDrop: nop, poseHit: nop, poseMiss: nop, failWindDown: nop,
      countIn: nop, previewTrack: nop, chimeHit: nop, swipeHit: nop, setStretch: nop, stretchSnap: nop,
      flowUp: nop, finale: nop, riser: nop, drop: nop, thump: nop, stomp: nop, jumpClear: nop, jumpMiss: nop,
      launch: nop, running: () => false, get track() { return stubT; }, dispose: nop,
    };
  }
  let noise = shared?.ctx === ctx ? shared.noise : null;
  if (!noise) {
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const nodes = [];
  const keep = x => { nodes.push(x); return x; };

  // Master chain: warm mix -> compressor -> speakers (punchy on Quest 3, never harsh)
  const comp = keep(ctx.createDynamicsCompressor());
  comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 3.8; comp.attack.value = 0.004; comp.release.value = 0.22;
  const makeup = keep(ctx.createGain()); makeup.gain.value = 1.48;
  comp.connect(makeup); makeup.connect(ctx.destination);
  const lp = keep(ctx.createBiquadFilter()); lp.type = 'lowpass'; lp.frequency.value = 18000; lp.Q.value = 0.7; lp.connect(comp);
  const music = keep(ctx.createGain()); music.gain.value = 0.76; music.connect(lp);
  const pump = keep(ctx.createGain()); pump.gain.value = 1; pump.connect(music);
  const flat = keep(ctx.createGain()); flat.gain.value = 0.92; flat.connect(comp);

  // 3D spatial emitters for hand-owned lead stems & interactive hits
  const spatial = !!(L && parent);
  const emitters = [], anchors = [];
  const emitter = () => {
    const anchor = new Group(); parent.add(anchor); anchors.push(anchor);
    const g = keep(ctx.createGain()); g.gain.value = 1.45;
    const pa = new PositionalAudio(L); pa.setRefDistance(0.85); pa.setRolloffFactor(0.95); pa.setNodeSource(g);
    anchor.add(pa);
    return { anchor, pa, g };
  };
  if (spatial) for (let i = 0; i < EMITTERS; i++) emitters.push(emitter());

  // Warm concert-hall reverb gluing the hero instruments & harmonies together
  const verb = keep(ctx.createConvolver());
  {
    const len = Math.floor(ctx.sampleRate * 1.9), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2.8; }
    verb.buffer = ir;
  }
  const verbOut = keep(ctx.createGain()); verbOut.gain.value = 0.30; verb.connect(verbOut); verbOut.connect(comp);
  const toVerb = (node, k) => { const g = keep(ctx.createGain()); g.gain.value = k; node.connect(g); g.connect(verb); };
  toVerb(pump, 0.36); toVerb(flat, 0.16);

  // Clean player-owned lead stem per hand (NO off-key sour path — drops out cleanly when released!)
  const lead = {};
  for (const side of SIDES) {
    const gain = keep(ctx.createGain()); gain.gain.value = 0;
    const filt = keep(ctx.createBiquadFilter()); filt.type = 'lowpass'; filt.frequency.value = 900; filt.Q.value = 1.8;
    gain.connect(filt);
    let e = null;
    if (spatial) { e = emitter(); filt.connect(e.g); } else filt.connect(flat);
    toVerb(filt, 0.45);
    lead[side] = { gain, filt, e, on: false, soon: false, offT: -9 };
  }

  // Dedicated golden Harmony bus (blooms cleanly when riding both rails simultaneously!)
  const harmGain = keep(ctx.createGain()); harmGain.gain.value = 0;
  harmGain.connect(flat);
  toVerb(harmGain, 0.55);

  // Live continuous Arm-Spread Stretch harmonic swell bus (rises smoothly as wingspan widens!)
  const stretchGain = keep(ctx.createGain()); stretchGain.gain.value = 0;
  const stretchFilt = keep(ctx.createBiquadFilter()); stretchFilt.type = 'lowpass'; stretchFilt.frequency.value = 600; stretchFilt.Q.value = 2.4;
  stretchFilt.connect(stretchGain); stretchGain.connect(flat);
  toVerb(stretchGain, 0.58);
  let stretchOscA = null, stretchOscB = null;
  function ensureStretchOscs() {
    if (stretchOscA) return;
    stretchOscA = ctx.createOscillator(); stretchOscB = ctx.createOscillator();
    stretchOscA.type = 'sawtooth'; stretchOscB.type = 'triangle';
    stretchOscA.frequency.value = 261.6; stretchOscB.frequency.value = 392.0;
    stretchOscA.detune.value = -8; stretchOscB.detune.value = 7;
    stretchOscA.connect(stretchFilt); stretchOscB.connect(stretchFilt);
    stretchOscA.start(); stretchOscB.start();
  }

  let nextE = 0;
  const at = p => {
    if (!spatial || !p) return flat;
    const e = emitters[nextE]; nextE = (nextE + 1) % emitters.length;
    e.anchor.position.set(p.x, p.y, p.z);
    return e.g;
  };

  // ---- synthesis voices ----
  const live = new Set();
  const track = x => { live.add(x); x.onended = () => { live.delete(x); try { x.disconnect(); } catch { /* gone */ } }; return x; };
  const env = (g, t, a, d, peak) => {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    return t + a + d + 0.03;
  };
  function osc(dest, t, { f, f2, glide, type = 'sine', a = 0.004, d = 0.2, peak = 0.2, detune = 0, lp: l1 = 0, lp2 = 0, q = 1, bp = 0 }) {
    const o = track(ctx.createOscillator()), g = ctx.createGain();
    o.type = type; o.detune.value = detune; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + (glide ?? a + d));
    if (l1 || bp) {
      const fl = ctx.createBiquadFilter(); fl.type = bp ? 'bandpass' : 'lowpass'; fl.Q.value = q; fl.frequency.setValueAtTime(bp || l1, t);
      if (lp2) fl.frequency.exponentialRampToValueAtTime(lp2, t + a + d);
      o.connect(fl); fl.connect(g);
    } else o.connect(g);
    g.connect(dest);
    o.start(t); o.stop(env(g, t, a, d, peak));
  }
  function hiss(dest, t, { type = 'bandpass', f = 1500, f2 = 0, q = 1, a = 0.002, d = 0.1, peak = 0.2, off = 0 }) {
    const s = track(ctx.createBufferSource()), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise; s.loop = true; fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t);
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + a + d);
    s.connect(fl); fl.connect(g); g.connect(dest);
    s.start(t, off); s.stop(env(g, t, a, d, peak));
  }

  // Expressive Bowed Violin / Cello voice: smooth bow swell + subtle 5.5 Hz vibrato + warm string resonance
  function bowedString(dest, t, m, len, isCello = false) {
    const f = mtof(m);
    const a = isCello ? 0.045 : 0.032;
    const d = Math.max(0.22, Math.min(0.62, len * 1.15));
    const o1 = track(ctx.createOscillator()), o2 = track(ctx.createOscillator());
    const lfo = track(ctx.createOscillator()), lfoG = ctx.createGain();
    const fl = ctx.createBiquadFilter(), body = ctx.createBiquadFilter(), g = ctx.createGain();

    o1.type = 'sawtooth'; o1.frequency.setValueAtTime(f, t); o1.detune.value = -5;
    o2.type = 'triangle'; o2.frequency.setValueAtTime(f, t); o2.detune.value = 6;
    lfo.type = 'sine'; lfo.frequency.value = isCello ? 4.8 : 5.6;
    lfoG.gain.setValueAtTime(0.01, t);
    lfoG.gain.linearRampToValueAtTime(isCello ? 6 : 11, t + a + 0.08);
    lfo.connect(lfoG); lfoG.connect(o1.detune); lfoG.connect(o2.detune);

    // Violin/cello woody resonance peaking + silky lowpass
    body.type = 'peaking'; body.frequency.value = isCello ? 480 : 1250; body.Q.value = 1.6; body.gain.value = 4.5;
    fl.type = 'lowpass'; fl.Q.value = 0.9;
    fl.frequency.setValueAtTime(isCello ? 1200 : 2800, t);
    fl.frequency.exponentialRampToValueAtTime(isCello ? 1800 : 4200, t + a + 0.06);
    fl.frequency.exponentialRampToValueAtTime(isCello ? 900 : 1900, t + a + d);

    o1.connect(body); o2.connect(body); body.connect(fl); fl.connect(g); g.connect(dest);
    const end = env(g, t, a, d, isCello ? 0.16 : 0.145);
    o1.start(t); o2.start(t); lfo.start(t);
    o1.stop(end); o2.stop(end); lfo.stop(end);
  }

  // Sparkle Celesta / Toy Glockenspiel voice: pure crystal fundamental + shimmering harmonic bells
  function sparkleBell(dest, t, m, len, isLow = false) {
    const f = mtof(m);
    const d = Math.max(0.24, Math.min(0.58, len * 1.1));
    if (isLow) {
      // Warm buoyant flute/marimba harmony on left hand
      osc(dest, t, { type: 'triangle', f, a: 0.008, d, peak: 0.17, lp: 2400 });
      osc(dest, t, { type: 'sine', f: f * 2, a: 0.004, d: d * 0.45, peak: 0.055 });
    } else {
      osc(dest, t, { type: 'sine', f, a: 0.002, d, peak: 0.16 });
      osc(dest, t, { type: 'sine', f: f * 2, a: 0.001, d: d * 0.55, peak: 0.085 });
      osc(dest, t, { type: 'triangle', f: f * 3, a: 0.001, d: 0.14, peak: 0.045 });
    }
  }

  // Starlight Synth voice: bright creamy detuned unison saw + crystalline bell top
  function starlightSynth(dest, t, m, len, isLow = false) {
    const f = mtof(m);
    const d = Math.min(0.5, len * 1.05);
    osc(dest, t, { type: 'sawtooth', f, a: 0.008, d, peak: isLow ? 0.13 : 0.125, detune: -9, lp: 4600, lp2: 1800 });
    osc(dest, t, { type: 'sawtooth', f, a: 0.008, d, peak: isLow ? 0.10 : 0.095, detune: 9, lp: 4600, lp2: 1800 });
    if (!isLow) osc(dest, t, { type: 'sine', f: f * 2, a: 0.004, d: d * 0.5, peak: 0.045 });
  }

  // Funky Disco Brass voice: punchy detuned horn ensemble with snappy filter flare
  function funkyBrass(dest, t, m, len, isLow = false) {
    const f = mtof(m);
    const d = Math.max(0.18, Math.min(0.46, len * 0.95));
    osc(dest, t, { type: 'sawtooth', f, a: 0.012, d, peak: isLow ? 0.13 : 0.135, detune: -7, lp: 950, lp2: 3800, q: 2.2 });
    osc(dest, t, { type: 'sawtooth', f, a: 0.014, d, peak: isLow ? 0.10 : 0.105, detune: 7, lp: 950, lp2: 3600, q: 2.0 });
    osc(dest, t, { type: 'triangle', f: f * 0.5, a: 0.01, d: d * 0.85, peak: 0.07, lp: 1400 });
  }

  // Backing rhythm voices
  const kick = (t, k) => {
    osc(music, t, { f: 162, f2: 46, glide: 0.1, a: 0.002, d: 0.34, peak: 0.96 * k });
    osc(music, t, { f: 55, f2: 42, glide: 0.28, a: 0.004, d: 0.28, peak: 0.32 * k });
    osc(music, t, { type: 'triangle', f: 300, f2: 80, glide: 0.03, a: 0.001, d: 0.04, peak: 0.3 * k });
    hiss(music, t, { type: 'highpass', f: 3200, d: 0.01, peak: 0.14 * k });
    pump.gain.cancelScheduledValues(t); pump.gain.setValueAtTime(0.38, t); pump.gain.linearRampToValueAtTime(1, t + BEAT * 0.45);
  };
  const snare = (t, k) => {
    if (k < 0.04) return;
    osc(music, t, { type: 'triangle', f: 200, f2: 148, glide: 0.06, a: 0.001, d: 0.09, peak: 0.32 * k });
    hiss(music, t, { f: 2200, q: 0.7, d: 0.16, peak: 0.30 * k, off: Math.random() * 0.5 });
    hiss(music, t + 0.01, { f: 1100, q: 0.9, d: 0.11, peak: 0.16 * k });
  };
  const hat = (t, k, open) => hiss(music, t, { type: 'highpass', f: 8000, d: open ? 0.09 : 0.028, peak: 0.11 * k, off: Math.random() * 0.5 });
  const shake = (t, k) => hiss(music, t, { f: 6500, q: 1.5, d: 0.04, peak: 0.065 * k, off: Math.random() * 0.5 });

  function bassNote(t, m, k, kind) {
    if (kind === 'saw') osc(music, t, { type: 'sawtooth', f: mtof(m), a: 0.005, d: 0.2, peak: 0.28 * k, lp: 1450, lp2: 240, q: 4.5 });
    else if (kind === 'pluck') { osc(music, t, { type: 'sawtooth', f: mtof(m), a: 0.003, d: 0.16, peak: 0.28 * k, lp: 2200, lp2: 220, q: 5 }); osc(music, t, { f: mtof(m), a: 0.003, d: 0.22, peak: 0.25 * k }); }
    else if (kind === 'funk') {
      // Punchy disco slap bass: bright resonant snap + warm sub punch
      osc(music, t, { type: 'sawtooth', f: mtof(m), a: 0.002, d: 0.17, peak: 0.30 * k, lp: 2900, lp2: 220, q: 6.2 });
      osc(music, t, { type: 'sine', f: mtof(m), a: 0.002, d: 0.20, peak: 0.28 * k });
    } else osc(music, t, { type: 'square', f: mtof(m), a: 0.002, d: 0.11, peak: 0.15 * k, lp: 2100 });
  }
  function chordHit(t, ch, k, kind, step) {
    if (kind === 'supersaw') { for (const m of ch.tones) for (const det of [-12, 0, 12]) osc(pump, t, { type: 'sawtooth', f: mtof(m), a: 0.005, d: 0.17, peak: 0.028 * k, detune: det, lp: 3000, lp2: 950 }); }
    else if (kind === 'clav') { for (const m of ch.tones) osc(pump, t, { type: 'triangle', f: mtof(m), a: 0.004, d: 0.14, peak: 0.042 * k, lp: 2600 }); }
    else if (kind === 'funkclav') { for (const m of ch.tones) osc(pump, t, { type: 'sawtooth', f: mtof(m), a: 0.003, d: 0.11, peak: 0.032 * k, lp: 3600, lp2: 900, q: 2.8 }); }
    else osc(pump, t, { type: 'triangle', f: mtof(ch.tones[step % 3] + 12 * (1 + (step >> 2) % 2)), a: 0.002, d: 0.08, peak: 0.055 * k, lp: 4200 });
  }
  const padChord = (t, ch, k) => { for (let i = 0; i < 3; i++) osc(pump, t, { type: 'triangle', f: mtof(ch.tones[i]), a: 0.45, d: BAR - 0.3, peak: 0.036 * k, detune: (i - 1) * 7 }); };
  const bell = (t, m, k, dest = music) => { osc(dest, t, { f: mtof(m), a: 0.003, d: 0.48, peak: 0.065 * k }); osc(dest, t, { f: mtof(m + 19), a: 0.003, d: 0.24, peak: 0.022 * k }); };
  const crash = (t, k, dest = music) => hiss(dest, t, { type: 'highpass', f: 4200, f2: 2600, d: 1.6, peak: 0.22 * k, q: 0.5 });

  function playHeroLead(dest, t, m, kind, len, isLow) {
    if (kind === 'violin') bowedString(dest, t, m, len, isLow);
    else if (kind === 'bells') sparkleBell(dest, t, m, len, isLow);
    else if (kind === 'brass') funkyBrass(dest, t, m, len, isLow);
    else starlightSynth(dest, t, m, len, isLow);
  }

  // ---- clock & scheduler ----
  let zero = null, nextStep = 0, mix = MIX.idle, flow = 0, musicNow = 0, T = TRACKS[0];
  let harmonyOn = false, drumCueOn = false, isChorus = false;
  const latency = () => (ctx.outputLatency || ctx.baseLatency || 0);
  function running() { return ctx.state === 'running'; }
  function clock(musicT) {
    if (!running()) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); zero = null; return musicT; }
    const now = ctx.currentTime - latency();
    if (zero === null) zero = now - musicT;
    const err = now - zero - musicT;
    if (Math.abs(err) > 0.25) { zero = now - musicT; return musicT; }
    return musicT + err * 0.08;
  }

  function playStep(step, t) {
    // INTRO_BEATS = 8 (2 bars), so offsetting by +2 bars makes the 2-bar intro a
    // natural turnaround that resolves onto Bar 1 (tonic chord + melody bar 1)
    // right on Phrase 1 (beat 8) and on every 4-bar section drop!
    const s = step % 16, bar = (Math.floor(step / 16) + 2) % 4, ch = T.chords[bar], m = mix;
    if (T.kick[s] && (!m.half || s % 8 === 0)) kick(t, m.kick * T.kick[s]);
    // When drum orbs are active, the backing snare steps back cleanly so the kid completes the beat!
    const snareShare = drumCueOn ? 0.14 : 0.58;
    if (T.snare[s]) snare(t, m.snare * T.snare[s] * snareShare);
    if (T.hat[s]) hat(t, m.hat * T.hat[s], (T === TRACKS[0] || T.drumStyle === 'disco') && s % 4 === 2);
    // Flow 2+: crisp shakers wake up
    if (flow >= 2 && T.shaker[s]) shake(t, T.shaker[s]);
    const bn = T.bassline[s];
    if (bn !== null) bassNote(t, ch.root + bn, m.bass * (s % 4 === 0 ? 1 : 0.82), T.bass);
    // Flow 4: buoyant octave party bass wakes up
    if (flow >= 4 && s % 8 === 4) bassNote(t, ch.root + 24, m.bass * 0.34, T.bass);
    if (m.chord > 0 && T.stab[s]) chordHit(t, ch, m.chord, T.chordsound, s);
    // Flow 1+: warm string/synth pad blooms in
    if (s === 0 && m.pad > 0 && (flow >= 1 || m.pad > 0.9)) padChord(t, ch, m.pad * (flow >= 1 ? 1.05 : 0.65));
    // Flow 3+ (or Chorus Drop/Peak at Flow 2+): twinkling counter-melody bells dance above the chords
    if ((flow >= 3 || (isChorus && flow >= 2)) && (s === 6 || s === 14)) bell(t, ch.tones[(bar + s) % 3] + (isChorus ? 24 : 12), isChorus ? 1.25 : 1.15);

    // Player-owned Hero Lead Stems: Verse melody during warmup/groove/build/chill, soaring Chorus melody on Drop & Peak!
    const hook = isChorus && T.chorus ? T.chorus : T.melody;
    const i = bar * 16 + s, mel = hook[i];
    if (mel !== null) {
      let len = 1; while (len < 8 && hook[(i + len) % 64] === null) len++;
      const ln = len * BEAT / 4 * 0.95;
      for (const side of SIDES) {
        const ld = lead[side];
        if (ld.on || ld.soon || musicNow - ld.offT < 0.18) {
          const m2 = mel - (side === 'left' ? 12 : 0);
          playHeroLead(ld.gain, t, m2, T.lead, ln, side === 'left');
        }
      }
      // Dual-hand Harmony Voice: lush shimmering upper chord tone when riding both rails!
      if (harmonyOn || (lead.left.soon && lead.right.soon)) {
        const harmNote = ch.tones[(i >> 2) % ch.tones.length] + 12;
        sparkleBell(harmGain, t, harmNote, ln, false);
      }
    }
  }

  function pumpSteps(musicT) {
    musicNow = musicT;
    const ok = running() && zero !== null, STEP = BEAT / 4;
    while (nextStep * STEP < musicT + LOOK) {
      const st = nextStep * STEP;
      if (ok && st >= musicT - 0.02) playStep(nextStep, Math.max(ctx.currentTime + 0.003, zero + st + latency()));
      nextStep++;
    }
  }
  const nowT = () => ctx.currentTime + 0.005;
  const curChord = () => T.chords[(((Math.floor(musicNow / BAR) + 2) % 4) + 4) % 4];

  return {
    clock, pump: pumpSteps, running,
    get track() { return T; },
    setTrack(i) { T = TRACKS[((i % TRACKS.length) + TRACKS.length) % TRACKS.length]; },
    restart() { nextStep = 0; zero = null; },
    seek(t) { zero = null; nextStep = Math.max(0, Math.ceil(t / (BEAT / 4))); },
    ready: () => true,
    timeOf(mt) { return running() && zero !== null ? zero + mt + latency() : null; },
    // Dual-hand Harmony duet bus
    setHarmony(on) {
      if (on === harmonyOn) return;
      harmonyOn = !!on;
      const t = ctx.currentTime;
      harmGain.gain.cancelScheduledValues(t);
      harmGain.gain.setTargetAtTime(harmonyOn ? 0.85 : 0, t, harmonyOn ? 0.06 : 0.18);
    },
    // Drum cue flag: lets the backing snare step back cleanly while drum orbs are active
    setDrumCue(on) { drumCueOn = !!on; },
    // Rail approaching flag: pre-queues hero lead into muted ld.gain so beat 1 never drops on catch
    setRailSoon(left, right) { lead.left.soon = !!left; lead.right.soon = !!right; },
    setSection(name) {
      mix = MIX[name] ?? MIX.idle;
      isChorus = name === 'drop' || name === 'peak';
      const t = ctx.currentTime; lp.frequency.cancelScheduledValues(t); lp.frequency.setTargetAtTime(mix.lp, t, 0.3);
    },
    setFlow(level) { flow = level; },
    riser(beats = 4) {
      const t = nowT(), dur = beats * BEAT;
      hiss(flat, t, { f: 400, f2: 6500, q: 2, a: dur * 0.9, d: 0.1, peak: 0.14 });
      for (let i = 0; i < beats * 4; i++) hiss(music, t + i * BEAT / 4, { f: 1900, q: 0.7, d: 0.055, peak: 0.028 + 0.10 * i / (beats * 4) });
      lp.frequency.cancelScheduledValues(t); lp.frequency.setValueAtTime(18000, t); lp.frequency.exponentialRampToValueAtTime(900, t + dur);
    },
    drop() {
      const t = nowT();
      crash(t, 1.2, flat); osc(flat, t, { f: 90, f2: 36, glide: 0.55, a: 0.005, d: 0.75, peak: 0.72 });
      lp.frequency.cancelScheduledValues(t); lp.frequency.setValueAtTime(mix.lp, t);
    },
    // Riding a rail blooms that song's hero lead cleanly from the hand; letting go fades cleanly to silence!
    ride(side, on, p, amount = 1) {
      const ld = lead[side]; if (!ld) return;
      const t = ctx.currentTime;
      if (on !== ld.on) {
        ld.on = on; if (!on) ld.offT = musicNow;
        ld.gain.gain.cancelScheduledValues(t);
        ld.gain.gain.setTargetAtTime(on ? 1.05 : 0, t, on ? 0.045 : 0.14);
        ld.filt.frequency.cancelScheduledValues(t);
        ld.filt.frequency.setTargetAtTime(on ? 3200 + 2800 * amount : 800, t, on ? 0.1 : 0.22);
      }
      if (ld.e && p) ld.e.anchor.position.set(p.x, p.y, p.z);
    },
    // Player-owned drum slap: tailored per song (Pop Snare/Tom, Marimba+Bongo, or Party Tom+Chime),
    // cleanly quantized onto the beat when hit slightly early!
    taiko(p, perfect, k = 1, when = null) {
      const t = when !== null && when > ctx.currentTime ? when : nowT();
      const d = at(p), ch = curChord(), v = 0.78 + 0.3 * Math.min(1.5, k);
      const tone = ch.tones[Math.floor(Math.random() * ch.tones.length)];
      if (T.drumStyle === 'marimba') {
        // Warm woody marimba + bouncy bongo for Starlight Strings
        osc(d, t, { type: 'sine', f: 185, f2: 92, glide: 0.11, a: 0.002, d: 0.24, peak: 0.85 * v });
        osc(d, t, { type: 'triangle', f: mtof(tone), a: 0.002, d: 0.26, peak: 0.55 * v });
        osc(d, t, { type: 'sine', f: mtof(tone + 12), a: 0.001, d: 0.16, peak: 0.32 * v });
        hiss(d, t, { type: 'bandpass', f: 1600, q: 1.2, d: 0.05, peak: 0.22 * v });
      } else if (T.drumStyle === 'party') {
        // Bouncy party drum + sparkle glockenspiel accent for Rainbow Bells
        osc(d, t, { f: 155, f2: 58, glide: 0.14, a: 0.002, d: 0.34, peak: 1.0 * v });
        hiss(d, t, { f: 2400, q: 0.9, d: 0.12, peak: 0.28 * v });
        sparkleBell(d, t, tone + 12, 0.28, false);
      } else if (T.drumStyle === 'disco') {
        // Punchy disco tom + crisp handclap + bright cowbell accent for Groove Floor
        osc(d, t, { f: 168, f2: 52, glide: 0.12, a: 0.002, d: 0.32, peak: 1.05 * v });
        osc(d, t, { type: 'square', f: 560, a: 0.001, d: 0.09, peak: 0.16 * v, lp: 1800 });
        hiss(d, t, { f: 1850, q: 0.85, d: 0.15, peak: 0.42 * v });
        bell(t, tone + 12, perfect ? 1.85 : 1.35, d);
      } else {
        // Punchy pop drum + crisp snare snap for Neon Bounce
        osc(d, t, { f: 145 - 12 * k, f2: 48, glide: 0.15 + 0.04 * k, a: 0.002, d: 0.38, peak: 1.1 * v });
        osc(d, t, { type: 'triangle', f: 215, f2: 125, glide: 0.07, a: 0.002, d: 0.11, peak: 0.38 * v });
        hiss(d, t, { type: 'lowpass', f: 950, d: 0.065, peak: 0.52 * v });
        hiss(d, t, { f: 2100, q: 0.8, d: 0.13, peak: 0.28 * v });
        bell(t, tone + 12, perfect ? 2.0 : 1.45, d);
      }
      music.gain.cancelScheduledValues(t); music.gain.setValueAtTime(0.54, t); music.gain.linearRampToValueAtTime(0.76, t + 0.15);
    },
    dive() {
      const t = nowT();
      osc(flat, t, { f: 880, f2: 130, glide: 0.85, a: 0.02, d: 0.85, peak: 0.11 });
      osc(flat, t + 0.05, { type: 'triangle', f: 660, f2: 96, glide: 0.85, a: 0.02, d: 0.85, peak: 0.075 });
      hiss(flat, t, { f: 4800, f2: 340, q: 1.2, a: 0.05, d: 0.85, peak: 0.10 });
    },
    clapDrop(p) {
      const t = nowT(), ch = curChord();
      crash(t, 1.2, flat);
      hiss(at(p), t, { f: 1600, q: 0.6, d: 0.2, peak: 0.55 });
      for (const m of [ch.root + 12, ...ch.tones]) for (const det of [-7, 7]) osc(flat, t, { type: 'sawtooth', f: mtof(m), a: 0.08, d: 1.3, peak: 0.065, detune: det, lp: 550, lp2: 3400, q: 1.8 });
    },
    // Nailing a Neon Glass Pose Gate: deep sub-bass drop + heavy drum smack + crystal shatter chord!
    poseHit(p, perfect = true) {
      const t = nowT(), ch = curChord(), d = at(p);
      // 1. Deep sub-bass drop & chest-thumping drum smack synced to the groove
      osc(flat, t, { f: 118, f2: 34, glide: 0.42, a: 0.003, d: perfect ? 0.56 : 0.38, peak: perfect ? 1.05 : 0.72 });
      osc(d, t, { type: 'triangle', f: 225, f2: 76, glide: 0.08, a: 0.002, d: 0.16, peak: perfect ? 0.78 : 0.52 });
      hiss(d, t, { f: 1750, q: 0.85, a: 0.001, d: 0.13, peak: perfect ? 0.48 : 0.30, off: Math.random() * 0.4 });
      // Brief rhythmic sidechain duck so the backing beat slams right back in with your body!
      pump.gain.cancelScheduledValues(t);
      pump.gain.setValueAtTime(0.28, t);
      pump.gain.linearRampToValueAtTime(1, t + BEAT * 0.55);
      // 2. Sparkling crystal glass shatter + joyful harmonic fanfare
      hiss(d, t + 0.01, { type: 'highpass', f: 3600, f2: 1800, d: perfect ? 0.48 : 0.24, peak: perfect ? 0.26 : 0.14 });
      const count = perfect ? 5 : 3;
      for (let i = 0; i < count; i++) {
        bell(t + 0.02 + i * 0.045, ch.tones[i % 3] + 12 + (i >= 3 ? 12 : 0), perfect ? 1.55 : 1.0, flat);
      }
      if (perfect) {
        for (const m of ch.tones) osc(flat, t + 0.02, { type: 'triangle', f: mtof(m + 12), a: 0.025, d: 0.82, peak: 0.075 });
      }
    },
    // Bumping / missing a Pose Gate: clear dull hollow glass thud (unmistakable, never harsh!)
    poseMiss(p) {
      const t = nowT(), d = at(p);
      osc(d, t, { type: 'sine', f: 148, f2: 60, glide: 0.16, a: 0.004, d: 0.22, peak: 0.54 });
      osc(d, t + 0.015, { type: 'triangle', f: 205, f2: 158, glide: 0.18, a: 0.006, d: 0.20, peak: 0.22, lp: 520 });
      hiss(d, t, { type: 'lowpass', f: 420, d: 0.09, peak: 0.28, off: Math.random() * 0.5 });
      pump.gain.cancelScheduledValues(t);
      pump.gain.setValueAtTime(0.62, t);
      pump.gain.linearRampToValueAtTime(1, t + 0.28);
    },
    // Out-of-energy fail state: playful turntable/synth power-down wind-down (motivating, zero harsh horn)
    failWindDown() {
      const t = nowT();
      mix = MIX.idle;
      lp.frequency.cancelScheduledValues(t);
      lp.frequency.setTargetAtTime(1600, t, 0.22);
      osc(flat, t, { type: 'sawtooth', f: 310, f2: 52, glide: 0.95, a: 0.02, d: 1.05, peak: 0.22, lp: 1800, lp2: 130, q: 2.2 });
      osc(flat, t + 0.04, { type: 'triangle', f: 232, f2: 44, glide: 0.95, a: 0.02, d: 1.02, peak: 0.18, lp: 1200, lp2: 110 });
      hiss(flat, t + 0.1, { type: 'bandpass', f: 900, f2: 180, q: 1.4, a: 0.05, d: 0.85, peak: 0.12 });
    },
    // 4-beat pre-game musical count-in (steps 0=3, 1=2, 2=1, 3=DANCE!): rhythmic clicks + soft pulse into beat 1!
    countIn(step = 0) {
      const t = nowT(), ch = T.chords[0];
      if (step < 3) {
        const m = ch.tones[step % 3] + 12;
        osc(flat, t, { f: 120, f2: 48, glide: 0.09, a: 0.002, d: 0.16, peak: 0.36 });
        osc(flat, t, { type: 'triangle', f: mtof(m), a: 0.002, d: 0.16, peak: 0.30, lp: 3200 });
        osc(flat, t, { type: 'sine', f: 780 + step * 140, f2: 420, glide: 0.04, a: 0.001, d: 0.055, peak: 0.22 });
      } else {
        // Bright joyful chord sparkle right on "DANCE!" as the song starts!
        osc(flat, t, { f: 130, f2: 48, glide: 0.18, a: 0.002, d: 0.26, peak: 0.55 });
        for (let i = 0; i < 3; i++) bell(t + i * 0.035, ch.tones[i] + 12, 1.15, flat);
      }
    },
    // Quick 2-note hover teaser in the hovered track's real hero instrument (Synth / Violin / Bells / Brass)
    previewTrack(idx, p) {
      const t = nowT(), tr = TRACKS[idx % TRACKS.length], ch = tr.chords[0], d = at(p);
      const m1 = ch.tones[0] + 12, m2 = ch.tones[2] + 12;
      if (tr.lead === 'violin') {
        bowedString(d, t, m1, 0.24, false);
        bowedString(d, t + 0.14, m2, 0.30, false);
      } else if (tr.lead === 'bells') {
        sparkleBell(d, t, m1 + 12, 0.28, false);
        sparkleBell(d, t + 0.11, m2 + 12, 0.34, false);
      } else if (tr.lead === 'brass') {
        funkyBrass(d, t, m1, 0.20, false);
        funkyBrass(d, t + 0.12, m2, 0.28, false);
      } else {
        starlightSynth(d, t, m1, 0.22, false);
        starlightSynth(d, t + 0.11, m2, 0.26, false);
      }
    },
    // Catching a rail: warm harmonic welcome chime in the track's timbre
    lock(side, p) {
      const t = nowT(), ch = curChord(), d = at(p);
      const m = ch.tones[side === 'left' ? 0 : 2] + 12;
      if (T.lead === 'violin') {
        // Gentle pizzicato string welcome pluck
        osc(d, t, { type: 'triangle', f: mtof(m), a: 0.003, d: 0.18, peak: 0.20, lp: 2400 });
        osc(d, t + 0.045, { type: 'sine', f: mtof(m + 12), a: 0.003, d: 0.14, peak: 0.11 });
      } else {
        bell(t, m + 12, 0.95, d); bell(t + 0.05, ch.tones[1] + 24, 0.65, d);
      }
    },
    // Beat-Pearl pop right in your hand: light musical sparkle matching the song's instrument!
    pearl(p, step = 0) {
      const t = nowT(), ch = curChord(), d = at(p);
      const oct = step >= 4 ? 24 : 12;
      const m = ch.tones[step % ch.tones.length] + oct;
      if (T.lead === 'violin') {
        // Delicate pizzicato string sparkle
        osc(d, t, { type: 'triangle', f: mtof(m), a: 0.002, d: 0.13, peak: 0.15, lp: 2800 });
        osc(d, t, { type: 'sine', f: mtof(m + 12), a: 0.001, d: 0.08, peak: 0.065 });
      } else if (T.lead === 'bells') {
        // Fairy glockenspiel twinkle
        osc(d, t, { type: 'sine', f: mtof(m + 12), a: 0.001, d: 0.18, peak: 0.13 });
        osc(d, t, { type: 'sine', f: mtof(m + 24), a: 0.001, d: 0.09, peak: 0.055 });
      } else {
        osc(d, t, { type: 'triangle', f: mtof(m), a: 0.002, d: 0.14, peak: 0.15 });
        osc(d, t, { type: 'sine', f: mtof(m + 12), a: 0.001, d: 0.09, peak: 0.075 });
      }
    },
    thump(p, k = 1) {
      const t = nowT(), d = at(p), ch = curChord();
      osc(d, t, { f: 95, f2: 38, glide: 0.25, a: 0.003, d: 0.44, peak: 0.96 * k });
      hiss(d, t, { type: 'lowpass', f: 500, d: 0.1, peak: 0.45 * k });
      bell(t, ch.tones[0] + 12, 0.9, d);
    },
    stomp(p) {
      const t = nowT();
      osc(at(p), t, { f: 75, f2: 28, glide: 0.5, a: 0.002, d: 0.85, peak: 0.96 });
      crash(t, 0.95, flat);
      hiss(flat, t, { f: 3000, f2: 200, q: 1.5, a: 0.01, d: 0.65, peak: 0.24 });
    },
    jumpClear(p) {
      const t = nowT(), d = at(p), ch = curChord();
      // Springy upward jump whoosh + punchy sub-bass bounce + harmonic sparkle chord!
      osc(d, t, { f: 110, f2: 46, glide: 0.22, a: 0.002, d: 0.32, peak: 0.92 });
      osc(d, t, { type: 'triangle', f: 220, f2: 640, glide: 0.16, a: 0.005, d: 0.18, peak: 0.34 });
      hiss(d, t, { f: 900, f2: 5200, q: 1.2, a: 0.015, d: 0.18, peak: 0.24 });
      bell(t + 0.015, ch.tones[0] + 12, 1.35, d);
      bell(t + 0.055, ch.tones[2] + 12, 1.15, d);
    },
    jumpMiss(p) {
      const t = nowT(), d = at(p);
      // Soft muted low bump (clear, never harsh)
      osc(d, t, { type: 'sine', f: 132, f2: 58, glide: 0.16, a: 0.004, d: 0.22, peak: 0.48 });
      hiss(d, t, { type: 'lowpass', f: 380, d: 0.08, peak: 0.22, off: Math.random() * 0.5 });
    },
    launch(p) {
      const t = nowT(), ch = curChord();
      hiss(at(p), t, { f: 300, f2: 9000, q: 1.2, a: 0.25, d: 0.5, peak: 0.38 });
      crash(t + 0.2, 1.3, flat);
      for (const m of [ch.root + 12, ...ch.tones, ch.tones[0] + 12]) osc(flat, t + 0.15, { type: 'sawtooth', f: mtof(m), a: 0.06, d: 1.4, peak: 0.058, lp: 600, lp2: 4000, q: 2 });
      for (let i = 0; i < 6; i++) bell(t + 0.1 + i * 0.06, ch.tones[i % 3] + 12 * (1 + Math.floor(i / 3)), 1.35, flat);
    },
    flowUp(level) {
      const t = nowT(), ch = curChord();
      for (let i = 0; i <= Math.min(4, level + 1); i++) bell(t + i * 0.06, ch.tones[i % 3] + 12 + (i >= 3 ? 12 : 0), 1.2, flat);
      hiss(flat, t, { f: 3000, f2: 9000, q: 0.8, a: 0.1, d: 0.3, peak: 0.075 });
    },
    // 3D Varied-Height Chime Arc hit: ascending spatialized crystal bell + warm marimba body!
    chimeHit(p, pitch = 0, perfect = true) {
      const t = nowT(), ch = curChord(), d = at(p);
      const oct = 12 + Math.floor(pitch / 3) * 12;
      const m = ch.tones[((pitch % 3) + 3) % 3] + Math.min(24, oct);
      const f = mtof(m);
      sparkleBell(d, t, m, perfect ? 0.52 : 0.36, false);
      osc(d, t, { type: 'triangle', f: f * 0.5, a: 0.003, d: 0.22, peak: perfect ? 0.22 : 0.16, lp: 2200 });
      if (perfect) bell(t + 0.025, m + 12, 0.95, d);
    },
    // Directional Wide Swipe / Disco Sky-Punch hit: stereo air whoosh + track-matched hero stab!
    swipeHit(p, k = 1, dir = 'out') {
      const t = nowT(), ch = curChord(), d = at(p);
      const up = dir === 'up' || dir === 'diagUp';
      hiss(d, t, { type: 'bandpass', f: up ? 750 : 620, f2: up ? 6400 : 4800, q: 1.4, a: 0.008, d: 0.22, peak: 0.34 * k });
      osc(d, t, { type: 'triangle', f: up ? 240 : 185, f2: up ? 720 : 420, glide: 0.14, a: 0.004, d: 0.16, peak: 0.28 * k });
      const m = ch.tones[up ? 2 : 0] + 12;
      if (T.lead === 'violin') bowedString(d, t, m, 0.32, false);
      else if (T.lead === 'bells') sparkleBell(d, t, m + 12, 0.36, false);
      else if (T.lead === 'brass') funkyBrass(d, t, m, 0.30, false);
      else starlightSynth(d, t, m, 0.30, false);
      bell(t + 0.02, ch.tones[1] + 24, 0.95 * k, d);
    },
    // Live Arm-Spread Stretch harmonic swell (prog 0..1 rises pitch brightness & volume smoothly)
    setStretch(prog, active) {
      const t = nowT();
      if (!active) {
        stretchGain.gain.setTargetAtTime(0, t, 0.05);
        return;
      }
      ensureStretchOscs();
      const ch = curChord();
      const rootF = mtof(ch.tones[0] + 12);
      const fifthF = mtof(ch.tones[2] + 12) * (1 + prog * 0.015);
      stretchOscA.frequency.setTargetAtTime(rootF, t, 0.04);
      stretchOscB.frequency.setTargetAtTime(fifthF, t, 0.04);
      stretchFilt.frequency.setTargetAtTime(520 + prog * 4400, t, 0.04);
      stretchGain.gain.setTargetAtTime(0.055 + prog * 0.115, t, 0.04);
    },
    // Full-wingspan Arm-Spread SNAP: lush wide-open chord bloom + harp shimmer + chest lift!
    stretchSnap(p) {
      const t = nowT(), ch = curChord(), d = at(p);
      stretchGain.gain.setTargetAtTime(0, t, 0.03);
      osc(flat, t, { f: 112, f2: 44, glide: 0.26, a: 0.003, d: 0.44, peak: 0.85 });
      hiss(d, t, { type: 'highpass', f: 2200, f2: 7200, a: 0.01, d: 0.38, peak: 0.24 });
      for (let i = 0; i < 4; i++) {
        const m = ch.tones[i % 3] + (i >= 3 ? 24 : 12);
        bell(t + i * 0.04, m, 1.45, flat);
        osc(flat, t + 0.015, { type: 'sawtooth', f: mtof(m), a: 0.03, d: 0.95, peak: 0.055, lp: 900, lp2: 4200, q: 1.5 });
      }
    },
    finale(best) {
      const t = nowT(), ch = T.chords[0];
      crash(t, 1.3, flat);
      for (let i = 0; i < 6; i++) bell(t + i * 0.11, ch.tones[i % 3] + 12 * (1 + Math.floor(i / 3)), best ? 2 : 1.4, flat);
      for (const m of ch.tones) osc(flat, t + 0.66, { type: 'sawtooth', f: mtof(m), a: 0.1, d: 1.6, peak: 0.065, lp: 600, lp2: 3000 });
    },
    dispose() {
      if (stretchOscA) { try { stretchOscA.stop(); stretchOscA.disconnect(); } catch { /* gone */ } stretchOscA = null; }
      if (stretchOscB) { try { stretchOscB.stop(); stretchOscB.disconnect(); } catch { /* gone */ } stretchOscB = null; }
      for (const x of live) { try { x.onended = null; x.stop(); } catch { /* not started */ } try { x.disconnect(); } catch { /* gone */ } }
      live.clear();
      for (const x of nodes) { try { x.disconnect(); } catch { /* gone */ } }
      for (const a of anchors) { for (const c of a.children) { try { c.disconnect?.(); } catch { /* gone */ } } a.removeFromParent(); }
    },
  };
}
