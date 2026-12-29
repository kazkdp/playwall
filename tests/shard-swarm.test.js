import test from 'node:test';
import assert from 'node:assert/strict';
import { Group } from 'three';
import pod from '../src/games/shard-swarm/game.js';
import { createObstacleDirector } from '../src/games/shard-swarm/obstacles.js';

import { ENTRY, HEIGHT, R, passage, aimLane, blocksRoute } from '../src/games/shard-swarm/layout.js';

function setup() {
  const head=new Group(),group=new Group();
  head.position.set(0,1.65,3.5);
  const game=pod.create({group,head,PW:2.3,PH:1.48,room:{setPortal(){}}});
  let time=0;
  function tick(n,hands=[]) {
    for (let i=0;i<n;i++) game.update(1/90,time+=1/90,[],hands);
  }
  const centre=3.5-ENTRY;
  tick(4);
  tick(44,[{id:'left',active:true}]);
  assert.equal(game.state.chamber.phase,'outside');
  function walk(z) {
    const start=head.position.z;
    for(let i=1;i<=100;i++){
      head.position.z=start+(z-start)*i/100;
      tick(1);
    }
  }
  walk(centre);
  tick(110);
  assert.ok(game.state.chamber.active);
  return {game,head,group,centre,tick,walk};
}

test('hold, release, tracking loss, left volley, dual priority and replay',()=>{
  const {game,centre}=setup();
  const state=game.state;
  let t=0;
  function step(n,right,left) {
    const hands=[];
    for(const [id,z] of [['right',right],['left',left]]) if(z)
      hands.push({id,shape:{palm:{x:id==='right'?.24:-.24,y:HEIGHT/2-.14,z:centre-R+z},normal:{x:0,y:0,z:-1},curl:.03}});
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

test('opposite room orientation, blocked route, deliberate placement and passthrough on lost pose',()=>{
  const group=new Group(),head=new Group();
  group.position.y=1.32;
  head.position.set(0,1.7,.5);
  const room={setPortal(open){assert.equal(open,false)},furniture(){return []}};
  const game=pod.create({group,head,PW:2,PH:1,room});
  const place=[{active:true,id:'right'}];
  let t=0;
  const tick=(n,h=[])=>{for(let i=0;i<n;i++)game.update(1/90,t+=1/90,[],h)};
  tick(2); tick(60,place);
  const c=game.state.chamber;
  assert.ok(c.blocked);
  assert.equal(c.phase,'place');
  head.rotation.y=Math.PI;
  room.furniture=()=>[{min:[-.25,.1,1.24],max:[.33,1,1.43]}];
  tick(20); tick(60,place);
  assert.equal(c.phase,'place');
  room.furniture=()=>[];
  tick(20); tick(60,place);
  assert.equal(c.phase,'outside');
  for(let i=0;i<100;i++){head.position.z+=ENTRY/100;tick(1)}
  tick(115);
  assert.equal(c.active,true);
  head.position.y=0;
  tick(1);
  assert.equal(c.active,false);
  assert.equal(c.phase,'place');
  game.dispose();
  assert.equal(group.children.length,0);
});

test('left lane takes shots along -X, shares health and freezes outside the rear door',()=>{
  const {game,walk,centre,tick}=setup();
  const {state}=game;
  const hand=(x,id='left')=>({id,shape:{palm:{x,y:1.2,z:centre},normal:{x:-1,y:0,z:0},curl:.01}});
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
  walk(centre+ENTRY);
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
  p.reset();
  assert.equal(p.step(0,R-.1,.02).phase,'walk');
  assert.equal(p.step(.02,.01,.02).fighting,false);
  for(let i=0;i<70;i++) p.step(0,0,.02);
  assert.ok(p.s.fighting);
  assert.ok(p.step(.46,0,.02).warning>.9);
  assert.equal(p.step(.50,0,.02).fighting,false);
  assert.equal(p.step(0,-.60,.02).phase,'clear');
  assert.equal(aimLane(-1,0),1);
  assert.equal(aimLane(0,-1),0);
  assert.equal(aimLane(0,1),-1);
  assert.ok(blocksRoute({x:-2,z:1.7},{x:2,z:1.1}));
  assert.ok(!blocksRoute({x:-2,z:-2},{x:2,z:-2}));
});

test('trigger can start the run, simultaneous pushes into different mouths remain independent',()=>{
  const {game,tick,centre}=setup();
  tick(1,[{id:'left',x:0,y:1.2,z:centre-.3,dir:{x:0,y:0,z:-1},start:true}]);
  tick(10);
  assert.equal(game.state.phase,'playing');
  const hands=depth=>[
    {id:'left',shape:{curl:0,palm:{x:-depth,y:1.2,z:centre},normal:{x:-1,y:0,z:0}}},
    {id:'right',shape:{curl:0,palm:{x:.2,y:1.2,z:centre-depth},normal:{x:0,y:0,z:-1}}},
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
  const testRoute=()=>routeBlocked(world,{},group,root,2);
  const plane=(label,pairs)=>({object3D:new Group(),getValue:()=>({
    semanticLabel:label,orientation:label==='floor'?'horizontal':'vertical',
    polygon:pairs.map(([x,z,y=0])=>({x,z,y})),
  })});
  entities.push(plane('floor',[[-2,0],[2,0],[2,4],[-2,4]]));
  assert.equal(testRoute(),false);
  entities.push(plane('wall',[[-2,2],[2,2],[2,2,2],[-2,2,2]]));
  assert.equal(testRoute(),true);
  entities.pop();
  entities[0]=plane('floor',[[-2,0],[2,0],[2,3.2],[-2,3.2]]);
  assert.equal(testRoute(),true);
});
