// Games that can be started from the honeycomb, in left-to-right order.
// A game exports { id, title, color, icon(ctx2d, w, h), create({PW, PH, group, fx}) }
// and create() returns { update(dt, t, touches), dispose?() }. Everything a game
// builds goes inside `group`; the play system frees it when the game ends.
import balloons from './balloons.js';
import splat from './splat.js';
import bricks from './bricks.js';

export const GAMES = [balloons, splat, bricks];
