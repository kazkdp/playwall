// Beat Smash songs: three arrangements baked into code (no audio files).
// Pure data + pure helpers (no SDK import), so tests can load them in Node.
//
// A song: bpm, how many beats ahead a block leaves the wall (`travel`), the
// melody loop (`notes`: [beat, note, beats?, 'stream' | 'bg'?]), chords per stretch of
// beats, drum and bass patterns (16 steps a bar, one char a 16th), its lead
// instrument and its wall colours. Every melody note is a block (or a Sparkle
// Stream for long notes) unless it comes too soon after the previous block;
// those stay in the music as quiet background notes.

export const INTRO = 4;          // beats of drums before the first block arrives
export const MIN_GAP = 0.4;      // seconds between blocks; closer notes are background only
export const LANES = 4;

const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
// 'C5' -> 72, 'F#4' -> 66, 'Bb3' -> 58
export function midi(name) {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!m) throw new Error(`bad note ${name}`);
  return 12 * (Number(m[3]) + 1) + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}
export const freq = m => 440 * Math.pow(2, (m - 69) / 12);

// Chord name -> { root (midi, octave 2), tones (semitones above root) }
const QUALITY = { '': [0, 4, 7], m: [0, 3, 7], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], '7': [0, 4, 7, 10], sus2: [0, 2, 7], add9: [0, 4, 7, 14] };
export function chord(name) {
  const m = /^([A-G])([#b]?)(.*)$/.exec(name);
  if (!m || !QUALITY[m[3]]) throw new Error(`bad chord ${name}`);
  return { root: midi(`${m[1]}${m[2]}2`), tones: QUALITY[m[3]] };
}

const A = (o, list) => list.map(([b, n, len = 1, kind]) => [b + o, n, len, kind]);

// 1. Starlight Twinkle: Twinkle Twinkle Little Star (traditional, public domain).
const twinkleA = o => A(o, [[0, 'C5'], [1, 'C5'], [2, 'G5'], [3, 'G5'], [4, 'A5'], [5, 'A5'], [6, 'G5', 2],
  [8, 'F5'], [9, 'F5'], [10, 'E5'], [11, 'E5'], [12, 'D5'], [13, 'D5'], [14, 'C5', 2]]);
const twinkleB = o => A(o, [[0, 'G5'], [1, 'G5'], [2, 'F5'], [3, 'F5'], [4, 'E5'], [5, 'E5'], [6, 'D5', 2],
  [8, 'G5'], [9, 'G5'], [10, 'F5'], [11, 'F5'], [12, 'E5'], [13, 'E5'], [14, 'D5', 2]]);
const twinkleEnd = twinkleA(32).map(n => (n[0] === 46 ? [46, 'C5', 4, 'stream'] : n));

// 2. Joyful Bounce: Ode to Joy (Beethoven, public domain).
const odeA = (o, end) => A(o, [[0, 'E5'], [1, 'E5'], [2, 'F5'], [3, 'G5'], [4, 'G5'], [5, 'F5'], [6, 'E5'], [7, 'D5'],
  [8, 'C5'], [9, 'C5'], [10, 'D5'], [11, 'E5'], ...end]);
const odeB = o => A(o, [[0, 'D5'], [1, 'D5'], [2, 'E5'], [3, 'C5'], [4, 'D5'], [5, 'E5', .5], [5.5, 'F5', .5], [6, 'E5'], [7, 'C5'],
  [8, 'D5'], [9, 'E5', .5], [9.5, 'F5', .5], [10, 'E5'], [11, 'D5'], [12, 'C5'], [13, 'D5'], [14, 'G4', 2]]);

export const SONGS = [
  {
    id: 'twinkle', title: 'Starlight Twinkle', bpm: 95, travel: 3, lead: 'marimba',
    orb: 'star', orbColor: 0x3ff0ff, accent: [0x1fd8ff, 0x7a5cff],
    loop: 52,
    notes: [...twinkleA(0), ...twinkleB(16), ...twinkleEnd],
    chords: [['C', 2], ['C', 2], ['F', 2], ['C', 2], ['F', 2], ['C', 2], ['G', 2], ['C', 2],
      ['C', 2], ['F', 2], ['C', 2], ['G', 2], ['C', 2], ['F', 2], ['C', 2], ['G', 2],
      ['C', 2], ['C', 2], ['F', 2], ['C', 2], ['F', 2], ['C', 2], ['G', 2], ['C', 2], ['Cadd9', 4]],
    drums: { kick: 'x.......x.......', snare: '....x.......x...', hat: '..x...x...x...x.', clap: '' },
    bass: '1.......5...1...', pad: .5, swing: 0,
  },
  {
    id: 'ode', title: 'Joyful Bounce', bpm: 110, travel: 3, lead: 'pop',
    orb: 'sun', orbColor: 0xffc23a, accent: [0xffb52e, 0xff3d8b],
    loop: 64,
    notes: [...odeA(0, [[12, 'E5', 1.5], [13.5, 'D5', .5, 'bg'], [14, 'D5', 2, 'stream']]),
      ...odeA(16, [[12, 'D5', 1.5], [13.5, 'C5', .5, 'bg'], [14, 'C5', 2]]),
      ...odeB(32),
      ...odeA(48, [[12, 'D5', 1.5], [13.5, 'C5', .5, 'bg'], [14, 'C5', 2, 'stream']])],
    chords: [['C', 4], ['G', 4], ['C', 4], ['G', 4], ['C', 4], ['G', 4], ['C', 4], ['C', 4],
      ['G', 4], ['C', 4], ['G', 4], ['G7', 4], ['C', 4], ['G', 4], ['C', 4], ['C', 4]],
    drums: { kick: 'x...x...x...x...', snare: '', hat: 'x.x.x.x.x.x.x.x.', clap: '....x.......x...' },
    bass: '1.1.1.1.5.5.8.1.', pad: .35, swing: 0,
  },
  {
    // An original melody for PlayWall (A minor pentatonic), made for Beat Smash.
    id: 'cosmic', title: 'Cosmic Chill', bpm: 100, travel: 3, lead: 'kalimba',
    orb: 'moon', orbColor: 0xb07cff, accent: [0x9d6bff, 0x2fe0c8],
    loop: 64,
    notes: A(0, [
      [0, 'E5'], [1, 'G5'], [2, 'A5', 2], [4, 'G5'], [5, 'E5'], [6, 'D5', 2],
      [8, 'C5'], [9, 'D5'], [10, 'E5'], [11, 'G5'], [12, 'E5', 4, 'stream'],
      [16, 'A4'], [17, 'C5'], [18, 'D5'], [19, 'E5'], [20, 'G5', 2], [22, 'E5', 2],
      [24, 'D5'], [25, 'C5'], [26, 'A4', 2], [28, 'C5', 4, 'stream'],
      [32, 'E5'], [33, 'E5'], [34, 'G5'], [35, 'A5'], [36, 'C6', 2], [38, 'A5', 2],
      [40, 'G5'], [41, 'E5'], [42, 'D5'], [43, 'E5'], [44, 'A5', 4, 'stream'],
      [48, 'G5'], [49, 'E5'], [50, 'D5'], [51, 'C5'], [52, 'D5', 2], [54, 'E5', 2],
      [56, 'C5'], [57, 'A4'], [58, 'C5'], [59, 'D5'], [60, 'A4', 4, 'stream'],
    ]),
    chords: [['Am7', 4], ['Fmaj7', 4], ['C', 4], ['G', 4], ['Am7', 4], ['Fmaj7', 4], ['C', 4], ['G', 4],
      ['Am7', 4], ['Fmaj7', 4], ['C', 4], ['Gsus2', 4], ['Am7', 4], ['Fmaj7', 4], ['C', 4], ['G', 4]],
    drums: { kick: 'x.....x...x.....', snare: '....x.......x...', hat: '..x...x...x...xx', clap: '' },
    bass: '1.....1...5.....', pad: .75, swing: .12,
  },
];

// Which lane a pitch goes to: the song's pitches in order, split into four
// groups (low notes on the left, cyan; high notes on the right, magenta).
export function laneMap(notes) {
  const pitches = [...new Set(notes.map(n => midi(n[1])))].sort((a, b) => a - b);
  const map = new Map();
  pitches.forEach((p, i) => map.set(p, Math.min(LANES - 1, Math.floor(i * LANES / pitches.length))));
  return map;
}

// Song -> events in loop order: { beat, midi, lane, beats, kind: 'cube' | 'stream' | 'ghost' }.
export function compile(song) {
  const spb = 60 / song.bpm, lanes = laneMap(song.notes);
  const sorted = [...song.notes].sort((a, b) => a[0] - b[0]);
  let last = -Infinity;
  const events = sorted.map(([beat, name, beats, kind]) => {
    const m = midi(name);
    let k = kind === 'stream' ? 'stream' : 'cube';
    if (kind === 'bg' || (beat - last) * spb < MIN_GAP) k = 'ghost'; // 'bg': a pick-up note, background only
    else last = beat + (k === 'stream' ? beats - 1 : 0); // a stream holds its lane until its last beat
    return { beat, midi: m, lane: lanes.get(m), beats, kind: k };
  });
  // the chord under each beat of the loop
  const chordAt = [];
  for (const [name, beats] of song.chords) for (let i = 0; i < beats; i++) chordAt.push(name);
  return { ...song, spb, events, chordAt };
}

export const COMPILED = SONGS.map(compile);
