import test from 'node:test';
import assert from 'node:assert/strict';
import { Group } from 'three';
import { simulation,advance } from './simulation.js';
import { V,survey,turned } from './layout.js';
import { graph,connect } from './track.js';
import { docksFor } from './journey.js';
import { levels } from './levels.js';
import { travellers } from './travellers.js';

const log=levels.find(d=>d.name==='The Fallen Log');
const scans=[[2.4,3.5],[1.28,2.1],[1,1.38]];
const {max,abs,cos,sin}=Math;
// Check the rotating, banked box independently, by projecting its eight
// corners. Use its enclosing AABB so the distance errs on the safe side.
function clearance(f,l,eye){
  const low=V(Infinity,Infinity,Infinity),high=low.clone().negate(),p=V();
  for(const x of [-.21,.21])for(const y of [-.08,.43])for(const z of [-.28,.33]){
    const u=x*cos(f.bank)-y*sin(f.bank);
    p.set(u*cos(f.yaw)+z*sin(f.yaw),x*sin(f.bank)+y*cos(f.bank),z*cos(f.yaw)-u*sin(f.yaw)).add(f.p);
    low.min(p);high.max(p);
  }
  assert(low.y>=l.floor-1e-6&&high.y<=l.bounds.ceiling+1e-6);
  if(f.hidden<=3){
    assert(low.x>=l.bounds.left-1e-6&&high.x<=l.bounds.right+1e-6);
    assert(low.z>=l.bounds.back-1e-6&&high.z<=l.bounds.front+1e-6);
  }
  return p.copy(eye).clamp(low,high).distanceTo(eye);
}

test('every ship carries the entire cast at cap spacing on the first visible frame',()=>{
  const root=new Group(),draw=travellers(root,{});
  for(const trip of levels.keys()){
    const s=simulation(turned(survey(1.22,.74,V(0,.2,.97),{z1:3.2,scanned:true})),undefined,trip);
    assert.equal(s.ship.scale,1);
    s.detail=.56;draw(s);
    let shown=0;
    root.traverseVisible(m=>{if(m.isInstancedMesh)shown+=m.count});
    assert.equal(shown,s.folk.length,s.def.name);
    for(const a of s.folk){
      assert.equal(a.mode,'aboard');
      assert(a.p.distanceTo(s.ship.p)<.22);
      for(const b of s.folk)if(b.id<a.id)assert(a.p.distanceTo(b.p)>=.075);
    }
  }
});

test('a slow turn, gentle landing and empty departure clear both seated and standing players',t=>{
  // Connect the same log in each port so even the longest line has
  // room to disembark without requiring a particular bridge solution.
  for(const [w,z1] of scans){
    let speed=0,turn=0,minGap=Infinity,last=0;
    for(const y of [-.37,.35])for(const x of [-.1,.1])for(let trip=0;trip<6;trip++){
      const space={scanned:true,x0:-w,x1:w,z1,floorY:-1.25,ceilY:1.15};
      const s=simulation(turned(survey(1.22,.74,V(x,y,1),space)),undefined,trip);
      const {layout:l,ship:f}=s,track=s.track=graph(l,log);
      docksFor(l,track);s.trouble=null;
      for(const a of s.folk)a.edge=track.entry;
      connect(track.pieces[0],track.edges[0]);
      const prev=f.p.clone();
      let visible=!!f.scale,yaw=f.yaw,step=0,rotation=0;
      for(let j=0;j<90*36;j++){
        advance(s,1/90);
        if(!step&&s.folk[0].mode==='plank')step=f.time;
        if(!f.scale){
          if(f.leaving)break;
          visible=false;continue;
        }
        minGap=Math.min(minGap,clearance(f,l,s.eye));
        if(visible){
          const angle=abs(Math.atan2(sin(f.yaw-yaw),cos(f.yaw-yaw)));
          speed=max(speed,prev.distanceTo(f.p)*90);
          turn=max(turn,angle*90);
          if(f.time<5.2)rotation+=angle;
        }
        visible=true;yaw=f.yaw;prev.copy(f.p);
        if(!step){
          for(const a of s.folk){
            assert.equal(a.mode,'aboard');
            for(let k=0;k<a.id;k++)assert(a.p.distanceToSquared(s.folk[k].p)>=.075**2);
          }
          if(f.time<4.55)assert(f.p.z>=s.eye.z-.18);
        }
        if(s.phase==='ship')last=max(last,f.time);
      }
      if(w>2)assert(rotation>6.2&&rotation<6.42);
      assert(step>=7&&step<=9);
      assert(f.leaving>0&&!f.scale&&s.folk.every(a=>a.mode!=='aboard'&&a.mode!=='plank'));
    }
    t.diagnostic(JSON.stringify({w,z1,speed,turn,minGap,last}));
    assert(minGap>=.5&&speed<1&&turn<1.6&&last<9);
  }
});

test('a scan too shallow for the hull still starts after three hidden seconds',()=>{
  for(const x of [-.1,.1]){
    const space={scanned:true,x0:-.83,x1:.83,z1:.59,floorY:-1.25,ceilY:1.15};
    const s=simulation(turned(survey(1.22,.74,V(x,-.37,1),space)));
    let hidden=0;
    for(let i=0;i<14*90&&s.phase==='ship';i++){
      advance(s,1/90);
      if(!s.ship.scale)hidden++;
      else assert(clearance(s.ship,s.layout,s.eye)>=.5);
    }
    assert(hidden>=270&&hidden<=272);
    assert.equal(s.phase,'crossing');
  }
});
