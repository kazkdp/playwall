// Unit tests for Throw!'s open-sheet origami roster, patterns, SDK setup & sketchbook outlines.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  SPECIES, HERO_SPECIES, GLB_HERO_SPECIES, isHero, ALL_MESH_KEYS, BASE_RADIUS, SPECIES_PAT_ID, accentColorFor,
} from '../src/games/throw/paper-roster.js';
import { HERO_ROSTER, HERO_SEQUENCE } from '../src/games/throw/hero-roster.js';

import { makeSpread, layoutPage, nextPeel } from '../src/games/throw/spreads.js';
import { illustrations, storyPartCount } from '../src/games/throw/living-page.js';
import { visitors } from '../src/games/throw/paper-trial.js';

const THROW_DIR = new URL('../src/games/throw/', import.meta.url).pathname;
const ROOT_DIR = new URL('../', import.meta.url).pathname;

test('Throw! has all 11 small species plus 3 procedural keys & all 9 GLB Heroes (including walkers & wolf pack)', () => {
  assert.equal(SPECIES.length, 11);
  assert.deepEqual(HERO_SPECIES, ['dragon', 'koi', 'phoenix']);
  const expected9 = [
    'dragon', 'trex', 'koi', 'phoenix', 'wolf',
    'hammerhead', 'whale', 'owl', 'turtle',
  ];
  assert.deepEqual(GLB_HERO_SPECIES, expected9);
  assert.deepEqual(HERO_SEQUENCE, expected9);
  const models = readdirSync(join(THROW_DIR, 'assets')).filter(f => f.endsWith('.glb'));
  assert.deepEqual(models.sort(), expected9.map(id => HERO_ROSTER[id].file).sort());
  for (const kind of ['plane', 'butterfly', 'crane', 'manta', 'bat', 'dragonfly', 'jellyfish', 'pterodactyl', 'shuriken', 'hummingbird', 'goldfish']) {
    assert.ok(SPECIES.includes(kind), `missing species ${kind}`);
    assert.ok(illustrations[kind], `missing sketchbook outline for ${kind}`);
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
    assert.ok(illustrations[hero], 'missing story drawing for '+hero);
    assert.ok(BASE_RADIUS[hero] > 0, `missing BASE_RADIUS for ${hero}`);
    assert.equal(typeof SPECIES_PAT_ID[hero], 'number', `missing pattern ID for ${hero}`);
  }
  assert.ok(illustrations.wolfPup, 'wolfPup pack outline exists');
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

test('Spreads introduce one-hit targets first and include every playable design', () => {
  const pages = Array.from({length:12},(_,i)=>makeSpread(i+1));
  assert.equal(pages[0].length,5);
  assert.equal(pages[0].filter(s=>s.kind==='hare').length,3);
  assert.ok(pages.slice(0,2).flat().every(s=>!isHero(s.kind)));
  assert.equal(pages[2].filter(s=>isHero(s.kind)).length,1);
  assert.deepEqual(pages[10].filter(s=>isHero(s.kind)).map(s=>s.kind),['dragon','turtle']);
  const kinds = new Set(pages.flat().map(s=>s.kind));
  for(const kind of [...SPECIES,...HERO_SEQUENCE,...Object.keys(visitors),'oarfish','kiteRay','wolfPup']){
    assert.ok(kinds.has(kind),kind+' is missing');
  }
  assert.ok(pages.flat().some(s=>s.kind==='whale' && s.paperWhale));
  assert.ok(pages.flat().some(s=>s.kind==='whale' && !s.paperWhale));
  for(const retired of ['tropicbird','toucan','stoat','glider','seahorse','bee','flyingFish','octopus','mantis']){
    assert.ok(!kinds.has(retired) && !SPECIES.includes(retired));
  }
});

test('Automatic arrivals reserve a place until painted, including during peel and launch', () => {
  const list=Array.from({length:5},(_,flock)=>({slot:{flock},state:'wait',queued:true}));
  for(const state of ['peel','out','fly']){
    const f=nextPeel(list,3);
    assert.ok(f);
    f.queued=false;
    f.state=state;
  }
  assert.equal(nextPeel(list,3),undefined);
  list[2].state='hit';
  const fourth=nextPeel(list,3);
  assert.equal(fourth,list[3]);
  fourth.queued=false;
  assert.equal(nextPeel(list,3),undefined);
  list[0].state='done';
  assert.equal(nextPeel(list,3),list[4]);
  list.forEach(f=>f.state='done');
  assert.equal(nextPeel(list,3),undefined);
});

test('Every four-hit illustration receives all four independently painted sections', () => {
  const g={scale(){},translate(){},rotate(){}};
  for(const kind of [...HERO_SEQUENCE,'oarfish','kiteRay']){
    const zones = new Set();
    illustrations[kind]((_box,_pivot,_motion,paint)=>paint(g),{
      cut:zone=>zones.add(zone),dot(){},fill(){},
    });
    assert.deepEqual([...zones].sort(),[0,1,2,3],kind);
  }
});

test('Later animals return to their slot only after their final hit', async () => {
  const { Vector3 } = await import('@iwsdk/core');
  const { createMotionPicker, flourish } = await import('../src/games/throw/paper-motion.js');
  const pickMotion = createMotionPicker();
  const stamp = new Vector3(.43, -.21, .014);
  const small = SPECIES.filter(kind => kind !== 'plane' && kind !== 'shuriken');
  for (const kind of [...small, 'wolfPup', ...HERO_SEQUENCE]) {
    const hits = isHero(kind) ? 4 : 1;
    const f = { kind, heroCfg: HERO_ROSTER[kind], retRollDir: -1, pos: stamp.clone() };
    for (let i=1; i<=hits; i++) {
      const last = f.reaction;
      f.sectionsHit = i;
      pickMotion(f);
      assert.ok(f.reaction && last !== f.reaction, kind);
      assert.equal(Boolean(f.route), i === hits, kind);
    }
    // A return offset must not kick the animal away from either endpoint.
    for (const k of [0, 1]) {
      f.pos.copy(stamp);
      flourish(f,k);
      assert.ok(f.pos.distanceTo(stamp) < 1e-6, kind);
    }
  }
});

test('Three independent moving paper rigs retain reachable zones through turns and leave together', async () => {
  const { Group, Quaternion, Vector3 } = await import('@iwsdk/core');
  const { createRibbon } = await import('../src/games/throw/ribbon-dragon.js');
  const parent = new Group();
  const rigs = ['oarfish','kiteRay','dragon'].map(kind=>createRibbon(parent,kind));
  const f = {
    pos:new Vector3(), quat:new Quaternion(), scale:.95, phase:.6, hitPulse:0, state:'fly',
    zoneReveal:[1,1,1,1], zoneTint:[0x112233,0xee3300,0x22aaff,0x44dd22], zoneRainbow:[],
  };
  for(let frame=0;frame<125;frame++){
    const t=frame/72;
    f.pos.set(Math.sin(t*2),.17*Math.cos(t*3),Math.cos(t*2));
    f.quat.setFromAxisAngle(new Vector3(0,1,0),t*2+Math.PI/2);
    for(const rig of rigs) rig.update(f,f.scale,t,1/72);
  }
  for(const rig of rigs) {
    const {hitSpheres,zoneOrigins}=rig.bounds;
    assert.ok(hitSpheres.every(s=>s.r>0 && Number.isFinite(s.pos.length())));
    for(const [zone,origin] of zoneOrigins.entries()){
      assert.ok(hitSpheres.some(s=>s.zone===zone && s.pos.equals(origin)));
    }
  }
  assert.equal(parent.children.length,rigs.length);
  for (const mesh of parent.children) assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));
  rigs.forEach(rig=>rig.dispose());
  assert.equal(parent.children.length,0);
});

test('The hare bounds along the floor, stops between pairs of hops and stays hittable', async () => {
  const { visitors, createVisitorRenderer } = await import('../src/games/throw/paper-trial.js');
  const { Group } = await import('@iwsdk/core');
  const hare = visitors.hare;
  assert.ok(hare.walkSpeed > 0 && !hare.flight);
  assert.ok(hare.hop(.18) > 0 && hare.hop(.66) > 0);
  assert.equal(hare.hop(.42),0);
  assert.equal(hare.hop(1.15),0);
  const renderer = createVisitorRenderer(new Group());
  const bounds = renderer.bounds('hare');
  assert.equal(bounds.min.y,0);
  for (const [y,z,r] of hare.targets) {
    assert.ok(y >= bounds.min.y && y <= bounds.max.y && z >= bounds.min.z && z <= bounds.max.z && r > 0);
  }
  renderer.dispose();
});

test('Authored and remixed spreads have distinct reachable slots, including with unavailable GLBs', () => {
  for (const available of [HERO_SEQUENCE,['dragon']]) for (let n=1;n<=48;n++) {
    const items=makeSpread(n,available);
    assert.ok(items.length>=5 && items.length<=10);
    const schools = new Map();
    for(const item of items) {
      assert.ok(storyPartCount([item])>0,item.kind);
      if (HERO_SEQUENCE.includes(item.kind) && !item.paperWhale) assert.ok(available.includes(item.kind));
      if (visitors[item.kind] || isHero(item.kind)) {
        if(schools.has(item.kind)) assert.equal(schools.get(item.kind),item.flock);
        schools.set(item.kind,item.flock);
      }
    }
    for (const [width,height] of [[2.4,1.4],[2,1.5],[3,1.4]]) {
      const slots = layoutPage(items,width,height);
      assert.deepEqual(slots.map(s=>s.kind),items.map(s=>s.kind));
      for (const s of slots) {
        assert.ok(s.storyDelay>0 && s.storyDelay<1);
        assert.ok(Math.abs(s.x)>s.r && Math.abs(s.x)+s.r < width*.47);
        assert.ok(Math.abs(s.y)+s.r < height*.44);
        assert.ok(s.x+s.r < width*.275 || s.y+s.r < height*.26, s.kind+' overlaps score');
        for (const other of slots.slice(0,s.id)) {
          assert.ok(Math.hypot(s.x-other.x,s.y-other.y)>s.r+other.r, s.kind+' overlaps '+other.kind);
        }
      }
    }
  }
});
