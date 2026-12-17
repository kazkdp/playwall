// Run alongside tests/elixir-grove-*.test.js with node --test.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CAVITY, LIQUID_MAX_Y, LIP_Y, NECK_Y, createOutlet, stepOutlet,
  createSurface, solveSurface, createSlosh, stepSlosh, createFilm, stepFilm,
} from './liquid-physics.js';

// Independent reference: measure the wet area of horizontal slices 0.025 mm
// apart, without the runtime solver's clipping, quadrature or cached bounds.
function measure(c, height, end = LIP_Y) {
  const s = Math.sqrt(1 - c*c);
  let volume = 0;
  for (let i = 1; i < CAVITY.length; i++) {
    const [y0, r0] = CAVITY[i - 1], [y1, r1] = CAVITY[i];
    const n = Math.ceil((y1 - y0) / 0.000025);
    for (let j = 0; j < n; j++) {
      const t = (j + 0.5) / n;
      const y = y0 + (y1 - y0) * t, r = r0 + (r1 - r0) * t;
      if (y > end) break;
      const x = Math.max(-1, Math.min(1, (height - c*y) / Math.max(1e-12, s*r)));
      volume += (Math.acos(-x) + x * Math.sqrt(1 - x*x)) * r*r * (y1 - y0) / n;
    }
  }
  return volume;
}

test('the pool and every layer preserve volume through a full inversion and partial transfers', () => {
  const full = measure(1, LIQUID_MAX_Y);
  const surface = createSurface();
  for (const degrees of [0, 0.01, 30, 60, 75, 89.99, 90, 95, 115, 150, 180]) {
    const c = Math.cos(degrees * Math.PI / 180);
    for (const fill of [1, 0.88, 0.75, 0.5, 0.25, 0.01, 0.33, 1]) {
      solveSurface(surface, c, fill);
      const { height, bounds, centerY, offset, radius } = surface;
      assert.ok(Math.abs(measure(c, height) / full - fill) < 0.0003, degrees + '° at ' + fill);
      assert.ok(Math.abs(centerY * c + offset * Math.sqrt(1 - c*c) - height) < 1e-6);
      assert.ok(radius > 0 && radius <= 0.13);
      for (let i = 0; (i + 1) * 0.25 < fill; i++) {
        assert.ok(bounds[i] < height);
        assert.ok(Math.abs(measure(c, bounds[i]) / full - (i + 1) * 0.25) < 0.0003);
      }
    }
  }
});

const origin = { x: 0, y: 0, z: 0 };
const upright = { ...origin, w: 1 };

test('a slide and stop send the crest back across the bottle, then settle at different refresh rates', () => {
  let previous;
  for (const hz of [60, 72, 90, 120]) {
    const m = createSlosh();
    let rise = 0, rebound = 0;
    for (let i = 0; i <= hz * 3; i++) {
      const t = i / hz;
      const x = 0.09 * (1 - Math.cos(Math.PI * Math.min(1, t / 0.35)));
      stepSlosh(m, { ...origin, x }, upright, 0.5, 1 / hz);
      if (t < 0.2) rise = Math.max(rise, m.x);
      if (t > 0.3) rebound = Math.min(rebound, m.x);
    }
    assert.ok(rise > 0.1 && rebound < -0.1);
    if (previous) assert.ok(Math.abs(previous - rebound) < 0.02);
    previous = rebound;
    assert.equal(m.x, 0);
    assert.equal(m.z, 0);
  }
});

test('turning in place moves the pool, equivalent quaternion signs and pose jumps do not', () => {
  const m = createSlosh();
  for (let i = 0; i <= 30; i++) {
    const sign = i % 2 ? -1 : 1;
    const q = { ...origin, z: sign * Math.sin(i / 60), w: sign * Math.cos(i / 60) };
    stepSlosh(m, origin, q, 0.75, 1 / 90);
  }
  assert.ok(m.x < -0.05 && m.x > -0.4);
  stepSlosh(m, { ...origin, x: 0.5 }, upright, 0.75, 1 / 90);
  assert.equal(m.x, 0);
  stepSlosh(m, { ...origin, x: 0.5 }, { ...origin, w: -1 }, 0.75, 1 / 90);
  assert.equal(m.dx, 0);
});

test('a vertical lift excites the surface and draining clears residual motion', () => {
  const m = createSlosh();
  for (let i = 0; i <= 8; i++) stepSlosh(m, { ...origin, y: i * 0.005 }, upright, 1, 1 / 90);
  assert.ok(m.heave > 0);
  assert.equal(m.x, 0);
  stepSlosh(m, origin, upright, 0, 1 / 90);
  assert.equal(m.heave, 0);
  assert.equal(m.dHeave, 0);
});

test('even a fast tip fills the neck and crosses the rim before releasing liquid', () => {
  const full = measure(1, LIQUID_MAX_Y);
  for (const hz of [30, 72, 90, 120]) {
    for (const fill of [0.25, 0.5, 1]) {
      const c = Math.cos(105 * Math.PI / 180);
      const outlet = createOutlet(), surface = createSurface();
      let neck = false, wrap = false, bead = false;
      for (let i = 0; i < hz; i++) {
        stepOutlet(outlet, surface, c, fill, 1 / hz);
        assert.ok(Math.abs(measure(c, surface.height, outlet.end) / full - fill) < 0.0004);
        if (outlet.end > NECK_Y && outlet.end < LIP_Y) {
          assert.equal(outlet.wrap, 0);
          neck = true;
        }
        if (outlet.flowing) {
          assert.ok(bead && outlet.head > 0);
          break;
        }
        if (outlet.wrap > 0 && outlet.wrap < 1) {
          assert.ok(neck && outlet.end === LIP_Y);
          wrap = true;
        }
        if (outlet.wrap === 1 && wrap) bead = true;
      }
      assert.ok(outlet.flowing);
    }
  }
});

test('a dry throat blocks flow even if the outer flare is low enough', () => {
  const outlet = createOutlet(), surface = createSurface();
  function hold(angle, fill) {
    for (let i = 0; i < 90; i++) stepOutlet(outlet, surface, Math.cos(angle * Math.PI / 180), fill, 1 / 90);
    return outlet.flowing;
  }
  assert.equal(hold(30, 1), false);
  assert.equal(hold(60, 1), false);
  assert.equal(hold(75, 1), true);
  assert.equal(hold(75, 0.75), false);
  assert.equal(hold(85, 0.5), true);
  assert.equal(hold(85, 0.25), false);
  assert.equal(hold(100, 0.25), true);
  assert.equal(hold(100, 0), false);
});

test('a reversal during the curl cancels cleanly and requires a fresh climb', () => {
  const outlet = createOutlet(), surface = createSurface();
  for (let i = 0; i < 60 && outlet.wrap < 0.4; i++) stepOutlet(outlet, surface, 0, 1, 1 / 90);
  assert.ok(outlet.wrap > 0 && !outlet.flowing);
  for (let i = 0; i < 45; i++) {
    stepOutlet(outlet, surface, 1, 1, 1 / 90);
    assert.equal(outlet.flowing, false);
  }
  assert.equal(outlet.wrap, 0);
  assert.equal(outlet.end, NECK_Y);
  stepOutlet(outlet, surface, -1, 1, 0.25);
  assert.ok(outlet.end < LIP_Y && !outlet.flowing);
});

test('a heavier potion settles sooner without changing the equilibrium', () => {
  const light = createSlosh(), heavy = createSlosh();
  let lightMotion = 0, heavyMotion = 0;
  for (let i = 0; i < 270; i++) {
    const pos = { ...origin, x: Math.min(10, i) * 0.006 };
    stepSlosh(light, pos, upright, 0.5, 1/90, 0);
    stepSlosh(heavy, pos, upright, 0.5, 1/90, 1);
    if (i > 20) {
      lightMotion += Math.abs(light.x);
      heavyMotion += Math.abs(heavy.x);
    }
  }
  assert.ok(heavyMotion > 0 && heavyMotion < lightMotion);
  assert.equal(light.x, 0);
  assert.equal(heavy.x, 0);
});

test('draining retains only previously wetted planes and an empty bottle dries', () => {
  const film = createFilm(), up = { x: 0, y: 1, z: 0 };
  stepFilm(film, up, -0.01, NECK_Y, 1, 1/90);
  assert.equal(film.active, false);
  stepFilm(film, up, -1, LIP_Y, 1, 1/90);
  assert.equal(film.active, true);
  assert.ok(Math.abs(film.planes[3] + 0.01) < 1e-6);
  assert.ok(Math.abs(film.limits[0] - NECK_Y) < 1e-6);
  for (let i = 0; i < 120; i++) stepFilm(film, up, -1, LIP_Y, 1, 1/90);
  assert.equal(film.active, false);
});

test('the submerged interface follows the initial surge, settles, and resets on a tracking jump', () => {
  for (const hz of [60, 90, 120]) {
    const m = createSlosh();
    let lag = 0, response = 0;
    for (let i = 0; i <= 3*hz; i++) {
      const x = 0.09 * (1 - Math.cos(Math.PI * Math.min(1, i / hz / 0.35)));
      stepSlosh(m, { ...origin, x }, upright, 0.75, 1/hz);
      lag = Math.max(lag, m.x - m.layerX);
      response = Math.max(response, m.layerX);
    }
    assert.ok(lag > 0.05 && response > 0.05);
    assert.equal(m.layerX, 0);
    stepSlosh(m, { ...origin, x: 0.19 }, upright, 0.75, 1/hz);
    assert.notEqual(m.layerVX, 0);
    stepSlosh(m, origin, upright, 0.75, 1/hz);
    assert.equal(m.layerVX, 0);
    assert.equal(m.layerX, 0);
  }
});
