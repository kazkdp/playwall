// The glass wall (Kas, 2026-12-04): a large hex "reactor" in the middle of
// the glass, game portals around it in different sizes, each wired into the
// reactor by a conduit, and a few faint empty slots. Positions are in units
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

// A straight conduit from hex a's edge to hex b's edge.
function link(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len;
  const s = hexReach(a.r, dx, dy), e = len - hexReach(b.r, -dx, -dy);
  return { x0: a.x + ux * s, y0: a.y + uy * s, x1: a.x + ux * e, y1: a.y + uy * e };
}
// Does the segment stay clear of every hex in the list (with a small margin)?
function clear(seg, hexes, margin) {
  for (let k = 0; k <= 24; k++) {
    const x = seg.x0 + (seg.x1 - seg.x0) * k / 24, y = seg.y0 + (seg.y1 - seg.y0) * k / 24;
    for (const h of hexes) if (Math.hypot(x - h.x, y - h.y) < h.r * H + margin) return false;
  }
  return true;
}

// Lay out the reactor, n game portals, the empty slots, and the wiring.
// wires[i] is game i's conduit: from the reactor (from = -1) or, when another
// hex is in the way, from the nearest game closer in (from = that game).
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
  // Wire nearer games first; a game whose straight line to the reactor is
  // blocked hangs off the nearest already-wired game it can see.
  const wires = new Array(count), order = games.map((g, i) => i).sort((i, j) => Math.hypot(games[i].x - reactor.x, games[i].y - reactor.y) - Math.hypot(games[j].x - reactor.x, games[j].y - reactor.y));
  const others = i => [reactor, ...all.filter((_, j) => j !== i)];
  for (const i of order) {
    const g = games[i], direct = link(reactor, g);
    if (clear(direct, others(i).filter(h => h !== reactor), u * .08)) { wires[i] = { from: -1, ...direct }; continue; }
    const cands = order.filter(j => wires[j] && j !== i).map(j => ({ j, seg: link(games[j], g) }))
      .filter(c => clear(c.seg, others(i).filter(h => h !== games[c.j]), u * .08))
      .sort((a, c) => Math.hypot(games[a.j].x - g.x, games[a.j].y - g.y) - Math.hypot(games[c.j].x - g.x, games[c.j].y - g.y));
    wires[i] = cands.length ? { from: cands[0].j, ...cands[0].seg } : { from: -1, ...direct };
  }
  return { u, turned, reactor, games, empties, wires };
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
