// The glass wall (Kas, 2026-12-04): a large hex "reactor" in the middle of
// the glass, game portals around it in different sizes, and a few faint empty slots. Positions are in units
// u; the layout is centred and scaled to fit the wall. On a tall wall the
// same layout is turned on its side (x and y swapped; the hexes stay
// flat-top). Coordinates are wall-local metres, origin at the wall centre, y up.
// Any number of games (up to SLOTS.length): games take the slots in order,
// the rest of the first MIN_SHOWN slots stay empty glass-wire hexes.
const H = Math.sqrt(3) / 2; // flat-top hex: inner radius per unit radius

export const REACTOR = { x: 0, y: 0, size: 1.25 }; // 1.8 until 0.13: smaller, the wall's heart
// Slots in the order games fill them. size = hex radius in u.
export const SLOTS = [
  { x: -2.95, y: 1.2, size: 1 },
  { x: 2.95, y: 1.2, size: 1 },
  { x: -2.8, y: -1.6, size: .95 },
  { x: 2.8, y: -1.6, size: .95 },
  { x: 0, y: 2.85, size: .85 },
  { x: -4.9, y: -.15, size: .8 },
  { x: 4.9, y: -.15, size: .8 },
  { x: 0, y: -2.85, size: .7 },
  { x: -4.85, y: 2.1, size: .6 },
  { x: 4.85, y: 2.1, size: .6 },
  { x: -4.85, y: -2.3, size: .6 },
  { x: 4.85, y: -2.3, size: .6 },
  { x: -1.65, y: -3.15, size: .5 },
  { x: 1.65, y: -3.15, size: .5 },
  { x: -1.7, y: 3.2, size: .5 },
  { x: 1.7, y: 3.2, size: .5 },
  // Slots 17-20 (Kas, 2026-12-17): tucked into the top and bottom corners
  // inside the old outline, so the hub keeps its size on the wall.
  { x: -3.3, y: 3.15, size: .5 },
  { x: 3.3, y: 3.15, size: .5 },
  { x: -3.45, y: -3.2, size: .45 },
  { x: 3.45, y: -3.2, size: .45 },
  // Slots 21-25 (Kas, 2026-12-29): temporary, for trying out test games. They
  // sit in the gaps round the reactor, inside the old outline, and only show
  // once a game fills them. To go back to 20, delete these five lines.
  { x: -1.25, y: 1.75, size: .45 },
  { x: 1.25, y: 1.75, size: .45 },
  { x: -1.1, y: -1.9, size: .45 },
  { x: 1.1, y: -1.9, size: .45 },
  { x: 1.95, y: -.14, size: .4 },
];
export const MIN_SHOWN = 12; // slots shown (games plus empties) while there are fewer games
export const MAX_U = .16;    // on a very big wall the hub stops growing (portals ~32 cm across)
const FIT = .92;             // share of the wall the hub may use

function bounds(slots) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const s of slots) {
    x0 = Math.min(x0, s.x - s.size); x1 = Math.max(x1, s.x + s.size);
    y0 = Math.min(y0, s.y - s.size * H); y1 = Math.max(y1, s.y + s.size * H);
  }
  return { x0, x1, y0, y1 };
}

// Distance from a flat-top hex's centre to its edge in direction (dx, dy).
export function hexReach(r, dx, dy) {
  const a = Math.atan2(dy, dx), k = Math.round((a - Math.PI / 6) / (Math.PI / 3));
  return (r * H) / Math.cos(a - (Math.PI / 6 + k * Math.PI / 3));
}

// Lay out the reactor, n game portals and the empty slots.
export function glassLayout(width, height, n) {
  const count = Math.max(0, Math.min(n, SLOTS.length)), shown = SLOTS.slice(0, Math.max(MIN_SHOWN, count));
  const fit = slots => { const b = bounds(slots); return { b, u: Math.min(MAX_U, (width * FIT) / (b.x1 - b.x0), (height * FIT) / (b.y1 - b.y0)) }; };
  const wide = [REACTOR, ...shown];
  const tall = wide.map(s => ({ ...s, x: s.y, y: s.x }));
  const A = fit(wide), B = fit(tall), turned = B.u > A.u * 1.04, { b, u } = turned ? B : A;
  const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
  const place = s => {
    const x = turned ? s.y : s.x, y = turned ? s.x : s.y;
    return { x: (x - cx) * u, y: (y - cy) * u, r: s.size * u };
  };
  const reactor = place(REACTOR), all = shown.map(place), games = all.slice(0, count), empties = all.slice(count);
  return { u, turned, reactor, games, empties };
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
