// Beat Flow: the pure maths and the choreography (reach envelope, arm rests,
// song length, calibration, clap, beams, best score).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BEAT, HALF_W, RAIL_TOP, RAIL_LOW, PERSONAL, MIN_REACH, CAPTURE, railAt, laneX, railY, targetY, hitZ, glideFor, depthAt, orbDepthAt, aheadFor,
  setBpm, SPAWN_Z, LEAD_BEATS, V_NEAR, ORB_V, inLane, floorHitZ, jumpCleared, swipeDirVec, swipeAligned, stretchProgress,
  createCalib, stepCalib, flowLevel, multFor, missStreak, clapHit, duckCleared, curtainCleared,
  readHigh, saveHigh, readTrackRecords, saveTrackRecord, HIGH_KEY, hue,
} from '../src/games/beatflow/logic.js';
import { PHRASES, FLOOR_PHRASES, PHRASE_BEATS, SONG, AFTER_FLOOR, buildSong } from '../src/games/beatflow/patterns.js';
import { TRACKS, chordAt, midi } from '../src/games/beatflow/audio.js';

const memStore = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };

test('tempo per track (live binding)', () => {
  setBpm(124); assert.ok(Math.abs(BEAT - 60 / 124) < 1e-9);
  setBpm(112); assert.ok(Math.abs(BEAT - 60 / 112) < 1e-9);
});

test('sixteen distinct 4-bar phrases inside the reach envelope', () => {
  assert.equal(PHRASES.length, 16);
  assert.equal(new Set(PHRASES.map(p => p.name)).size, 16);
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
    } else if (e.kind === 'drum' || e.kind === 'chime' || e.kind === 'swipe') {
      assert.ok(Math.abs(e.nx) <= 1 && e.at < PHRASE_BEATS, `${p.name}: ${e.kind} bounds`);
      if (e.ny !== undefined) assert.ok(e.ny >= 0 && e.ny <= 1, `${p.name}: ${e.kind} ny ${e.ny}`);
    } else if (e.kind === 'stretch') {
      assert.ok(e.at < PHRASE_BEATS && e.at + e.dur <= PHRASE_BEATS, `${p.name}: stretch fits inside phrase`);
    } else assert.ok(e.at < PHRASE_BEATS);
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

test('no either-hand (gold) rails: every rail is cyan left or magenta right', () => {
  for (const p of PHRASES) for (const e of p.events) if (e.kind === 'rail') assert.ok(e.hand === 'L' || e.hand === 'R', p.name);
  for (const e of buildSong(0).events) if (e.kind === 'rail') assert.ok(e.hand === 'L' || e.hand === 'R');
});

test('floor drops: directional arrows & jump hurdles every 2+ beats, ending on gold launch pad, Track 4 floor showcase', () => {
  assert.ok(FLOOR_PHRASES.length >= 4);
  for (const f of FLOOR_PHRASES) {
    const moves = f.events.filter(e => e.kind === 'tile' || e.kind === 'jump');
    const tiles = f.events.filter(e => e.kind === 'tile');
    const jumps = f.events.filter(e => e.kind === 'jump');
    assert.ok(moves.length >= 6, `${f.name} moves`);
    assert.ok(tiles.every(t => t.lane === -1 || t.lane === 1), `${f.name} lanes`);
    assert.ok(jumps.length >= 1 && jumps.every(j => j.lane === 0), `${f.name} jump hurdles`);
    for (let i = 1; i < moves.length; i++) assert.ok(moves[i].at - moves[i - 1].at >= 2, `${f.name} spacing`);
    const last = f.events[f.events.length - 1];
    assert.equal(last.kind, 'pad'); assert.ok(last.at < PHRASE_BEATS);
  }
  const floorShare = s => {
    let beats = 0;
    for (let i = 0; i < s.sections.length; i++) {
      if (s.sections[i].name !== 'floor') continue;
      const next = i + 1 < s.sections.length ? s.sections[i + 1].beat : s.end;
      beats += next - s.sections[i].beat;
    }
    return beats / s.end;
  };
  const s0 = buildSong(0, 0), share0 = floorShare(s0);
  assert.ok(share0 < 0.2, `track 0 floor share ${share0.toFixed(2)}`);
  const s3 = buildSong(0, 3), share3 = floorShare(s3);
  assert.ok(share3 >= 0.4, `track 3 Groove Floor share ${share3.toFixed(2)}`);
  // Consecutive floor phrases keep their first bar (no dropped opening arrow!)
  assert.ok(s3.events.filter(e => e.section === 'floor').length >= 7 * 7, 'Groove Floor keeps all 7 floor phrases intact');
  for (let ti = 0; ti < TRACKS.length; ti++) {
    const s = buildSong(0, ti);
    // a breath after each floor drop: nothing up top for the first bar after it
    for (let i = 0; i < s.sections.length - 1; i++) {
      if (s.sections[i].name !== 'floor') continue;
      const next = s.sections[i + 1].beat;
      assert.ok(!s.events.some(e => e.section !== 'floor' && e.t >= next && e.t < next + AFTER_FLOOR), `track ${ti} gap after floor`);
    }
    // nothing up top during a floor drop
    for (const e of s.events) if (e.section === 'floor') assert.ok(e.kind === 'tile' || e.kind === 'jump' || e.kind === 'pad');
  }
});

test('the song: sections, about two minutes on every track, sorted, chill is low and gentle, distinct per-track identities', () => {
  assert.deepEqual(SONG.map(s => s.name), ['warmup', 'groove', 'floor', 'build', 'drop', 'chill', 'floor', 'peak']);
  const countOf = (s, kind) => s.events.filter(e => e.kind === kind).length;
  for (let ti = 0; ti < TRACKS.length; ti++) {
    const tr = TRACKS[ti], s = buildSong(0, ti);
    setBpm(tr.bpm); const secs = s.end * BEAT;
    assert.ok(secs > 110 && secs < 150, `${tr.name}: song ${secs.toFixed(1)} s`);
    for (let i = 1; i < s.events.length; i++) assert.ok(s.events[i].t >= s.events[i - 1].t);
    for (const kind of ['rail', 'drum', 'chime', 'swipe', 'stretch', 'clap', 'duck', 'curtain', 'tile', 'jump', 'pad']) {
      assert.ok(s.events.some(e => e.kind === kind), `${tr.name} missing ${kind}`);
    }
  }
  // Each song has its own distinct dominant dance feel (zero repetitive copy-paste!)
  const s0 = buildSong(0, 0), s1 = buildSong(0, 1), s2 = buildSong(0, 2), s3 = buildSong(0, 3);
  assert.ok(countOf(s0, 'rail') > countOf(s2, 'rail'), 'Neon Bounce leans more into classic rails than Rainbow Bells');
  assert.ok(countOf(s1, 'stretch') >= 7 && countOf(s1, 'swipe') >= 12, 'Starlight Strings showcases big stretches & conductor swipes');
  assert.ok(countOf(s2, 'chime') >= 35, 'Rainbow Bells showcases 3D sky-chime arcs');
  assert.ok(countOf(s3, 'swipe') >= 14 && countOf(s3, 'tile') >= 30, 'Groove Floor showcases floor dancing + disco sky-punches');
  setBpm(112);
  const chill = s0.events.filter(e => e.section === 'chill');
  assert.ok(chill.length > 0 && chill.every(e => e.kind === 'rail'));
  for (const e of chill) for (const [, , y] of e.pts) assert.ok(y <= 0.5);
  const s0b = buildSong(100, 0);
  assert.equal(s0b.end - 100, s0.end);
});

test('targets meet the player on the personal shell, never inside it', () => {
  const eye = { x: 0.1, y: 0.2, z: 1.3 };
  for (const [x, y] of [[0.1, 0.0], [0.6, 0.12], [-0.4, -0.2], [0.1, 0.12]]) {
    const z = hitZ(eye, x, y), d = Math.hypot(x - eye.x, y - eye.y, z - eye.z);
    assert.ok(d >= PERSONAL - 1e-9 || eye.z - z >= MIN_REACH - 1e-9, `(${x},${y}) at ${d}`);
    assert.ok(eye.z - z >= MIN_REACH - 1e-9);
  }
});

test('the glide: launched deep in the tunnel, slowing down as it reaches the player', () => {
  setBpm(112);
  for (const hz of [0.4, 0.9, 1.6]) {
    const k = glideFor(hz);
    assert.ok(Math.abs(depthAt(hz, LEAD_BEATS, k) - SPAWN_Z) < 1e-6, `starts at the launch ring for hz ${hz}`);
    assert.equal(depthAt(hz, 0, k), hz);
    assert.ok(depthAt(hz, 100, k) >= SPAWN_Z);
    // faster far away than near
    const far = depthAt(hz, LEAD_BEATS - 0.5, k) - depthAt(hz, LEAD_BEATS, k), near = depthAt(hz, 0, k) - depthAt(hz, 0.5, k);
    assert.ok(far > near * 2, `far ${far} near ${near}`);
    assert.ok(Math.abs(near - V_NEAR * 0.5 * BEAT) < 0.05);
    // past its beat it carries on towards the player
    assert.ok(depthAt(hz, -1, k) > hz);
    // aheadFor inverts depthAt
    for (const a of [-0.5, 0, 0.7, 2, 5]) assert.ok(Math.abs(aheadFor(hz, depthAt(hz, a, k), k) - a) < 1e-6, `ahead ${a}`);
  }
});

test('floor lanes: step or lean into the tile\'s lane; the launch pad is anywhere on the runway', () => {
  assert.ok(inLane(-0.1, 0, -1)); assert.ok(!inLane(0.0, 0, -1)); assert.ok(inLane(0.2, 0.1, 1)); assert.ok(!inLane(-0.2, 0, 1));
  assert.ok(inLane(0.3, 0, 0)); assert.ok(!inLane(1.0, 0, 0));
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

test('floor hit depth & jump hurdle detection', () => {
  assert.equal(floorHitZ(1.45), 1.45);
  assert.equal(floorHitZ(0.2), 0.85);
  assert.equal(floorHitZ(3.0), 1.85);
  assert.ok(jumpCleared(0.08, 0.1));   // small hop cleared by lift
  assert.ok(jumpCleared(0.02, 0.45));  // crisp upward pop cleared by velocity
  assert.ok(!jumpCleared(0.01, 0.1));  // standing still misses hurdle
  assert.ok(jumpCleared(0.045, 0.05, 0.72)); // scaled for shorter child
});

test('steady near-field orb approach, varied height tiers, directional swipes & arm-spread stretch math', () => {
  setBpm(112);
  // Steady linear glide in final 2.6 beats (zero optical droop/stall!)
  for (const hz of [0.5, 0.9, 1.4]) {
    assert.equal(orbDepthAt(hz, 0), hz);
    assert.ok(Math.abs(orbDepthAt(hz, LEAD_BEATS) - SPAWN_Z) < 1e-6);
    const d1 = orbDepthAt(hz, 0) - orbDepthAt(hz, 1);
    const d2 = orbDepthAt(hz, 1) - orbDepthAt(hz, 2);
    assert.ok(Math.abs(d1 - ORB_V * BEAT) < 1e-6 && Math.abs(d2 - ORB_V * BEAT) < 1e-6, 'constant near-field speed');
  }
  // Varied chest-to-sky target heights scaled safely by player height
  assert.ok(targetY(1.45, 0.22, 1) > 1.20 && targetY(1.45, 1.0, 1) > 1.45);
  // Directional wide swipes & disco sky-punches
  const v = swipeDirVec('out', 'L');
  assert.equal(v.x, -1); assert.equal(v.y, 0);
  assert.ok(swipeAligned(-0.9, 0.15, 0, v.x, v.y));
  assert.ok(!swipeAligned(0.9, 0, 0, v.x, v.y));
  assert.ok(!swipeAligned(-0.05, 0, 0, v.x, v.y));
  const up = swipeDirVec('diagUp', 'R');
  assert.ok(swipeAligned(0.8, 0.9, 0.1, up.x, up.y));
  // Arm-spread stretch progress
  assert.equal(stretchProgress({ x: -0.1, y: 1.3 }, { x: 0.1, y: 1.3 }, 1.45, 'wide', 1), 0);
  assert.ok(stretchProgress({ x: -0.48, y: 1.32 }, { x: 0.48, y: 1.32 }, 1.45, 'wide', 1) >= 0.95);
  assert.ok(stretchProgress({ x: -0.45, y: 1.52 }, { x: 0.45, y: 1.52 }, 1.45, 'sunburst', 1) >= 0.92);
  assert.ok(stretchProgress({ x: -0.42, y: 1.15 }, { x: 0.42, y: 1.52 }, 1.45, 'diagR', 1) >= 0.92);
});

test('best score & per-track records in localStorage', () => {
  const s = memStore();
  assert.equal(HIGH_KEY, 'playwall_beatflow_highscore');
  assert.equal(readHigh(s), 0);
  assert.ok(saveHigh(s, 120)); assert.ok(!saveHigh(s, 80)); assert.equal(readHigh(s), 120);
  const init = readTrackRecords(s);
  assert.equal(init.length, 4);
  const res = saveTrackRecord(s, 3, 2400, 3);
  assert.ok(res.newBest);
  assert.deepEqual(res.records[3], { best: 2400, stars: 3 });
  const res2 = saveTrackRecord(s, 3, 1800, 2);
  assert.ok(!res2.newBest);
  assert.deepEqual(res2.records[3], { best: 2400, stars: 3 });
});

test('music: four tracks, each with drums, bass, chords, verse/chorus hooks and palette; hue stays in range', () => {
  assert.equal(TRACKS.length, 4); assert.equal(new Set(TRACKS.map(t => t.bpm)).size, 4);
  assert.deepEqual(TRACKS[0].chords.map(c => c.root % 12), [0, 7, 9, 5]);
  for (const t of TRACKS) {
    for (const k of ['kick', 'snare', 'hat', 'stab', 'bassline']) assert.equal(t[k].length, 16, `${t.name} ${k}`);
    assert.equal(t.melody.length, 64);
    assert.equal(t.chorus.length, 64);
    assert.ok(t.melody.filter(m => m !== null).length >= 16, `${t.name} hook`);
    assert.ok(t.chorus.filter(m => m !== null).length >= 16, `${t.name} chorus`);
    assert.equal(t.chords.length, 4);
    assert.ok(t.palette && typeof t.palette.haloHex === 'number', `${t.name} palette`);
  }
  assert.equal(midi('A4'), 69); assert.equal(midi('C5'), 72); assert.equal(midi('.'), null);
  setBpm(112);
  assert.equal(chordAt(TRACKS[0], 0), TRACKS[0].chords[0]); assert.equal(chordAt(TRACKS[0], BEAT * 4 * 5), TRACKS[0].chords[1]);
  const o = [0, 0, 0];
  for (const h of [0, 0.3, 0.99, 1.7, -0.2]) { hue(h, 1, 0.5, o); for (const v of o) assert.ok(v >= 0 && v <= 1); }
});
