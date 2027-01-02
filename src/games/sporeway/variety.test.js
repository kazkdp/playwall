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
import { random } from './craft.js';

const room={x0:-2,x1:1.94,z0:.15,z1:3.1,ceilY:1.13,floorY:-1.3,scanned:true};
const layout=(eye=0,scan=room,boxes=[])=>turned(survey(1.22,.74,V(eye,.2,.95),scan,boxes,-.018));

test('keep the right lane for sixty crossings unless the room or furniture blocks it',()=>{
  const box={min:V(-1,-1,0),max:V(-.15,.5,2)};
  const right={min:V(.14,-1,0),max:V(1,.5,2)};
  for(const [scan,boxes,expected] of [[room,[],-1],[room,[box],-1],[room,[right],1],[{...room,x1:.39},[],1]]){
    const s=simulation(layout(.21,scan,boxes)),first=s.layout.x;
    const views=new Set(),routes=new Set();
    for(let i=0;i<60;i++){
      const last=s.ship;
      if(i)start(s,i);
      assert.equal(s.layout.x,first);
      assert.equal(s.layout.sign,expected);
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
      for(let i=0;i<1150;i++){
        s.eye.set(.32*Math.sin(i*.033),l.y+.32+.17*Math.cos(i*.03),l.depth*.5+.35*Math.sin(i*.029));
        advance(s,1/90);
        if(f.scale<=.001)continue;
        visible++;
        const {x,y,z}=f.p,c=Math.abs(Math.cos(f.yaw)),sn=Math.abs(Math.sin(f.yaw));
        const w=.21*c+.33*sn,back=(Math.cos(f.yaw)<0?.33:.28)*c+.21*sn,front=(Math.cos(f.yaw)<0?.28:.33)*c+.21*sn;
        assert(x-w>=-scan.x1-1e-6&&x+w<=-scan.x0+1e-6);
        assert(y-.08>=l.floor-1e-6&&y+.43<=scan.ceilY+1e-6);
        assert(z-back>=l.depth+l.glassZ-scan.z1-1e-6&&z+front<=l.depth+l.glassZ-scan.z0+1e-6);
        const dx=Math.max(0,Math.abs(s.eye.x-x)-w),dy=Math.max(0,s.eye.y-y-.43,y-.08-s.eye.y);
        const dz=Math.max(0,s.eye.z-z-front,z-back-s.eye.z);
        assert(Math.hypot(dx,dy,dz)>=.5,'near head '+[eye,level,i]);
        assert(z+front<=l.sill||Math.abs(x-l.x)>=w+.04||y>l.y+.38||y<l.y-.5,
          'crosses bridge '+[eye,level,i,x,y,z]);
      }
      assert(visible>850&&s.phase==='crossing',[level,eye,visible,s.phase].join());
    }
  }
});

test('all twelve views take the party through the aperture and close within twenty seconds',()=>{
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
    assert(touch&&entered&&s.world.time-touch<=20);
    assert(s.folk.every(a=>a.inside&&a.p.z>l.depth+(s.deep?.82:.32)));
    assert(!window.visible);
  }
  banks.dispose();
});

test('a player standing at the only berth of a small room still gets a boat, 50 cm away',()=>{
  // Every one of these places is within half a metre of all free berths.
  const scan={x0:-1,x1:1,z0:.05,z1:1.7,ceilY:.75,floorY:-1.2,scanned:true},y=0;
  for(const [level,place,z] of [[0,.2,.55],[1,-.2,.3],[2,.2,.3],[3,.2,.55],[4,0,.55]]){
    for(const sign of [-1,1]){
      const x=sign*place,s=simulation(turned(survey(1.22,.74,V(sign*.1,y,1),scan,[],-.018)));
      if(level)start(s,level);
      s.eye.set(x,y,z);
      for(let i=0;i<90*14&&s.phase==='ship';i++){
        advance(s,1/90);
        const f=s.ship,c=Math.abs(Math.cos(f.yaw)),sn=Math.abs(Math.sin(f.yaw));
        if(f.scale<.01)continue;
        const dx=Math.max(0,Math.abs(x-f.p.x)-.21*c-.33*sn),dy=Math.max(0,y-f.p.y-.43,f.p.y-.08-y);
        const dz=Math.max(0,z-f.p.z-.33*c-.21*sn,f.p.z-.28*c-.21*sn-z);
        assert(Math.hypot(dx,dy,dz)>=.499,[level,sign,i].join());
      }
      assert.equal(s.phase,'crossing',[level,sign].join());
    }
  }
});

test('a party shuffled about by hand on the room dock still gets across',()=>{
  const rand=random(5);
  const hand=(s,p,on)=>{
    const tip=p.clone();tip.z+=s.layout.glassZ;
    const palm=tip.clone().add(V(.09,.05,0));
    return {id:'left',x:palm.x,y:palm.y,z:palm.z,active:on,hand:true,
      shape:{palm,wrist:palm.clone().add(V(0,0,-.07)),normal:V(0,-1,0),tip,curl:0,pinch:+on}};
  };
  for(let level=0;level<12;level++){
    const s=simulation(survey(1.22,.74,V(level%2?.13:-.13,.2,.95),room,[],-.018));
    if(level)start(s,level);
    const l=s.layout,t=s.track=graph(l,levels[0]);
    docksFor(l,t);s.trouble=null;
    for(const a of s.folk)a.edge=t.entry;
    const run=(n,p,on)=>{for(let i=0;i<n;i++)advance(s,1/90,p?[hand(s,p,on)]:[])};
    for(let i=0;i<90*14&&s.phase==='ship';i++)run(1);
    assert.equal(s.phase,'crossing');
    run(60);
    for(let i=0;i<10;i++){
      const crowd=s.folk.filter(a=>a.mode==='walk'&&a.edge===t.entry),a=crowd[Math.floor(rand()*crowd.length)];
      if(a){
        const d=rand()*.4,from=a.p.clone().add(V(0,a.cap,0));
        const to=V(center(l,d)+(rand()-.5)*.32,height(l,d)+a.cap+.03,l.sill-d);
        run(5,from,true);
        for(let k=1;k<=24;k++)run(1,from.clone().lerp(to,k/24).add(V(0,.1*Math.sin(k*Math.PI/24),0)),true);
        run(3,to,false);
      }
      run(40+Math.floor(rand()*50));
    }
    connect(t.pieces[0],t.edges[0]);
    for(let i=0;i<90*80&&s.phase!=='wait';i++)advance(s,1/90);
    assert.equal(s.phase,'wait',[level,s.folk.length].join());
  }
});
