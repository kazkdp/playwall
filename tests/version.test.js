import test from 'node:test';
import assert from 'node:assert/strict';
import { latestBuild, reloadIfStale } from '../src/version.js';
const fakeWin = () => { const store = new Map(); return { replaced: null, location: { pathname: '/playwall/', replace(u) { this.parent.replaced = u; } }, sessionStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) } }; };
test('reads the build id from version.json, null on any failure', async () => {
  assert.equal(await latestBuild(async () => ({ ok: true, json: async () => ({ build: 'abc' }) })), 'abc');
  assert.equal(await latestBuild(async () => ({ ok: false })), null);
  assert.equal(await latestBuild(async () => { throw Error('offline'); }), null);
});
test('a stale page reloads once per new build, with a fresh address', () => {
  const w = fakeWin(); w.location.parent = w;
  assert.equal(reloadIfStale(w, 'new1'), true);
  assert.equal(w.replaced, '/playwall/?v=new1');
  w.replaced = null;
  assert.equal(reloadIfStale(w, 'new1'), false); // never loops
  assert.equal(reloadIfStale(w, null), false);
  w.location.search = '?sharp=1&v=new1';
  reloadIfStale(w, 'new2');
  assert.equal(w.replaced, '/playwall/?sharp=1&v=new2'); // what was asked for stays
});
