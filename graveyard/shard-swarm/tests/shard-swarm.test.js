import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3, EqualStencilFunc, KeepStencilOp } from 'three';
import meta from '../src/games/shard-swarm/index.js';
import pod from '../src/games/shard-swarm/game.js';
import { createObstacleDirector } from '../src/games/shard-swarm/obstacles.js';

import { ENTRY, HEIGHT, R, passage, aimLane, blocksRoute } from '../src/games/shard-swarm/layout.js';

function wallGame(space, yaw=0) {
  const head=new Group(),group=new Group();
  group.position.set(.8,1.35,-1);
  group.rotation.y=yaw;
  const centre=-ENTRY;
  function locate(x,z){
    head.position.copy(group.localToWorld(new Vector3(x,.3,z)));
  }
  locate(0,1.5);
  const game=pod.create({group,head,PW:2.3,PH:1.48,space});
  let time=0;
  function tick(n,hands=[]) {
    for (let i=0;i<n;i++) game.update(1/90,time+=1/90,[],hands);
  }
  function walk(z) {
    const start=group.worldToLocal(head.position.clone()).z;
    for(let i=1;i<=100;i++){
      locate(0,start+(z-start)*i/100);
      tick(1);
    }
  }
  function shootGuard(){
    const palm=z=>[{id:'right',shape:{palm:{x:.2,y:-.1,z},normal:{x:0,y:0,z:-1},curl:.02}}];
    tick(240);
    assert.equal(game.state.phase,'ready');
    assert.equal(game.state.chamber.phase,'wall');
    assert.equal(game.state.chamber.unlocked,false);
    tick(90,palm(1));
    tick(48,palm(.88));
    assert.equal(game.state.totalHits,1);
    assert.equal(game.state.phase,'playing');
  }
  tick(4);
  return {game,head,group,centre,tick,walk,locate,shootGuard};
}

function setup() {
  const w=wallGame();
  w.shootGuard();
  assert.equal(w.game.state.chamber.phase,'outside');
  w.walk(w.centre);
  w.tick(110);
  assert.ok(w.game.state.chamber.active);
  return w;
}

test('hold, release, tracking loss, left volley, dual priority and replay',()=>{
  const {game,centre}=setup();
  const state=game.state;
  let t=0;
  function step(n,right,left) {
    const hands=[];
    for(const [id,z] of [['right',right],['left',left]]) if(z)
      hands.push({id,shape:{palm:{x:id==='right'?.24:-.24,y:HEIGHT/2-1.35-.14,z:centre-R+z},normal:{x:0,y:0,z:-1},curl:.03}});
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

test('normal wall launch, fixed placement through head motion, AR kill and physical entry',()=>{
  assert.ok(!meta.room && !meta.hideWallOutline);
  const {group,game,tick,head,centre,walk,shootGuard}=wallGame(undefined,1.13);
  const c=game.state.chamber;
  const aperture=group.getObjectByName('Shard Swarm PlayWall');
  const floor=group.getObjectByName('Shard Swarm floor');
  const origin=o=>o.getWorldPosition(new Vector3());
  const wall=origin(group);
  const target=group.localToWorld(new Vector3(0,.004-1.35,centre));
  assert.ok(origin(aperture).distanceTo(wall)<1e-6);
  assert.equal(aperture.geometry.parameters.width,2.3);
  assert.equal(aperture.geometry.parameters.height,1.48);
  assert.equal(floor.parent.visible,false);
  // Simulate PlaySystem.clipToWindow during unfold and hand-off to playing.
  for (const on of [true,false]) {
    group.traverse(o=>{
      if(!o.material) return;
      Object.assign(o.material,{stencilWrite:on,stencilRef:64,stencilFunc:EqualStencilFunc,stencilZPass:KeepStencilOp});
      o.material.userData.pwClip=on;
    });
    tick(2);
    assert.equal(aperture.visible,!on);
    if(on) assert.equal(floor.material.stencilFuncMask,255);
  }
  assert.equal(aperture.material.stencilRef,128);
  assert.equal(aperture.material.stencilWrite,true);
  assert.equal(floor.material.stencilRef,128);
  head.rotation.y=2.4;
  walk(.72); tick(60,[{active:true,id:'right'}]);
  assert.equal(c.phase,'wall');
  assert.ok(origin(aperture).distanceTo(wall)<1e-6);
  walk(1.5);
  shootGuard();
  assert.equal(floor.parent.visible,true);
  assert.ok(origin(floor).distanceTo(target)<1e-6);
  assert.deepEqual(game.state.lanes.map(l=>l.waves),[0,0]);
  for(const z of [.5,.15,-.3,-.8]){
    walk(z); tick(5);
    assert.equal(c.open,0);
    assert.equal(c.active,false);
    assert.ok(origin(floor).distanceTo(target)<1e-6);
    assert.ok(origin(aperture).distanceTo(wall)<1e-6);
  }
  assert.equal(c.phase,'walk');
  walk(centre);tick(130);
  assert.equal(c.open,1);
  assert.equal(c.active,true);
  assert.equal(aperture.visible,false);
  walk(1.35);
  assert.equal(aperture.visible,true);
  assert.ok(origin(floor).distanceTo(target)<1e-6);
  assert.ok(origin(aperture).distanceTo(wall)<1e-6);
  head.position.y=0;tick(1);
  assert.equal(c.active,false);
  head.position.y=1.65;tick(2);
  assert.ok(origin(floor).distanceTo(target)<1e-6);
  game.dispose();
  assert.equal(group.children.length,0);
});

test('real obstruction retains single wall play and never redirects the player',()=>{
  const area={scanned:true,gap:.32};
  const {game,tick,shootGuard,walk,centre}=wallGame(()=>area);
  const c=game.state.chamber;
  assert.ok(c.blocked && c.active);
  shootGuard();
  tick(240);
  assert.ok(c.blocked && c.active);
  assert.equal(c.phase,'wall');
  assert.equal(c.open,0);
  assert.ok(game.state.lanes[0].waves>=2);
  assert.equal(game.state.lanes[1].waves,0);
  walk(centre);tick(150);
  assert.equal(c.active,false);
  assert.equal(c.open,0);
  game.dispose();
});

test('left lane takes shots along -X, shares health and freezes outside the rear door',()=>{
  const {game,walk,centre,tick}=setup();
  const {state}=game;
  const hand=(x,id='left')=>({id,shape:{palm:{x,y:-.15,z:centre},normal:{x:-1,y:0,z:0},curl:.01}});
  game.startNewRun();
  tick(200);
  assert.deepEqual(state.lanes.map(l=>l.waves),[1,1]);
  tick(10,[hand(-.32)]);
  tick(1,[hand(-.42)]);
  assert.deepEqual(state.lanes.map(l=>l.shots),[0,1]);
  tick(90,[hand(-.31,'right')]);
  assert.ok(state.totalHits>0,'a left-facing volley intercepted a left crawler');
  tick(18,[hand(-.42,'right')]);
  assert.equal(state.lanes[1].shots,2);
  tick(24,[hand(-.32),hand(-.32,'right')]);
  tick(1,[hand(-.45),hand(-.45,'right')]);
  assert.equal(state.megaShots,1);
  assert.equal(state.lanes[1].shots,3);
  walk(centre+ENTRY+.6);
  assert.equal(state.chamber.phase,'outside');
  const snapshot=[state.distance,state.energy,state.shotsFired];
  tick(150,[hand(-.74)]);
  assert.deepEqual([state.distance,state.energy,state.shotsFired],snapshot);
  walk(centre);
  tick(2);
  assert.ok(state.distance>snapshot[0]);
  game.dispose();
});

test('pad needs entry across the sill and a pause at centre before arming',()=>{
  const p=passage();
  assert.equal(p.step(.8,R-.1,.02).phase,'clear');
  assert.equal(p.step(0,0,.02).fighting,false);
  p.interrupt();
  p.step(0,ENTRY+.2,.02);
  assert.equal(p.step(0,R-.1,.02).phase,'walk');
  assert.equal(p.step(.02,.01,.02).fighting,false);
  for(let i=0;i<70;i++) p.step(0,0,.02);
  assert.ok(p.s.fighting);
  assert.ok(p.step(.46,0,.02).warning>.9);
  assert.equal(p.step(.50,0,.02).fighting,false);
  assert.equal(p.step(0,-.61,.02).phase,'clear');
  assert.equal(aimLane(-1,0),1);
  assert.equal(aimLane(0,-1),0);
  assert.equal(aimLane(0,1),-1);
  assert.ok(blocksRoute({x:-2,z:1.7},{x:2,z:1.1}));
  assert.ok(!blocksRoute({x:-2,z:-2},{x:2,z:-2}));
});

test('simultaneous pushes into different mouths remain independent',()=>{
  const {game,tick,centre}=setup();
  tick(10);
  assert.equal(game.state.phase,'playing');
  const hands=depth=>[
    {id:'left',shape:{curl:0,palm:{x:-depth,y:-.15,z:centre},normal:{x:-1,y:0,z:0}}},
    {id:'right',shape:{curl:0,palm:{x:.2,y:-.15,z:centre-depth},normal:{x:0,y:0,z:-1}}},
  ];
  tick(85,hands(.32));
  tick(21,hands(.45));
  assert.equal(game.state.megaShots,0);
  assert.deepEqual(game.state.lanes.map(l=>l.shots),[1,1]);
  game.dispose();
});

test('a scanned room perimeter or partition crossing the route vetoes placement',async()=>{
  const {routeBlocked}=await import('../src/games/shard-swarm/placement.js');
  const group=new Group(),root=new Group();
  group.add(root); root.position.z=2;
  const entities=[];
  const world={getSystem:()=>({queries:{planeEntities:{entities}}})};
  const testRoute=()=>routeBlocked(world,root);
  const plane=(label,pairs)=>({object3D:new Group(),getValue:()=>({
    semanticLabel:label,orientation:label==='floor'?'horizontal':'vertical',
    polygon:pairs.map(([x,z,y=0])=>({x,z,y})),
  })});
  entities.push(plane('floor',[[-2,0],[2,0],[2,4],[-2,4]]));
  assert.equal(testRoute(),false);
  entities.push(plane('wall',[[-2,2],[2,2],[2,2,2],[-2,2,2]]));
  assert.equal(testRoute(),true);
  entities.pop();
  const meshes=world.getSystem().queries;
  meshes.meshEntities={entities:[{object3D:new Group(),getValue:(_,key)=>({
    isBounded3D:true,min:[-.1,0,2.9],max:[.1,.9,3.1]
  })[key]}]};
  assert.ok(routeBlocked({getSystem:()=>({queries:meshes})},root));
  entities[0]=plane('floor',[[-2,0],[2,0],[2,3.2],[-2,3.2]]);
  assert.equal(testRoute(),true);
});
