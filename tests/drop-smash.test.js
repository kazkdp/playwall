import test from 'node:test';
import assert from 'node:assert/strict';
import { plan, project, through, floorY, limits, span, stock, surface } from '../src/games/drop-smash/layout.js';
import { Group, Vector3, Object3D, Raycaster } from 'three';
import { simulation, matter } from '../src/games/drop-smash/dynamics.js';
import { capacities } from '../src/games/drop-smash/debris.js';
import { controls, letGo } from '../src/games/drop-smash/controls.js';
import game from '../src/games/drop-smash/game.js';
import { stage, finish } from '../src/games/drop-smash/stage.js';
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

test('the opening has two equal full-length surfaces and no center gutter',()=>{
  for(const L of layouts) {
    assert.equal(L.deck.near,L.steps[0].near);
    assert.equal(L.deck.far,L.landing.far);
    for(const step of [...L.steps,L.landing]) {
      const d=(step.near+step.far)/2;
      for(const ratio of [.00001,.15,.65,.99]) {
        const x=ratio*span(L,d);
        assert.equal(surface(L,-x,d,0),L.deck);
        assert.equal(surface(L,x,d,0),step);
      }
    }
    for(const ex of [-.036,.036]) {
      const eye=new Vector3().copy(L.eye); eye.x+=ex;
      let last=-Infinity;
      for(const step of [...L.steps,L.landing]){
        const d=step.id===-1 ? 3.11:step.far-.025;
        const p=project(L,eye,L.half*.45,step.y,d);
        assert.ok(p.y>last,'tread disappears behind preceding edge');
        assert.ok(through(L,eye,[L.half*.45,step.y,d]));
        assert.ok(through(L,eye,[-L.half*.45,L.low,d]));
        last=p.y;
      }
    }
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

test('the single control releases one, the large control releases the remainder once',()=>{
  const s=rig();
  assert.equal(s.rack.count,10);
  assert.ok(s.fire(false)); run(s,.8);
  assert.equal(s.stats.sent,1);
  assert.equal(s.rack.count,9);
  assert.ok(s.fire());
  assert.ok(!s.fire());
  run(s,4);
  assert.equal(s.stats.sent,10);
  assert.equal(s.rack.count,0);
  assert.ok(s.stats.stepHits>=10);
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
  assert.ok(Math.abs(b.p.y-s.L.low-b.m.r)<.002);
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
  const jar=s.spawn('beads','free',-.64,s.L.low+.071,-1.55);
  run(s,.37); assert.ok(jar.sleep);
  s.spawn('melon','free',-.64,-.11,-1.55);
  run(s,1);
  assert.ok(s.fx.bits.some(a=>a.active && a.type==='bead'));
});

test('free throws remain available during a load and slow motion',()=>{
  const s=rig();
  assert.ok(s.fill({type:'dice',color:0x234adb,fill:.5},-1));
  const b=drop(s,'water',.17,-.24,-.34);
  run(s,.86);
  assert.ok(b.firstHit && b.firstHit.id>=0);
  assert.equal(s.rack.count,10);
  s.fire();
  s.slow=true; run(s,.77);
  const t=s.clock; run(s,1);
  assert.ok(s.clock-t<.18 && s.clock-t>.15);
  s.slow=false;run(s,.76);assert.ok(s.speed>.98);
  assert.equal(s.stats.sent,10);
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
    s.fill({type:'water',color:0x3366cc,fill:.58},1); run(s,.5);
    s.fire();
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
  assert.equal(s.stats.sent,240);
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
    assert.equal(g.state.stats.sent,10);
    assert.equal(group.getObjectsByProperty('isInstancedMesh',true).length,batches.length);
    g.dispose(); g.dispose();
    assert.equal(freed,batches.length);
  }
});

test('the fixed fixtures clear both eyes over the platform and the stair run',()=>{
  const ray=new Raycaster(), v=new Vector3();
  const views=layouts.map(L=>[L,L.eye]);
  for(const [L,end] of walks) views.push([L,L.eye],[L,end]);
  for(const [L,position] of views) {
    const dock=bench(L), court=new Group(), frame=new Group();
    court.matrixAutoUpdate=false; court.matrix.copy(L.matrix);
    machinery(dock,simulation(L))(0);
    const material=finish(), st=stage(court,L,material,frame);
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
        // Sample the playing area at each depth. The platform can hide
        // the adjoining edge at oblique angles when raised above the stairs.
        for(const ratio of [.30,.43,.56]){
          for(const step of L.steps){
            const d=step.far-.025;
            check(ratio*span(L,d),step.y,d);
          }
          for(const d of [1.04,1.64,2.28,3.11]) check(-ratio*span(L,d),floorY(L,lift),d);
          check(ratio*span(L,3.11),L.bottom,3.11);
        }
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
  s.fire();
  run(s,.26);
  assert.ok(start.angleTo(marbles[0].q)>.01);
  run(s,6);
  assert.equal(s.stats.sent,10);
  for(const a of marbles) {
    assert.ok(a.active && a.sleep && a.hits>=2);
    assert.equal(a.ground.id,-1);
    assert.ok(-a.p.z>=s.L.end && Math.abs(a.p.y-s.L.bottom-a.r)<.001);
  }
  s.wash=0; run(s,2);
  assert.ok(marbles.every(a=>!a.active));
});

test('each stock item fills ten places and drops from its own columns over either half',()=>{
  for(const type of stock) for(const side of [-1,1]){
    const s=rig();
    const sample=s.spawn(type,'held',0,0,0,0x99cafe);
    sample.fill=.63;
    assert.ok(s.fill(sample,side));
    run(s,.86);
    const load=s.pool.filter(b=>b.mode==='loaded');
    assert.equal(load.length,10);
    assert.ok(load.every(b=>b.type===type && b.color===0x99cafe && b.fill===.63));
    const x=load.map(b=>b.p.x*s.L.scale);
    assert.ok(new Set(x).size>=3);
    s.fire();
    for(let frame=0; frame<45;frame++){
      const before=load.map(b=>b.mode);
      s.update(1/72);
      for(const [i,b] of load.entries()) if(before[i]==='loaded' && b.mode==='free'){
        assert.ok(Math.abs(b.p.x*s.L.size-x[i])<.004,type);
      }
    }
    run(s,1.6);
    assert.equal(s.stats.sent,10);
    for(const b of load) {
      // A top-row jar can shatter against a bouncing bottle before
      // reaching the tread. Check its actual fracture location then.
      if(b.firstHit) {
        assert.equal(Math.sign(b.firstHit.x),side,type);
        assert.equal(b.firstHit.id===-2,side===-1,type);
      } else {
        assert.ok(s.stats.pairs>0 && b.mode==='idle' && b.strike>0,type);
        const below=surface(s.L,b.p.x,-b.p.z,s.lift);
        assert.ok(below && (below.id===-2)===(side===-1),type);
      }
    }
  }
});

test('a load of ten marble bottles has enough capacity for all ninety marbles',()=>{
  const s=rig();
  s.fill({type:'marbles',color:0x32debd,fill:.5},1);
  run(s,.7);s.fire();run(s,7);
  const cargo=s.fx.cargo.filter(b=>b.active);
  assert.equal(cargo.length,90);
  assert.ok(cargo.every(a=>a.ground.id===-1));
});

test('lateral position, direction and speed determine a free throw without lane targeting',()=>{
  function shoot(x,vx=0,vz=0) {
    const s=rig(), b=s.spawn('egg','held',x,-.22,-.47);
    letGo(s,b,new Vector3(vx,0,vz));
    run(s,1.4);
    assert.ok(b.firstHit);
    return {x:b.firstHit.x*s.L.size,d:b.firstHit.d,side:b.firstHit.id};
  }
  for(const x of [-.49,-.29,-.08,.08,.29,.49]) {
    assert.ok(Math.abs(shoot(x).x-x*layout().scale)<.001);
  }
  assert.ok(shoot(-.22,1.4,-.4).x>.12 && shoot(.22,-1.4,-.4).x<-.12);
  for(const x of [-.22,.22]){
    const near=shoot(x),middle=shoot(x,0,-.85),far=shoot(x,0,-2.12);
    assert.ok(near.d+.28<middle.d && middle.d+.28<far.d);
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

test('holding in either side slot copies the held item, and a tap during filling fires once',()=>{
  for(const side of [-1,1]) {
    const s=rig(), dock=bench(s.L), input=controls(s,dock);
    const pick=input.rack.find(a=>a.type==='paint').p.clone();
    const slot=s.L.slots.find(slot=>slot.side===side);
    const dest=new Vector3(slot.x,slot.y+.115,slot.z);
    const tick=(p,active=true)=>{
      input.update(1/72,[{id:'left',active,end:!active,...p.clone().applyMatrix4(dock.matrix)}]);
      s.update(1/72);
    };
    tick(pick);
    const {color,fill}=input.grips.get('left').b;
    for(let i=1;i<=30;i++) tick(pick.clone().lerp(dest,Math.min(1,i/22)));
    tick(dest,false);
    assert.equal(s.rack.side,side);
    assert.equal(s.stats.refills,1);
    assert.equal(s.rack.count,10);
    assert.ok(s.pool.filter(b=>b.mode==='loaded').every(b=>b.color===color && b.fill===fill));
    const lever=new Vector3(...s.L.handles.gate);
    tick(lever);
    tick(lever,false);
    assert.equal(s.stats.sent,0);
    run(s,1.5);
    assert.equal(s.stats.sent,10);
    input.dispose();
  }
});

test('a sideways flick on select-end changes the real release point and the impact',()=>{
  const s=rig(), dock=bench(s.L), input=controls(s,dock);
  const p=input.rack.find(a=>a.type==='egg').p.clone();
  const tick=(p,active=true)=>input.update(1/72,[{
    id:'right',active,end:!active,...p.clone().applyMatrix4(dock.matrix)
  }]);
  tick(p);
  const b=input.grips.get('right').b, dest=new Vector3(-.19,-.18,-.45);
  for(let i=1;i<=22;i++) tick(p.clone().lerp(dest,Math.min(1,i/12)));
  dest.x+=.036;
  tick(dest,false);
  assert.equal(b.mode,'free');
  assert.ok(Math.abs(b.p.x*s.L.size-dest.x*s.L.scale)<.001);
  run(s,1);
  assert.ok(b.firstHit.x>.16);
  input.dispose();
});

test('liquid fill changes collision mass, balance and rolling inertia without steering',()=>{
  function throwBottle(fill) {
    const s=rig(), b=s.spawn('bottle','held',.21,-.3,-.48);
    b.fill=fill;
    letGo(s,b,new Vector3(0,0,-.29));
    return b;
  }
  const light=throwBottle(.28), full=throwBottle(.82);
  assert.ok(full.mass>light.mass && full.inertia>light.inertia);
  assert.notEqual(full.balance,light.balance);
  assert.equal(full.v.x,light.v.x);
  assert.ok(full.tone<light.tone);
});

test('a pressurised bottle loses one cap and develops a crack before the shell ruptures',()=>{
  const s=rig(), b=s.spawn('soda','free',.3,.36,-.83);
  const caps=()=>s.fx.bits.filter(a=>a.active && a.type==='lid');
  for(let i=0;i<120 && !b.uncapped;i++) s.update(1/72);
  assert.equal(b.mode,'free');
  assert.ok(b.uncapped && b.surge>.6);
  assert.equal(caps().length,1);
  const early=b.crack, start=caps()[0].p.clone();
  run(s,.05);
  assert.ok(b.crack>early && caps()[0].p.distanceTo(start)>.01);
  run(s,.23);
  assert.equal(s.stats.breaks,1);
  assert.equal(caps().length,1);
});

test('runoff propagates on a delay, pools below the flight, and loses viscous material along the way',()=>{
  function spill(type) {
    const s=rig();
    s.spawn(type,'free',.32,.36,-.83);
    const wet=()=>s.fx.marks.filter(a=>a.active && a.r>.06).map(a=>a.ground.id);
    run(s,.9);
    assert.ok(wet().includes(0) && !wet().includes(-1));
    run(s,3.5);
    return new Set(wet());
  }
  const water=spill('water'), paint=spill('paint'), honey=spill('honey');
  for(let i=-1;i<9;i++) assert.ok(water.has(i),i);
  assert.ok(paint.size>honey.size && paint.size<water.size);
});

test('overlapping paints mix, then marbles take pigment onto dry slate',()=>{
  const s=rig();
  for(const color of [0x049efe,0xff0b29]){
    s.spawn('paint','free',-.38,.36,-1.4,color);
    run(s,1.1);
  }
  const pools=s.fx.marks.filter(a=>a.active && a.r>.18);
  assert.equal(pools.length,1);
  const mixed=pools[0].color;
  assert.ok(mixed!==0x049efe && mixed!==0xff0b29);
  s.spawn('marbles','free',-.38,.36,-1.4);
  run(s,2.3);
  const tracks=s.fx.trails.filter(a=>a.active && a.color===mixed);
  assert.ok(tracks.some(a=>a.p.distanceTo(pools[0].p)>pools[0].r));
  s.wash=0;run(s,1.6);
  assert.ok(!tracks.some(a=>a.active));
});

test('a honey spill shortens the slide of an intact object',()=>{
  function slide(sticky) {
    const s=rig();
    if(sticky) s.fx.film.deposit(-.27,-1.61,s.L.deck,'honey',0xd99722,.26,42,0);
    run(s,.52);
    const b=s.spawn('ice','free',-.27,s.L.low+matter.ice.r,-1.49);
    b.v.z=-.76;
    run(s,.6);
    return -b.p.z-1.49;
  }
  assert.ok(slide(true)<slide(false)*.55);
});

test('a marble can dislodge settled fragments before a rinse carries both to the far edge',()=>{
  const s=rig();
  s.spawn('marbles','free',-.33,.32,-1.3);
  run(s,3);
  const marble=s.fx.cargo.find(a=>a.active), shard=s.fx.bits.find(a=>a.type==='glass' && a.sleep);
  assert.ok(marble && shard);
  // Isolate a single collision, pointing down the empty platform.
  for(const a of s.fx.bits) if(a!==shard) a.active=false;
  for(const a of s.fx.cargo) if(a!==marble) a.active=false;
  shard.p.set(-.27,s.L.low+shard.r*.49,-1.53);
  marble.p.set(-.27,s.L.low+marble.r,-1.44);
  marble.sleep=false;
  marble.v.set(0,0,-.87);
  run(s,.086);
  assert.ok(!shard.sleep && shard.v.z<-.1);
  s.wash=0;run(s,.73);
  for(const a of [marble,shard]) assert.ok(a.active && a.swept && -a.p.z>1.91);
  run(s,.95);
  assert.ok(!marble.active && !shard.active && s.wash<0);
});

test('a new drop behind the rinse front survives until the next sweep',()=>{
  const s=rig();
  s.spawn('paint','free',-.32,.12,-1.58);
  run(s,1.12);
  s.wash=0;
  run(s,.57);
  const fresh=s.spawn('dye','free',-.29,.1,-.98);
  run(s,1.16);
  assert.ok(s.wash<0 && fresh.firstHit);
  assert.ok(s.fx.marks.some(a=>a.active && a.type==='dye' && !a.swept && a.r>.1));
  s.wash=0;
  run(s,1.7);
  for(const key of Object.keys(capacities)) assert.ok(!s.fx[key].some(a=>a.active),key);
});
