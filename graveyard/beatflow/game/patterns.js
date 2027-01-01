// Beat Flow choreography: sixteen hand-made 4-bar dance phrases (16 beats each)
// crafted so every one of the 4 tracks has its own signature physical identity:
//   Track 0 (Neon Bounce)      : Classic Wave Rails + Wing-Spread Stretches + Chest Taiko Arcs
//   Track 1 (Starlight Strings): Graceful Diagonal/Wide Stretches + Conductor Swipes + Lyrical Ribbons
//   Track 2 (Rainbow Bells)    : 3D Varied-Height Sky-Chime Arcs + Sparkle Swipes + Sunburst Stretches
//   Track 3 (Groove Floor)     : Heavy Floor Dance Showcase + Disco Sky-Punches + Funky Brass Arcs
// Every phrase keeps generous arm rests (3+ beats with no rail), stays cleanly
// inside the auto-scaled reach envelope, and avoids overlapping hand conflicts.
// Units: beats from phrase start; nx -1 (left) .. 1 (right) across ±0.52 m;
// ny 0 (chest-low) .. 1 (high shoulder / sky-arc).
// Hands: 'L' cyan (left), 'R' magenta (right). Gold only means clap, stretch peak, and launch.

const mirror = pts => pts.map(([b, x, y]) => [b, -x, y]);
const rail = (hand, pts) => ({ kind: 'rail', hand, pts });
const drum = (at, hand, nx, ny = 0.22) => ({ kind: 'drum', at, hand, nx, ny });
const chime = (at, hand, nx, ny = 0.55, pitch = 0) => ({ kind: 'chime', at, hand, nx, ny, pitch });
const swipe = (at, hand, nx, ny = 0.52, dir = 'out') => ({ kind: 'swipe', at, hand, nx, ny, dir });
const stretch = (at, dur = 3.5, style = 'wide') => ({ kind: 'stretch', at, dur, style });
const clap = at => ({ kind: 'clap', at });
const duck = at => ({ kind: 'duck', at });
const curtain = (at, side) => ({ kind: 'curtain', at, side });

const OPEN_L = [[0, -0.1, 0.2], [2, -0.5, 0.55], [4, -0.95, 0.8], [6, -0.6, 0.45], [8, -0.15, 0.15]];
// a circle (rx, ry in lane units) round (cx, cy), one beat per eighth of a turn
const circle = (b0, cx, cy, rx, ry, a0 = Math.PI) => Array.from({ length: 9 }, (_, i) => {
  const a = a0 - i * Math.PI / 4;
  return [b0 + i, +(cx + rx * Math.cos(a)).toFixed(3), +(cy + ry * Math.sin(a)).toFixed(3)];
});
const SPIRAL_L = circle(0, -0.45, 0.5, 0.35, 0.4);

export const PHRASES = [
  // 0: both hands start together in the middle, open wide and up, then finish on chest-to-shoulder drums
  { name: 'Open Arms', events: [
    rail('L', OPEN_L), rail('R', mirror(OPEN_L)),
    drum(10, 'L', -0.42, 0.22), drum(11, 'R', 0.42, 0.34), drum(12, 'L', -0.46, 0.48), drum(14, 'R', 0.46, 0.58),
  ] },
  // 1: a wave rolls in from the left hand, then the right hand rolls it back
  { name: 'Passing Wave', events: [
    rail('L', [[0, -0.9, 0.3], [1, -0.7, 0.7], [2, -0.4, 0.85], [3, -0.2, 0.5], [4, -0.05, 0.2]]),
    rail('R', [[4, 0.9, 0.3], [5, 0.7, 0.7], [6, 0.4, 0.85], [7, 0.2, 0.5], [8, 0.05, 0.2]]),
    drum(10, 'L', -0.38, 0.24), drum(11, 'R', 0.38, 0.38), drum(12, 'L', -0.38, 0.50), drum(13, 'R', 0.38, 0.62),
  ] },
  // 2: bouncy chest-to-shoulder taiko arc into a gold clap climax
  { name: 'Taiko Groove', events: [
    drum(0, 'L', -0.44, 0.18), drum(2, 'R', 0.44, 0.28), drum(4, 'L', -0.52, 0.42), drum(6, 'R', 0.52, 0.52),
    drum(8, 'L', -0.28, 0.24), drum(9, 'R', 0.28, 0.34), drum(10, 'L', -0.50, 0.52), drum(11, 'R', 0.50, 0.62),
    clap(14),
  ] },
  // 3: Pose Gate + sweeping rise + bright shoulder accents
  { name: 'Duck & Sweep', events: [
    duck(3),
    rail('L', [[6, -0.1, 0.0], [8, -0.45, 0.45], [10, -0.8, 0.95]]),
    rail('R', [[6, 0.1, 0.0], [8, 0.45, 0.45], [10, 0.8, 0.95]]),
    drum(12, 'L', -0.34, 0.35), drum(13, 'R', 0.34, 0.48),
  ] },
  // 4: Disco Lean Pose Gates + swaying flourish
  { name: 'Curtain Sway', events: [
    curtain(4, 1),
    rail('L', [[6, -0.25, 0.25], [7.5, -0.75, 0.65], [9, -0.35, 0.25]]),
    curtain(12, -1),
    drum(14, 'L', -0.38, 0.32), drum(15, 'R', 0.38, 0.46),
  ] },
  // 5: cross the arms (left under, right over), hold, and open them again
  { name: 'Crossover', events: [
    rail('L', [[0, -0.55, 0.45], [2, 0.0, 0.15], [4, 0.5, 0.4]]),
    rail('R', [[0, 0.55, 0.55], [2, 0.0, 0.85], [4, -0.5, 0.6]]),
    rail('L', [[6, 0.5, 0.4], [8, 0.0, 0.15], [10, -0.55, 0.45]]),
    rail('R', [[6, -0.5, 0.6], [8, 0.0, 0.85], [10, 0.55, 0.55]]),
    drum(12, 'L', -0.42, 0.28), drum(14, 'R', 0.42, 0.46),
  ] },
  // 6: cascading 3D drum arc rising from center chest to wide shoulders
  { name: 'Cascade Drums', events: [
    drum(0, 'L', -0.54, 0.20), drum(1, 'R', 0.54, 0.28), drum(2, 'L', -0.26, 0.42), drum(3, 'R', 0.26, 0.52),
    drum(4, 'L', -0.58, 0.48), drum(5, 'R', 0.58, 0.58), drum(6, 'L', -0.24, 0.68), drum(7, 'R', 0.24, 0.76),
    rail('L', [[9, -0.7, 0.2], [11, -0.25, 0.75], [13, -0.6, 0.25]]),
    rail('R', [[9, 0.7, 0.2], [11, 0.25, 0.75], [13, 0.6, 0.25]]),
  ] },
  // 7: mirrored spiral chorus into gold clap
  { name: 'Spiral Chorus', events: [
    rail('L', SPIRAL_L), rail('R', mirror(SPIRAL_L)),
    drum(9, 'L', -0.38, 0.36), drum(10, 'R', 0.38, 0.48),
    clap(13),
  ] },
  // 8: Wing Spread — catch at center chest and open arms wide, outward swipes, then Sunburst V-lift!
  { name: 'Wing Spread', events: [
    stretch(1, 3.5, 'wide'),
    swipe(6, 'L', -0.44, 0.52, 'out'),
    swipe(8, 'R', 0.44, 0.52, 'out'),
    stretch(10.5, 3.5, 'sunburst'),
  ] },
  // 9: Conductor Swipes — expressive sweeping orchestral gestures & diagonal ballet arm stretch
  { name: 'Conductor Swipes', events: [
    swipe(0, 'L', -0.36, 0.52, 'out'),
    swipe(2, 'R', 0.36, 0.52, 'out'),
    stretch(4.5, 3.5, 'diagR'),
    swipe(9.5, 'L', -0.45, 0.72, 'diagUp'),
    swipe(11, 'R', 0.45, 0.72, 'diagUp'),
    rail('L', [[12.5, -0.72, 0.75], [14, -0.36, 0.45], [15.5, -0.1, 0.2]]),
  ] },
  // 10: Ballet Horizon — diagonal open stretch, graceful high violin ribbon, cross swipes & gold clap
  { name: 'Ballet Horizon', events: [
    stretch(0.5, 3.5, 'diagL'),
    rail('R', [[5, 0.14, 0.32], [7, 0.68, 0.82], [9, 0.88, 0.56]]),
    swipe(10.5, 'L', -0.36, 0.54, 'cross'),
    swipe(12, 'R', 0.36, 0.54, 'cross'),
    clap(14),
  ] },
  // 11: Sky Chime Arc — sweeping 6-note 3D semicircular bell rainbow from wide-chest over high-halo!
  { name: 'Sky Chime Arc', events: [
    chime(0, 'L', -0.78, 0.26, 0),
    chime(1.5, 'L', -0.48, 0.62, 1),
    chime(3, 'L', -0.18, 0.92, 2),
    chime(4.5, 'R', 0.18, 0.92, 3),
    chime(6, 'R', 0.48, 0.62, 4),
    chime(7.5, 'R', 0.78, 0.26, 5),
    swipe(10, 'L', -0.48, 0.62, 'out'),
    swipe(10, 'R', 0.48, 0.62, 'out'),
    clap(14),
  ] },
  // 12: Bell Cascade — alternating high/wide crystal chimes into a joyful Sunburst Stretch!
  { name: 'Bell Cascade', events: [
    chime(0, 'L', -0.60, 0.82, 4),
    chime(1, 'R', 0.60, 0.82, 5),
    chime(2, 'L', -0.34, 0.40, 2),
    chime(3, 'R', 0.34, 0.40, 3),
    chime(4, 'L', -0.74, 0.56, 1),
    chime(5, 'R', 0.74, 0.56, 4),
    stretch(7, 3.5, 'sunburst'),
    chime(12, 'L', -0.44, 0.74, 3),
    chime(13, 'R', 0.44, 0.74, 5),
    chime(14.5, 'R', 0.20, 0.94, 6),
  ] },
  // 13: Disco Sky-Punch — Saturday Night Fever diagonal sky punches + Pose Gate + double outward burst!
  { name: 'Disco Sky-Punch', events: [
    swipe(0, 'R', 0.44, 0.78, 'diagUp'),
    swipe(2, 'L', -0.44, 0.78, 'diagUp'),
    swipe(4, 'R', 0.50, 0.84, 'diagUp'),
    swipe(6, 'L', -0.50, 0.84, 'diagUp'),
    duck(9),
    swipe(12, 'L', -0.44, 0.56, 'out'),
    swipe(12, 'R', 0.44, 0.56, 'out'),
    clap(14.5),
  ] },
  // 14: Funky Brass Arc — Disco Lean poses, angled chest-to-sky brass accents & wide arm stretch!
  { name: 'Funky Brass Arc', events: [
    curtain(2, 1),
    drum(5, 'L', -0.52, 0.34),
    drum(6, 'R', 0.52, 0.42),
    swipe(7.5, 'R', 0.42, 0.82, 'up'),
    stretch(9.5, 3.5, 'wide'),
    curtain(14, -1),
  ] },
  // 15: Starlight Finale — soaring chime arc, double outward wing swipe, Sunburst Stretch & Gold Clap!
  { name: 'Starlight Finale', events: [
    chime(0, 'L', -0.70, 0.42, 0),
    chime(1, 'R', 0.70, 0.42, 2),
    chime(2, 'L', -0.38, 0.88, 4),
    chime(3, 'R', 0.38, 0.88, 5),
    swipe(5, 'L', -0.48, 0.62, 'out'),
    swipe(5, 'R', 0.48, 0.62, 'out'),
    stretch(7.5, 3.5, 'sunburst'),
    clap(13.5),
  ] },
];
export const PHRASE_BEATS = 16;
export const INTRO_BEATS = 8;
export const AFTER_FLOOR = 4;   // beats left empty after a Floor Drop

// Floor Drops: the top goes quiet and bright Cyan Left (<-) / Magenta Right (->)
// arrow step tiles and full-width Knee-High Jump Hurdles slide along the floor
// to your standing Hit Line, one every two beats; the gold Launch Hurdle ends
// each Floor Drop and fires the chorus back up!
const tile = (at, lane) => ({ kind: 'tile', at, lane });
const jump = at => ({ kind: 'jump', at, lane: 0 });
export const FLOOR_PHRASES = [
  { name: 'Stepping Stones', events: [tile(0, -1), tile(2, 1), tile(4, -1), tile(6, 1), jump(8), tile(10, -1), tile(12, 1), { kind: 'pad', at: 14, lane: 0 }] },
  { name: 'Hop Scotch', events: [tile(0, -1), tile(2, -1), tile(4, 1), jump(6), tile(8, 1), tile(10, -1), tile(12, 1), { kind: 'pad', at: 14, lane: 0 }] },
  { name: 'Disco Side-Slide', events: [tile(0, -1), tile(2, 1), jump(4), tile(6, 1), tile(8, -1), jump(10), tile(12, -1), { kind: 'pad', at: 14, lane: 0 }] },
  { name: 'Jump Party', events: [tile(0, 1), tile(2, -1), jump(4), tile(6, -1), tile(8, 1), jump(10), tile(12, 1), { kind: 'pad', at: 14, lane: 0 }] },
];

// Each track has its own distinct physical choreography & signature toys (~2 minutes each),
// keeping all 5 Pose Gates, generous arm rests, zero overlapping events, and 4 beats of
// breathing room after each Floor Drop.
export const SONG = [
  { name: 'warmup', phrases: [0, 8] },
  { name: 'groove', phrases: [2, 4, 5] },
  { name: 'floor', floor: [0] },
  { name: 'build', phrases: [8, 3] },
  { name: 'drop', phrases: [7, 15, 3] },
  { name: 'chill', phrases: [1], chill: true },
  { name: 'floor', floor: [1] },
  { name: 'peak', phrases: [4, 15] },
];

const TRACK_SONGS = [
  // Track 0: Neon Bounce (108 BPM, Starlight Synth) — signature Wave Rails + Wing-Spread Stretches + Chest Taiko Arcs
  SONG,
  // Track 1: Starlight Strings (102 BPM, Bowed Violin) — Graceful Wing & Diagonal Stretches + Conductor Swipes + High Ribbons
  [
    { name: 'warmup', phrases: [9, 1] },
    { name: 'groove', phrases: [10, 4, 8] },
    { name: 'floor', floor: [1] },
    { name: 'build', phrases: [9, 3] },
    { name: 'drop', phrases: [10, 8, 3] },
    { name: 'chill', phrases: [0], chill: true },
    { name: 'floor', floor: [0] },
    { name: 'peak', phrases: [4, 15] },
  ],
  // Track 2: Rainbow Bells (116 BPM, Sparkle Bells) — 3D Sky-Chime Arcs + Outward Sparkle Swipes + Sunburst Stretches
  [
    { name: 'warmup', phrases: [11, 12] },
    { name: 'groove', phrases: [11, 4, 12] },
    { name: 'floor', floor: [0] },
    { name: 'build', phrases: [12, 3] },
    { name: 'drop', phrases: [15, 11, 3] },
    { name: 'chill', phrases: [1], chill: true },
    { name: 'floor', floor: [1] },
    { name: 'peak', phrases: [4, 15] },
  ],
  // Track 3: Groove Floor (118 BPM, Funky Brass & Slap Bass) — 45% Floor Showcase + Disco Sky-Punches + Brass Arcs + All 5 Poses
  [
    { name: 'warmup', phrases: [13] },
    { name: 'floor', floor: [0, 2] },
    { name: 'groove', phrases: [14, 13] },
    { name: 'floor', floor: [1, 3] },
    { name: 'build', phrases: [8] },
    { name: 'drop', phrases: [13, 3] },
    { name: 'chill', phrases: [1], chill: true },
    { name: 'floor', floor: [2, 3, 0] },
    { name: 'peak', phrases: [14, 15] },
  ],
];

function chillOf(events) {
  const first = events.find(e => e.kind === 'rail');
  return first ? [{ kind: 'rail', hand: first.hand, pts: first.pts.map(([b, x, y]) => [b * 1.25, x * 0.8, y * 0.45]) }] : [];
}

// The whole song as a flat, time-sorted list, starting at absolute beat `start`.
// Rails get t0/t1 (absolute beats) and origin (the beat their pts count from);
// everything else gets t (absolute beat). Also the section starts and the end.
export function buildSong(start = 0, trackIdx = 0) {
  const plan = TRACK_SONGS[((trackIdx % TRACK_SONGS.length) + TRACK_SONGS.length) % TRACK_SONGS.length] ?? SONG;
  const events = [], sections = [];
  let beat = start + INTRO_BEATS, id = 0;
  let afterFloor = false;
  for (const sec of plan) {
    sections.push({ name: sec.name, beat });
    for (const p of sec.phrases ?? sec.floor) {
      const src = sec.floor ? FLOOR_PHRASES[p].events : sec.chill ? chillOf(PHRASES[p].events) : PHRASES[p].events;
      // the first bar after a Floor Drop stays empty up top: a breath to look up again
      // without moving the phrases off the music's 4-bar grid
      const gap = !sec.floor && afterFloor ? AFTER_FLOOR : 0;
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
