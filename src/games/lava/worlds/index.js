// Floor is Lava worlds. Each world is one plug-in file with the same shape
// (id, name, palette, pitWallStyle, createPitMaterial, buildWallWindow,
// ambientConfig, hazardConfig, audioProfile, gemShape, drawCore).
// Kas (2026-12-08 14:30): one world at a time; get the lava world right
// first. The other four stay here, switched off: the game only plays ACTIVE.
// To bring one back, add it to ACTIVE (its wall window still needs the
// lava valley's treatment: real depth behind the glass, no overlays).
import lava from './lava.js';
import ocean from './ocean.js';
import space from './space.js';
import slime from './slime.js';
import ice from './ice.js';

export const WORLDS = [lava, ocean, space, slime, ice];
export const ACTIVE = [lava];
