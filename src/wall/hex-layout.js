// The pod cluster: a hand-designed, organic group of flat-top hex pods that
// floats on the wall (Kas's reference picture, 2026-12-04), instead of a grid
// tiled over the whole wall. Positions are in units of R, the radius of a
// medium pod slot; the cluster is centred and scaled to fit the wall.
// Coordinates are wall-local metres, origin at the wall centre, y up.
const SQ3 = Math.sqrt(3);
const H = SQ3 / 2; // flat-top hex: half height per unit radius

// Slots on a flat-top hex grid: x = 1.5 * column, y = sqrt(3) * (row + column/2).
// size: share of the slot the pod fills; depth: how far the pod stands out (m).
const GAME_SLOTS = [
  { x: 0, y: 0, size: 1, depth: .12 },            // first game: the middle
  { x: -1.5, y: H, size: .92, depth: .1 },
  { x: 1.5, y: H, size: .92, depth: .105 },
  { x: -1.5, y: -H, size: .9, depth: .1 },
  { x: 1.5, y: -H, size: .9, depth: .095 },
  { x: 0, y: 2 * H, size: .9, depth: .1 },
  { x: -3, y: 0, size: .86, depth: .09 },
];
// Empty slots: thin glowing outlines that frame the cluster and hold space.
const OUTLINE_SLOTS = [
  { x: 0, y: -2 * H, size: .68, color: 0xffe08a },
  { x: 3, y: 0, size: .8, color: 0x8ec5ff },
  { x: -3, y: 2 * H, size: .7, color: 0x9fe8cf },
  { x: -1.5, y: -3 * H, size: .62, color: 0xffb08a },
  { x: 3, y: 2 * H, size: .58, color: 0xc9b6ff },
];
export const MAX_R = .17;   // medium pod about 26 cm across at most
export const MIN_R = .06;

function bounds(slots) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const s of slots) {
    x0 = Math.min(x0, s.x - s.size); x1 = Math.max(x1, s.x + s.size);
    y0 = Math.min(y0, s.y - s.size * H); y1 = Math.max(y1, s.y + s.size * H);
  }
  return { x0, x1, y0, y1 };
}

// Lay out n game pods (n <= 7 for now) and the outlines.
export function clusterLayout(width, height, n) {
  const games = GAME_SLOTS.slice(0, Math.max(0, Math.min(n, GAME_SLOTS.length)));
  const all = [...games, ...OUTLINE_SLOTS];
  const b = bounds(all);
  const R = Math.max(MIN_R, Math.min(MAX_R, (width * .94) / (b.x1 - b.x0), (height * .94) / (b.y1 - b.y0)));
  const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
  const place = s => ({ ...s, x: (s.x - cx) * R, y: (s.y - cy) * R, r: s.size * R });
  return { R, games: games.map(place), outlines: OUTLINE_SLOTS.map(place) };
}

// The pull-ring that takes you home during a game: its socket is docked on
// the outside of the wall's right edge, at the middle of the side but always
// between RING_MIN and RING_MAX above the floor, so a wall placed low or high
// never puts it out of reach.
// centreY: height of the wall's centre above the floor (local-floor space).
export const RING_MIN = .85, RING_MAX = 1.4;
export function ringSocket(width, height, centreY) {
  const y = Math.min(RING_MAX, Math.max(RING_MIN, centreY)) - centreY;
  return { x: width / 2 + .045, y };
}
