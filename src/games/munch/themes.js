// Multi-scale 7-tier toybox roster (306 active floor items + 50 shared burst reserve + 24 tabletop
// bonus items = 380 capacity, spanning 2.5 cm tiny morsels to 36 cm hero landmarks), 4 rich world
// themes with distinct diorama & toy identities, and Katamari/Donut-County living vignette layouts
// (collapsing stacked towers, car roundabouts, penguin parades, banquet rings) that strictly avoid
// real Quest-detected living-room furniture footprints.

export const ZONE_W = 2.30;      // walkable width in front of the PlayWall (m)
export const ZONE_D = 1.90;      // walkable depth out from the wall (m)
export const ZONE_Z_MIN = 0.44;  // closest floor spawn distance from PlayWall (m)
export const ZONE_Z_MAX = ZONE_Z_MIN + ZONE_D; // 2.34 m
export const ZONE_X_HALF = ZONE_W * 0.5;       // 1.15 m

export const HOLE_MIN_R = 0.16;
export const HOLE_MAX_R = 0.66;
export const FEED_READY_RATIO = 0.75;
export const FEED_WALL_DIST = 0.92;

// 7 multi-scale InstancedMesh pools spanning 2.5 cm tiny morsels up to 36 cm hero landmarks!
// `mass` drives rim teeter duration, tipping angular inertia, micro-domino pushes, and haptics.
export const TIERS = [
  { id: 'morsels',    count: 110, reserve: 74, minHoleR: 0.145, footprint: 0.024, height: 0.036, weight: 0.75, mass: 0.4,  teeter: 0.0,  spin: 1.5,  bob: 0.008 },
  { id: 'trinkets',   count: 70,  reserve: 0,  minHoleR: 0.210, footprint: 0.044, height: 0.078, weight: 1.45, mass: 1.1,  teeter: 0.0,  spin: 1.15, bob: 0.010 },
  { id: 'cruisers',   count: 50,  reserve: 0,  minHoleR: 0.285, footprint: 0.068, height: 0.088, weight: 2.40, mass: 2.6,  teeter: 0.08, spin: 0.35, bob: 0.004 },
  { id: 'treats',     count: 36,  reserve: 0,  minHoleR: 0.365, footprint: 0.090, height: 0.155, weight: 3.80, mass: 4.8,  teeter: 0.15, spin: 0.0,  bob: 0.002 },
  { id: 'landmarks',  count: 22,  reserve: 0,  minHoleR: 0.440, footprint: 0.118, height: 0.270, weight: 5.80, mass: 8.5,  teeter: 0.26, spin: 0.0,  bob: 0.0 },
  { id: 'structures', count: 12,  reserve: 0,  minHoleR: 0.515, footprint: 0.158, height: 0.310, weight: 8.80, mass: 13.5, teeter: 0.36, spin: 0.0,  bob: 0.0 },
  { id: 'heroes',     count: 6,   reserve: 0,  minHoleR: 0.535, footprint: 0.148, height: 0.355, weight: 9.80, mass: 16.0, teeter: 0.42, spin: 0.0,  bob: 0.0 },
];

export const BURST_RESERVE_COUNT = 50; // Shared by Pinata, Nested Structures, Multipliers, & Sill Tosses
export const PINATA_RESERVE_COUNT = BURST_RESERVE_COUNT;
export const TABLETOP_RESERVE_COUNT = 24;
export const ACTIVE_BASE_ITEMS = TIERS.reduce((sum, t) => sum + t.count, 0); // 306
export const TOTAL_POOL_CAPACITY = TIERS.reduce((sum, t) => sum + t.count + (t.reserve ?? 0), 0); // 380
export const WEIGHT_FOR_MAX_HOLE = 560;

export function holeRadiusForWeight(weight) {
  const u = Math.max(0, Math.min(1, weight / WEIGHT_FOR_MAX_HOLE));
  return HOLE_MIN_R + (HOLE_MAX_R - HOLE_MIN_R) * Math.pow(u, 0.78);
}

export function highestUnlockedTier(holeR) {
  let unlocked = 0;
  for (let i = 0; i < TIERS.length; i++) {
    if (holeR >= TIERS[i].minHoleR) unlocked = i;
  }
  return unlocked;
}

// 4 rotating worlds: each defines its own 3.5m 3D diorama palette, floor toy roster, music feel, and twist!
export const THEMES = [
  {
    id: 'toytown',
    name: 'Toy Town',
    twist: 'streets',
    ringColor: '#00f0ff',
    ringGlow: '#ff4da6',
    vortexA: 0x00e5ff,
    vortexB: 0xff3d9a,
    skyTop: 0x1a56b0,
    skyHorizon: 0x7fd4ff,
    skyGold: 0xffc66d,
    sillColor: 0xd99652,
    sillTrim: 0xfff3d4,
    monster: {
      body: 0x7b4dff,
      belly: 0xff6fa5,
      horns: 0xffd43b,
      brows: 0x4c24b8,
      cheeks: 0xff82b2,
      nose: 0xff4d88,
      paws: 0x6b3ef5,
      iris: 0x00d4ff,
    },
    tierTints: [
      [0xff3355, 0x2b95ff, 0x00e676, 0xffd43b, 0xff7b29], // marbles & dice
      [0xffd633, 0xff5e57, 0x38c9ff, 0x45e87a],           // painted wooden blocks
      [0xff3d57, 0x269eff, 0xffc82e, 0x2bd97c, 0xa855f7], // painted wooden toy cars
      [0xff4757, 0x2ed573, 0x1e90ff, 0xffa502, 0xb85cff], // wrapped gifts
      [0x24c960, 0x1bb552, 0x34d96f, 0x149e48],           // alpine pine trees
      [0xff595e, 0x3b8eff, 0xffbe3b, 0x9b5de5],           // storybook cottages
      [0xff3b4e, 0x00c8ff, 0xffb703, 0xff5fa2],           // retro blast-off rockets
    ],
  },
  {
    id: 'candyland',
    name: 'Candy Land',
    twist: 'candy',
    ringColor: '#ff7ee2',
    ringGlow: '#7effd4',
    vortexA: 0xff6fd8,
    vortexB: 0x6bffd8,
    skyTop: 0x78328e,
    skyHorizon: 0xffa8db,
    skyGold: 0xffe49e,
    sillColor: 0xf6a6cc,
    sillTrim: 0xfff8f0,
    monster: {
      body: 0xff5fa2,
      belly: 0x7ef5d8,
      horns: 0xffe66d,
      brows: 0xc92a76,
      cheeks: 0xffa8d4,
      nose: 0xffdf59,
      paws: 0xf04892,
      iris: 0x40e8c6,
    },
    tierTints: [
      [0xff69b4, 0x6ef2d6, 0xffe066, 0xc39bff, 0xff8a65], // jellybeans & peppermints
      [0xff5ea8, 0x62f4df, 0xffd659, 0xbc8cff],           // swirled lollipops
      [0xff75bf, 0x6ef5db, 0xffd166, 0xd49eff],           // frosted glaze donuts
      [0xff7aa8, 0x75f0d2, 0x8ad8ff, 0xffd466, 0xd4a5ff], // cherry cupcakes
      [0xff5ea2, 0x62ebd0, 0xf79bf0, 0x80e8ff],           // peppermint candy trees
      [0xff80b5, 0x8fd6ff, 0xd8a8ff, 0xffe082],           // gingerbread cottages
      [0xff6fa8, 0x6bf0d4, 0xffe066, 0xc78cff],           // giant 3-tier birthday cakes
    ],
  },
  {
    id: 'neonspace',
    name: 'Neon Space',
    twist: 'space',
    ringColor: '#00f5ff',
    ringGlow: '#ff2ec7',
    vortexA: 0x00f5ff,
    vortexB: 0xd500ff,
    skyTop: 0x050824,
    skyHorizon: 0x261466,
    skyGold: 0x6a2eff,
    sillColor: 0x2b3668,
    sillTrim: 0x00f5ff,
    monster: {
      body: 0x3a2aff,
      belly: 0x00f5ff,
      horns: 0xff2ec7,
      brows: 0x190ea8,
      cheeks: 0xff4de3,
      nose: 0x00f5ff,
      paws: 0x2c1ee6,
      iris: 0x76ff03,
    },
    tierTints: [
      [0x00f5ff, 0xff2ec7, 0x76ff03, 0xffe600], // glowing energy shards
      [0xffe600, 0x00f5ff, 0xff55dd, 0x99ff33], // star crystals
      [0x00e5ff, 0xff38c7, 0xb85cff, 0x5eff3b], // hovering UFO saucers
      [0x00d4ff, 0xff299c, 0x9b51ff, 0x00ff9d], // glowing cargo pods
      [0x00e5ff, 0xc44dff, 0x00ffa2, 0xff3dc8], // crystal spires
      [0x00e5ff, 0xff2ec7, 0x8a4fff, 0xffd000], // lunar biodomes
      [0x00f5ff, 0xff2ec7, 0xffe600, 0x76ff03], // retro starship rockets
    ],
  },
  {
    id: 'icekingdom',
    name: 'Ice Kingdom',
    twist: 'ice',
    ringColor: '#8ceeff',
    ringGlow: '#c7b8ff',
    vortexA: 0x7ce8ff,
    vortexB: 0x9e8cff,
    skyTop: 0x071b3d,
    skyHorizon: 0x2c6da8,
    skyGold: 0x62f5d8,
    sillColor: 0x9fd8f5,
    sillTrim: 0xeafaff,
    monster: {
      body: 0x2b95ff,
      belly: 0xc2f5ff,
      horns: 0xeafaff,
      brows: 0x1659b8,
      cheeks: 0x8fe6ff,
      nose: 0xffa94d,
      paws: 0x1d82eb,
      iris: 0xffd452,
    },
    tierTints: [
      [0x8ceeff, 0x54bfff, 0xe0faff, 0xb794ff], // sparkling ice cubes
      [0xd8f6ff, 0x99e8ff, 0xfff099, 0xc4b5fd], // frosted snowflakes
      [0x1e2c48, 0x263b5e, 0x203252, 0x2d446e], // gliding ice penguins
      [0xff4d6d, 0x2ec4b6, 0x4cc9f0, 0xffb703], // scarfed snowmen (scarf/hat tint)
      [0x5cc8ff, 0x7dd3fc, 0x93c5fd, 0x67e8f9], // snow-capped evergreens
      [0x7dd3fc, 0xa5f3fc, 0xc4b5fd, 0x93c5fd], // glowing ice igloos
      [0x8ceeff, 0xffc44d, 0xb8a6ff, 0xdbf8ff], // frost crystal rockets
    ],
  },
];

export const PATTERN_NAMES = ['playroom', 'bakery', 'orbital', 'glacier'];

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function insideFurniture(x, z, pad, furnitureRects) {
  for (let i = 0; i < furnitureRects.length; i++) {
    const f = furnitureRects[i];
    if (x >= f.minX - pad && x <= f.maxX + pad && z >= f.minZ - pad && z <= f.maxZ + pad) {
      return true;
    }
  }
  return false;
}

function clampToZone(x, z, margin) {
  return {
    x: Math.max(-ZONE_X_HALF + margin, Math.min(ZONE_X_HALF - margin, x)),
    z: Math.max(ZONE_Z_MIN + margin, Math.min(ZONE_Z_MAX - margin, z)),
  };
}

/**
 * Generates 306 active multi-scale floor spawn positions across all 7 pools for the given level,
 * building Katamari / Donut County style living miniature vignettes:
 *  - Collapsing multi-story stacked towers (gift/cupcake/cargo-pod/snowman bases + blocks + crown gems)
 *  - Orbiting car roundabouts, UFO squadrons, & marching penguin conga lines
 *  - Concentric cake-pedestal banquet rings & domino avenues
 *  - Cause-and-effect elemental power-ups (fire, frost, bounce), multiplying critters, & nested homes
 * Strictly avoids any detected living-room furniture footprints.
 */
export function generateLevelLayout(level, furnitureRects = []) {
  const rng = mulberry32(level * 7919 + 1337);
  const theme = THEMES[(level - 1) % THEMES.length];
  const pattern = (level - 1) % 4;
  const placed = [];
  const cx = 0;
  const cz = ZONE_Z_MIN + ZONE_D * 0.5;

  // Track placed centerpiece anchors so stacked towers, banquet rings & orbits hug real landmarks!
  const tierAnchors = [[], [], [], [], [], [], []];
  // Pending stacked tower blueprints created from placed Tier-3 / Tier-1 bases:
  // Map key = `${tier}:${slot}` -> { x, z, stackY, supportTier, supportSlot, yaw }
  const stackedOverrides = new Map();
  // Pending circular orbit / marching parade blueprints:
  // Map key = `${tier}:${slot}` -> { x, z, behavior, orbitCx, orbitCz, orbitR, orbitSpeed, orbitPhase }
  const paradeOverrides = new Map();

  const out = [];

  // Helper to verify whether a candidate (x, z) is clear of furniture & existing floor footprints
  function isClear(x, z, fp, sepFactor, furnPad) {
    if (furnitureRects.length > 0 && insideFurniture(x, z, furnPad, furnitureRects)) return false;
    for (let j = 0; j < placed.length; j++) {
      const p = placed[j];
      const minD = (fp + p.fp) * sepFactor;
      const dx = x - p.x;
      const dz = z - p.z;
      if (dx * dx + dz * dz < minD * minD) return false;
    }
    return true;
  }

  // Place from giant landmarks (tier 6) down to tiny morsels (tier 0) so small toys build
  // storytelling rings, towers, and parades naturally around the big hero structures!
  for (let tier = TIERS.length - 1; tier >= 0; tier--) {
    const def = TIERS[tier];
    const count = def.count;
    const fp = def.footprint;

    // After placing Tier 5 (structures) & Tier 6 (heroes), plan theme roundabouts / penguin parades!
    if (tier === 2) {
      const candidateHubs = [...tierAnchors[5], ...tierAnchors[6]];
      const orbitR = 0.35;
      let loopsBuilt = 0;
      let assigned = 0;
      for (let h = 0; h < candidateHubs.length && loopsBuilt < 2; h++) {
        const hub = candidateHubs[h];
        const riders = theme.id === 'icekingdom' ? 6 : 5;
        const speed = theme.id === 'neonspace' ? 1.15 : (theme.id === 'icekingdom' ? 0.72 : 0.92);
        const dir = loopsBuilt % 2 === 0 ? 1 : -1;
        // Verify full loop fits comfortably inside carpet bounds and clear of furniture
        let clearLoop = true;
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          const ox = hub.x + Math.cos(a) * orbitR;
          const oz = hub.z + Math.sin(a) * orbitR;
          if (
            ox < -ZONE_X_HALF + fp + 0.05 || ox > ZONE_X_HALF - fp - 0.05 ||
            oz < ZONE_Z_MIN + fp + 0.05 || oz > ZONE_Z_MAX - fp - 0.05 ||
            (furnitureRects.length > 0 && insideFurniture(ox, oz, fp + 0.05, furnitureRects))
          ) {
            clearLoop = false;
            break;
          }
        }
        if (!clearLoop) continue;
        loopsBuilt++;
        for (let r = 0; r < riders && assigned < count - 6; r++) {
          const slot = 6 + assigned++; // Leave slots 0..5 free for elemental/magnet specials!
          const phase = (r / riders) * Math.PI * 2;
          paradeOverrides.set(`2:${slot}`, {
            x: hub.x + Math.cos(phase) * orbitR,
            z: hub.z + Math.sin(phase) * orbitR,
            behavior: theme.id === 'icekingdom' ? 'parade' : 'orbit',
            orbitCx: hub.x,
            orbitCz: hub.z,
            orbitR,
            orbitSpeed: speed * dir,
            orbitPhase: phase,
          });
        }
      }
    }

    // After placing Tier 3 (gifts/cupcakes/cargo pods/snowmen), construct 5 collapsing 3-to-4-story
    // stacked towers! Tipping the base block drops every stacked block & crown gem above it!
    if (tier === 1) {
      const bases = tierAnchors[3];
      const towerCount = Math.min(5, Math.max(0, bases.length - 4));
      let t1Slot = 10; // Leave slots 0..9 free for elemental power-ups & multiplying critters
      let t0Slot = 0;
      for (let b = 0; b < towerCount; b++) {
        // Pick stable non-pinata Tier-3 bases (slots 4..8)
        const base = bases[4 + b];
        if (!base) continue;
        const baseTop = TIERS[3].height * base.scale * 0.78;
        // Tier 1 middle block perched on Tier 3 base
        const midSlot = t1Slot++;
        stackedOverrides.set(`1:${midSlot}`, {
          x: base.x,
          z: base.z,
          stackY: baseTop,
          supportTier: 3,
          supportSlot: base.slotIndex,
          yaw: base.yaw + 0.25,
        });
        // Second Tier 1 upper block perched on middle block
        const topBlockSlot = t1Slot++;
        const midTop = baseTop + TIERS[1].height * 0.88;
        stackedOverrides.set(`1:${topBlockSlot}`, {
          x: base.x + 0.004,
          z: base.z - 0.004,
          stackY: midTop,
          supportTier: 1,
          supportSlot: midSlot,
          yaw: base.yaw - 0.35,
        });
        // Tier 0 glittering crown gem/jellybean/shard perched atop the whole tower!
        const crownSlot = t0Slot++;
        const crownY = midTop + TIERS[1].height * 0.86;
        stackedOverrides.set(`0:${crownSlot}`, {
          x: base.x,
          z: base.z,
          stackY: crownY,
          supportTier: 1,
          supportSlot: topBlockSlot,
          yaw: rng() * Math.PI * 2,
        });
      }

      // Plus 5 crisp 2-tier mini wooden/ice/lollipop cairns on Tier-1 floor blocks (top Tier-0 gem)
      // Built right after Tier 1 finishes — handled below when tier === 0!
    }

    if (tier === 0) {
      // Top 6 floor-standing Tier-1 trinkets with sparkling Tier-0 morsels for mini-cairns!
      const t1Bases = tierAnchors[1];
      let cSlot = 12;
      for (let i = 0; i < t1Bases.length && cSlot < 20; i++) {
        const b = t1Bases[i];
        if (b.isStacked) continue;
        stackedOverrides.set(`0:${cSlot++}`, {
          x: b.x,
          z: b.z,
          stackY: TIERS[1].height * b.scale * 0.90,
          supportTier: 1,
          supportSlot: b.slotIndex,
          yaw: rng() * Math.PI * 2,
        });
      }
    }

    for (let slot = 0; slot < count; slot++) {
      const key = `${tier}:${slot}`;
      const stackSpec = stackedOverrides.get(key);
      const paradeSpec = paradeOverrides.get(key);

      let bestX = cx;
      let bestZ = cz;
      let stackY = 0;
      let supportTier = -1;
      let supportSlot = -1;
      let orbitCx = 0;
      let orbitCz = 0;
      let orbitR = 0;
      let orbitSpeed = 0;
      let orbitPhase = 0;
      let forcedBehavior = null;
      let yaw = rng() * Math.PI * 2;

      if (stackSpec) {
        bestX = stackSpec.x;
        bestZ = stackSpec.z;
        stackY = stackSpec.stackY;
        supportTier = stackSpec.supportTier;
        supportSlot = stackSpec.supportSlot;
        yaw = stackSpec.yaw;
      } else if (paradeSpec) {
        bestX = paradeSpec.x;
        bestZ = paradeSpec.z;
        forcedBehavior = paradeSpec.behavior;
        orbitCx = paradeSpec.orbitCx;
        orbitCz = paradeSpec.orbitCz;
        orbitR = paradeSpec.orbitR;
        orbitSpeed = paradeSpec.orbitSpeed;
        orbitPhase = paradeSpec.orbitPhase;
        yaw = orbitPhase + (orbitSpeed > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
      } else {
        let found = false;

        for (let attempt = 0; attempt < 96; attempt++) {
          let x, z;
          const tFrac = (slot + 0.5) / count;

          if (attempt < 44) {
            if (tier === 6) {
              // Hero landmarks frame the carpet in a bold scenic arc!
              const ang = -Math.PI * 0.85 + tFrac * Math.PI * 0.70;
              const rx = 0.74 + (slot % 2) * 0.20;
              const rz = 0.54 + (slot % 3) * 0.14;
              x = cx + Math.cos(ang) * rx + (rng() - 0.5) * 0.12;
              z = cz + Math.sin(ang) * rz + 0.22 + (rng() - 0.5) * 0.10;
            } else if (tier === 5) {
              // Structures sit in distinct neighborhoods so orbits & rings fit cleanly around them
              const col = (slot % 4) - 1.5;
              const row = Math.floor(slot / 4) - 0.8;
              x = col * 0.58 + (rng() - 0.5) * 0.16;
              z = cz + row * 0.56 + (rng() - 0.5) * 0.14;
            } else if (pattern === 1 && (tier === 0 || tier === 1 || tier === 2) && tierAnchors[6].length > 0 && slot % 2 === 0) {
              // Candy Land Bakery Banquet Rings around giant birthday cakes!
              const cake = tierAnchors[6][slot % tierAnchors[6].length];
              const ringR = 0.26 + (tier === 2 ? 0.14 : (tier === 1 ? 0.08 : 0.02)) + (rng() - 0.5) * 0.06;
              const theta = tFrac * Math.PI * 6 + tier * 0.6;
              x = cake.x + Math.cos(theta) * ringR;
              z = cake.z + Math.sin(theta) * ringR;
            } else if (pattern === 2 && tier <= 2 && tierAnchors[5].length > 0 && slot % 2 === 0) {
              // Neon Space Orbital Crystal Halos around lunar domes!
              const dome = tierAnchors[5][slot % tierAnchors[5].length];
              const ringR = 0.28 + tier * 0.07 + rng() * 0.08;
              const theta = tFrac * Math.PI * 8 + tier * 0.9;
              x = dome.x + Math.cos(theta) * ringR;
              z = dome.z + Math.sin(theta) * ringR;
            } else if (pattern === 0 && tier <= 2 && slot < 28) {
              // Toy Town Domino Ribbon curving playfully across the front carpet!
              const u = slot / 28;
              x = -0.92 + u * 1.84;
              z = ZONE_Z_MIN + 0.34 + Math.sin(u * Math.PI * 2.2 + tier * 0.6) * 0.34 + tier * 0.12;
            } else if (pattern === 3 && tier <= 2 && slot < 30) {
              // Ice Kingdom Winding Glacier S-Trail!
              const u = slot / 30;
              x = Math.sin(u * Math.PI * 2.5 + tier * 0.5) * 0.78;
              z = ZONE_Z_MIN + 0.18 + u * (ZONE_D - 0.36);
            } else {
              // Lush organic vignette pockets hugging existing landmarks & open play floor
              const anchorPool = tierAnchors[Math.min(5, tier + 2)];
              if (anchorPool.length > 0 && slot % 3 !== 0) {
                const aHub = anchorPool[slot % anchorPool.length];
                const a = rng() * Math.PI * 2;
                const d = (TIERS[Math.min(5, tier + 2)].footprint + fp + 0.06) + rng() * 0.44;
                x = aHub.x + Math.cos(a) * d;
                z = aHub.z + Math.sin(a) * d;
              } else {
                const turns = 2.8;
                const theta = tFrac * turns * Math.PI * 2 + tier * 0.72 + attempt * 0.21;
                const rNorm = 0.12 + 0.86 * Math.sqrt(tFrac);
                x = cx + Math.cos(theta) * (ZONE_X_HALF - fp - 0.06) * rNorm;
                z = cz + Math.sin(theta) * (ZONE_D * 0.5 - fp - 0.06) * rNorm;
              }
            }
          } else {
            x = (rng() * 2 - 1) * (ZONE_X_HALF - fp - 0.04);
            z = ZONE_Z_MIN + fp + 0.04 + rng() * (ZONE_D - fp * 2 - 0.08);
          }

          const clamped = clampToZone(x, z, fp + 0.04);
          x = clamped.x;
          z = clamped.z;

          const furnPad = attempt < 56 ? fp + 0.12 : fp + 0.03;
          const sepFactor = attempt < 42 ? 1.00 : (attempt < 72 ? 0.68 : 0.38);
          if (!isClear(x, z, fp, sepFactor, furnPad)) continue;

          bestX = x;
          bestZ = z;
          found = true;
          break;
        }

        if (!found) {
          for (let tries = 0; tries < 48; tries++) {
            const clamped = clampToZone((rng() * 2 - 1) * (ZONE_X_HALF - fp), ZONE_Z_MIN + fp + rng() * (ZONE_D - fp * 2), fp + 0.03);
            if (furnitureRects.length === 0 || !insideFurniture(clamped.x, clamped.z, fp + 0.02, furnitureRects)) {
              bestX = clamped.x;
              bestZ = clamped.z;
              found = true;
              break;
            }
          }
          if (!found) {
            const clamped = clampToZone((rng() * 2 - 1) * (ZONE_X_HALF - fp), ZONE_Z_MIN + fp + rng() * (ZONE_D - fp * 2), fp + 0.03);
            bestX = clamped.x;
            bestZ = clamped.z;
          }
        }
      }

      // Assign physical 3D sculpted specials (BatchedMesh: Coiled Spring, Horseshoe Magnet, Star Pinata)
      // plus Nested Surprise Homes & Hero Rockets!
      let behavior = forcedBehavior || 'static';
      let special = 'none';

      if (tier === 6) {
        special = 'rocket';
      } else if (tier === 5 && slot < 4) {
        special = 'nested'; // Giant homes burst 4 hidden tiny treasures from their roof when swallowed!
      } else if (tier === 3 && slot < 3) {
        special = 'pinata'; // 3 Whackable Fiesta Star Pinatas (hand-whack or swallow for 6 bonus morsels!)
      } else if (tier === 2 && slot === 0) {
        special = 'bounce'; // Mid Coiled Trampoline Spring (slap or swallow for catapult shockwave!)
      } else if (tier === 2 && slot === 1) {
        special = 'magnet'; // Mid U-Shaped Horseshoe Magnet (4.0s magnetic toy rush!)
      } else if (tier === 1 && slot === 0) {
        special = 'bounce'; // Early Coiled Trampoline Spring reachable right away!
      } else if (tier === 1 && slot === 1) {
        special = 'magnet'; // Early U-Shaped Horseshoe Magnet available in all 4 worlds!
      }

      if (!forcedBehavior && supportTier < 0) {
        if (theme.twist === 'space' && (tier === 0 || tier === 1)) {
          behavior = 'floater';
        } else if (theme.twist === 'ice' && (tier === 1 || tier === 2 || tier === 3)) {
          behavior = 'skater';
        } else if (theme.twist === 'streets' && tier === 2 && slot % 2 === 0 && special === 'none') {
          behavior = 'roller';
        } else if ((tier === 1 || tier === 2) && slot % 7 === 1 && special === 'none') {
          behavior = 'runaway';
        }
      }

      if (supportTier < 0) {
        placed.push({ x: bestX, z: bestZ, fp });
      }
      const isSpecialGlow = special !== 'none' && special !== 'rocket' && special !== 'nested';
      const scaleJitter = supportTier >= 0
        ? (tier === 0 ? 1.15 : 0.96)
        : (tier === 0 ? (0.78 + rng() * 0.44) : (0.86 + rng() * 0.28));
      const finalScale = isSpecialGlow ? 1.16 : scaleJitter;

      tierAnchors[tier].push({
        x: bestX,
        z: bestZ,
        slotIndex: slot,
        scale: finalScale,
        yaw,
        isStacked: supportTier >= 0,
      });

      out.push({
        tier,
        slotIndex: slot,
        x: bestX,
        z: bestZ,
        stackY,
        supportTier,
        supportSlot,
        yaw,
        scale: finalScale,
        colorIdx: slot,
        behavior,
        special,
        laneAxis: slot % 2,
        laneDir: slot % 4 < 2 ? 1 : -1,
        orbitCx,
        orbitCz,
        orbitR,
        orbitSpeed,
        orbitPhase,
      });
    }
  }

  return out;
}

/**
 * Generates up to 24 swattable bonus tiny morsels perched right on top of real
 * Quest-detected tables, couches, and desks (from SceneUnderstandingSystem)!
 */
export function generateTabletopSpawns(level, tabletops = []) {
  if (!tabletops || tabletops.length === 0) return [];
  const rng = mulberry32(level * 4999 + 911);
  const out = [];
  const perSurface = Math.max(2, Math.min(8, Math.floor(TABLETOP_RESERVE_COUNT / tabletops.length)));

  for (let s = 0; s < tabletops.length && out.length < TABLETOP_RESERVE_COUNT; s++) {
    const surf = tabletops[s];
    const w = surf.maxX - surf.minX;
    const d = surf.maxZ - surf.minZ;
    if (w < 0.20 || d < 0.20) continue;
    const margin = 0.08;
    const usableW = Math.max(0.06, w - margin * 2);
    const usableD = Math.max(0.06, d - margin * 2);

    for (let i = 0; i < perSurface && out.length < TABLETOP_RESERVE_COUNT; i++) {
      const x = surf.minX + margin + rng() * usableW;
      const z = surf.minZ + margin + rng() * usableD;
      out.push({
        x,
        z,
        surfaceY: surf.topY,
        yaw: rng() * Math.PI * 2,
        scale: 1.05 + rng() * 0.30,
        colorIdx: out.length,
        surfaceIndex: s,
      });
    }
  }
  return out;
}
