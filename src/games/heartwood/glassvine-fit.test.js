import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { glassvineFit, shootBase } from './glassvine-fit.js';
import { computeRackLayout } from './layout.js';
import { placeTree, heartJet, seedRadius, SEED_HALF, standInTrunk } from './tree/shape.js';
import { gardenPaths } from './vines.js';
import { SOIL_TIME, FORK_TIME, TRAVEL } from './vine-routes.js';

const openings=[[.6,.4],[1.1,.66],[1.85,1.3],[1.2,1.2],[1.5,1.5],[1.8,1.8],[.6,1.8],
  [.7,1.6],[.819,.639],[.82,.639],[.82,.64],[1.18,1.3],[1.34,.92],[2.8,.4],[2.8,1.8]];

test('the jet enters the actual hollow and hits the seed at every tree scale',async()=>{
  const file=await readFile(new URL('./art/trunk.glb',import.meta.url));
  const {scene}=await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.length),'');
  const baked=scene.getObjectByName('HeartwoodTrunk').geometry;
  const ray=new Raycaster(), p=new Vector3(), front=new Vector3(0,0,-1);
  const material=new MeshBasicMaterial({side:DoubleSide});
  for(const geometry of [baked,standInTrunk().geometry]) {
    const tree=new Mesh(geometry,material);
    for(const height of [2.2,2.6,3.1]) {
      const place=placeTree({floorY:-1.4,ceilY:height-1.4});
      const {scale,seed,landing,pourLip}=place;
      for(const name of ['Heart','HeartBack']) {
        const anchor=place.toWall(scene.getObjectByName(name).position);
        assert.ok(anchor.distanceTo(name==='Heart'? place.heart : place.heartBack)<.0001);
      }
      assert.ok(landing.z<place.heart.z && landing.z>place.heartBack.z);
      tree.position.copy(place.base);
      tree.scale.setScalar(scale);
      tree.updateMatrixWorld();
      for(let i=0;i<=20;i++) {
        heartJet(pourLip,landing,i/20,p);
        if(i===0) assert.ok(p.distanceTo(pourLip)<1e-6);
        if(i===20) assert.ok(p.distanceTo(landing)<1e-6);
        ray.set(p,front);
        const hit=ray.intersectObject(tree)[0];
        assert.ok(hit && hit.distance>.015,'jet clips the bark at '+[i,scale]);
        const u=(p.y-seed.y)/(scale*SEED_HALF);
        const gap=Math.hypot(p.x-seed.x,p.z-seed.z)-scale*seedRadius(u);
        if(i<20) assert.ok(gap>0,'jet passes through the seed');
        else assert.ok(gap<=0 && gap>-.002,'jet ends at the surface');
      }
    }
    geometry.dispose();
  }
  material.dispose();
});

test('the final tilt stays behind every rack, including the next puzzle',()=>{
  const {pourLip}=placeTree();
  // The airborne tube is tilted about Z at .49 scale, with 34.5 mm radius.
  for(const [w,h] of openings) for(let count=3;count<=8;count++) {
    for(const s of computeRackLayout(count,w,h).slots) {
      assert.ok(pourLip.z+.49*.0345 < s.z-s.scale*.0345);
    }
  }
});

test('parked glass leaves both eyes a view of the seed on raised and floor-mounted walls',()=>{
  for(const [w,h] of openings) for(const floorY of [-1.4,-h/2]) {
    const {seed}=placeTree({floorY,ceilY:floorY+2.6});
    for(let count=3;count<=8;count++) for(const height of [1.1,1.35,1.6,1.75]) {
      const eyeY=floorY+height;
      const {slots}=computeRackLayout(count,w,h,eyeY);
      for(const eyeX of [-.032,.032]) for(const eyeZ of [.9,1.2,1.55]) for(const s of slots) {
        const t=(eyeZ-s.z)/(eyeZ-seed.z);
        const y=eyeY+(seed.y-eyeY)*t;
        if(y<s.y-.114*s.scale || y>s.y+.136*s.scale) continue;
        const gap=Math.abs(eyeX+(seed.x-eyeX)*t-s.x)-.0345*s.scale;
        assert.ok(gap>0,'blocked seed at '+[w,h,count,eyeX,eyeY,eyeZ]);
        if(w>=1.2 && h>=.9) assert.ok(gap>.074*t,'blocked sprout at '+[w,h,count]);
      }
    }
  }
});

test('vine travel starts at the shared base after the heart and ends at its own pendant',()=>{
  for(const [w,h] of openings) for(const {side,shoots} of gardenPaths(w,h)) {
    const {soil}=glassvineFit(w,h);
    for(const {route,path} of shoots) {
      if(!route) continue;
      assert.ok(route.getPointAt(0).distanceTo(soil)<1e-6);
      assert.equal(route.pulseAt(SOIL_TIME),0);
      for(const u of [.12,.38,.72,.95]) {
        assert.ok(route.getPointAt(route.riseEnd*u).distanceTo(route.climb.getPointAt(u))<1e-6);
      }
      assert.equal(route.pulseAt(FORK_TIME),route.riseEnd);
      assert.ok(route.getPointAt(route.riseEnd).distanceTo(shootBase(w,h,side))<.004);
      let last=0;
      for(let i=1;i<=256;i++) {
        const d=route.pulseAt(SOIL_TIME+(TRAVEL-SOIL_TIME)*i/256);
        assert.ok(d>last);
        last=d;
      }
      assert.equal(last,1);
      assert.ok(route.getPointAt(last).distanceTo(path.getPointAt(1))<1e-6);
    }
  }
});
