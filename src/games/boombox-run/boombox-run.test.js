import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Vector3,Group,Euler} from 'three';
import {ramp,tempo,beatMap,bubbles,fish,calls,events,phraseAt,sections,PAIR,END,chorusBeat,turnOut,turnHome,plays,canSpeak} from './chart.js';
import {transport,watchVisibility} from './transport.js';
import {pose} from './poses.js';
import {pops,melody} from './groove.js';
import {fishSpine,fishGirth,fishTurn,mirrorHand,highFive,tracker,sample,contact,leaned,placement,fishAt,bubbleAt,fishLength,fishRadius,HEAD_GAP,reachProfile,offerPalm,salute,greet,tryPop} from './score.js';

const base={x:0,y:.12,z:1.6};
const room={x0:-2,x1:2,z1:3.5,floorY:-1.35};
const near=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<eps,`${a} vs ${b}`);

test('116 bars, twelve sections, warning and response time before each pass',()=>{
  assert.equal(tempo.seconds(END),232);
  assert.deepEqual(sections.map(s=>s.beat),[0,24,72,112,160,192,240,272,312,344,392,440]);
  assert.deepEqual(sections.map(s=>phraseAt(s.beat).section),
    ['intro','chorus1','swim','bubbles','fish','chorus2','deep','shark','whale','combination','finalchorus','finale']);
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
  ctx.currentTime+=210;near(c.beat,464);c.finish();
  assert.equal(c.resume(),false);assert.equal(c.playing,false);
  c.start();near(c.beat,0);ctx.currentTime+=.5;near(c.beat,1);
});
test('interactive pop buffers are finite, bounded and independent of any backing',()=>{
  const ctx={createBuffer(ch,n,rate){
    const data=new Float32Array(n);return {duration:n/rate,getChannelData:()=>data};
  }};
  for(const tone of pops(ctx)){
    near(tone.duration,.6);
    const data=tone.getChannelData(0);
    assert.ok(data.every(x=>Number.isFinite(x)&&Math.abs(x)<=1));
    assert.ok(data.some(x=>Math.abs(x)>.15));
  }
});
test('reachable targets launch inside before arrival, clear the eyes, and drift past misses',()=>{
  assert.equal(bubbles[0].start,112);
  assert.equal(bubbles.filter(e=>e.arrival===PAIR).length,2);
  for(const e of bubbles){
    assert.ok(e.start>=112&&e.start<e.arrival&&e.end<END);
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
    near(p.scale,1.25*(.99+.075*ramp(z,1.25,2.5)));
    assert.ok(p.scale*.457>=.56&&p.scale*.457<=.61);
    near(p.x,0);
    near(placement({...base,x:.45,z},room).x,.45*p.z/z);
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
  near(duration('dive'),64);
  near(duration('bop'),36);
  assert.ok(duration('water')>10.92);
  for(let k=1;k<calls.length;k++){
    const gap=tempo.seconds(calls[k].start)-tempo.seconds(calls[k-1].start);
    // The copy question ends after 0.82 seconds.
    assert.ok(gap>=(calls[k-1].voice==='copy'?1:1.78));
  }
});
test('a two-hand chord survives out-of-order pops, and replay resets the phrase',()=>{
  const tune=melody(),pair=bubbles.filter(e=>e.arrival===PAIR);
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
  for(const b of [162,173.6,178,189.6]){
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
    pose(d,8,4,{hands});
  };
  const left={x:-.18,y:-.22,z:1.44},right={x:.25,y:-.12,z:1.31};
  drive(left,right);
  const [a,b]=d.sides.map(side=>side.hand.position.clone());
  drive({x:-.43,y:.18,z:1.13},right);
  const moved=d.sides[0].hand.position;
  assert.ok(moved.x<a.x-75&&moved.y>a.y+120&&moved.z>a.z+25);
  assert.ok(d.sides[1].hand.position.distanceTo(b)<.2);
  assert.equal(phraseAt(10).pose,'copy');
  assert.ok(!calls.some(c=>c.voice==='oops'));
  drive(null,right);
  assert.ok(hands[0].confidence<.01);
  assert.equal(hands[1].valid,true);
});
test('either palm can meet a stable bent-elbow target at different heights and distances',()=>{
  for(const height of [.84,.96,1.18,1.66])for(const z of [.55,.92,1.54,2.6])for(const side of [-1,1]){
    const neutral={x:.1,y:height+room.floorY,z};
    const h=tracker(),target=offerPalm({},neutral,room,null,side),point={};
    assert.ok(z-target.z>=.28&&z-target.z<=.37&&target.z>=.15);
    assert.ok(neutral.y-target.y>=.16&&neutral.y-target.y<=.24);
    const read=dz=>sample(h,{...target,z:target.z+dz},.02,0,neutral.y);
    read(.15);read(.14);assert.ok(!highFive(h,target));
    read(.042);read(.038);assert.ok(salute(h,target,point,true));
    near(point.z,target.z+.038);
    read(0);read(0);assert.ok(!salute(h,target,point,true));
    sample(h,null,.02);read(.21);assert.ok(!salute(h,target,point,true));
    read(.22);assert.ok(!salute(h,target,point,true));
    read(-.14);assert.ok(salute(h,target,point,true));near(point.z,target.z);
    sample(h,null,.02);read(.17);assert.ok(!highFive(h,target));
    sample(h,null,.02);read(-.16);assert.ok(!highFive(h,target));
  }
});
test('distant wave and raised hand are separate from real contact',()=>{
  const h=tracker(),target=offerPalm({},base,room,null,1);
  for(const x of [-.32,-.22,-.28,-.36]){
    sample(h,{x,y:base.y,z:base.z-.15},.04,0,base.y);assert.ok(!highFive(h,target));
  }
  assert.equal(h.wave,1);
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
      const pair=['sweep','butterfly'].includes(e.pattern)||!e.hand;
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
      v.y-=z<1?.86:1.16;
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

test('soles stay planted during copy, swim, demonstration and dodge. Turning feet lift at most 26mm',()=>{
  const d=rig(),pos=new Vector3();
  for(let b=-1;b<=END;b+=.0625){
    pose(d,b,b/2,{run:2});
    let grounded=0;
    for(const {foot,s} of d.sides){
      foot.getWorldPosition(pos);
      assert.ok(pos.y>=-1e-7&&pos.y*1.332<=26);
      near(foot.rotation.x,0);
      if(pos.y<1e-6)grounded++;
      if(b>=turnOut[1]&&b<=turnHome[0]){near(pos.x,-s*46);near(pos.z,0);}
    }
    assert.ok(grounded>0);
    if(b<=turnOut[0]||b>=turnOut[1]&&b<=turnHome[0]||b>=turnHome[1])assert.equal(grounded,2);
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
function simulate(height,z,amplitude,run=1,withTip=false,delay=0,only=0){
  const b={...base,y:height+room.floorY,z},fit=reachProfile(b,room);
  const list=bubbles.filter(e=>plays(e,run)),hit=new Set();
  const hands=[-1,1].map(s=>{
    const rest={x:s*.19*fit.size,y:b.y-.24*fit.size,z:z-.32*fit.depth};
    const keys=[{...rest,beat:106}];
    for(const e of list){
      if(e.hand&&s!==e.hand)continue;
      const last=keys.at(-1);
      if(e.pattern==='butterfly')keys.push({...rest,x:rest.x+amplitude*(s*.085-rest.x),beat:e.arrival-1.44});
      else if(e.arrival-last.beat>3)keys.push({...rest,beat:e.arrival-1.8});
      const span=e.lane*(s<0?fit.left:fit.right);
      keys.push({beat:e.arrival,x:rest.x+amplitude*(span-rest.x),
        y:rest.y+amplitude*(-e.drop+.24)*fit.size,z:rest.z+amplitude*(.32-e.reach)*fit.depth});
    }
    keys.push({...rest,beat:END});
    return {p:tracker(),tip:tracker(),keys,i:1};
  });
  const prev=list.map(()=>null);
  for(let frame=0;frame<139*72;frame++){
    const beat=108+frame/36,handBeat=beat-delay*2;
    for(const h of hands){
      while(handBeat>h.keys[h.i].beat)h.i++;
      const from=h.keys[h.i-1],to=h.keys[h.i],u=ramp(handBeat,from.beat,to.beat);
      const p={x:from.x+(to.x-from.x)*u,y:from.y+(to.y-from.y)*u,z:from.z+(to.z-from.z)*u};
      if(amplitude===0&&run===3)p.x+=.03*Math.sin(frame*.15);
      sample(h.p,amplitude===null||only&&hands[only-1]!==h?null:p,1/72,0,b.y);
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
    const wiggle=simulate(height,z,0,3,true),total=bubbles.filter(e=>plays(e,1)).length;
    const late=simulate(height,z,1,1,false,.5),slight=simulate(height,z,1,1,false,.25);
    const left=simulate(height,z,1,1,false,0,1),right=simulate(height,z,1,1,false,0,2);
    t.diagnostic(JSON.stringify({height,z,total,still,moving,small,lost,repeat,wiggle,late,slight,left,right}));
    assert.ok(wiggle<=3);
    assert.ok(still<=2&&simulate(height,z,0,1,true)<=2);
    assert.equal(lost,0);assert.equal(moving,total);assert.ok(small>=total*.86);assert.equal(repeat,total+2);
    assert.equal(slight,total);assert.ok(late>=total*.94);
    assert.ok(left>=total*.4&&right>=total*.4);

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
  for(let i=0;i<50;i++){p.y+=.001;frame();}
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

import {currents} from './swimming.js';
import {clearGuide} from './score.js';
test('independent and simultaneous strokes coalesce without ordering bias',()=>{
  for(const mask of [1,2,3]){
    const swim=currents(),hands=[tracker(),tracker()],events=[];
    for(let frame=0;frame<72*12;frame++){
      const t=frame/72;
      for(let i=0;i<2;i++){
        const reach=mask&(1<<i)?.055*Math.sin(4*t):0;
        sample(hands[i],{x:.2*(i?1:-1),y:0,z:1+reach},1/72,0,.2);
      }
      const result=swim.tick(hands,t*2,t,1/72);
      if(result)events.push(result);
      assert.ok(swim.flow.energy<=1);
    }
    assert.ok(events.length>10&&events.length<29);
    assert.ok(events.every(m=>m===mask));
    if(mask===3)near(swim.flow.left,swim.flow.right);
    swim.clear();near(swim.flow.energy,0);near(swim.flow.travel,0);
  }
});
test('deformed passes clear grounded helmet, hands, boots and the safe target lane',()=>{
  const d=rig();
  for(const [height,z,x] of [[.84,.68,0],[1,1.32,.16],[1.2,1.68,-.18],[1.65,2.5,0]]){
    const b={x,z,y:height+room.floorY},anchor=placement(b,room);
    const size=anchor.scale*.001;
    for(const f of fish){
      const len=fishLength(1.78,1.1,room,b,f.side),r=fishGirth(len);
      for(let beat=f.warn;beat<f.end;beat+=.035){
        pose(d,beat,beat/2,{run:2});
        function ball(j,y,radius){
          const p=j.localToWorld(new Vector3(0,y,0)).multiplyScalar(size).add(anchor);
          p.radius=radius*anchor.scale;return p;
        }
        const parts=[ball(d.head,0,.175),ball(d.body,58,.146),
          ...d.sides.flatMap(a=>[ball(a.hand,28,.069),ball(a.foot,31,.09)])];
        const p=fishAt(new Vector3(),f,beat,b,b,len,1.78,1.1);
        clearGuide(p,f,beat,len,parts);
        if(Math.abs(beat-f.cross)<.02)assert.ok(Math.abs(p.x)<.89);
        const dx=fishSpine(len)*Math.sin(fishTurn(beat-f.arrival)+.07);
        for(const q of parts){
          const gap=Math.hypot(Math.max(0,Math.abs(p.x-q.x)-dx),
            Math.max(0,Math.abs(p.y-q.y)-.18*fishSpine(len)),Math.max(0,Math.abs(p.z-q.z)-fishSpine(len)));
          assert.ok(gap>=q.radius+r);
        }
        for(const e of bubbles)if(e.pass===f&&beat>=e.arrival-.3&&beat<e.arrival+.25){
          const bubble=bubbleAt(new Vector3(),e,beat,b,b,reachProfile(b,room));
          assert.ok((bubble.x-b.x)*f.side<0&&(p.x-b.x)*f.side>0);
          const helmet=parts[0],project=(z-helmet.z)/(z-bubble.z);
          const px=b.x+(bubble.x-b.x)*project,py=b.y+(bubble.y-b.y)*project;
          assert.ok(Math.hypot(px-helmet.x,py-helmet.y)>helmet.radius,JSON.stringify({height,z,beat,px,py,helmet}));
        }
      }
    }
  }
});

import {itinerary,stillness,direction,whalePath,sharkPath} from './scenes.js';
test('all twelve sections stay on a single clock across skips, pauses and replay',()=>{
  const plan=itinerary(null),ctx={currentTime:30},clock=transport(ctx,plan);
  assert.equal(plan.duration,232);assert.equal(plan.start,0);
  for(let run=0;run<2;run++){
    clock.start();
    let previous=null;
    for(let tick=0;tick<232*72;tick++){
      ctx.currentTime=clock.origin+tick/72;
      const s=plan.at(clock.seconds);
      assert.equal(s.name,phraseAt(clock.beat).section);
      if(previous!==s){
        near(clock.seconds,s.start);near(clock.bar,s.beat/4);
        if(previous)near(previous.end,s.start);
        previous=s;
      }
    }
    assert.equal(previous.name,'finale');
    ctx.currentTime=clock.origin+241;
    near(clock.seconds,232);assert.ok(!plan.at(clock.seconds));clock.finish();
  }
  for(const s of sections){
    const preview=itinerary(s.name);near(preview.start,s.start);
    clock.start(preview.start);assert.equal(plan.at(clock.seconds),s);
    assert.ok(clock.pause());ctx.currentTime+=3;clock.resume();near(clock.beat,s.beat);
    clock.seek(102);assert.equal(plan.at(clock.seconds).name,'chorus2');
    clock.seek(64);assert.equal(plan.at(clock.seconds).name,'bubbles');
    clock.seek(-1);near(clock.seconds,0);clock.seek(500);near(clock.seconds,232);
  }
});
test('each refrain repeats the same two left-first phrases and plants the boots',()=>{
  const d=rig(),v=new Vector3();
  for(const b of [24,48,192,216,392,416]){
    for(const k of [0,2,6,10,17,19,22])near(chorusBeat(b+k),k);
    for(const k of [2,6]){
      pose(d,b+k,0,{});
      assert.ok(d.head.getWorldPosition(v).x*(k===2?-1:1)>90);
    }
    assert.equal(phraseAt(b+8).pose,'crawl');
    assert.equal(phraseAt(b+16).pose,'bounce');
    assert.equal(phraseAt(b+20).pose,'fins');
  }
});
test('freeze ignores grace movements, jitter, breathing and missing hands, then reacts once',()=>{
  const monitor=stillness(),h=tracker(),eye={...base};
  for(let i=0;i<280;i++){
    sample(h,i===90?null:{x:i<90?0:.44,y:.022*Math.sin(i),z:.78},1/72,0,0);
    eye.x=i<40?.18:.018*Math.sin(i*.14);
    assert.ok(!monitor.tick(12+i/36,eye,[h],1/72));
  }
  let moved=false;
  for(let i=0;i<45;i++)moved=monitor.tick(23+i/36,{...eye,x:.19},[h],1/72);
  assert.ok(moved);
  assert.ok(direction('whale',19.8,moved).peek>0);
  assert.equal(direction('whale',19.8,false).peek,0);
  monitor.reset();assert.ok(!monitor.tick(20,eye,[h],1/72));
});
test('whale takes a slow look from the glass and the shake ends on both branches',()=>{
  for(const z of [.55,.79,1.34,2.4]){
    let max=-Infinity;
    for(let b=0;b<=40;b+=.025){
      const p=whalePath({},b,{z},1.38,.9);
      if(!p.shadow){
        assert.ok(p.z+.53*p.yaw**2<=z-.54+1e-5);
        max=Math.max(max,p.z+.53*p.yaw**2);
      }
    }
    assert.ok(max>0&&max<=.14);
  }
  for(const moved of [false,true]){
    assert.equal(direction('whale',22,moved).stop,1);
    assert.ok(direction('whale',26,moved).slip>.97);
    assert.ok(direction('whale',28.5,moved).reaction>.8);
    near(direction('whale',40,moved).slip,0);
  }
});
test('shark never exits the portal. Strokes buy distance, both paths finish together',()=>{
  for(let b=0;b<=40;b+=.02){
    const p=sharkPath({},b,0),q=sharkPath({},b,1);
    assert.ok(q.z<=p.z&&p.z<-.65);
    if(b>14&&b<23)assert.ok(p.z-q.z>1);
  }
  assert.ok(direction('shark',15).swim>.98);
  assert.ok(direction('shark',38.5).joy>.9);
  assert.deepEqual(sharkPath({},40,0),sharkPath({},40,1));
});

test('a curling approach wins over a wave, either palm can press or sweep the visible pad',()=>{
  for(const side of [-1,1]){
    const hands=[tracker(),tracker()],h=hands[side<0?0:1],point={};
    const target=offerPalm({},base,room,null,side);
    const shown={...target,z:target.z-.135};
    function frame(dx,dz,pad=target){
      sample(h,dx==null?null:{...target,x:target.x+dx*side,z:target.z+dz},1/72,0,base.y);
      return greet(hands,pad,target,point,1/72,true,true);
    }
    for(const [x,z] of [[0,.3],[.05,.23],[.11,.2],[.079,.17],[.022,.124],[0,.08]]){
      assert.equal(frame(x,z),null);
    }
    assert.equal(frame(0,.03),h);
    for(let i=0;i<24;i++)assert.equal(frame(0,0,shown),null);
    assert.ok(h.latched);
    frame(null);frame(0,0);assert.equal(frame(0,0),null);
    frame(0,.19);frame(0,.21);
    assert.equal(frame(0,0,shown),null,'future pad is not active');
    assert.equal(frame(0,-.25,shown),h);
    near(point.z,shown.z);
    frame(0,.25);frame(0,.24);
    let taps=0;
    for(let i=0;i<120;i++)if(frame(0,.18-.0015*i))taps++;
    assert.equal(taps,1);
  }
});
test('an extending glove and tracking reacquisition cannot start a resting palm',()=>{
  const h=tracker(),target=offerPalm({},base,room,null,1),point={};
  for(let i=0;i<100;i++){
    const shown={...target,z:target.z-.35*(1-ramp(i,0,72))};
    sample(h,i===65?null:target,1/72,0,base.y);
    assert.equal(greet([h],shown,target,point,1/72,true,true),null);
  }
  sample(h,null,.02);
  let wave=null;
  for(const x of [-.31,-.23,-.21,-.28]){
    sample(h,{x,y:base.y,z:base.z-.11},.04,0,base.y);
    wave=greet([h],target,target,point,.04,true,true);
  }
  assert.equal(wave,'wave');
});
test('the moving glove converges to the visible pad and direct contact owns the gaze',()=>{
  for(const side of [-1,1]){
    const d=rig(),anchor=placement(base,room);
    d.root=new Group();new Group().add(d.root);d.root.add(d.base);
    d.root.position.copy(anchor);d.root.scale.setScalar(anchor.scale);d.base.scale.setScalar(.001);
    const point=offerPalm(new Vector3(),base,room,null,side);
    const pad=new Vector3(),wrist=d.sides[side<0?0:1].hand;
    let last=Infinity;
    for(let i=0;i<=72;i++){
      const reach=ramp(i/72,.16,.85);
      pose(d,-1,i/72,{offer:side,five:{point,reach,attention:0}});
      wrist.localToWorld(pad.set(0,28,22));
      if(reach>.15)assert.ok(pad.distanceTo(point)<=last+.0001);
      if(reach===1)near(pad.distanceTo(point),0);
      last=pad.distanceTo(point);
    }
    pose(d,0,0,{offer:side,five:{point,reach:1,recoil:.5,joy:1},dart:{weight:1,look:2,high:1}});
    assert.ok(d.head.getWorldDirection(pad).z>.88);
    assert.equal(d.face.mood.value.x,1);
  }
});
test('fingertip and palm contacts use separate swept radii and share the latch',()=>{
  const h=tracker(),tip=tracker(),e=bubbles[2],p={x:0,y:0,z:.57};
  for(const x of [-.26,.24]){
    sample(h,{x,y:-.31,z:p.z},.04,0,0);
    sample(tip,{x,y:0,d:p.z},.04,0,0,true);
  }
  assert.ok(tryPop(h,tip,p,p,e));
  assert.ok(h.spent&&tip.spent);assert.ok(!tryPop(h,tip,p,p,e));
  sample(h,p,.04,0,0);assert.ok(tryPop(h,null,p,p,e));
});
test('Bop holds his freeze between the signal and slip, even with tracking noise',()=>{
  const d=rig(),v=new Vector3();
  function capture(local){
    pose(d,312+local,156+local/2,{act:direction('whale',local),yaw:.24*Math.sin(local),pitch:.36});
    return [d.body,d.head,...d.sides.map(a=>a.hand)].flatMap(o=>[...o.getWorldPosition(v).toArray(),...o.getWorldDirection(v).toArray()]);
  }
  const held=capture(13);
  for(let k=13.1;k<22;k+=.1)capture(k).forEach((v,i)=>near(v,held[i]));
});
