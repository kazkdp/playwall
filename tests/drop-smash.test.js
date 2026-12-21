import test from 'node:test';
import assert from 'node:assert/strict';
import { plan, project, through, floorY, limits } from '../src/games/drop-smash/layout.js';
import { Group, Vector3, Object3D, Raycaster, Matrix4 } from 'three';
import { simulation, matter } from '../src/games/drop-smash/dynamics.js';
import { capacities } from '../src/games/drop-smash/debris.js';
import { controls, letGo } from '../src/games/drop-smash/controls.js';
import game from '../src/games/drop-smash/game.js';
import { stage, finish } from '../src/games/drop-smash/stage.js';
import { courtyard } from '../src/games/drop-smash/courtyard.js';
import { machinery } from '../src/games/drop-smash/machinery.js';

function layout(height = 1.62, distance = .79, width = 1.1, centre = 1.38, offset = 0) {
  return plan({ PW: width, PH: width * .6, glassZ: -.018, space: { floorY: -centre },
    eye: { x: offset, y: height - centre, z: distance - .018 } });
}

function bench(L) {
  const dock=new Group();
  dock.scale.setScalar(L.scale);
  dock.position.copy(L.origin);
  dock.updateMatrix();
  return dock;
}

const layouts=[
  // Wall width, height, eye distance, lateral offset and eye above centre.
  [1.1,.66,.79,0,.24], [.6,.4,.51,0,-.34], [1.8,1.05,1.44,-.13,.85],
  [.6,1.8,.7,0,.12], [2.8,1.8,1.45,-.3,.42], [2.3,1,1.4,.39,-.21],
  [1.7,.7,.58,-.45,.12], [1.4,.77,.74,0,0], [1.4,.77,.77,.12,-.4],
  [1.1,.66,.64,-.32,.19], [1.1,.66,1.43,.22,.26], [1.1,.66,1,0,.98],
  // Wall resting on the floor.
  [1.1,.66,.79,0,1.26], [1.1,.66,.58,-.12,1.26], [1.4,.9,.82,.13,1.24],
  [1.1,.66,.51,0,.92], [2.4,.9,1.38,.16,1.15], [.82,.44,.79,0,1.4],
].map(([PW,PH,d,x,y],i)=>plan({PW,PH,eye:{x,y,z:d-.018},glassZ:-.018,
  space:{floorY:i>=12 ? -PH/2:-1.35}}));

// Walk away from the launch balloon with the same fixed court and fixtures.
const walks=[
  [2.32,.57,-.54,-.17,-1.35,.39,-.21,1.42],
  [2.32,.57,-.54,1.1,-.52,.39,1.05,1.42],
  [2.4,.61,-.49,.77,-.52,0,1.15,1.4],
].map(([PW,gap,x,y,floorY,dx,dy,d])=>[
  plan({PW,PH:1.04,eye:{x,y,z:gap-.018},glassZ:-.018,space:{floorY}}),
  new Vector3(dx,dy,d-.018)
]);

test('wall projection fits both eyes, the entire run, the drop and splash clearance',()=>{
  for (const L of layouts) {
    assert.ok(L.sections.every(row=>row[2]===-L.glassZ));
    for (const ex of [-.04,.04]) {
      const eye=new Vector3().copy(L.eye); eye.x+=ex;
      let last;
      for (const step of L.steps) {
        const d=step.far-.025, p=project(L,eye,.45,step.y,d);
        for (const x of [.125,.45,.86]) for(const h of [0,.38])
          assert.ok(through(L,eye,[x,step.y+h,d]),[L.eye.x,x,h,d].join());
        if (last) {
          assert.ok(step.y<last.y && step.near>last.near);
          assert.ok(p.y>last.projected+.004,'tread disappears behind preceding edge');
        }
        last={...step,projected:p.y};
      }
      for(const x of [.12,.56,1.08]){
        assert.ok(through(L,eye,[x,L.bottom,L.end+.41]));
        assert.ok(project(L,eye,x,L.bottom,L.end+.41).y>last.projected);
      }
      for (const lift of [0,.5,1]) for(const x of [-.45,-.71,-.93])
        for (const d of [L.deck.near,1.96,2.32]) for(const h of [0,.54])
          assert.ok(through(L,eye,[x,floorY(L,lift)+h,d]),[x,d,h,lift].join());
    }
    assert.ok(L.end<limits.far-.6);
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
  const jar=s.spawn('beads','free',-.64,s.L.bottom+.071,-1.55);
  run(s,.37); assert.ok(jar.sleep);
  s.spawn('melon','free',-.64,-.11,-1.55);
  run(s,1);
  assert.ok(s.fx.bits.some(a=>a.active && a.type==='bead'));
});

test('load, mix, tip and run slow motion without slowing capture',()=>{
  const s=rig();
  const x=s.L.tray.x;
  const a=drop(s,'water',x-.075,-.456,-.32), b=drop(s,'ice',x+.065,-.48,-.32);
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
  const s=rig(), input=controls(s,bench(s.L));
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

test('pressing rinse again mid-sweep neither restarts the water nor stacks sounds',()=>{
  const events=[];
  const s=simulation(layout(),key=>events.push(key)), dock=bench(s.L);
  const input=controls(s,dock);
  const p=new Vector3(...s.L.handles.rinse).applyMatrix4(dock.matrix);
  function press() {
    input.update(1/72,[{...p,id:'left',active:true,start:true}]);
    input.update(1/72,[{...p,id:'left',active:false,end:true}]);
  }
  press();
  run(s,.3);
  const clock=s.wash;
  assert.ok(clock>0);
  press();
  assert.equal(s.wash,clock);
  assert.deepEqual(events,['wash']);
  run(s,1.5);
  press();
  assert.equal(s.stats.washed,2);
  assert.deepEqual(events,['wash','wash']);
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
    const batches=group.getObjectsByProperty('isInstancedMesh',true);
    assert.ok(batches.length>0);
    let freed=0;
    for(const b of batches) b.addEventListener('dispose',()=>freed++);
    const [x,y,z]=g.state.targets.gate;
    g.update(.015,0,[],[{x,y,z,id:'right',active:true,start:true}]);
    for(let j=0;j<140;j++) g.update(1/72,j/72,[],[]);
    assert.equal(g.state.stats.sent,1);
    assert.equal(group.getObjectsByProperty('isInstancedMesh',true).length,batches.length);
    g.dispose(); g.dispose();
    assert.equal(freed,batches.length);
  }
});

test('both eyes clear the actual machinery, terrace and raised platform',()=>{
  const ray=new Raycaster(), v=new Vector3();
  const views=layouts.map(L=>[L,L.eye]);
  for(const [L,end] of walks) views.push([L,L.eye],[L,end]);
  for(const [L,position] of views) {
    const dock=bench(L), court=new Group(), frame=new Group();
    court.matrixAutoUpdate=false; court.matrix.copy(L.matrix);
    machinery(dock,simulation(L))(0);
    const material=finish(), st=stage(court,L,material,frame);
    courtyard(court,L,material);
    const meshes=[...dock.children,...court.children];
    dock.updateMatrixWorld(true);
    for(const lift of [0,1]) {
      st.update(lift,position);
      court.updateMatrixWorld(true);
      for(const ex of [-.04,.04]){
        const eye=new Vector3().copy(position); eye.x+=ex;
        function check(x,y,d) {
          assert.ok(through(L,eye,[x,y,d]));
          v.set(x,y,-d).applyMatrix4(L.matrix).sub(eye);
          // Aim at the walkable plane. Ignore the final 4 mm containing
          // the raised nosing inlay and its bevel, including grazing rays.
          ray.far=v.length()-.004;
          ray.set(eye,v.normalize());
          const hit=ray.intersectObjects(meshes,false)[0];
          assert.ok(!hit,[JSON.stringify(position),x,y,d,hit?.object.name].join());
        }
        for(const step of L.steps) for(const x of [.19,.45,.83]) check(x,step.y,step.far-.025);
        for(const x of [-.48,-.7,-.9]) for(const d of [L.deck.near+.03,1.96,2.32]) check(x,floorY(L,lift),d);
        for(const x of [.17,.43,.87]) check(x,L.bottom,3.17);
      }
    }
  }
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
      for (const p of Object.values(L.handles)) {
        const point=new Vector3(...p).applyMatrix4(bench(L).matrix);
        const dx=point.x-width/2-.045;
        const dy=point.y-yRing;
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

test('the offset tray on a floor-level wall loads, tips and sends a bottle down the staircase',()=>{
  const s=simulation(layout(1.62,.79,1.1,.33),undefined,()=>.5);
  const b=drop(s,'marbles',s.L.tray.x,-.46,-.32);
  run(s,.85);
  assert.equal(b.mode,'tray');
  s.tipTarget=1;
  run(s,7);
  assert.ok(s.stats.stepHits>0);
  assert.equal(s.stats.breaks,1);
  assert.equal(s.fx.cargo.filter(a=>a.active && a.ground?.id===-1).length,9);
});

test('a mixed bottle tray spills tumbling dice and bouncers that come to rest differently',()=>{
  const s=rig();
  const tray=['marbles','dice','spring','soda'].map((type,i)=>
    drop(s,type,s.L.tray.x-.071+.136*(i%2),-.466,-.273-.116*Math.floor(i/2)));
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
    const s=rig(), input=controls(s,bench(s.L));
    const target=input.rack.find(a=>a.type===key);
    const eye=new Vector3().copy(s.L.eye);
    const near=target.home.clone().applyMatrix4(bench(s.L).matrix).sub(eye).setLength(.39).add(eye);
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


test('all fixtures and pickup targets stay on the wall through a walk, pause and grab',()=>{
  const group=new Group(),head=new Object3D();
  head.position.set(-.54,-.17,.57);
  const g=game.create({group,head,room:{setPortal(){},glassZ:-.018},PW:2.32,PH:1.04});
  const initial=g.state.view, locations=g.state.targets;
  head.position.set(.39,-.21,1.42);
  for(let i=0;i<160;i++) g.update(1/72,0,[],[]);
  const moved=g.state.view;
  assert.deepEqual(initial.court,moved.court);
  assert.deepEqual(moved.dock,initial.dock);
  assert.deepEqual(g.state.targets,locations);
  for(const [name,[x,,z]] of Object.entries(locations)){
    assert.ok(z>-.018 && z<.375 && Math.abs(x)>.35,name);
    if(name==='marbles'||name==='spring')assert.ok(z<.14);
  }
  head.position.set(-.35,-.36,.82);
  for(let i=0;i<120;i++) g.update(1/72,0,[],[]);
  assert.deepEqual(g.state.targets,locations);
  const [x,y,z]=g.state.targets.marbles;
  const hand={id:'right',x,y,z,active:true};
  g.update(1/72,0,[],[hand]);
  assert.deepEqual(g.state.held,['marbles']);
  const locked=g.state.view.dock;
  head.position.x-=.26;
  for(let i=0;i<90;i++)g.update(1/72,0,[],[hand]);
  assert.deepEqual(g.state.view.dock,locked);
  g.dispose();
});


test('stereo world uses metre-proportional geometry and reveals depth with lateral head movement',()=>{
  for(const L of layouts){
    const e=L.matrix.elements;
    assert.equal(e[0],e[5]);
    assert.equal(e[5],e[10]);
    assert.ok([1,2,4,6,8,9].every(i=>e[i]===0));
    const start=new Vector3(.4,L.top,-L.steps[0].near).applyMatrix4(L.matrix);
    const end=new Vector3(.4,L.bottom,-3.21).applyMatrix4(L.matrix);
    assert.ok(start.z<L.glassZ && start.z-end.z>.88 && start.y-end.y>.14);
    function shift(distance,y,span){
      const l={...L.eye,x:-span/2},r={...L.eye,x:span/2};
      return project(L,r,.4,y,distance).x-project(L,l,.4,y,distance).x;
    }
    for(const span of [.063,.36]){
      const near=shift(L.steps[0].near,L.top,span), far=shift(3.21,L.bottom,span);
      assert.ok(far-near>span*.30);
    }
  }
});

test('a distant controller uses the SDK pointing ray while a direct grip has priority',()=>{
  const s=rig(), dock=bench(s.L);
  const eye=new Vector3(.24,.24,1.222);
  const input=controls(s,dock,undefined,eye);
  const target=key=>input.targets.find(t=>t.key===key).p.clone().applyMatrix4(dock.matrix);
  // Aim with a controller offset from the eye-to-hand line.
  const grip=new Vector3(.19,.09,.84);
  const dir=target('marbles').sub(grip).normalize();
  const right={id:'right',...grip,dir,active:false};
  input.update(1/72,[right]);
  assert.equal(input.grips.size,0);
  input.update(1/72,[{...right,active:true,start:true}]);
  assert.equal(input.grips.get('right')?.b.type,'marbles');
  input.update(1/72,[{...right,end:true}]);
  input.update(1/72,[{...right,...target('dice'),active:true,start:true}]);
  assert.equal(input.grips.get('right')?.b.type,'dice');
  input.dispose();
});
