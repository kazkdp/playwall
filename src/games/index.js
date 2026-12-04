// Games on the wall, one portal each, in this order.
// A game exports { id, title, color, icon(ctx2d, w, h), create({PW, PH, group, fx}) }
// and create() returns { update(dt, t, touches, hands), state, dispose?() }.
// touches: fingertips {id, x, y, d (out from the wall), speed, inArea}.
// hands: grip points {id, x, y, z, speed, start, active, end} with pinch/trigger state.
// Optional preview {back, build} is the live mini diorama inside the game's pod (see previews.js).
// Everything a game builds goes inside `group`; the play system frees it when the game ends.
import balloons from './balloons.js';
import splat from './splat.js';
import bricks from './bricks.js';
import meteors from './meteors.js';
import lights from './lights.js';
import throwGame from './throw.js';
import wipe from './wipe.js';
import fluff from './fluffkin.js';
import hexpower from './hexpower.js';
import crush from './hexcrush.js';
import match from './hexmatch.js';
import garden from './garden.js';
import tug from './tug.js';
import { PREVIEWS } from './previews.js';

export const GAMES = [balloons, splat, bricks, meteors, lights, throwGame, wipe, fluff, tug, garden, hexpower, crush, match]
  .map(g => ({ ...g, preview: g.preview ?? PREVIEWS[g.id] }));
