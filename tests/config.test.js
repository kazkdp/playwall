import test from 'node:test';
import assert from 'node:assert/strict';
import { WALL, validateWall, VERSION } from '../src/core/config.js';
test('default wall uses positive finite metre dimensions', () => assert.equal(validateWall(WALL), true));
test('rejects invalid dimensions', () => {
  for (const width of [0, -1, Infinity, NaN, '1']) assert.equal(validateWall({...WALL, width}), false);
});
test('version is a semantic version', () => assert.match(VERSION, /^\d+\.\d+\.\d+(?:-dev)?$/));
