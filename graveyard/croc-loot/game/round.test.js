import test from 'node:test';
import assert from 'node:assert/strict';
import { layout, round, update, SNAP, WARN, value } from './round.js';

const make=(phase='play',elapsed=0)=>{
  const s=round(layout(1.1,.66,{y:.24,z:.79},-.018));
  s.phase=phase; s.elapsed=elapsed;
  return s;
};
function run(s,seconds,inputs=[],event) {
  for (let j=0;j<Math.round(seconds*100);j++) update(s,.01,inputs,event);
}
function at(s,g,id='left',active=true,dz=0) {
  const {scale,glassZ,y}=s.table;
  return {id,active,x:g.x*scale+s.table.x,y:g.y*scale+y,z:(g.z+dz)*scale+glassZ};
}

test('idle is untimed and the first deposit plays exactly three lights',()=>{
  const s=make('idle');
  run(s,12);
  assert.equal(s.croc.phase,'open');
  assert.equal(s.gems.filter(g=>g.status==='mouth').length,1);
  const g=s.gems[0], events=[];
  function record(k){events.push(k);}
  const h=at(s,g);
  update(s,.02,[h],record);
  h.z+=.16; update(s,.04,[h],record);
  update(s,.04,[at(s,s.table.chest)],record);
  assert.equal(s.phase,'count');
  assert.equal(s.score,value[g.kind]);
  run(s,1.68,[],record);
  assert.equal(events.filter(k=>k==='light').length,3);
  assert.equal(s.phase,'play');
  assert.equal(s.banked,1);
});
test('each clack follows the whole advertised warning and accelerating ticks',()=>{
  const s=make(), starts=new Map(), ticks=new Map(), heard=new Set();
  run(s,25,[],(k,c)=>{
    if (k==='warning') {starts.set(c,s.time);ticks.set(c,[]);}
    if (k==='tick') ticks.get(c).push(s.time);
    if (k==='clack') {
      assert.ok(s.time-starts.get(c)>=WARN[c.stage]+SNAP-1e-6);
      const t=ticks.get(c);
      assert.ok(t.length>=4 && t.at(-1)-t.at(-2)<t[1]-t[0]);
      heard.add(c.stage); starts.delete(c);
    }
  });
  assert.equal(heard.size,3);
});
test('the first hand owns the gem and snap releases it without reacquiring',()=>{
  const s=make(); run(s,1);
  const g=s.gems[0], l=at(s,g), r=at(s,g,'right');
  update(s,.01,[r,l]);
  assert.equal(g.owner,'left');assert.equal(s.hands[1].held,null);
  run(s,4,[l]);
  assert.equal(s.caught,1); assert.equal(g.owner,null);
  assert.ok(!s.hands[0].held && s.hands[0].blocked);
  assert.equal(s.score,0);
});
test('front exit at the last instant counts, the hinge and roof never do',()=>{
  for (const direction of ['front','back','above','reenter']) {
    const s=make();run(s,1);
    const g=s.gems[0], c=s.croc, h=at(s,g);
    run(s,.12,[h]);
    while (c.phase!=='snap') update(s,.01,[h]);
    if (direction==='reenter') update(s,.05,[{...h,z:h.z+.16}]);
    if (direction==='front') h.z+=.15;
    if (direction==='above') h.y+=.14;
    if (direction==='back') h.z-=.14;
    run(s,.19,[h]);
    assert.equal(g.clear,direction==='front');
    assert.equal(s.caught,direction==='front'?0:1);
    assert.equal(Boolean(g.owner),direction==='front');
  }
});
test('two hands withdraw, deposit and earn a combo once apiece',()=>{
  const s=make('play',8);run(s,.84);
  const l=at(s,s.gems[0]),r=at(s,s.gems[1],'right');
  update(s,.02,[l,r]);
  assert.deepEqual(s.gems.slice(0,2).map(g=>g.owner),['left','right']);
  l.z+=.16;r.z+=.16;
  run(s,.05,[l,r]);
  assert.ok(s.gems.slice(0,2).every(g=>g.clear));
  const both=[at(s,s.table.chest),at(s,s.table.chest,'right')];
  run(s,.53,both);
  assert.equal(s.score,value[s.gems[0].kind]+value[s.gems[1].kind]+1);
  assert.equal(s.best,2); assert.equal(s.banked,2);
});
test('pinch hysteresis and palm curl, with tracking loss inside and outside',()=>{
  const s=make('idle');run(s,1);
  const g=s.gems[0], h=at(s,g,'right',false);
  h.shape={pinch:.85,curl:0,tip:{...h}};
  update(s,.01,[h]); assert.equal(g.owner,'right');
  h.shape.pinch=.54;
  run(s,.08);update(s,.01,[h]);assert.equal(g.owner,'right');
  run(s,.22);assert.equal(g.status,'mouth');
  const l=at(s,g,'left',false);
  l.shape={pinch:0,curl:.81,palm:{...l}};
  run(s,.03,[l]); assert.equal(g.owner,'left');
  l.shape.palm.z+=.131;
  update(s,.05,[l]);
  run(s,.72);
  assert.equal(g.status,'loose');assert.equal(g.owner,null);assert.equal(s.score,0);
  const open=at(s,g,'right',false); update(s,.03,[open]);open.squeeze=true;
  update(s,.03,[open]);assert.equal(g.owner,'right');
  update(s,.08,[at(s,s.table.chest,'right',false)]);
  assert.equal(s.banked,1);
});
test('dropped loot returns to the tray and a fast swept pass through the chest banks it',()=>{
  const s=make();run(s,1);
  const g=s.gems[0], h=at(s,g);
  update(s,.02,[h]);h.z+=.13;update(s,.03,[h]);
  h.x-=.21;update(s,.05,[h]);h.active=false;run(s,.43,[h]);
  assert.equal(g.status,'loose');assert.equal(s.score,0);
  update(s,.01,[at(s,g)]);
  const chest=at(s,s.table.chest);chest.x+=.21;
  update(s,.085,[chest]);
  assert.equal(s.banked,1);
});
test('one guardian dodges away from the approaching hand, freezes on grab and tightens the window',()=>{
  for (const time of [0,8,18]) for (const side of [-1,1]) {
    const s=make('play',time), c=s.croc;
    run(s,.53);
    const g=s.gems[side===1 && c.stage?1:0], original={...g};
    const reach=at(s,g,'left',false,.115);
    reach.x+=side*.018;
    run(s,.26,[reach]);
    assert.equal(c.phase,'warn');
    assert.ok(c.x*side<-.04 && g.z<original.z-.045);
    const hold=at(s,g);
    update(s,.01,[hold]);
    assert.equal(g.owner,'left');
    const lip=c.z;
    run(s,.08,[hold]);
    assert.equal(c.z,lip);
    assert.ok(!g.clear);
    run(s,.12,[{...hold,z:hold.z+.17}]);
    assert.ok(g.clear);
    assert.equal(s.caught,0);
  }
  assert.ok(WARN[2]<WARN[1] && WARN[1]<WARN[0]);
});
test('a clenched hand cannot camp on the tongue and collect new offers',()=>{
  const s=make(), hand=at(s,{x:0,y:.043,z:s.table.depth});
  run(s,1.06,[hand]);
  assert.equal(s.hands[0].held,null);
  const g=s.gems[0];
  update(s,.01,[at(s,g,'left',false)]);
  update(s,.01,[at(s,g)]);
  assert.equal(g.owner,'left');
});
test('a dropped jewel can be recovered while the same guardian offers fresh loot',()=>{
  const s=make();
  run(s,.7);
  const g=s.gems[0], h=at(s,g);
  update(s,.01,[h]);h.z+=.16;update(s,.05,[h]);
  h.x-=.21;update(s,.05,[h]);h.active=false;run(s,2.2,[h]);
  assert.equal(g.status,'loose');
  assert.ok(s.gems.some(j=>j.status==='mouth'));
  update(s,.02,[at(s,g)]);
  assert.equal(g.owner,'left');
});
test('the same guardian turns gold and guards a twelve-gem pile',()=>{
  const s=make(), c=s.croc;
  run(s,24.98);
  assert.equal(c.gold,false);
  run(s,.54);
  assert.equal(s.croc,c);
  assert.equal(c.gold,true);
  assert.equal(c.phase,'open');
  assert.equal(s.gems.filter(g=>g.status==='mouth').length,12);
  const gold=s.gems.filter(g=>g.status==='mouth');
  for (let i=0;i<2;i++) {
    const g=gold[i], h=at(s,g);
    update(s,.01,[h]); assert.equal(g.owner,'left');
    h.z+=.18; update(s,.04,[h]);update(s,.05,[at(s,s.table.chest)]);
    run(s,.03,[at(s,s.table.chest,'left',false)]);
  }
  assert.equal(s.banked,2);
  assert.equal(c.phase,'warn');
  run(s,4.24); assert.equal(s.phase,'prize');assert.equal(s.caught,0);
  assert.ok(s.tier>=1); assert.ok(s.gems.every(g=>g.status==='hidden'&&!g.owner));
});
test('zero-score wind-up prize, touch rearming and bell replay',()=>{
  const s=make();
  run(s,29.99);assert.equal(s.phase,'play');
  run(s,.61);assert.equal(s.phase,'prize'); assert.equal(s.tier,0);
  update(s,.01,[at(s,s.key,'left',false)]);assert.ok(s.wind>3);
  run(s,.2,[at(s,s.key,'left',false)]);assert.ok(s.wind<3.5);
  run(s,.1,[at(s,s.table.chest,'left',false)]);
  run(s,.12,[at(s,s.table.bell,'left',false)]);
  assert.equal(s.phase,'count');assert.equal(s.elapsed,0);assert.equal(s.run,1);
  run(s,2);assert.equal(s.phase,'play');assert.equal(s.banked,0);
});
test('stationary reach, single mouth, deck clearance and Home exclusion across wall sizes',()=>{
  for (const w of [.6,.8,1.1,2.8]) for (const h of [.4,.66,1.8]) for (const y of [.13,.24,.38]) {
    const table=layout(w,h,{y,z:.79},-.018);
    const s=round(table); s.phase='play';s.elapsed=8;run(s,.8);
    const {scale}=table;
    for (const p of [table.chest,table.bell,...s.gems.slice(0,2)]) {
      const target=at(s,p);
      assert.ok(Math.hypot(Math.max(0,Math.abs(target.x)-.16),target.y-y+.15,target.z-.772)<.63);
      assert.ok(w/2+.045-target.x>.22);
      assert.ok(target.z>.14);
    }
    assert.ok(s.croc.y-.102*s.croc.scale>-.173);
    assert.ok(table.y-.173*scale>=-h/2-1e-6);
    assert.ok(s.croc.z+.082*s.croc.scale<table.chest.z-.076);
  }
});
