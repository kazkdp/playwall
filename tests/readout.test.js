import test from 'node:test';
import assert from 'node:assert/strict';
import { createMeter, gpuTimer, lines, COLS, ROWS } from '../src/readout.js';
import { edges, oneWorld, readoutWanted, sharpness } from '../src/testing.js';

const run = (meter, n, gap, f, place, t = { now: 0 }) => { for (let i = 0; i < n; i++) meter.frame(t.now += gap, 72, { js: 1, draw: 1, gpu: 0, moving: false, ...f }, place); return t; };

test('a steady headset reads as on time, one that misses every other frame does not', () => {
  const m = createMeter(); run(m, 300, 1000 / 72, {}, 'A');
  assert.equal(Math.round(m.read().fps), 72); assert.equal(m.read().why, 'on time'); assert.ok(m.read().missed < .01);
  const s = createMeter(); run(s, 200, 2000 / 72, {}, 'A');
  assert.equal(Math.round(s.read().fps), 36); assert.ok(Math.abs(s.read().missed - .5) < .02);
  assert.match(s.read().why, /drawing/);
});
test('slow game code is told apart from slow drawing', () => {
  const m = createMeter(); run(m, 200, 2000 / 72, { js: 20 });
  assert.equal(m.read().why, 'game code');
  const g = createMeter(); run(g, 200, 2000 / 72, { gpu: 3 });
  assert.match(g.read().why, /outside/);
});
test('moving and still heads are kept apart, a taken-off headset is not a slow frame', () => {
  const m = createMeter(), t = run(m, 72, 1000 / 72, {});
  run(m, 36, 1000 / 36, { moving: true }, '', t);
  assert.equal(Math.round(m.read().still), 72); assert.equal(Math.round(m.read().moving), 36);
  t.now += 60000; run(m, 1, 0, {}, '', t);
  assert.ok(m.read().worst < 30);
});
test('the last places keep their own average, and every line fits the panel', () => {
  const m = createMeter(), t = { now: 0 };
  for (let i = 0; i < 9; i++) run(m, 80, 14 + i, {}, 'World number' + i, t);
  const r = m.read();
  assert.equal(r.places.length, 6); assert.equal(r.places.at(-1).name, 'World number8');
  const text = lines(r, { game: 'x'.repeat(90), calls: 1, triangles: 250000, width: 2352, height: 2464, sharp: 1.4, edges: .35, build: 'abc', textures: 1, geometries: 1, programs: 1 });
  assert.equal(text.length, ROWS); for (const l of text) assert.ok(l.length <= COLS);
});
test('the chip timer never overlaps a game\'s own and never reads a pending answer', () => {
  let busy = true, ready = false, begun = 0;
  const gl = { getExtension: () => ({ TIME_ELAPSED_EXT: 1 }), getQuery: () => busy, createQuery: () => ({}), deleteQuery() {}, beginQuery() { begun++; }, endQuery() {},
    QUERY_RESULT_AVAILABLE: 1, getParameter: () => false, getQueryParameter: (q, k) => k === 1 ? ready : 9e6 };
  const t = gpuTimer(gl); const many = () => { for (let i = 0; i < 40; i++) { t.begin(); t.end(); } };
  many(); assert.equal(begun, 0);
  busy = false; many(); assert.equal(begun, 1); assert.equal(t.take(), 0);
  ready = true; assert.equal(t.take(), 9);
  assert.equal(gpuTimer({ getExtension: () => null }).take(), 0);
});
test('one switch turns it all off', () => {
  const win = search => ({ location: { search } });
  assert.equal(readoutWanted(win('')), true); assert.equal(readoutWanted(win('?debug=0')), false);
  assert.equal(readoutWanted(win(''), false), false);
  assert.equal(edges(win('?edges=1')), 1); assert.equal(edges(win('?edges=0')), 0);
  for (const s of ['', '?edges=', '?edges=5', '?edges=x']) assert.equal(edges(win(s)), .3);
  assert.equal(edges(win('?edges=1'), false), .3);
  assert.equal(sharpness(win('?sharp=1.2')), 1.2); assert.equal(sharpness(win('?sharp=9')), 1.4); assert.equal(sharpness(win('?sharp=1.2'), false), 1.4);
});

test('one world only when the visit asks for it, and never in the store build', () => {
  const at = search => ({ location: { search } });
  assert.equal(oneWorld(at('')), false);
  assert.equal(oneWorld(at('?worlds=1')), true);
  assert.equal(oneWorld(at('?worlds=1'), false), false);
});
