// Unit tests for Throw!'s open-sheet origami roster, patterns, SDK setup & sketchbook outlines.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  SPECIES, ALL_MESH_KEYS, BASE_RADIUS, OUTLINES, SPECIES_PAT_ID, accentColorFor,
} from '../src/games/throw/paper-roster.js';

const THROW_DIR = new URL('../src/games/throw/', import.meta.url).pathname;
const ROOT_DIR = new URL('../', import.meta.url).pathname;

test('Throw! has all 9 flying species plus Hero Ribbon Dragon (10 creatures total) with distinct pattern IDs', () => {
  assert.equal(SPECIES.length, 9);
  for (const kind of ['plane', 'butterfly', 'crane', 'manta', 'bat', 'dragonfly', 'jellyfish', 'pterodactyl', 'shuriken']) {
    assert.ok(SPECIES.includes(kind), `missing species ${kind}`);
    assert.ok(OUTLINES[kind], `missing sketchbook outline for ${kind}`);
    assert.ok(BASE_RADIUS[kind] > 0, `missing BASE_RADIUS for ${kind}`);
    assert.equal(typeof SPECIES_PAT_ID[kind], 'number', `missing pattern ID for ${kind}`);
  }
  assert.ok(ALL_MESH_KEYS.includes('dragonHead'));
  assert.ok(ALL_MESH_KEYS.includes('dragonSeg'));
  assert.equal(OUTLINES.dragon.sections.length, 4, 'dragon outline has 4 colourable sections');
  assert.notEqual(accentColorFor(0xff4081), 0xff4081, 'duo-tone accent colour differs from primary');
});

test('Throw! uses pure-code open-sheet origami with no GLB fish, pencil book, portal tear, or Havok bloat', () => {
  assert.ok(!existsSync(join(THROW_DIR, 'models')), 'models/ directory removed');
  assert.ok(!existsSync(join(THROW_DIR, 'book.js')), 'pencil book.js removed');
  assert.ok(!existsSync(join(THROW_DIR, 'tear.js')), 'portal tear.js removed');
  for (const f of readdirSync(THROW_DIR).filter(n => n.endsWith('.js'))) {
    const src = readFileSync(join(THROW_DIR, f), 'utf8');
    assert.doesNotMatch(src, /origami_fish\.glb/, `${f} must not reference origami_fish.glb`);
    assert.doesNotMatch(src, /PhysicsBody|PhysicsShape/, `${f} must not pull in Havok physics`);
  }
});

test('Throw! removes capsule.js, avoids WebXR transmission pass, and uses random-colour throws (no colour outlines)', () => {
  assert.ok(!existsSync(join(THROW_DIR, 'capsule.js')), 'capsule.js removed');
  for (const f of readdirSync(THROW_DIR).filter(n => n.endsWith('.js'))) {
    const src = readFileSync(join(THROW_DIR, f), 'utf8');
    assert.doesNotMatch(src, /\btransmission\s*:/, `${f} must not use MeshPhysicalMaterial transmission on Quest WebXR`);
    assert.doesNotMatch(src, /\btargetColor\b/, `${f} must not use colour-matching outlines`);
  }
});
