import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CAPACITY, POTION_COLORS, levelConfig, generateLevel,
  isSolvable, isBottleComplete, isLevelSolved, canPour, topRunLength,
} from '../src/games/elixir-grove/levels.js';

test('Elixir Grove has 6 distinct luminous toy colors', () => {
  assert.equal(POTION_COLORS.length, 6);
  const hexes = new Set(POTION_COLORS.map(c => c.hex));
  assert.equal(hexes.size, 6);
});

test('Elixir Grove progression scales gently from 3 to 8 bottles max', () => {
  assert.deepEqual({ c: levelConfig(1).colors, e: levelConfig(1).empty }, { c: 2, e: 1 });
  assert.deepEqual({ c: levelConfig(2).colors, e: levelConfig(2).empty }, { c: 2, e: 1 });
  assert.deepEqual({ c: levelConfig(3).colors, e: levelConfig(3).empty }, { c: 3, e: 2 });
  assert.deepEqual({ c: levelConfig(5).colors, e: levelConfig(5).empty }, { c: 3, e: 2 });
  assert.deepEqual({ c: levelConfig(6).colors, e: levelConfig(6).empty }, { c: 4, e: 2 });
  assert.deepEqual({ c: levelConfig(10).colors, e: levelConfig(10).empty }, { c: 4, e: 2 });
  assert.deepEqual({ c: levelConfig(11).colors, e: levelConfig(11).empty }, { c: 5, e: 2 });
  assert.deepEqual({ c: levelConfig(14).colors, e: levelConfig(14).empty }, { c: 6, e: 2 });
});

test('Levels 1 through 15 are valid, non-trivial, and 100% solvable', () => {
  for (let lv = 1; lv <= 15; lv++) {
    const p = generateLevel(lv);
    assert.equal(p.bottles.length, p.colors + p.empty, `level ${lv} bottle count`);
    assert.equal(isLevelSolved(p.bottles), false, `level ${lv} must not start solved`);

    // Verify exact 4 units of each color
    const counts = new Map();
    for (const b of p.bottles) {
      assert.ok(b.length <= CAPACITY);
      for (const c of b) counts.set(c, (counts.get(c) ?? 0) + 1);
    }
    for (let c = 0; c < p.colors; c++) {
      assert.equal(counts.get(c), CAPACITY, `level ${lv} color ${c} has 4 units`);
    }

    assert.equal(isSolvable(p.bottles), true, `level ${lv} must be solvable`);
  }
});

test('Discrete pour rules and topRunLength', () => {
  assert.equal(canPour([0, 1], []), true);
  assert.equal(canPour([0, 1], [1]), true);
  assert.equal(canPour([0, 1], [0]), false);
  assert.equal(canPour([0, 1], [1, 1, 1, 1]), false);
  assert.equal(canPour([], [0]), false);
  assert.equal(topRunLength([0, 1, 1, 1]), 3);
  assert.equal(isBottleComplete([2, 2, 2, 2]), true);
  assert.equal(isBottleComplete([2, 2, 2]), false);
});

import { mysteryMask, MYSTERY_FROM } from '../src/games/elixir-grove/levels.js';

test('mystery layers only appear much later, and never on top', () => {
  const early = generateLevel(MYSTERY_FROM - 1);
  assert.ok(mysteryMask(MYSTERY_FROM - 1, early.bottles).flat().every(h => !h));
  const late = generateLevel(MYSTERY_FROM);
  const mask = mysteryMask(MYSTERY_FROM, late.bottles);
  late.bottles.forEach((b, i) => {
    assert.equal(mask[i].length, b.length);
    if (b.length) assert.equal(mask[i][b.length - 1], false, 'top layer is always visible');
  });
  assert.ok(mask.flat().some(h => h));
});
