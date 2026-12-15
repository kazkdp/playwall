// Kas 2026-12-15: big games froze the picture while they opened. blink.js
// fades what we draw out for the heavy moment (passthrough stays smooth) and
// opens again once frames are calm. These check its bookkeeping.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBlink, calmCounter, heavyGames, CALM_FRAMES } from '../src/play/blink.js';

function scene() { return { onBeforeRender() {}, onAfterRender() {} }; }
const node = (material, children = []) => {
  const n = { material, children };
  n.traverse = f => { f(n); for (const c of children) c.traverse(f); };
  return n;
};
const mat = (extra = {}) => ({ opacity: 1, transparent: false, colorWrite: true, depthWrite: true, userData: {}, ...extra });

test('only for the render: see-through fades, solid stops writing colour, masks and the pilot stay', () => {
  const glass = mat({ transparent: true, opacity: .8 }), solid = mat(), shader = mat({ transparent: true, isShaderMaterial: true });
  const mask = mat({ colorWrite: false }), pilot = mat({ transparent: true, opacity: .5, userData: { noBlink: true } });
  const s = scene(), root = node(null, [node(glass), node(solid), node([shader, mask]), node(pilot)]);
  const b = createBlink(s, () => [root]);
  b.set(1);
  s.onBeforeRender();
  assert.equal(glass.opacity, 0);
  assert.equal(solid.colorWrite, false); assert.equal(solid.depthWrite, false);
  assert.equal(shader.colorWrite, false);
  assert.equal(mask.colorWrite, false); assert.equal(pilot.opacity, .5);
  s.onAfterRender();
  assert.deepEqual([glass.opacity, solid.colorWrite, solid.depthWrite, shader.colorWrite, mask.colorWrite], [.8, true, true, true, false]);
});

test('half shut: see-through at half, solid still drawn; open: nothing touched', () => {
  const glass = mat({ transparent: true }), solid = mat();
  const s = scene(), b = createBlink(s, () => [node(null, [node(glass), node(solid)])]);
  b.set(.4); s.onBeforeRender();
  assert.ok(Math.abs(glass.opacity - .6) < 1e-9); assert.equal(solid.colorWrite, true);
  s.onAfterRender(); b.set(0); s.onBeforeRender();
  assert.equal(glass.opacity, 1);
  s.onAfterRender();
});

test('calm frames: a long frame starts the count again; slow devices get a looser limit', () => {
  let t = 0; const c = calmCounter(0, () => t);
  c.frame(); for (let i = 0; i < CALM_FRAMES; i++) { t += 14; c.frame(); }
  assert.equal(c.calm, CALM_FRAMES);
  t += 400; c.frame(); assert.equal(c.calm, 0);
  let u = 0; const slow = calmCounter(100, () => u);
  slow.frame(); u += 150; slow.frame(); assert.equal(slow.calm, 1);
});

test('a game that needed the blink is remembered on this headset', () => {
  const data = {}, store = { getItem: k => data[k] ?? null, setItem: (k, v) => { data[k] = v; } };
  heavyGames(store).add('little-railway');
  assert.equal(heavyGames(store).has('little-railway'), true);
  assert.equal(heavyGames(store).has('meteors'), false);
  assert.equal(heavyGames({ getItem: () => '{bad', setItem() {} }).has('x'), false);
  assert.equal(heavyGames(undefined).has('x'), false);
});
