import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Group, Triangle, Vector3 } from 'three';
import { course } from './course.js';
import { LIMIT, race } from './race.js';
import { landmarks } from './landmarks.js';
import { RAIL, ribbonGeometry } from './ribbon.js';
import { DEPTH, PATCHES, profile, RUN } from './route.js';
import { LANE } from './track.js';

test('the rubber rails clear a full-lock car and the deck has one face at each location',()=>{
  assert.ok(LIMIT*LANE+.081<RAIL);
  const g=ribbonGeometry(), pos=g.attributes.position, idx=g.index;
  const seen=new Set(), tri=new Triangle();
  for(let i=0;i<idx.count;i+=3) {
    const points=[tri.a,tri.b,tri.c];
    points.forEach((v,j)=>v.fromBufferAttribute(pos,idx.getX(i+j)));
    assert.ok(tri.getArea()>1e-9);
    const key=points.map(v=>v.toArray().join(',')).sort().join('|');
    assert.ok(!seen.has(key),'overlapping rail triangles');
    seen.add(key);
    if(points.every(v=>v.y===0)) assert.ok(tri.getNormal(new Vector3()).y>.999);
  }
  g.dispose();
});

test('full lock gives one recoil, rearmed by leaving the rail',()=>{
  const hits=[], s=race(key=>{if(key==='rail') hits.push(s.railSide);});
  const player=s.cars[0];
  s.phase='racing';
  for (const rival of s.cars.slice(1)) rival.d-=10;
  function steer(drive,frames) {
    for(let i=0;i<frames;i++) s.update(1/90,{drive,touch:true});
  }
  steer(1,28);
  assert.ok(player.kick<0 && player.bounce>0);
  steer(1,86);
  assert.deepEqual(hits,[1]);
  steer(0,38);
  steer(-1,80);
  assert.deepEqual(hits,[1,-1]);
});

test('the bridge, tunnel and railway leave room for all lanes and a frog jump at every heat',()=>{
  const road=new Group(), update=landmarks(road,new Group());
  // 228 mm jump plus the helmet and some margin. The road deformation
  // moves the car and each cross-section together in road space.
  const space=new Box3(new Vector3(-RAIL,.002,-DEPTH-.102),new Vector3(RAIL,.398,-DEPTH+.102));
  const tri=new Triangle(), bounds=new Box3();
  function check(mesh) {
    if(!mesh.isMesh) return;
    const g=mesh.geometry;
    if(!g.boundingBox) g.computeBoundingBox();
    if(!bounds.copy(g.boundingBox).applyMatrix4(mesh.matrixWorld).intersectsBox(space)) return;
    const pos=g.attributes.position;
    for(let i=0;i<g.index.count;i+=3) {
      tri.a.fromBufferAttribute(pos,g.index.getX(i)).applyMatrix4(mesh.matrixWorld);
      tri.b.fromBufferAttribute(pos,g.index.getX(i+1)).applyMatrix4(mesh.matrixWorld);
      tri.c.fromBufferAttribute(pos,g.index.getX(i+2)).applyMatrix4(mesh.matrixWorld);
      assert.ok(!space.intersectsTriangle(tri),'scenery in the driving envelope');
    }
  }
  for(let heat=0;heat<4;heat++) {
    const length=course(heat,heat).gates.at(-1);
    for(const [a,b] of [PATCHES.bridge,PATCHES.tunnel,PATCHES.railway]) {
      for(let mark=a-.1;mark<=b+.1;mark+=.09) {
        const state={length,lap:heat,cars:[{d:mark*length/RUN}]};
        update(profile({},state),0);
        road.updateMatrixWorld();
        road.traverseVisible(check);
      }
    }
  }
});
