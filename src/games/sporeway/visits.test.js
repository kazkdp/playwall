import assert from 'node:assert/strict';
import test from 'node:test';
import { Group } from 'three';
import { survey,turned,V } from './layout.js';
import { simulation,advance,start } from './simulation.js';
import { levels,crossing } from './levels.js';
import { connect } from './track.js';
import { kinds,visit } from './incidents.js';
import { itinerary,walking } from './visits.js';
import { scares } from './scares.js';
import { resume } from './save.js';

const layout=()=>survey(1.22,.75,V(.14,.2,.98),{scanned:true,z1:3,floorY:-1.25});
test('two familiar introductions, then every guest before any repeat, even on resume',()=>{
  for(const seed of [5,31,3719,9136,99112]){
    const draw=itinerary(kinds,seed),seen=new Map();
    let last,n=0,hits=0;
    for(let i=0;i<650;i++){
      const d=crossing(i),v=draw(i);
      if(d.name==='The Rope Walk')assert.equal(v.kind,'wind');
      if(d.name==='The Curled Fern')assert.equal(v.kind,'dragonfly');
      if(i===30)assert.equal(seen.size,Object.keys(kinds).length);
      if(!walking(d)){assert.equal(v,null,d.name);continue}
      if(i>=30)n++;
      if(!v)continue;
      if(i>=30)hits++;
      assert.notEqual(v.kind,last);
      assert.notEqual(kinds[v.kind].fits?.(d),false);
      assert.equal(v.turn,seen.get(v.kind)??0);
      seen.set(v.kind,v.turn+1);last=v.kind;
    }
    assert.ok(hits/n>.44&&hits/n<.55);
  }
  const s=simulation(layout(),undefined,999999);
  assert.equal(s.trouble?.kind,visit(s.level)?.kind);
});
test('a requested guest waits through carriers, comes once, and keeps testing out of the village',()=>{
  assert.ok(resume({location:{search:'?trouble=unknown'}}).save);
  const progress=resume({location:{search:'?cross=Acorn+Scales&trouble=frog'}});
  const s=simulation(layout(),undefined,progress.trip,progress);
  assert.equal(s.save,undefined);assert.equal(s.trouble,null);
  start(s,levels.findIndex(d=>d.name==='The Shell Ferry'));
  assert.equal(s.trouble,null);
  start(s,levels.findIndex(d=>d.name==='The Fallen Log'));
  assert.equal(s.trouble.kind,'frog');
  start(s,levels.findIndex(d=>d.name==='The Rope Walk'));
  assert.equal(s.trouble.kind,'wind');
});
test('moving viewer, either flank, no late meshes and at most three incident draws or 12k triangles',()=>{
  const root=new Group(),draw=scares(root,{}),count=root.children.length;
  for(const kind of Object.keys(kinds)){
    if(kind==='slip')continue;
    const s=simulation(turned(layout()),undefined,0,{requested:kind}),l=s.layout;
    while(s.clock<1)advance(s,.05);
    for(const p of s.track.pieces)connect(p,p.design);
    let seen=false;
    for(let i=0;i<2400&&s.phase==='crossing';i++){
      s.eye.set(.36*Math.sin(i*.051),l.y+.32+.22*Math.cos(i*.04),l.depth/2+.37*Math.cos(i*.065));
      advance(s,.05);draw(s);
      let calls=0,tris=0;
      root.traverseVisible(o=>{
        if(!o.isMesh)return;
        const g=o.geometry;
        calls++;tris+=g.index.count/3*(o.isInstancedMesh?o.count:g.instanceCount??1);
        const u=o.material.uniforms;
        assert.ok(u.guestEye.value.equals(s.eye));
        assert.ok(u.guestMax.value.z<=l.depth);
      });
      seen||=calls>0;
      assert.ok(calls<=3&&tris<=12000,kind+' '+calls+' '+tris);
      assert.equal(root.children.length,count);
      for(const a of s.folk)if(a.mode==='float'&&a.age>0)
        assert.ok(a.p.distanceTo(s.eye)>=.56,kind);
    }
    assert.ok(seen,kind);assert.equal(s.arrived,s.folk.length,kind);
  }
});

// Touch only after landing, so an intercepted drop or a bird scared off
// before it arrived cannot stand in for pulling, warming or brushing.
test('one gentle hand can help each new guest on both sides, from seated and standing height',()=>{
  for(const sign of [-1,1])for(const height of [-.31,.48]){
    for(const [kind,delay] of Object.entries({fish:1.4,ladybirds:4.6,frost:2.8,jellyfish:4,honey:3,floating:2})){
      const l=turned(survey(1.22,.75,V(sign*.16,height,1),{floorY:-1.25,scanned:true,z1:3}));
      const s=simulation(l,undefined,0,{requested:kind}),t=s.trouble;
      while(s.clock<1)advance(s,.05);
      for(const p of s.track.pieces)connect(p,p.design);
      for(let i=0;i<600&&(t.mode!=='visit'||t.time<delay);i++)advance(s,.05);
      assert.equal(t.mode,'visit',kind);
      if(kind==='ladybirds')assert.ok(s.track.sway.y<-.04);
      if(kind==='jellyfish')assert.equal(t.riders.filter(a=>a.mode==='taken').length,2);
      if(kind==='honey')assert.equal(t.friends.filter(a=>a.hold).length,2);
      if(kind==='floating')assert.ok(t.air.some(a=>a.mode==='float'));
      for(let j=0;j<140&&t.mode==='visit'&&!t.thanked;j++){
        const target=kind==='fish'?t.items[1].p:kind==='frost'?t.friends[0].p:
          kind==='ladybirds'?t.items[3].p:kind==='honey'?t.items[0].p:t.watch;
        const p=target.clone();
        p.y+=kind==='jellyfish'?-.052:kind==='honey'?.015+.002*j:.034;
        assert.ok(Math.hypot(p.x,p.z-l.depth/2)<.71,kind);
        const palm=V(-p.x,p.y,l.depth-p.z);
        advance(s,1/45,[{id:'right',hand:true,shape:{palm,normal:V(0,-1,0)}}]);
      }
      assert.ok(t.thanked,kind);
      if(kind==='honey')assert.ok(t.items[0].open>=1);
      for(let i=0;i<1600&&s.phase==='crossing';i++)advance(s,.05);
      assert.equal(s.arrived,s.folk.length,kind);
      assert.equal(s.track.sway.y,0);
    }
  }
});
