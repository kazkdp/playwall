import test from 'node:test';
import assert from 'node:assert/strict';
import { Group } from 'three';
import { survey,turned,V } from './layout.js';
import { simulation,start,advance } from './simulation.js';
import { levels } from './levels.js';
import { connect,graph } from './track.js';
import { docksFor } from './journey.js';
import { center,height,widthAt } from './berths.js';
import { woodland } from './woodland.js';

const room={x0:-2,x1:1.94,z0:.15,z1:3.1,ceilY:1.13,floorY:-1.3,scanned:true};
const layout=(eye=0,scan=room,boxes=[])=>turned(survey(1.22,.74,V(eye,.2,.95),scan,boxes,-.018));

test('two clear lanes alternate at equal offsets, a blocked lane stays blocked across laps',()=>{
  const box={min:V(-1,-1,0),max:V(-.15,.5,2)};
  for(const boxes of [[],[box]]){
    const s=simulation(layout(0,room,boxes)),first=s.layout.x;
    const views=new Set(),routes=new Set();
    for(let i=0;i<36;i++){
      const last=s.ship;
      if(i)start(s,i%levels.length);
      assert.equal(s.layout.x,boxes.length||!(i%2)?first:-first);
      if(boxes.length)assert(s.layout.x<0);
      assert.equal(s.world.map,i%6);
      assert.equal(s.deep,!!(Math.floor(i/6)%2));
      if(i)assert.notEqual(last.route,s.ship.route);
      if(i<12)views.add(s.view);
      routes.add(s.ship.route);
    }
    assert.equal(views.size,12);assert(routes.size>=5);
  }
});

test('every approach clears a moving head, stays in the scan and avoids the bridge on both sides',()=>{
  for(const scan of [room,{...room,z1:1.6,x0:-1.2,x1:1.2}])for(const eye of [-.12,.12]){
    const s=simulation(layout(eye,scan));
    for(let level=0;level<10;level++){
      if(level)start(s,level);
      const l=s.layout,f=s.ship;
      let visible=0;
      for(let i=0;i<500;i++){
        s.eye.set(.32*Math.sin(i*.033),l.y+.32+.17*Math.cos(i*.03),l.depth*.5+.35*Math.sin(i*.029));
        advance(s,1/90);
        if(f.scale<=.001)continue;
        visible++;
        const {x,y,z}=f.p,c=Math.cos(f.yaw),sn=Math.abs(Math.sin(f.yaw));
        const w=.21*c+.33*sn,back=.28*c+.21*sn,front=.33*c+.21*sn;
        assert(x-w>=-scan.x1-1e-6&&x+w<=-scan.x0+1e-6);
        assert(y-.08>=l.floor-1e-6&&y+.43<=scan.ceilY+1e-6);
        assert(z-back>=l.depth+l.glassZ-scan.z1-1e-6&&z+front<=l.depth+l.glassZ-scan.z0+1e-6);
        const dx=Math.max(0,Math.abs(s.eye.x-x)-w),dy=Math.max(0,s.eye.y-y-.43,y-.08-s.eye.y);
        const dz=Math.max(0,s.eye.z-z-front,z-back-s.eye.z);
        assert(Math.hypot(dx,dy,dz)>=.5,'near head '+[eye,level,i]);
        assert(z+front<=l.sill||Math.abs(x-l.x)>=w+.04||y>l.y+.38||y<l.y-.5,
          'crosses bridge '+[eye,level,i,x,y,z]);
      }
      assert(visible>390&&s.phase==='crossing',[level,eye,visible,s.phase].join());
    }
  }
});

test('all twelve views take the party through the aperture and close within twelve seconds',()=>{
  const s=simulation(layout()),root=new Group(),banks=woodland(root,s.layout,{});
  const window=root.children[0];
  for(let level=0;level<12;level++){
    if(level)start(s,level);
    // Isolate the two ends with the same delayed log between them.
    const l=s.layout,t=s.track=graph(l,levels[0]);
    docksFor(l,t);s.trouble=null;
    for(const a of s.folk)a.edge=t.entry;
    let touch=0,entered=false;
    for(let i=0;i<90*55&&s.phase!=='next';i++){
      if(i===1120)connect(t.pieces[0],t.edges[0]);
      const tips=[];
      if(s.phase==='wait'){
        touch=s.world.time;
        tips.push({id:'left',x:-s.origin.x,y:s.origin.y,d:l.depth+l.glassZ-s.origin.z});
      }
      advance(s,1/90,[],tips);
      banks.update(s,1);
      assert.equal(window.visible,!!s.reveal);
      if(s.reveal){
        const visible=window.children[0].children.filter(o=>o.visible);
        assert.equal(visible.length,1);
        assert.equal(visible[0].scale.x,-l.sign);
        assert.equal(!!visible[0].getObjectByName('Passage'),s.deep);
        if(s.phase==='enter')entered=true;
      }
      for(const a of s.folk){
        if(a.mode!=='walk'||a.edge!==t.entry)continue;
        const d=l.sill-a.p.z;
        assert(d>=-1e-6&&d<=.4&&Math.abs(a.p.x-center(l,d))<=widthAt(l.dock,d));
        assert(Math.abs(a.p.y-height(l,d))<.001,[level,i,d,a.p.y,height(l,d),a.id].join());
      }
    }
    assert.equal(s.phase,'next',s.def.name);
    assert(touch&&entered&&s.world.time-touch<=12);
    assert(s.folk.every(a=>a.inside&&a.p.z>l.depth+(s.deep?.82:.32)));
    assert(!window.visible);
  }
  banks.dispose();
});
