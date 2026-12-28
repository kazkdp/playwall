import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, SkinnedMesh, ShaderMaterial, NoBlending } from '@iwsdk/core';
import { disposeGame } from '../kit.js';
import ride from './game.js';
import { passthroughHands } from './hands.js';

test('mounted ride survives a complete play cycle, wind, replay and disposal',()=>{
  const group=new Group(), portal=[];
  const room={glassZ:-.018,setPortal:on=>portal.push(on)};
  const game=ride.create({PW:1.1,PH:.66,group,room});
  const s=game.state,t=s.table;
  function hand(p,active=false,z=0) {
    return {id:'right',x:t.x+p.x*t.scale,y:t.y+p.y*t.scale,z:room.glassZ+p.z*t.scale+z,active};
  }
  function advance(n,point) {
    const inputs=point?[point]:[];
    while (n-->0) game.update(1/72,s.time,[],inputs);
  }
  advance(65);
  const ruby=s.gems[0];
  advance(3,hand(ruby,true));
  advance(5,hand(ruby,true,.16));
  advance(8,hand(t.chest,true));
  assert.equal(s.phase,'count');
  const buffers=[];
  group.traverse(o=>{if (o.isInstancedMesh) buffers.push(o);});
  const inUse=buffers.length;
  assert.ok(inUse>0);
  let freed=0;
  for (const mesh of buffers) mesh.addEventListener('dispose',()=>freed++);
  advance(72*28);
  assert.ok(s.croc.gold);
  advance(72*6);
  assert.equal(s.phase,'prize');
  advance(2,hand(s.key));
  assert.ok(s.wind>0);
  advance(6,hand(t.chest));
  advance(8,hand(t.bell));
  assert.equal(s.run,1);
  assert.equal(s.score,0);
  const time=s.time;
  game.dispose();game.dispose();advance(1);
  assert.equal(s.time,time);
  assert.deepEqual(portal,[false,true]);
  disposeGame(group);
  assert.equal(freed,inUse);
});

test('hand masks follow SDK tracking, replacement and exit without changing the SDK skin',()=>{
  function trackedHand() {
    const model=new Group();
    const skin=new SkinnedMesh(undefined,new ShaderMaterial({
      uniforms:{outlineThickness:{value:.0012}},transparent:true,
    }));
    model.add(skin);
    return {visual:{model}};
  }
  const hand={left:trackedHand(),right:trackedHand()};
  const masks=passthroughHands({input:{xr:{visualAdapters:{hand}}}});
  const left=hand.left.visual.model, skin=left.children[0];
  assert.equal(masks.update(),2);
  const mask=left.children[1];
  assert.equal(mask.geometry,skin.geometry);
  assert.equal(mask.material.blending,NoBlending);
  assert.equal(mask.material.depthTest,true);
  assert.notEqual(skin.material.blending,NoBlending);
  left.visible=false;
  assert.equal(masks.update(),1);
  assert.equal(mask.visible,false);
  hand.left=trackedHand();
  assert.equal(masks.update(),2);
  assert.deepEqual(left.children,[skin]);
  hand.right.visual=null;
  assert.equal(masks.update(),1);
  masks.dispose();
  assert.equal(hand.left.visual.model.children.length,1);
});
