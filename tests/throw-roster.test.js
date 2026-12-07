// Unit tests for Throw!'s open-sheet origami roster, patterns, SDK setup & sketchbook outlines.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Vector3 } from '@iwsdk/core';
import {
  SPECIES, HERO_SPECIES, GLB_HERO_SPECIES, isHero, ALL_MESH_KEYS, BASE_RADIUS, OUTLINES, SPECIES_PAT_ID, accentColorFor,
} from '../src/games/throw/paper-roster.js';
import {
  HERO_ROSTER, HERO_SEQUENCE, WOLF_PACK_CAPACITY, isFloorWalkerHero, deriveHitSpheres, deriveZoneOrigins,
} from '../src/games/throw/hero-roster.js';

const THROW_DIR = new URL('../src/games/throw/', import.meta.url).pathname;

test('Throw! has all 9 flying species plus 3 procedural keys & all 11 interleaved GLB Heroes with 4-section outlines', () => {
  assert.equal(SPECIES.length, 9);
  assert.deepEqual(HERO_SPECIES, ['dragon', 'koi', 'phoenix']);
  assert.deepEqual(GLB_HERO_SPECIES, [
    'dragon', 'trex', 'koi', 'mantis', 'phoenix', 'wolf',
    'hammerhead', 'octopus', 'whale', 'owl', 'turtle',
  ]);
  assert.deepEqual(HERO_SEQUENCE, GLB_HERO_SPECIES);
  for (const kind of ['plane', 'butterfly', 'crane', 'manta', 'bat', 'dragonfly', 'jellyfish', 'pterodactyl', 'shuriken']) {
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
  assert.ok(OUTLINES.wolfPack?.fill?.length >= 1, 'wolfPack outline exists');
  assert.ok(BASE_RADIUS.wolfPack > 0, 'wolfPack BASE_RADIUS exists');
  assert.equal(isHero('wolfPack'), false, 'pack wolves are 1-hit companions, not 4-zone Heroes');
  assert.notEqual(accentColorFor(0xff4081), 0xff4081, 'duo-tone accent colour differs from primary');
});

test('Throw! Pass 2 floor walkers have tailored GPU walking rigs, vertical4/spine4 hitboxes & 5-wolf pack config', () => {
  const expectedWalkers = {
    trex: { rig: 'walk_biped', zoneMode: 'vertical4' },
    mantis: { rig: 'walk_stilt', zoneMode: 'vertical4' },
    octopus: { rig: 'walk_tentacle', zoneMode: 'vertical4', zoneVariant: 'octopus' },
    wolf: { rig: 'walk_quad', zoneMode: 'spine4', hasPack: true, packCount: 5, packScale: 0.36 },
  };
  for (const [id, spec] of Object.entries(expectedWalkers)) {
    assert.equal(isFloorWalkerHero(id), true, `${id} must be flagged as floorWalker`);
    const cfg = HERO_ROSTER[id];
    assert.equal(cfg.rig, spec.rig, `${id} rig mismatch`);
    assert.equal(cfg.zoneMode, spec.zoneMode, `${id} zoneMode mismatch`);
    if (spec.zoneVariant) assert.equal(cfg.zoneVariant, spec.zoneVariant);
    if (spec.hasPack) {
      assert.equal(cfg.hasPack, true);
      assert.equal(cfg.packCount, spec.packCount);
      assert.equal(cfg.packScale, spec.packScale);
    }
    const spheres = deriveHitSpheres(new Vector3(-0.6, 0, -0.9), new Vector3(0.6, 1.8, 0.9), cfg.zoneMode, cfg.zoneVariant, true);
    assert.equal(spheres.length, 5, `${id} has 5 hit spheres`);
    for (const sp of spheres) {
      assert.ok(sp.r >= 0.28 && sp.r <= 0.38, `${id} sphere radius ${sp.r} within 0.28..0.38 m`);
    }
    const origins = deriveZoneOrigins(new Vector3(-0.6, 0, -0.9), new Vector3(0.6, 1.8, 0.9), cfg.zoneMode, cfg.zoneVariant);
    assert.equal(origins.length, 4, `${id} has 4 zone origins`);
  }
  assert.equal(WOLF_PACK_CAPACITY, 5);
  assert.equal(isFloorWalkerHero('dragon'), false);
  assert.equal(isFloorWalkerHero('whale'), false);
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
