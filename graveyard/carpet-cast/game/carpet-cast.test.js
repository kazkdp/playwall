import test from 'node:test';
import assert from 'node:assert/strict';
import { Bone, Box3, Group, Skeleton, SkinnedMesh, Vector3 } from 'three';
import { survey, clear } from './placement.js';
import { layout } from './lift/layout.js';
import { handMask } from './hand-mask.js';
import { anatomy, lengths } from './creatures.js';

const V=(...xyz)=>new Vector3(...xyz);
const eye=V(0,.24,1.62);
const room={glassZ:-.025};
const area={width:1.1,height:.66,floorY:-1.35,ceilY:1.12,x0:-2,x1:2,z0:.15,z1:3};

test('world boxes on a rotated wall, delayed planes, obstructed and completely blocked floor',()=>{
  const group=new Group();group.rotation.y=Math.PI/2;group.position.set(2,1.35,1);
  const s=survey(group,{...room,furniture:()=>[{min:[2.4,0,.84],max:[3.2,.7,1.16]}]},area);
  assert.equal(clear(s,0,-1,.65,.24,true),false);
  s.boxes.push(new Box3(V(-3,-2,0),V(3,.22,3)));
  assert.equal(layout(s,eye),null);
  const planes=[[group,{orientation:'vertical',polygon:[V(-2,0,.6),V(2,0,.6)]}]];
  const late=survey(group,room,area,planes);
  assert.ok(!clear(late,0,-1,.6,.3,true));
});

test('indexed surfaces contain finite data and valid attributes',()=>{
  for(const kind of Object.keys(lengths)){
    const g=anatomy(kind);
    for(const attr of Object.values(g.attributes)){
      assert.ok(attr.array.every(Number.isFinite));
      assert.equal(attr.count,g.attributes.position.count);
    }
    assert.ok(g.index.array.every(i=>i<g.attributes.position.count));
    assert.ok(g.boundingSphere.radius<.86);
    g.dispose();
  }
});

test('hand tracking can start late, switch devices and exit without changing SDK resources',()=>{
  const hand={},overlay=handMask({input:{xr:{visualAdapters:{hand}}}});
  const hands=[{id:'right',hand:true,shape:{}}];
  overlay.update(hands);
  function connect(){
    const model=new Group(),skin=new SkinnedMesh();
    skin.bind(new Skeleton([new Bone()]));
    model.add(skin);
    hand.right={visual:{model}};
    return model;
  }
  const first=connect(),[skin]=first.children;
  let freed=false;
  for(const item of [skin.geometry,skin.material])item.addEventListener('dispose',()=>{freed=true;});
  overlay.update(hands);overlay.update(hands);
  const mask=first.children[1];
  assert.equal(first.children.length,2);
  assert.ok(mask.visible&&mask.skeleton===skin.skeleton);
  overlay.update([]);
  assert.ok(!mask.visible);
  overlay.update([{id:'right',hand:false}]);
  assert.ok(!mask.visible);
  const second=connect();
  overlay.update(hands);
  assert.ok(!mask.parent&&second.children.length===2);
  overlay.dispose();
  assert.equal(second.children.length,1);
  assert.ok(!freed&&skin.visible);
});
