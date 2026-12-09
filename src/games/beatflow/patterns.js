// Beat Flow choreography: eight hand-made 4-bar dance phrases (16 beats at
// 112 BPM, about 8.6 s each) and the song that strings them together.
// Nothing is random: each phrase guides the body through one movement idea,
// and every phrase leaves the arms a rest (beats with no rail, or only
// waist-high drums) so nobody holds their arms up for long.
// Units: beats from the phrase start; nx -1 (left) .. 1 (right) across the
// player's ±0.52 m lane; ny 0 (eye - 0.36 m) .. 1 (eye - 0.08 m) for rails.
// Hands: 'L' cyan (left), 'R' magenta (right). (No either-hand gold rail:
// Kas found it confusing; gold only means clap and launch.)
// Kinds: rail {hand, pts: [[beat, nx, ny], ...]}, drum {at, nx, hand},
// clap {at} (gold clap drop, phrase climax), duck {at} (high beam passes
// over the head at `at`), curtain {at, side} (covers side +1 right / -1 left).
// Floor phrases: tile {at, lane: -1 left (red) / +1 right (green)} reaches the
// Hit Line at `at`; pad {at} is the gold Launch Pad that ends a Floor Drop.

const mirror = pts => pts.map(([b, x, y]) => [b, -x, y]);
const rail = (hand, pts) => ({ kind: 'rail', hand, pts });
const drum = (at, hand, nx) => ({ kind: 'drum', at, hand, nx });
const clap = at => ({ kind: 'clap', at });
const duck = at => ({ kind: 'duck', at });
const curtain = (at, side) => ({ kind: 'curtain', at, side });

// Round 3 (Kas 2026-12-09, outside review): phrases are dance moves, not
// shapes. Like Beat Saber's "instructed motion", each one leads the body
// through a movement a dancer would make (open the arms, a wave passing from
// one hand to the other, crossing the arms, both hands circling) so you dance
// without being taught.
const OPEN_L = [[0, -0.1, 0.2], [2, -0.5, 0.55], [4, -0.95, 0.8], [6, -0.6, 0.45], [8, -0.15, 0.15]];
// a circle (rx, ry in lane units) round (cx, cy), one beat per eighth of a turn
const circle = (b0, cx, cy, rx, ry, a0 = Math.PI) => Array.from({ length: 9 }, (_, i) => {
  const a = a0 - i * Math.PI / 4;
  return [b0 + i, +(cx + rx * Math.cos(a)).toFixed(3), +(cy + ry * Math.sin(a)).toFixed(3)];
});
const SPIRAL_L = circle(0, -0.45, 0.5, 0.35, 0.4);

export const PHRASES = [
  // both hands start together low in the middle, open wide and up, and close again
  { name: 'Open Arms', events: [
    rail('L', OPEN_L), rail('R', mirror(OPEN_L)),
    drum(10, 'L', -0.4), drum(11, 'R', 0.4), drum(12, 'L', -0.4), drum(14, 'R', 0.4),
  ] },
  // a wave rolls in from the left hand, then the right hand rolls it back
  { name: 'Passing Wave', events: [
    rail('L', [[0, -0.9, 0.3], [1, -0.7, 0.7], [2, -0.4, 0.85], [3, -0.2, 0.5], [4, -0.05, 0.2]]),
    rail('R', [[4, 0.9, 0.3], [5, 0.7, 0.7], [6, 0.4, 0.85], [7, 0.2, 0.5], [8, 0.05, 0.2]]),
    drum(10, 'L', -0.35), drum(11, 'R', 0.35), drum(12, 'L', -0.35), drum(13, 'R', 0.35),
  ] },
  { name: 'Taiko Groove', events: [
    drum(0, 'L', -0.4), drum(2, 'R', 0.4), drum(4, 'L', -0.4), drum(6, 'R', 0.4),
    drum(8, 'L', -0.25), drum(9, 'R', 0.25), drum(10, 'L', -0.45), drum(11, 'R', 0.45),
    clap(14),
  ] },
  { name: 'Duck & Sweep', events: [
    duck(3),
    rail('L', [[6, -0.1, 0.0], [8, -0.45, 0.45], [10, -0.8, 0.95]]),
    rail('R', [[6, 0.1, 0.0], [8, 0.45, 0.45], [10, 0.8, 0.95]]),
    drum(12, 'L', -0.3), drum(13, 'R', 0.3),
  ] },
  { name: 'Curtain Sway', events: [
    curtain(4, 1), rail('L', [[1, -0.2, 0.3], [3, -0.7, 0.6], [5, -0.9, 0.3]]),
    curtain(11, -1), rail('R', [[8, 0.2, 0.3], [10, 0.7, 0.6], [12, 0.9, 0.3]]),
    drum(14, 'L', -0.2), drum(15, 'R', 0.2),
  ] },
  // cross the arms (left under, right over), hold, and open them again
  { name: 'Crossover', events: [
    rail('L', [[0, -0.55, 0.45], [2, 0.0, 0.15], [4, 0.5, 0.4]]),
    rail('R', [[0, 0.55, 0.55], [2, 0.0, 0.85], [4, -0.5, 0.6]]),
    rail('L', [[6, 0.5, 0.4], [8, 0.0, 0.15], [10, -0.55, 0.45]]),
    rail('R', [[6, -0.5, 0.6], [8, 0.0, 0.85], [10, 0.55, 0.55]]),
    drum(12, 'L', -0.4), drum(14, 'R', 0.4),
  ] },
  { name: 'Cascade Drums', events: [
    drum(0, 'L', -0.5), drum(1, 'R', 0.5), drum(2, 'L', -0.25), drum(3, 'R', 0.25),
    drum(4, 'L', -0.5), drum(5, 'R', 0.5), drum(6, 'L', -0.2), drum(7, 'R', 0.2),
    rail('L', [[9, -0.7, 0.2], [11, -0.25, 0.75], [13, -0.6, 0.25]]),
    rail('R', [[9, 0.7, 0.2], [11, 0.25, 0.75], [13, 0.6, 0.25]]),
  ] },
  // the chorus: both hands draw a full circle, mirrored, then the gold clap
  { name: 'Spiral Chorus', events: [
    rail('L', SPIRAL_L), rail('R', mirror(SPIRAL_L)),
    drum(9, 'L', -0.35), drum(10, 'R', 0.35),
    clap(13),
  ] },
];
export const PHRASE_BEATS = 16;
export const INTRO_BEATS = 8;
export const AFTER_FLOOR = 4;   // beats left empty after a Floor Drop   // the groove plays two bars before the first phrase

// Floor Drops: the top goes quiet and red (left) / green (right) tiles slide
// out of the tunnel along the floor to the Hit Line, one every two beats;
// the last is the gold Launch Pad that fires the chorus back up.
const tile = (at, lane) => ({ kind: 'tile', at, lane });
export const FLOOR_PHRASES = [
  { name: 'Stepping Stones', events: [tile(0, -1), tile(2, 1), tile(4, -1), tile(6, 1), tile(8, -1), tile(10, 1), tile(12, -1), { kind: 'pad', at: 14, lane: 0 }] },
  { name: 'Hop Scotch', events: [tile(0, -1), tile(2, -1), tile(4, 1), tile(6, 1), tile(8, -1), tile(10, 1), tile(12, 1), { kind: 'pad', at: 14, lane: 0 }] },
];

// The song: Warmup -> Groove -> Floor Drop -> Build -> Drop -> Chill Wave ->
// Floor Drop -> Peak, 15 phrases (about 2 to 2.4 minutes depending on the
// track's tempo); the floor is about an eighth of it. Chill Wave keeps only
// one low, slow rail: a breather for the arms.
export const SONG = [
  { name: 'warmup', phrases: [0, 1] },
  { name: 'groove', phrases: [2, 4, 5] },
  { name: 'floor', floor: [0] },
  { name: 'build', phrases: [6, 3] },
  { name: 'drop', phrases: [7, 2, 3] },
  { name: 'chill', phrases: [1], chill: true },
  { name: 'floor', floor: [1] },
  { name: 'peak', phrases: [4, 7] },
];

function chillOf(events) {
  const first = events.find(e => e.kind === 'rail');
  return first ? [{ kind: 'rail', hand: first.hand, pts: first.pts.map(([b, x, y]) => [b * 1.25, x * 0.8, y * 0.45]) }] : [];
}

// The whole song as a flat, time-sorted list, starting at absolute beat `start`.
// Rails get t0/t1 (absolute beats) and origin (the beat their pts count from);
// everything else gets t (absolute beat). Also the section starts and the end.
export function buildSong(start = 0) {
  const events = [], sections = [];
  let beat = start + INTRO_BEATS, id = 0;
  let afterFloor = false;
  for (const sec of SONG) {
    sections.push({ name: sec.name, beat });
    for (const p of sec.phrases ?? sec.floor) {
      const src = sec.floor ? FLOOR_PHRASES[p].events : sec.chill ? chillOf(PHRASES[p].events) : PHRASES[p].events;
      // the first bar after a Floor Drop stays empty up top: a breath to look up again
      // (Kas 2026-12-09) without moving the phrases off the music's 4-bar grid
      const gap = afterFloor ? AFTER_FLOOR : 0;
      afterFloor = !!sec.floor;
      for (const e of src) {
        if (gap && (e.kind === 'rail' ? e.pts[0][0] : e.at) < gap) continue;
        const ev = { ...e, id: id++, phrase: p, section: sec.name, done: false };
        if (e.kind === 'rail') { ev.origin = beat; ev.t0 = beat + e.pts[0][0]; ev.t1 = beat + e.pts[e.pts.length - 1][0]; ev.t = ev.t0; }
        else ev.t = beat + e.at;
        events.push(ev);
      }
      beat += PHRASE_BEATS;
    }
  }
  events.sort((a, b) => a.t - b.t);
  return { events, sections, end: beat };
}
