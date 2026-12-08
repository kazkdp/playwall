// Floor is Lava worlds. Each world is one plug-in file with the same shape
// (id, name, palette, pitWallStyle, createPitMaterial, buildWallWindow,
// ambientConfig, hazardConfig, audioProfile, gemShape, drawCore). The game
// never asks which world it is: adding a sixth world = add its file here.
// Run order is decided at run start (logic.js worldOrder).
import lava from './lava.js';
import ocean from './ocean.js';
import space from './space.js';
import slime from './slime.js';
import ice from './ice.js';

export const WORLDS = [lava, ocean, space, slime, ice];
