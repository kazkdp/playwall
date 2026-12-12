import test from 'node:test';
import assert from 'node:assert/strict';
import { order, match } from './orders.js';

test('introduce one station at a time before the VIP', () => {
  assert.deepEqual([1, 2, 3, 4, 5].map(order), [
    [0, 'B'],
    [1, 'I'],
    [0, 'BS'],
    [2, 'I'],
    [4, 'BTS'],
  ]);
});
test('split a combo over multiple visits to the bell', () => {
  assert.deepEqual(match('BTS', ['S']), { want: 'BT', wrong: false });
  assert.deepEqual(match('BT', ['I', 'B']), { want: 'T', wrong: true });
  assert.deepEqual(match('T', ['T']), { want: '', wrong: false });
});
test('extras never cancel a correct dish, toppings are an upgrade', () => {
  assert.deepEqual(match('I', ['S', 'T']), { want: '', wrong: true });
  assert.deepEqual(match('BI', ['T']), { want: 'B', wrong: false });
});
test('each order fits on the single tray, no duplicate glass or cone', () => {
  for (let i = 1; i <= 300; i++) {
    const [kind, want] = order(i);
    assert.ok([0, 1, 2, 4].includes(kind));
    assert.ok(want.length && want.length <= 3);
    assert.equal(new Set(want.replace('T', 'I')).size, want.length);
    assert.equal(match(want, ['S', 'T', 'B']).want, '');
  }
});
