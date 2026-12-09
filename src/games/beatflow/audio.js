// Beat Flow's music engine. The songs (round 3, Kas 2026-12-09: "royalty-free
// music is the way to go") are produced tracks played from files, one per
// round in turn, all CC0 (public domain, no credit needed) from "Free Rhythm
// Game Music Pack 1" by Tricks & Traps on OpenGameArt (see music/README.md):
//   Flying Temple (128 BPM, A minor), Ascend (130, C major), Lost Utopia (127, E).
// Each file was cut to start exactly on a downbeat (beat 0 = 0 s) and
// loudness-normalised; the tempo and beat grid were measured from the audio.
// While a file plays, the game's beat clock is locked to it. The original
// synth tracks below stay as the fallback (file missing or not decoded yet
// never blocks a round for long) and play the idle groove after a song.
// Synth tracks: Neon Bounce (112 BPM), Sunny Funk (104), Pixel Rush (124),
// each with its own drums, bassline, chord part and a 4-bar hook melody.
// A lookahead scheduler queues every 16th note ~0.25 s ahead on the audio
// clock (pump(), called each frame) and the game's beat clock is pulled onto
// the audio clock (clock()), so what you see lands on what you hear.
// The song's sections change the mix: Floor Drops strip back to kick and
// bass, Chill Wave halves the kick and closes the filter, and the bar before
// a drop has a riser and a filter sweep into a crash (riser(), drop()). The
// chord part and pad duck on every kick (sidechain pump). The player's flow
// adds layers (pad, shaker, sparkle bells, octave bass).
// Interactive stems: riding a rail plays the track's hook melody from that
// hand (right hand the melody, left an octave below), opening up its gain and
// filter, heard from the hand in 3D. Taiko slaps, floor thumps, jelly boings
// and the like play from where they happen through a small pool of three.js
// PositionalAudio emitters on the SDK player's AudioListener (the SDK's
// AudioSource only plays files); without a listener everything is stereo on
// the wall's shared context. The music goes through a DynamicsCompressor so
// Quest 3's speakers sound punchy and loud without clipping.
// dispose() stops every sound and disconnects every node; the AudioContext is
// shared with the wall (and the SDK), so it is left open.
import { Group, PositionalAudio } from '@iwsdk/core';
import { audioOut } from '../kit.js';
import { BEAT, BAR } from './logic.js';

const LOOK = 0.25, EMITTERS = 6;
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

const SYNTH = [
  {
    name: 'Neon Bounce', bpm: 112, bass: 'saw', chordsound: 'supersaw', lead: 'saw',
    chords: [{ root: 36, tones: [60, 64, 67] }, { root: 43, tones: [59, 62, 67] }, { root: 45, tones: [57, 60, 64] }, { root: 41, tones: [57, 60, 65] }],
    kick: pat('x...x...x...x...'), snare: pat('....x.......x...'), hat: pat('..x...x...x...x.'), shaker: pat('xoxoxoxoxoxoxoxo'),
    bassline: [0, _, 0, 12, _, 0, 12, _, 0, _, 0, 12, _, 7, 12, _],
    stab: pat('..x...x...x..x.x'),
    melody: melody('E5 . G5 E5 C6 . G5 . | D5 . G5 D5 B5 . G5 . | C5 . E5 A5 C6 . A5 E5 | F5 . A5 . C6 . A5 G5'),
  },
  {
    name: 'Sunny Funk', bpm: 104, bass: 'pluck', chordsound: 'clav', lead: 'square',
    chords: [{ root: 38, tones: [62, 65, 69] }, { root: 43, tones: [59, 62, 65] }, { root: 36, tones: [60, 64, 67] }, { root: 45, tones: [57, 60, 64] }],
    kick: pat('x.....x...x.....'), snare: pat('....x..o....x..o'), hat: pat('x.x.x.x.x.x.x.x.'), shaker: pat('.o.o.o.o.o.o.o.o'),
    bassline: [0, _, _, 12, _, _, 0, _, _, 0, 10, _, 12, _, 7, _],
    stab: pat('.x.x..x..x.x..x.'),
    melody: melody('A5 . - F5 G5 A5 . C6 | B5 . G5 . F5 D5 . - | E5 . G5 . B5 . C6 B5 | A5 . E5 . G5 . A5 -'),
  },
  {
    name: 'Pixel Rush', bpm: 124, bass: 'square', chordsound: 'arp', lead: 'chip',
    chords: [{ root: 45, tones: [57, 60, 64] }, { root: 41, tones: [57, 60, 65] }, { root: 36, tones: [55, 60, 64] }, { root: 43, tones: [55, 59, 62] }],
    kick: pat('x...x...x...x.x.'), snare: pat('....x.......x...'), hat: pat('x.xxx.xxx.xxx.xx'), shaker: pat('................'),
    bassline: [0, 12, 0, 12, 0, 12, 0, 12, 0, 12, 0, 12, 0, 12, 7, 12],
    stab: pat('xxxxxxxxxxxxxxxx'),
    melody: melody('A5 C6 E6 C6 A5 . E5 . | F5 A5 C6 A5 F5 . C6 . | G5 C6 E6 C6 G5 . E6 . | G5 B5 D6 B5 G5 . D6 B5'),
  },
];
export const FALLBACK = SYNTH[0];
// File tracks: tempo, the key's tonic chord (for the effects' bells and the
// ride sparkle, which play in key over the music) and a pentatonic sparkle
// line heard from a riding hand.
const fileTrack = (name, file, bpm, root, tones, line) => ({
  ...FALLBACK, name, file, bpm, lead: 'bell',
  chords: [0, 1, 2, 3].map(() => ({ root, tones })),
  melody: melody(line),
});
export const TRACKS = [
  fileTrack('Flying Temple', new URL('./music/flying-temple.mp3', import.meta.url).href, 128, 45, [57, 60, 64],
    'A5 . C6 . E6 . C6 . | G5 . C6 . E6 . G6 . | A5 . C6 . E6 . A6 . | G6 . E6 . D6 . C6 .'),
  fileTrack('Ascend', new URL('./music/ascend.mp3', import.meta.url).href, 130, 36, [60, 64, 67],
    'C6 . E6 . G6 . E6 . | D6 . G6 . A6 . G6 . | E6 . G6 . C7 . G6 . | A6 . G6 . E6 . D6 .'),
  fileTrack('Lost Utopia', new URL('./music/lost-utopia.mp3', import.meta.url).href, 127, 40, [64, 67, 71],
    'E6 . G6 . B6 . G6 . | D6 . G6 . B6 . D7 . | E6 . B6 . G6 . E6 . | D6 . E6 . G6 . B6 .'),
];
export const chordAt = (track, musicT) => track.chords[((Math.floor(musicT / BAR) % 4) + 4) % 4];

// section mixes: drum, bass, chord and pad levels, kick every beat or half, filter
export const MIX = {
  idle:   { kick: 1, half: false, snare: 0.8, hat: 0.7, bass: 0.85, chord: 0.6, pad: 0.5, lp: 18000 },
  warmup: { kick: 1, half: false, snare: 0.7, hat: 0.7, bass: 0.85, chord: 0.5, pad: 0.4, lp: 18000 },
  groove: { kick: 1, half: false, snare: 0.9, hat: 0.85, bass: 1, chord: 0.8, pad: 0.5, lp: 18000 },
  build:  { kick: 1, half: false, snare: 0.9, hat: 0.9, bass: 1, chord: 0.9, pad: 0.7, lp: 18000 },
  drop:   { kick: 1.1, half: false, snare: 1, hat: 1, bass: 1.1, chord: 1, pad: 0.8, lp: 18000 },
  chill:  { kick: 0.8, half: true, snare: 0.5, hat: 0.5, bass: 0.6, chord: 0.5, pad: 1, lp: 2600 },
  floor:  { kick: 1.25, half: false, snare: 0.6, hat: 0.55, bass: 1.2, chord: 0, pad: 0, lp: 18000 },
  peak:   { kick: 1.1, half: false, snare: 1, hat: 1, bass: 1.1, chord: 1, pad: 1, lp: 18000 },
};

// parent: the room group (wall coordinates); listener(): the SDK AudioListener or null.
export function createBeatAudio({ parent = null, listener = null } = {}) {
  let L = null;
  try { L = typeof listener === 'function' ? listener() : listener; } catch { L = null; }
  const shared = audioOut();
  const ctx = L?.context ?? shared?.ctx ?? null;
  const nop = () => {};
  if (!ctx) {
    return { clock: t => t, pump: nop, restart: nop, seek: nop, lock: nop, ready: () => true, setTrack: nop, setSection: nop, setFlow: nop, ride: nop, taiko: nop, clapDrop: nop, duckDrop: nop, curtain: nop, boing: nop, flowUp: nop, finale: nop, riser: nop, drop: nop, thump: nop, stomp: nop, launch: nop, running: () => false, track: TRACKS[0], dispose: nop };
  }
  let noise = shared?.ctx === ctx ? shared.noise : null;
  if (!noise) {
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const nodes = [];                       // long-lived nodes, disconnected on dispose
  const keep = x => { nodes.push(x); return x; };
  // master: music (through its sweep filter) + flat effects -> compressor -> makeup -> speakers
  const comp = keep(ctx.createDynamicsCompressor());
  comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
  const makeup = keep(ctx.createGain()); makeup.gain.value = 1.5;
  comp.connect(makeup); makeup.connect(ctx.destination);
  const lp = keep(ctx.createBiquadFilter()); lp.type = 'lowpass'; lp.frequency.value = 18000; lp.Q.value = 0.8; lp.connect(comp);
  const music = keep(ctx.createGain()); music.gain.value = 0.8; music.connect(lp);
  const pump = keep(ctx.createGain()); pump.gain.value = 1; pump.connect(music);      // chords + pad, ducked by the kick
  const flat = keep(ctx.createGain()); flat.gain.value = 0.9; flat.connect(comp);
  // the song file: under the compressor's threshold most of the time (it is mastered already)
  const fileGain = keep(ctx.createGain()); fileGain.gain.value = 0.42; fileGain.connect(lp);
  const buffers = new Map(), loading = new Map();
  function load(url) {
    if (!url || buffers.has(url) || loading.has(url)) return;
    loading.set(url, fetch(url).then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
      .then(b => ctx.decodeAudioData(b)).then(buf => { buffers.set(url, buf); }).catch(() => { buffers.set(url, null); }));
  }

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
    const filt = keep(ctx.createBiquadFilter()); filt.type = 'lowpass'; filt.frequency.value = 500; filt.Q.value = 4;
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
  // drums
  const kick = (t, k) => {
    osc(music, t, { f: 165, f2: 46, glide: 0.1, a: 0.002, d: 0.36, peak: 1.0 * k });
    osc(music, t, { type: 'triangle', f: 320, f2: 80, glide: 0.03, a: 0.001, d: 0.04, peak: 0.35 * k });
    hiss(music, t, { type: 'highpass', f: 3000, d: 0.01, peak: 0.16 * k });
    // sidechain: the chords and pad duck under every kick
    pump.gain.cancelScheduledValues(t); pump.gain.setValueAtTime(0.3, t); pump.gain.linearRampToValueAtTime(1, t + BEAT * 0.45);
  };
  const snare = (t, k) => {
    osc(music, t, { type: 'triangle', f: 200, f2: 150, glide: 0.06, a: 0.001, d: 0.09, peak: 0.35 * k });
    hiss(music, t, { f: 2200, q: 0.7, d: 0.17, peak: 0.34 * k, off: Math.random() * 0.5 });
    hiss(music, t + 0.01, { f: 1100, q: 0.9, d: 0.12, peak: 0.18 * k });
  };
  const hat = (t, k, open) => hiss(music, t, { type: 'highpass', f: 8000, d: open ? 0.1 : 0.03, peak: 0.12 * k, off: Math.random() * 0.5 });
  const shake = (t, k) => hiss(music, t, { f: 6500, q: 1.5, d: 0.04, peak: 0.06 * k, off: Math.random() * 0.5 });
  // bass
  function bassNote(t, m, k, kind) {
    if (kind === 'saw') osc(music, t, { type: 'sawtooth', f: mtof(m), a: 0.005, d: 0.2, peak: 0.3 * k, lp: 1500, lp2: 220, q: 5 });
    else if (kind === 'pluck') { osc(music, t, { type: 'sawtooth', f: mtof(m), a: 0.003, d: 0.15, peak: 0.32 * k, lp: 2600, lp2: 180, q: 8 }); osc(music, t, { f: mtof(m), a: 0.003, d: 0.2, peak: 0.25 * k }); }
    else osc(music, t, { type: 'square', f: mtof(m), a: 0.002, d: 0.11, peak: 0.16 * k, lp: 2200 });
  }
  // chord part
  function chordHit(t, ch, k, kind, step) {
    if (kind === 'supersaw') { for (const m of ch.tones) for (const det of [-14, 0, 14]) osc(pump, t, { type: 'sawtooth', f: mtof(m), a: 0.004, d: 0.17, peak: 0.032 * k, detune: det, lp: 3200, lp2: 900 }); }
    else if (kind === 'clav') { for (const m of ch.tones) osc(pump, t, { type: 'square', f: mtof(m), a: 0.002, d: 0.1, peak: 0.04 * k, bp: 1400, q: 1.5 }); }
    else osc(pump, t, { type: 'square', f: mtof(ch.tones[step % 3] + 12 * (1 + (step >> 2) % 2)), a: 0.002, d: 0.07, peak: 0.045 * k, lp: 4000 });
  }
  const padChord = (t, ch, k) => { for (let i = 0; i < 3; i++) osc(pump, t, { type: 'triangle', f: mtof(ch.tones[i]), a: 0.4, d: BAR - 0.3, peak: 0.035 * k, detune: (i - 1) * 7 }); };
  const bell = (t, m, k, dest = music) => { osc(dest, t, { f: mtof(m), a: 0.003, d: 0.5, peak: 0.06 * k }); osc(dest, t, { f: mtof(m + 19), a: 0.003, d: 0.25, peak: 0.02 * k }); };
  const crash = (t, k, dest = music) => hiss(dest, t, { type: 'highpass', f: 4200, f2: 2600, d: 1.7, peak: 0.24 * k, q: 0.5 });
  function leadNote(dest, t, m, kind, len) {
    const d = Math.min(0.45, len);
    if (kind === 'bell') { osc(dest, t, { f: mtof(m), a: 0.003, d: 0.35, peak: 0.12 }); osc(dest, t, { type: 'triangle', f: mtof(m + 12), a: 0.002, d: 0.12, peak: 0.04 }); }
    else if (kind === 'square' || kind === 'chip') { osc(dest, t, { type: 'square', f: mtof(m), a: 0.004, d, peak: 0.1 }); if (kind === 'chip') osc(dest, t, { type: 'square', f: mtof(m + 12), a: 0.002, d: 0.05, peak: 0.04 }); }
    else { osc(dest, t, { type: 'sawtooth', f: mtof(m), a: 0.01, d, peak: 0.12, detune: -8 }); osc(dest, t, { type: 'sawtooth', f: mtof(m), a: 0.01, d, peak: 0.08, detune: 9 }); }
  }

  // ---- clock & scheduler ----
  let zero = null, nextStep = 0, mix = MIX.idle, mixName = 'idle', flow = 0, musicNow = 0, T = TRACKS[0];
  let src = null, fileOn = false, fileEnded = false, waitT = 0;
  const latency = () => (ctx.outputLatency || ctx.baseLatency || 0);
  function running() { return ctx.state === 'running'; }
  function stopFile() {
    if (src) { try { src.onended = null; src.stop(); } catch { /* not started */ } try { src.disconnect(); } catch { /* gone */ } src = null; }
    fileOn = false;
  }
  // play the song file from `from` seconds; beat 0 of the song lands at zero
  function startFile(buf, from) {
    stopFile();
    const t0 = ctx.currentTime + 0.08;
    src = ctx.createBufferSource(); src.buffer = buf; src.connect(fileGain); src.start(t0, Math.max(0, from));
    const me = src; src.onended = () => { if (src === me) { fileOn = false; fileEnded = true; src = null; } try { me.disconnect(); } catch { /* gone */ } };
    fileOn = true; fileEnded = false; zero = t0 - from; nextStep = Math.max(0, Math.ceil(from / (BEAT / 4)));
  }
  // The game's beat clock, nudged onto the audio clock while audio runs (a
  // stalled or suspended context leaves the game's own clock in charge).
  // With a song file it holds at 0 until the file is decoded and started
  // (at most ~4 s, then the synth fallback plays instead), then follows it.
  function clock(musicT) {
    if (!running()) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); zero = null; return musicT; }
    if (T.file && !fileOn && !fileEnded) {
      const buf = buffers.get(T.file);
      if (buf === undefined && waitT < 4) { waitT += 1 / 60; return 0; }
      if (buf) {
        const t0 = ctx.currentTime + 0.08;
        startFile(buf, 0);
        return musicT > 0 ? 0 : musicT;
      }
      fileEnded = true;   // failed to load: the synth fallback takes over from here
    }
    const now = ctx.currentTime - latency();
    if (zero === null) zero = now - musicT;
    const err = now - zero - musicT;
    if (Math.abs(err) > 0.25) { if (fileOn) return now - zero; zero = now - musicT; return musicT; }
    return musicT + err * 0.08;
  }
  function playStep(step, t) {
    const s = step % 16, bar = Math.floor(step / 16), m = mix;
    const P = T.file ? (fileOn ? null : FALLBACK) : T;    // who plays the band
    let ch = T.chords[bar % 4];
    if (P) {
    const T = P; ch = P.chords[bar % 4];
    if (T.kick[s] && (!m.half || s % 8 === 0)) kick(t, m.kick * T.kick[s]);
    if (T.snare[s]) snare(t, m.snare * T.snare[s]);
    if (T.hat[s]) hat(t, m.hat * T.hat[s], T === SYNTH[0] && s % 4 === 2);
    if (flow >= 2 && T.shaker[s]) shake(t, T.shaker[s]);
    const bn = T.bassline[s];
    if (bn !== null) bassNote(t, ch.root + bn, m.bass * (s % 4 === 0 ? 1 : 0.82), T.bass);
    if (flow >= 4 && s % 8 === 4) bassNote(t, ch.root + 24, m.bass * 0.3, T.bass);
    if (m.chord > 0 && T.stab[s]) chordHit(t, ch, m.chord, T.chordsound, s);
    if (s === 0 && m.pad > 0 && (flow >= 1 || m.pad > 0.9)) padChord(t, ch, m.pad * (flow >= 1 ? 1 : 0.7));
    }
    if (flow >= 3 && (s === 6 || s === 14)) bell(t, ch.tones[(bar + s) % 3] + 12, P ? 1 : 0.6);
    // lead stems: the hook melody, audible only while a hand rides (or just let go)
    const i = (bar % 4) * 16 + s, mel = T.melody[i];
    if (mel !== null) {
      let len = 1; while (len < 8 && T.melody[(i + len) % 64] === null) len++;
      for (const side of ['left', 'right']) {
        const ld = lead[side];
        if (!ld.on && musicNow - ld.offT > 1.2) continue;
        leadNote(ld.gain, t, mel - (side === 'left' ? 12 : 0), T.lead, len * BEAT / 4 * 0.9);
      }
    }
  }
  function pumpSteps(musicT) {
    musicNow = musicT;
    const ok = running() && zero !== null, STEP = BEAT / 4;
    while (nextStep * STEP < musicT + LOOK) {
      const st = nextStep * STEP;
      if (ok && st >= musicT - 0.02) playStep(nextStep, zero + st + latency());
      nextStep++;
    }
  }
  const nowT = () => ctx.currentTime + 0.005;
  // the sweep filter: a Floor Drop takes a song file down to its kick and bass
  const lpFor = () => (fileOn && mixName === 'floor' ? 380 : mix.lp);
  const curChord = () => chordAt(T, musicNow);

  return {
    clock, pump: pumpSteps, running,
    get track() { return T; },
    setTrack(i) {
      T = TRACKS[((i % TRACKS.length) + TRACKS.length) % TRACKS.length];
      load(T.file); load(TRACKS[(TRACKS.indexOf(T) + 1) % TRACKS.length].file);   // this song and the next
    },
    // the game's clock went back to 0 (a new track): start the steps (and the file) again
    restart() { stopFile(); nextStep = 0; zero = null; fileEnded = false; waitT = 0; },
    // jump the song to t seconds (dev skipTo)
    seek(t) {
      const buf = T.file ? buffers.get(T.file) : null;
      if (buf && running()) startFile(buf, t); else { zero = null; nextStep = Math.max(0, Math.ceil(t / (BEAT / 4))); }
    },
    // is the song file playing (or not needed)?
    ready() { return !T.file || fileOn || fileEnded; },
    setSection(name) {
      mix = MIX[name] ?? MIX.idle; mixName = name;
      const t = ctx.currentTime; lp.frequency.cancelScheduledValues(t); lp.frequency.setTargetAtTime(lpFor(), t, 0.3);
    },
    setFlow(level) { flow = level; },
    // the bar before a drop: noise riser, snare roll, the filter closes
    riser(beats = 4, next = 'drop') {
      if (fileOn && next !== 'floor') return;   // a produced song builds its own drops
      const t = nowT(), dur = beats * BEAT;
      hiss(flat, t, { f: 400, f2: 7000, q: 2, a: dur * 0.9, d: 0.1, peak: 0.16 });
      for (let i = 0; i < beats * 4; i++) hiss(music, t + i * BEAT / 4, { f: 1900, q: 0.7, d: 0.06, peak: 0.03 + 0.12 * i / (beats * 4) });
      lp.frequency.cancelScheduledValues(t); lp.frequency.setValueAtTime(18000, t); lp.frequency.exponentialRampToValueAtTime(700, t + dur);
    },
    // the drop lands: crash, sub boom, filter back open
    drop() {
      const t = nowT();
      if (fileOn) { lp.frequency.cancelScheduledValues(t); lp.frequency.setTargetAtTime(lpFor(), t, 0.05); return; }
      crash(t, 1.3, flat); osc(flat, t, { f: 90, f2: 35, glide: 0.6, a: 0.005, d: 0.8, peak: 0.8 });
      lp.frequency.cancelScheduledValues(t); lp.frequency.setValueAtTime(lpFor(), t);
    },
    // a hand riding a rail (on) at p: opens its lead stem, heard from the hand
    ride(side, on, p, amount = 1) {
      const ld = lead[side]; if (!ld) return;
      const t = ctx.currentTime;
      if (on !== ld.on) {
        ld.on = on; if (!on) ld.offT = musicNow;
        ld.gain.gain.setTargetAtTime(on ? 1 : 0, t, on ? 0.05 : 0.25);
        ld.filt.frequency.setTargetAtTime(on ? 2400 + 2600 * amount : 450, t, on ? 0.12 : 0.3);
      }
      if (ld.e && p) ld.e.anchor.position.set(p.x, p.y, p.z);
    },
    // k: how hard the slap was (0.5 soft .. 1.5 hard): louder, deeper, a crack on top
    taiko(p, perfect, k = 1) {
      const t = nowT(), d = at(p), ch = curChord(), v = 0.65 + 0.35 * Math.min(1.5, k);
      osc(d, t, { f: 140 - 15 * k, f2: 48, glide: 0.16 + 0.05 * k, a: 0.002, d: 0.42, peak: 1.0 * v });
      osc(d, t, { type: 'triangle', f: 210, f2: 120, glide: 0.08, a: 0.002, d: 0.12, peak: 0.35 * v });
      hiss(d, t, { type: 'lowpass', f: 900, d: 0.07, peak: 0.6 * v });
      if (k > 1.05) hiss(d, t, { type: 'highpass', f: 2500, d: 0.05, peak: 0.25 * (k - 1) });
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
    // a hand locks onto its rail: a quick bright chime from the hand
    lock(side, p) {
      const t = nowT(), ch = curChord();
      bell(t, ch.tones[side === 'left' ? 0 : 2] + 24, 0.9, at(p)); bell(t + 0.05, ch.tones[1] + 36, 0.6, at(p));
    },
    curtain(p) {
      const t = nowT();
      hiss(at(p), t, { f: 600, f2: 3000, q: 1.2, a: 0.05, d: 0.35, peak: 0.25 });
      const ch = curChord(); bell(t + 0.1, ch.tones[2] + 12, 1.4, flat); bell(t + 0.2, ch.tones[0] + 24, 1.2, flat);
    },
    // a floor tile reached the Hit Line with the player in its lane: a deep thump at the tile
    thump(p, k = 1) {
      const t = nowT(), d = at(p), ch = curChord();
      osc(d, t, { f: 95, f2: 38, glide: 0.25, a: 0.003, d: 0.45, peak: 1.0 * k });
      hiss(d, t, { type: 'lowpass', f: 500, d: 0.1, peak: 0.5 * k });
      bell(t, ch.tones[0] + 12, 0.9, d);
    },
    // Super Stomp: a huge boom, a crash and a sweep racing away into the tunnel
    stomp(p) {
      const t = nowT();
      osc(at(p), t, { f: 75, f2: 28, glide: 0.5, a: 0.002, d: 0.9, peak: 1.0 });
      crash(t, 1, flat);
      hiss(flat, t, { f: 3000, f2: 200, q: 1.5, a: 0.01, d: 0.7, peak: 0.25 });
    },
    // the gold Launch Pad: a fountain whoosh and a big chord as the chorus fires back up
    launch(p) {
      const t = nowT(), ch = curChord();
      hiss(at(p), t, { f: 300, f2: 9000, q: 1.2, a: 0.25, d: 0.5, peak: 0.4 });
      crash(t + 0.2, 1.4, flat);
      for (const m of [ch.root + 12, ...ch.tones, ch.tones[0] + 12]) osc(flat, t + 0.15, { type: 'sawtooth', f: mtof(m), a: 0.06, d: 1.4, peak: 0.06, lp: 600, lp2: 4000, q: 2 });
      for (let i = 0; i < 6; i++) bell(t + 0.1 + i * 0.06, ch.tones[i % 3] + 12 * (1 + Math.floor(i / 3)), 1.4, flat);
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
      const t = nowT(), ch = T.chords[0];
      crash(t, 1.4, flat);
      [0, 1, 2, 3, 4, 5].forEach(i => bell(t + i * 0.11, ch.tones[i % 3] + 12 * (1 + Math.floor(i / 3)), best ? 2 : 1.4, flat));
      for (const m of ch.tones) osc(flat, t + 0.66, { type: 'sawtooth', f: mtof(m), a: 0.1, d: 1.6, peak: 0.07, lp: 600, lp2: 3000 });
    },
    dispose() {
      stopFile();
      for (const x of live) { try { x.onended = null; x.stop(); } catch { /* not started */ } try { x.disconnect(); } catch { /* gone */ } }
      live.clear();
      for (const x of nodes) { try { x.disconnect(); } catch { /* gone */ } }
      for (const a of anchors) { for (const c of a.children) { try { c.disconnect?.(); } catch { /* gone */ } } a.removeFromParent(); }
    },
  };
}
