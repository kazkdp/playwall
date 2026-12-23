// Where the stalls stand: wall metres, origin at the wall's centre, y up.
// A stall is s wide and TALL * s high. Any number of rides fits: the grid
// picks the columns that give the biggest stalls.
export const TALL = 1.25;
export const SIGN = .17;      // share of the wall's height kept for the Carnival sign
const MAX = .3, GAP = 1.1;    // widest stall (m), and room round each one
// A stall's own shape, in units of s, from its centre (z from the glass).
export const HOLE = { y: -.06, r: .34 }, FRONT = .3, COUNTER = -.42;
export const TOUCH = .38;     // a fingertip this close to the glass picks the stall

export function layout(PW, PH, n) {
  const W = PW * .95, H = PH * (1 - SIGN) - .02;
  let best = { s: 0 };
  for (let cols = 1; cols <= Math.max(1, n); cols++) {
    const rows = Math.max(1, Math.ceil(n / cols));
    const s = Math.min(MAX, W / cols / GAP, H / rows / GAP / TALL);
    if (s > best.s + 1e-9) best = { s, cols, rows };
  }
  const { s, cols, rows } = best;
  const dx = Math.min(W / cols, s * 1.3), dy = Math.min(H / rows, s * TALL * 1.2), y0 = -PH * SIGN / 2;
  return { s, stalls: Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / cols), inRow = Math.min(cols, n - row * cols);
    return { x: (i % cols - (inRow - 1) / 2) * dx, y: y0 + ((rows - 1) / 2 - row) * dy };
  }) };
}

// Which stall a fingertip is over, and picking one: the finger has to come in
// from the front, so sliding along the wall (or coming back from a ride with
// a hand still inside) opens nothing.
export function picker({ s, stalls }) {
  const ready = new Set();
  return touches => {
    const near = new Set(); let picked = -1;
    for (const id of ready) if (!touches.some(t => t.id === id)) ready.delete(id);
    for (const t of touches) {
      const i = stalls.findIndex(p => Math.abs(t.x - p.x) < s * .47 && Math.abs(t.y - p.y) < s * TALL * .5);
      if (i >= 0 && t.d < s * TOUCH + .16) near.add(i);
      if (t.d > s * TOUCH + .02) ready.add(t.id);
      else if (t.d < s * TOUCH) { if (i >= 0 && ready.has(t.id) && t.d > -.05) picked = i; ready.delete(t.id); }
    }
    return { near, picked };
  };
}
