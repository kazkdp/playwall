import test from 'node:test';
import assert from 'node:assert/strict';
import { Group } from 'three';
import { V,survey,turned,viewer } from './layout.js';
import { read,palms } from './hands.js';
import { simulation,advance } from './simulation.js';
import { embark,safe } from './journey.js';
import { connect } from './track.js';
import { findLanding } from './landing.js';
import { random } from './craft.js';
import { woodland } from './woodland.js';
import { harbour } from './harbour.js';
import { docks } from './docks.js';
import { crossing,levels } from './levels.js';
import game from './game.js';

const migration=levels.findIndex(d=>d.name==='The Great Migration');

const layout=(z1=3.2,x=0)=>turned(survey(1.22,.74,V(x,.2,.96),{z1,scanned:true,floorY:-1.25},[],-.018));
const tick=(s,hands=[],tips=[])=>advance(s,1/90,hands,tips);
const until=(s,done,seconds=40)=>{
  for(let i=0;i<seconds*90&&!done();i++)tick(s);
  assert.ok(done(),s.phase+' '+s.clock);
};
const room=(l,p)=>V(-p.x,p.y,l.depth+l.glassZ-p.z);
const arriving=(level=0)=>{
  const s=simulation(layout(),undefined,level);
  until(s,()=>s.phase==='crossing',13);
  return s;
};

test('turn the survey once, including palm frame, pinch, wrist, fingertip, eye and gaze',()=>{
  const l=layout(),h=palms()[0],p=V(.12,.24,.61);
  const normal=V(.3,.4,.5).normalize(),wrist=p.clone().add(V(.05,0,-.03)),tip=V(.1,.28,.67);
  const input={id:'left',hand:true,shape:{palm:p,normal,wrist,tip,pinch:1}};
  read(h,[input],[{id:'left',x:.05,y:.31,d:.7}],l.glassZ,.02,l.depth);
  const same=(a,b)=>assert(a.distanceTo(b)<1e-8);
  same(h.p,room(l,p));same(h.wrist,room(l,wrist));same(h.pinch,room(l,tip));
  same(h.tip,room(l,V(.05,.31,.7)));same(h.n,V(-.3,.4,-.5).normalize());
  same(h.forward,h.p.clone().sub(h.wrist).projectOnPlane(h.n).normalize());
  const parent=new Group(),head=new Group(),root=new Group(),eye=V(),gaze=V();
  parent.add(root,head);root.rotation.y=Math.PI;root.position.z=l.depth+l.glassZ;
  head.position.set(0,.2,.96+l.glassZ);
  for(const turn of [0,.74,2.8]){
    parent.rotation.y=turn;parent.position.set(turn,.8,-turn);
    viewer(head,root,eye,gaze);same(eye,l.eye);same(gaze,V(0,0,1));
  }
});

test('room strip, minimum span and ring on short, unscanned and full surveys',()=>{
  for(const z of [1.45,1.63,1.97,2.47,3.2])for(const x of [-.18,.18]){
    const l=layout(z,x);
    assert(l.roomLength===.4&&l.depth>=.96);
    assert(l.glassZ+l.depth-l.sill+l.roomLength<=z-.0799);
    const s=simulation(l,undefined,migration);
    for(const p of s.places)assert(l.w/2+.045+p.x>.22);
  }
  assert.equal(layout().depth,2);
  const l=turned(survey(1.22,.74,V(0,.2,.96)));
  assert(l.assist&&l.roomLength===.4&&l.depth-l.sill+l.roomLength<=1.921);
  const compact=layout(1.17);
  assert(compact.compact&&compact.depth>=.54);
  assert(compact.depth-compact.sill+compact.roomLength+compact.glassZ<=1.09001);
  const tiny=layout(.59);assert(tiny.depth>=.46&&tiny.assist);
});

test('twenty on both leaves without overlap, ship clear of moving head, no clock until landing',()=>{
  for(const x of [-.13,.13]){
    const s=simulation(layout(3.2,x),undefined,migration),l=s.layout;
    const check=points=>points.forEach((p,i)=>{
      for(let j=0;j<i;j++)assert(p.distanceTo(points[j])>.07);
    });
    assert(s.wallLeaf.width<=.55);
    for(const p of s.places)assert(p.z<=l.depth&&p.z>=l.depth-l.sill);
    for(let i=0;i<1250;i++){
      s.eye.set(l.x+.5*Math.sin(i*.012),l.y+.1,.13);
      if(s.phase==='ship')assert.equal(s.clock,0);
      tick(s);
      const f=s.ship;
      if(f.scale>0){
        const near=Math.abs(f.p.x-s.eye.x)-.21*Math.abs(Math.cos(f.yaw))-.33*Math.abs(Math.sin(f.yaw));
        const end=(Math.cos(f.yaw)<0?.33:.28)*Math.abs(Math.cos(f.yaw))+.21*Math.abs(Math.sin(f.yaw));
        assert(Math.hypot(Math.max(0,near),Math.max(0,f.p.z-end-s.eye.z),Math.max(0,f.p.y-.08-s.eye.y))>=.5);
      }
    }
    assert.equal(s.ship.leaving,0);
    assert(s.folk.some(a=>a.mode==='aboard')&&s.folk.some(a=>a.roam));
    const line=s.folk.filter(a=>a.mode==='walk').map(a=>a.p);
    check(line);
    assert(line.every(p=>p.z>=l.sill-l.roomLength&&p.z<=l.sill));
  }
});

test('a cap behind the room socket can be pinched and set back on the leaf',()=>{
  const s=arriving(),l=s.layout,a=s.folk[0];
  assert(a.p.z<0);
  const p=room(l,a.p);p.y+=a.cap;
  const h={id:'right',hand:true,active:true,shape:{palm:p,tip:p,normal:V(0,-1,0)}};
  tick(s,[h]);assert.equal(a.mode,'pinch');
  for(let i=0;i<22;i++){p.y+=.007;p.z+=.018;tick(s,[h])}
  assert(a.p.z<-.15&&a.drop===s.track.entry);
  h.active=false;tick(s,[h]);
  until(s,()=>a.mode==='walk',2);
  assert(a.p.z<0&&a.edge===s.track.entry);
});

test('the latch accepts either fingertip, a resting palm, a controller and no tracking',()=>{
  for(const how of ['left','right','rest','controller','timeout']){
    const s=arriving(),l=s.layout;
    connect(s.track.pieces[0],s.track.edges[0]);
    until(s,()=>s.phase==='fold');
    const p=room(l,s.origin);p.x+=.03;p.z+=.04;
    const h={id:'left',...p},hands=how==='rest'?[{...h,hand:true,shape:{palm:p}}]:how==='controller'?[h]:[];
    const tips=how==='left'||how==='right'?[{id:how,x:p.x,y:p.y,d:p.z}]:[];
    while(s.phase==='fold')tick(s,how==='rest'?hands:[]);
    assert.equal(s.phase,'wait');assert(!s.fold);
    let waited=0;
    while(s.phase==='wait'&&waited<560){tick(s,hands,tips);waited++}
    assert.equal(s.phase,'open');
    assert(Math.abs(waited/90-(how==='rest'?.5:how==='timeout'?6:0))<.023);
    if(how!=='timeout')assert(Math.abs(s.origin.x-l.x+.03)<1e-6);
    const locals=s.world.villages[0].residents;
    assert(locals.every(r=>r.ready>s.world.time));
    const opening=s.world.time;
    until(s,()=>s.phase==='next',12);
    assert(locals.every(r=>r.ready<=s.world.time));
    assert(s.world.time-opening<=12&&s.folk.every(a=>a.inside));
  }
});

test('the only bank is invisible on every step from closing to the next touch',()=>{
  const s=arriving(),root=new Group(),world=woodland(root,s.layout,{});
  connect(s.track.pieces[0],s.track.edges[0]);
  let opened=false,closed=false;
  for(let i=0;i<3700;i++){
    tick(s);world.update(s,1);
    assert.equal(root.children.length,1);
    let draws=0;root.traverseVisible(m=>{if(m.isMesh)draws++});
    if(s.reveal){assert(draws>0);opened=true}
    else {assert.equal(draws,0);assert(!root.children[0].visible);if(opened)closed=true}
    if(s.level===1&&s.clock>1)break;
  }
  assert(opened&&closed&&s.level===1);
  world.dispose();
});

test('harbour budget includes the two joints, with the entire ship present',()=>{
  for(const i of levels.keys()){
    const root=new Group(),s=arriving(i);
    s.arrived=1;harbour(root,{})(s);docks(root,s,{})(1);
    let faces=0,calls=0;
    root.traverseVisible(m=>{
      if(!m.isMesh)return;
      const g=m.geometry,full=g.userData.full??g.index.count;
      faces+=Math.max(full,g.index.count-full)/3;
      calls++;
    });
    assert(faces<=70000&&calls<=7,s.def.name+' '+faces+' '+calls);
  }
});

test('leave during the voyage and every step of the ending, disposing even invisible meshes',()=>{
  for(const step of ['ship','crossing','celebrate','fold','wait','open','enter','close','next']){
    const parent=new Group(),instance=game.create({group:parent,PW:1.22,PH:.74}),s=instance.state;
    instance.opened();
    connect(s.track.pieces[0],s.track.edges[0]);
    until(s,()=>s.phase===step);
    instance.update(0,0,[],[]);
    const pending=new Set();
    const watch=obj=>{
      if(!obj||pending.has(obj))return;
      pending.add(obj);obj.addEventListener('dispose',()=>pending.delete(obj));
    };
    parent.traverse(o=>{watch(o.material);watch(o.geometry);if(o.isInstancedMesh)watch(o);
      for(const entry of Object.values(o.material?.uniforms??{}))if(entry.value?.isTexture)watch(entry.value)});
    for(const m of instance.warmMaterials)watch(m);
    instance.dispose();instance.dispose();instance.update(.05,0,[],[]);
    assert.equal(parent.children.length,0);assert.equal(s.phase,'disposed');assert.equal(pending.size,0,step);
  }
});

// Use the same installed log for all three casts to isolate foot traffic
// from the puzzles and rescue events. Sample every physics tick.
for(const level of [2,0,migration])test(levels[level].count+' travellers clear the deck, both rims, each other and the arch',()=>{
  for(const x of [-.13,.13])for(const depth of [3.2,1.17]){
    const l=layout(depth,x),s=simulation(l),t=s.track;
    s.folk=simulation(l,undefined,level).folk;
    for(const a of s.folk)a.edge=t.entry;
    embark(s);connect(t.pieces[0],t.edges[0]);
    const inside=(dock,x,z)=>{
      const dx=Math.max(0,dock.lo+dock.r-x,x-dock.hi+dock.r);
      const dz=Math.max(0,dock.r-z,z-dock.depth+dock.r);
      assert(Math.hypot(dx,dz)<=dock.r+1e-6,'outside leaf '+[x,z]);
    };
    const last=s.folk.map(a=>a.p.clone());
    let touched=0,ship=false,landing=false;
    for(let i=0;i<90*55&&s.phase!=='next';i++){
      const p=room(l,s.origin);
      if(s.phase==='wait')touched=s.world.time;
      tick(s,[],s.phase==='wait'?[{id:'right',x:p.x,y:p.y,d:p.z}]:[]);
      const f=s.ship;
      if(!f.scale&&!f.leaving)continue;
      const visible=s.folk.filter(a=>!a.inside);
      if(!ship){assert.equal(visible.length,s.folk.length);ship=true}
      if(f.leaving)assert(s.folk.every(a=>a.mode!=='aboard'&&a.mode!=='plank'));
      for(const [j,a] of visible.entries()){
        const {p,mode}=a,side=l.sign*(p.x-l.x);
        if(mode==='aboard'){
          const local=p.clone().sub(f.p).applyAxisAngle(V(0,1,0),-f.yaw);
          assert(Math.abs(local.x)<.12&&Math.abs(local.z)<.17);
        }else if(mode==='plank'){
          assert(f.plank===1&&side>=0&&side<=l.sign*(f.p.x-l.x));
          assert(Math.abs(p.z-l.sill+.286)<1e-6&&p.y===l.y);
        }else if(mode==='walk'&&a.edge===t.entry){
          inside(s.roomLeaf,side,l.sill-p.z);landing=true;
        }else if(mode==='done'){
          if(p.z<=l.depth)inside(s.wallLeaf,side,l.depth-p.z);
          else assert(Math.abs(side)<=.036);
          assert(p.y>=l.y&&p.y<=l.y+.09);
          assert(p.distanceTo(last[a.id])<.011,'step too large');
        }
        last[a.id].copy(p);
        for(let k=0;k<j;k++){
          const b=visible[k],space=s.smallCrowd?.047:.067;
          assert(a.p.distanceToSquared(b.p)>=space*space-1e-9,
            'overlap '+[a.id,b.id,a.mode,b.mode,s.phase,i]);
        }
      }
    }
    assert(landing&&ship&&touched>0&&s.ship.leaving>0);
    assert.equal(s.phase,'next');
    assert(s.folk.every(a=>a.inside)&&s.world.time-touched<=12);
  }
});

test('a premature touch wakes the film and attracts attention without revealing the bank',()=>{
  const events=[],s=simulation(layout(),e=>events.push(e)),root=new Group(),render=harbour(root,{});
  render(s);
  const patch=root.getObjectByName('Door film');
  assert(!patch.visible);
  connect(s.track.pieces[0],s.track.edges[0]);
  until(s,()=>s.arrived>=2);
  const p=room(s.layout,s.origin);
  for(let i=0;i<12;i++)tick(s,[],[{id:'left',x:p.x,y:p.y,d:p.z}]);
  render(s);
  assert(patch.visible&&s.reveal===0&&s.phase==='crossing');
  assert.equal(events.filter(e=>e==='plink').length,1);
  assert(s.folk.some(a=>a.mode==='done'&&a.focus===s.atDoor&&a.focus));
  until(s,()=>s.phase==='open');render(s);assert(!patch.visible);
});

test('a party set down by hand anywhere on the home leaf still gathers and goes home',()=>{
  const rand=random(11);
  for(const level of [0,1,2,migration]){
    const s=simulation(layout(3.2,level%2?.13:-.13),undefined,level),l=s.layout,k=s.wallLeaf,e=s.track.exit;
    for(let i=0;i<4000&&s.phase==='ship';i++)tick(s);
    for(const a of s.folk){
      a.lounge=a.hand=null;a.roam=a.joining=false;
      a.p.set(l.x+l.sign*(k.lo+rand()*k.width),l.y+.05,l.depth-rand()*k.depth);
      findLanding(s,a);assert.equal(a.drop,e);
      a.p.copy(a.mark);a.edge=e;a.u=a.dropU;a.mode='walk';a.age=1;
      for(let i=0;i<20;i++)tick(s);
    }
    for(let i=0;i<9000&&s.phase!=='next';i++)tick(s);
    assert.equal(s.phase,'next',s.def.name);
  }
});

test('only a cheer saves the next route, including a cold start outside Lily Ocean',()=>{
  const old=Object.getOwnPropertyDescriptor(globalThis,'window');
  const route=levels.length+61,store=new Map();
  // Everyone who came home on the way there, five a visit.
  const villages=Array.from({length:6},(_,map)=>Array.from({length:5*Math.floor((route+5-map)/6)},(_,i)=>[i%5,'red',0,0]));
  store.set('sporeway',JSON.stringify({version:1,trip:route,villages}));
  const open=()=>game.create({group:new Group(),PW:1.22,PH:.74});
  let instance;
  try{
    Object.defineProperty(globalThis,'window',{configurable:true,value:{location:{search:''},localStorage:{
      getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)
    }}});
    instance=open();
    assert.deepEqual(instance.state.def,crossing(route));
    assert.notEqual(instance.state.world.map,0);
    instance.dispose();
    instance=open();
    assert.equal(instance.state.level,route);
    for(const a of instance.state.folk)safe(instance.state,a);
    instance.dispose();
    instance=open();
    assert.deepEqual(instance.state.def,crossing(route+1));
  }finally{
    instance?.dispose();
    if(old)Object.defineProperty(globalThis,'window',old);
    else delete globalThis.window;
  }
});
