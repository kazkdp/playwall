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

test('Throw! has all 12 small species plus 3 procedural keys & all 9 GLB Heroes (including walkers & wolf pack)', () => {
  assert.equal(SPECIES.length, 12);
  assert.deepEqual(HERO_SPECIES, ['dragon', 'koi', 'phoenix']);
  const expected9 = [
    'dragon', 'trex', 'koi', 'phoenix', 'wolf',
    'hammerhead', 'whale', 'owl', 'turtle',
  ];
  assert.deepEqual(GLB_HERO_SPECIES, expected9);
  assert.deepEqual(HERO_SEQUENCE, expected9);
  const models = readdirSync(join(THROW_DIR, 'assets')).filter(f => f.endsWith('.glb'));
  assert.deepEqual(models.sort(), expected9.map(id => HERO_ROSTER[id].file).sort());
  for (const kind of ['plane', 'butterfly', 'crane', 'manta', 'bat', 'dragonfly', 'jellyfish', 'pterodactyl', 'shuriken', 'hummingbird', 'goldfish', 'tropicbird']) {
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

test('Ribbon dragon keeps four target zones on its curved spine and cleans up on exit', async () => {
  const { Group, Quaternion, Vector3 } = await import('@iwsdk/core');
  const { createRibbonDragon } = await import('../src/games/throw/ribbon-dragon.js');
  const parent = new Group();
  const ribbon = createRibbonDragon(parent);
  const f = {
    pos: new Vector3(), quat: new Quaternion(), scale: .97, phase: 0,
    hitPulse: 0, state: 'fly', zoneReveal: [0,0,0,0], zoneTint: [0,0,0,0], zoneRainbow: [],
  };
  for (let frame=0;frame<140;frame++) {
    const t=frame/72;
    f.pos.set(Math.sin(t), .16*Math.sin(t*3), Math.cos(t));
    f.quat.setFromAxisAngle(new Vector3(0,1,0), t+Math.PI/2);
    ribbon.update(f,f.scale,t,1/72);
  }
  const {hitSpheres,zoneOrigins} = ribbon.bounds;
  assert.deepEqual([...new Set(hitSpheres.map(s=>s.zone))], [0,1,2,3]);
  for (const [zone,local] of zoneOrigins.entries()) {
    const world = local.clone().multiplyScalar(f.scale).applyQuaternion(f.quat).add(f.pos);
    assert.ok(world.distanceTo(ribbon.centres[zone*8+4]) < 1e-6);
    assert.ok(hitSpheres.some(s=>s.zone===zone && s.pos.equals(local)));
  }
  ribbon.dispose();
  assert.equal(parent.children.length,0);
});

test('Throw! opens with the featured four, then admits one waiting paper animal per vacancy', async () => {
  const { firstPageVisitors, releaseVisitor, visitors, visitorArt } = await import('../src/games/throw/paper-trial.js');
  const { createMotionPicker } = await import('../src/games/throw/paper-motion.js');
  const pickMotion = createMotionPicker();
  const kinds = firstPageVisitors.map(s => s.kind);
  assert.deepEqual(kinds.slice(0,4), ['betta','comet','orchid','dragon']);
  assert.equal(new Set(kinds).size, kinds.length);
  for (const kind of Object.keys(visitors)) assert.ok(kinds.includes(kind), kind);
  const list = kinds.map((kind,i) => ({
    kind, visitor: visitors[kind], heroCfg: isHero(kind), walker: !!visitors[kind]?.walkSpeed,
    queued: i >= 4, state: i < 4 ? 'fly' : 'wait', t: -1,
  }));
  let hits = 0;
  for (const f of list) {
    assert.ok(OUTLINES[f.kind] || visitorArt[f.kind], 'missing stamp for '+f.kind);
    const opened = releaseVisitor(list);
    if (opened) {
      const next = list.find(x => x.state === 'wait' && !x.queued);
      assert.equal(next.t, 0);
      next.state = 'peel';
      assert.equal(releaseVisitor(list), false, 'peeling animals occupy a place');
      next.state = 'fly';
    }
    assert.equal(f.state,'fly');
    const count = f.heroCfg ? 4 : 1;
    for (let i=1; i<=count; i++) {
      f.sectionsHit = i;
      pickMotion(f);
      assert.equal(!!f.route, i===count, 'only a complete animal can start home');
      hits++;
    }
    f.state='return';
  }
  assert.equal(hits,28);
  assert.equal(releaseVisitor(list),false);
  assert.equal(releaseVisitor([{state:'done',queued:true}]),false);
});
