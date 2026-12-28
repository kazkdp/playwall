import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3, Raycaster } from 'three';
import { OneHandGrabbable, PokeInteractable, RayInteractable } from '@iwsdk/core';
import game from '../src/games/drop-smash/game.js';
import { aim, controls, drop, railY, far, frameOffset, plan, project, stock, surface, tread } from '../src/games/drop-smash/layout.js';
import { loadHavok, capacity, tick } from '../src/games/drop-smash/physics.js';
import { objectView } from '../src/games/drop-smash/objects.js';
import { instances } from '../src/games/drop-smash/optics.js';
import { liquidView } from '../src/games/drop-smash/liquids.js';
import { simulation } from '../src/games/drop-smash/dynamics.js';
import { slosh, fillLevel, volumeTable } from '../src/games/drop-smash/slosh.js';
import { stage } from '../src/games/drop-smash/stage.js';
import { machinery } from '../src/games/drop-smash/machinery.js';
import { voiceCount, rollVoices, delayBetween, courtyardSound } from '../src/games/drop-smash/audio.js';
import { gpuSpray } from '../src/games/drop-smash/gpu-spray.js';
import { marbleLimit } from '../src/games/drop-smash/marbles-sim.js';

const H=await loadHavok();
function layout(width=1.4,height=1.62,centre=1.38) {
  return plan({PW:width,PH:width*.6,glassZ:-.018,space:{floorY:-centre},
    eye:new Vector3(0,height-centre,.79-.018)});
}
function rig(t,L=layout()) {
  let seed=17131;
  const s=simulation(L,undefined,()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296));
  s.init(H);
  t.after(()=>s.dispose());return s;
}
function run(s,seconds) {for(let i=0;i<Math.round(seconds*120);i++)s.update(tick);}
function wave(s,type,side='left') {
  s.waveType=type;s.press(side+'Wave');
  const n=type==='jug'?2:type==='egg-carton'?1:6;
  assert.equal(s.pool.filter(b=>b.mode==='row').length,n);
  s.press(side+'Bar');
  return n;
}
function create(world){
  const group=new Group(),head=new Group();
  head.position.set(0,.24,.772);
  const app=game.create({group,world,head,PW:1.4,PH:.84,room:{glassZ:-.018,setPortal(open){assert.equal(open,false);}},
    space:()=>({floorY:-1.38})});
  function frame(h=null,n=1){for(let i=0;i<n;i++)app.update(1/72,i/72,[],h?[h]:[]);}
  return {app,group,head,frame,state:app.state};
}
const hand=(p,extra={})=>({id:'right',x:p[0],y:p[1],z:p[2],...extra});
const open=p=>hand(p,{hand:true,shape:{tip:new Vector3(...p),palm:new Vector3(...p),curl:0,pinch:0}});

test('real private WASM worlds release all Havok resources after re-entry',()=>{
  const before=H.HP_GetStatistics()[1];
  for(let i=0;i<3;i++){
    const s=simulation(layout());s.init(H);
    s.press('pit');wave(s,'jug');run(s,1.8);
    assert.equal(H.HP_GetStatistics()[1][4],before[4]+1);
    assert.ok(s.stats.breaks);
    s.dispose();s.dispose();
    assert.deepEqual(H.HP_GetStatistics()[1],before);
  }
});
test('all batches exist before ready, late initialization and repeated exit are safe',async()=>{
  const early=create();early.app.dispose();await early.app.ready;
  assert.equal(early.state.view.ready,false);
  const {app,state,group,frame}=create();
  let count=0,freed=0;
  group.traverse(o=>{if(o.isInstancedMesh){count++;o.addEventListener('dispose',()=>freed++);}});
  assert.ok(count>0);
  frame();await app.ready;
  assert.equal(state.motion.clock,0);
  frame(open(state.targets.leftWave));frame();
  assert.equal(state.counts.rows,6);
  frame(open(state.targets.leftBar));frame(null,170);
  assert.ok(state.stats.breaks);
  const mask=group.getObjectByName('Balcony aperture');
  assert.equal(mask.material.stencilWriteMask,128);
  assert.equal(mask.renderOrder,-90);
  assert.equal(group.getObjectByName('Launch plank').material.stencilWrite,false);
  let after=0;group.traverse(o=>{if(o.isInstancedMesh)after++;});
  assert.equal(after,count);
  app.dispose();app.dispose();assert.equal(freed,count);
});

test('one sill, flush rack, inboard controls and fixed geometry across wall sizes',()=>{
  for(const width of [.6,.82,1.1,1.85,2.8])for(const centre of [.4,1.1,1.6]){
    const L=layout(width,1.6,centre);
    const front=new Vector3(L.edge,0,L.front).applyMatrix4(L.dock);
    assert.ok(front.z-L.glassZ>=.22&&front.z-L.glassZ<=.26);
    assert.ok(Math.abs(front.x-width*.5)<1e-6);
    assert.equal(L.rack.elements[12],L.post);
    assert.equal(L.slots.length,8);
    for(const p of L.slots)assert.ok(p.x<L.post&&p.x>L.post-.51);
    assert.deepEqual(controls,['leftWave','pit','rinse','rightWave','stairs']);
    const pitch=L.handles.pit.x-L.handles.leftWave.x;
    assert.ok(pitch>2.3*L.pad);
    for(let i=1;i<controls.length;i++)
      assert.ok(Math.abs(L.handles[controls[i]].x-L.handles[controls[i-1]].x-pitch)<1e-6);
    assert.ok(L.slots[6].y>L.origin.y+.04);
    assert.equal(L.pit.left,-L.edge);assert.equal(L.stairs.right,L.edge);
    assert.ok(L.stairs.width/(2*L.edge)>.68);
    assert.ok(Math.abs(L.pit.width/(2*L.edge)-.31)<1e-6);
    assert.equal(L.pit.right,L.stairs.left);
    assert.equal(L.split,L.stairs.left);
    assert.equal(surface(L,L.split+.001,.05),L.steps[0]);
    assert.equal(surface(L,L.split-.001,.05),L.deck);
    const ringX=width/2+.045,ringY=Math.min(1.4,Math.max(.85,centre))-centre;
    for(const [key,p] of Object.entries(L.handles)){
      assert.ok(Math.hypot(p.x-ringX,p.y-ringY)>.22+(key.endsWith('Bar')?.037:1.15*L.pad),key);
      assert.ok(Math.abs(p.x)<width/2);
    }
  }
});

test('both eyes see the actual drop path, pit and all sixteen tread lips over the closed plank',()=>{
  for(const width of [.82,1.1,1.8,2.35])for(const height of [1.06,1.62]){
    const L=layout(width,height), root=new Group(), court=new Group(),dock=new Group();
    court.matrixAutoUpdate=dock.matrixAutoUpdate=false;court.matrix.copy(L.matrix);dock.matrix.copy(L.dock);
    root.add(court,dock);
    const s=simulation(L);s.pressed={};
    stage(root,court,s)();machinery(root,dock,s)();root.updateMatrixWorld(true);
    assert.ok(drop>=3.2&&drop<=4.2);
    assert.equal(L.steps.length,16);
    const ray=new Raycaster();
    for(const distance of [.8,1])for(const xEye of [-.033,.033]){
      const eye=new Vector3(xEye,L.eye.y,L.glassZ+distance);
      function visible(x,y,d) {
        const p=project(L,eye,x,y,d);
        assert.ok(Math.abs(p.x)<L.half && p.y>L.bottom && p.y<L.top);
        const target=new Vector3(x+frameOffset(L,x,y,-d),y,-d).applyMatrix4(L.matrix);
        ray.set(eye,target.clone().sub(eye).normalize());
        const blocker=ray.intersectObjects(root.children).find(a=>a.object.visible&&a.object.name!=='Balcony aperture'
          &&a.distance<target.distanceTo(eye)-.006);
        assert.ok(!blocker,JSON.stringify({width,height,distance,xEye,x,y,d,blocker:blocker?.object.name}));
        return p.y;
      }
      let last=-Infinity;
      for(const g of L.steps){
        const y=visible(L.stairs.mid,g.y,g.far-.013);
        assert.ok(y>last);last=y;
      }
      for(let i=1;i<=8;i++)visible(L.pit.mid,-drop*(i/8)**2,aim*i/8);
      visible(L.pit.mid,-drop,4);
    }
  }
});

test('the two lanes fill the opening and both returns seal side peeks below the rear coping',()=>{
  const ray=new Raycaster(), point=new Vector3();
  for(const width of [.6,1.4,2.8])for(const height of [1.06,1.62]){
    const L=layout(width,height), court=new Group();
    court.matrixAutoUpdate=false;court.matrix.copy(L.matrix);
    stage(new Group(),court,{L,pop:1,pitTarget:'bare'})();
    court.updateMatrixWorld(true);
    const solid=court.getObjectByName('Terrazzo stair and court');
    for(const distance of [.8,1]){
      const eye=new Vector3(0,L.eye.y,L.glassZ+distance);
      for(const g of [...L.steps,L.landing]){
        const fraction=x=>.5+project(L,eye,x,g.y,g.far).x/width;
        assert.ok(fraction(L.split)>=.28&&fraction(L.split)<=.33);
        // Allow the 24 mm hinge recess at the very first tread.
        assert.ok(fraction(-L.edge)<.016&&fraction(L.edge)>.984);
      }
    }
    for(const distance of [.64,1.2])for(const head of [-.35,.35])for(const pupil of [-.033,.033]){
      const eye=new Vector3(head+pupil,L.eye.y,L.glassZ+distance);
      const top=project(L,eye,0,L.rearTop,far).y;
      for(const x of [-.999,-.875,-.42,.7,.875,.999])for(const f of [0,.2,.5,.85,.99]){
        point.set(x*L.half,L.bottom+f*(top-L.bottom),L.glassZ);
        ray.set(eye,point.sub(eye).normalize());
        assert.ok(ray.intersectObject(solid).length,JSON.stringify({width,height,distance,head,pupil,x,f}));
      }
    }
  }
});

test('the nail board bisects the paving and both steel rails clear the glass',()=>{
  for(const width of [.6,1.1,2.35])for(const height of [1.06,1.62]){
    const L=layout(width,height),court=new Group();
    stage(new Group(),court,{L,pop:1,pitTarget:'nails'})();
    const board=court.getObjectByName('Nail board');
    assert.equal(board.position.x,(L.split-L.edge)/2);
    assert.equal(board.position.x,L.pit.mid);
    assert.ok(-board.position.z>=2.4 && -board.position.z<=3.2);
    assert.equal(surface(L,board.position.x,-board.position.z),L.deck);
    const {position,pigment}=court.getObjectByName('Terrazzo stair and court').geometry.attributes;
    const vertex=new Vector3();
    let sides=0;
    for(let i=0;i<position.count;i++)if(pigment.getW(i)===3){
      vertex.fromBufferAttribute(position,i);
      sides|=vertex.x<L.stairs.mid?1:2;
      assert.ok(vertex.applyMatrix4(L.matrix).z<L.glassZ-.04);
    }
    assert.equal(sides,3);
  }
});

test('both pit stacks and the launch rows follow the asymmetric divider',t=>{
  for(const width of [.82,1.4,2.8]){
    const L=layout(width),s=rig(t,L);
    s.press('pit');
    for(const count of [25,12]){
      s.press('pit');
      const stack=s.pool.filter(b=>b.live && b.role==='pit');
      assert.equal(stack.length,count);
      const centre=stack.reduce((x,b)=>x+b.p.x,0)/count;
      assert.ok(Math.abs(centre-L.pit.mid)<1e-6);
      for(const b of stack){
        assert.ok(b.p.x-b.m.r>=L.pit.min && b.p.x+b.m.r<=L.pit.max);
        assert.ok(Math.abs(b.p.z+aim)<.45);
      }
    }
    for(const type of stock){
      s.waveType=type;s.press('leftWave');s.press('rightWave');
      for(const b of s.pool)if(b.mode==='row'){
        const zone=b.side>0?L.stairs:L.pit;
        const r=b.side>0&&b.m.neck?b.m.half:b.m.r;
        assert.ok(b.p.x-r>=zone.min && b.p.x+r<=zone.max,type);
      }
    }
  }
});

test('cylinders rest across the stair gate, yaw on release and stand on the pit side',t=>{
  const axis=b=>new Vector3(0,1,0).applyQuaternion(b.q);
  for(const type of ['paint-bottle','cola','jug','marble-jar']){
    const s=rig(t);
    s.waveType=type;s.press('rightWave');s.press('leftWave');
    const row=s.pool.filter(b=>b.mode==='row'&&b.side===1);
    assert.equal(row.length,type==='jug'?2:6);
    for(const b of row)assert.ok(Math.abs(axis(b).x)>.999);
    for(const b of s.pool)if(b.mode==='row'&&b.side===-1)assert.ok(axis(b).y>.9);
    s.press('rightBar');
    for(const b of row){
      const yaw=Math.acos(Math.abs(axis(b).x))*180/Math.PI;
      assert.ok(yaw>=6 && yaw<=12);
    }
  }
  const s=rig(t),b=s.spawn('jug',.5,.19,.14);
  b.mode='held';s.launch(b);
  assert.equal(b.mode,'row');assert.ok(Math.abs(axis(b).x)>.999);
  s.press('rightBar');assert.ok(b.live);
});

test('liquid height follows volume through a roll and acceleration settles without residual motion',t=>{
  const cylinder=volumeTable([[1,-1],[1,1]]);
  for(const fill of [.67,.74,.82,.86]){
    // Independent analytic checks for a vertical cylinder and a circular segment.
    for(const y of [-1,1])assert.ok(Math.abs((fillLevel(cylinder,y,fill)+1)/2-fill)<.012);
    const x=fillLevel(cylinder,0,fill);
    const fraction=.5+(x*Math.sqrt(1-x*x)+Math.asin(x))/Math.PI;
    assert.ok(Math.abs(fraction-fill)<.012);
  }
  const s=rig(t);
  for(const type of ['jug','paint-bottle','cola']){
    const b=s.spawn(type,.5,.14,.15);
    b.v.set(.65,1,-.5);
    slosh(b,tick);
    assert.ok(b.tiltX>0 && b.tiltZ<0 && b.ripple>.2);
    b.incoming.copy(b.v);
    let reversed=false;
    for(let i=0;i<600;i++){
      slosh(b,tick);
      if(b.tiltX<0)reversed=true;
    }
    assert.ok(reversed && Math.hypot(b.tiltX,b.tiltZ,b.ripple)<.002);
    b.w.x=8;slosh(b,tick);
    assert.ok(b.rateZ>0);
    s.retire(b);
    const reused=s.spawn(type,.5,.14,.15);
    assert.equal(reused,b);
    assert.equal(Math.hypot(b.tiltX,b.tiltZ,b.rateX,b.rateZ,b.ripple),0);
    s.retire(reused);
  }
  wave(s,'paint-bottle','right');
  run(s,.72);
  assert.ok(s.pool.some(b=>b.live&&b.liquid&&Math.abs(b.tiltZ)>.01&&b.ripple>.05));
});

test('fill changes individual Havok mass and angular response without changing free fall',t=>{
  const s=rig(t),pair=[.67,.86].map((fill,i)=>{
    const b=s.spawn('paint-bottle',s.L.pit.mid+(i-.5)*.4,.3,-aim);
    b.fill=fill;s.launch(b);return b;
  });
  const [a,b]=pair;
  assert.equal(a.m.mass,.87);assert.ok(a.mass<b.mass);
  for(const item of pair){
    const props=H.HP_Body_GetMassProperties(item.id)[1];
    assert.ok(Math.abs(props[1]-item.mass)<1e-5);
    s.engine.impulse(item,item.p.clone().add(new Vector3(0,.1+item.localCOM.y,0)),new Vector3(.18,0,0));
  }
  run(s,.05);assert.ok(a.w.length()>b.w.length());
  const before=a.w.length();run(s,.35);
  assert.ok(a.w.length()<before);
  assert.ok(Math.abs(a.v.y-b.v.y)<1e-5);
});

test('bottles grip the plank and roll downstairs under gravity without running away',t=>{
  const s=rig(t);wave(s,'paint-bottle','right');
  const row=s.pool.filter(b=>b.live);
  let fastest=0;
  const lip=new Map(),axis=new Vector3();
  for(let i=0;i<300;i++){
    s.update(tick);
    for(const b of row)if(b.live&&!b.piece&&b.p.z<0&&!lip.has(b)){
      // Surface speed about the long axis against travel. One is a true roll.
      axis.set(0,1,0).applyQuaternion(b.q);
      lip.set(b,Math.abs(b.w.dot(axis))*b.m.r/b.v.length());
    }
    for(const b of row)if(b.live&&!b.piece&&-b.p.z>tread)fastest=Math.max(fastest,-b.v.z);
  }
  assert.equal(lip.size,6);
  for(const v of lip.values())assert.ok(v>.85&&v<1.15,String(v));
  assert.ok(fastest>.6 && fastest<2.2,String(fastest));
  const depths=row.map(a=>-a.p.z).sort((a,b)=>a-b);
  assert.ok(depths[3]>1.1&&depths[3]<2.6,depths.join());
});

test('two waves of each bottle accumulate fatigue and break across the stair flight',t=>{
  const s=rig(t),depths=[],breaks=[];
  let clinks=0;
  for(const [type,n] of [['paint-bottle',6],['cola',4],['paint-bottle',6],['cola',4]]){
    s.waveType=type;s.press('rightWave');
    const row=s.pool.filter(b=>b.mode==='row');
    for(const b of row.splice(n))s.retire(b);
    s.press('rightBar');
    const pending=new Set(row);
    for(let j=0;j<1080 && pending.size;j++){
      s.update(tick);
      for(const b of pending){
        if(b.lastImpactTime===s.clock && b.damage>0 && !b.broken)clinks++;
        const depth=Math.ceil(-b.p.z/tread);
        if(b.broken || j===1079){
          depths.push(Math.min(depth,16));
          if(b.broken && depth<=16)breaks.push(depth);
          pending.delete(b);
        }
      }
    }
    s.press('rinse');run(s,1.3);
  }
  assert.equal(depths.length,20);
  assert.ok(clinks>=40);
  assert.ok(depths.reduce((a,b)=>a+b,0)/20>=4,depths.join());
  assert.ok(breaks.some(d=>d>=5&&d<=11),breaks.join());
  assert.ok(breaks.some(d=>d>=12&&d<=16),breaks.join());
});

test('each bounce charges fatigue once and child contacts cannot retrigger a break',t=>{
  const s=rig(t),b=s.spawn('paint-bottle',.5,.13,.15);
  const impact=s.fx.impact,serial=b.serial;
  let energy,bursts=0,last=-Infinity,events=0,shockwaves=0;
  s.spray={burst(){shockwaves++;},clear(){}};
  s.fx.impact=(body,nail,E)=>{
    assert.ok(body.broken && !body.piece);
    energy=E;bursts++;impact(body,nail,E);
  };
  b.mode='held';s.launch(b);s.press('rightBar');
  for(let i=0;i<1080;i++){
    s.update(tick);
    if(b.serial===serial && b.lastImpactTime!==last){
      assert.equal(b.squash,0);
      assert.ok(b.lastImpactTime-last>=.07);
      last=b.lastImpactTime;events++;
    }
  }
  assert.ok(events>3);
  assert.equal(bursts,1);assert.equal(s.stats.breaks,1);
  assert.ok(energy<=.45);
  assert.equal(shockwaves,0);
  assert.equal(s.fx.marks.filter(a=>a.active).length,1);
});

test('a spinning heel closes faster than its centre while a tangential roll stays gentle',t=>{
  for(const spin of [0,-14]){
    const s=rig(t),b=s.spawn('paint-bottle',s.L.pit.mid,-drop+.071,-aim);
    b.q.setFromAxisAngle(new Vector3(0,0,1),Math.PI/2);
    b.w.z=spin;b.w.x=18;b.v.y=-.45;s.launch(b);
    for(let i=0;i<10&&!b.impulse;i++)s.update(tick);
    assert.ok(b.impulse>0);
    assert.ok(Math.abs(b.com.x-s.L.pit.mid+b.localCOM.y)<.001);
    const expected=new Vector3().crossVectors(b.spin,b.hit.clone().sub(b.com)).add(b.incoming);
    assert.ok(Math.abs(b.normalSpeed-expected.dot(b.normal))<1e-6);
    if(spin)assert.ok(b.damage>0 && b.normalSpeed>1.7);
    else assert.ok(!b.damage && b.normalSpeed<.68);
  }
});

test('brittle shells vanish on the contact tick, fresh parts wait and latex recoils',t=>{
  for(const type of ['paint-bottle','mug','marble-jar','balloon']){
    const s=rig(t), court=new Group(),draw=objectView(new Group(),court,s);
    const b=s.spawn(type,s.L.pit.mid,-drop+.21,-aim);
    b.v.y=-8;s.launch(b);
    for(let i=0;i<5&&!s.stats.breaks;i++)s.update(tick);
    assert.equal(s.stats.breaks,1);
    draw([]);
    if(type==='balloon'){
      assert.ok(b.squash>0 && b.breakAt>s.clock);
      assert.equal(court.getObjectByName('Latex').count,1);
      run(s,.05);assert.equal(b.mode,'idle');
    }else{
      assert.equal(b.squash,0);
      assert.equal(b.mode,'idle');
      assert.equal(court.getObjectByName(type==='mug'?'Porcelain':type).count,0);
      const parts=s.pool.filter(a=>a.live);
      assert.equal(parts.length,8);
      assert.ok(parts.every(a=>a.piece&&a.age===0));
      s.update(tick);
      assert.ok(parts.every(a=>a.age===tick));
      if(type==='marble-jar')assert.equal(s.stats.spilled,216);
    }
  }
});

test('a lateral rail strike leaves the tread dry until arrival and fill sets spread',t=>{
  const radii=[];
  for(const fill of [.67,.86]){
    const s=rig(t),d=1.18,b=s.spawn('jug',s.L.rails[0]+.25,railY(d),-d);
    b.fill=fill;b.v.x=-5;s.launch(b);
    for(let i=0;i<20&&!b.broken;i++)s.update(tick);
    assert.equal(b.hitMaterial,'steel_rail');
    assert.equal(s.stats.clangs,1);
    assert.ok(b.hit.y-s.L.steps[4].y>.4);
    const packet=s.fx.flights.find(a=>a.active);
    assert.ok(packet.v.x>0 && !packet.jet);
    run(s,.1);
    assert.ok(!s.fx.marks.some(a=>a.active)&&!s.fx.trails.some(a=>a.active));
    assert.ok(!s.fx.crowns.some(a=>a.active));
    run(s,.28);
    const mark=s.fx.marks.find(a=>a.active);
    assert.ok(mark && mark.g===s.L.steps[4]);
    assert.ok(!s.fx.crowns.some(a=>a.active&&a.heavy));
    radii.push(packet.r);
  }
  assert.ok(radii[1]>radii[0]);
});

test('bulk, ribbon and separated drops spend a finite fill only once across steps',t=>{
  const s=rig(t),g=s.L.steps[4],b=s.spawn('jug',.43,g.y+.48,-g.near-.23);
  b.fill=.86;b.strike.set(0,0,-3);b.normal.set(-1,0,0);
  s.fx.breach(b,false,.4,true);
  s.fx.impact(b,false,.91);
  const {flights,sheets,drops,volume}=s.fx;
  assert.equal(b.fill,0);
  assert.ok(Math.abs(volume.released-.86)<1e-8);
  for(let i=0;i<300;i++){
    s.update(tick);
    const active=(v,a)=>v+(a.active?a.amount:0);
    const pending=flights.reduce(active,0)+sheets.reduce(active,0)+drops.amount.reduce((a,b)=>a+b,0);
    assert.ok(Math.abs(volume.deposited+pending-.86)<1e-8);
  }
  assert.ok(Math.abs(volume.deposited-.86)<1e-8);
  assert.ok(s.fx.marks.some(a=>a.active&&a.g.id>4));
  s.fx.clear();assert.equal(volume.deposited,0);
});

test('trimmed splash detail preserves the amount deposited and the primary break',t=>{
  for(const budget of [.4,1]){
    const s=rig(t),b=s.spawn('jug',s.L.pit.mid,.2,-aim);
    b.fill=.74;s.budget=budget;s.launch(b);run(s,3);
    assert.equal(s.stats.breaks,1);
    assert.ok(Math.abs(s.fx.volume.deposited-.74)<1e-7);
    assert.equal(s.pool.filter(a=>a.live&&a.type==='jug-closure').length,1);
  }
});

test('overlapping wet marks keep fixed slots, tread bounds and depth bias through wraparound',t=>{
  const s=rig(t),court=new Group(),draw=liquidView(court,s,instances);
  const films=court.getObjectByName('Wet spills and tracks'),streams=court.getObjectByName('Stair rivulets');
  for(const {material:m} of [films,streams]){
    assert.equal(m.depthWrite,false);assert.equal(m.polygonOffset,true);
    assert.equal(m.polygonOffsetFactor,-2);assert.equal(m.polygonOffsetUnits,-2);
  }
  const g=s.L.steps[4],b=s.spawn('paint-bottle',.43,g.y,-g.near-.09);
  // Repeated pigment at one spot must retain a single stable slot.
  for(let i=0;i<4;i++){b.fill=.76;s.fx.impact(b,false,.32);}
  assert.equal(s.fx.marks.filter(a=>a.active).length,1);
  assert.ok(s.fx.flows.some(a=>a.active&&a.remaining>0));
  assert.equal(s.fx.pigment(.43,b.p.z,g),b.color);
  assert.equal(s.fx.pigment(.43,b.p.z,s.L.steps[5]),0);
  function separate(i){
    const id=Math.floor(i/16),step=s.L.steps[id>=4?id+1:id];
    b.hit.set(s.L.stairs.min+.16+(i%8)*.26,step.y,-step.near-(i%16<8?.06:.2));
    b.fill=.76;s.fx.impact(b,false,.15);
  }
  for(let i=1;i<40;i++)separate(i);
  draw();
  const data=films.instanceMatrix.array;
  for(let i=0;i<40;i++){
    assert.ok(Math.abs(data[16*i+13]-(s.fx.marks[i].g.y+.003+i*.00018))<1e-6);
    assert.ok(data[16*i+10]<=tread/2);
    assert.ok(data[16*i]<s.L.stairs.width/2);
    const bounds=films.geometry.attributes.aux;
    assert.ok(bounds.getX(i)>s.L.stairs.min && bounds.getX(i)<0);
    assert.ok(bounds.getY(i)<s.L.stairs.max && bounds.getY(i)>s.L.stairs.mid);
  }
  const first=data.slice(0,16);
  for(let i=0;i<=s.fx.trails.length;i++)s.fx.trail(.35,b.p.z,g,0xee0099);
  run(s,.16);draw();
  assert.ok(streams.count>0);
  assert.deepEqual(data.slice(0,16),first);
  const second=data.slice(16,32);
  for(let i=40;i<=s.fx.marks.length;i++)separate(i);
  draw();
  assert.notDeepEqual(data.slice(0,16),first);
  assert.deepEqual(data.slice(16,32),second);
  s.press('rinse');run(s,1.35);draw();
  assert.equal(films.count+streams.count,0);
  assert.ok(!s.fx.flows.some(a=>a.active));
});

test('each hero prop drops and enters the stair flight under Havok gravity',t=>{
  assert.equal(stock.length,8);
  for(const type of stock){
    const left=rig(t), right=rig(t);
    const count=wave(left,type);
    run(left,1.56);
    assert.equal(left.stats.breaks,count,type);
    if(type==='egg-carton'){run(left,.6);assert.equal(left.stats.eggs,12);assert.equal(left.fx.marks.filter(a=>a.active).length,12);}
    if(type==='cola')assert.ok(left.fx.marks.some(a=>a.foam)&&left.fx.foam.life.some(v=>v>0));
    if(type==='marble-jar'){
      assert.equal(left.stats.spilled,216*count);assert.equal(left.marbles.count,1000);
    }
    wave(right,type,'right');run(right,2);
    assert.ok(right.stats.stepHits>0,type);
    assert.ok(right.pool.every(b=>!b.live||Number.isFinite(b.p.lengthSq())));
  }
});
test('broken walls preserve the parent finish, shed the correct closure or handle and settle flat',t=>{
  for(const [type,closure] of [['cola',0xff1d13],['paint-bottle',0xe5ab56],['jug',0xe5ab56],
      ['marble-jar',0xffaf17],['mug',0xff687a]]){
    const s=rig(t),court=new Group(),draw=objectView(new Group(),court,s);
    const b=s.spawn(type,s.L.pit.mid,.2,-aim,type==='mug'?closure:undefined);
    const pigment=b.color;
    s.launch(b);run(s,5);draw([]);
    const parts=s.pool.filter(a=>a.live);
    const third=type==='mug'?'-handle':'-closure';
    assert.equal(parts.filter(a=>a.type===type+third).length,1);
    assert.equal(parts.filter(a=>a.m.part.whole).length,5);
    assert.equal(parts.filter(a=>a.part>=2).length,2);
    assert.equal(court.getObjectByName('Closures').count,0);
    for(const a of parts){
      assert.equal(a.color,a.part===0?closure:pigment);
      assert.ok(Math.hypot(a.p.x-s.L.pit.mid,a.p.z+aim)<.55,a.type);
      assert.ok(a.piece&&a.w.length()<.05&&a.v.length()<.02,a.type+' '+a.w.length());
      const mesh=court.getObjectByName(a.type);
      assert.equal(mesh.count,a.m.part.whole?5:1);
      assert.equal(mesh.geometry.type,'BufferGeometry');
      const {size,material}=a.m.part;
      const face=new Vector3(0,size.y<size.z?1:0,size.y<size.z?0:1).applyQuaternion(a.q);
      assert.ok(Math.abs(face.y)>.8,a.type);
      if(a.part===0)continue;
      assert.ok(size.z<size.x && size.z<size.y);
      assert.equal(material,type==='mug'?'ceramic':'glass');
      assert.equal(mesh.material.transparent,material==='glass');
      assert.ok(mesh.geometry.attributes.facet.array.includes(1));
    }
  }
});

test('a chipped shell retains the stopper and a second strike can split a panel only once',t=>{
  const s=rig(t),b=s.spawn('paint-bottle',s.L.pit.mid,-drop+.16,-aim);
  b.strength=1;b.damage=.55;b.v.y=-2;s.launch(b);
  run(s,.05);
  assert.ok(b.live && b.chip>=2 && !b.unsealed);
  assert.equal(s.stats.chips,1);assert.equal(s.stats.breaks,0);
  assert.equal(s.pool.filter(a=>a.live&&a.piece).length,1);
  run(s,.1);
  b.v.y=-8;s.engine.velocity(b);run(s,.05);
  assert.equal(s.stats.breaks,1);
  assert.equal(s.pool.filter(a=>a.live&&a.type==='paint-bottle-closure').length,1);
  assert.equal(s.pool.filter(a=>a.live&&a.part>=2).length,2);
  const panel=s.pool.find(a=>a.live&&a.m.part.whole);
  for(const a of s.pool)if(a.live&&a!==panel)s.retire(a);
  s.engine.remove(panel);panel.p.set(s.L.pit.mid,-drop+1,-aim);
  panel.w.setScalar(0);panel.v.set(0,-5,0);s.engine.launch(panel);
  run(s,1);
  assert.equal(s.stats.splits,1);
  assert.equal(s.stats.breaks,1);
  assert.equal(s.pool.filter(a=>a.live&&!a.m.part.whole).length,2);
});

test('a melon bruises, then splits into solid wedges and leaves pulp without a bottle splash',t=>{
  const s=rig(t),b=s.spawn('melon',s.L.pit.mid,-drop+.145,-aim);
  b.strength=1;b.v.y=-1.5;s.launch(b);run(s,.175);
  assert.ok(b.damage>0&&b.live&&!b.broken);
  assert.equal(b.squash,0);
  b.v.y=-6;s.engine.velocity(b);run(s,.05);
  const fruit=s.pool.filter(a=>a.live);
  assert.equal(s.stats.breaks,1);
  assert.ok(fruit.every(a=>a.type==='fruit'));
  assert.deepEqual(fruit.map(a=>a.part).sort(),[0,1,2,3,4,5,6]);
  assert.equal(s.fx.volume.released,0);
  assert.ok(!s.fx.crowns.some(a=>a.active));
  run(s,2);
  assert.ok(s.fx.trails.some(a=>a.active));
  assert.ok(fruit.every(a=>a.v.length()<.1&&a.p.distanceTo(b.p)<.55));
});

test('water balloons compress and rebound on light hits, then tear and release water once',t=>{
  const s=rig(t),b=s.spawn('balloon',s.L.pit.mid,-drop+.145,-aim);
  b.strength=1;b.v.y=-1.5;s.launch(b);run(s,.05);
  assert.ok(b.live&&b.squash>.1&&b.v.y>0);
  run(s,.075);
  assert.ok(b.squash<0);
  assert.equal(s.fx.volume.released,0);
  run(s,.22);
  b.v.y=-7;s.engine.velocity(b);run(s,.06);
  assert.equal(s.stats.cracks,0);
  assert.equal(s.stats.breaks,1);
  assert.ok(s.fx.crowns.some(a=>a.active&&!a.heavy));
  run(s,1);
  assert.ok(s.fx.volume.released>0);
  assert.ok(Math.abs(s.fx.volume.deposited-s.fx.volume.released)<1e-6);
});

test('a soft tray landing keeps the eggs seated and a hard drop releases twelve from their cups',t=>{
  const s=rig(t),b=s.spawn('egg-carton',s.L.pit.mid,-drop+.065,-aim);
  b.strength=1;b.v.y=-.7;s.launch(b);run(s,.3);
  assert.ok(b.live&&!b.broken);
  assert.equal(s.stats.eggs,0);
  s.retire(b);wave(s,'egg-carton');
  for(let i=0;i<200&&!s.stats.breaks;i++)s.update(tick);
  assert.equal(s.stats.cracks,0);
  const eggs=s.fx.eggs.filter(a=>a.active);
  assert.equal(eggs.length,12);
  assert.ok(eggs[0].p.distanceTo(eggs[3].p)>.2);
  assert.ok(eggs.every(a=>a.v.z<0));
  run(s,1);
  assert.equal(s.fx.marks.filter(a=>a.active).length,12);
});

test('fruit, latex and cartons never emit glass or bottle hardware',t=>{
  for(const type of ['melon','balloon','egg-carton']){
    const s=rig(t),b=s.spawn(type,s.L.pit.mid,.2,-aim);
    s.launch(b);run(s,.96);
    assert.equal(s.stats.breaks,1);
    assert.ok(s.pool.every(a=>!a.live || a.type==='fruit'));
    const {life,stamp}=s.fx.shards;
    assert.ok(life.every((v,i)=>v<=0||stamp[i]===1));
    if(type==='balloon')assert.ok(s.fx.membranes.some(a=>a.active&&a.color===b.color));
  }
});

test('a quiet release has real accelerating hang time and persistent pigment, then rinse resets',t=>{
  const s=rig(t);const b=s.spawn('jug',s.L.pit.mid,.2,-aim);
  s.launch(b);run(s,.4);assert.ok(b.v.y<-3.7);
  run(s,.38);assert.ok(!s.stats.breaks);
  run(s,.17);assert.equal(s.stats.breaks,1);
  assert.ok(s.fx.crowns.some(a=>a.active&&a.heavy));
  run(s,26);assert.ok(s.fx.marks.some(a=>a.active&&a.r>1));
  s.press('rinse');run(s,.4);s.press('rinse');run(s,1);
  assert.equal(s.stats.washed,1);assert.equal(s.wash,-1);
  assert.ok(!s.fx.marks.some(a=>a.active));assert.ok(!s.pool.some(a=>a.live));
});
test('a full pit wave lands on the raised board and each bottle breaks once',t=>{
  const s=rig(t);
  s.press('pit');wave(s,'paint-bottle');
  const pending=new Set(s.pool.filter(b=>b.live));
  for(let i=0;i<240;i++){
    s.update(tick);
    for(const b of pending)if(b.broken){
      assert.equal(b.hitMaterial,'nail');
      assert.ok(Math.abs(b.hit.x-s.L.pit.mid)<s.L.boardWidth/2);
      pending.delete(b);
    }
  }
  assert.equal(pending.size,0);assert.equal(s.stats.breaks,6);
});

test('nail strikes trigger a pressurized cola rocket and immediate balloon rupture',t=>{
  for(const type of ['cola','balloon']){
    const s=rig(t);s.press('pit');assert.equal(s.pitTarget,'nails');run(s,.4);
    const b=s.spawn(type,s.L.pit.mid,.35,-aim);s.launch(b);
    run(s,.95);
    if(type==='cola'){
      assert.ok(b.unsealed&&b.rocket>0&&b.rocket<=.95);
      assert.equal(s.pool.filter(a=>a.live&&a.type==='cola-closure').length,1);
      assert.ok(s.stats.thrusts>0&&b.w.length()>.05);
      run(s,1.4);assert.ok(s.stats.thrusts>=66&&s.stats.thrusts<=114);
      assert.equal(s.pool.filter(a=>a.live&&a.type==='cola-closure').length,1);
    }
    assert.equal(s.stats.breaks,1);
  }
});
test('a fresh graze cannot shield a falling jug from a destructive floor impact',t=>{
  const s=rig(t),jug=s.spawn('jug',s.L.pit.mid,-drop+.45,-aim);
  jug.v.y=-7;s.launch(jug);
  for(let i=0;i<20&&!jug.broken;i++){
    // Brushed a mug on the way down, one step ago.
    jug.lastImpactTime=s.clock;jug.impactSpeed=1;
    s.update(tick);
  }
  assert.ok(jug.broken);
  assert.equal(jug.hitMaterial,'concrete');
  assert.ok(jug.impactSpeed>6);
});

test('the balloon pad tears first and jars keep falling until a damaging strike',t=>{
  const s=rig(t);
  s.press('pit');s.press('pit');run(s,1);
  wave(s,'marble-jar');
  for(let i=0;i<180&&!s.stats.breaks;i++)s.update(tick);
  assert.equal(s.stats.breaks,25);
  assert.equal(s.stats.spilled,0);
  assert.ok(s.pool.some(a=>a.live&&a.role==='wave'&&a.v.y<-3));
  run(s,.45);
  assert.equal(s.stats.spilled,6*216);
  assert.equal(s.stats.breaks,31);
});

test('targets stand at rest, chain react under load and rebuild on wash',t=>{
  const s=rig(t);
  assert.equal(s.pitTarget,'bare');s.press('pit');s.press('pit');
  assert.equal(s.pitTarget,'balloons');run(s,.55);
  assert.equal(s.pool.filter(b=>b.live).length,25);
  wave(s,'jug');run(s,1.8);assert.ok(s.stats.breaks>=26);
  s.press('rinse');run(s,1.4);
  assert.equal(s.pool.filter(b=>b.live).length,25);
  s.press('pit');assert.equal(s.pitTarget,'tower');run(s,2);
  assert.equal(s.pool.filter(b=>b.live).length,12);
  const before=s.stats.breaks;
  wave(s,'jug');run(s,2.3);assert.ok(s.stats.breaks>before+2);
  s.press('pit');assert.equal(s.pitTarget,'bare');
});
test('bowling stands ten upright bottles, the alternate mode clears them',t=>{
  const s=rig(t);s.press('stairs');run(s,1.2);
  assert.equal(s.stairMode,'bowling');
  assert.equal(s.pool.filter(b=>b.live&&b.role==='bowling').length,10);
  const row=s.pool.filter(b=>b.live&&b.role==='bowling').map(b=>b.p.x);
  assert.ok(Math.max(...row)-Math.min(...row)>.8*s.L.stairs.width);
  s.press('stairs');assert.equal(s.stairMode,'open');
  assert.equal(s.pool.filter(b=>b.live).length,0);
  s.press('stairs');wave(s,'paint-bottle','right');run(s,4);
  assert.ok(s.stats.breaks&&s.stats.stepHits);
  assert.ok(s.fx.trails.some(a=>a.active));
});
test('a vertical jar drop spills a compact rotating pack without launching glass or beads',t=>{
  const s=rig(t),m=s.marbles,jar=s.spawn('marble-jar',s.L.pit.mid,.2,-aim);
  jar.q.setFromAxisAngle(new Vector3(0,0,1),Math.PI/2);
  m.spill(jar,216);
  const local=new Vector3(),inverse=jar.q.clone().invert();
  for(let i=0;i<216;i++){
    local.fromArray(m.pos,i*3).sub(jar.p).applyQuaternion(inverse);
    assert.ok(Math.hypot(local.x,local.z)+m.rad[i]<jar.m.r);
    assert.ok(Math.abs(local.y)+m.rad[i]<jar.m.half);
    assert.ok(m.vel[i*3+1]<=0);
  }
  m.clear();jar.q.identity();s.launch(jar);
  for(let i=0;i<360;i++){
    s.update(tick);
    for(let k=0;k<m.count*3;k+=3){
      assert.ok(m.pos[k+1]<-drop+.42);
      assert.ok(Math.hypot(m.vel[k],m.vel[k+1],m.vel[k+2])<3);
    }
    for(const a of s.pool)if(a.live&&a.piece)assert.ok(a.p.y<-drop+.62);
  }
  assert.equal(m.count,216);
  assert.ok(s.pool.every(a=>!a.live||a.v.length()<.05));
});

test('a moving six-jar wave sheds speed on the pit floor and keeps most debris near the hits',t=>{
  const s=rig(t),start=new Map(),travel=new Map(),lids=new Set();
  wave(s,'marble-jar');
  for(let i=0;i<270;i++){
    s.update(1/90);
    for(const a of s.pool)if(a.live&&a.piece){
      if(!start.has(a.serial))start.set(a.serial,a.p.clone());
      if(a.part===0)lids.add(a.serial);
      const d=a.p.distanceTo(start.get(a.serial));
      travel.set(a.serial,Math.max(d,travel.get(a.serial)||0));
    }
  }
  // Light metal lids may skid on. The glass has to stay by the strike.
  for(const id of lids)assert.ok(travel.get(id)<1.7);
  const distances=[...travel].filter(([id])=>!lids.has(id)).map(([,d])=>d).sort((a,b)=>a-b);
  assert.equal(s.stats.breaks,6);
  assert.ok(distances.length>=42);
  assert.ok(distances[Math.floor(distances.length*.95)]<.9);
  assert.ok(distances.at(-1)<1.15);
});

test('spatial grid resolves contacts, preserves moving beads on overflow and washes clean',t=>{
  const s=rig(t),m=s.marbles,b=s.spawn('marble-jar',.5,.3,-.1);
  m.spill(b,2);m.pos.set([.5,.2,-.25,.501,.2,-.25]);m.vel.fill(0);m.update(1/180);
  assert.ok(m.pos[3]-m.pos[0]>.018);
  m.spill(b,marbleLimit-2);m.sleep[6]=1;m.spill(b,1);
  assert.equal(m.sleep[6],0);assert.equal(m.count,marbleLimit);
  run(s,1.8);
  assert.ok(m.pos.every(Number.isFinite));
  assert.ok(m.pos.some((x,i)=>i%3===2&&x<-1.4));
  assert.ok(s.pool.length<=capacity);
  s.press('rinse');run(s,1.4);assert.equal(m.count,0);
});

test('stair waves, fast crosswise throws and fragments stay in the catch box',t=>{
  const s=rig(t),{stairs,landing}=s.L;
  for(const type of ['paint-bottle','jug','cola','egg-carton'])wave(s,type,'right');
  for(const direction of [-1,1]){
    const b=s.spawn('jug',stairs.mid,.85,-landing.near);
    b.v.set(direction*12,2,-11);
    s.launch(b);
  }
  let fragments=0,bursts=0;
  for(let i=0;i<720;i++){
    s.update(tick);
    for(const b of s.pool)if(b.mode==='free'){
      assert.equal(b.zone,stairs);
      assert.ok(b.p.x>=stairs.min && b.p.x<=stairs.max && b.p.z>=-far);
      if(b.entered)assert.ok(b.p.z<=0);
      if(b.piece)fragments++;
    }
    for(const {pos,life} of [s.fx.shards,s.fx.drops,s.fx.foam]){
      for(let j=0;j<life.length;j++)if(life[j]>0){
        const k=j*3;
        assert.ok(pos[k]>=stairs.min && pos[k]<=stairs.max && pos[k+2]>=-far && pos[k+2]<=0);
        bursts++;
      }
    }
    for(const list of [s.fx.eggs,s.fx.marks,s.fx.trails,s.fx.flows]){
      for(const a of list)if(a.active){
        assert.ok(a.p.x>=stairs.min && a.p.x<=stairs.max && a.p.z>=-far && a.p.z<=0);
      }
    }
  }
  assert.ok(fragments && bursts && s.stats.breaks);
});

test('1000 beads stay inside the stair faces after high-speed kicks and pair separation',t=>{
  const s=rig(t),m=s.marbles,{stairs,landing}=s.L;
  const jar=s.spawn('marble-jar',stairs.min+.06,.22,-.08);
  m.spill(jar,600);
  jar.p.set(stairs.max-.04,landing.y+.1,-far+.02);
  m.spill(jar,400);
  s.retire(jar);
  assert.equal(m.count,1000);
  for(let j=0;j<m.count;j++){
    m.vel[3*j]=j%2?13:-13;
    m.vel[3*j+2]=-6;
  }
  for(let tick=0;tick<450;tick++){
    m.update(1/180);
    for(let j=0;j<m.count;j++){
      const k=3*j,r=m.rad[j];
      assert.ok(m.pos[k]-r>=stairs.min && m.pos[k]+r<=stairs.max);
      assert.ok(m.pos[k+2]-r>=-far && m.pos[k+2]+r<=0);
    }
  }
  assert.ok(m.pos.filter((v,i)=>i%3===2 && -v>=landing.near).length>400);
});

test('opposing high speed waves and a shared full marble pool keep both launch sides',t=>{
  const s=rig(t), {pit,stairs}=s.L,m=s.marbles;
  for(const zone of [pit,stairs]){
    const body=s.spawn('marble-jar',zone.mid,.42,-.7);
    body.v.set(zone===pit?16:-16,-1,-3);
    m.spill(body,500);s.retire(body);
  }
  wave(s,'paint-bottle','left');wave(s,'paint-bottle','right');
  const original=s.pool.filter(a=>a.live).map(a=>[a,a.zone,a.serial]);
  for(let i=0;i<240;i++){
    s.update(tick);
    for(const [a,zone,id] of original)if(a.live&&a.serial===id)assert.equal(a.zone,zone);
    for(const a of s.pool)if(a.live)assert.ok(a.p.x>=a.zone.min&&a.p.x<=a.zone.max);
    for(let j=0;j<1000;j++){
      const z=j<500?pit:stairs;
      assert.ok(m.pos[3*j]-m.rad[j]>=z.min && m.pos[3*j]+m.rad[j]<=z.max);
    }
  }
});

test('five spring caps, open-hand wave and sweep, fixed targets after crouching',async()=>{
  const {app,state,group,head,frame}=create();await app.ready;
  const targets=state.targets;
  assert.ok(!('slow' in targets || 'slow' in state.motion || 'speed' in state.motion));
  assert.equal(Object.keys(targets).length,stock.length+2+5);
  const cap=group.getObjectByName('rightWave'),rest=cap.position.z;
  head.position.set(.23,-.11,1.01);frame();
  assert.deepEqual(state.targets,targets);
  frame(open(targets.rightWave),18);
  assert.ok(cap.position.z<rest-.01);
  frame(null,24);
  assert.equal(cap.position.z,rest);
  assert.equal(state.counts.rows,6);
  const [x,y,z]=targets.rightBar;
  frame(open([x,y+.05,z+.071]));frame(null,3);
  assert.equal(state.stats.sweeps,1);
  assert.equal(state.stats.sent,6);
  app.dispose();
});
test('SDK proxies, pinch reach assist, tracking loss, refill and trigger release',async()=>{
  const created=[];
  const world={createTransformEntity(o){
    const tags=new Map(),e={o,tags,addComponent(k,v){tags.set(k,v);return e;},
      hasComponent:k=>tags.has(k),dispose(){e.freed=true;}};
    created.push(e);return e;
  }};
  const {app,state,frame}=create(world);await app.ready;
  assert.equal(created.filter(e=>e.tags.has(PokeInteractable)&&e.tags.has(RayInteractable)).length,7);
  assert.equal(created.filter(e=>e.tags.has(OneHandGrabbable)).length,stock.length);
  const p=state.targets.jug,eye=state.view.eye;
  const tip=p.map((v,i)=>(v+eye[i])/2),h=open(tip);h.shape.pinch=.95;
  frame(h);assert.deepEqual(state.held,['jug']);assert.equal(state.waveType,'jug');
  frame(null,13);assert.equal(state.stats.sent,0);assert.deepEqual(state.held,[]);
  frame(null,38);frame(hand(p,{start:true,active:true}));assert.deepEqual(state.held,['jug']);
  frame(hand(p,{end:true}));assert.equal(state.stats.sent,1);
  frame(hand(state.targets.leftWave,{start:true}));assert.equal(state.counts.rows,2);
  app.dispose();assert.ok(created.every(e=>e.freed));
});
test('a sustained cadence retains all effects, recurring misses reduce detail and recovery restores it',async()=>{
  const session={frameRate:90};
  const {app,state}=create({renderer:{xr:{getSession:()=>session}}});
  await app.ready;
  const frames=(n,dt)=>{for(let i=0;i<n;i++)app.update(dt,0,[]);};
  frames(1,2/90);frames(29,1/90);
  assert.equal(state.motion.budget,1);
  frames(30,2/90);assert.ok(state.motion.budget<1);
  const slow=state.performance;
  assert.equal(slow.hz,90);assert.equal(slow.late,31);assert.equal(slow.count,60);
  assert.ok(slow.intervalMs.p99>22 && slow.updateMs.p95>0);
  session.frameRate=72;
  frames(90,1/72);assert.equal(state.motion.budget,1);
  assert.equal(state.performance.late,0);assert.equal(state.performance.count,90);
  app.dispose();
});

test('procedural full-band graph has reserved rinse, short fracture staggering and stereo slapback',async()=>{
  const nodes=[],starts=[];
  function node(kind) {
    const n={kind,gain:{},delayTime:{},pan:{},playbackRate:{},connect(target){return target;},
      disconnect(){this.gone=true;},setPosition(){},setOrientation(){},start(t){starts.push([t,this.buffer]);},stop(){}};
    nodes.push(n);return n;
  }
  const context={currentTime:1,state:'running',createBuffer(ch,n,rate){
    const data=new Float32Array(n);return {getChannelData:()=>data,duration:n/rate,sampleRate:rate};
  },createGain:()=>node('gain'),createPanner:()=>node('panner'),createStereoPanner:()=>node('pan'),
    createDelay:()=>node('delay'),createWaveShaper:()=>node('limit'),createBufferSource:()=>node('source')};
  const root=new Group(),listener={context,getInput:()=>({})};
  const sound=courtyardSound(root,()=>listener,layout());await sound.ready;
  assert.equal(starts.length,0);
  assert.equal(root.children.length,voiceCount+rollVoices);assert.ok(voiceCount>=20);
  assert.deepEqual(nodes.filter(n=>n.kind==='delay').map(n=>n.delayTime.value),[.032,.074]);
  assert.ok(delayBetween.fracture<=.025);
  for(let i=0;i<6;i++)sound.play('fracture',new Vector3(),.9);
  sound.play('wash',new Vector3(),.5);assert.equal(starts.length,7);
  assert.ok(starts[0][1].duration>=1.8&&starts[0][1].sampleRate>=44100);
  assert.ok(starts[0][1].getChannelData(0).some(v=>Math.abs(v)>.1));
  sound.dispose();assert.equal(root.children.length,0);assert.ok(nodes.every(n=>n.gone));
  const assets={
    './sfx/clink_1.ogg':'data:audio/ogg;base64,AQ==',
    './sfx/clink_2.ogg':'data:audio/ogg;base64,Ag==',
    './sfx/knock_1.ogg':'data:audio/ogg;base64,Aw==',
    './sfx/shatter_1.ogg':'data:audio/ogg;base64,AA==',
  };
  context.decodeAudioData=async bytes=>{
    const id=new Uint8Array(bytes)[0];
    if(!id)throw new Error('invalid audio');
    return {duration:.25,id};
  };
  const L=layout(),sampled=courtyardSound(root,()=>listener,L,assets);
  await sampled.ready;
  starts.length=0;
  for(const pitch of [1,1,.7]){
    sampled.play('clink',new Vector3(),.3,pitch);context.currentTime+=.08;
  }
  sampled.play('fracture',new Vector3(),.9);
  assert.deepEqual([starts[0][1].id,starts[1][1].id].sort(),[1,2]);
  assert.equal(starts[2][1].id,3);
  assert.ok(starts[3][1].duration>1.8);
  const p=new Vector3(L.stairs.mid,-.74,-1.6);
  sampled.play('slosh',p,.18);
  // Random playback pitch changes which pooled voice is free first.
  assert.equal(starts.length,5);
  const expected=p.clone();expected.x+=frameOffset(L,p.x,p.y,p.z);
  expected.applyMatrix4(L.matrix);
  assert.equal(root.children.filter(o=>o.position.distanceTo(expected)<1e-6).length,1);
  sampled.dispose();assert.equal(root.children.length,0);
});

test('a fast body wakes settled beads across tile edges and the dense slots survive rinse',t=>{
  const s=rig(t),m=s.marbles,b=s.spawn('jug',.5,.3,-.74);
  m.spill(b,2);
  m.pos.set([.5,.3,-.77,.9,.3,-.77]);m.vel.fill(0);m.sleep.fill(1);
  b.v.z=-2;s.launch(b);m.update(1/180);
  assert.ok(m.sleep[0]===0 && m.vel[2]<-1);
  assert.equal(m.sleep[1],1);
  m.clear();m.spill(b,1);
  assert.equal(m.count,1);assert.ok(m.rad[0]>0 && !m.rad[1]);
});

test('a launch from the upper flight scatters beads all the way to the landing',t=>{
  const s=rig(t),jar=s.spawn('marble-jar',.55,.31,-.08);
  jar.v.z=-1.4;
  s.marbles.spill(jar,216);
  s.retire(jar);
  for(let i=0;i<270;i++)s.update(1/90);
  const landed=s.marbles.pos.filter((v,i)=>i%3===2 && -v>=s.L.landing.near);
  assert.ok(landed.length>20);
});

test('sustained mixed waves share the same bounded world with both target sets',t=>{
  const s=rig(t);s.press('pit');s.press('pit');s.press('stairs');
  assert.ok(!('slow' in s || 'speed' in s));
  for(let i=0;i<45;i++)s.update(1/90);
  assert.ok(Math.abs(s.clock-.5)<.001);
  for(const type of ['marble-jar','jug','cola','melon']){
    wave(s,type);wave(s,type,'right');run(s,1.55);
    assert.ok(s.pool.filter(b=>b.live).length<=60);
    assert.ok(s.marbles.count<=1000);
    for(const b of s.pool)if(b.live)assert.ok(Number.isFinite(b.p.lengthSq()+b.v.lengthSq()));
  }
  s.press('rinse');run(s,1.5);
  assert.equal(s.marbles.count,0);
  assert.equal(s.pool.filter(b=>b.live).length,35);
  assert.equal(s.fx.marks.filter(a=>a.active).length,0);
});

test('a steady body moves evenly on 72 and 90 Hz displays and solver poses stay untouched',t=>{
  for(const hz of [72,90]){
    const s=rig(t),b=s.spawn('mug',s.L.pit.mid,0,-1);
    s.engine.launch(b);b.v.set(0,0,-1);s.engine.velocity(b);
    s.update(1/hz);s.update(1/hz);
    let last=b.seen.z;
    for(let i=0;i<20;i++){
      s.update(1/hz);
      assert.ok(Math.abs(last-b.seen.z-1/hz)<.0004,String(last-b.seen.z));
      assert.ok(b.seen.z>=b.p.z);
      last=b.seen.z;
    }
    const again=s.spawn(b.type,s.L.pit.mid,0,-3);
    assert.ok(again.placed);
  }
});

test('a worn bottle only gives way to a blow as hard as those it survived',t=>{
  const s=rig(t),impact=s.fx.impact,worst=new Map();
  let finished=0;
  s.fx.impact=(b,nail,E)=>{
    if(!b.unsealed){finished++;assert.ok(b.impactSpeed>=.8*(worst.get(b)||0));}
    worst.delete(b);impact(b,nail,E);
  };
  for(let k=0;k<2;k++){
    wave(s,'paint-bottle','right');
    for(let i=0;i<720;i++){
      s.update(tick);
      for(const b of s.pool)if(b.live&&!b.piece&&b.impactSpeed)worst.set(b,Math.max(worst.get(b)||0,b.impactSpeed));
    }
    s.press('rinse');run(s,1.4);worst.clear();
  }
  assert.ok(finished>=6,String(finished));
});

test('the pit throw builds over several steps and the landings spread',t=>{
  const s=rig(t);wave(s,'paint-bottle');
  const row=s.pool.filter(b=>b.live),prior=new Map(),depth=[];
  let jump=0;
  for(let i=0;i<200;i++){
    for(const b of row)prior.set(b,b.v.z);
    s.update(tick);
    for(const b of row)if(b.live&&!b.piece&&b.p.y>-drop+.5)jump=Math.max(jump,prior.get(b)-b.v.z);
    for(const b of row)if(b.broken&&prior.has(b)){depth.push(b.hit.z);row.splice(row.indexOf(b),1);break;}
  }
  assert.ok(jump>0&&jump<.7,String(jump));
  assert.ok(Math.max(...depth)-Math.min(...depth)>.06);
});

test('spray leaving a tread falls to the step below and the column follows the blow',t=>{
  const s=rig(t),root=new Group(),spray=gpuSpray(root,s),g=s.L.steps[3];
  spray.burst(new Vector3(s.L.stairs.mid,g.y,-g.near-.13),0xffffff,200,0);
  const a=root.children[0].geometry.attributes.launch.data.array;
  const floors=new Set();
  for(let i=0;i<200;i++)floors.add(Number(a[i*12+7].toFixed(3)));
  assert.ok(floors.size>2);
  assert.ok([...floors].every(y=>y<=g.y+.001));
  const b=s.spawn('jug',s.L.pit.mid,.2,-aim);s.spray=spray;s.launch(b);
  let top=-Infinity;
  for(let i=0;i<260;i++){
    s.update(tick);
    if(s.stats.breaks)for(let j=0;j<s.fx.drops.life.length;j++)
      if(s.fx.drops.life[j]>0)top=Math.max(top,s.fx.drops.pos[j*3+1]+drop);
  }
  assert.ok(top>.3&&top<1,String(top));
});

test('rolling rumble follows contact and stops with the bottle',t=>{
  const s=rig(t);wave(s,'cola','right');
  const row=s.pool.filter(b=>b.live);
  let loud=0,quiet=0;
  for(let i=0;i<200;i++){
    s.update(tick);
    for(const b of row)if(b.live&&!b.piece){if(b.rumble>.3)loud++;if(b.rumble<.15)quiet++;}
  }
  assert.ok(loud>20&&quiet>20);
});
