import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from '@iwsdk/core';
import { makeSpread, layoutPage, nextPeel, ROOM_LIMIT } from '../src/games/throw/spreads.js';
import { families, formation, regroup, createPlay, encounters } from '../src/games/throw/packs.js';
import { createWolfTrail } from '../src/games/throw/wolf-trail.js';
import { throwKind, nextStrike, trackStrike, clearLeg } from '../src/games/throw/ricochet.js';

function generator(seed){
  return ()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
}

test('Pack sizes, render identities and reachable encounters across 4,800 seeded spreads and remixes',()=>{
  const seen=new Set(), sizes=new Map();
  for(let seed=0;seed<100;seed++){
    const random=generator(seed);
    for(let n=1;n<=48;n++){
      const items=makeSpread(n,undefined,random);
      const limit=ROOM_LIMIT;
      assert.ok(items.length>=8 && items.length<=10);
      const slots=layoutPage(items,2.4,1.4);
      const queue=slots.map(slot=>({slot,state:'wait',queued:true}));
      for(let i=0;i<8;i++){
        const next=nextPeel(queue,limit);
        assert.ok(next,'opening stalled on page '+n+' at '+i+' for '+items.map(s=>s.kind));
        assert.ok(!['plane','shuriken'].includes(next.slot.kind));
        next.queued=false;
      }
      assert.equal(nextPeel(queue,limit),undefined);
      assert.ok(slots.every(s=>s.kind!=='hare'));
      const groups=Map.groupBy(slots,s=>s.kind);
      for(const [kind,group] of groups){
        const spec=families[kind];
        const count=group.length;
        assert.ok(group.every(s=>s.flock===group[0].flock));
        if(!spec) continue;
        const [min,max,chance,adult,small,large]=spec;
        if(!sizes.has(kind)) sizes.set(kind,new Set());
        sizes.get(kind).add(count);
        if(count===1){assert.ok(chance<1,kind);continue;}
        assert.ok(count>=min && count<=max && count<=limit,kind);
        assert.equal(group[0].scale,adult);
        const seats=new Set();
        for(const [rank,s] of group.entries()){
          assert.ok(s.touchRadius>=s.r);
          if(rank){
            assert.ok(s.scale<group[rank-1].scale && s.scale>=small && s.scale<=large);
            assert.ok(s.r<group[0].r);
          }
          seats.add(formation(kind,rank,s.width).join());
        }
        assert.equal(seats.size,count);
      }
      for(const pair of encounters){
        const [a,b]=pair;
        if(!groups.has(a)||!groups.has(b)) continue;
        if(a===b && groups.get(a).length<2) continue;
        if(groups.get(a).length+(a===b ? 0 : groups.get(b).length)<=limit) seen.add(pair);
      }
    }
  }
  assert.equal(seen.size,encounters.length);
  for(const [kind,[min,max,chance]] of Object.entries(families)){
    assert.ok(sizes.get(kind).has(min),kind);
    assert.ok(sizes.get(kind).has(max),kind);
    if(chance<1)assert.ok(sizes.get(kind).has(1),kind);
  }
});

test('An unavailable wolf cannot strand a short spread below the minimum layout',()=>{
  for(const n of [7,18]) {
    const slots=makeSpread(n,['dragon'],()=>.999);
    assert.ok(slots.length>=8 && !slots.some(s=>s.kind==='wolfPup'));
    assert.equal(layoutPage(slots,2.4,1.4).length,slots.length);
  }
});

test('A stagger waits for room then releases all siblings without exceeding the limit',()=>{
  const list=[0,1,2,2,2].map(flock=>({slot:{flock},state:'wait',queued:true}));
  list[0].state='fly';
  list[1].state='out';
  assert.equal(nextPeel(list,4),undefined);
  list[0].state='hit';
  for(const f of list.slice(2)){
    assert.equal(nextPeel(list,4),f);
    f.queued=false;
  }
  assert.equal(nextPeel(list,4),undefined);
});

test('Leader loss closes gaps smoothly and keeps each paint identity and home',()=>{
  const seats=Array.from({length:7},(_,rank)=>formation('goldfish',rank));
  const members=seats.map((seat,rank)=>({rank,kind:'goldfish',state:'fly',
    slot:{id:rank,colors:[rank]},formOffset:new Vector3(...seat)}));
  const fl={members,seats,first:0,clock:0};
  members[0].state='return';
  const initial=members[1].formOffset.length();
  regroup(fl,1/72);
  assert.ok(members[1].formOffset.length()<initial && members[1].formOffset.length()>initial*.9);
  for(let i=0;i<420;i++)regroup(fl,1/72);
  for(const f of members.slice(1)){
    assert.ok(f.formOffset.distanceTo(new Vector3(...seats[f.rank-1]))<.005);
    assert.equal(f.slot.id,f.rank);
    assert.deepEqual(f.slot.colors,[f.rank]);
  }
});

test('Encounters require flying partners, stop on paint or recall, and respect cooldowns',()=>{
  for(const [a,b] of encounters){
    const play=createPlay(()=>0);
    const list=[a,b].map((kind,rank)=>({kind,rank,flock:{},state:'fly'}));
    list[1].state='wait';
    assert.equal(play.tick(list,5),null);
    list[1].state='fly';
    assert.ok(play.tick(list,3));
    assert.ok(play.tick(list,.6).pulse>0);
    list[0].state='return';
    assert.equal(play.tick(list,.01),null);
    list[0].state='fly';
    assert.equal(play.tick(list,1),null);
    assert.ok(play.tick(list,10));
    play.cancel(list[1]);
    assert.equal(play.tick(list,.01),null);
  }
});

test('Ricochet selection respects giant and rainbow priority and averages one in twelve',()=>{
  let count=0;
  for(let i=1;i<=88000;i++){
    const kind=throwKind(i,()=>((i-1)%1000)/1000);
    if(i%8===0)assert.equal(kind,'rainbow');
    else if(i%11===0)assert.equal(kind,'giant');
    if(kind==='ricochet')count++;
  }
  assert.ok(Math.abs(count/88000-1/12)<.002);
});

test('A ricochet favours a sibling, never repeats a hero and drops a contested reservation',()=>{
  const from=new Vector3(0,0,1);
  const hit=(kind,flockId,x)=>({f:{kind,flockId,state:'fly',sectionsHit:0},pos:new Vector3(x,0,1),segIdx:0});
  const first=hit('goldfish',0,0), sibling=hit('goldfish',0,.7), hero=hit('dragon',1,.4);
  const targets=[first,hit('plane',2,.1),hit('shuriken',3,.1),hero,sibling];
  const seen=[first.f];
  assert.equal(nextStrike(from,seen,targets,()=>true),sibling);
  seen.push(sibling.f);
  assert.equal(nextStrike(from,seen,targets,()=>true),hero);
  const leg={...hero,goal:hero.pos,sections:0};
  assert.equal(trackStrike(leg,targets),hero);
  hero.f.sectionsHit++;
  assert.equal(trackStrike(leg,targets),null);
  assert.equal(nextStrike(from,[hero.f],[hero],()=>true),null);
  assert.equal(nextStrike(from,[...seen,hero.f],[hit('bat',4,.3)],()=>true),null);
  assert.equal(nextStrike(from,seen,targets,()=>false),null);
  assert.equal(nextStrike(from,seen,[hit('bat',4,2)],()=>true),null);
});

test('Auto hops reject paths across the head, pane, floor and room limits',()=>{
  const room={x0:-2,x1:2,z0:-2,zMax:3,yCeil:1};
  const start=new Vector3(-1,0,1),head=new Vector3(0,0,1);
  const clear=(x,y,z)=>clearLeg(start,new Vector3(x,y,z),head,room,-1);
  assert.ok(clear(-1,.3,2));
  assert.ok(!clear(1,0,1) && !clear(-1,0,-1) && !clear(-1,-1,1));
  assert.ok(!clear(-2.2,0,1) && !clear(-1,0,3.1) && !clear(-1,1.1,1));
});

test('Wolf rows follow distance around a bend and hold their places when the leader stops',()=>{
  const start = new Vector3(0,-1.3,0);
  const walkers = [30,72,90].map(rate=>{
    const trail = createWolfTrail(start,1);
    const lead = start.clone();
    for(let i=1;i<=rate*4;i++){
      // Walk north, then east. Only the front row has rounded the corner.
      const distance=i/rate;
      trail.record(lead.set(Math.max(0,distance-3.25),start.y,Math.min(distance,3.25)));
    }
    const rows = Array.from({length:5},(_,i)=>trail.seat(i,new Vector3()));
    for(let i=0;i<rate*2;i++) trail.record(lead);
    rows.forEach((point,i)=>{
      assert.ok(point.distanceTo(trail.seat(i,new Vector3()))<1e-6);
      assert.equal(point.y,start.y);
    });
    assert.ok(rows[0].z>3.4 && rows[1].z<3.1);
    assert.ok(rows[2].x<-.18 && rows[3].x>.18);
    assert.ok(Math.abs(rows[4].x)<.01 && rows[4].z<rows[3].z);
    return rows;
  });
  for(const rows of walkers.slice(1)) rows.forEach((point,i)=>{
    assert.ok(point.distanceTo(walkers[0][i])<.03);
  });
});
