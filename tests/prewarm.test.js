// Kas 2026-12-10: picking a game made the wall slide with your head and snap
// back. The first frame that drew a new game built all its shaders at once
// and froze the page. prewarm.js builds them a few per frame while the game
// is hidden; these check its bookkeeping with a stand-in renderer.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createPrewarm, WARM_MAX } from '../src/play/prewarm.js';

function node(props = {}, children = []) {
  const n = { visible: true, children, ...props };
  n.traverse = f => { f(n); for (const c of children) c.traverse(f); };
  return n;
}
const material = (extra = {}) => ({ isMaterial: true, ...extra });
const mesh = m => node({ isMesh: true, material: m });

function fakeRenderer({ parallel = true, readyAfter = 0 } = {}) {
  const props = new Map(), compiled = [], uploaded = [];
  let checks = 0;
  return {
    compiled, uploaded,
    extensions: { get: n => (n === 'KHR_parallel_shader_compile' && parallel ? {} : null) },
    properties: { get: m => { if (!props.has(m)) props.set(m, {}); return props.get(m); } },
    compile(stand, camera, scene) {
      // the stand-in yields exactly one object, and no lights of its own
      const seen = []; stand.traverse(o => seen.push(o)); assert.equal(seen.length, 1);
      let lit = 0; stand.traverseVisible(() => lit++); assert.equal(lit, 0);
      for (const m of [].concat(seen[0].material)) {
        compiled.push(m);
        this.properties.get(m).currentProgram = { isReady: () => ++checks > readyAfter, getUniforms: () => ({}) };
      }
    },
    initTexture(t) { uploaded.push(t); },
  };
}

test('a game is warmed: every material built once it is loaded, textures sent, then done', () => {
  const tex = { isTexture: true, version: 1, image: { complete: true, width: 4 } };
  const a = material({ map: tex }), b = material(), hub = material();
  const game = node({}, [mesh(a), node({}, [mesh(b)])]);
  game.visible = false;
  const scene = node({}, [mesh(hub), game]);
  const r = fakeRenderer();
  let loaded = false;
  const w = createPrewarm(r, scene, {}, [game], { loaded: () => loaded });
  for (let i = 0; i < 5; i++) w.step(1 / 60);
  assert.equal(w.done, false, 'waits for the game to load');
  assert.ok(r.compiled.includes(a) && r.compiled.includes(b) && r.compiled.includes(hub), 'game and wall materials built');
  assert.equal(game.visible, false, 'the game stays hidden while warming');
  loaded = true;
  for (let i = 0; i < 10 && !w.done; i++) w.step(1 / 60);
  assert.equal(w.done, true);
  assert.deepEqual(r.uploaded, [tex]);
});

test('materials the game uses later are warmed on a stand-in', () => {
  const later = material(), game = node({}, [mesh(material())]);
  const r = fakeRenderer();
  const w = createPrewarm(r, node({}, [game]), {}, [game], { spare: () => [later], standIn: m => mesh(m) });
  for (let i = 0; i < 10 && !w.done; i++) w.step(1 / 60);
  assert.ok(w.done && r.compiled.includes(later));
});

test('waits for the GPU to finish, but never longer than WARM_MAX', () => {
  const game = node({}, [mesh(material())]);
  const slow = fakeRenderer({ readyAfter: 1e9 });
  const w = createPrewarm(slow, node({}, [game]), {}, [game]);
  let t = 0;
  while (!w.done && t < WARM_MAX + 1) { w.step(.1); t += .1; }
  assert.ok(w.done && t > WARM_MAX - .2 && t <= WARM_MAX + .2, `gave up after ${t.toFixed(1)} s`);
});

test('every game is built hidden right after the press, and shown once warm', () => {
  const src = readFileSync(new URL('../src/play/play-system.js', import.meta.url), 'utf8');
  assert.match(src, /if \(!this\.current && t > BUILD_AT && L\.game\.module && \(!this\.blinkSt \|\| this\.blinker\.k >= 1\)\) this\.createHidden\(/, 'built at the press, tool or not (once dark if the eye shut early)');
  assert.match(src, /let holding = t >= POP - \.05 && !this\.popDone && this\.toolGo && C\.shown < 1;/, 'the box charges until warm');
  assert.match(src, /if \(holding\) \{ t = this\.phaseT = POP - \.05;/, 'it holds just before the pop');
  assert.doesNotMatch(src, /&& L\.game\.module\) this\.createGame\(/, 'launches build games hidden (createHidden)');
  assert.equal((src.match(/this\.createHidden\(/g) || []).length, 1, 'one place builds a launching game');
});

test('progress only climbs from 0 to 1 while a game warms (drives the launch charge)', () => {
  const parts = Array.from({ length: 40 }, () => mesh(material({ map: { isTexture: true, version: 1, image: { complete: true, width: 4 } } })));
  const game = node({}, parts), scene = node({}, [game]);
  const w = createPrewarm(fakeRenderer({ readyAfter: 30 }), scene, {}, [game]);
  let last = w.progress, steps = 0;
  assert.equal(last, 0);
  while (!w.done && steps < 500) {
    w.step(.011); steps++;
    const p = w.progress;
    assert.ok(p >= 0 && p <= 1, `in range: ${p}`);
    assert.ok(p >= last - 1e-9, `never goes back: ${last} -> ${p}`);
    last = p;
  }
  assert.ok(w.done); assert.equal(w.progress, 1);
});
