import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Vector3,Group,Euler} from 'three';
import {ramp,tempo,beatMap,bubbles,fish,calls,events,phraseAt,END,plays,canSpeak} from './chart.js';
import {transport,watchVisibility} from './transport.js';
import {pose} from './poses.js';
import {backing,melody} from './groove.js';
import {fishSpine,fishGirth,fishTurn,mirrorHand,highFive,tracker,sample,contact,leaned,placement,fishAt,bubbleAt,fishLength,fishRadius,HEAD_GAP,reachProfile,buoyancy,tryPop} from './score.js';

const base={x:0,y:.12,z:1.6};
const room={x0:-2,x1:2,z1:3.5,floorY:-1.35};
const near=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<eps,`${a} vs ${b}`);

test('32 bars, four sections, warning and response time before each pass',()=>{
  assert.equal(tempo.seconds(END),64);
  assert.deepEqual([0,32,64,96,127].map(b=>phraseAt(b).section),['meet','swim','groove','pass','finish']);
  for(let i=1;i<events.length;i++)assert.ok(events[i].start>=events[i-1].start);
  for(const e of fish){
    assert.ok(e.start<e.warn&&e.end<=END);
    assert.ok(tempo.seconds(e.arrival)-tempo.seconds(e.warn)>=2);
    assert.equal(calls.find(c=>c.start===e.warn).voice,e.side>0?'left':'right');
  }
});
test('measured anchors interpolate both directions and reject broken time order',()=>{
  const m=beatMap([[0,.04],[16,8.03],[36,18.24],[128,64.2]]);
  for(const b of [0,3.65,16,17,25,36,99,128])near(m.beat(m.seconds(b)),b);
  assert.throws(()=>beatMap([[0,0],[0,2]]));
  assert.throws(()=>beatMap([[0,2],[1,1]]));
});
test('transport follows audio through stalls, repeated pauses, finish and replay',()=>{
  const ctx={currentTime:512},c=transport(ctx,tempo);
  assert.equal(c.resume(),false);c.start();
  ctx.currentTime+=31.625;near(c.beat,63.25);
  assert.ok(c.pause());assert.equal(c.pause(),false);
  ctx.currentTime+=700;near(c.beat,63.25);assert.ok(c.resume());assert.equal(c.resume(),false);
  ctx.currentTime+=1.5;near(c.beat,66.25);
  ctx.currentTime+=80;near(c.beat,128);c.finish();
  assert.equal(c.resume(),false);assert.equal(c.playing,false);
  c.start();near(c.beat,0);ctx.currentTime+=.5;near(c.beat,1);
});
test('fallback mix is finite, bounded and exactly matches the chart length',()=>{
  const ctx={createBuffer(ch,n,rate){
    const data=new Float32Array(n);return {duration:n/rate,getChannelData:()=>data};
  }};
  const song=backing(ctx);
  near(song.duration,tempo.seconds(END));
  const data=song.getChannelData(0);
  assert.ok(data.every(x=>Number.isFinite(x)&&Math.abs(x)<=1));
  for(let i=0;i<32;i++)assert.ok(data.subarray(i*48000,(i+1)*48000).some(x=>Math.abs(x)>.15));
});
test('reachable targets launch inside before arrival, clear the eyes, and drift past misses',()=>{
  assert.equal(bubbles[0].start,65);
  assert.equal(bubbles.filter(e=>e.arrival===87).length,2);
  for(const e of bubbles){
    assert.ok(e.start>=64&&e.start<e.arrival&&e.end<(e.pass?END:96));
    assert.ok(bubbleAt({},e,e.start,base,base).z<0);
    const p=bubbleAt({},e,e.arrival,base,base);
    near(p.z,base.z-e.reach);near(p.x,e.lane);near(p.y,base.y-e.drop);
    const end=bubbleAt({},e,e.end,base,base);
    assert.ok(end.z>base.z&&end.y>p.y);
    for(let b=e.arrival;b<e.end;b+=.025){
      bubbleAt(p,e,b,base,base);
      assert.ok(Math.hypot(p.x,p.y-base.y,p.z-base.z)>=e.radius+.21-1e-5);
    }
  }
});
test('moving palm / moving bubble sweep catches passes between frames',()=>{
  const h=tracker();
  sample(h,{x:-.25,y:0,z:.38},.03,-.02,.20);
  sample(h,{x:.25,y:0,z:.38},.03,-.02,.20);
  assert.ok(contact(h,{x:0,y:.07,z:.5},.14,{x:0,y:.07,z:.3}));
  assert.ok(!contact(h,{x:0,y:.27,z:.5},.14,{x:0,y:.27,z:.3}));
});
test('a tracking gap cannot create a swept hit, wave or velocity spike',()=>{
  const h=tracker(),point=x=>({x,y:0,z:.40});
  sample(h,point(-.2),.04,0,0);sample(h,null,.04);
  assert.ok(!contact(h,point(-.2),.13));
  sample(h,point(.25),.02,0,0);
  assert.equal(h.wave,0);assert.equal(h.speed,0);assert.ok(!contact(h,point(0),.1));
});
test('small wave reversal and a seated sustained lean count without force',()=>{
  const h=tracker(),run={held:0};
  for(const x of [0,.03,.075,.035,-.005])sample(h,{x,y:-.12,z:.4},.07,0,0);
  assert.equal(h.wave,1);assert.ok(h.lift>.58);
  assert.ok(!leaned(run,.08,1,.05));assert.ok(leaned(run,-.18,1,.05));
  assert.ok(!leaned(run,-.02,1,.05));
  for(let k=0;k<5;k++)leaned(run,.061,-1,.05);
  assert.ok(leaned(run,.061,-1,.05));assert.ok(!leaned(run,.061,1,.05));
});
test('anchored floor placement stays at character scale in short and deep rooms',()=>{
  for(const z of [.65,.8,1.25,2.45,3.2]){
    const p=placement({...base,z},room);
    assert.equal(p.y,room.floorY);assert.ok(p.z>0&&p.z<z);
    assert.ok(p.scale*.457>=.40&&p.scale*.457<=.50);
  }
});

// Minimal joints exercise the same articulation maths without booting XR.
function rig(){
  const base=new Group(),body=new Group(),head=new Group();base.add(body);body.add(head);head.position.y=203;
  const sides=[-1,1].map(s=>{
    const foot=new Group(),hand=new Group();base.add(foot);body.add(hand);
    return {s,foot,hand,arm:{a:new Group(),solve(){}},fingers:[new Group(),new Group(),new Group()],thumb:new Group()};
  });
  return {base,body,head,sides,face:{gaze:{value:new Vector3()},lid:{},wink:{},mood:{value:new Vector3()},talk:{}},
    settle(bass,cue){this.cue=cue;}};
}
test('rear view leans and cues on the safe side, with fixed foot contacts',()=>{
  const d=rig(),point=new Vector3();
  for(const f of fish){
    pose(d,f.arrival,0,{});
    assert.ok(d.head.getWorldPosition(point).x*f.side<-95);
    const arm=d.sides.find(a=>a.s===f.side);
    assert.ok(arm.hand.getWorldPosition(point).x*f.side<-220);
    assert.ok(d.cue*f.side>.65);
    for(const {foot,s} of d.sides){
      foot.getWorldPosition(point);near(point.x,-s*46);near(point.y,0);near(point.z,0);
    }
  }
});
test('the conservative envelope includes every vertex at maximum shader deformation',()=>{
  for(const id of [1,2]){
    const raw=readFileSync(new URL('./assets/fish-'+id+'.glb',import.meta.url));
    const end=20+raw.readUInt32LE(12),gltf=JSON.parse(raw.subarray(20,end));
    const a=gltf.accessors[gltf.meshes[0].primitives[0].attributes.POSITION],v=gltf.bufferViews[a.bufferView];
    for(let i=0;i<a.count;i++){
      const o=end+8+(v.byteOffset??0)+(a.byteOffset??0)+i*(v.byteStride??12);
      const reach=Math.hypot(raw.readFloatLE(o),Math.abs(raw.readFloatLE(o+4))+.007,Math.abs(raw.readFloatLE(o+8))+.023);
      assert.ok(reach<=fishRadius(.206));
      // Tighten the side envelope using exactly the tail/fin weights of the shader.
      const x=raw.readFloatLE(o),y=raw.readFloatLE(o+4),z=raw.readFloatLE(o+8);
      const tail=1-ramp(x,-.097,.045);
      const fin=ramp(Math.abs(z),.027,.052)*(1-ramp(x,.025,.063));
      const bound=Math.hypot(Math.max(0,Math.abs(x)-fishSpine(.206)),
        Math.abs(y)+.007*fin,Math.abs(z)+.023*tail*tail);
      assert.ok(bound<=fishGirth(.206));
    }
  }
});
test('both fish cross inside the glass and pass on the original side, even without a dodge',()=>{
  for(const e of fish)for(const z of [.79,1.2,1.8,2.6]){
    const b={...base,z},size=fishLength(1.1,.66,room,b,e.side);
    const crossing=fishAt({},e,e.arrival-3,b,b,size,1.1,.66);
    near(crossing.z,0);assert.ok(Math.abs(crossing.x)<.50);
    const arrival=fishAt({},e,e.arrival,b,b,size,1.1,.66);
    near(arrival.z,z);assert.ok(arrival.x*e.side>0);
    assert.ok(fishAt({},e,e.end,b,b,size,1.1,.66).z>z+size);
  }
});
test('both committed lanes divert the entire fish around moving heads',()=>{
  for(const e of fish)for(const z of [.55,.79,1.6,2.4])for(const x of [-.6,0,.6]){
    const b={...base,z,x},size=fishLength(1.8,1,room,b,e.side);
    for(let k=e.start;k<=e.end;k+=.0125){
      const eye={x:x+.54*Math.cos(k),y:b.y+.20*Math.cos(k*2),z:z+.25*Math.sin(k)};
      const p=fishAt({},e,k,b,eye,size,1.8,1);
      // Distance to the closest point on the rotating capsule, including
      // extreme yaw and banking at each point of the approach.
      for(const a of [-1,1])for(const r of [-1,1]){
        const axis=new Vector3(1,0,0).applyEuler(new Euler(.075,
          -Math.PI/2+e.side*fishTurn(k-e.arrival)+a*.07,r*.174,'YZX'));
        const delta=new Vector3().subVectors(eye,p),half=fishSpine(size);
        const t=Math.max(-half,Math.min(half,axis.dot(delta)));
        const d=delta.addScaledVector(axis,-t).length()-fishGirth(size);
        assert.ok(d>=HEAD_GAP-1e-6);
      }
    }
  }
});


test('XR and page pauses detach on exit and re-entry has only one listener',()=>{
  const page=new EventTarget(),session=new EventTarget();
  let count=0;
  const mount=()=>watchVisibility(page,session,()=>count++);
  const previous=mount();
  page.hidden=true;page.dispatchEvent(new Event('visibilitychange'));
  assert.equal(count,1);
  previous.dispose();previous.dispose();
  session.dispatchEvent(new Event('end'));assert.equal(count,1);
  const current=mount();
  page.hidden=false;session.visibilityState='visible-blurred';
  session.dispatchEvent(new Event('visibilitychange'));assert.equal(count,2);
  session.visibilityState='visible';assert.equal(current.hidden(),false);
  session.dispatchEvent(new Event('end'));assert.equal(count,3);
  current.dispose();
});

test('the short-room approach slows at the glass without changing arrival beat',()=>{
  const e=fish[0],b={...base,z:.79},length=fishLength(1.1,.66,room,b,1);
  const path=t=>fishAt({},e,e.arrival+t,b,b,length,1.1,.66);
  const prev=path(-3.001),at=path(-3),next=path(-2.999);
  near(at.z-prev.z,next.z-at.z);
  near(path(0).z,b.z);
  for(let t=-3.6;t<=-2.4;t+=.01){
    const p=path(t),q=path(t+.01);
    assert.ok(Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)<.009);
  }
});

// The Ogg identification packet carries sample rate. Final granule position
// is the decoded length, so a trimmed or accidentally padded master fails CI.
test('released music covers 32 bars and voice lines fit the cue windows',()=>{
  function duration(name){
    const raw=readFileSync(new URL('./assets/'+name+'.ogg',import.meta.url));
    const header=raw.indexOf('vorbis'),last=raw.lastIndexOf('OggS');
    assert.ok(header>0&&last>header);
    return Number(raw.readBigUInt64LE(last+6))/raw.readUInt32LE(header+11);
  }
  near(duration('dive'),tempo.seconds(END));
  near(duration('bop'),36);
  assert.ok(duration('water')>10.92);
  for(let k=1;k<calls.length;k++){
    const gap=tempo.seconds(calls[k].start)-tempo.seconds(calls[k-1].start);
    // The copy question ends after 0.82 seconds.
    assert.ok(gap>=(calls[k-1].voice==='copy'?1:1.78));
  }
});
test('a two-hand chord survives out-of-order pops, and replay resets the phrase',()=>{
  const tune=melody(),pair=bubbles.filter(e=>e.arrival===87);
  assert.equal(tune.hit(70,bubbles[0]),0);
  assert.equal(tune.hit(74,bubbles[1]),1);
  assert.equal(tune.hit(87,pair[1]),0);
  tune.hit(87.1,bubbles[6]);
  assert.equal(tune.hit(87.4,pair[0]),7);
  tune.reset();
  assert.equal(tune.hit(87,pair[0]),0);
});
test('both look-backs leave the lean cues readable and finish before the next move',()=>{
  const d=rig(),direction=new Vector3();
  for(const b of [98,109,119]){
    pose(d,b,b/2,{});
    d.head.getWorldDirection(direction);
    assert.ok(direction.z>.55,'face should turn toward the player');
  }
  for(const e of fish){
    pose(d,e.warn+2,0,{});
    d.head.getWorldDirection(direction);
    assert.ok(direction.z<-.55);
    assert.ok(d.cue*e.side>.65);
  }
});


test('the copy window mirrors each palm independently in all axes without a scripted flop',()=>{
  const d=rig(),hands=[tracker(),tracker()];
  const drive=(left,right)=>{
    for(let i=0;i<25;i++)for(const [k,p] of [left,right].entries()){
      sample(hands[k],p,.017,0,base.y);
      mirrorHand(hands[k],base,k,.017);
    }
    pose(d,19,9.5,{hands});
  };
  const left={x:-.18,y:-.22,z:1.44},right={x:.25,y:-.12,z:1.31};
  drive(left,right);
  const [a,b]=d.sides.map(side=>side.hand.position.clone());
  drive({x:-.43,y:.18,z:1.13},right);
  const moved=d.sides[0].hand.position;
  assert.ok(moved.x<a.x-75&&moved.y>a.y+120&&moved.z>a.z+25);
  assert.ok(d.sides[1].hand.position.distanceTo(b)<.2);
  assert.equal(phraseAt(22).pose,'copy');
  assert.ok(!calls.some(c=>c.voice==='oops'));
  drive(null,right);
  assert.ok(hands[0].confidence<.01);
  assert.equal(hands[1].valid,true);
});
test('a relaxed seated air high five works with either hand without touching the glove',()=>{
  for(const x of [-.18,.18]){
    const h=tracker(),p={x,y:base.y-.24,z:base.z-.19},target={x:0,y:-.7,z:.3};
    sample(h,p,.02,0,base.y);
    assert.ok(!highFive(h,target,base,.02));
    for(let i=0;i<20;i++)sample(h,p,.02,0,base.y);
    p.z-=.026;sample(h,p,.02,0,base.y);
    assert.ok(highFive(h,target,base,.02));
    sample(h,null,.02,0,base.y);
    assert.ok(!highFive(h,target,base,.02));
  }
});
test('all untouched bubbles travel forward and rise continuously through the reach zone',()=>{
  for(const e of bubbles)for(const z of [.65,1.6,2.7])for(const y of [-.22,.18,.45]){
    const b={...base,z,y};
    let prev=bubbleAt({},e,e.start,b,b);
    for(let beat=e.start+.01;beat<=e.end;beat+=.01){
      const p=bubbleAt({},e,beat,b,b);
      assert.ok(p.z>prev.z&&p.y>prev.y);
      assert.ok(Math.hypot(p.x-b.x,p.y-b.y,p.z-b.z)>=.21+e.radius-1e-6);
      prev=p;
    }
  }
});
test('fish are 30 percent smaller and a lean leaves a clear path through the shoulder lane',()=>{
  for(const e of fish){
    const size=fishLength(1.64,.94,room,base,e.side);
    near(size,.7*(base.z*.67+.32));
    const avoid=fishAt({},e,e.arrival,base,base,size,1.64,.94,1);
    const eye={...base,x:-.16*e.side};
    const clear=fishAt({},e,e.arrival,base,eye,size,1.64,.94,0);
    assert.ok(Math.abs(clear.x)<.61);
    assert.ok(e.side*(avoid.x-clear.x)>.10);
    assert.ok(Math.abs(avoid.x)<.75);
  }
});

test('every strike has a readable leading glove before, at and after contact',()=>{
  const d=rig(),pos=new Vector3();
  for(const e of bubbles){
    for(const offset of [-.20,0,.2]){
      const beat=e.arrival+offset;
      pose(d,beat,tempo.seconds(beat),{run:2,popAt:e.arrival-.2,popSide:e.side});
      const pair=e.pattern==='butterfly'||!e.hand;
      const lead=d.sides[e.hand===1?0:1],other=d.sides[e.hand===1?1:0];
      for(const arm of d.sides){
        if(!pair&&arm!==lead)continue;
        const wrist=arm.hand.getWorldPosition(pos);
        const label=e.pattern+' at '+beat;
        assert.ok(arm.hand.position.z>=45&&arm.fingers[1].rotation.x<.12,label+' open palm');
        assert.ok(wrist.y>108,label+' lifts');
        // Both outstretched gloves on the butterfly, both pushing the giant.
        assert.ok(pair?wrist.x*arm.s<0:wrist.x*e.side>0,label+' screen direction');
      }
      if(!pair){
        assert.ok(Math.abs(lead.hand.position.x)>Math.abs(other.hand.position.x)+32,e.pattern+' '+beat);
        assert.ok(d.cue*e.hand<-.62,e.pattern+' light '+beat);
      }
    }
  }
  for(const e of bubbles.filter(e=>e.pattern==='drum')){
    pose(d,e.prepare+.32,0,{});
    const arm=d.sides[e.hand===1?0:1],up=arm.hand.position.y;
    pose(d,e.arrival,0,{});
    assert.ok(up>arm.hand.position.y+55);
  }
});

test('the showing palm clears the helmet in projection at seated and child distances',()=>{
  const d=rig(),palm=new Vector3(),helmet=new Vector3();
  for(const z of [.79,1.34,1.55]){
    const anchor=placement({...base,z},room),distance=z-anchor.z;
    // Project onto a plane through the helmet centre in glass metres.
    function toEye(v){
      v.multiplyScalar(.001*anchor.scale);
      v.x+=anchor.x;v.z-=distance;
      v.y-=.23*anchor.scale+Math.max(.285,.26*distance);
    }
    for(const e of bubbles){
      pose(d,e.arrival,e.arrival/2,{run:2});
      d.head.getWorldPosition(helmet);toEye(helmet);
      for(const arm of d.sides){
        if(e.hand&&e.hand!==-arm.s)continue;
        arm.hand.localToWorld(palm.set(0,31,0));toEye(palm);
        palm.multiplyScalar(helmet.z/palm.z);
        const dx=(palm.x-helmet.x)/(.16*anchor.scale),dy=(palm.y-helmet.y)/(.12*anchor.scale);
        assert.ok(dx*dx+dy*dy>1,e.pattern+' '+e.arrival+' at '+z+'m');
      }
    }
  }
});

test('one solo dodge, then safe-side reaches. Replay keeps directions and adds the reverse',()=>{
  const d=rig(),point=new Vector3();
  for(const run of [1,2])for(const pass of fish){
    const notes=bubbles.filter(e=>e.pass===pass&&plays(e,run));
    assert.equal(notes.length,run===1&&pass===fish[0]?0:2);
    for(const e of notes){
      assert.equal(e.side,-pass.side);
      assert.ok(e.start>=pass.warn&&e.arrival<=pass.arrival);
      const eye={...base,x:-.07*pass.side};
      for(let b=e.start;b<=e.arrival;b+=.02){
        const bubble=bubbleAt({},e,b,base,eye);
        const animal=fishAt({},pass,b,base,eye,.86,1.6,.96);
        assert.ok(bubble.x*pass.side<0&&animal.x*pass.side>0);
      }
      pose(d,e.arrival,e.arrival/2,{run,popAt:e.arrival-.15,popSide:e.side});
      assert.ok(d.head.getWorldPosition(point).x*e.side>95);
      assert.ok(d.cue*e.side<-.65);
    }
  }
});

test('child and seated views gain height during demonstrations, then settle on the same floor',t=>{
  for(const [height,z] of [[1.16,1.55],[.96,1.34]]){
    const b={...base,z,y:height+room.floorY},p=placement(b,room);
    const angle=beat=>Math.atan2(b.y-p.y-p.lift*buoyancy(beat)-.23*p.scale,Math.hypot(p.x-b.x,b.z-p.z))*180/Math.PI;
    t.diagnostic(height+' m eyes, floor '+angle(0).toFixed(1)+'°, swim '+angle(38).toFixed(1)+'°, reach '+angle(74).toFixed(1)+'°');
    assert.ok(angle(0)>28&&angle(38)<19&&angle(74)<18);
    near(buoyancy(-1),0);near(buoyancy(5),0);near(buoyancy(END),0);
    near(buoyancy(106),buoyancy(117));
  }
});

test('reach adapts to eye height and short or narrow rooms without overhead or floor targets',()=>{
  for(const [height,z,edge] of [[.84,.55,.33],[1,.73,.4],[1.24,1.44,.5],[1.66,2.4,1.6]]){
    const b={...base,z,y:height+room.floorY};
    const fit=reachProfile(b,{...room,x0:-edge,x1:edge});
    for(const e of bubbles){
      const p=bubbleAt({},e,e.arrival,b,b,fit);
      assert.ok(Math.abs(p.x)<edge&&p.y>=room.floorY+.47&&p.y<b.y-.06);
      assert.ok(p.z>=.149&&b.z-p.z<=.41);
      assert.ok(Math.hypot(Math.abs(p.x)-.13,p.y-b.y+.19,p.z-b.z)<.53*fit.size);
      assert.ok(Math.hypot(p.x,p.y-b.y,p.z-b.z)>=.21+e.radius-1e-6);
    }
  }
});

// Sample palms at 72 Hz. Interpolate between authored destinations in body
// space, never reading a moving bubble to steer a hand or choosing hit times.
function simulate(height,z,amplitude,run=1,withTip=false){
  const b={...base,y:height+room.floorY,z},fit=reachProfile(b,room);
  const list=bubbles.filter(e=>plays(e,run)),hit=new Set();
  const hands=[-1,1].map(s=>{
    const rest={x:s*.19*fit.size,y:b.y-.24*fit.size,z:z-.32*fit.depth};
    const keys=[{...rest,beat:64}];
    for(const e of list){
      if(e.hand&&s!==e.hand)continue;
      const last=keys.at(-1);
      if(e.pattern==='butterfly')keys.push({...rest,x:rest.x+amplitude*(s*.085-rest.x),beat:e.arrival-1.44});
      else if(e.arrival-last.beat>3)keys.push({...rest,beat:e.arrival-1.8});
      const span=e.lane*(s<0?fit.left:fit.right);
      keys.push({beat:e.arrival,x:rest.x+amplitude*(span-rest.x),
        y:rest.y+amplitude*(-e.drop+.24)*fit.size,z:rest.z+amplitude*(.32-e.reach)*fit.depth});
    }
    keys.push({...rest,beat:125});
    return {p:tracker(),tip:tracker(),keys,i:1};
  });
  const prev=list.map(()=>null);
  for(let frame=0;frame<30*72;frame++){
    const beat=64+frame/36;
    for(const h of hands){
      while(beat>h.keys[h.i].beat)h.i++;
      const from=h.keys[h.i-1],to=h.keys[h.i],u=ramp(beat,from.beat,to.beat);
      const p={x:from.x+(to.x-from.x)*u,y:from.y+(to.y-from.y)*u,z:from.z+(to.z-from.z)*u};
      sample(h.p,amplitude===null?null:p,1/72,0,b.y);
      if(withTip)sample(h.tip,{x:p.x,y:p.y+.036,d:p.z-.075},1/72,0,b.y,true);
    }
    for(let i=0;i<list.length;i++){
      const e=list[i];
      if(hit.has(e)||beat<e.start||beat>=e.end)continue;
      const p=bubbleAt({},e,beat,b,b,fit);
      if(hands.some(h=>tryPop(h.p,h.tip,p,prev[i]??p,e)))hit.add(e);
      prev[i]=p;
    }
  }
  return hit.size;
}
test('stationary, deliberate, reduced and untracked participation at 72 Hz',t=>{
  for(const [height,z] of [[1.47,1.6],[1.16,1.55],[.96,1.34],[.88,.68]]){
    const still=simulate(height,z,0),moving=simulate(height,z,1),small=simulate(height,z,.56);
    const lost=simulate(height,z,null),repeat=simulate(height,z,1,2,true);
    t.diagnostic(height+' m eyes, '+z+' m from glass. Of 15, still '+still+', moving '+moving+', 56% '+small+', unavailable '+lost+'. Replay with tips '+repeat+'/17');
    assert.ok(still<=2&&simulate(height,z,0,1,true)<=2);
    assert.equal(lost,0);assert.equal(moving,15);assert.ok(small>=13);assert.equal(repeat,17);
  }
});
test('a resting palm cannot chain pops with its fingertip, jitter, or a tracking dropout',()=>{
  const h=tracker(),tip=tracker(),p={x:0,y:0,z:.56,d:.56};
  const frame=()=>{sample(h,p,.014,0,.2);sample(tip,p,.014,0,.2,true);};
  const pop=()=>tryPop(h,tip,p,p,bubbles[0]);
  frame();frame();assert.ok(pop());
  for(let i=0;i<100;i++){p.x=.012*Math.sin(i);frame();assert.ok(!pop());}
  sample(h,null,.014);sample(tip,null,.014);
  p.x=.12;frame();assert.ok(!pop());frame();assert.ok(pop());
  for(let i=0;i<50;i++){p.x+=.001;frame();}
  assert.ok(pop());
});

test('arbitrary anchors support a four-minute recording and dialogue honours vocal spans',()=>{
  const map=beatMap([[0,0],[32,16.1],[209,106.74],[468,240]]);
  const ctx={currentTime:8},c=transport(ctx,map);c.start();
  ctx.currentTime+=106.74;near(c.beat,209);c.pause();ctx.currentTime+=11;c.resume();near(c.beat,209);
  c.finish();near(c.seconds,240);near(c.beat,468);
  assert.ok(!canSpeak(9,1.78,[[12,18]]));assert.ok(!canSpeak(17,1,[[12,18]]));
  assert.ok(canSpeak(18,1,[[12,18]]));
});
