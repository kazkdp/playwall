// Beat Flow: the pure maths and the choreography (reach envelope, arm rests,
// song length, calibration, clap, beams, best score).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BEAT, HALF_W, RAIL_TOP, RAIL_LOW, PERSONAL, MIN_REACH, CAPTURE, railAt, laneX, railY, hitZ, glideSpeed, depthAt,
  createCalib, stepCalib, flowLevel, multFor, missStreak, clapHit, duckCleared, curtainCleared, readHigh, saveHigh, HIGH_KEY, hue,
} from '../src/games/beatflow/logic.js';
import { PHRASES, PHRASE_BEATS, SONG, buildSong } from '../src/games/beatflow/patterns.js';
import { CHORDS, chordAt } from '../src/games/beatflow/audio.js';

const memStore = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };

test('112 BPM', () => assert.ok(Math.abs(BEAT - 60 / 112) < 1e-9));

test('eight distinct 4-bar phrases inside the reach envelope', () => {
  assert.equal(PHRASES.length, 8);
  assert.equal(new Set(PHRASES.map(p => p.name)).size, 8);
  const out = { x: 0, y: 0 };
  for (const p of PHRASES) for (const e of p.events) {
    if (e.kind === 'rail') {
      assert.ok(e.pts[e.pts.length - 1][0] <= PHRASE_BEATS, `${p.name} rail ends in the phrase`);
      for (let b = e.pts[0][0]; b <= e.pts[e.pts.length - 1][0]; b += 0.05) {
        railAt(e.pts, b, out);
        // Catmull-Rom can overshoot the keypoints a little; stay within the lane and the rail heights
        assert.ok(Math.abs(laneX(0, out.x)) <= HALF_W * 1.06, `${p.name}: rail x ${out.x}`);
        const y = railY(0, out.y);
        assert.ok(y <= -RAIL_TOP + 1e-9 && y >= -RAIL_LOW - 1e-9, `${p.name}: rail height ${y}`);
      }
    } else if (e.kind === 'drum') assert.ok(Math.abs(e.nx) <= 1 && e.at < PHRASE_BEATS);
    else assert.ok(e.at < PHRASE_BEATS);
  }
});

test('every phrase rests the arms: 3+ beats with no rail, one rail per hand at a time', () => {
  for (const p of PHRASES) {
    const busy = new Array(PHRASE_BEATS * 4).fill(false);
    const byHand = {};
    for (const e of p.events.filter(q => q.kind === 'rail')) {
      const a = e.pts[0][0], b = e.pts[e.pts.length - 1][0];
      for (let i = Math.floor(a * 4); i < b * 4; i++) busy[i] = true;
      for (const h of e.hand === 'G' ? ['L', 'R'] : [e.hand]) {
        for (const [a2, b2] of byHand[h] ?? []) assert.ok(b <= a2 || a >= b2, `${p.name}: ${h} has two rails at once`);
        (byHand[h] ??= []).push([a, b]);
      }
    }
    let run = 0, best = 0;
    for (const x of busy) { run = x ? 0 : run + 1; best = Math.max(best, run); }
    assert.ok(best >= 12, `${p.name}: longest rest ${best / 4} beats`);
  }
});

test('the song: six sections, about two minutes, sorted, chill is low and gentle', () => {
  assert.deepEqual(SONG.map(s => s.name), ['warmup', 'groove', 'build', 'drop', 'chill', 'peak']);
  const s = buildSong(0), secs = s.end * BEAT;
  assert.ok(secs > 110 && secs < 135, `song ${secs.toFixed(1)} s`);
  for (let i = 1; i < s.events.length; i++) assert.ok(s.events[i].t >= s.events[i - 1].t);
  const chill = s.events.filter(e => e.section === 'chill');
  assert.ok(chill.length > 0 && chill.every(e => e.kind === 'rail' && e.hand === 'G'));
  for (const e of chill) for (const [, , y] of e.pts) assert.ok(y <= 0.5);
  for (const kind of ['rail', 'drum', 'clap', 'duck', 'curtain']) assert.ok(s.events.some(e => e.kind === kind), kind);
  const s2 = buildSong(100);
  assert.equal(s2.end - 100, s.end);
});

test('targets meet the player on the personal shell, never inside it', () => {
  const eye = { x: 0.1, y: 0.2, z: 1.3 };
  for (const [x, y] of [[0.1, 0.0], [0.6, 0.12], [-0.4, -0.2], [0.1, 0.12]]) {
    const z = hitZ(eye, x, y), d = Math.hypot(x - eye.x, y - eye.y, z - eye.z);
    assert.ok(d >= PERSONAL - 1e-9 || eye.z - z >= MIN_REACH - 1e-9, `(${x},${y}) at ${d}`);
    assert.ok(eye.z - z >= MIN_REACH - 1e-9);
  }
  // they leave the wall about 4 beats early, and glide at a gentle speed
  const sp = glideSpeed(eye);
  assert.ok(sp > 0.2 && sp <= 0.7);
  assert.ok(depthAt(0.7, 100, sp) >= 0.02);
});

test('calibrated eye: ignores ducks, adapts up quickly, settles down slowly', () => {
  const c = createCalib();
  stepCalib(c, 0.016, { x: 0, y: 0.3, z: 1.2 });
  for (let t = 0; t < 10; t += 0.02) stepCalib(c, 0.02, { x: 0, y: 0.3, z: 1.2 });
  assert.ok(Math.abs(c.base - 0.3) < 1e-6);
  // a 1.5 s duck: the base hardly moves
  for (let t = 0; t < 1.5; t += 0.02) stepCalib(c, 0.02, { x: 0, y: 0.0, z: 1.2 });
  assert.ok(c.base > 0.29, `after duck ${c.base}`);
  // held still while a beam is near, even for a long duck
  for (let t = 0; t < 8; t += 0.02) stepCalib(c, 0.02, { x: 0, y: 0.0, z: 1.2 }, { hold: true });
  assert.ok(c.base > 0.29, `held ${c.base}`);
  // a taller player: up within ~1.5 s
  for (let t = 0; t < 1.5; t += 0.02) stepCalib(c, 0.02, { x: 0, y: 0.45, z: 1.2 });
  assert.ok(c.base > 0.43, `taller ${c.base}`);
  // a shorter player: settles over ~10 s, never below the live head
  for (let t = 0; t < 14; t += 0.02) stepCalib(c, 0.02, { x: 0, y: 0.25, z: 1.2 });
  assert.ok(Math.abs(c.base - 0.25) < 0.02, `shorter ${c.base}`);
  // sideways: frozen while a curtain comes
  const x0 = c.x;
  for (let t = 0; t < 2; t += 0.02) stepCalib(c, 0.02, { x: 0.3, y: 0.25, z: 1.2 }, { freezeX: true });
  assert.equal(c.x, x0);
});

test('flow levels, multiplier and the gentle miss', () => {
  assert.equal(flowLevel(0), 0); assert.equal(flowLevel(6), 1); assert.equal(flowLevel(100), 4);
  assert.equal(multFor(0), 1); assert.equal(multFor(56), 5);
  assert.equal(missStreak(9), 4); assert.equal(missStreak(1), 0);
  assert.ok(CAPTURE >= 0.17 && CAPTURE <= 0.2);
});

test('clap drop: both hands within 250 ms, or a clap on it', () => {
  const c = { x: 0, y: 0, z: 0.7 };
  assert.ok(clapHit(10, 9.9, 10, null, null, c));
  assert.ok(!clapHit(10, 9.6, 10, null, null, c));
  assert.ok(!clapHit(10, 9.95, -9, null, null, c));
  assert.ok(clapHit(10, -9, -9, { x: -0.05, y: 0, z: 0.7 }, { x: 0.05, y: 0, z: 0.7 }, c));
  assert.ok(!clapHit(10, -9, -9, { x: -0.05, y: 0, z: 0.2 }, { x: 0.05, y: 0, z: 0.2 }, c));
});

test('beams: duck under, lean away', () => {
  assert.ok(duckCleared(0.1, 0.16)); assert.ok(!duckCleared(0.2, 0.16));
  assert.ok(curtainCleared(-0.1, 0, 1)); assert.ok(!curtainCleared(0.0, 0, 1)); assert.ok(curtainCleared(0.1, 0, -1));
});

test('best score in localStorage', () => {
  const s = memStore();
  assert.equal(HIGH_KEY, 'playwall_beatflow_highscore');
  assert.equal(readHigh(s), 0);
  assert.ok(saveHigh(s, 120)); assert.ok(!saveHigh(s, 80)); assert.equal(readHigh(s), 120);
});

test('music: C-G-Am-F, one chord a bar; hue stays in range', () => {
  assert.deepEqual(CHORDS.map(c => c.root % 12), [0, 7, 9, 5]);
  assert.equal(chordAt(0), CHORDS[0]); assert.equal(chordAt(BEAT * 4 * 5), CHORDS[1]);
  const o = [0, 0, 0];
  for (const h of [0, 0.3, 0.99, 1.7, -0.2]) { hue(h, 1, 0.5, o); for (const v of o) assert.ok(v >= 0 && v <= 1); }
});
