import test from 'node:test';
import assert from 'node:assert/strict';
import { createLoadReport, describe, reportWanted, AFTER_OPEN } from '../src/play/load-report.js';

function fakeWin(search, stored = {}) {
  return {
    location: { search },
    localStorage: { getItem: k => stored[k] ?? null, setItem: (k, v) => { stored[k] = v; }, removeItem: k => { delete stored[k]; } },
    stored,
  };
}

test('?perf=1 switches the report on until ?perf=0', () => {
  const stored = {};
  assert.equal(reportWanted(fakeWin('', stored)), false);
  assert.equal(reportWanted(fakeWin('?perf=1', stored)), true);
  assert.equal(reportWanted(fakeWin('?v=abc', stored)), true, 'stays on after a reload');
  assert.equal(reportWanted(fakeWin('?perf=0', stored)), false);
});

test('long frames are found and explained, longest first', () => {
  let t = 0;
  const programs = [];
  const renderer = { info: { programs, memory: { textures: 0 } }, render() { t += this.cost ?? 1; } };
  const R = createLoadReport(renderer, () => t);
  R.start('train', 14);
  const frame = (work = 0, draw = 1, idle = 13, label = 'building the game') => {
    R.frame();
    if (work) R.time(label, () => { t += work; });
    renderer.cost = draw; renderer.render();
    t += idle;
  };
  frame(); frame();
  frame(600);                      // building the game
  frame(0, 300);                   // a long draw
  frame(0, 1, 13); t += 200;       // the page busy outside our frame
  R.frame(); R.opened();
  let r = null;
  for (let i = 0; i < 1000 && !r; i++) { t += 14; r = R.frame(); }
  assert.ok(r, 'finished a few seconds after opening');
  assert.ok(t > AFTER_OPEN * 1000);
  assert.equal(R.recording, false);
  assert.equal(r.id, 'train');
  assert.equal(r.longCount, 3);
  assert.match(r.lines[0], /^train: open in/);
  assert.match(r.lines[1], /building the game 600/);
  assert.equal(r.lines.length, 4, 'title + top 3');
});

test('a long frame names its biggest causes', () => {
  const f = { gap: 520, usual: 14, work: [{ label: 'getting it ready', ms: 40 }], draw: 380, programs: 6, textures: 2 };
  assert.equal(describe(f), '520 ms [seen]: drawing (6 new shaders, 2 pictures sent) 380', 'small parts are left out');
  assert.match(describe({ ...f, shut: 1 }), /\[under the hex\]/);
  const h = { gap: 600, usual: 14, work: [], draw: 6, programs: 0, textures: 0, drawEnd: 30, t: 0, scripts: [{ start: 40, ms: 400, label: 'parse in GLTFLoader.js' }] };
  assert.match(describe(h), /code between frames \(parse in GLTFLoader\.js\) 400 \+ GPU or browser catching up 180/);
  const g = { gap: 700, usual: 14, work: [], draw: 5, programs: 0, textures: 0 };
  assert.match(describe(g), /downloads unpacking or GPU catching up 681/);
});

test('cancel drops a launch without a report', () => {
  let t = 0;
  const R = createLoadReport(null, () => t);
  R.start('x'); R.frame(); t += 500; R.cancel();
  assert.equal(R.frame(), null);
  assert.equal(R.recording, false);
});
