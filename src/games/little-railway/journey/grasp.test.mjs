import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Vector3,Matrix4} from 'three';
import {cargo,capacity} from './cargo.js';
import {route,hitch} from './route.js';

import {toMine} from './mine.js';

function fixture(index=0,uncover=true){
 const parent=new Group(),car=new Group(),state={phase:'loading'},path=route(index);
 const freight=cargo(parent,car,{tone(){},noise(){}}),gems=parent.getObjectByName('Sun crystals');
 freight.reset(state,path);path.pose(car,path.pickup-hitch,.115);
 let t=0,done;
 const tick=(hands=[],frames=1)=>{
   while(frames--){
     t+=1/60;
     done=freight.load(state,t,hands,null,1,1/60);
     freight.draw(state,t,t,()=>{},1/60,0);
   }
   return done;
 };
 const pos=i=>{const m=new Matrix4();gems.getMatrixAt(i,m);return new Vector3().setFromMatrixPosition(m)};
 const hand=(tip,pinch=1,id='left')=>({id,tip,p:tip,manual:true,pinch});
 tick();
 if(uncover){
   for(const z of [-.07,0]){
     for(let i=-11;i<=11;i++)tick([hand(toMine(new Vector3(),i*.01,-z*.68,z).add(freight.trayCentre),0)]);
     tick([],12);
   }
 }
 return {tick,hand,pos,state,gems,car,target:car.position.clone().add(new Vector3(0,.16,0)),tray:freight.trayCentre};
}

test('sweeping at the rim leaves buried gems invisible and unreachable',()=>{
 const {tick,hand,pos,state,tray,gems}=fixture(0,false);
 for(let i=-10;i<=10;i++)tick([hand(toMine(new Vector3(),i*.01,0,.13).add(tray),0)]);
 const m=new Matrix4();
 for(let i=0;i<capacity;i++){
   gems.getMatrixAt(i,m);
   assert.equal(m.getMaxScaleOnAxis(),0);
 }
 tick([hand(pos(4))]);
 assert.equal(state.pickup,null);
 assert.equal(state.holding,false);
});

test('manual digging exposes crystals without spending a delivery',()=>{
 const {tick,hand,pos,state,tray}=fixture(0,false);
 const before=pos(0);
 tick([hand(before)],5);
 assert.equal(state.holding,false);
 tick([]);
 for(let i=0;i<=20;i++)tick([hand(toMine(new Vector3(),-.11+.01*i,.04,-.06).add(tray),0)]);
 tick([],80);
 assert.equal(state.released,0);
 assert.ok(pos(0).y>before.y+.03);
});

test('only one hand owns a gem, a brief dropout is tolerated, a missed drop returns it',()=>{
 const {tick,hand,pos,state,target}=fixture();
 const source=pos(2);
 tick([hand(source),hand(pos(1),1,'right')]);
 assert.equal(state.holding,true);
 tick([hand(target,1,'right')],9);
 assert.ok(pos(2).distanceTo(source)<.001);
 tick([hand(source)],4);tick([hand(source,0)],2);tick([hand(source)],4);
 assert.equal(state.holding,true);
 tick([hand(source,0)],40);
 assert.ok(!state.holding&&!state.released);
 assert.ok(pos(2).distanceTo(source)<.05);
 tick([hand(pos(2))]);tick([hand(target)],10);
 assert.equal(state.aimed,true);
 tick([],60);
 assert.ok(!state.holding&&!state.cargo&&!state.released);
});

for(const index of [0,1,2,3,4,5,6,7])test('six deliberate placements settle into six separate seats on route '+index,()=>{
 const {tick,hand,pos,state,target,car}=fixture(index);
 for(let i=0;i<capacity;i++){
   const id=i%2?'right':'left';
   tick([hand(pos(5),1,id)]);
   assert.equal(state.holding,true);
   tick([hand(target,1,id)],18);
   assert.equal(state.aimed,true);
   assert.equal(state.released,i);
   tick([hand(target,0,id)],6);
   assert.equal(state.released,i+1);
   assert.equal(state.cargo,i);
   tick([],28);
   assert.equal(state.cargo,i+1);
   assert.ok(pos(i).distanceTo(car.position)<.105);
   for(let j=0;j<i;j++)assert.ok(pos(j).distanceTo(pos(i))>.04);
 }
 assert.equal(tick([],36),true);
});

test('a pinch started outside the mine cannot snatch a crystal on entry',()=>{
 const {tick,hand,pos,state,target}=fixture();
 tick([hand(target)]);
 tick([hand(pos(0))],10);
 assert.equal(state.holding,false);
 tick([hand(pos(0),0)]);
 tick([hand(pos(0),.75)]);
 assert.equal(state.holding,true);
 tick([hand(target,.42)],12);
 assert.equal(state.aimed,true);
 tick([hand(target,.1)],26);
 assert.equal(state.cargo,1);
});

test('the three gem cuts keep their colours when a deep stone is loaded first',()=>{
 const {tick,hand,pos,state,gems,target,tray}=fixture();
 const tint=i=>Array.from(gems.instanceColor.array.slice(3*i,3*i+3));
 assert.equal(new Set(Array.from({length:capacity},(_,i)=>String(tint(i)))).size,3);
 const original=tint(1);
 const tip=pos(1);
 tick([hand(toMine(new Vector3(),-.011,.05,.01).add(tray))]);
 assert.equal(state.holding,false);
 tick([]);
 tick([hand(tip)]);
 assert.equal(state.holding,true);
 tick([hand(target)],18);
 tick([hand(target,0)],6);
 tick([],28);
 assert.equal(state.cargo,1);
 assert.deepEqual(tint(0),original);
});
