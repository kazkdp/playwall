// Unit tests for Throw!'s open-sheet origami roster, patterns, SDK setup & sketchbook outlines.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  SPECIES, HERO_SPECIES, GLB_HERO_SPECIES, isHero, ALL_MESH_KEYS, BASE_RADIUS, OUTLINES, SPECIES_PAT_ID, accentColorFor,
} from '../src/games/throw/paper-roster.js';
import { HERO_ROSTER, HERO_SEQUENCE } from '../src/games/throw/hero-roster.js';

const THROW_DIR = new URL('../src/games/throw/', import.meta.url).pathname;
const ROOT_DIR = new URL('../', import.meta.url).pathname;

test('Throw! has all 14 small species plus 3 procedural keys & all 9 GLB Heroes (including walkers & wolf pack)', () => {
  assert.equal(SPECIES.length, 14);
  assert.deepEqual(HERO_SPECIES, ['dragon', 'koi', 'phoenix']);
  const expected9 = [
    'dragon', 'trex', 'koi', 'phoenix', 'wolf',
    'hammerhead', 'whale', 'owl', 'turtle',
  ];
  assert.deepEqual(GLB_HERO_SPECIES, expected9);
  assert.deepEqual(HERO_SEQUENCE, expected9);
  const models = readdirSync(join(THROW_DIR, 'assets')).filter(f => f.endsWith('.glb'));
  assert.deepEqual(models.sort(), expected9.map(id => HERO_ROSTER[id].file).sort());
  for (const kind of ['plane', 'butterfly', 'crane', 'manta', 'bat', 'dragonfly', 'jellyfish', 'pterodactyl', 'shuriken', 'hummingbird', 'bee', 'goldfish', 'flyingfish', 'tropicbird']) {
    assert.ok(SPECIES.includes(kind), `missing species ${kind}`);
    assert.ok(OUTLINES[kind], `missing sketchbook outline for ${kind}`);
    assert.ok(BASE_RADIUS[kind] > 0, `missing BASE_RADIUS for ${kind}`);
    assert.equal(typeof SPECIES_PAT_ID[kind], 'number', `missing pattern ID for ${kind}`);
  }
  for (const hero of HERO_SPECIES) {
    assert.ok(ALL_MESH_KEYS.includes(`${hero}Head`), `missing ${hero}Head`);
    assert.ok(ALL_MESH_KEYS.includes(`${hero}Seg`), `missing ${hero}Seg`);
  }
  for (const hero of GLB_HERO_SPECIES) {
    assert.ok(isHero(hero), `isHero(${hero}) must be true`);
    assert.ok(HERO_ROSTER[hero], `missing HERO_ROSTER[${hero}]`);
    assert.ok(existsSync(join(THROW_DIR, 'assets', HERO_ROSTER[hero].file)), `missing asset ${HERO_ROSTER[hero].file}`);
    assert.equal(OUTLINES[hero].sections.length, 4, `${hero} outline has 4 colourable sections`);
    assert.ok(BASE_RADIUS[hero] > 0, `missing BASE_RADIUS for ${hero}`);
    assert.equal(typeof SPECIES_PAT_ID[hero], 'number', `missing pattern ID for ${hero}`);
  }
  assert.ok(OUTLINES.wolfPup?.fill?.length >= 1, 'wolfPup pack outline exists');
  assert.ok(BASE_RADIUS.wolfPup > 0, 'wolfPup has BASE_RADIUS');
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
