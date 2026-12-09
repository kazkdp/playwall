// Beach Catch: trajectory, aim-assist funnel, return selection and hand logic (pure maths).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  G, BALL_R, HEAD_BUBBLE, LOB_T, solveLob, wallCrossing, windowFor, inWindow, openingFor, assistPass,
  lobThroughWindow, returnTarget, aimFunnel, chooseReturn, canCradle, segDist, slowFactor, isToss, catchPoint, releaseKind,
  palmVelocity, isThrow, rallyStep,
} from '../src/games/beach-catch/logic.js';

const WALLS = [[1.1, 0.66], [1.4, 0.9], [0.9, 0.6], [1.8, 1.1]];

// simulate a ball (no drag) and return its position at time t
const at = (p, v, t) => ({ x: p.x + v.x * t, y: p.y + v.y * t - 0.5 * G * t * t, z: p.z + v.z * t });

test('solveLob lands on the target at time T', () => {
  const from = { x: 0.3, y: -0.8, z: -2.4 }, to = { x: -0.1, y: 0.2, z: 1.0 };
  for (const T of [0.8, 1.35, 2]) {
    const v = solveLob(from, to, T);
    const p = at(from, v, T);
    assert.ok(Math.hypot(p.x - to.x, p.y - to.y, p.z - to.z) < 1e-9);
  }
});

test('wallCrossing finds where a ball passes z = 0', () => {
  const p = { x: 0, y: 0, z: 1 }, v = { x: 0.5, y: 1, z: -2 };
  const c = wallCrossing(p, v);
  assert.equal(c.t, 0.5);
  assert.ok(Math.abs(c.x - 0.25) < 1e-9);
  assert.equal(wallCrossing(p, { x: 0, y: 0, z: 1 }), null, 'moving away never crosses');
});

test('the window is the whole wall, less the ball radius', () => {
  for (const [PW, PH] of WALLS) {
    const f = openingFor(PW, PH), w = windowFor(PW, PH);
    assert.ok(f.x1 - f.x0 > PW * 0.97, 'the whole wall is open');
    assert.ok(w.hw + BALL_R * 0.8 <= (f.x1 - f.x0) / 2 + 1e-9);
    assert.ok(w.cy + w.hh <= f.y1 && w.cy - w.hh >= f.y0);
  }
});

test('companion lobs pass cleanly through the window to chest height, outside the head bubble', () => {
  for (const [PW, PH] of WALLS) {
    const win = windowFor(PW, PH);
    const sandY = -PH / 2 - 0.9;
    for (const eye of [{ x: 0, y: 0.25, z: 1.3 }, { x: 0.4, y: 0.0, z: 1.0 }, { x: -0.3, y: 0.5, z: 1.8 }, { x: 0, y: -0.3, z: 1.2 }]) {
      const to = returnTarget(eye);
      assert.ok(Math.hypot(to.x - eye.x, to.y - eye.y, to.z - eye.z) >= HEAD_BUBBLE - 1e-9, 'outside the head bubble');
      assert.ok(Math.abs(to.y - (eye.y - 0.25)) < 1e-9, 'at baseEye - 0.25');
      for (const [kind, from] of [['chest', { x: 0, y: sandY + 0.43, z: -2.1 }], ['scoop', { x: 0.5, y: sandY + 0.2, z: -2.8 }], ['jump', { x: -0.4, y: sandY + 1.3, z: -2.2 }], ['slap', { x: 0.6, y: sandY + 0.6, z: -1.9 }]]) {
        const lob = lobThroughWindow(from, to, win, LOB_T[kind]);
        assert.ok(lob, `${kind} lob found`);
        assert.ok(inWindow(lob.c, win), `${kind} crosses inside the window (wall ${PW}x${PH}, eye ${eye.x},${eye.y})`);
        const p = at(from, lob.v, lob.T);
        assert.ok(Math.hypot(p.x - lob.to.x, p.y - lob.to.y, p.z - lob.to.z) < 1e-6, 'arrives at its target');
        assert.ok(lob.to.y <= to.y + 1e-9 && lob.to.y >= to.y - 0.4 - 1e-9 && Math.abs(lob.to.x - to.x) < 0.45, 'target moved only a little');
      }
    }
  }
});

test('scoop returns are higher, slower rainbows than chest returns', () => {
  const win = windowFor(3, 2.4), to = returnTarget({ x: 0, y: 0.2, z: 1.3 }); // a tall window leaves room for both arcs
  const from = { x: 0, y: -1.0, z: -2.3 };
  const apex = l => l.v.y * l.v.y / (2 * G);
  const chest = lobThroughWindow(from, to, win, LOB_T.chest), scoop = lobThroughWindow(from, to, win, LOB_T.scoop);
  assert.ok(scoop.T >= chest.T);
  assert.ok(apex(scoop) > apex(chest));
});

test('aim funnel bends crooked kid throws into the window', () => {
  for (const [PW, PH] of WALLS) {
    const win = windowFor(PW, PH);
    const p = { x: 0.2, y: 0.1, z: 0.9 };
    const throws = [
      { x: 1.2, y: 0.4, z: -1.5 },   // far right
      { x: -1.4, y: 1.6, z: -1.2 },  // up and left
      { x: 0.1, y: -1.0, z: -1.0 },  // at the floor
      { x: 0.3, y: 1.2, z: 0.2 },    // straight up, even a little back
      { x: 0, y: 0.3, z: -0.9 },     // weak push
    ];
    for (const t of throws) {
      const v = aimFunnel(p, { ...t }, win);
      const c = wallCrossing(p, v);
      assert.ok(c && c.t > 0, 'reaches the wall');
      assert.ok(inWindow(c, win), `crosses inside the window: ${JSON.stringify(t)} on ${PW}x${PH}`);
    }
  }
});

test('aim funnel only nudges a good throw a little', () => {
  const win = windowFor(1.4, 0.9), p = { x: 0, y: 0.1, z: 1 };
  const v0 = { x: 0.1, y: 1.3, z: -2.6 };
  const c0 = wallCrossing(p, { ...v0 });
  const v = aimFunnel(p, { ...v0 }, win);
  const c = wallCrossing(p, v);
  assert.ok(Math.hypot(c.x - c0.x, c.y - c0.y) < 0.2);
});

test('return selection: chest for a soft pass, scoop low, jump high, slap for a bat, dive when out of reach', () => {
  const PW = 1.1, sandY = -1.25, comp = { x: 0, z: -2.3 };
  const pick = (p, v, fast = false, c = comp) => chooseReturn(p, v, c, sandY, PW, fast).kind;
  const start = { x: 0, y: 0, z: -0.05 };
  // a soft pass that drops into chest height in the zone
  const soft = solveLob(start, { x: 0, y: sandY + 0.6, z: -2.3 }, 0.8);
  assert.equal(pick(start, soft), 'chest');
  // a flat, low pass skimming the sand
  const lowStart = { x: 0, y: sandY + 0.35, z: -0.05 };
  const low = solveLob(lowStart, { x: 0.1, y: sandY + 0.12, z: -2.2 }, 0.45);
  assert.equal(pick(lowStart, low), 'scoop');
  // a high pass passing over the companion's head
  const high = solveLob(start, { x: 0, y: sandY + 1.25, z: -3.9 }, 0.9);
  assert.equal(pick(start, high), 'jump');
  // a fast bat
  assert.ok(['slap', 'kick', 'header'].includes(pick(start, soft, true)));
  // a wide shot far to the side
  const wide = solveLob(start, { x: 3.5, y: sandY + 0.2, z: -2.4 }, 0.6);
  assert.equal(pick(start, wide), 'dive');
});

test('return selection gives a reachable point in time', () => {
  const PW = 1.1, sandY = -1.25;
  const start = { x: 0, y: 0, z: -0.05 };
  const v = solveLob(start, { x: 0.7, y: sandY + 0.6, z: -2.9 }, 1.0);
  const r = chooseReturn(start, v, { x: -0.5, z: -2.0 }, sandY, PW);
  assert.ok(r.t > 0 && r.t < 3);
  assert.ok(r.z <= -1.3 && r.z >= -4.1);
});

test('two-hand cradle: palms either side of the ball, not too fast', () => {
  const ball = { x: 0, y: 1, z: 0.6 };
  const L = { x: -0.15, y: 1, z: 0.6 }, R = { x: 0.15, y: 1, z: 0.6 };
  assert.ok(canCradle(L, R, ball, 0.3, 0.3));
  assert.ok(!canCradle(L, null, ball, 0.3, 0.3), 'needs both hands');
  assert.ok(!canCradle({ x: -0.4, y: 1, z: 0.6 }, { x: 0.4, y: 1, z: 0.6 }, ball, 0.3, 0.3), 'too wide');
  assert.ok(!canCradle(L, R, { x: 0, y: 1.4, z: 0.6 }, 0.3, 0.3), 'ball not between them');
  assert.ok(!canCradle(L, R, ball, 2.5, 0.3), 'a fast swipe is a bat');
});

test('segDist finds a fast palm sweeping through the ball', () => {
  const ball = { x: 0, y: 1, z: 0.5 };
  assert.ok(segDist({ x: -0.3, y: 1, z: 0.5 }, { x: 0.3, y: 1, z: 0.5 }, ball) < 1e-9);
  assert.ok(Math.abs(segDist({ x: -0.3, y: 1.3, z: 0.5 }, { x: 0.3, y: 1.3, z: 0.5 }, ball) - 0.3) < 1e-9);
});

test('air-drag assist slows only incoming balls near the player', () => {
  const eye = { x: 0, y: 0, z: 1.3 };
  assert.equal(slowFactor({ x: 0, y: 0, z: -1 }, eye, true), 1);
  assert.ok(slowFactor({ x: 0, y: 0, z: 0.7 }, eye, true) < 1);
  assert.equal(slowFactor({ x: 0, y: 0, z: 0.9 }, eye, true), 0.55);
  assert.equal(slowFactor({ x: 0, y: 0, z: 0.9 }, eye, false), 1);
});

test('palm velocity over the last ~45 ms and the two-hand throw', () => {
  const s = [];
  for (let i = 0; i < 8; i++) s.push({ t: i / 72, x: 0, y: 0.5 * i / 72, z: -1.5 * i / 72 });
  const v = palmVelocity(s, s.length, 7 / 72);
  assert.ok(Math.abs(v.z + 1.5) < 1e-6 && Math.abs(v.y - 0.5) < 1e-6);
  assert.ok(isThrow(v));
  assert.ok(!isThrow({ x: 0, y: 0.1, z: -0.3 }), 'holding still is not a throw');
  assert.ok(!isThrow({ x: 0, y: -0.2, z: 1.2 }), 'pulling the ball in is not a throw');
});

test('rally: every third pass lights a bulb and changes the stripes', () => {
  let r = { passes: 0, bulbs: 0, palette: 0 };
  const marks = [];
  for (let i = 0; i < 27; i++) { const s = rallyStep(r); marks.push(s.milestone); r = s; }
  assert.equal(marks.filter(Boolean).length, 9);
  assert.equal(r.bulbs, 8, 'eight bulbs at most');
  assert.equal(r.palette, 9);
});

// where a ball launched from p with v is after t seconds, bouncing on flat sand like catchPoint
function path(p, v, t, sandY, dt = 1 / 90) {
  let x = p.x, y = p.y, z = p.z, vx = v.x, vy = v.y, vz = v.z, b = 0;
  const n = Math.round(t / dt);
  for (let i = 1; i <= n; i++) {
    x += vx * dt; z += vz * dt; vy -= G * dt; y += vy * dt;
    if (y - sandY < 0.04 && z < 0 && b < 2 && vy < 0 && i < n) { b++; y = sandY + 0.04; vy = -vy * 0.42; vx *= 0.6; vz *= 0.6; }
  }
  return { x, y, z };
}

test('natural passes: every throw and hit crosses the window and comes down where the companion can catch it', () => {
  let n = 0;
  for (const [PW, PH] of WALLS) {
    const win = windowFor(PW, PH), sandY = -PH / 2 - 0.9;
    for (const p of [{ x: 0, y: 0.1, z: 0.9 }, { x: 0.4, y: -0.1, z: 0.6 }, { x: -0.5, y: 0.3, z: 1.3 }]) {
      for (const v of [{ x: 0, y: 0.5, z: -1.5 }, { x: 1.2, y: -1, z: -0.6 }, { x: -0.3, y: 2, z: -0.5 }, { x: 0, y: 0, z: -4 }, { x: 0.5, y: -0.8, z: -2.5 }, { x: -2, y: 0.2, z: 0.3 }]) {
        for (const bat of [false, true]) {
          const r = assistPass(p, v, win, sandY, PW, bat);
          const c = wallCrossing(p, r.v);
          assert.ok(c && inWindow(c, win), `crosses inside the window (${PW}x${PH})`);
          const end = path(p, r.v, r.T, sandY);
          assert.ok(Math.hypot(end.x - r.target.x, end.y - r.target.y, end.z - r.target.z) < 0.03, 'reaches the catch point');
          assert.ok(r.target.z <= -1.6 && r.target.z >= -4.3, 'in the companion zone');
          assert.ok(r.target.y - sandY > 0.03 && r.target.y - sandY < 1.2, 'at a catchable height');
          if (bat) assert.ok(['slap', 'kick', 'header'].includes(r.kind));
          n++;
        }
      }
    }
  }
  assert.equal(n, 144);
});

test('natural passes follow the child: aim, little lift, harder hits fly further', () => {
  const win = windowFor(1.6, 1), sandY = -1.4, p = { x: 0, y: 0.1, z: 0.9 };
  const left = assistPass(p, { x: -0.8, y: 0.3, z: -1.5 }, win, sandY, 1.6);
  const right = assistPass(p, { x: 0.8, y: 0.3, z: -1.5 }, win, sandY, 1.6);
  assert.ok(left.target.x < -0.2 && right.target.x > 0.2);
  const soft = assistPass(p, { x: 0, y: 0.2, z: -2 }, win, sandY, 1.6, true);
  const hard = assistPass(p, { x: 0, y: 0.2, z: -5 }, win, sandY, 1.6, true);
  assert.ok(hard.target.z < soft.target.z - 0.5, 'a harder hit is caught further back');
  // a flat hit stays flat: only the faintest lift
  const flat = assistPass(p, { x: 0, y: 0, z: -4 }, win, sandY, 1.6, true);
  assert.ok(flat.v.y < 0.6 && flat.v.y >= 0, `flat hit lift ${flat.v.y}`);
});

test('toss: lifting the held ball straight up is a toss, a push to the wall is not', () => {
  assert.ok(isToss({ x: 0, y: 1.6, z: -0.3 }));
  assert.ok(!isToss({ x: 0, y: 0.4, z: -0.2 }), 'too gentle');
  assert.ok(!isToss({ x: 0, y: 1.0, z: -2.0 }), 'mostly forward is a throw');
});

test('never a bounce catch: a short pass has no catch point, and a weak push is sped up instead', () => {
  const sandY = -1.4, p = { x: 0, y: -0.6, z: -0.05 };
  // lands near z -0.9, well short of the companion's zone
  assert.equal(catchPoint(p, { x: 0, y: -1.5, z: -3 }, sandY, 1.6), null);
  const win = windowFor(1.6, 1);
  const r = assistPass({ x: 0, y: -0.2, z: 0.8 }, { x: 0, y: -0.3, z: -1.0 }, win, sandY, 1.6);
  assert.ok(r.target.z <= -1.6 && r.target.y - sandY >= 0.14, 'caught in the air, in the zone');
});

test('release: lifting the ball is a toss even with some forward motion; a push is a throw', () => {
  assert.equal(releaseKind({ x: 0, y: 1.2, z: -0.9 }), 'toss');
  assert.equal(releaseKind({ x: 0, y: 0.9, z: -0.3 }), 'toss');
  assert.equal(releaseKind({ x: 0, y: 0.3, z: -1.6 }), 'throw');
  assert.equal(releaseKind({ x: 0, y: 0.1, z: 0.4 }), null, 'slow');
  assert.equal(releaseKind({ x: 0, y: -0.2, z: 1.2 }), null, 'pulling back');
});

test('round 9: a harder hit lands deeper in the cove', async () => {
  const { assistPass, windowFor } = await import('../src/games/beach-catch/logic.js');
  const PW = 1.6, PH = 1.0, sandY = -0.75, win = windowFor(PW, PH);
  const p = { x: 0, y: 0.1, z: 0.35 };
  const zs = [1.4, 2.4, 3.6, 5].map(sp => assistPass(p, { x: 0, y: sp * 0.15, z: -sp }, win, sandY, PW, true, 5.6).target.z);
  for (let i = 1; i < zs.length; i++) assert.ok(zs[i] <= zs[i - 1] + 0.1, `hit ${i} landed nearer: ${zs}`);
  assert.ok(zs[3] < zs[0] - 1.5, `a hard hit must go well past a soft one: ${zs}`);
});
