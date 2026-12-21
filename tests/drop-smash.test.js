import test from 'node:test';
import assert from 'node:assert/strict';
import { plan, through, floorY, limits, knobs } from '../src/games/drop-smash/layout.js';
import { Group, Vector3, Object3D, Raycaster } from 'three';
import { simulation, matter } from '../src/games/drop-smash/dynamics.js';
import { capacities } from '../src/games/drop-smash/debris.js';
import { controls, letGo } from '../src/games/drop-smash/controls.js';
import game from '../src/games/drop-smash/game.js';
import { machinery } from '../src/games/drop-smash/machinery.js';

function layout(height = 1.62, distance = .79, width = 1.1, centre = 1.38, offset = 0) {
  return plan({ PW: width, PH: width * .6, glassZ: -.018, space: { floorY: -centre },
    eye: { x: offset, y: height - centre, z: distance - .018 } });
}

test('both eyes see down the run and into both impact zones without crossing the sill', () => {
  for (const L of [layout(), layout(.96, .53, .64), layout(1.19, .92, 1.42, 1.58, .12),
    layout(1.83, 1.48, 1.8, .98, -.13), layout(.88, .69, .6, .91)]) {
    assert.ok(L.lip * L.scale > .155);
    for (const ex of [-.054, .054]) {
      const eye = [ex, 0, 0];
      let last;
      for (const step of L.steps) {
        const d = step.far - .025;
        for (const x of [.125, .31, .54]) {
          assert.ok(through(L, eye, [x, step.y, d]));
          assert.ok(through(L, eye, [x, step.y + .38, d]));
        }
        if (last) {
          assert.ok(step.y < last.y && step.near > last.near);
          assert.ok(step.y * last.far / d > last.y, 'prior step occludes the next');
        }
        last = step;
      }
      for (const x of [.03, .38, .74]) {
        assert.ok(through(L, eye, [x, L.bottom, L.end + .41]));
        assert.ok(L.bottom * L.end / (L.end + .41) > last.y);
      }
      for (const lift of [0, .5, 1]) for (const x of [-.03, -.41, -.93])
        for (const d of [1.02, 1.6, 2.1]) for (const h of [0, .54])
          assert.ok(through(L, eye, [x, floorY(L, lift) + h, d]), [x, d, h, lift].join());
    }
    for (const pos of Object.values(knobs)) assert.ok(Math.hypot(...pos) * L.scale < .65);
    assert.ok(L.end < limits.far - .6);
  }
});

function rig() {
  let state=325;
  return simulation(layout(),undefined,()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296));
}
function run(s,seconds) { for(let i=0;i<Math.round(seconds*72);i++) s.update(1/72); }
function drop(s,type,x=-.18,y=-.25,z=-.43){
  const b=s.spawn(type,'held',x,y,z);
  letGo(s,b,new Vector3());
  return b;
}

test('a committed short lever stroke meters exactly one, then the full load clears and replenishes',()=>{
  const s=rig();
  run(s,22);
  s.gateInput(.34,true); run(s,1.2);
  assert.equal(s.stats.sent,1);
  s.gateInput(0,false); run(s,.55);
  s.gateInput(1,true); s.gateInput(0,false);
  run(s,4.7);
  assert.equal(s.stats.sent,9);
  assert.ok(s.stats.pairs>0 && s.stats.stepHits>9 && s.stats.breaks>4);
  assert.equal(s.stats.refills,1);
  assert.equal(s.pool.filter(b=>b.mode==='hopper').length,9);
});

test('a deep water drop squashes before rupture and leaves a coherent sheet then persistent residue',()=>{
  const s=rig(), b=drop(s,'water');
  for(let i=0;i<90 && !b.breaking;i++) s.update(1/72);
  assert.ok(b.breaking>0 && b.mode==='free');
  run(s,.04);
  assert.ok(b.squash<-.18);
  run(s,.08);
  assert.ok(s.fx.waves.some(a=>a.active && a.tear));
  assert.ok(s.fx.bits.some(a=>a.type==='latex' && a.active));
  run(s,2);
  assert.ok(!s.fx.waves.some(a=>a.active));
  assert.ok(s.fx.marks.some(a=>a.active));
});

test('raising the impact platform changes outcomes and supports resting objects',()=>{
  const s=rig();
  s.liftTarget=1; run(s,2);
  const b=drop(s,'water',-.31,-.41);
  run(s,2);
  assert.ok(b.sleep && !s.stats.breaks);
  s.liftTarget=0; run(s,2);
  assert.ok(Math.abs(b.p.y-s.L.bottom-b.m.r)<.002);
});

test('a bottle contacts successive treads before fracture, even with gentle release',()=>{
  const s=rig();
  drop(s,'bottle',.13,-.35,-.49);
  run(s,3);
  assert.ok(s.stats.stepHits>=2);
  assert.ok(s.fx.bits.some(a=>a.type==='glass' && a.active));
});

test('fast fall cannot skip a tread, and a heavy object can break an intact resting jar',()=>{
  const s=rig();
  const b=s.spawn('egg','free',.31,-.67,-.805);
  b.v.y=-19; run(s,.08);
  assert.equal(s.stats.stepHits,1);
  const jar=s.spawn('beads','free',-.26,s.L.bottom+.071,-1.55);
  run(s,.37); assert.ok(jar.sleep);
  s.spawn('melon','free',-.26,-.11,-1.55);
  run(s,1);
  assert.ok(s.fx.bits.some(a=>a.active && a.type==='bead'));
});

test('load, mix, tip and run slow motion without slowing capture',()=>{
  const s=rig();
  const a=drop(s,'water',.087,-.456,-.32), b=drop(s,'ice',.229,-.48,-.32);
  run(s,1);
  assert.equal(a.mode,'tray'); assert.equal(b.mode,'tray');
  s.tipTarget=1; run(s,.65);
  assert.ok(a.mode!=='tray' && b.mode!=='tray');
  s.slow=true; run(s,.77);
  const t=s.clock; run(s,1);
  assert.ok(s.clock-t<.18 && s.clock-t>.15);
  s.slow=false;run(s,.76);assert.ok(s.speed>.98);
});

test('tracked select, interrupted hold, replacement and re-grab',()=>{
  const s=rig(), input=controls(s,new Group());
  const point=input.rack.find(item=>item.type==='melon').p.clone().multiplyScalar(s.L.scale).add(s.L.origin);
  const hand={id:'left',...point,active:true,start:true};
  input.update(.015,[hand]);
  assert.equal(input.grips.get('left').b.type,'melon');
  for(let i=0;i<65;i++) input.update(.015,[]);
  assert.equal(input.grips.size,0);
  assert.ok(!s.pool.some(b=>b.mode==='free'||b.mode==='held'));
  input.update(.015,[hand]);
  input.update(.015,[{...hand,active:false,start:false,end:true}]);
  assert.ok(s.pool.some(b=>b.mode==='free' && b.type==='melon'));
  input.dispose();
});

test('sustained cascades, mixed materials, finite bounded aftermath and repeated wash',()=>{
  const s=rig();
  for(let i=0;i<24;i++) {
    s.gateInput(1,true); s.gateInput(0,false);
    const types=Object.keys(matter);
    for(let j=0;j<3;j++) drop(s,types[(3*i+j)%types.length],-.22-j*.17,-.12-j*.05);
    run(s,4.4);
    for(const [k,n] of Object.entries(capacities)) {
      assert.equal(s.fx[k].length,n);
      for(const a of s.fx[k]) if(a.active) assert.ok(Number.isFinite(a.p.lengthSq()));
    }
    if(i%4===3) {
      s.wash=0;run(s,2);
      for(const k of Object.keys(capacities)) assert.ok(!s.fx[k].some(a=>a.active));
    }
  }
  assert.equal(s.stats.sent,216);
  assert.ok(s.stats.breaks>170);
});

test('all render pools pre-exist, no new batches on impact, repeated disposal is safe',()=>{
  for(let i=0;i<2;i++){
    const group=new Group(),head=new Object3D();head.position.set(0,.24,.77);
    const g=game.create({group,head,room:{setPortal(){},glassZ:-.018},PW:1.1,PH:.66});
    const batches=group.children[0].children.filter(o=>o.isInstancedMesh);
    let freed=0;
    for(const b of batches) b.addEventListener('dispose',()=>freed++);
    const [x,y,z]=g.state.targets.gate;
    g.update(.015,0,[],[{x,y,z,id:'right',active:true,start:true}]);
    for(let j=0;j<140;j++) g.update(1/72,j/72,[],[]);
    assert.equal(g.state.stats.sent,1);
    assert.equal(group.children[0].children.filter(o=>o.isInstancedMesh).length,batches.length);
    g.dispose(); g.dispose();
    assert.equal(freed,batches.length);
  }
});

test('the actual rack, handles, tipper and closed gate leave stereo sightlines clear',()=>{
  const s=rig(), L=s.L, root=new Group();
  machinery(root,s)(0);
  root.updateMatrixWorld(true);
  const ray=new Raycaster(), vector=new Vector3();
  let n=0;
  for(const ex of [-.054,0,.054]){
    const eye=new Vector3(ex,0,0);
    function check(x,y,d) {
      vector.set(x,y,-d).sub(eye);
      ray.far=vector.length()-.005;
      ray.set(eye,vector.normalize());
      const hit=ray.intersectObjects(root.children,false)[0];
      assert.ok(!hit,'blocked at '+[x,y,d].join(','));
      n++;
    }
    for (const step of L.steps) for(const x of [.165,.324,.45]) check(x,step.y,step.far-.03);
    for(const h of [0,.5,1]) for(const x of [-.17,-.32,-.45])
      for(const d of [1.34,1.62,1.9]) check(x,floorY(L,h),d);
    for(let i=0;i<=10;i++) check(-.24,-.24-1.68*i*i/100,.48+i*.101);
    for(const x of [.12,.33,.51]) check(x,L.bottom,L.end+.4);
  }
  assert.equal(n,204);
});

test('each deep drop fractures with the right residual material',()=>{
  const expected={water:'latex',dye:'latex',bottle:'glass',flask:'glass',melon:'rind',paint:'tin',
    egg:'shell',honey:'glass',ice:'crystal',beads:'bead',cake:'cream',jelly:'gel'};
  for (const [type,piece] of Object.entries(expected)) {
    const s=rig();
    drop(s,type);run(s,1);
    assert.equal(s.stats.breaks,1,type);
    assert.ok(s.fx.bits.some(b=>b.active && b.type===piece),type);
  }
});

test('game levers clear the home ring exclusion on narrow, high and low walls',()=>{
  for (const width of [.6,.72,1.1,1.8]) for(const centre of [.85,1.16,1.51])
    for(const eye of [.97,1.32,1.69]) for(const offset of [-.08,0,.08]) {
      const L=layout(eye,.78,width,centre,offset);
      const yRing=Math.max(.85,Math.min(1.4,centre))-centre;
      for (const [x,y] of Object.values(L.handles)) {
        const dx=x*L.scale+offset-width/2-.045;
        const dy=y*L.scale+eye-centre-yRing;
        assert.ok(Math.hypot(dx,dy)>.25);
      }
    }
});

test('the same quiet release rolls the bottles sideways and produces early, middle and late breaks',()=>{
  const results={};
  for(const type of ['soda','marbles','flask']) {
    const s=rig(), b=drop(s,type,.16,-.35,-.49);
    run(s,.31);
    assert.ok(Math.abs(new Vector3(0,1,0).applyQuaternion(b.q).x)>.85,type);
    run(s,3.5);
    assert.equal(s.stats.breaks,1,type);
    results[type]=b.floor.id;
  }
  assert.equal(results.soda,0);
  assert.ok(results.marbles>results.soda && results.flask>results.marbles);
  const s=rig(), low=drop(s,'marbles',.16,-.6,-.49);
  run(s,3.5);
  assert.ok(low.floor.id>results.marbles,'a shorter fall preserves more strength');
});

test('marbles carry through the fracture and roll down to the landing even during another cascade',()=>{
  const s=rig(), b=drop(s,'marbles',.16,-.29,-.49);
  const colors=b.loadout.slice(0,9).map(a=>a.color);
  for(let i=0;i<180 && !s.stats.breaks;i++) s.update(1/72);
  const marbles=s.fx.cargo.filter(a=>a.active);
  assert.deepEqual(marbles.map(a=>a.color),colors);
  assert.ok(marbles.every(a=>a.type==='marble' && a.ground.id>=0));
  const start=marbles[0].q.clone();
  s.gateInput(1,true); s.gateInput(0,false);
  run(s,.26);
  assert.ok(start.angleTo(marbles[0].q)>.01);
  run(s,6);
  assert.equal(s.stats.sent,9);
  for(const a of marbles) {
    assert.ok(a.active && a.sleep && a.hits>=2);
    assert.equal(a.ground.id,-1);
    assert.ok(-a.p.z>=s.L.end && Math.abs(a.p.y-s.L.bottom-a.r)<.001);
  }
  s.wash=0; run(s,2);
  assert.ok(marbles.every(a=>!a.active));
});

test('a mixed bottle tray spills tumbling dice and bouncers that come to rest differently',()=>{
  const s=rig();
  const tray=['marbles','dice','spring','soda'].map((type,i)=>
    drop(s,type,.094+.136*(i%2),-.466,-.273-.116*Math.floor(i/2)));
  run(s,.84);
  assert.ok(tray.every(b=>b.mode==='tray'));
  s.tipTarget=1;
  run(s,8);
  assert.ok(tray.every(b=>b.mode==='idle' && b.rolling));
  const dice=s.fx.cargo.filter(a=>a.active && a.type==='die');
  const balls=s.fx.cargo.filter(a=>a.active && a.type==='ball');
  assert.equal(dice.length,6);
  assert.equal(balls.length,5);
  assert.ok(balls.every(a=>a.ground.id===-1 && a.sleep));
  assert.ok(dice.some(a=>a.ground.id>=0));
  for(const a of dice) {
    const u=new Vector3(0,1,0).applyQuaternion(a.q.clone().invert());
    assert.ok(a.sleep && Math.max(...u.toArray().map(Math.abs))>.999);
  }
});

test('the new bottles support short reaches, repeat pickup and a straight drop to the lift',()=>{
  for(const key of ['marbles','soda','dice','spring']) {
    const s=rig(), input=controls(s,new Group());
    const target=input.rack.find(a=>a.type===key);
    const near=target.home.clone().clampLength(0,.46).multiplyScalar(s.L.scale).add(s.L.origin);
    const hand={id:'right',...near,active:true,start:true};
    for(let i=0;i<2;i++) {
      input.update(1/72,[hand]);
      assert.equal(input.grips.get('right')?.b?.type,key);
      input.update(1/72,[{...hand,start:false,active:false,end:true}]);
      for(let j=0;j<100;j++) { input.update(1/72,[]); s.update(1/72); }
      assert.equal(s.stats.breaks,i+1,key);
      assert.ok(s.fx.cargo.every(a=>!a.active || a.ground?.id===-2),key);
    }
    input.dispose();
  }
});

test('a later throw knocks settled marbles back into motion',()=>{
  const s=rig();
  drop(s,'marbles');
  run(s,5);
  const a=s.fx.cargo.find(a=>a.active && a.sleep);
  assert.ok(a);
  const x=a.p.x, z=a.p.z, dir=x<-.55?1:-1;
  const melon=s.spawn('melon','free',x-.135*dir,a.p.y+.062,z);
  melon.v.x=dir*1.5;
  run(s,.1);
  assert.ok(!a.sleep && a.p.distanceTo(new Vector3(x,a.p.y,z))>.01);
});
