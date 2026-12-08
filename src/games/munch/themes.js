// Multi-scale 7-tier toybox roster (306 active floor items + 50 shared burst reserve + 24 tabletop
// bonus items = 380 capacity, spanning 2.5 cm tiny morsels to 36 cm hero landmarks), 4 rich world
// themes with distinct diorama & toy identities, and Katamari/Donut-County living vignette layouts
// (collapsing stacked towers, car roundabouts, penguin parades, banquet rings) that strictly avoid
// real Quest-detected living-room furniture footprints.

export const ZONE_W = 3.70;      // fallback walkable width in front of the PlayWall (m)
export const ZONE_D = 2.75;      // fallback walkable depth out from the wall (m)
export const ZONE_Z_MIN = 0.42;  // closest floor spawn distance from PlayWall (m)
export const ZONE_Z_MAX = ZONE_Z_MIN + ZONE_D; // 3.17 m
export const ZONE_X_HALF = ZONE_W * 0.5;       // 1.85 m

export const DEFAULT_ZONE = {
  x0: -ZONE_X_HALF,
  x1: ZONE_X_HALF,
  z0: ZONE_Z_MIN,
  z1: ZONE_Z_MAX,
  mode: 'front',
  wallHalfW: 0.60,
};

export function resolveZoneBounds(spaceBox) {
  if (!spaceBox || spaceBox.scanned === false) return { ...DEFAULT_ZONE };
  const mode = spaceBox.mode === 'around' ? 'around' : 'front';
  const rawX0 = (spaceBox.x0 ?? -ZONE_X_HALF) + 0.14;
  const rawX1 = (spaceBox.x1 ?? ZONE_X_HALF) - 0.14;
  const x0 = Math.max(-3.2, Math.min(-0.45, rawX0));
  const x1 = Math.min(3.2, Math.max(0.45, rawX1));
  const rawZ0 = mode === 'around'
    ? (spaceBox.z0 ?? -1.8) + 0.16
    : Math.max(0.42, (spaceBox.z0 ?? ZONE_Z_MIN) + 0.22);
  const rawZ1 = (spaceBox.z1 ?? ZONE_Z_MAX) - 0.14;
  const z0 = mode === 'around' ? Math.max(-2.6, Math.min(-0.35, rawZ0)) : rawZ0;
  const z1 = Math.min(3.4, Math.max(z0 + 1.1, rawZ1));
  const wallHalfW = (spaceBox.width ?? 1.1) * 0.5;
  return { x0, x1, z0, z1, mode, wallHalfW };
}

export const HOLE_MIN_R = 0.075;
export const HOLE_MAX_R = 0.36;
export const FEED_READY_RATIO = 0.75;
export const FEED_WALL_DIST = 0.92;

// 7 multi-scale InstancedMesh pools (60 active floor items + 32 reserve = 92 capacity),
// with minHoleR matched tightly to each object's true visual radius so anything that
// visually fits inside the hole drops straight in.
export const TIERS = [
  { id: 'morsels',    count: 16, reserve: 32, minHoleR: 0.060, footprint: 0.042, height: 0.075, weight: 1.2,  mass: 0.6,  teeter: 0.0,  spin: 1.35, bob: 0.011 },
  { id: 'trinkets',   count: 14, reserve: 0,  minHoleR: 0.088, footprint: 0.060, height: 0.115, weight: 2.2,  mass: 1.4,  teeter: 0.0,  spin: 0.95, bob: 0.009 },
  { id: 'cruisers',   count: 10, reserve: 0,  minHoleR: 0.125, footprint: 0.092, height: 0.115, weight: 3.6,  mass: 2.8,  teeter: 0.08, spin: 0.25, bob: 0.004 },
  { id: 'treats',     count: 8,  reserve: 0,  minHoleR: 0.155, footprint: 0.115, height: 0.185, weight: 5.5,  mass: 4.8,  teeter: 0.16, spin: 0.0,  bob: 0.002 },
  { id: 'landmarks',  count: 6,  reserve: 0,  minHoleR: 0.195, footprint: 0.142, height: 0.320, weight: 8.2,  mass: 8.5,  teeter: 0.26, spin: 0.0,  bob: 0.0 },
  { id: 'structures', count: 4,  reserve: 0,  minHoleR: 0.245, footprint: 0.180, height: 0.360, weight: 12.0, mass: 13.5, teeter: 0.36, spin: 0.0,  bob: 0.0 },
  { id: 'heroes',     count: 2,  reserve: 0,  minHoleR: 0.290, footprint: 0.175, height: 0.420, weight: 16.0, mass: 16.0, teeter: 0.42, spin: 0.0,  bob: 0.0 },
];

export const BURST_RESERVE_COUNT = 20; // Shared by Pinata, Nested Structures, & Sill Tosses
export const PINATA_RESERVE_COUNT = BURST_RESERVE_COUNT;
export const TABLETOP_RESERVE_COUNT = 12;
export const ACTIVE_BASE_ITEMS = TIERS.reduce((sum, t) => sum + t.count, 0); // 60
export const TOTAL_POOL_CAPACITY = TIERS.reduce((sum, t) => sum + t.count + (t.reserve ?? 0), 0); // 92
export const WEIGHT_FOR_MAX_HOLE = 195;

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

function insideWallFootprint(x, z, pad, bounds) {
  if (bounds.mode !== 'around') return false;
  const hw = (bounds.wallHalfW ?? 0.6) + pad;
  return Math.abs(x) < hw && Math.abs(z) < 0.34 + pad;
}

function clampToZone(x, z, margin, bounds = DEFAULT_ZONE) {
  let cx = Math.max(bounds.x0 + margin, Math.min(bounds.x1 - margin, x));
  let cz = Math.max(bounds.z0 + margin, Math.min(bounds.z1 - margin, z));
  if (insideWallFootprint(cx, cz, margin, bounds)) {
    cz = cz >= 0 ? 0.36 + margin : -0.36 - margin;
  }
  return { x: cx, z: cz };
}

/**
 * Generates 60 well-spaced, multi-scale floor spawn positions across all 7 pools for the given level,
 * spreading landmarks, roundabouts, towers, and toy trails across the whole available room floor
 * while strictly avoiding detected furniture footprints and the PlayWall itself.
 */
export function generateLevelLayout(level, furnitureRects = [], zoneBounds = DEFAULT_ZONE) {
  const bounds = zoneBounds || DEFAULT_ZONE;
  const rng = mulberry32(level * 7919 + 1337);
  const theme = THEMES[(level - 1) % THEMES.length];
  const pattern = (level - 1) % 4;
  const placed = [];
  const zw = bounds.x1 - bounds.x0;
  const zd = bounds.z1 - bounds.z0;
  const cx = (bounds.x0 + bounds.x1) * 0.5;
  const cz = bounds.mode === 'around' ? (bounds.z1 * 0.45) : (bounds.z0 + zd * 0.50);

  const tierAnchors = [[], [], [], [], [], [], []];
  const stackedOverrides = new Map();
  const paradeOverrides = new Map();
  const out = [];

  function isClear(x, z, fp, sepFactor, furnPad) {
    if (insideWallFootprint(x, z, furnPad, bounds)) return false;
    if (furnitureRects.length > 0 && insideFurniture(x, z, furnPad, furnitureRects)) return false;
    for (let j = 0; j < placed.length; j++) {
      const p = placed[j];
      const minD = (fp + p.fp) * sepFactor + 0.04;
      const dx = x - p.x;
      const dz = z - p.z;
      if (dx * dx + dz * dz < minD * minD) return false;
    }
    return true;
  }

  for (let tier = TIERS.length - 1; tier >= 0; tier--) {
    const def = TIERS[tier];
    const count = def.count;
    const fp = def.footprint;

    // Plan 1 spacious roundabout / penguin parade around a hero/structure
    if (tier === 2) {
      const candidateHubs = [...tierAnchors[6], ...tierAnchors[5]];
      const orbitR = 0.46;
      let loopsBuilt = 0;
      let assigned = 0;
      for (let h = 0; h < candidateHubs.length && loopsBuilt < 1; h++) {
        const hub = candidateHubs[h];
        const riders = 4;
        const speed = theme.id === 'neonspace' ? 1.05 : (theme.id === 'icekingdom' ? 0.68 : 0.85);
        const dir = level % 2 === 0 ? 1 : -1;
        let clearLoop = true;
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          const ox = hub.x + Math.cos(a) * orbitR;
          const oz = hub.z + Math.sin(a) * orbitR;
          if (
            ox < bounds.x0 + fp + 0.08 || ox > bounds.x1 - fp - 0.08 ||
            oz < bounds.z0 + fp + 0.08 || oz > bounds.z1 - fp - 0.08 ||
            insideWallFootprint(ox, oz, fp + 0.06, bounds) ||
            (furnitureRects.length > 0 && insideFurniture(ox, oz, fp + 0.06, furnitureRects))
          ) {
            clearLoop = false;
            break;
          }
        }
        if (!clearLoop) continue;
        loopsBuilt++;
        for (let r = 0; r < riders && assigned < count - 4; r++) {
          const slot = 2 + assigned++;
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

    // Build 2 clean 3-story stacked towers on Tier-3 bases
    if (tier === 1) {
      const bases = tierAnchors[3];
      const towerCount = Math.min(2, Math.max(0, bases.length - 3));
      let t1Slot = 2;
      let t0Slot = 0;
      for (let b = 0; b < towerCount; b++) {
        const base = bases[3 + b];
        if (!base) continue;
        const baseTop = TIERS[3].height * base.scale * 0.78;
        const midSlot = t1Slot++;
        stackedOverrides.set(`1:${midSlot}`, {
          x: base.x,
          z: base.z,
          stackY: baseTop,
          supportTier: 3,
          supportSlot: base.slotIndex,
          yaw: base.yaw + 0.25,
        });
        const crownSlot = t0Slot++;
        stackedOverrides.set(`0:${crownSlot}`, {
          x: base.x,
          z: base.z,
          stackY: baseTop + TIERS[1].height * 0.85,
          supportTier: 1,
          supportSlot: midSlot,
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

          if (attempt < 48) {
            if (tier === 6) {
              // Spread hero landmarks wide across left & right halves of the room
              const side = slot % 2 === 0 ? -1 : 1;
              x = cx + side * (zw * 0.24 + rng() * zw * 0.14);
              z = bounds.z0 + zd * (0.45 + rng() * 0.32);
            } else if (tier === 5) {
              // Structures spread across all quadrants of the room
              const col = (slot % 2) === 0 ? -1 : 1;
              const row = Math.floor(slot / 2) === 0 ? -1 : 1;
              x = cx + col * (zw * 0.20 + rng() * zw * 0.18);
              z = cz + row * (zd * 0.22 + rng() * zd * 0.14);
            } else if (pattern === 1 && tier <= 2 && tierAnchors[6].length > 0 && slot % 2 === 0) {
              const cake = tierAnchors[6][slot % tierAnchors[6].length];
              const ringR = 0.40 + tier * 0.12 + rng() * 0.10;
              const theta = tFrac * Math.PI * 4 + tier * 0.7;
              x = cake.x + Math.cos(theta) * ringR;
              z = cake.z + Math.sin(theta) * ringR;
            } else if (pattern === 0 && tier <= 2 && slot % 2 === 1) {
              // Sweeping ribbon across the full width of the floor
              const u = tFrac;
              x = bounds.x0 + fp + 0.2 + u * (zw - fp * 2 - 0.4);
              z = cz + Math.sin(u * Math.PI * 2.0 + tier * 0.7) * (zd * 0.34);
            } else {
              // Broad organic scatter across the whole room floor (golden-angle spiral)
              const golden = 2.3999632;
              const theta = (slot + attempt * 0.37 + tier * 3.1) * golden + rng() * 0.35;
              const rNorm = 0.20 + 0.78 * Math.sqrt(tFrac);
              x = cx + Math.cos(theta) * (zw * 0.5 - fp - 0.12) * rNorm;
              z = cz + Math.sin(theta) * (zd * 0.5 - fp - 0.12) * rNorm;
            }
          } else {
            x = bounds.x0 + fp + 0.08 + rng() * (zw - fp * 2 - 0.16);
            z = bounds.z0 + fp + 0.08 + rng() * (zd - fp * 2 - 0.16);
          }

          const clamped = clampToZone(x, z, fp + 0.06, bounds);
          x = clamped.x;
          z = clamped.z;

          const furnPad = attempt < 56 ? fp + 0.14 : fp + 0.04;
          const sepFactor = attempt < 42 ? 1.32 : (attempt < 72 ? 1.05 : 0.78);
          if (!isClear(x, z, fp, sepFactor, furnPad)) continue;

          bestX = x;
          bestZ = z;
          found = true;
          break;
        }

        if (!found) {
          for (let tries = 0; tries < 48; tries++) {
            const clamped = clampToZone(
              bounds.x0 + fp + rng() * (zw - fp * 2),
              bounds.z0 + fp + rng() * (zd - fp * 2),
              fp + 0.04,
              bounds,
            );
            if (
              !insideWallFootprint(clamped.x, clamped.z, fp + 0.02, bounds) &&
              (furnitureRects.length === 0 || !insideFurniture(clamped.x, clamped.z, fp + 0.02, furnitureRects))
            ) {
              bestX = clamped.x;
              bestZ = clamped.z;
              found = true;
              break;
            }
          }
          if (!found) {
            const clamped = clampToZone(
              bounds.x0 + fp + rng() * (zw - fp * 2),
              bounds.z0 + fp + rng() * (zd - fp * 2),
              fp + 0.04,
              bounds,
            );
            bestX = clamped.x;
            bestZ = clamped.z;
          }
        }
      }

      let behavior = forcedBehavior || 'static';
      let special = 'none';

      if (tier === 6) {
        special = 'rocket';
      } else if (tier === 5 && slot < 2) {
        special = 'nested';
      } else if (tier === 3 && slot < 2) {
        special = 'pinata';
      } else if (tier === 1 && slot === 0) {
        special = 'bounce';
      } else if (tier === 1 && slot === 1) {
        special = 'magnet';
      }

      if (!forcedBehavior && supportTier < 0) {
        if (theme.twist === 'space' && (tier === 0 || tier === 1)) {
          behavior = 'floater';
        } else if (theme.twist === 'ice' && (tier === 1 || tier === 2)) {
          behavior = 'skater';
        } else if (theme.twist === 'streets' && tier === 2 && slot % 2 === 0 && special === 'none') {
          behavior = 'roller';
        } else if ((tier === 1 || tier === 2) && slot % 6 === 1 && special === 'none') {
          behavior = 'runaway';
        }
      }

      if (supportTier < 0) {
        placed.push({ x: bestX, z: bestZ, fp });
      }
      const isSpecialGlow = special !== 'none' && special !== 'rocket' && special !== 'nested';
      const scaleJitter = supportTier >= 0
        ? (tier === 0 ? 1.12 : 0.96)
        : (tier === 0 ? (0.88 + rng() * 0.28) : (0.90 + rng() * 0.22));
      const finalScale = isSpecialGlow ? 1.14 : scaleJitter;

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
