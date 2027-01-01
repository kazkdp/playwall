import { responsive } from './craft.js';
import { hiveSky,hiveMaterial } from './hive-light.js';
import { hollowSky,hollowMaterial } from './hollow-light.js';
import { meadowSky,meadowMaterial } from './meadow-light.js';
import { material as clock } from './clocks.js';
import { ropework } from './linkage.js';
import { leafy,varnish } from './frond.js';
import { surface as lacquer } from './coracle.js';
import { surface as pod } from './peapod.js';
import { petals } from './daisies.js';
import { fur } from './sleeper.js';

// Every surface that first appears after crossing 1, in the order they come.
// The wall readies them behind the loading hex (prewarm.js), since a Quest
// stops for a moment at each new one. They stay until the game closes, so a
// crossing can throw its own copies away and never wait for them again.
// A new bridge or world with a shader of its own belongs in this list.
export const later=u=>[
  ropework(u),leafy(u),varnish(u),
  hiveSky(u),hiveMaterial(u),responsive(u,lacquer).mat,petals(u),
  hollowSky(u),hollowMaterial(u),responsive(u,pod).mat,...fur(u),
  meadowSky(u),meadowMaterial(u),clock(u,{},false),clock(u,{},true),
];
