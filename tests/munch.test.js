import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TIERS,
  ACTIVE_BASE_ITEMS,
  HOLE_MIN_R,
  HOLE_MAX_R,
  resolveZoneBounds,
  generateLevelLayout,
  holeRadiusForWeight,
  highestUnlockedTier,
} from '../src/games/munch/themes.js';

test('munch layout generates 60 well-spaced toys spread across dynamic room bounds', () => {
  const wideBounds = resolveZoneBounds({
    scanned: true,
    mode: 'front',
    x0: -2.8,
    x1: 2.8,
    z0: 0.2,
    z1: 3.4,
    width: 1.2,
  });
  const items = generateLevelLayout(1, [], wideBounds);
  assert.equal(items.length, ACTIVE_BASE_ITEMS);
  assert.equal(ACTIVE_BASE_ITEMS, 60);

  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const it of items) {
    if (it.x < minX) minX = it.x;
    if (it.x > maxX) maxX = it.x;
    if (it.z < minZ) minZ = it.z;
    if (it.z > maxZ) maxZ = it.z;
  }
  assert.ok(maxX - minX > 2.6, `expected toys spread > 2.6m wide, got ${(maxX - minX).toFixed(2)}`);
  assert.ok(maxZ - minZ > 1.8, `expected toys spread > 1.8m deep, got ${(maxZ - minZ).toFixed(2)}`);
});

test('munch scanned room bounds never expand past actual room walls', () => {
  const narrow = resolveZoneBounds({
    scanned: true,
    mode: 'front',
    x0: -0.75,
    x1: 0.80,
    z0: 0.3,
    z1: 1.85,
    width: 1.0,
  });
  assert.ok(narrow.x0 >= -0.75 + 0.13);
  assert.ok(narrow.x1 <= 0.80 - 0.13);
  assert.ok(narrow.z1 <= 1.85 - 0.13);

  const items = generateLevelLayout(1, [], narrow);
  for (const it of items) {
    const fp = TIERS[it.tier].footprint;
    assert.ok(it.x >= narrow.x0 + fp * 0.5 && it.x <= narrow.x1 - fp * 0.5, `x=${it.x} out of bounds`);
    assert.ok(it.z >= narrow.z0 + fp * 0.5 && it.z <= narrow.z1 - fp * 0.5, `z=${it.z} out of bounds`);
  }
});

test('munch around-mode layout avoids the PlayWall footprint', () => {
  const aroundBounds = resolveZoneBounds({
    scanned: true,
    mode: 'around',
    x0: -2.4,
    x1: 2.4,
    z0: -2.2,
    z1: 2.6,
    width: 1.2,
  });
  const items = generateLevelLayout(2, [], aroundBounds);
  for (const it of items) {
    const inWall = Math.abs(it.x) < 0.65 && Math.abs(it.z) < 0.36;
    assert.equal(inWall, false, `item at (${it.x.toFixed(2)}, ${it.z.toFixed(2)}) overlaps wall`);
  }
});

test('munch hole starts small and minHoleR matches actual visual object sizes', () => {
  assert.ok(HOLE_MIN_R <= 0.08, `expected small starting hole <= 8cm radius, got ${HOLE_MIN_R}`);
  for (const t of TIERS) {
    assert.ok(t.minHoleR <= t.footprint * 1.75, `${t.id} minHoleR ${t.minHoleR} too big for footprint ${t.footprint}`);
  }
  const totalWeight = TIERS.reduce((s, t) => s + t.count * t.weight, 0);
  const rStart = holeRadiusForWeight(0);
  const r80 = holeRadiusForWeight(totalWeight * 0.80);
  assert.equal(rStart, HOLE_MIN_R);
  assert.ok(r80 <= HOLE_MAX_R);
  assert.equal(highestUnlockedTier(r80), TIERS.length - 1);
});
