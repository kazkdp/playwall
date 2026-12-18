import test from 'node:test';
import assert from 'node:assert/strict';
import { createJellies, createPip } from './index.js';

function check(rig) {
  rig.root.updateMatrixWorld(true);
  let count=0;
  rig.root.traverse(o=>{
    assert.ok(o.matrixWorld.elements.every(Number.isFinite));
    if(o.isMesh)count++;
    for(const {value} of Object.values(o.material?.uniforms??{})){
      if(typeof value==='number')assert.ok(Number.isFinite(value));
    }
  });
  assert.ok(count>0);
}
test('standalone trio animates and reacts to touch',()=>{
  const rig=createJellies();
  assert.deepEqual(rig.groups.map(g=>g.name),['Bumbo','Wiggle','Pip']);
  for(let i=0;i<3;i++){
    for(let j=0;j<25;j++)rig.update(1/72,{tips:[{id:'right',x:(i-1)*.2,y:.096,d:.04}],cue:{focus:i}});
    assert.ok(rig.state.players[i].squish>0);
    check(rig);
  }
  rig.dispose();
});
test('both stretch rigs work independently',()=>{
  for(const small of [true,false]){
    const rig=createPip({small});
    rig.update(.016,{pull:{x:.32},run:true});
    check(rig);
    rig.dispose();
  }
});
