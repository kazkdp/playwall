import test from 'node:test';
import assert from 'node:assert/strict';
import { placement, contacts, spring, tops } from '../src/games/jelly-jam/play.js';
import { touches } from '../src/games/jelly-jam/hands.js';

const layout = placement(1.1,.66);
const at = (i,h,d=0) => ({
  x:layout.x + (i-1)*layout.s, y:layout.y + h*layout.s, z:layout.z + d*layout.s,
});
const tip = (i,h,d,id='right') => {
  const p = at(i,h,d);
  return { id, x:p.x, y:p.y, d:p.z };
};

test('singers stay in front of the glass and their centres stay clear of the exit ring', () => {
  for (const w of [.6,.78,1.1,2.8]) for (const h of [.4,.66,1.8]) for (const eye of [-.4,.24,.6]) {
    const {x,y,z,s} = placement(w,h,eye);
    assert.ok(z-.4*s > 0);
    assert.ok(w*.5+.045-(x+s) > .22);
    assert.ok(y-.19*s >= -h*.5 && y+1.32*s < h*.5);
  }
});

test('a continuous press bends deeper and then releases even if tracking vanishes', () => {
  const read = contacts(layout);
  const tap = read(.016,[tip(2,.84,0)],[])[2];
  assert.ok(tap && tap.depth<.1);
  const pressed = read(.016,[tip(2,.44,.1)],[])[2];
  assert.ok(pressed.depth>.85 && pressed.down);
  assert.ok(read(.016,[],[])[2]);
  assert.equal(read(.032,[],[])[2],null);
  assert.equal(read(.016,[tip(2,.5,2)],[])[2],null);
});

test('front poke uses travel into the jelly instead of press speed', () => {
  const read=contacts(layout);
  const first=read(.016,[tip(0,.47,.345)],[])[0];
  assert.equal(first.down,false);
  assert.ok(first.depth<.08);
  assert.ok(read(.016,[tip(0,.47,.08)],[])[0].depth>.6);
});

test('palms can touch two jellies and a steady hold buzzes once', () => {
  const read=contacts(layout);
  let buzzes=0;
  const hands=['left','right'].map((id,i)=>({
    id, hand:true, shape:{ palm:at(i*2,.69) }, buzz:()=>{buzzes++;},
  }));
  for (let f=0;f<20;f++) {
    const hits=read(.016,[tip(1,.8,.1,'left')],hands);
    assert.deepEqual(hits.map(Boolean),[true,false,true]);
  }
  assert.equal(buzzes,2);
});

test('the hat and curl respond to light taps above the main bodies', () => {
  for (const i of [0,1]) {
    assert.equal(contacts(layout)(.02,[tip(i,tops[i]+.12,0)],[])[i].depth,0);
  }
});

test('controller ray requires an active trigger and cannot aim backwards', () => {
  const read=contacts(layout);
  const h={id:'left',hand:false,...at(1,.6,2),dir:{x:0,y:0,z:-1}};
  assert.equal(read(.05,[],[h])[1],null);
  h.active=true;
  assert.ok(read(.05,[],[h])[1].remote);
  h.dir.z=1;
  assert.equal(read(.05,[],[h])[1],null);
});

test('a full press springs back to rest at both short and long frame times', () => {
  for(const dt of [1/90,.05]) {
    const p={squish:0,speed:0};
    for(let t=0;t<.6;t+=dt) spring(p,1,dt);
    assert.ok(p.squish>.99);
    let min=0;
    for(let t=0;t<1.2;t+=dt) { spring(p,0,dt); min=Math.min(min,p.squish); }
    assert.ok(min<-.1 && min>=-.36);
    assert.ok(Math.abs(p.squish)<.001);
  }
});

test('a palm can slide between singers on a small wall without chatter at the midpoint', () => {
  const small = placement(.6,.4), read = contacts(small);
  const ids = [.4,.49,.52,.492,.509,.495,.54,.62].map(x => {
    const palm = { x:small.x+x*small.s, y:small.y+.5*small.s, z:small.z };
    return read(1/90,[],[{id:'left',hand:true,shape:{palm}}]).find(Boolean)?.i;
  });
  assert.deepEqual(ids,[1,1,1,1,1,1,1,2]);
});

test('lowering a controller ray can push a jelly all the way down', () => {
  const read = contacts(layout);
  const play = height => read(.016,[],[
    {id:'left',hand:false,...at(2,height,2),active:true,dir:{x:0,y:0,z:-1}},
  ])[2];
  assert.ok(play(.815).depth < .1);
  assert.equal(play(.29).depth,1);
});

test('a cluster of fingertips dents one singer, two hands can share it and tracking loss releases it', () => {
  const read = contacts(layout);
  const joint = (i,dx,id='right') => {
    const point = at(i,.48,.2);
    return { ...point, id, x:point.x+dx*layout.s };
  };
  const fingers = [joint(1,.1),joint(1,.18),joint(1,-.08),joint(0,.1)];
  const hits=read(.01,[tip(1,.48,.2),tip(1,.49,.18,'left')],[],fingers);
  assert.deepEqual(hits.map(Boolean),[false,true,false]);
  assert.equal(hits[1].points.length,5);
  assert.ok(hits[1].points.every(p=>!p.down && p.i===1 && Number.isFinite(p.z)));
  assert.deepEqual(read(.05,[],[]),[null,null,null]);
  assert.equal(read(.01,[],[],[joint(0,.1)])[0].points.length,1);
});

test('pinches follow the hat and curl past the poke volume, losing tracking releases the grip',()=>{
  for(const [i,y,prop] of [[0,.96,'hat'],[1,1.24,'curl']]){
    const read=touches(layout);
    const sample=h=>read(.016,[tip(i,h,0)],[{id:'right',hand:true,active:true,
      shape:{tip:at(i,h),pinch:.91}}]).pressed[i];
    assert.equal(sample(y).prop,prop);
    assert.ok(sample(y+.38).pull>.36);
    assert.ok(sample(y-.26).pull<-.24);
    assert.ok(!read(.05,[],[]).pressed.some(Boolean));
  }
});

test('two arm holds stay independent, cheek contacts share one target and high fives persist',()=>{
  const read=touches(layout);
  const pair=(i,w,h,active)=>[-1,1].map((sign,k)=>({
    id:['left','right'][k],hand:false,active,...at(i+sign*w,h,.035),
  }));
  let hit=read(.016,[],pair(1,.415,.61,true)).pressed;
  assert.equal(hit[1].grips.length,2);
  const raised=pair(1,.415,.61,true);
  raised[0].y+=.19*layout.s;
  raised[1].y-=.18*layout.s;
  hit=read(.016,[],raised).pressed;
  assert.ok(hit[1].grips[0].pull>.16 && hit[1].grips[1].pull<-.14);
  read(.05,[],[]);
  hit=read(.016,[],pair(2,.214,.43,false)).pressed;
  assert.equal(hit[2].cheeks,true);
  assert.equal(hit.filter(Boolean).length,1);
  read(.05,[],[]);
  const five=pair(1,.433,.6,false).slice(0,1);
  assert.equal(read(.016,[],five).pressed[1].prop,'five');
  assert.equal(read(.016,[],five).pressed[1].prop,'five');
});
