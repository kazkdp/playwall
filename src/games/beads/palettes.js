// Rich jewel, crystal-glass, and metallic chrome palettes for Bead Wall (4 mood droplets).
// Pre-converted to linear RGB floats for zero-allocation 0.6 s GPU shader crossfades.

import { Color } from '@iwsdk/core';

function rgb(hex) {
  const c = new Color(hex);
  return [c.r, c.g, c.b];
}

export const PALETTES = [
  {
    id: 'opal',
    swatchHex: 0xdfe9ec,
    rippleHex: 0x86e8e0,
    // Opal Crystal & Silver Pearl: luminous milky opal, rose-lavender quartz, vivid aqua glass + silver chrome
    stops: [
      rgb(0xfaf3eb), // luminous warm pearl
      rgb(0xe8c7f5), // rose-lavender opal
      rgb(0x88c8f5), // crystal sky glass
      rgb(0x52e0d2), // vivid sea-glass aqua
    ],
    metalTint: rgb(0xe6eff5), // mirror silver-pearl chrome
    iridescence: 0.34,
    caustic: 0.62,
  },
  {
    id: 'abyss',
    swatchHex: 0x18d8f0,
    rippleHex: 0x3ef0ff,
    // Abyssal Sapphire & Bioluminescent Cyan: deep jewel cobalt, emerald-teal, glowing cyan + blue-steel chrome
    stops: [
      rgb(0x162468), // deep royal sapphire
      rgb(0x1464b8), // rich ocean cobalt
      rgb(0x0cb8c8), // jewel turquoise
      rgb(0x4cf7ff), // electric bioluminescent cyan
    ],
    metalTint: rgb(0x88e6ff), // icy sapphire chrome
    iridescence: 0.36,
    caustic: 0.72,
  },
  {
    id: 'molten',
    swatchHex: 0xffb338,
    rippleHex: 0xffc66e,
    // Molten Amber & Gold: deep cognac amber, liquid honey, warm coral-ruby + polished 24k gold chrome
    stops: [
      rgb(0xc85a14), // deep cognac amber
      rgb(0xf79e1e), // rich liquid honey
      rgb(0xffd268), // sunlit peach gold
      rgb(0xf55c6e), // luminous coral ruby
    ],
    metalTint: rgb(0xffd878), // mirror warm gold chrome
    iridescence: 0.28,
    caustic: 0.68,
  },
  {
    id: 'prism',
    swatchHex: 0xe64cff,
    rippleHex: 0x7df5ff,
    // Chromatic Prism: hyper-vivid electric cyan, hot magenta, ultra-violet, neon lime + rainbow chrome
    stops: [
      rgb(0x14e8ff), // electric cyan
      rgb(0xff2e9e), // hyper magenta
      rgb(0x8438ff), // vivid ultra-violet
      rgb(0x96ff2e), // luminous electric lime
    ],
    metalTint: rgb(0xf2e4ff), // mirror prismatic chrome
    iridescence: 0.44,
    caustic: 0.66,
  },
];

export const MODE_ACCENTS = [
  0x7ceae0, // Mode 1: Dip & Scoop
  0xc092ff, // Mode 2: Magic Dip
  0x54e4ff, // Mode 3: Floating Cloud
  0x66f0b0, // Mode 4: Bead Waterfall
];
