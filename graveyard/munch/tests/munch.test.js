import test from 'node:test';
import assert from 'node:assert/strict';
import { Group } from 'three';
import game from '../src/games/munch/game.js';
import { roomBounds, fitTown, scanRoom, toRoom, stillFits } from '../src/games/munch/room.js';
import { makeTown } from '../src/games/munch/town.js';
import { steering } from '../src/games/munch/steering.js';
import { advance } from '../src/games/munch/simulation.js';
import { disposeGame } from '../src/games/kit.js';

const head = { x: 0, z: 1.45 },
  dt = 1 / 72;
const large = { scanned: true, x0: -2.6, x1: 2.6, z0: 0.15, z1: 3.9 };
const crowded = {
  ...large,
  blocks: [
    { x0: -2.6, x1: -0.62, z0: 0.3, z1: 3.69, label: 'couch' },
    { x0: 0.4, x1: 1.7, z0: 0.27, z1: 2.22, label: 'table' },
    { x0: 1, x1: 2.3, z0: 2.48, z1: 3.79, label: 'chair' },
  ],
};
const cases = {
  missing: {},
  wide: large,
  compact: { x0: -0.7, x1: 0.7, z0: 0.21, z1: 1.36 },
  narrow: { x0: -0.5, x1: 0.5, z0: 0.21, z1: 3.36 },
  crowded,
  around: { ...large, mode: 'around', width: 1.85, z0: -2.42 },
  front: { ...large, mode: 'front', width: 0.8, z0: -3.1 },
  angled: {
    ...large,
    floor: [
      { x: -2, z: 1.9 },
      { x: 0, z: 0 },
      { x: 2, z: 1.9 },
      { x: 0, z: 3.8 },
    ],
  },
};
function start(bounds = large, seed = 1) {
  const r = roomBounds(bounds),
    f = fitTown(r, head);
  assert.ok(f);
  return makeTown(f, r, head, seed);
}
function run(g, t, emit) {
  for (let i = 0; i < Math.ceil(t / dt); i++) advance(g, dt, emit);
}
function aim(g, a, r = g.pit.r) {
  Object.assign(g.pit, { x: a.x, z: a.z, r, target: r, aiming: true });
}
const find = (g, k) => g.items.find((a) => a.kind === k);
for (const [name, s] of Object.entries(cases))
  test('clear floor, routes and opening in ' + name, () => {
    const r = roomBounds(s);
    for (let seed = 1; seed <= 4; seed++) {
      const g = start(s, seed),
        f = g.frame;
      assert.ok(stillFits(f, r));
      for (const a of g.items) {
        const { x, z } = toRoom(f, a.x, a.z, {});
        assert.ok(r.clear(x, z, a.fit * f.scale), a.kind + ' outside ' + name);
        if (s.mode === 'front') assert.ok(z > 0);
      }
      for (const route of [g.rail, g.road])
        for (let d = 0; d < route.length; d += 0.017) {
          const p = route.at(d),
            q = toRoom(f, p.x, p.z, {});
          assert.ok(r.clear(q.x, q.z, 0.122 * f.scale), 'curve clearance');
        }
      assert.ok(
        g.items.some(
          (a) =>
            a.kind === 'marble' &&
            a.fit < g.pit.min &&
            Math.hypot(a.x - g.pit.x, a.z - g.pit.z) < g.pit.min + 0.03,
        ),
      );
      run(g, 1.4);
      assert.equal(g.count, 0);
    }
  });
test('invalid/blocked floor waits instead of dropping constraints, seeded layout is reproducible', () => {
  for (const s of [{ x0: NaN }, { z0: 4, z1: 0.1 }, { blocks: [{ x0: -8, x1: 8, z0: -8, z1: 8 }] }])
    assert.equal(fitTown(roomBounds(s), head), null);
  const loc = (g) => g.items.map((a) => [a.kind, a.x, a.z]);
  assert.deepEqual(loc(start()), loc(start()));
  assert.notDeepEqual(loc(start()), loc(start(large, 2)));
});
test('rotated stage maps floor polygons and bounded mesh corners to the same space', () => {
  const wall = new Group();
  wall.position.set(3, 1.38, 1);
  wall.rotation.y = Math.PI / 3;
  wall.updateMatrixWorld();
  const floor = new Group(),
    table = new Group();
  wall.add(floor, table);
  floor.position.y = -1.32;
  table.position.set(0.75, -1, 1.5);
  const data = {
    _plane: {
      polygon: [
        { x: -2, z: 0 },
        { x: 2, z: 0 },
        { x: 2, z: 3 },
        { x: -2, z: 3 },
      ],
      semanticLabel: 'floor',
    },
    min: [-0.36, 0, -0.25],
    max: [0.36, 0.5, 0.25],
    isBounded3D: true,
    semanticLabel: 'desk',
  };
  const entities = (object3D) => ({ entities: [{ object3D, getValue: (_, k) => data[k] }] });
  const world = {
    getSystem: () => ({ queries: { planeEntities: entities(floor), meshEntities: entities(table) } }),
  };
  const scan = scanRoom(world, wall.matrixWorld.clone().invert(), large);
  assert.ok(Math.abs(scan.floorY + 1.32) < 1e-6);
  assert.equal(roomBounds(scan).clear(0.75, 1.5, 0.03), false);
  assert.ok(Math.abs(scan.blocks[0].x0 - 0.39) < 1e-6);
});

function hand(id, x, z) {
  return { id, hand: id === 'left', x: 0, y: -0.35, z: 1.35, dir: { x, y: -1, z: z - 1.35 } };
}
test('ray reaches the far floor, retains ownership and settles before moving after loss', () => {
  const g = start(),
    p = g.pit,
    move = steering(roomBounds(large), g.frame);
  const left = hand('left', -2, 3.25),
    right = hand('right', 2, 1.44);
  const drive = (hs, n) => {
    let active;
    for (let i = 0; i < n; i++) active = move(dt, hs, -1.35, p);
    return active;
  };
  assert.equal(drive([left], 90), left);
  assert.ok(toRoom(g.frame, p.x, p.z, {}).x < -1.94);
  assert.equal(drive([right, left], 10), left);
  const x = p.x;
  for (const hs of [[], [{ ...left, dir: { x: 1, y: -1e-8, z: 2 } }], [{ ...left, x: NaN }]])
    assert.equal(drive(hs, 12), null);
  assert.equal(drive([right], 4), null);
  assert.equal(p.x, x);
  assert.equal(drive([right], 120), right);
  assert.ok(toRoom(g.frame, p.x, p.z, {}).x > 1.93);
  assert.equal(drive([left], 5), null);
  assert.equal(drive([left], 28), left);
});
test('no growth gate on the first bite, no double count, and a wobble for a near miss', () => {
  const g = start(),
    a = find(g, 'rocket');
  aim(g, a);
  run(g, 0.15);
  assert.equal(a.phase, 'live');
  assert.ok(a.near > 0);
  const m = find(g, 'marble');
  aim(g, m);
  run(g, 0.7);
  assert.equal(m.phase, 'gone');
  assert.ok(g.pit.r > g.pit.min + 0.02);
  assert.equal(g.count, g.items.filter((a) => a.phase === 'gone').length);
  assert.equal(g.phase, 'play');
});
for (const i of [0, 2])
  test('rail cascade starting at car ' + i, () => {
    const g = start(),
      cars = g.rail.traffic;
    run(g, 1.7);
    aim(g, cars[i]);
    run(g, 0.09);
    assert.equal(cars[i].phase, 'fall');
    assert.ok(cars[i].pitch > 0);
    run(g, 2.7);
    for (const a of cars.slice(i)) assert.equal(a.phase, 'gone');
    if (i) assert.equal(cars[0].phase, 'loose');
  });
test('moving away from the coupling leaves independent cars', () => {
  const g = start();
  aim(g, g.rail.traffic[0]);
  run(g, 0.24);
  aim(g, { x: 0, z: 0 });
  run(g, 1.3);
  assert.ok(g.rail.traffic.some((a) => a.phase === 'loose'));
  assert.equal(g.chain, null);
});
test('cutting rails and road stops approaching vehicles', () => {
  for (const key of ['rail', 'road']) {
    const g = start();
    run(g, 2);
    const route = g[key],
      lead = route.traffic[0],
      p = route.at(lead.s + 0.61);
    aim(g, p);
    run(g, 0.32);
    assert.ok(route.gap.some(Boolean));
    g.pit.aiming = false;
    run(g, 9);
    assert.notEqual(lead.phase, 'live');
  }
});
test('crane strikes frame, roof comes loose, wheel rolls to a bounded stop', () => {
  for (const [support, part] of [
    ['foot', 'frame'],
    ['slab', 'roof'],
    ['leg', 'wheel'],
  ]) {
    const g = start(),
      a = find(g, support),
      b = find(g, part),
      x = b.x;
    aim(g, a, 0.165);
    run(g, 0.06);
    g.pit.aiming = false;
    run(g, 2.5);
    assert.equal(b.phase, 'loose', support);
    assert.ok(Math.abs(b.x) < g.frame.W / 2 - b.fit);
    if (part === 'wheel') assert.ok(Math.abs(b.x - x) > 0.4);
    aim(g, b, 0.39);
    run(g, 1);
    assert.equal(b.phase, 'gone');
  }
});
test('rocket ignites, strains upward and drops tail first', () => {
  const g = start(),
    a = find(g, 'rocket');
  aim(g, a, 0.25);
  run(g, 0.35);
  assert.equal(a.phase, 'ignite');
  assert.ok(a.y > 0.12);
  run(g, 1.2);
  assert.equal(a.phase, 'gone');
});
test('sweeping each town resolves all major parts and debris with no threshold finish', () => {
  for (const s of Object.values(cases)) {
    const g = start(s, 3);
    let peak = 0;
    for (let i = 0; i < 340 && g.phase === 'play'; i++) {
      const target = g.items.find((a) => (a.phase === 'live' || a.phase === 'loose') && a.fit <= g.pit.r);
      if (target) aim(g, target);
      run(g, 0.23);
      peak = Math.max(g.falling, peak);
      assert.equal(g.count, g.items.filter((a) => a.phase === 'gone').length);
      if (g.major) assert.equal(g.phase, 'play');
    }
    assert.equal(
      g.phase,
      'burp',
      g.items
        .filter((a) => a.phase !== 'gone')
        .map((a) => a.kind + ':' + a.phase)
        .join(','),
    );
    assert.equal(g.count, g.items.length);
    assert.ok(peak > 1);
    run(g, 1.4);
    assert.ok(g.pit.r < g.pit.min + 0.005);
  }
});

test('interrupted rocket launch leaves a spent rocket for a direct second bite', () => {
  const g = start(),
    a = find(g, 'rocket');
  aim(g, a, 0.25);
  run(g, 0.21);
  g.pit.aiming = false;
  run(g, 1.4);
  assert.equal(a.phase, 'loose');
  aim(g, a, 0.25);
  run(g, 0.12);
  assert.equal(a.phase, 'fall');
  run(g, 0.65);
  assert.equal(a.phase, 'gone');
});

test('a bridge support removes its track and a torn coupling cannot score twice', () => {
  const g = start(),
    b = find(g, 'bridge');
  aim(g, b);
  run(g, 0.12);
  assert.equal(g.rail.gap[b.site.deck.i], 1);
  run(g, 1.3);
  assert.equal(g.count, g.items.filter((a) => a.phase === 'gone').length);
});

test('a valid ray routes around a known obstruction without crossing it', () => {
  const s = { ...large, blocks: [{ x0: -0.21, x1: 0.2, z0: 0.15, z1: 2.7 }] };
  const g = start(s),
    r = roomBounds(s),
    p = g.pit,
    f = g.frame,
    move = steering(r, f);
  const dir = toRoom(f, p.x, p.z, {}).x < 0 ? 1 : -1;
  for (let i = 0; i < 800; i++) {
    move(dt, [hand('left', dir * 1.3, 1.16)], -1.35, p);
    const q = toRoom(f, p.x, p.z, {});
    assert.ok(r.clear(q.x, q.z, 0.06 * f.scale));
  }
  assert.ok(dir * toRoom(f, p.x, p.z, {}).x > 1.18);
});

function session() {
  const group = new Group(),
    scene = new Group();
  group.position.y = 1.35;
  scene.add(group);
  const env = { bounds: { x0: -1.76, x1: 1.76, z0: 0.15, z1: 3.05, floorY: -1.35 }, released: 0, group, scene };
  const world = {
    createTransformEntity(o) {
      env.free = o;
      scene.add(o);
      return {
        dispose() {
          env.released++;
        },
      };
    },
  };
  const inst = game.create({ group, PW: 1.1, PH: 0.68, world, space: () => env.bounds });
  env.inst = inst;
  env.step = (i) =>
    inst.update(dt, i * dt, [], [hand('left', 1.49 * Math.sin(i * 0.022), 1.61 - 1.155 * Math.cos(i * 0.0055))]);
  env.close = () => {
    inst.dispose();
    inst.dispose();
    disposeGame(group);
    assert.equal(env.released, 1);
    assert.deepEqual(scene.children, [group]);
  };
  return env;
}

test('hidden prewarm, delayed scan and exit during destruction preserve ownership', () => {
  for (let pass = 0; pass < 2; pass++) {
    const e = session(),
      s = e.inst.state;
    e.group.visible = false;
    for (let i = 0; i < 140; i++) e.step(i);
    assert.equal(s.swallowed, 0);
    e.group.visible = true;
    for (let i = 0; i < 154; i++) e.step(i);
    const before = s.swallowed,
      initial = s.total;
    assert.ok(before > 0);
    e.bounds = { ...e.bounds, scanned: true, x0: -0.72, x1: 0.72, z1: 1.75 };
    for (let i = 0; i < 125; i++) e.inst.update(dt, 0, [], []);
    assert.ok(s.scale < 0.5);
    assert.equal(s.total, initial);
    assert.ok(s.swallowed >= before);
    for (let i = 0; i < 580 && !s.falling; i++) e.step(i);
    assert.ok(s.falling > 0);
    e.close();
  }
});

test('successive towns reuse render resources, reset growth and exit cleanly during a burp', () => {
  const e = session(),
    s = e.inst.state;
  const collect = () => {
    const resources = new Set();
    e.scene.traverse((o) => {
      if (o.isMesh) {
        resources.add(o.geometry);
        resources.add(o.material);
        if (o.isInstancedMesh) resources.add(o);
      }
    });
    return resources;
  };
  const first = collect(),
    freed = new Set();
  for (const o of first) o.addEventListener('dispose', () => freed.add(o));
  let last = 1;
  for (let i = 0; i < 6200; i++) {
    e.step(i);
    if (last !== s.round) {
      last = s.round;
      const next = collect();
      assert.equal(next.size, first.size);
      for (const o of next) assert.ok(first.has(o));
      assert.ok(Math.abs(s.holeR - 0.14) < 0.001);
      assert.equal(s.swallowed, 0);
    }
    if (s.phase === 'burp') {
      assert.equal(s.swallowed, s.total);
      assert.equal(s.major, 0);
      if (last >= 3) break;
    }
  }
  assert.equal(last, 3);
  assert.equal(s.phase, 'burp');
  e.close();
  assert.equal(freed.size, first.size);
});

test('a steady sweep over the nose keeps the engine and nearby track engaged', () => {
  const g = start(),
    a = g.rail.traffic[0];
  run(g, 1.6);
  const x = a.x,
    z = a.z;
  for (let i = -10; i <= 10; i++) {
    aim(g, { x: x + i * 0.016 * Math.sin(a.yaw), z: z + i * 0.016 * Math.cos(a.yaw) }, 0.18);
    advance(g, dt);
  }
  assert.equal(a.phase, 'fall');
  run(g, 2.5);
  assert.equal(a.phase, 'gone');
  assert.ok(g.rail.gap.some(Boolean));
  assert.ok(g.rail.traffic.every((b) => b.phase === 'gone'));
});

test('long and wide track variants remain within instancing capacity', async () => {
  const { createView } = await import('../src/games/munch/renderer.js');
  const parent = new Group(),
    view = createView(parent);
  for (const [W, D] of [
    [5.1, 3.5],
    [3.35, 3.35],
    [5.1, 2.5],
  ])
    for (let n = 1; n <= 12; n++) {
      const f = { W, D, x: 0, z: 1.7, turn: false, scale: 1.1 };
      const g = makeTown(f, roomBounds(large), head, n);
      assert.equal(g.signals.length, 2);
      view.bind(g);
      run(g, 1.41);
      view.draw(g, dt, null, { x: 0, y: 0, z: 1.8 }, -1.4);
      parent.traverse((o) => {
        if (o.isInstancedMesh) {
          assert.ok(o.count <= o.instanceMatrix.count);
          assert.ok(o.instanceMatrix.array.every(Number.isFinite));
        }
      });
    }
  disposeGame(parent);
});

test('spatial voice pool is lazy, bounded and disconnects sounding and scheduled sources on exit', async () => {
  const { sound } = await import('../src/games/munch/audio.js');
  const parent = new Group(),
    sources = [];
  const param = {
    setValueAtTime() {},
    linearRampToValueAtTime() {},
    exponentialRampToValueAtTime() {},
    cancelScheduledValues() {},
  };
  const node = () => ({
    connect() {},
    disconnect() {
      this.disconnected = true;
    },
    gain: param,
    frequency: param,
  });
  function source() {
    const n = {
      ...node(),
      start() {},
      stop(when) {
        this.stopped = when === undefined;
      },
    };
    sources.push(n);
    return n;
  }
  const context = {
    currentTime: 0,
    sampleRate: 44100,
    createGain: node,
    createPanner: node,
    createOscillator: source,
    createBufferSource: source,
    createBiquadFilter: node,
    createBuffer: () => ({ getChannelData: () => new Float32Array(32) }),
  };
  const ear = { context, getInput: node },
    audio = sound(parent, () => ear);
  const g = start();
  assert.equal(parent.children.length, 0);
  for (let i = 0; i < 40; i++) audio.play('chug', g.rail.traffic[0], g);
  assert.equal(sources.length, 7);
  audio.play('burp', g.pit, g);
  assert.equal(parent.children.length, 7);
  assert.ok(sources.length > 7);
  audio.dispose();
  assert.equal(parent.children.length, 0);
  assert.ok(sources.every((n) => n.stopped && n.disconnected));
  audio.play('whistle', g.rail.traffic[0], g);
  assert.equal(parent.children.length, 0);
});

test('short same-hand dropouts freeze then resume, a changed aim must settle', () => {
  const g = start(),
    p = g.pit,
    move = steering(roomBounds(large), g.frame);
  const h = hand('right', 0.3, 0.71);
  for (let i = 0; i < 9; i++) move(dt, [h], -1.35, p);
  const x = p.x;
  assert.equal(move(dt, [], -1.35, p), null);
  assert.equal(p.aiming, false);
  assert.equal(p.x, x);
  assert.equal(move(dt, [h], -1.35, p), h);
  move(dt, [], -1.35, p);
  assert.equal(move(dt, [hand('right', 1.04, 1.81)], -1.35, p), null);
  assert.equal(p.aiming, false);
});

test('gates queue traffic and let it go, while removing the first barrier can cause a crash', () => {
  for (const broken of [false, true]) {
    const g = start(),
      h = g.signals[0],
      events = [];
    assert.equal(g.signals.length, 2);
    run(g, 5);
    assert.ok(h.closed && h.arm === 1);
    const queue = g.road.traffic.filter((a) => a.s < h.roadS && h.roadS - a.s < 0.7 && Math.abs(a.speed) < 0.01);
    assert.ok(queue.length >= 2);
    if (broken) aim(g, h.gate);
    const record = (type, a) => events.push([type, a]);
    run(g, 0.24, record);
    g.pit.aiming = false;
    assert.ok(!g.road.gap.some(Boolean));
    run(g, 7.1, record);
    if (broken) {
      assert.equal(h.gate.phase, 'gone');
      assert.ok(events.some(([t, a]) => t === 'crash' && queue.includes(a)));
      assert.ok(g.rail.traffic.some((a) => a.empty));
    } else {
      assert.ok(!h.closed && queue.every((a) => a.s > h.roadS));
      assert.ok(!events.some(([t]) => t === 'crash'));
    }
  }
});

test('one bakery delivery releases the same parcels that would spill from a bitten van', () => {
  const g = start(),
    van = g.road.traffic.find((a) => a.shop),
    parcels = van.hold.slice();
  const events = [];
  run(g, 6.5, (t) => events.push(t));
  assert.equal(events.filter((t) => t === 'delivery').length, 1);
  assert.ok(parcels.every((a) => a.phase === 'loose' && Math.hypot(a.x - van.shop.x, a.z - van.shop.z) < 0.25));
  aim(g, van, 0.21);
  run(g, 0.72);
  assert.equal(van.phase, 'gone');
  assert.deepEqual(
    g.items.filter((a) => a.kind === 'parcel' && parcels.includes(a)),
    parcels,
  );
  assert.ok(parcels.every((a) => a.phase === 'loose'));
});

test('fire engine stretches the ladder, tower tips and releases a single load, missed bites can be retried', () => {
  for (const kind of ['fire', 'tower', 'mixer']) {
    const g = start(),
      a = find(g, kind),
      events = [];
    const record = (t, b) => {
      if (b === a) events.push(t);
    };
    aim(g, a, 0.15);
    run(g, kind === 'mixer' ? 0.04 : 0.22, record);
    if (kind === 'fire') assert.ok(a.ladder > 0.8);
    if (kind === 'tower') assert.ok(Math.abs(a.roll) > 0.3);
    aim(g, { x: 0, z: 0.77 });
    run(g, 1.22, record);
    assert.equal(a.phase, 'loose');
    if (a.hold) assert.ok(a.hold.every((b) => b.phase !== 'packed'));
    aim(g, a, 0.25);
    run(g, 1.2, record);
    assert.equal(a.phase, 'gone');
    const signal = { fire: 'siren', tower: 'splash', mixer: 'spill' }[kind];
    assert.equal(events.filter((t) => t === signal).length, 1);
  }
});

test('a small bite tears off a chimney and leaves the house standing until its slab fits', () => {
  const g = start(),
    s = g.sites.find((s) => s.kind === 'house');
  aim(g, s, 0.111);
  run(g, 0.12);
  assert.ok(s.chipped);
  assert.equal(s.parts[3].phase, 'air');
  assert.equal(s.phase, 'live');
  g.pit.aiming = false;
  run(g, 0.45);
  assert.equal(s.parts[3].phase, 'loose');
  aim(g, s, 0.23);
  run(g, 1.4);
  assert.equal(s.parts[0].phase, 'gone');
  assert.equal(s.phase, 'break');
});

test('a verified table supports the cable, and recalling it leaves only reachable floor cargo', () => {
  const plane = new Group();
  plane.position.set(-2.18, 0.61, 1.92);
  const polygon = [
    { x: -0.4, z: -1.44 },
    { x: 0.4, z: -1.44 },
    { x: 0.4, z: 1.44 },
    { x: -0.4, z: 1.44 },
  ];
  const entity = {
    object3D: plane,
    getValue: () => ({ polygon, semanticLabel: 'table', orientation: 'horizontal' }),
  };
  const world = { getSystem: () => ({ queries: { planeEntities: { entities: [entity] } } }) };
  const scan = () => scanRoom(world, new Group().matrixWorld, { ...large, floorY: 0 });
  const g = start(scan()),
    a = g.tunnel;
  assert.ok(a.cable);
  assert.ok(Math.abs(a.cable.height * g.frame.scale - 0.61) < 0.001);
  assert.equal(start({ ...scan(), tops: [] }).tunnel.cable, null);
  plane.rotation.x = 0.28;
  assert.equal(start(scan()).tunnel.cable, null);
  plane.rotation.x = 0;
  plane.position.y = 1.31;
  assert.equal(start(scan()).tunnel.cable, null);
  plane.position.y = 0.61;
  aim(g, a, 0.2);
  run(g, 0.15);
  assert.equal(a.phase, 'reel');
  g.pit.aiming = false;
  run(g, 1.36);
  const r = roomBounds(scan());
  for (const b of a.hold) {
    const q = toRoom(g.frame, b.x, b.z, {});
    assert.ok(b.phase === 'loose' && r.clear(q.x, q.z, b.fit * g.frame.scale));
  }
  assert.equal(a.cable, null);
  aim(g, a, 0.22);
  run(g, 0.71);
  assert.equal(a.phase, 'gone');
});
