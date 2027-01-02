import test from 'node:test';
import assert from 'node:assert/strict';
import { Group } from 'three';
import { V,survey,turned } from './layout.js';
import { simulation,advance } from './simulation.js';
import { levels,crossing } from './levels.js';
import { safe } from './journey.js';
import { resume } from './save.js';
import { visitor } from './landscape.js';
import { stageFor,village } from './village.js';

function browser(raw=null){
  const win={
    location:{search:'',pathname:'/playwall/',replace(url){this.search=new URL(url,'https://example.org').search}},
    localStorage:{
      getItem(key){assert.equal(key,'sporeway');return raw},
      setItem(key,value){assert.equal(key,'sporeway');raw=value},
    },
  };
  return win;
}
const layout=()=>turned(survey(1.22,.74,V(.12,.2,.95),{scanned:true,z1:3,floorY:-1.25}));
function launch(win,emit){
  const progress=resume(win);
  return simulation(layout(),emit,progress.trip,progress);
}
function finish(s){
  for(const a of s.folk)safe(s,a);
}

test('close at the celebration, reload for 108 crossings, keep every outfit and meet all twelve before repeats',()=>{
  const win=browser(),seen=new Set(),stages=Array.from({length:6},()=>new Set());
  let s=launch(win),visitors=0;
  for(let trip=0;trip<108;trip++){
    const map=trip%6,v=s.world.villages[map];
    assert.equal(s.trip,trip);
    assert.deepEqual(s.def,crossing(trip));
    assert.equal(s.view,trip%12);
    assert.equal(s.ship.route,trip%5);
    assert.equal(s.layout.sign,layout().sign);
    assert.equal(s.world.map,map);
    assert.equal(v.visits,Math.floor(trip/6));
    stages[map].add(stageFor(v.visits));
    const guests=s.folk.filter(a=>a.rare);
    assert(guests.length<=1);
    if(guests.length){
      const id=guests[0].rare;
      assert.equal(Math.floor((id-1)/2),map);
      assert.equal(seen.has(id),seen.size===12);
      if(seen.size<12){
        const other=id%2?id+1:id-1;
        assert.equal(visitor(trip,{residents:[{rare:id}]}),other);
      }
      seen.add(id);visitors++;
    }
    // No credit for leaving someone behind.
    for(const a of s.folk.slice(0,-1))safe(s,a);
    assert.equal(resume(win).trip,trip);
    safe(s,s.folk.at(-1));
    const next=launch(win);
    const clothes=w=>w.villages.map(v=>v.residents.map(({id,type,pack,rare})=>[id,type,pack,rare]));
    assert.deepEqual(clothes(next.world),clothes(s.world));
    assert.equal(next.world.villages[map].residents.filter(r=>r.rare).length,
      [...seen].filter(id=>Math.floor((id-1)/2)===map).length);
    s.phase='next';advance(s,1/90);
    assert.equal(next.level,s.level);
    assert.deepEqual(next.layout.dock,s.layout.dock);
    for(const key of ['x','y','dark','amber','festival','homes'])assert.equal(next.world.light[key],s.world.light[key]);
    s=next;
  }
  assert.equal(seen.size,12);assert.equal(visitors,36);
  for(const steps of stages)assert.equal(steps.size,10);
});

test('both views of every stage keep one village draw within the triangle budget',()=>{
  for(let map=0;map<6;map++)for(let visits=0;visits<10;visits++)for(const deep of [true,false]){
    const bank=new Group();
    const residents=Array.from({length:visits*12},(_,i)=>({type:'ink',pack:4,rare:i<2?map*2+i+1:0}));
    const job=village(bank,{}, {},map,.32,deep,{visits,residents});
    while(!job.next().done){}
    assert.equal(bank.children.length,1);
    const {geometry:g,material}=bank.children[0];
    assert(g.index.count<=45000);
    assert.equal(g.attributes.pivot.count,g.attributes.position.count);
    assert.equal(material.uniforms.latest.value,visits+1);
    g.dispose();material.dispose();
  }
});

test('bad versions, malformed villages, unavailable storage and a stale tab cannot stop a trip',()=>{
  const good=browser();finish(launch(good));
  const record=JSON.parse(good.localStorage.getItem('sporeway'));
  for(const raw of [null,'{','null','[]',JSON.stringify({...record,version:0}),
    JSON.stringify({...record,trip:-1}),JSON.stringify({...record,trip:1.5}),
    JSON.stringify({...record,villages:[[[0,'constructor',0,0]],[],[],[],[],[]]})]){
    const win=browser(raw),s=launch(win);
    assert.equal(s.def.name,'The Fallen Log');
    finish(s);assert.equal(resume(win).trip,1);
  }
  const fail=()=>{throw Error('unavailable')};
  for(const win of [{get localStorage(){fail()}},{localStorage:{getItem:fail,setItem:fail}},
    {localStorage:{getItem:()=>null,setItem:fail}}]){
    const s=launch(win);finish(s);s.phase='next';advance(s,1/90);
    assert.equal(s.def.name,'The Rope Walk');
  }
  const stale=launch(good);
  finish(launch(good));finish(launch(good));finish(stale);
  assert.equal(resume(good).trip,3);
});

test('version reload keeps both testing shortcuts and neither can overwrite the real trip',async()=>{
  const {reloadIfStale}=await import('../../version.js');
  const win=browser();finish(launch(win));
  const index=levels.findIndex(l=>l.name==='The Flower Wheel');
  for(const [search,name] of [['?fresh=1','The Fallen Log'],['?cross=The Flower Wheel','The Flower Wheel'],
    ['?cross='+(index+1),'The Flower Wheel'],['?cross=100',crossing(99).name],['?fresh=1&cross=The+Flower+Wheel','The Flower Wheel']]){
    win.location.search=search;
    assert(reloadIfStale(win,'next'));
    const s=launch(win);assert.equal(s.def.name,name);finish(s);
    win.location.search='';assert.equal(launch(win).def.name,'The Rope Walk');
  }
});

test('a visitor steps off once with the same speed, grip and mass as the usual passenger',()=>{
  const win=browser();
  for(let trip=0;trip<36;trip++){
    const events=[],s=launch(win,(name,p,id)=>{if(name==='visitor')events.push(id)});
    const guest=s.folk[2];
    if(guest.rare){
      const ordinary=s.folk.find(a=>a!==guest&&a.type===guest.type);
      if(ordinary){
        assert.equal(guest.spec,ordinary.spec);
        assert.equal(guest.cap,ordinary.cap);
      }
      for(let i=0;i<1200&&!events.length;i++)advance(s,1/90);
      assert.equal(guest.mode,'walk');
      for(let i=0;i<90;i++)advance(s,1/90);
      assert.deepEqual(events,[guest.rare]);
    }
    finish(s);
  }
});

test('restore all twenty original Great Migration residents and save again',()=>{
  const rows=Array.from({length:20},(_,i)=>[i,'red',i%5,0]);
  const win=browser(JSON.stringify({version:1,trip:1,villages:[rows,[],[],[],[],[]]}));
  const s=launch(win);
  assert.equal(s.trip,1);
  finish(s);
  const next=launch(win);
  assert.equal(next.trip,2);
  assert.deepEqual(next.world.villages[0].residents.map(r=>[r.id,r.type,r.pack,r.rare]),rows);
});
