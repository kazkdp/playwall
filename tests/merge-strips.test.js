// The hub's neon is drawn with merged strips (Kas 2026-12-15: lighten the
// home wall). Merging must keep every strip's triangles pointing at its own
// vertices.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BufferGeometry, BufferAttribute } from '@iwsdk/core';
import { mergeStrips } from '../src/play/glass-wall.js';

const tri = (x, a) => {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array([x, 0, 0, x + 1, 0, 0, x, 1, 0]), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array([1, 1, 1, a, 1, 1, 1, a, 1, 1, 1, a]), 4));
  g.setIndex([0, 1, 2]);
  return g;
};

test('merged strips keep their own vertices, colours and order', () => {
  const m = mergeStrips([tri(0, .5), tri(5, 1)]);
  assert.equal(m.attributes.position.count, 6);
  assert.deepEqual([...m.index.array], [0, 1, 2, 3, 4, 5]);
  assert.equal(m.attributes.position.getX(m.index.array[3]), 5, 'second strip points at its own vertices');
  assert.equal(m.attributes.color.getW(0), .5);
  assert.equal(m.attributes.color.getW(3), 1);
});
