import test from 'node:test';
import assert from 'node:assert/strict';
import { V,survey } from './layout.js';
import { connect } from './track.js';
import { simulation,advance } from './simulation.js';
import { trouble } from './incidents.js';
import { levels } from './levels.js';

const hand=(p,active=false,normal=V(0,1,0),id='left')=>({id,...p,active,hand:true,
  shape:{palm:p,normal,curl:0,wrist:V(p.x,p.y,p.z-.07)}});
// The plain log with the trouble under test, so nothing else gets in the way.
const scene=(kind,eye=V(0,.2,.97))=>{
  const heard=[],s=simulation(survey(1.22,.75,eye,{scanned:true,z1:3,floorY:-1.25}),e=>heard.push(e),0);
  s.trouble=trouble({trouble:kind});s.heard=heard;s.eye.copy(eye);
  while(s.clock<1)advance(s,1/45);
  for(const p of s.track.pieces)connect(p,p.design);
  return s;
};
const until=(s,done,limit=60,hands=()=>[])=>{
  for(let i=0;i<limit*45&&!done();i++)advance(s,1/45,hands());
  assert.ok(done(),`within ${limit} s, in ${s.trouble.mode}`);
};
const lost=s=>s.folk.filter(a=>a.mode==='hang'||a.mode==='float');

test('only crossings the party walks by itself can go wrong',()=>{
  for(const d of levels)if(d.trouble){
    assert.ok(trouble(d).mode==='wait');
    assert.ok(!d.boat&&!d.vine&&!d.scales&&!d.edges.some(e=>e[0]==='hand'),d.name);
  }
});
test('a storm leaves some hanging and some floating within reach, and everybody still gets home alone',()=>{
  for(const eye of [V(0,.2,.97),V(-.75,.2,.97),V(.3,.05,.8)]){
    const s=scene('wind',eye);let hung=0,flew=0;
    until(s,()=>{
      for(const a of lost(s)){
        if(a.mode==='hang')hung++;else flew++;
        assert.ok(a.p.distanceTo(s.eye)>.25&&Math.abs(a.p.x-s.layout.x)<.62&&a.p.z>0&&a.p.z<s.layout.depth,`${a.mode} ${a.p.toArray()}`);
        assert.ok(a.p.y>s.layout.y-.1&&a.p.y<s.layout.y+.5);
      }
      return s.phase==='celebrate';
    },120);
    assert.ok(hung>20&&flew>20);assert.equal(s.trouble.mode,'done');
    assert.ok(!s.heard.includes('saved'),'nobody helped');
  }
});
test('a hanging and a floating traveller can be pinched and put back on the bridge',()=>{
  const s=scene('wind');
  for(const mode of ['hang','float']){
    until(s,()=>s.trouble.mode==='after'&&s.folk.some(a=>a.mode===mode));
    const a=s.folk.find(a=>a.mode===mode),cap=()=>a.p.clone().add(V(0,a.cap,0));
    const pinch=(p,on)=>{const h=hand(p,on);h.shape.tip=p;return [h]};
    advance(s,1/45,pinch(cap(),false));advance(s,1/45,pinch(cap(),true));
    assert.equal(a.mode,'pinch');
    const from=cap(),goal=V(s.layout.x,s.layout.y+.13,from.z);
    for(let i=1;i<=30;i++)advance(s,1/45,pinch(from.clone().lerp(goal,i/30),true));
    advance(s,1/45,pinch(goal,false));
    until(s,()=>a.mode==='walk',4);
    assert.ok(a.helped&&s.heard.filter(e=>e==='saved').length>0);
  }
});
test('an open palm under a floating traveller catches it',()=>{
  const s=scene('wind');
  until(s,()=>s.trouble.mode==='after'&&s.folk.some(a=>a.mode==='float'));
  const a=s.folk.find(a=>a.mode==='float');
  until(s,()=>a.mode==='palm',3,()=>[hand(a.p.clone().add(V(0,-.03,0)))]);
});
test('a hand held flat beside the bridge shelters whoever is behind it',()=>{
  const s=scene('wind');until(s,()=>s.trouble.mode==='blow');
  const l=s.layout,dir=s.trouble.dir,at=V(l.x-dir*.17,l.y+.05,l.depth/2);
  let held=0,walked=0;
  until(s,()=>{
    for(const a of s.folk)if(a.mode==='walk'&&a.edge.a>=0&&a.edge!==s.track.exit&&s.trouble.force>.6){
      if(Math.abs(a.p.z-at.z)<.1)walked+=!a.hold;else held+=a.hold;
    }
    return s.trouble.mode==='drop';
  },12,()=>[hand(at,false,V(-dir,0,0))]);
  assert.ok(held>50&&walked>50);
});
