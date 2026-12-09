// Each game is one self-contained folder (see src/games/index.js): an
// index.js with light metadata that lazily loads game.js, and nothing in a
// game reaching into another game's folder. Checks the files, not the
// runtime (games need the browser and the SDK).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = new URL('../src/games/', import.meta.url).pathname;
// A folder with no .js files yet (only assets, e.g. art dropped in ahead of the game) is not a game:
// src/games/index.js only finds folders with an index.js.
const hasCode = f => readdirSync(join(ROOT, f)).some(n => n.endsWith('.js'));
const folders = readdirSync(ROOT).filter(f => statSync(join(ROOT, f)).isDirectory() && hasCode(f));
const meta = f => readFileSync(join(ROOT, f, 'index.js'), 'utf8');

test('there are game folders', () => assert.ok(folders.length > 0));

for (const f of folders) test(`game folder ${f} is self-contained`, () => {
  assert.ok(existsSync(join(ROOT, f, 'index.js')), 'has index.js');
  assert.ok(existsSync(join(ROOT, f, 'game.js')), 'has game.js');
  const m = meta(f);
  for (const key of ['id', 'title', 'color', 'order']) assert.match(m, new RegExp(`\\b${key}: `), `index.js has ${key}`);
  assert.match(m, /\bicon\(g, w, h\)/, 'index.js has an icon');
  assert.match(m, /load: \(\) => import\('\.\/game\.js'\)/, 'index.js loads game.js lazily');
  assert.doesNotMatch(m, /from '\.\/game\.js'/, 'index.js must not import game.js at startup');
  assert.match(readFileSync(join(ROOT, f, 'game.js'), 'utf8'), /^\s+create\(/m, 'game.js has create()');
  for (const file of readdirSync(join(ROOT, f)).filter(n => n.endsWith('.js'))) {
    const src = readFileSync(join(ROOT, f, file), 'utf8');
    for (const [, path] of src.matchAll(/from '\.\.\/([^']+)'/g)) assert.ok(!path.includes('/'), `${f}/${file} imports another game's file ../${path}`);
  }
});

test('game ids and orders are unique', () => {
  const ids = folders.map(f => meta(f).match(/\bid: '([^']+)'/)[1]);
  const orders = folders.map(f => meta(f).match(/\border: (\d+)/)[1]);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(new Set(orders).size, orders.length);
});
