// Unit tests for Sand Carve (studio pass, Kas 2026-12-08): the sand grid and carve mask, the 20
// hand-made levels and endless ones (Deep Dig: two stages, a corked funnel and a pan), bouncy
// mushroom springs and air-draft fans, the treasure basin on the floor, marble rain, gems and
// where everything sits on the wall (no frame: sand set into a rock face, cavern behind).
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  LEVELS, PALETTES, DORMANT_COLOR, GEM_TYPES, ROCK_MIN_SLOPE, MIN_BOARD_ASPECT,
  getLevel, digPath,
} from '../src/games/sandcarve/levels.js';
import {
  SandField, GRID_W, GRID_H, CELL_AIR, CELL_SAND, CELL_ROCK,
  MARBLE_R_U, CARVE_R_U,
} from '../src/games/sandcarve/sand-field.js';
import {
  MarbleSim, RAIN_PAUSE, PAN_TIME, BASIN_MAX, MARBLE_R_MAX,
} from '../src/games/sandcarve/physics.js';
import {
  computeBoardLayout, slotPositions, crownPosition, gemHome, CROWN_W, CROWN_H,
  REACH_ABOVE_EYE, REACH_BELOW_EYE, SAND_Z, ROCK_Z, GEM_HOME_Z, WINDOW_Z, SOCKET_HALF,
} from '../src/games/sandcarve/layout.js';

const byId = id => LEVELS.find(l => l.id === id);
const STEP = 1 / 60;

// Play a whole level the way the game does: dig stage 1's stored path; on a Deep Dig, once the
// funnel is full the plug pops (0.5 s), stage 2 goes into the lower half of the mask and the
// view pans down; then dig stage 2's path. Returns what happened.
function playLevel(lvl, W, H, { basin = true, maxT = 40, cb = {} } = {}) {
  const field = new SandField({ margins: { boardW: W, boardH: H } });
  let done = false, full = false, panEnd = false;
  const sim = new MarbleSim(field, {
    ...cb,
    onLevelComplete: () => { done = true; cb.onLevelComplete?.(); },
    onFunnelFull: () => { full = true; cb.onFunnelFull?.(); },
    onPanEnd: () => { panEnd = true; cb.onPanEnd?.(); },
  });
  sim.setLayout({ boardW: W, boardH: H, boardCenterY: 0, floorY: -1.2 });
  if (basin) sim.setBasin(0, 0.6);
  const pal = PALETTES[lvl.palette];
  const dig = st => { for (const path of st.paths) digPath(field, path, CARVE_R_U); };
  field.loadLevel(lvl.stages[0], pal, sim.marbleRU, { levelId: lvl.id });
  sim.loadLevel(lvl);
  dig(lvl.stages[0]);
  let stageIdx = 0, plugT = -1, panned = false;
  let t = 0;
  for (let i = 0; i < 60 * maxT && !done; i++) {
    sim.step(STEP); t += STEP;
    if (full && plugT < 0) plugT = 0;
    if (plugT >= 0 && stageIdx === 0) {
      plugT += STEP;
      if (plugT > 0.5) {
        stageIdx = 1;
        sim.freeAllGems();
        field.loadLevel(lvl.stages[1], pal, sim.marbleRU, { levelId: lvl.id, stageIndex: 1, fresh: false });
        sim.startPan(lvl.stages[1]);
      }
    }
    if (panEnd) { panEnd = false; panned = true; dig(lvl.stages[1]); }
    if (sim.isStuck) return { ok: false, why: 'stuck', stageIdx, sim, t };
  }
  return { ok: done, stageIdx, panned, sim, field, t };
}

// ---------------------------------------------------------------- levels

test('20 hand-made levels: 1-5 one stage, 6-20 Deep Dig (funnel then chute), easy quotas, brush >= 1.9x marble', () => {
  assert.equal(LEVELS.length, 20);
  assert.ok(CARVE_R_U >= MARBLE_R_U * 1.9, 'brush radius must be >= 1.9x marble radius');
  for (const lvl of LEVELS) {
    assert.ok(PALETTES[lvl.palette], `level ${lvl.id} has a palette`);
    const deep = lvl.id >= 6;
    assert.equal(lvl.stages.length, deep ? 2 : 1, `level ${lvl.id} stages`);
    assert.equal(lvl.deep, deep);
    if (deep) {
      assert.equal(lvl.stages[0].exit, 'funnel');
      assert.ok(lvl.stages[1].entry, 'second stage has an entry');
      assert.equal(lvl.stages[1].spawns.length, 0, 'second stage gets its marbles from the funnel');
    }
    const last = lvl.stages[lvl.stages.length - 1];
    assert.equal(last.exit, 'chute');
    for (const st of lvl.stages) {
      const supply = st.spawns.reduce((a, s) => a + s.count, 0) + st.pockets.reduce((a, p) => a + p.count, 0);
      if (st.spawns.length) assert.ok(st.quota < supply, `level ${lvl.id}: quota ${st.quota} under ${supply} marbles`);
      assert.ok(st.quota >= 4);
      assert.ok(st.paths.length >= 1, 'stage stores a solution path');
    }
  }
});

test('only two toys (springs and fans), ledges always slope, and the toys arrive one at a time', () => {
  for (let i = 0; i < 60; i++) {
    const lvl = getLevel(i);
    for (const st of lvl.stages) {
      for (const k of Object.keys(st)) assert.ok(!['gates', 'paints', 'bumpers', 'voids', 'pinwheels', 'trapdoors'].includes(k), `level ${lvl.id} has no ${k}`);
      for (const r of st.rocks) {
        const s = Math.abs((r.v1 - r.v0) / (r.u1 - r.u0)) * MIN_BOARD_ASPECT;
        assert.ok(s >= ROCK_MIN_SLOPE - 1e-9, `level ${lvl.id} ledge slope ${s.toFixed(3)}`);
        assert.ok(['stone', 'timber'].includes(r.kind));
      }
    }
  }
  const firstWith = key => LEVELS.find(l => l.stages.some(s => s[key].length)).id;
  assert.ok(firstWith('springs') >= 6 && firstWith('fans') > firstWith('springs'), 'springs come before fans, both after Deep Dig arrives');
});

test('marbles and pockets are smaller than before (about -22%), the brush stays generous', () => {
  assert.ok(MARBLE_R_MAX <= 0.0178, `max marble radius ${MARBLE_R_MAX}`);
  const sim = new MarbleSim(new SandField({ margins: { boardW: 1.2, boardH: 0.6 } }), {});
  sim.setLayout({ boardW: 1.2, boardH: 0.6, boardCenterY: 0, floorY: -1.2 });
  assert.ok(sim.marbleR <= MARBLE_R_MAX + 1e-9);
  assert.ok(CARVE_R_U * 1.2 >= 0.04, 'brush at least 4 cm on a 1.2 m board');
});

// Every hand-made level can be finished by digging its stored paths, on a wide short board, a
// big wall, a landscape board and the old portrait board.
const SIZES = [[0.8, 0.4], [1.3, 0.85], [1.2, 0.6], [0.65, 0.8125]];
for (const lvl of LEVELS) {
  test(`Level ${lvl.id} (${lvl.stages.map(s => s.kind).join(' + ')}) can be finished on every board`, () => {
    for (const [W, H] of SIZES) {
      const r = playLevel(lvl, W, H);
      assert.equal(r.ok, true, `level ${lvl.id} on ${W} x ${H} m: ${r.why ?? ''} stage ${r.stageIdx + 1}, ${r.sim.collected}/${r.sim.quota}`);
      if (lvl.deep) assert.equal(r.panned, true, 'the view panned to stage 2');
    }
  });
}

test('endless levels (21+) are deterministic two-stage Deep Digs that can be finished', () => {
  assert.equal(getLevel(0).id, 1);
  assert.equal(getLevel(19).id, 20);
  for (let idx = 20; idx < 40; idx++) {
    const a = getLevel(idx), b = getLevel(idx);
    assert.deepEqual(a, b, `endless level ${idx + 1} is the same every time`);
    assert.equal(a.id, idx + 1);
    assert.equal(a.endless, true);
    assert.equal(a.stages.length, 2);
    assert.notEqual(a.stages[0].kind, a.stages[1].kind, 'never the same piece twice in a row');
    assert.notEqual(a.palette, getLevel(idx - 1).palette, 'palettes rotate');
  }
  for (let idx = 20; idx < 30; idx++) {
    const r = playLevel(getLevel(idx), 1.2, 0.6);
    assert.equal(r.ok, true, `endless level ${idx + 1}: ${r.why ?? ''} stage ${r.stageIdx + 1}`);
  }
});

// ---------------------------------------------------------------- Deep Dig

test('Deep Dig: the funnel fills, the plug phase starts, the pan drops the funnel marbles into stage 2', () => {
  const lvl = byId(6);
  const W = 1.2, H = 0.6;
  const field = new SandField({ margins: { boardW: W, boardH: H } });
  let full = 0, funnelled = 0, panEnd = 0;
  const sim = new MarbleSim(field, { onFunnelFull: () => full++, onFunnel: () => funnelled++, onPanEnd: () => panEnd++ });
  sim.setLayout({ boardW: W, boardH: H, boardCenterY: 0, floorY: -1.2 });
  field.loadLevel(lvl.stages[0], PALETTES[lvl.palette], sim.marbleRU, { levelId: lvl.id });
  sim.loadLevel(lvl);
  for (const p of lvl.stages[0].paths) digPath(field, p, CARVE_R_U);
  for (let i = 0; i < 60 * 20 && !full; i++) sim.step(STEP);
  assert.equal(full, 1, 'funnel full once');
  assert.equal(sim.phase, 'plug');
  assert.ok(funnelled >= lvl.stages[0].quota);
  for (let i = 0; i < 30; i++) sim.step(STEP);
  const inFunnel = sim.marbles.filter(m => m.active && (m.mode === 'held' || m.mode === 'funnel')).length;
  assert.ok(inFunnel >= lvl.stages[0].quota, `${inFunnel} marbles wait in the funnel`);

  field.loadLevel(lvl.stages[1], PALETTES[lvl.palette], sim.marbleRU, { levelId: lvl.id, stageIndex: 1, fresh: false });
  const dropped = sim.startPan(lvl.stages[1]);
  assert.ok(dropped >= inFunnel);
  assert.equal(sim.panning, true);
  assert.equal(sim.quota, lvl.stages[1].quota);
  assert.equal(sim.collected, 0);
  // halfway through the pan, the new stage's marbles are still coming up from below the sand
  for (let i = 0; i < Math.round(PAN_TIME * 30); i++) sim.step(STEP);
  assert.ok(sim.panE > 0.2 && sim.panE < 0.8, `pan eases (${sim.panE.toFixed(2)})`);
  for (let i = 0; i < Math.round(PAN_TIME * 60); i++) sim.step(STEP);
  assert.equal(panEnd, 1);
  assert.equal(sim.panning, false);
  const entry = lvl.stages[1].entry;
  const atEntry = sim.marbles.filter(m => m.active && m.mode === 'wall' && Math.abs(m.u - entry.u) < 0.12 && m.v < 0.3);
  assert.ok(atEntry.length >= dropped * 0.8, `marbles wait at stage 2's entry (${atEntry.length}/${dropped})`);
  // the first stage's carving stays in the upper half of the mask
  assert.equal(field.stage, 1);
});

test('Deep Dig: stage 1 gems still buried are shaken loose before the pan', () => {
  const lvl = byId(7);
  const field = new SandField();
  const found = [];
  const sim = new MarbleSim(field, { onGemFound: g => found.push(g.i) });
  sim.setLayout({ boardW: 1.2, boardH: 0.6, boardCenterY: 0, floorY: -1.2 });
  field.loadLevel(lvl.stages[0], PALETTES[lvl.palette], sim.marbleRU, { levelId: lvl.id });
  sim.loadLevel(lvl);
  sim.step(STEP);
  assert.equal(found.length, 0);
  sim.freeAllGems();
  assert.deepEqual(found, lvl.stages[0].gems.map(g => g.index));
});

// ---------------------------------------------------------------- toys

test('bouncy mushroom springs boing marbles and air-draft fans push them', () => {
  const springLvl = LEVELS.find(l => l.stages[0].springs.length);
  const fanLvl = LEVELS.find(l => l.stages[0].fans.length);
  let springs = 0, fans = 0;
  playLevel(springLvl, 1.2, 0.6, { cb: { onSpring: () => springs++ } });
  playLevel(fanLvl, 1.2, 0.6, { cb: { onFan: () => fans++ } });
  assert.ok(springs > 0, `level ${springLvl.id}: marbles bounce off the mushroom`);
  assert.ok(fans > 0, `level ${fanLvl.id}: the fan pushes marbles`);
});

test('sleeping grey marbles wake into colour when a rolling marble touches them', () => {
  const lvl = LEVELS.find(l => l.stages.some(s => s.pockets.length));
  const st = lvl.stages.findIndex(s => s.pockets.length);
  let woke = 0;
  const r = playLevel(lvl, 1.2, 0.6, { cb: { onWake: () => woke++ } });
  assert.equal(r.ok, true);
  const n = lvl.stages[st].pockets.reduce((a, p) => a + p.count, 0);
  assert.ok(woke >= Math.min(3, n), `level ${lvl.id}: ${woke} sleeping marbles woke`);
  assert.ok(DORMANT_COLOR > 0);
});

// ---------------------------------------------------------------- treasure basin

test('marbles out of the chute settle in the treasure basin, a hand splashes them, the full crown launches them', () => {
  const lvl = byId(1);
  let clinks = 0, splashes = 0, rained = 0;
  const r = playLevel(lvl, 1.2, 0.6, { cb: { onBasinLand: () => clinks++, onSplash: () => splashes++, onRainMarble: () => rained++ } });
  assert.equal(r.ok, true);
  const sim = r.sim;
  for (let i = 0; i < 240; i++) sim.step(STEP);
  const inBasin = sim.marbles.filter(m => m.active && m.mode === 'basin');
  assert.ok(inBasin.length >= lvl.quota, `${inBasin.length} marbles in the basin`);
  assert.equal(sim.basinCount, inBasin.length);
  assert.ok(clinks >= inBasin.length);
  const b = sim.basin;
  for (const m of inBasin) assert.ok(Math.hypot(m.x - b.x, m.z - b.z) < b.r, 'inside the tub');
  // a quick hand through the basin splashes marbles up
  const m0 = inBasin[0];
  sim.step(STEP, [{ x: m0.x, y: m0.y + 0.03, z: m0.z, vx: 0.5, vy: 0.4, vz: 0.6, speed: 1.2 }]);
  assert.ok(splashes >= 1);
  // the full crown launches every basin marble up as rain
  const before = sim.basinCount;
  const n = sim.launchBasin();
  assert.ok(n >= before);
  assert.equal(sim.basinCount, 0);
  assert.ok(rained >= n);
  assert.ok(BASIN_MAX >= 40);
});

test('marble rain pours marbles into the room, they can be batted mid-air, and the level waits for it', () => {
  const sand = new SandField();
  let rained = 0, batted = 0, completed = 0, rainCounted = 0;
  const sim = new MarbleSim(sand, { onCollect: m => { if (m.rain) rainCounted++; }, onRainMarble: () => rained++, onHandBat: () => batted++, onLevelComplete: () => completed++ });
  sim.setLayout({ boardW: 1.0, boardH: 0.8, boardCenterY: 0, floorY: -1.2 });
  sim.loadLevel(byId(1));
  sim.phase = 'grace'; sim.phaseT = 0;
  sim.startRain(40);
  for (let i = 0; i < 180; i++) sim.step(STEP);
  assert.equal(rained, 40);
  const out = sim.marbles.filter(m => m.active && m.rain);
  assert.ok(out.length >= 30, `rain marbles out: ${out.length}`);
  assert.ok(out.every(m => m.z > 0.03), 'all in front of the wall');
  assert.equal(rainCounted, 0, 'rain does not count');
  sim.startRain(1);
  sim.step(STEP);
  const m = sim.marbles.find(k => k.active && k.rain && k.mode === 'air');
  assert.ok(m);
  sim.step(STEP, [{ x: m.x, y: m.y, z: m.z + 0.05, vx: 0, vy: 0, vz: -1, speed: 1 }]);
  assert.ok(batted >= 1);
  assert.equal(completed, 0, 'still celebrating after 3 s');
  for (let i = 0; i < Math.ceil(RAIN_PAUSE * 60); i++) sim.step(STEP);
  assert.equal(completed, 1);
});

// ---------------------------------------------------------------- gems

test('gems: one buried per stage, clear of the path, four kinds that differ in a level, dug free = found', () => {
  const ids = GEM_TYPES.map(t => t.id);
  const used = new Set();
  for (let i = 0; i < 40; i++) {
    const lvl = getLevel(i);
    assert.equal(lvl.gems.length, lvl.stages.length, `level ${lvl.id}: one gem per stage`);
    assert.equal(new Set(lvl.gems.map(g => g.type)).size, lvl.gems.length, `level ${lvl.id} repeats a kind`);
    for (const g of lvl.gems) {
      assert.ok(ids.includes(g.type));
      assert.equal(g.color, GEM_TYPES.find(t => t.id === g.type).color);
      used.add(g.type);
    }
    lvl.stages.forEach((st, si) => {
      const field = new SandField();
      const found = [];
      const sim = new MarbleSim(field, { onGemFound: g => found.push(g.i) });
      sim.setLayout({ boardW: 1.2, boardH: 0.6, boardCenterY: 0, floorY: -1.2 });
      field.loadLevel(st, PALETTES[lvl.palette], sim.marbleRU, { levelId: lvl.id });
      sim.loadLevel(st);
      for (const p of st.paths) digPath(field, p, CARVE_R_U);
      sim.step(STEP);
      assert.equal(found.length, 0, `level ${lvl.id} stage ${si + 1}: digging the path leaves the gem buried`);
      for (const g of st.gems) field.carveCapsule(g.u, g.v, g.u, g.v, CARVE_R_U);
      sim.step(STEP);
      assert.equal(found.length, st.gems.length, `level ${lvl.id} stage ${si + 1}: the gem can be dug free`);
    });
  }
  assert.equal(used.size, 4, 'all four kinds appear');
});

// ---------------------------------------------------------------- the wall

test('the sand sits on the wall itself, inside the player\'s reach, with rock left beside it for the sockets', () => {
  const wallCY = 1.0, floorY = -wallCY;
  const fit = (eye, PW = 1.6, PH = 1.2) => {
    const L = computeBoardLayout(PW, PH, floorY, eye - wallCY);
    const bottom = L.sandBot + wallCY;
    return { ...L, bottom, top: L.sandTop + wallCY };
  };
  const adult = fit(1.6);
  assert.ok(adult.bottom >= 1.6 - REACH_BELOW_EYE - 1e-6, `adult: sand starts at ${adult.bottom.toFixed(2)} m`);
  assert.ok(adult.top <= 1.6 + REACH_ABOVE_EYE + 1e-6);
  assert.ok(adult.boardW >= 1.15, `adult: wide wall still used (${adult.boardW.toFixed(2)} m)`);
  const child = fit(1.1);
  assert.ok(child.bottom >= 1.1 - REACH_BELOW_EYE - 1e-6 && child.top <= 1.1 + REACH_ABOVE_EYE + 1e-6);
  assert.ok(child.bottom < adult.bottom, 'sand sits lower for a shorter player');
  for (const [PW, PH, eye] of [[1.6, 1.2, 0.5], [1.1, 0.66, 0.24], [0.9, 1.0, null], [2.4, 1.4, 0.3], [1.2, 0.6, 0.1]]) {
    const L = computeBoardLayout(PW, PH, -1.3, eye);
    assert.equal(L.frame, undefined, 'no frame');
    assert.ok(L.boardW / 2 <= PW / 2 + 1e-9 && L.sandTop <= PH / 2 + 1e-9 && L.sandBot >= -PH / 2 - 1e-9, `sand inside the ${PW}x${PH} wall`);
    const a = L.boardH / L.boardW;
    assert.ok(a >= MIN_BOARD_ASPECT - 1e-9 && a <= 1.35 + 1e-9, `aspect ${a.toFixed(2)}`);
    assert.ok(Math.abs(L.sandTop - L.sandBot - L.boardH) < 1e-9);
  }
  assert.ok(SAND_Z > WINDOW_Z && ROCK_Z < WINDOW_Z && GEM_HOME_Z < ROCK_Z + 0.02, 'sand on the wall, rock and gems behind the glass');
});

test('gem sockets are carved into the rock beside the sand (right, then left), inside the wall, never over the sand', () => {
  for (const [PW, PH] of [[1.6, 1.2], [1.2, 1.0], [1.1, 0.66], [0.9, 1.0], [2.4, 1.4], [0.5, 0.9]]) {
    const L = computeBoardLayout(PW, PH, -1.0, 0.3);
    for (const n of [1, 2]) {
      const ps = slotPositions(L, PW, n);
      assert.equal(ps.length, n);
      if (n === 2 && L.sideW >= SOCKET_HALF * 2 + 0.01) assert.ok(ps[0].x > 0 && ps[1].x < 0, 'right first, then left');
      for (const p of ps) {
        assert.ok(Math.abs(p.x) + SOCKET_HALF <= PW / 2 + 1e-6, `socket inside the wall (${PW} m wide, x ${p.x.toFixed(3)})`);
        const besideSand = Math.abs(p.x) - SOCKET_HALF >= L.boardW / 2 - 1e-6;
        const aboveSand = p.y - SOCKET_HALF >= L.sandTop - 1e-6;
        assert.ok(besideSand || aboveSand, `socket never covers the sand (${PW}x${PH})`);
      }
    }
  }
  assert.deepEqual(slotPositions(computeBoardLayout(1.6, 1.2, -1, 0.6), 1.6, 0), []);
});

test('a freed gem floats in the cavern behind where it was dug, inside the sand opening, apart from the others', () => {
  const L = computeBoardLayout(1.6, 1.2, -1.0, 0.3);
  const a = gemHome(L, 0.1, L.sandTop - 0.1);
  assert.equal(a.z, GEM_HOME_Z);
  assert.ok(a.z < WINDOW_Z, 'behind the glass');
  assert.ok(Math.abs(a.x - 0.1) < 1e-9);
  const edge = gemHome(L, 5, 5);
  assert.ok(Math.abs(edge.x) < L.boardW / 2 && edge.y < L.sandTop && edge.y > L.sandBot, 'kept inside the sand opening');
  const b = gemHome(L, 0.1, L.sandTop - 0.1, [a]);
  assert.ok(Math.hypot(b.x - a.x, b.y - a.y) >= 0.07, 'two gems never overlap');
});

test('the crown sits on the rock above the sand when there is room, else on its top edge', () => {
  for (const [PW, PH, eye] of [[1.2, 1.6, 0.2], [1.6, 0.9, 0.1], [0.7, 0.8, null], [2.0, 2.2, 0.0], [1.6, 0.75, 0.3], [1.0, 0.7, 0.3]]) {
    const L = computeBoardLayout(PW, PH, -1.3, eye);
    const c = crownPosition(L, PW, PH);
    assert.ok(Math.abs(c.x) + (CROWN_W * c.scale) / 2 <= PW / 2 + 1e-9, 'inside the wall sideways');
    assert.ok(c.y + (CROWN_H * c.scale) / 2 <= PH / 2 + 1e-9, `inside the wall at the top (${PW}x${PH})`);
    if (c.above) assert.ok(c.y - (CROWN_H * c.scale) / 2 >= L.sandTop - 1e-9, 'above the sand');
    else assert.ok(c.y < L.sandTop);
  }
});

// ---------------------------------------------------------------- sand and physics basics

test('SandField grid carves continuous capsules, never digs ledges, and only dirty-flags when carved', () => {
  const field = new SandField();
  assert.equal(field.grid.length, GRID_W * GRID_H);
  const st = byId(3).stages[0];
  field.loadLevel(st, PALETTES[0]);
  assert.equal(field.flushTexture(), true);
  assert.equal(field.flushTexture(), false);
  const res = field.carveCapsule(0.25, 0.16, 0.72, 0.30, CARVE_R_U);
  assert.ok(res.carvedCells > 200);
  assert.equal(field.flushTexture(), true);
  assert.equal(field.flushTexture(), false);
  for (let i = 1; i <= 9; i++) {
    const t = i / 10, u = 0.25 + 0.47 * t, v = 0.16 + 0.14 * t;
    assert.notEqual(field.cellAtUV(u, v), CELL_SAND, `no stray sand at t=${t}`);
  }
  const r = st.rocks[0];
  const mu = (r.u0 + r.u1) / 2, mv = (r.v0 + r.v1) / 2;
  const hit = field.carveCapsule(mu, mv, mu, mv, CARVE_R_U);
  assert.equal(hit.hitRock, true);
  assert.equal(field.cellAtUV(mu, mv), CELL_ROCK);
});

test('carve mask: one byte per texel, two stages tall, small dirty-rectangle uploads, ledges never carved in the look', () => {
  class FakeTex { constructor(data, w, h) { this.image = { data, width: w, height: h }; } dispose() {} }
  const textures = { DataTexture: FakeTex, RedFormat: 'red', UnsignedByteType: 'u8', LinearFilter: 'lin' };
  const copies = [];
  const renderer = { copyTextureToTexture: (src, dst, region, pos) => copies.push({ src, dst, w: region.max.x - region.min.x, h: region.max.y - region.min.y, x: pos.x, y: pos.y }) };
  const field = new SandField({ margins: { boardW: 1.40, boardH: 0.75 }, textures });
  assert.ok(field.maskW <= 768 && field.maskW % 4 === 0, `mask width ${field.maskW}`);
  assert.equal(field.mask.length, field.maskW * field.maskH, 'single channel');
  assert.equal(field.stages, 2);
  const st = byId(3).stages[0];
  field.loadLevel(st, PALETTES[0]);
  assert.equal(field.flushTexture(renderer), true);
  assert.equal(copies.length, 0, 'a new level uploads the whole mask');
  assert.equal(field.flushTexture(renderer), false);
  field.carveCapsule(0.30, 0.20, 0.36, 0.22, CARVE_R_U * 0.72);
  assert.equal(field.flushTexture(renderer), true);
  assert.equal(copies.length, 1);
  const c = copies[0];
  assert.notEqual(c.src, c.dst);
  assert.ok(c.w * c.h < field.maskW * field.maskH * 0.05, `dirty rect ${c.w}x${c.h}`);
  assert.ok(field.maskAt(0.33, 0.21) < 0.05, 'carved in the look');
  assert.ok(field.maskAt(0.10, 0.80) > 0.99, 'untouched sand stays full');
  const r = st.rocks[0];
  const mu = (r.u0 + r.u1) / 2, mv = (r.v0 + r.v1) / 2;
  field.carveCapsule(mu, mv, mu + 0.02, mv, CARVE_R_U);
  assert.ok(field.maskAt(mu, mv) > 0.99, 'ledge not carved in the mask');
  const top = field.sampleColorUV(0.5, 0.12), bot = field.sampleColorUV(0.5, 0.55);
  assert.ok(top >= 0 && top <= 0xffffff);
  assert.notEqual(top, bot);
});

test('SandField.carveCurve carves smooth continuous curved channels without gaps', () => {
  const field = new SandField();
  field.loadLevel(byId(1).stages[0], PALETTES[0]);
  const res = field.carveCurve(0.25, 0.22, 0.72, 0.42, 0.35, 0.72, CARVE_R_U);
  assert.ok(res.carvedCells > 350);
  for (let i = 1; i <= 9; i++) {
    const t = i / 10, o = 1 - t;
    const u = o * o * 0.25 + 2 * o * t * 0.72 + t * t * 0.35;
    const v = o * o * 0.22 + 2 * o * t * 0.42 + t * t * 0.72;
    assert.equal(field.cellAtUV(u, v), CELL_AIR, `open at t=${t}`);
  }
});

test('marbles roll with 3D spin, squash on impacts, bounce on scanned furniture and get batted by hands', () => {
  const field = new SandField({ margins: { boardW: 1.1, boardH: 0.6 } });
  let surface = null, bats = 0;
  const sim = new MarbleSim(field, { onFloorBounce: (_m, _i, s) => { surface = s; }, onHandBat: () => bats++ });
  sim.setLayout({ boardW: 1.1, boardH: 0.6, boardCenterY: 0, floorY: -1.35 });
  const lvl = byId(2);
  field.loadLevel(lvl.stages[0], PALETTES[0], sim.marbleRU);
  sim.loadLevel(lvl);
  for (const p of lvl.stages[0].paths) digPath(field, p, CARVE_R_U);
  for (let i = 0; i < 60; i++) sim.step(STEP);
  assert.ok(sim.marbles.some(m => m.active && (Math.abs(m.rotZ) > 0.2 || Math.abs(m.rotX) > 0.2)), 'rolling marbles spin');

  sim.setFurniture([{ minX: -0.6, maxX: 0.6, minY: -1.35, maxY: -0.65, minZ: 0.1, maxZ: 1.2 }]);
  const m = sim.marbles.find(k => !k.active);
  Object.assign(m, { active: true, mode: 'floor', floorAge: 0, x: 0, y: -0.35, z: 0.5, vx: 0.35, vy: -1.2, vz: 0.25, squash: 0, scale: 1, rain: false, golden: false, hops: 0, restT: 0 });
  let squashed = false, bounced = false;
  for (let i = 0; i < 45; i++) {
    sim.step(STEP);
    if (m.squash > 0.15) squashed = true;
    if (m.y >= -0.65 && m.vy > 0.1) bounced = true;
  }
  assert.ok(squashed && bounced);
  assert.equal(surface, 'table');
  assert.equal(m.shadowY, -0.65, 'shadow on the table top');
  const vx = m.vx;
  sim.batNearHands([{ x: m.x - 0.04, y: m.y, z: m.z, vx: 1.4, vy: 0.4, vz: 0.5, speed: 1.5 }]);
  assert.ok(m.vx > vx + 0.3 && bats === 1, 'a hand bats a rolling marble');
});

test('a level that can no longer be finished is flagged stuck, and reloading clears it', () => {
  const lvl = byId(3);
  const field = new SandField();
  const sim = new MarbleSim(field);
  sim.setLayout({ boardW: 1.2, boardH: 0.6, boardCenterY: 0, floorY: -1.2 });
  field.loadLevel(lvl.stages[0], PALETTES[0], sim.marbleRU);
  sim.loadLevel(lvl);
  for (let i = 0; i < 30; i++) sim.step(STEP);
  assert.equal(sim.isStuck, false);
  let removed = 0;
  for (const m of sim.marbles) if (m.active && removed < 6) { m.active = false; removed++; }
  for (let i = 0; i < 20; i++) sim.step(STEP);
  assert.equal(sim.isStuck, true);
  sim.loadLevel(lvl);
  assert.equal(sim.isStuck, false);
});
