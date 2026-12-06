// The Easter Egg encounter table (src/play/encounters/index.js): ten
// encounters, unique ids, balloon + paper planes kept as #1, rare ones at
// about one visit in ten each. Reads the file (the encounters need the SDK).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../src/play/encounters/index.js', import.meta.url), 'utf8');
const rows = [...src.matchAll(/\{ id: '(\w+)', n: (\d+), title: '[^']+', rarity: '(\w+)', weight: (\d+), life: (\d+), make: (\w+) \}/g)]
  .map(m => ({ id: m[1], n: +m[2], rarity: m[3], weight: +m[4], life: +m[5], make: m[6] }));

test('ten encounters with unique ids and numbers 1-10', () => {
  assert.equal(rows.length, 10);
  assert.equal(new Set(rows.map(r => r.id)).size, 10);
  assert.deepEqual(rows.map(r => r.n).sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
});

test('encounter #1 is the existing balloon with paper planes, common', () => {
  const r = rows.find(x => x.n === 1);
  assert.equal(r.id, 'balloon'); assert.equal(r.rarity, 'common');
});

test('rare ones (whale, UFO, dragon) come up about 10% of visits each', () => {
  const total = rows.reduce((a, r) => a + r.weight, 0);
  for (const id of ['whale', 'ufo', 'dragon']) {
    const r = rows.find(x => x.id === id);
    assert.equal(r.rarity, 'rare');
    const p = r.weight / total;
    assert.ok(p > .07 && p < .12, `${id}: ${p}`);
  }
  for (const r of rows) if (r.rarity === 'common') assert.ok(r.weight >= rows.find(x => x.id === 'whale').weight);
});
