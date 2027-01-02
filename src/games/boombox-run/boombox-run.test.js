import {species} from './school.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Vector3,Group,Euler} from 'three';
import {ramp,tempo,beatMap,bubbles,fish,calls,events,phraseAt,sections,cueAt,directions,END,chorusBeat,turns,canSpeak} from './chart.js';
import {transport,watchVisibility} from './transport.js';
import {pose} from './poses.js';
import {pops} from './groove.js';
import {fishSpine,fishGirth,fishTurn,highFive,tracker,sample,contact,leaned,placement,fishAt,bubbleAt,fishLength,fishRadius,HEAD_GAP,reachProfile,offerPalm,salute,greet,tryPop} from './score.js';

const base={x:0,y:.12,z:1.6};
const room={x0:-2,x1:2,z1:3.5,floorY:-1.35};
const near=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<eps,`${a} vs ${b}`);

test('132 bars, sixteen sections, warning and response time before each pass',()=>{
  assert.equal(tempo.seconds(END),264);
  assert.deepEqual(sections.map(s=>s.beat),[0,24,56,104,136,168,184,224,272,288,320,360,392,424,456,520]);
  assert.deepEqual(sections.map(s=>phraseAt(s.beat).section),
    ['intro','chorus1','swim','bubbles','current','stream','fish','chorus2','crossing','deep','shark','crab','whale','combination','finalchorus','finale']);
  for(let i=1;i<events.length;i++)assert.ok(events[i].start>=events[i-1].start);
  for(const e of fish){
    assert.ok(e.start<e.warn&&e.end<=END);
    if(e.follower)continue;
    assert.ok(tempo.seconds(e.arrival)-tempo.seconds(e.warn)>=2);
    const warning=calls.find(c=>c.voice==='fish');
    assert.ok(tempo.seconds(warning.start)+warning.duration<=tempo.seconds(e.start));
    assert.equal(cueAt(e.warn).side,-e.side);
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
  ctx.currentTime+=240;near(c.beat,528);c.finish();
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
test('reachable targets launch inside before arrival, clear the eyes, and lift away on misses',()=>{
  assert.equal(bubbles[0].start,88);near(bubbles[0].settle,112);
  for(const e of bubbles){
    assert.ok(e.start>=0&&e.start<e.arrival&&e.end<END);
    if(!e.rescue)assert.ok(bubbleAt({},e,e.start,base,base).z<0);
    const p=bubbleAt({},e,e.arrival,base,base);
    near(p.z,base.z-e.reach,e.free?.01:1e-6);near(p.x,e.lane);near(p.y,base.y-e.drop,e.free?.01:1e-6);
    const end=bubbleAt({},e,e.end,base,base);
    if(e.rescue)near(end.z,p.z,.02);else assert.ok(end.z>p.z&&end.y>p.y);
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
  assert.equal(h.speed,0);assert.ok(!contact(h,point(0),.1));
});
test('a casual wave cannot replace contact and a seated sustained lean counts without force',()=>{
  const h=tracker(),run={held:0};
  for(const x of [0,.03,.075,.035,-.005])sample(h,{x,y:-.12,z:.4},.07,0,0);
  assert.equal(greet([h],base,base,{},.04,true),null);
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
  for(const {file:id,scale} of species){
    const raw=readFileSync(new URL('./assets/fish-'+id+'.glb',import.meta.url));
    const end=20+raw.readUInt32LE(12),gltf=JSON.parse(raw.subarray(20,end));
    const a=gltf.accessors[gltf.meshes[0].primitives[0].attributes.POSITION],v=gltf.bufferViews[a.bufferView];
    for(let i=0;i<a.count;i++){
      const o=end+8+(v.byteOffset??0)+(a.byteOffset??0)+i*(v.byteStride??12);
      const x=raw.readFloatLE(o)*scale[0],y=raw.readFloatLE(o+4)*scale[1],z=raw.readFloatLE(o+8)*scale[2];
      const reach=Math.hypot(x,Math.abs(y)+.007,Math.abs(z)+.023);
      assert.ok(reach<=fishRadius(.206),id+' radius '+reach);
      const tail=1-ramp(x,-.097,.045);
      const fin=ramp(Math.abs(z),.027,.052)*(1-ramp(x,.025,.063));
      const bound=Math.hypot(Math.max(0,Math.abs(x)-fishSpine(.206)),
        Math.abs(y)+.007*fin,Math.abs(z)+.023*tail*tail);
      assert.ok(bound<=fishGirth(.206),id+" girth "+bound);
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
test('released music covers all 132 bars and voice lines fit the cue windows',()=>{
  function duration(name){
    const raw=readFileSync(new URL('./assets/'+name+'.ogg',import.meta.url));
    const header=raw.indexOf('vorbis'),last=raw.lastIndexOf('OggS');
    assert.ok(header>0&&last>header);
    return Number(raw.readBigUInt64LE(last+6))/raw.readUInt32LE(header+11);
  }
  near(duration('swim-swim-zoom'),tempo.duration);
  near(duration('bop-zoom'),27);
  assert.equal(calls.find(c=>c.start===402).voice,'freeze');
  assert.equal(calls.at(-1).voice,'five');
  assert.deepEqual(calls.map(c=>c.voice),['watch','friend','fish','phew','whisper','freeze','help','five']);
  for(const c of calls){
    assert.ok(canSpeak(c.start,c.duration));
    assert.ok(c.from+c.duration<=27&&c.duration<3);
  }
  assert.ok(duration('water')>10.92);
  for(let k=1;k<calls.length;k++){
    const gap=tempo.seconds(calls[k].start)-tempo.seconds(calls[k-1].start);
    assert.ok(gap>=calls[k-1].duration);
  }
});
test('the crab gets the instrumental immediately after the shark, before the freeze',()=>{
  const shark=sections.find(s=>s.name==='shark'),crab=sections.find(s=>s.name==='crab');
  assert.equal(crab.beat,shark.until);
  assert.equal(crab.until,sections.find(s=>s.name==='whale').beat);
  assert.ok(ink.every(e=>e.at-3>=crab.beat&&e.at+1.25<crab.until));
  assert.ok(canSpeak(crab.beat,crab.end-crab.start));
});
test('fish warning leads four leans without competing bubble targets',()=>{
  assert.deepEqual(fish.map(f=>f.arrival/2),[98,102,106,107,110]);
  assert.equal(directions.length,4);
  assert.equal(cueAt(212),cueAt(214));
  for(const f of fish){
    assert.equal(cueAt(f.arrival).side,-f.side);
    for(const g of fish)if(g!==f&&g.start<=f.start&&g.end>f.start){
      assert.notEqual(g.model,f.model);assert.notEqual(g.channel,f.channel);
    }
    assert.ok(!bubbles.some(e=>e.end>f.warn&&e.start<f.end));
  }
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
  assert.equal(greet([h],base,base,{},.04,true),null);
});
test('all untouched bubbles travel forward and rise continuously through the reach zone',()=>{
  for(const e of bubbles.filter(e=>!e.rescue))for(const z of [.65,1.6,2.7])for(const y of [-.22,.18,.45]){
    const b={...base,z,y};
    let prev=bubbleAt({},e,e.start,b,b);
    for(let beat=e.start+.01;beat<=e.end;beat+=.01){
      const p=bubbleAt({},e,beat,b,b);
      if(!e.free||beat<e.settle||beat>e.until+.02){
        assert.ok(p.z>prev.z);
        if(e.pattern!=='sneeze'||beat>e.until)assert.ok(p.y>prev.y);
      }
      assert.ok(Math.hypot(p.x-b.x,p.y-b.y,p.z-b.z)>=.21+e.radius-1e-6);
      prev=p;
    }
  }
});
test('size-adjusted fish use the 70 percent scale cap and a lean leaves a clear path through the shoulder lane',()=>{
  for(const e of fish){
    const size=e.size*fishLength(1.64,.94,room,base,e.side);
    near(size,e.size*.7*(base.z*.67+.32));
    const avoid=fishAt({},e,e.arrival,base,base,size,1.64,.94,1);
    const eye={...base,x:-.16*e.side};
    const clear=fishAt({},e,e.arrival,base,eye,size,1.64,.94,0);
    assert.ok(Math.abs(clear.x)<.61);
    assert.ok(e.side*(avoid.x-clear.x)>.10);
    assert.ok(Math.abs(avoid.x)<.75);
  }
});

test('a rescue waits for the instruction, floats in reach and expires in place',()=>{
  const rescues=bubbles.filter(e=>e.rescue);
  assert.deepEqual(rescues.map(e=>e.pattern),['friend','bop']);
  for(const [i,e] of rescues.entries()){
    const line=calls.find(c=>c.voice===(i?'help':'friend'));
    assert.ok(tempo.seconds(line.start)+line.duration<tempo.seconds(e.settle-.45));
    for(let b=e.settle;b<=e.end;b+=.03){
      const p=bubbleAt({},e,b,base,base);
      near(p.z,base.z-e.reach,.01);near(p.y,base.y-e.drop,.01);
      near(p.x,e.lane);
    }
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

test('no competing pops or corrective prompts during the sung pulls',()=>{
  for(const t of [12,20,68,76,112,120,228,236,252]){
    for(let b=t*2;b<t*2+8;b+=.1){
      assert.ok(!cueAt(b));
      assert.ok(!bubbles.some(e=>e.start<=b&&b<e.end));
      assert.ok(!calls.some(e=>e.start===b));
    }
  }
});

test('soles stay planted during the opening, swim, demonstration and dodge. Turning feet lift at most 26mm',()=>{
  const d=rig(),pos=new Vector3();
  for(let b=-1;b<=END;b+=.0625){
    pose(d,b,b/2,{run:2});
    let grounded=0;
    for(const {foot,s} of d.sides){
      foot.getWorldPosition(pos);
      assert.ok(pos.y>=-1e-7&&pos.y*1.332<=26);
      near(foot.rotation.x,0);
      if(pos.y<1e-6)grounded++;
      if(b>=23&&b<=421||b>=456&&b<=516){near(pos.x,-s*46);near(pos.z,0);}
    }
    assert.ok(grounded>0);
    if(!turns.some(([a,z])=>b>a&&b<z))assert.equal(grounded,2);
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
  const list=[...bubbles].sort((a,b)=>a.arrival-b.arrival),hit=new Set();
  const hands=[-1,1].map(s=>{
    const rest={x:s*.19*fit.size,y:b.y-.24*fit.size,z:z-.32*fit.depth};
    const keys=[{...rest,beat:-2}];
    for(const e of list){
      if(e.hand&&s!==e.hand)continue;
      const last=keys.at(-1);
      if(e.arrival-last.beat>3)keys.push({...rest,beat:e.arrival-1.8});
      const span=e.lane*(s<0?fit.left:fit.right);
      keys.push({beat:e.arrival,x:rest.x+amplitude*(span-rest.x),
        y:rest.y+amplitude*(-e.drop+.24)*fit.size,z:rest.z+amplitude*(.32-e.reach)*fit.depth});
    }
    keys.push({...rest,beat:END});
    return {p:tracker(),tip:tracker(),keys,i:1};
  });
  const prev=list.map(()=>null);
  for(let frame=0;frame<264*72;frame++){
    const beat=frame/36,handBeat=beat-delay*2;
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
    const wiggle=simulate(height,z,0,3,true),total=bubbles.length;
    const late=simulate(height,z,1,1,false,.5),slight=simulate(height,z,1,1,false,.25);
    const left=simulate(height,z,1,1,false,0,1),right=simulate(height,z,1,1,false,0,2);
    t.diagnostic(JSON.stringify({height,z,total,still,moving,small,lost,repeat,wiggle,late,slight,left,right}));
    assert.ok(wiggle<=3);
    assert.ok(still<=2&&simulate(height,z,0,1,true)<=2);
    assert.equal(lost,0);assert.equal(moving,total);assert.ok(small>=total*.86);assert.equal(repeat,total);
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
      }
    }
  }
});

import {itinerary,stillness,direction,whalePath,sharkPath,pursuit} from './scenes.js';
test('all sixteen sections stay on a single clock across skips, pauses and replay',()=>{
  const plan=itinerary(null),ctx={currentTime:30},clock=transport(ctx,plan);
  assert.equal(plan.duration,264);assert.equal(plan.start,0);
  for(let run=0;run<2;run++){
    clock.start();
    let previous=null;
    for(let tick=0;tick<264*72;tick++){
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
    ctx.currentTime=clock.origin+274;
    near(clock.seconds,264);assert.ok(!plan.at(clock.seconds));clock.finish();
  }
  for(const s of sections){
    const preview=itinerary(s.name);near(preview.start,s.start);
    clock.start(preview.start);assert.equal(plan.at(clock.seconds),s);
    assert.ok(clock.pause());ctx.currentTime+=3;clock.resume();near(clock.beat,s.beat);
    clock.seek(118);assert.equal(plan.at(clock.seconds).name,'chorus2');
    clock.seek(64);assert.equal(plan.at(clock.seconds).name,'bubbles');
    clock.seek(-1);near(clock.seconds,0);clock.seek(500);near(clock.seconds,264);
  }
});
test('two simultaneous pulls give way to a glide, including the half-time ending',()=>{
  const d=rig();
  for(const start of [24,40,136,152,224,240,456,472,504]){
    const scale=start===504?2:1;
    for(const k of [1,3,6]){
      near(chorusBeat(start+k*scale),k);
      pose(d,start+k*scale,0,{});
      const [l,r]=d.sides.map(a=>a.hand.position);
      near(l.z,r.z);near(l.x,-r.x);
      if(k===6)assert.ok(l.z>220);
      else assert.ok(r.x>215);
    }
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
test('shark never exits the portal. Strokes open distance, both paths finish together',()=>{
  for(let b=0;b<=40;b+=.02){
    const p=sharkPath({},b,0),q=sharkPath({},b,1);
    assert.ok(q.z<=p.z&&p.z<-.65);
    if(b>=10&&b<36){
      assert.ok(Math.cos(q.yaw)>0);
      assert.ok(q.z-2.55*Math.cos(q.yaw)<-.12); // Tail extends away from the player.
    }
    if(b>14&&b<23)assert.ok(p.z-q.z>1);
  }
  let progress=0;
  for(let i=0;i<200;i++)progress=pursuit(progress,.52,1/72);
  assert.ok(progress>.8&&progress<=1);
  for(let i=0;i<200;i++)progress=pursuit(progress,0,1/72);
  assert.ok(progress<.05);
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
      return greet(hands,pad,target,point,1/72,true);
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
    assert.equal(greet([h],shown,target,point,1/72,true),null);
  }
  sample(h,null,.02);
  let wave=null;
  for(const x of [-.31,-.23,-.21,-.28]){
    sample(h,{x,y:base.y,z:base.z-.11},.04,0,base.y);
    wave=greet([h],target,target,point,.04,true);
  }
  assert.equal(wave,null);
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
    pose(d,392+local,196+local/2,{act:direction('whale',local),yaw:.24*Math.sin(local),pitch:.36});
    return [d.body,d.head,...d.sides.map(a=>a.hand)].flatMap(o=>[...o.getWorldPosition(v).toArray(),...o.getWorldDirection(v).toArray()]);
  }
  const held=capture(13);
  for(let k=13.1;k<22;k+=.1)capture(k).forEach((v,i)=>near(v,held[i]));
});

test('reversed and forward swept segments can burst several films in one frame',()=>{
  for(const finger of [true,false])for(const sign of [-1,1]){
    const palm=tracker(),tip=tracker(),e={radius:.064};
    const frame=x=>{
      sample(palm,{x,y:finger?.25:0,z:.55},.058,0,.18);
      sample(tip,{x,y:finger?0:.25,d:.55},.058,0,.18,true);
    };
    frame(-sign*.28);frame(sign*.28);
    for(const lane of [-.16,0,.16]){
      const p={x:lane*sign,y:0,z:.55};
      assert.ok(tryPop(palm,tip,p,p,e));
      assert.ok(!tryPop(palm,tip,p,p,e));
    }
  }
});

test('each bubble gets its own launch, late reach and clear exit',()=>{
  for(const key of ['wall','stream','sneeze']){
    const group=bubbles.filter(e=>e.pattern===key);
    assert.equal(group.length,8);
    const h=tracker();
    for(const [i,e] of group.entries()){
      if(i){
        const prev=group[i-1];
        near(e.start-prev.start,2);near(e.settle-prev.settle,2);
        assert.notEqual(e.side,prev.side);
        assert.ok(e.settle>prev.until);
      }
      const b=e.arrival+1;
      const p=bubbleAt({},e,b,base,base,reachProfile(base,room));
      assert.ok(b<e.until&&p.z>0);
      sample(h,{...p,z:p.z+.12},.02,0,.12);sample(h,p,.02,0,.12);
      assert.ok(tryPop(h,null,p,p,e));
    }
  }
});

test('yellow follower clears the first fish from the reef through both shoulder passes',()=>{
  const pair=fish.filter(f=>f.warn===208);
  assert.equal(pair.length,2);
  for(const z of [.55,.68,1,1.6,2.5]){
    const eye={...base,z};
    for(let b=pair[1].start;b<pair[0].end;b+=.015){
      let r=0;
      const [first,second]=pair.map(f=>{
        const size=fishLength(1.75,1,room,eye,1)*f.size;
        r+=fishRadius(size);
        return fishAt(new Vector3(),f,b,eye,eye,size,1.75,1);
      });
      assert.ok(first.distanceTo(second)>r);
    }
  }
});

test('popping each target immediately still leaves a full round of activity',()=>{
  assert.equal(bubbles.length,26);
  for(const t of [60,84,212.5]){
    const active=bubbles.filter(e=>!e.rescue&&e.settle>=t*2&&e.settle<(t+8)*2);
    assert.equal(active.length,8);
    near(active.at(-1).arrival-active[0].arrival,14);
    for(let b=t*2;b<(t+7)*2;b+=.05){
      assert.ok(active.filter(e=>e.start<=b&&b<=e.until).length<=2);
      assert.ok(active.some(e=>b>=e.start&&b<=e.arrival));
    }
  }
});

import {stars,ink,gates,lessons,gateCheck,flight,touched,crossingFish,ride,glides} from './route.js';

test('Bop models each new response before the first approach',()=>{
  const d=rig(),v=new Vector3();
  assert.ok(lessons.star.end<=stars[0].at-3);
  assert.ok(lessons.block.end<=ink[0].at-3);
  assert.ok(lessons.duck.end<=gates[0].at-5);
  pose(d,lessons.star.hit,0,{});
  assert.ok(d.sides[1].hand.position.x>200&&d.sides[1].hand.position.y>140);
  pose(d,lessons.duck.hit,0,{});
  assert.ok(d.head.getWorldPosition(v).y<240);
  pose(d,lessons.block.hit,0,{});
  for(const arm of d.sides)assert.ok(arm.hand.position.z>160&&arm.fingers.every(f=>f.rotation.x===0));
  for(const g of gates){
    pose(d,g.at-2.5,0,{});
    d.head.getWorldPosition(v);
    if(g.side)assert.ok(v.x*g.side<-130,JSON.stringify([g,v]));
    else assert.ok(v.y<240);
  }
  pose(d,190.55,0,{});
  assert.ok(d.head.getWorldPosition(v).x*fish[0].side<-90);
});

test('crossing and chase recognise short sustained movements, ignore jitter, lost reference and the wrong side',()=>{
  for(const g of gates){
    for(const amplitude of [.003,.072,-.15]){
      const run={};
      let hit=false;
      for(let k=-180;k<36;k++){
        const b=g.at+k/36,p={...base};
        if(k>-65){
          if(g.side)p.x-=g.side*amplitude;
          else p.y-=amplitude;
        }
        hit||=gateCheck(run,g,b,p,1/72);
        const f=crossingFish(g,b,p,base);
        assert.ok(Math.hypot(f.x-p.x,f.y-p.y,f.z-p.z)>=HEAD_GAP+fishRadius(f.length));
      }
      assert.equal(hit,amplitude===.072);
    }
    assert.equal(gateCheck({},g,g.at,base,.5),false);
    assert.equal(gateCheck({},g,g.at,base,.014),false);
  }
});

test('stars reward a sweep, ink rewards a held hand, tracking gaps cannot touch either',()=>{
  const origin={x:.17,y:.05,z:-.45};
  for(const [height,z] of [[.84,.55],[.96,.94],[1.2,1.61],[1.67,2.45]]){
    const eye={...base,y:height+room.floorY,z},fit=reachProfile(eye,room);
    for(const e of [...stars,...ink]){
      const block=ink.includes(e);
      const p=flight({},e,e.at,eye,eye,fit,origin);
      assert.ok(p.z>.02&&p.y<eye.y&&eye.y-p.y<=.36);
      assert.ok(Math.abs(p.x)<=.32*fit.size&&z-p.z<=.37);
      for(let k=-3;k<2.15;k+=.05){
        const q=flight({},e,e.at+k,eye,eye,fit,origin);
        assert.ok(q.z<=eye.z-.21-e.radius);
      }
      const h=tracker();
      sample(h,p,.02,0,eye.y);
      assert.equal(touched(e,e.at,p,p,[h],[],block),undefined);
      sample(h,p,.02,0,eye.y);
      assert.equal(!!touched(e,e.at,p,p,[h],[],block),block);
      sample(h,{...p,x:p.x+.037},.02,0,eye.y);
      assert.equal(touched(e,e.at+.5,p,p,[h],[],block),h);
      assert.equal(touched(e,e.at+1.8,p,p,[h],[],block),undefined);
    }
  }
});

test('one-handed glide boosts once after a pull, never for passive contact or across tracking loss',()=>{
  const power=ride(),hand={z:base.z-.3,y:base.y-.21,linked:true};
  for(const k of glides){
    const span=k===504?2:1;
    let fire=0;
    for(let i=0;i<16*36;i++){
      const b=k+i/36;
      const ride=power.tick(b,[hand],base,1,1/72,i===36*span?1:0);
      if(ride.fire)fire++;
    }
    assert.equal(fire,1);
    power.reset();
    for(let i=0;i<12;i++)assert.equal(power.tick(k+5*span,[hand],base,1,1/72,0).boost,false);
    power.reset();
  }
});

test('every active lane is clear of the freeze and both spoken rescue prompts',()=>{
  for(const c of calls.filter(c=>['freeze','friend','help'].includes(c.voice))){
    const until=c.voice==='freeze'?420:c.start+c.duration*2;
    for(const e of [...stars,...ink,...gates])assert.ok(e.at+1.25<c.start||e.at-3>until);
  }
});

test('the swimmer faces the course, turns to ask for help and comes home for the high-five',()=>{
  const d=rig(),v=new Vector3();
  for(const b of [-1,9,24,52,108,122,189,237,276,320,365,396,430,448,462,509,520,528]){
    pose(d,b,b/2,{});
    const forward=b>=23&&b<=421||b>=456&&b<=516;
    near(d.base.getWorldDirection(v).z,forward?-1:1);
  }
});

test('faster light strokes move the reef farther at the same song time, and rest lets it coast',()=>{
  function distance(hz,cadence){
    const swim=currents(),hand=tracker();
    for(let i=0;i<6*hz;i++){
      const t=i/hz;
      sample(hand,{x:.15,y:-.14,z:1+.12*Math.sin(t*cadence*2*Math.PI)},1/hz,0,0);
      swim.tick([hand],t*2,t,1/hz);
      swim.advance(1/hz,true,0,false);
    }
    const {speed,travel}=swim.flow;
    assert.ok(speed>=.26&&speed<2.8);
    for(let i=0;i<2*hz;i++){swim.coast(1/hz);swim.advance(1/hz,false,0,false);}
    assert.ok(swim.flow.speed<.01);
    const stopped=swim.flow.travel;
    swim.clear(true);near(swim.flow.travel,stopped);
    swim.clear();near(swim.flow.travel,0);
    return travel;
  }
  for(const hz of [60,72,90]){
    const idle=distance(hz,0),slow=distance(hz,.5),quick=distance(hz,1.3);
    assert.ok(slow>1.5*idle&&quick>2*slow);
    near(quick,distance(90,1.3),.4);
  }
});

test('a crossing fish clears the full moving head even if the player ignores Bop',()=>{
  for(const z of [.55,.9,1.6,2.5])for(const g of gates){
    const origin={...base,z};
    for(let t=-5;t<2.05;t+=.023){
      for(const dy of [-.2,0,.16]){
        const eye={x:.22*Math.cos(3*t),y:base.y+dy,z:z+.21*Math.sin(t*2)};
        const f=crossingFish(g,g.at+t,eye,origin);
        assert.ok(Math.hypot(f.x-eye.x,f.y-eye.y,f.z-eye.z)>=HEAD_GAP+fishRadius(f.length)-1e-6);
        if(!g.side&&Math.abs(f.z-eye.z)<.25)assert.ok(f.y>eye.y);
      }
    }
  }
});
