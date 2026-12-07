// Beat Smash: the songs, lanes and hit test (pure parts; the game itself
// needs the browser and the SDK).
import test from 'node:test';
import assert from 'node:assert/strict';
import { SONGS, COMPILED, MIN_GAP, midi, chord, laneMap } from '../src/games/beatsmash/songs.js';
import { strikePoint, portalPoint, pathPoint, segmentHitsSphere, orbPoints, clampEye, laneSide, HEAD_BUBBLE, ORB_COL } from '../src/games/beatsmash/layout.js';

test('notes and chords parse', () => {
  assert.equal(midi('C4'), 60); assert.equal(midi('A4'), 69); assert.equal(midi('F#4'), 66); assert.equal(midi('Bb3'), 58);
  assert.deepEqual(chord('Am7').tones, [0, 3, 7, 10]);
  assert.equal(chord('G').root, midi('G2'));
});

test('three songs at the requested tempos, each with a matching orb', () => {
  assert.deepEqual(SONGS.map(s => [s.title, s.bpm]), [['Starlight Twinkle', 95], ['Joyful Bounce', 110], ['Cosmic Chill', 100]]);
  assert.deepEqual(SONGS.map(s => s.orb), ['star', 'sun', 'moon']);
});

for (const s of COMPILED) test(`${s.title}: loop, chords and patterns fit`, () => {
  assert.equal(s.chordAt.length, s.loop, 'chords cover the loop');
  for (const n of s.notes) assert.ok(n[0] >= 0 && n[0] + n[2] <= s.loop, `note at ${n[0]} inside the loop`);
  for (const p of [s.drums.kick, s.drums.snare, s.drums.hat, s.bass]) assert.ok(p.length === 16 || p.length === 0);
  assert.ok(s.drums.clap.length === 16 || s.drums.clap.length === 0);
  for (const c of new Set(s.chordAt)) chord(c);
});

for (const s of COMPILED) test(`${s.title}: blocks are spaced for small hands and use all four lanes`, () => {
  const playable = s.events.filter(e => e.kind !== 'ghost');
  assert.ok(playable.length >= 30, 'plenty of blocks');
  const lanes = new Set(playable.map(e => e.lane));
  assert.deepEqual([...lanes].sort(), [0, 1, 2, 3]);
  // looping: gap from the last block to the first of the next loop too
  const times = playable.map(e => ({ t: e.beat * s.spb, end: (e.kind === 'stream' ? e.beat + e.beats - 1 : e.beat) * s.spb }));
  for (let i = 1; i < times.length; i++) assert.ok(times[i].t - times[i - 1].end >= MIN_GAP - 1e-9, `gap before block ${i}`);
  assert.ok(times[0].t + s.loop * s.spb - times.at(-1).end >= MIN_GAP, 'gap across the loop');
});

test('Sparkle Streams: Cosmic Chill has plenty, the others a few', () => {
  const n = COMPILED.map(s => s.events.filter(e => e.kind === 'stream').length);
  assert.ok(n[2] >= 4, 'Cosmic Chill'); assert.ok(n[0] >= 1 && n[1] >= 1);
});

test('low notes go left (cyan), high notes right (magenta)', () => {
  const m = laneMap([[0, 'C5'], [1, 'E5'], [2, 'G5'], [3, 'C6']]);
  assert.deepEqual([m.get(72), m.get(76), m.get(79), m.get(84)], [0, 1, 2, 3]);
  assert.equal(laneSide(0), 'left'); assert.equal(laneSide(3), 'right');
});

test('strike rings sit at chest height, within reach, outside the head bubble', () => {
  for (const eyeZ of [0.9, 1.2, 2.0]) for (const eyeY of [-0.3, 0.15, 0.4]) {
    const eye = clampEye({ x: 0.1, y: eyeY, z: eyeZ }, 1.4);
    for (let l = 0; l < 4; l++) {
      const s = strikePoint(eye, l);
      const dy = s.y - eye.y;
      assert.ok(dy <= -0.15 && dy >= -0.28, `lane ${l} height ${dy}`);
      const d = Math.hypot(s.x - eye.x, s.y - eye.y, s.z - eye.z);
      assert.ok(d >= HEAD_BUBBLE, `lane ${l} at ${d.toFixed(2)} m from the head`);
      assert.ok(d < 0.75, 'within arm reach');
      assert.ok(s.z > 0.3, 'in front of the wall');
    }
  }
});

test('portals stay on the wall, in lane order, clear of the orbs', () => {
  for (const [PW, PH] of [[0.6, 0.5], [1.1, 0.66], [2.2, 1.2]]) for (const ex of [-3, 0, 3]) {
    const eye = { x: ex, y: 0.2, z: 1.3 };
    let last = -Infinity;
    for (let l = 0; l < 4; l++) {
      const p = portalPoint(eye, l, PW, PH);
      assert.ok(p.x >= -PW / 2 + ORB_COL - 1e-9 && p.x <= PW / 2, `x ${p.x} on a ${PW} m wall`);
      assert.ok(Math.abs(p.y) <= PH / 2, 'y on the wall');
      assert.ok(p.x >= last); last = p.x;
    }
  }
});

test('a block flies from the portal to the strike ring', () => {
  const a = { x: 0, y: 0, z: 0.03 }, b = { x: 0.3, y: -0.2, z: 0.8 }, o = {};
  assert.deepEqual(pathPoint(a, b, 0, o), { x: 0, y: 0, z: 0.03 });
  pathPoint(a, b, 1, o); assert.ok(Math.abs(o.x - 0.3) < 1e-9 && Math.abs(o.y + 0.2) < 1e-9 && Math.abs(o.z - 0.8) < 1e-9);
});

test('swept hit: a fast punch through a block hits it, a miss does not', () => {
  // hand jumps 30 cm between two frames, straight through the block
  assert.ok(segmentHitsSphere(-0.15, 0, 0.5, 0.15, 0, 0.5, 0, 0, 0.5, 0.05));
  assert.ok(!segmentHitsSphere(-0.15, 0.2, 0.5, 0.15, 0.2, 0.5, 0, 0, 0.5, 0.05));
  assert.ok(segmentHitsSphere(0, 0, 0.5, 0, 0, 0.5, 0.03, 0, 0.5, 0.05), 'a still hand the block flies into');
});

test('jukebox orbs: a column on the left edge, inside the wall', () => {
  for (const [PW, PH] of [[0.6, 0.5], [1.1, 0.66], [2, 1.4]]) {
    const o = orbPoints(PW, PH, 0.2);
    assert.equal(o.length, 3);
    for (const p of o) { assert.ok(p.x < -PW / 2 + ORB_COL && p.x > -PW / 2); assert.ok(Math.abs(p.y) < PH / 2); }
    assert.ok(o[0].y > o[1].y && o[1].y > o[2].y);
  }
});
