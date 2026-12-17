// Elixir Grove — color palette, level progression, and 100% solvable puzzle generator.
// Pure JS (no DOM/WebGL) so it can be unit-tested directly in Node.

export const CAPACITY = 4;

// Curated, luminous, high-contrast toy colors (vivid cyan, warm amber-gold,
// berry magenta, emerald mint, coral orange, royal violet).
export const POTION_COLORS = [
  { id: 'cyan',    name: 'Cyan',    hex: 0x00e5ff, css: '#00e5ff' },
  { id: 'amber',   name: 'Amber',   hex: 0xffb300, css: '#ffb300' },
  { id: 'magenta', name: 'Magenta', hex: 0xff2e93, css: '#ff2e93' },
  { id: 'emerald', name: 'Emerald', hex: 0x00e676, css: '#00e676' },
  { id: 'coral',   name: 'Coral',   hex: 0xff6b3d, css: '#ff6b3d' },
  { id: 'violet',  name: 'Violet',  hex: 0x9d4edd, css: '#9d4edd' },
];

// Deterministic PRNG (Mulberry32) so every level number is reproducible.
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Level configuration following the gradual progression spec:
// - Levels 1-2: 2 colors + 1 empty (3 bottles total)
// - Levels 3-5: 3 colors + 2 empty (5 bottles total)
// - Levels 6-10: 4 colors + 2 empty (6 bottles total)
// - Levels 11-13: 5 colors + 2 empty (7 bottles total)
// - Levels 14+: 6 colors + 2 empty (8 bottles max)
export function levelConfig(level) {
  const lv = Math.max(1, Math.floor(level));
  if (lv <= 2) return { colors: 2, empty: 1, swaps: lv === 1 ? 4 : 8 };
  if (lv <= 5) return { colors: 3, empty: 2, swaps: 12 + (lv - 3) * 6 };
  if (lv <= 10) return { colors: 4, empty: 2, swaps: 22 + (lv - 6) * 7 };
  if (lv <= 13) return { colors: 5, empty: 2, swaps: 36 + (lv - 11) * 8 };
  return { colors: 6, empty: 2, swaps: 48 + Math.min(20, (lv - 14) * 5) };
}

export function isBottleComplete(units) {
  if (units.length !== CAPACITY) return false;
  const c = units[0];
  return units.every(u => u === c);
}

export function isLevelSolved(bottles) {
  return bottles.every(b => b.length === 0 || isBottleComplete(b));
}

export function canPour(src, dst) {
  if (src.length === 0 || dst.length >= CAPACITY) return false;
  if (dst.length === 0) return true;
  return src[src.length - 1] === dst[dst.length - 1];
}

// Count how many contiguous matching units are on top of src.
export function topRunLength(src) {
  if (src.length === 0) return 0;
  const top = src[src.length - 1];
  let n = 1;
  for (let i = src.length - 2; i >= 0 && src[i] === top; i--) n++;
  return n;
}

// Lightweight BFS/DFS solver to verify a generated puzzle is 100% solvable.
export function isSolvable(initialBottles, maxStates = 8000) {
  const encode = state => state.map(b => b.join(',')).sort().join('|');
  const start = initialBottles.map(b => b.slice());
  if (isLevelSolved(start)) return true;

  const visited = new Set([encode(start)]);
  const queue = [start];
  let head = 0;

  while (head < queue.length && visited.size < maxStates) {
    const cur = queue[head++];
    for (let i = 0; i < cur.length; i++) {
      const src = cur[i];
      if (src.length === 0 || isBottleComplete(src)) continue;
      const run = topRunLength(src);
      const isMono = run === src.length;

      for (let j = 0; j < cur.length; j++) {
        if (i === j) continue;
        const dst = cur[j];
        if (!canPour(src, dst)) continue;
        // Skip pointless move: pouring a mono-color bottle into an empty bottle.
        if (isMono && dst.length === 0) continue;

        const move = Math.min(run, CAPACITY - dst.length);
        const next = cur.map(b => b.slice());
        for (let k = 0; k < move; k++) next[j].push(next[i].pop());

        if (isLevelSolved(next)) return true;
        const key = encode(next);
        if (!visited.has(key)) {
          visited.add(key);
          queue.push(next);
        }
      }
    }
  }
  return false;
}

// Generate a guaranteed-solvable puzzle for `level`.
export function generateLevel(level) {
  const cfg = levelConfig(level);

  // Hand-crafted super-clean onboarding for Level 1 & 2 so kids learn in 5 seconds.
  if (level === 1) {
    return {
      level: 1,
      ...cfg,
      bottles: [
        [0, 0, 1, 1],
        [1, 1, 0, 0],
        [],
      ],
    };
  }
  if (level === 2) {
    return {
      level: 2,
      ...cfg,
      bottles: [
        [0, 1, 0, 1],
        [1, 0, 1, 0],
        [],
      ],
    };
  }

  for (let attempt = 0; attempt < 40; attempt++) {
    const rng = mulberry32(level * 9973 + attempt * 131 + 17);
    const totalBottles = cfg.colors + cfg.empty;
    const bottles = [];
    for (let c = 0; c < cfg.colors; c++) {
      bottles.push([c, c, c, c]);
    }
    for (let e = 0; e < cfg.empty; e++) {
      bottles.push([]);
    }

    // Reverse-shuffle from solved state:
    // Pick a source bottle with >= 1 unit and a target bottle with < CAPACITY,
    // preferring non-trivial splits, and also perform valid layer swaps among filled bottles
    // while keeping empty bottles empty at the end.
    const pool = [];
    for (let c = 0; c < cfg.colors; c++) {
      for (let k = 0; k < CAPACITY; k++) pool.push(c);
    }
    // Fisher-Yates shuffle on the unit pool, with chunkiness controlled by level
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }

    // For levels 3-4, keep some 2-unit chunks together so difficulty ramps gently
    if (level <= 4) {
      for (let i = 0; i < cfg.colors; i++) bottles[i] = [];
      const pairs = [];
      for (let c = 0; c < cfg.colors; c++) pairs.push([c, c], [c, c]);
      for (let i = pairs.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [pairs[i], pairs[j]] = [pairs[j], pairs[i]];
      }
      for (let i = 0; i < pairs.length; i++) {
        bottles[Math.floor(i / 2)].push(...pairs[i]);
      }
      // One extra swap for level 4
      if (level === 4) {
        const a = bottles[0].pop();
        const b = bottles[1].pop();
        bottles[0].push(b);
        bottles[1].push(a);
      }
    } else {
      for (let i = 0; i < cfg.colors; i++) {
        bottles[i] = pool.slice(i * CAPACITY, (i + 1) * CAPACITY);
      }
    }

    // Ensure no bottle starts already solved and puzzle is not trivially solved
    const hasAlreadyComplete = bottles.some(b => isBottleComplete(b));
    if (hasAlreadyComplete) continue;
    if (bottles.length !== totalBottles) continue;

    if (isSolvable(bottles)) {
      return { level, ...cfg, bottles };
    }
  }

  // Fallback guaranteed solvable layout if all random attempts missed
  const fallback = [];
  for (let c = 0; c < cfg.colors; c++) {
    fallback.push([c, (c + 1) % cfg.colors, c, (c + 1) % cfg.colors]);
  }
  for (let e = 0; e < cfg.empty; e++) fallback.push([]);
  return { level, ...cfg, bottles: fallback };
}

// Mystery layers (Kas 2026-12-07: "much, much later"): from this level on,
// every layer under the top one starts dark. A dark layer shows its colour when
// it becomes the top layer, or when the child holds the bottle up to a lantern
// (or right up to their eyes).
export const MYSTERY_FROM = 20;

export function mysteryMask(level, bottles) {
  const on = Math.floor(level) >= MYSTERY_FROM;
  return bottles.map(b => b.map((_, i) => on && i < b.length - 1));
}
