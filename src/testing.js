// THE ONE SWITCH for everything that only helps while PlayWall is being made.
// Kas (2027-01-01): a readout of the frame rate and what slows it runs above
// the play area in every game, so a screenshot of any problem carries the
// numbers. Before the store build is submitted, set this to false: nothing is
// created, wrapped or measured any more.
export const TESTING = true;

// For one visit: ?debug=0 hides the readout (to play or film without it), and
// ?sharp=1.2 draws at another sharpness, ?edges=1 draws the edges of the view
// with the fewest dots (0 to 1), to compare speed and look on a Quest.
// ?worlds=1 leaves out Sporeway's arrival world, all but the home itself.
const SHARP = 1.4, EDGES = .3;
const param = (name, win) => { try { return new URLSearchParams(win.location.search).get(name); } catch { return null; } };
export const readoutWanted = (win = globalThis.window, testing = TESTING) => testing && param('debug', win) !== '0';
export function sharpness(win = globalThis.window, testing = TESTING) {
  const asked = Number(param('sharp', win));
  return testing && asked >= .6 && asked <= 1.6 ? asked : SHARP;
}
export function edges(win = globalThis.window, testing = TESTING) {
  const asked = param('edges', win);
  return testing && asked && asked >= 0 && asked <= 1 ? Number(asked) : EDGES;
}
export const oneWorld = (win = globalThis.window, testing = TESTING) => testing && param('worlds', win) === '1';
