import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Texture,Vector3} from 'three';
import {railway} from './play.js';
import {loadScene} from './scenery-fixture.mjs';
import {brush,deck,surprises} from './waystop.js';

test('the shuffled session has quiet trips, deferred draws and no repeated neighbours',()=>{
  const draw=deck(()=>.23),cards=[],rounds=[];
  assert.equal(draw(1,{}),undefined);
  assert.equal(draw(2,null),undefined);
  for(let i=3;i<=74;i++){
    const name=draw(i,{});
    if(name){
      cards.push(name);
      rounds.push(i);
      assert.equal(draw(i,{}),undefined);
    }
  }
  assert.deepEqual(cards.slice(0,2),['balloon','sheep']);
  assert.equal(rounds[0],3);
  for(let i=1;i<rounds.length;i++){
    assert.equal(rounds[i]-rounds[i-1],i%4===0?2:1);
    assert.notEqual(cards[i],cards[i-1]);
  }
  for(let i=0;i<28;i+=7)assert.deepEqual(new Set(cards.slice(i,i+7)),new Set(surprises));
});

test('brush rejects stationary hands, alternating hands and tracking jumps',()=>{
  const eye=new Vector3(0,.5,2);
  const stroke=brush(new Vector3(),1);
  const at=(x,id=1,z=0)=>stroke([{id,manual:true,p:new Vector3(x,0,z)}],eye);
  assert.ok(!at(-.09)&&!at(-.09)&&!at(.03,2)&&!at(-.09)&&!at(.09));
  assert.ok(at(.04));
  assert.ok(!at(0,1,1.7)&&at(.09,1,1.7));
});

const cases={
  sheep:['Fleece',.055],moth:['Parcel',.01],station:['Pippin',.01],whale:['Mooncalf',.01],express:['Bell',-.082],water:['Lever',.059]
};
for(const [kind,[part,height]] of Object.entries(cases))for(const help of [true,false]){
  test(kind+(help?' travels through the gate':' resolves itself')+' and the next trip starts',async()=>{
    const [engine,windroot,gateModel,scenery,marshModel,waystops]=await Promise.all(
      ['emerald-express','Windroot','Gates','Wayside','LanternMarsh','Waystops'].map(loadScene));
    const head=new Group();
    head.position.set(0,.2,1.15);
    const game=railway({head,windroot,gateModel,scenery,marshModel,waystops,
      group:new Group(),PW:1.1,PH:.66,room:{glassZ:0},painting:new Texture(),billows:new Texture(),
      waystopDeck:round=>round===(help?2:3)?kind:null},engine,{tone(){},noise(){},success(){}});
    const {state,root}=game;
    const round=help?2:3;
    game.previewRoute(round);
    const seen=new Set(),phases=new Set();
    let elapsed=0;
    const tick=p=>{
      const palm=p?.clone().multiplyScalar(root.scale.x).add(root.position);
      game.update(1/30,palm?[{id:'right',hand:true,shape:{palm}}]:[]);
      elapsed+=1/30;
      seen.add(game.encounter);
      phases.add(state.phase);
    };
    for(const p of game.points)if(state.phase==='build')tick(p);
    for(let i=0;i<1100&&game.encounter!=='invite';i++)tick();
    assert.equal(game.encounter,'invite');
    const site=root.getObjectByName('Waystop '+kind);
    const wagon=root.getObjectByName('Crystal Wagon');
    const start=elapsed;
    const opening=wagon.position.clone();
    assert.equal(state.phase,'lap');
    if(help){
      const point=site.getObjectByName(part);
      const p=root.worldToLocal(point.getWorldPosition(new Vector3()));
      p.y+=height;
      tick(p);
      p.y+=.055;
      tick(p);
      if(game.encounter==='carry'){
        for(let j=1;j<=8;j++){
          const q=p.clone().lerp(wagon.position,j/9);
          q.y=p.y+.03;
          tick(q);
        }
      }
      assert.ok(seen.has('board'),game.encounter);
    }else{
      // A missed invitation must keep rolling even if neither hand returns.
      for(let i=0;i<24;i++){
        const last=wagon.position.clone();
        tick();
        assert.ok(wagon.position.distanceTo(last)>.001,'wagon paused');
      }
    }
    assert.ok(wagon.position.distanceTo(opening)>.002);
    for(let i=0;i<730&&game.encounter!=='done';i++){
      tick();
      if(game.encounter==='payoff')assert.ok(wagon.position.z<0);
    }
    assert.equal(game.encounter,'done');
    assert.ok(elapsed-start<22);
    assert.equal(seen.has('miss'),!help);
    assert.equal(seen.has('ride'),help);
    assert.equal(seen.has('payoff'),help);
    assert.equal(site.visible,false);
    assert.ok(!phases.has('waystop')&&!phases.has('approach'));
    for(let i=0;i<2000&&state.round===round;i++)tick();
    assert.equal(state.round,round+1);
    assert.equal(state.deliveries,1);
    assert.equal(game.encounter,'quiet');
    game.dispose();
  });
}
