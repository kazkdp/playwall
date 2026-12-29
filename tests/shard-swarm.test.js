import test from 'node:test';
import assert from 'node:assert/strict';
import { Group } from 'three';
import pod from '../src/games/shard-swarm/game.js';
import { createObstacleDirector } from '../src/games/shard-swarm/obstacles.js';

test('hold, release, tracking loss, left volley, dual priority and replay',()=>{
  const game=pod.create({group:new Group(),PW:2.3,PH:1.48});
  const state=game.state;
  let t=0;
  function step(n,right,left) {
    const hands=[];
    for(const [id,z] of [['right',right],['left',left]]) if(z)
      hands.push({id,shape:{palm:{x:id==='right'?.24:-.24,y:-.14,z},normal:{x:0,y:0,z:-1},curl:.03}});
    for(let i=0;i<n;i++) game.update(1/90,t+=1/90,[],hands);
  }
  game.startNewRun();
  step(90,1);
  assert.equal(state.shotsFired,0);
  step(38,.91);
  assert.equal(state.shotsFired,1);
  assert.equal(state.totalHits,1);
  step(90,1);
  step(5);
  step(20,.89,1);
  assert.equal(state.shotsFired,1);
  step(1,.89,.9);
  assert.equal(state.shotsFired,2);
  step(90,1,1);
  step(4,.89,1);
  step(22,.89,.89);
  assert.equal(state.megaShots,1);
  assert.equal(state.shotsFired,3);
  step(3500);
  assert.equal(state.phase,'gameover');
  step(90,1);
  step(35,.9);
  assert.equal(state.phase,'playing');
  game.dispose();
});

test('blast clears nearby pack, leaves distant machines and resets correctly',()=>{
  const director=createObstacleDirector({group:new Group(),occludedParent:new Group(),PW:2,PH:1.5});
  let hits=0,bursts=0;
  const events={onCrystalHit(){hits++},onBurst(){bursts++}};
  for(const [i,b] of director.magnetTargets.slice(1,4).entries())
    Object.assign(b,{active:true,size:1,x:i*.8,y:0,z:-2});
  assert.ok(director.testOrbHits({prevX:0,prevY:0,prevZ:0,x:0,y:0,z:-3,radius:.14,power:1},events));
  assert.equal(hits,2);
  assert.equal(bursts,1);
  director.resetForRun();
  assert.ok(director.magnetTargets.every(b=>!b.active));
  director.dispose();
});
