import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Group,Texture,Vector3} from 'three';
import {builds,buildRoute} from './builds.js';
import {boarding,invitations,landing} from './waystop.js';
import {loadScene} from './scenery-fixture.mjs';
import {railway} from './play.js';
import {hitch} from './route.js';

test('defer blocked visits and rest after each four successful draws',()=>{
  const draw=invitations();
  const rounds=[];
  for(let i=1;i<=10;i++){
    if(draw(i,i===2?null:{}))rounds.push(i);
    if(i!==2)assert.equal(draw(i,{}),null);
  }
  assert.deepEqual(rounds,[3,4,5,6,8,9,10]);
});

test('the balloon clears track, furniture and head space without changing the route',()=>{
  for(const space of [undefined,{scanned:true,x0:-2,x1:2,z1:2.5}]){
    const context={space,scale:.8,y:0,glass:0,boxes:[],eye:new Vector3(0,.56,1.44)};
    for(let i=0;i<builds.length;i++){
      const {path}=buildRoute(i,context);
      const site=landing(path,context);
      if(i===1||i===2)assert.ok(site);
      if(!site)continue;
      const {deck,stop}=site;
      const car=path.at(stop-hitch);
      assert.ok(stop<path.room-.22);
      assert.ok(deck.distanceTo(context.eye)*context.scale>.30);
      for(let s=0;s<path.room;s+=.01){
        const p=path.at(s);
        assert.ok(Math.hypot(deck.x-p.x,deck.z-p.z)>.245);
        if(p.y-car.y>.16)assert.ok(Math.hypot(car.x-p.x,car.z-p.z)>.15);
      }
      const boxes=[new Box3(new Vector3(-2,-1,.15),new Vector3(2,1,2))];
      assert.equal(landing(path,{...context,boxes}),null);
      assert.equal(landing(path,{...context,space:{tooClose:true}}),null);
    }
  }
});

test('one palm owns a distant passenger, including a brief tracking gap',()=>{
  const eye=new Vector3(0,.7,2),deck=new Vector3(0,0,.6),seat=new Vector3(.31,0,.6);
  const step=boarding(deck,seat,.8);
  const palm=(x,id='left')=>({id,manual:true,p:new Vector3(x,.38,1.65)});
  assert.deepEqual(step([palm(0)],eye,.02),{});
  assert.ok(step([palm(.06)],eye,.02).pickup);
  assert.deepEqual(step([palm(.2,'right')],eye,.12),{});
  assert.ok(step([palm(.16)],eye,.02).board);
});

for(const [round,action] of [[2,'board'],[3,'board'],[2,'ignore'],[3,'hold'],[2,'retry']]){
  test('balloon on round '+round+' — '+action,async()=>{
    const [engine,windroot,gateModel,scenery,marshModel,waystops]=await Promise.all(
      ['emerald-express','Windroot','Gates','Wayside','LanternMarsh','Waystops'].map(loadScene));
    const head=new Group();
    head.position.set(0,.2,1.15);
    const game=railway({head,windroot,gateModel,scenery,marshModel,waystops,
      group:new Group(),PW:1.1,PH:.66,room:{glassZ:0},painting:new Texture(),billows:new Texture()},
      engine,{tone(){},noise(){},success(){}});
    const {state,root}=game;
    assert.equal(game.encounter,'quiet');
    game.previewRoute(round);
    const dt=1/30;
    function tick(p){
      const palm=p?.clone().multiplyScalar(root.scale.x).add(root.position);
      game.update(dt,palm?[{id:'left',hand:true,shape:{palm}}]:[]);
    }
    function until(done,limit,p){
      let n=0;
      while(!done()&&n++<limit/dt)tick(p);
      assert.ok(done(),state.phase+' / '+game.encounter);
      return n*dt;
    }
    for(const p of game.points)if(state.phase==='build')tick(p);
    until(()=>game.encounter==='arrive',35);
    const basket=root.getObjectByName('Balloon');
    assert.ok(basket.position.z<0,'the balloon starts behind the glass');
    until(()=>game.encounter==='invite',10);
    const deck=root.getObjectByName('Halt').position;
    const wagon=root.getObjectByName('Crystal Wagon');
    assert.equal(state.phase,'lap');
    assert.ok(deck.z>0,'Pippin reaches the room before inviting a hand');
    const seat=wagon.position.clone();
    const lift=deck.clone();
    lift.y+=.06;
    function scoop(){
      tick(deck);tick(lift);
      assert.equal(game.encounter,'carry');
      assert.ok(wagon.position.distanceTo(seat)>.002);
    }
    if(action!=='ignore')scoop();
    if(action==='board'){
      until(()=>game.encounter==='recover',.4);
      until(()=>game.encounter==='invite',1);
      scoop();
      for(let i=1;i<=8;i++)tick(lift.clone().lerp(seat,i/10).add(new Vector3(0,i*.011,0)));
      until(()=>game.encounter==='ride',1);
      assert.ok(['lap','return'].includes(state.phase));
      const passenger=root.getObjectByName('Pippin');
      const wait=until(()=>root.getObjectByName('Pip').visible,12);
      assert.ok(wait>3&&wait<12);
      assert.ok(passenger.position.distanceTo(wagon.position)<.06);
      assert.ok(passenger.position.z<0);
      until(()=>game.encounter==='reunion',3);
      until(()=>game.encounter==='done',5);
    }else{
      if(action==='retry'){
        let elapsed=0;
        while(game.encounter!=='watch'&&elapsed<13){
          if(game.encounter==='invite'){
            tick(deck);tick(lift);elapsed+=2*dt;
          }else{
            tick();elapsed+=dt;
          }
        }
        assert.equal(game.encounter,'watch');
      }else until(()=>game.encounter==='watch',10,action==='hold'?lift:null);
      until(()=>game.encounter==='farewell',1.4);
      assert.ok(['lap','return'].includes(state.phase));
      until(()=>game.encounter==='done',4);
      assert.ok(wagon.position.distanceTo(seat)>.3);
    }
    assert.equal(root.getObjectByName('Balloon Halt').visible,false);
    until(()=>state.round!==round,65);
    assert.equal(state.deliveries,1);
    // The compact Corkscrew has no safe landing. Cedar Cape does.
    assert.equal(game.encounter,round===2?'approach':'quiet');
    if(round===2&&action==='board'){
      until(()=>state.phase==='build',3);
      for(const p of game.points)if(state.phase==='build')tick(p);
      until(()=>game.encounter==='invite',35);
      assert.equal(state.world,'Lantern Marsh');
      assert.equal(root.getObjectByName('Waystop sheep').visible,true);
      assert.equal(root.getObjectByName('Balloon Halt').visible,false);
    }
    game.dispose();
  });
}
