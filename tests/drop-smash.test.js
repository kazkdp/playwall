import test from 'node:test';
import assert from 'node:assert/strict';
import { Color, Group, Quaternion, Raycaster, Vector3 } from 'three';
import { OneHandGrabbable, PokeInteractable } from '@iwsdk/core';
import game from '../src/games/drop-smash/game.js';
import { count, eggColors, far, landingY, near, plan, project, stock, surface, tread, wallTop } from '../src/games/drop-smash/layout.js';
import { loadHavok, capacity, tick } from '../src/games/drop-smash/physics.js';
import { matter, pieces } from '../src/games/drop-smash/palette.js';
import { filmView } from '../src/games/drop-smash/film-view.js';
import { across, paintFilm, rows } from '../src/games/drop-smash/film.js';
import { dwell, golden } from '../src/games/drop-smash/controls.js';
import { keep, simulation, top } from '../src/games/drop-smash/dynamics.js';
import { slosh, fillLevel, volumeTable } from '../src/games/drop-smash/slosh.js';
import { stage } from '../src/games/drop-smash/stage.js';
import { joinery } from '../src/games/drop-smash/joinery.js';
import { machinery } from '../src/games/drop-smash/machinery.js';
import { voiceCount, delayBetween, courtyardSound } from '../src/games/drop-smash/audio.js';
import { loads, marble, packed, sweet } from '../src/games/drop-smash/grains.js';

const H=await loadHavok();
const kinds=stock.map(type=>type==='eggs'?'egg':type);
function layout(width=1.4,height=1.62,centre=1.38) {
  return plan({PW:width,PH:width*.6,glassZ:-.018,space:{floorY:-centre},
    eye:new Vector3(0,height-centre,.79-.018)});
}
function rig(t,seed=17131,L=layout()) {
  const s=simulation(L,undefined,()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296));
  s.init(H);
  t.after(()=>s.dispose());return s;
}
function run(s,seconds,each) {for(let i=0;i<Math.round(seconds*120);i++){s.update(tick);each?.();}}
function send(s,type,x=0,fate){
  const b=s.spawn(type,x,.17,.03);
  if(fate!==undefined)b.fate=fate;
  if(matter[type].neck)b.q.set(0,0,Math.SQRT1_2,Math.SQRT1_2);
  b.v.z=-.7;b.w.x=-.7/b.m.r;
  s.launch(b);
  return b;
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
const pinch=p=>{const h=open(p);h.shape.pinch=1;return h;};

test('private WASM worlds release all Havok resources after re-entry',()=>{
  const before=H.HP_GetStatistics()[1];
  for(let i=0;i<3;i++){
    const s=simulation(layout());s.init(H);
    send(s,'jug',0,2);run(s,2);
    assert.equal(H.HP_GetStatistics()[1][4],before[4]+1);
    assert.equal(s.stats.breaks,1);
    s.dispose();s.dispose();
    assert.deepEqual(H.HP_GetStatistics()[1],before);
  }
});
test('all batches exist before ready, and late or repeated exit is safe',async()=>{
  const early=create();early.app.dispose();await early.app.ready;
  assert.equal(early.state.view.ready,false);
  const {app,state,group,frame}=create();
  let total=0,freed=0;
  group.traverse(o=>{if(o.isInstancedMesh){total++;o.addEventListener('dispose',()=>freed++);}});
  frame();await app.ready;
  assert.equal(state.motion.clock,0);
  const at=state.targets.jug, to=[at[0],at[1]+.1,.9];
  frame(open(at));frame(pinch(at));
  for(let i=1;i<9;i++)frame(pinch(at.map((v,k)=>v+(to[k]-v)*i/8)));
  // Thrown straight in from the rack's side of the room.
  for(let i=1;i<9;i++)frame(pinch([to[0]+.02*i,to[1]+.01*i,to[2]-.03*i]));
  frame(open([to[0]+.18,to[1]+.09,to[2]-.27]));frame(null,700);
  assert.equal(state.stats.sent,1);
  frame(open(state.targets.wash),40);frame(null,300);
  const mask=group.getObjectByName('Staircase opening');
  assert.equal(mask.material.stencilWriteMask,128);
  assert.equal(mask.renderOrder,-90);
  let after=0;group.traverse(o=>{if(o.isInstancedMesh)after++;});
  assert.equal(after,total);
  app.dispose();app.dispose();assert.equal(freed,total);
});

test('the wall splits 50/50, one scale everywhere and a narrow flight at every size',()=>{
  for(const width of [.8,1.1,1.4,1.85,2.8])for(const height of [1,1.3,1.62]){
    const L=layout(width,height);
    // Opening and rack share the unit equally, on the wall.
    assert.ok(L.unit<=width/2+1e-9);
    assert.ok(L.origin.x-L.half*L.size>=L.left-1e-9&&L.origin.x+L.half*L.size<=L.unit+1e-9);
    assert.ok(L.max-L.min<.93,'narrow');
    assert.ok(L.max-L.min>.6,'a bottle still fits across');
    for(const p of L.slots)assert.ok(p.x<0&&p.x>-L.unit);
    // Same uniform scale on the dock and in the flight.
    for(const m of [L.dock,L.matrix]){
      const v=new Vector3().setFromMatrixScale(m);
      for(const k of v.toArray())assert.ok(Math.abs(k-L.size)<1e-9);
    }
    // Out of the way of the hands that load and push, and off every shelf spot.
    const wash=L.handles.wash;
    assert.ok(wash.y>L.origin.y+.2&&wash.y<L.top-L.pad,'above the load');
    for(const p of L.slots)assert.ok(Math.hypot(p.x-wash.x,p.z-wash.z)>L.pad+.03);
    // Nothing on the rack touches its neighbour or pokes through the sides.
    const all=[...L.slots.map((p,i)=>({p,r:matter[stock[i]].r})),...L.spares.map(p=>({p,r:matter['paint-bottle'].r}))];
    for(const a of all){
      assert.ok(a.p.x+a.r*L.size<-L.left&&a.p.x-a.r*L.size>-L.unit,width+' '+height);
      for(const b of all)if(a!==b&&Math.abs(a.p.y-b.p.y)<.01)
        assert.ok(Math.hypot(a.p.x-b.p.x,a.p.z-b.p.z)>=(a.r+b.r)*L.size-1e-6,[width,a.r,b.r,a.p.z,b.p.z].join(' '));
    }
    // The home ring sits at the wall's right edge, clear of every target.
    const ringX=width/2+.045,ringY=Math.min(1.4,Math.max(.85,1.38))-1.38;
    for(const [key,p] of Object.entries(L.handles))
      assert.ok(Math.hypot(p.x-ringX,p.y-ringY)>.22+1.15*L.pad,key+width+height);
  }
  const L=layout();
  assert.equal(L.steps.length,15);
  assert.equal(surface(L,.01),L.steps[0]);assert.equal(surface(L,near+.1),L.landing);assert.equal(surface(L,far+.1),null);
});

test('the first step lies below the ledge, also where it tips up toward the player',()=>{
  for(const width of [.8,1.4,2.8])for(const height of [1,1.3,1.62]){
    const L=layout(width,height), edge=new Vector3(0,L.steps[0].y,-L.steps[0].far).applyMatrix4(L.matrix);
    assert.ok(edge.y<L.origin.y-.03,String(edge.y-L.origin.y));
    assert.ok(L.front*L.size>.38,'room for a load');
  }
});

test('every step edge and the landing are seen over the ledge from both eyes',()=>{
  for(const width of [1.1,1.8])for(const height of [1.06,1.62]){
    const L=layout(width,height), root=new Group(), court=new Group(),dock=new Group();
    court.matrixAutoUpdate=dock.matrixAutoUpdate=false;court.matrix.copy(L.matrix);dock.matrix.copy(L.dock);
    root.add(court,dock);
    const s=simulation(L);s.pressed={};
    stage(root,court,s);machinery(root,dock,s,joinery())();root.updateMatrixWorld(true);
    const ray=new Raycaster();
    for(const x of [.35*L.origin.x,L.origin.x])for(const eyes of [-.033,.033]){
      const eye=new Vector3(x+eyes,L.eye.y,L.glassZ+.85);
      let last=-Infinity;
      for(const g of [...L.steps,L.landing]){
        const d=g===L.landing?near+.8:g.far-.013, p=project(L,eye,0,g.y,d);
        assert.ok(p.x>L.left&&p.x<L.unit&&p.y>L.bottom&&p.y<L.top);
        assert.ok(p.y>last);last=p.y;
        const target=new Vector3(0,g.y,-d).applyMatrix4(L.matrix);
        ray.set(eye,target.clone().sub(eye).normalize());
        const blocker=ray.intersectObjects(root.children).find(a=>a.object.name!=='Staircase opening'
          &&a.distance<target.distanceTo(eye)-.006);
        assert.ok(!blocker,JSON.stringify({width,height,x,d,name:blocker?.object.name}));
      }
    }
  }
});

test('liquid height follows volume and a sloshing bottle settles',t=>{
  const cylinder=volumeTable([[1,-1],[1,1]]);
  for(const fill of [.12,.4,.67,.82]){
    for(const y of [-1,1])assert.ok(Math.abs((fillLevel(cylinder,y,fill)+1)/2-fill)<.02);
    const x=fillLevel(cylinder,0,fill);
    const fraction=.5+(x*Math.sqrt(1-x*x)+Math.asin(x))/Math.PI;
    assert.ok(Math.abs(fraction-fill)<.02);
  }
  const s=rig(t);
  for(const type of ['jug','paint-bottle']){
    const b=s.spawn(type,0,.14,.15);
    b.v.set(.65,1,-.5);slosh(b,tick);
    assert.ok(b.tiltX>0&&b.tiltZ<0&&b.ripple>.2);
    b.incoming.copy(b.v);
    for(let i=0;i<600;i++)slosh(b,tick);
    assert.ok(Math.hypot(b.tiltX,b.tiltZ,b.ripple)<.002);
    s.retire(b);
  }
});

test('every prop goes down the whole flight at a walking pace and never runs away',t=>{
  for(const type of kinds)for(const seed of [1,22,333,4444,55555,666]){
    const s=rig(t,seed),b=send(s,type,0,Infinity);
    let reached=0,last=0;
    run(s,type==='egg'?14:9,()=>{
      if(reached||b.mode!=='free')return;
      const speed=-b.v.z;
      assert.ok(speed<=top+.35,type+' '+speed);
      assert.ok(b.v.length()<4.2,type+' '+b.v.length());
      // No kick: downhill speed never jumps within one step of the solver.
      if(last&&b.entered)assert.ok(speed-last<.8,type+' kick '+(speed-last));
      last=speed;
      if(-b.p.z>near)reached=s.clock;
    });
    // An egg is light and bumbles down at its own speed.
    assert.ok(reached>2.8&&reached<(type==='egg'?14:8.5),type+' '+seed+' '+reached);
    assert.equal(s.stats.breaks,0);
    assert.ok(s.stats.stepHits>=8);
  }
});

test('glass, melons and balloons break on the step they are fated to',t=>{
  for(const type of kinds)for(const fate of type==='egg'?[2,4,7]:[3,7,11]){
    const s=rig(t,fate*991),b=send(s,type,0,fate),serial=b.serial;
    let at=-1;
    run(s,7,()=>{if(at<0&&s.stats.breaks)at=b.strikes;});
    assert.ok(at>=fate&&at<=fate+3,type+' fate '+fate+' broke at '+at);
    assert.equal(s.stats.breaks,1);
    assert.ok(!s.pool.some(a=>a.live&&a.serial===serial));
  }
});

test('most breakables smash on the way down, a few survive to keep it exciting',t=>{
  const s=rig(t,77);
  let sent=0,whole=0;
  for(let i=0;i<400;i++){
    const b=s.spawn('paint-bottle',0,.3,.1);
    sent++;if(b.fate===Infinity)whole++;else assert.ok(b.fate>=2&&b.fate<=14);
    s.retire(b);
  }
  assert.ok(whole/sent>.01&&whole/sent<.13,String(whole/sent));
});

test('a hard throw breaks at once whatever the fate',t=>{
  const s=rig(t),b=s.spawn('paint-bottle',0,.6,-.4);
  b.fate=Infinity;b.entered=true;b.v.set(0,-3.4,-1);s.launch(b);
  run(s,.5);
  assert.equal(s.stats.breaks,1);
});

test('broken glass is small, slow and contained, and goes by itself, the lid first',t=>{
  for(const type of ['paint-bottle','jug','rainbow-jar','marble-jar','duck-jug','ball-jar','coin-jar','slime-jar','gold-bottle','sweets-jar']){
    const broken=pieces[matter[type].shape];
    for(const key of broken){
      const {name,size}=matter[key].part;
      if(name.startsWith('shard'))assert.ok(Math.max(size.x,size.y,size.z)<.12,key+' '+size.toArray());
    }
    const s=rig(t),born=new Map(),parts=new Set();
    send(s,type,0,3);
    run(s,4,()=>{for(const a of s.pool)if(a.live&&a.piece){
      parts.add(a.type);
      if(!born.has(a.serial))born.set(a.serial,a.p.z);
      assert.ok(Math.hypot(a.v.x,a.v.z)<2.4,type+' '+a.type);
      assert.ok(a.p.x>=s.L.min&&a.p.x<=s.L.max&&a.p.y>landingY-.05&&-a.p.z<far);
    }});
    assert.equal(parts.size,broken.length);
    // Pieces come to rest within a few steps and give their bodies back.
    run(s,2.5);
    assert.ok(s.pool.filter(a=>a.live).length<=1,type);
    const lids=()=>[...s.litter,...s.pool.filter(a=>a.live)].filter(a=>a.m.part?.name==='closure').length;
    assert.equal(lids(),0,'no lid is left lying about');
    assert.ok(s.litter.length>=broken.length*.5,'shards are still there: '+s.litter.length);
    const mess=()=>s.film.depth.reduce((a,v)=>a+v,0)+Object.values(s.loads).reduce((n,a)=>n+a.count,0)+s.slimes.count+s.party.stairs.count;
    const before=mess();
    run(s,32);
    assert.equal(s.litter.length,0,'all the glass is gone');
    assert.ok(!s.fx.shards.life.some(v=>v>0),'and the grit');
    assert.ok(mess()>.95*before,'the colourful mess stays for the wash');
    assert.equal(s.pool.filter(a=>a.mode!=='idle').length,0);
  }
});

test('many smashes in a row never pile up past the limit',t=>{
  const s=rig(t);
  let most=0;
  for(let i=0;i<48;i++){send(s,i%3?'paint-bottle':'coin-jar',.05*(i%5)-.1,2+i%8);run(s,.55,()=>{most=Math.max(most,s.litter.length);});}
  run(s,4);
  assert.ok(s.stats.breaks>40);
  assert.ok(most<keep.litter+40,String(most));
  assert.ok(s.litter.length>30&&s.litter.length<=keep.litter+20,String(s.litter.length));
  s.budget=.4;run(s,7);
  assert.ok(s.litter.length<=keep.litter*.62,'a struggling headset gets a smaller pile');
  assert.ok(s.film.covered()>.3,'paint is never cleared for speed');
});

test('every jar is packed full from the base up, and nothing in it overlaps',()=>{
  const full=stock.filter(type=>matter[type].load);
  assert.equal(full.length,5);
  for(const type of full){
    const m=matter[type],spec=loads[m.load],at=packed(spec,m),n=at.length/3,p=new Vector3(),q=new Vector3();
    assert.ok(n>({ball:15,duck:30}[m.load]??90)&&n<=spec.most,type+' '+n);
    let low=Infinity;
    for(let i=0;i<n;i++)low=Math.min(low,at[3*i+1]);
    const base=[];
    for(let i=0;i<n;i++){
      p.fromArray(at,3*i);
      assert.ok(Math.hypot(p.x,p.z)+spec.r<m.r+.001&&Math.abs(p.y)+spec.r<m.half+.002,type);
      if(p.y<low+1.4*spec.r)base.push(p.clone());
      for(let j=0;j<i;j++)assert.ok(p.distanceTo(q.fromArray(at,3*j))>1.97*spec.gap,type);
    }
    if(!m.neck)continue;
    assert.ok(low-spec.r<-m.half+.006,'they stand on the glass');
    // Seen from below, no hole is wider than one grain anywhere in the base.
    for(let r=0;r<.72*m.r;r+=.006)for(let a=0;a<6.28;a+=.3){
      const gap=Math.min(...base.map(b=>Math.hypot(b.x-r*Math.cos(a),b.z-r*Math.sin(a))))-spec.r;
      assert.ok(gap<spec.r*.95,type+' hole at '+r+' of '+gap);
    }
  }
});

test('spilled marbles and sweets patter down at a walk and stay until the wash',t=>{
  for(const type of stock.filter(type=>matter[type].load)){
    const m=matter[type],spec=loads[m.load],per=packed(spec,m).length/3;
    const s=rig(t),load=s.loads[spec.name];send(s,type,0,3);
    let peak=0,furthest=0;
    run(s,7,()=>{const {count:n,vel,pos,life}=load;for(let i=0;i<n;i++)if(life[i]>0){
      peak=Math.max(peak,Math.hypot(vel[3*i],vel[3*i+2]));furthest=Math.max(furthest,-pos[3*i+2]);
      assert.ok(pos[3*i+1]>=surface(s.L,-pos[3*i+2]).y+spec.r-1e-5);
      assert.ok(pos[3*i]>=s.L.min&&pos[3*i]<=s.L.max);
    }});
    assert.equal(s.stats.spilled,per);
    assert.ok(peak<=spec.top+.05,String(peak));
    assert.ok(furthest>(spec===marble?near:6*tread),type+' '+furthest);
    run(s,12);
    assert.equal(load.count,per,'they stay');
    s.wash();run(s,4);
    assert.equal(load.count,0,'and the wash takes them');
  }
});

test('a bottle that rolls through paint is coated and prints it further down',t=>{
  const s=rig(t),b=send(s,'paint-bottle',0,Infinity);
  for(let i=2;i<5;i++)s.film.pour(0,-(i+.5)*tread,500,0x1c86ee,.3);
  const total=()=>s.film.depth.reduce((a,v)=>a+v,0),before=total();
  let most=0;
  run(s,6,()=>{most=Math.max(most,b.coat[0]);});
  assert.ok(most>4,'coated '+most);
  assert.ok(Math.abs((total()+b.coat[0])/before-1)<.03,'no paint is made or lost');
  // Marks lie on steps that the poured paint itself has not reached.
  let marks=0;
  for(let i=7*26;i<rows;i++)for(let x=0;x<across;x++)if(s.film.depth[i*across+x]>.1)marks++;
  assert.ok(marks>12,String(marks));
  // Marbles draw thin lines of their own.
  const r=rig(t);send(r,'jug',0,2);send(r,'marble-jar',.05,3);run(r,7);
  assert.ok(r.film.covered()>.02&&r.loads.marble.coat.some(v=>v>.05));
});

test('big smashes splash the side walls, below the coping, until the wash',t=>{
  for(const type of ['jug','rainbow-jar','balloon']){
    const s=rig(t);send(s,type,.2,3);run(s,5);
    assert.ok(s.stains.count>4,type+' '+s.stains.count);
    for(const a of s.stains.list)if(a.on){
      assert.ok(a.y+a.r<wallTop(s.L,-a.z)&&a.y-a.r*.7-a.run>=surface(s.L,-a.z).y-1e-6);
    }
    s.wash();run(s,7);
    s.stains.list.forEach(a=>assert.ok(!a.on||a.end<=s.clock));
  }
  const s=rig(t);send(s,'rainbow-jar',0,3);run(s,2);
  const seen=new Set();
  for(let k=0;k<s.film.depth.length;k++)if(s.film.depth[k]>.6){
    const c=s.film.colorOf(k),h={};new Color(c).getHSL(h);if(h.s>.4)seen.add(Math.floor(h.h*8));
  }
  assert.ok(seen.size>=4,'the four paints stay apart: '+[...seen]);
});

test('three jars, five bottles and a melon stay inside the pools and the lane',t=>{
  const s=rig(t);
  for(let round=0;round<3;round++){
    send(s,'marble-jar',.1*round-.1);run(s,.5);
    for(let i=0;i<5;i++){send(s,'paint-bottle',.06*i-.12);run(s,.35);}
    send(s,'melon');send(s,'sweets-jar');run(s,1.2);
  }
  assert.ok(Object.values(s.loads).every(a=>a.count<=a.spec.limit));
  run(s,2,()=>{for(const a of s.pool)if(a.live&&a.entered)
    assert.ok(a.p.x>s.L.min&&a.p.x<s.L.max&&-a.p.z<far&&a.p.y>landingY-.1);});
  assert.ok(s.pool.filter(a=>a.live).length<=capacity);
  assert.ok(s.stats.breaks>=10);
});

test('paint runs down over the edges, keeps its volume, mixes and slows down',t=>{
  let seed=5;const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const film=paintFilm({L:layout(),random,play:()=>assert.fail('running paint is silent')});
  const total=()=>film.depth.reduce((a,b)=>a+b,0), lowest=()=>{
    for(let i=rows-1;i>=0;i--)for(let x=0;x<across;x++)if(film.depth[i*across+x]>.12)return i;return -1;};
  film.pour(0,-2.4*tread,700,0x1c86ee,.17);
  const poured=total(),from=lowest();
  assert.ok(poured>1000);
  for(let i=0;i<72*4;i++)film.update(1/72);
  const later=lowest();
  assert.ok(later>from+26,'over at least one more step');
  assert.ok(Math.abs(total()/poured-1)<.03,String(total()/poured));
  // Yellow over blue goes green, as paint does.
  film.pour(0,-8.4*tread,300,0x1c86ee,.12);film.pour(0,-8.4*tread,300,0xffcf12,.12);
  for(let i=0;i<72*2;i++)film.update(1/72);
  const mixed=film.colorAt(0,-8.4*tread), [r,g,b]=[mixed>>16,mixed>>8&255,mixed&255];
  assert.ok(g>r&&g>b,mixed.toString(16));
  // In the end it hardly creeps.
  for(let i=0;i<72*60;i++)film.update(1/72);
  const rest=lowest();
  for(let i=0;i<72*10;i++)film.update(1/72);
  assert.ok(lowest()-rest<10,rest+' '+lowest());
  assert.ok(film.depth.every(Number.isFinite)&&film.hue.every(c=>c.every(Number.isFinite)));
});

test('the wash rinses the whole flight, spares the ledge and what is still falling',t=>{
  const s=rig(t),court=new Group(),{draw}=filmView(court,s);
  const mesh=court.getObjectByName('Flowing paint');
  assert.equal(mesh.material.stencilRef,128);assert.equal(mesh.material.depthWrite,false);
  for(const type of ['jug','balloon','marble-jar','sweets-jar','egg','melon'])send(s,type,0,3);
  run(s,14);draw();
  assert.ok(s.film.covered()>.15);
  assert.ok(mesh.material.uniforms.film.value.image.data.some(Boolean));
  const waiting=s.spawn('paint-bottle',0,.2,.2);waiting.mode='held';s.drop(waiting);
  s.wash();s.wash();assert.equal(s.stats.washes,1);
  run(s,.4);
  const falling=send(s,'paint-bottle',0,Infinity);
  run(s,2.6);
  assert.equal(waiting.mode,'perch');assert.ok(falling.live);
  run(s,3.5);draw();
  assert.equal(s.film.covered(),0);
  assert.equal(s.litter.length+s.slimes.count+Object.values(s.loads).reduce((n,a)=>n+a.count,0),0);
  assert.equal(s.fx.shards.life.filter(x=>x>0).length,0);
  assert.equal(s.rinse,null);
});

test('a load waits on the ledge as long as it likes, then a sweep of the hand sends it',t=>{
  const s=rig(t),{L}=s,put=(type,x,z,lying)=>{
    const b=s.spawn(type,x,.3,z);b.mode='held';if(lying)b.q.set(0,0,Math.SQRT1_2,Math.SQRT1_2);
    assert.ok(s.drop(b));run(s,.5);return b;
  };
  const waiting=()=>s.pool.filter(b=>b.mode==='perch');
  const load=[];
  for(const z of [.08,.21])for(const x of [-.2,0,.2])load.push(put('paint-bottle',x,z));
  load.push(put('egg',0,.36));
  run(s,30);
  assert.equal(waiting().length,load.length,'nothing leaves by itself');
  assert.ok(load[0].stands&&!load.at(-1).stands);
  for(const a of waiting())for(const b of waiting())if(a!==b)
    assert.ok(Math.hypot(a.p.x-b.p.x,a.p.z-b.p.z)>.8*(a.m.r+b.m.r),a.type+a.stands+a.p.toArray()+' '+b.type+b.stands+b.p.toArray());
  // A still hand, and one that comes down from above, move nothing.
  const p=new Vector3(0,.4,.3);
  for(let i=0;i<30;i++){p.y-=.01;s.hand(0,p,null);run(s,1/60);}
  for(let i=0;i<20;i++){s.hand(0,p,null);run(s,1/60);}
  s.hand(0,null);
  assert.equal(waiting().length,load.length);
  // Two hands sweep from the front. The back row takes the front row along.
  let quick=0;
  const sweep=xs=>{
    const palms=xs.map(x=>new Vector3(x,.07,L.front+.06));
    for(let i=0;i<60;i++){
      palms.forEach((q,k)=>{q.z-=.011;s.hand(k,q,null);});
      run(s,1/60,()=>{for(const b of load)if(b.mode==='free')quick=Math.max(quick,-b.v.z);});
    }
    s.hand(0,null);s.hand(1,null);run(s,.1);
  };
  sweep([-.11,.11]);
  assert.ok(waiting().length<=3,String(waiting().length));
  sweep([-.25,.25]);sweep([0,.12]);
  assert.equal(waiting().length,0,'a few sweeps clear the whole ledge');
  assert.ok(s.stats.sent>=5&&quick<top+.35);
  run(s,9);
  assert.ok(s.stats.breaks>=4,String(s.stats.breaks));
});

test('a full ledge swept off together ends in the big crash, one bottle never does',t=>{
  const heard=(n,seed)=>{
    let q=seed,loud=0;
    const s=simulation(layout(),(key,p,amp)=>{if(key==='crash')loud=Math.max(loud,amp);},()=>((q=Math.imul(q,1664525)+1013904223>>>0)/4294967296));
    s.init(H);
    const types=['paint-bottle','jug','marble-jar','sweets-jar'];
    for(let i=0;i<n;i++){const b=s.spawn(types[i%4],((i%4)-1.5)*.19,.3,i>3?.3:.12);b.mode='held';s.drop(b);run(s,.25);}
    for(const x of [.12,.27]){
      const palms=[-x,x].map(v=>new Vector3(v,.1,s.L.front+.06));
      for(let i=0;i<32;i++){palms.forEach((v,j)=>{v.z-=.02;s.hand(j,v,null);});run(s,1/60);}
      s.hand(0,null);s.hand(1,null);run(s,.15);
    }
    run(s,8);const breaks=s.stats.breaks;s.dispose();return {loud,breaks};
  };
  for(const seed of [5,17,40]){
    const one=heard(1,seed),all=heard(8,seed);
    assert.equal(one.loud,0);
    assert.ok(all.breaks>=6&&all.loud>=.35,JSON.stringify(all));
  }
});

test('a light push rolls a lying bottle off, a sideways one only moves it',t=>{
  const s=rig(t),b=s.spawn('paint-bottle',0,.2,.2);b.mode='held';b.q.set(0,0,Math.SQRT1_2,Math.SQRT1_2);
  s.drop(b);run(s,.6);assert.ok(!b.stands);
  const p=new Vector3(-.3,.06,.2);
  for(let i=0;i<20;i++){p.x+=.006;s.hand(0,p,null);run(s,1/60);}
  s.hand(0,null);run(s,1);
  assert.equal(b.mode,'perch');assert.ok(b.goal.x>.005);
  p.set(b.goal.x,.06,.36);
  for(let i=0;i<14;i++){p.z-=.008;s.hand(0,p,null);run(s,1/60);}
  s.hand(0,null);run(s,3);
  assert.notEqual(b.mode,'perch');
});

test('the egg tray disappears on the ledge and leaves six eggs, a thrown one scatters them',t=>{
  const s=rig(t),b=s.spawn('eggs',0,.15,.2);b.mode='held';
  assert.ok(s.drop(b));
  const eggs=s.pool.filter(a=>a.type==='egg');
  assert.equal(eggs.length,6);assert.deepEqual(eggs.map(a=>a.color),eggColors);
  run(s,.5);assert.equal(b.mode,'idle');
  assert.ok(eggs.every(a=>a.mode==='perch'));
  const q=rig(t),c=q.spawn('eggs',0,.4,.8);c.mode='held';c.v.set(0,.4,-2);
  assert.ok(q.drop(c));assert.equal(q.stats.sent,6);
  run(q,8);assert.ok(q.stats.breaks>=4,String(q.stats.breaks));
  assert.ok(q.film.covered()>0);
});

test('throws from the room go through the opening, a prop let go elsewhere returns to the rack',t=>{
  for(const [x,y,z,vx,vy,vz] of [[-.9,.5,.9,.6,.6,-2.2],[.3,.8,1.3,0,.2,-3.4],[0,.3,.7,-.3,1,-1.6]]){
    const s=rig(t),b=s.spawn('melon',x,y,z);
    b.mode='held';b.v.set(vx,vy,vz);
    assert.ok(s.drop(b));
    run(s,1.2);
    assert.ok(b.entered||s.stats.breaks,'in the flight');
  }
  const s=rig(t),b=s.spawn('jug',-.7,.1,.3);
  b.mode='held';
  assert.equal(s.drop(b),false);assert.equal(b.mode,'idle');
});


test('glass cracks from the spot that struck, holds for a moment and then bursts from there',t=>{
  const s=rig(t),b=s.spawn('jug',0,.1,-1.5);
  b.fate=0;s.launch(b);b.v.set(0,-2.4,-.4);s.engine.velocity(b);
  let began=0,last=0,hit=null;
  for(let i=0;i<240&&!s.stats.breaks;i++){
    s.update(tick);
    if(!b.cracking)continue;
    if(!began){began=s.clock;hit=b.hit.clone();}
    if(s.stats.breaks)break;
    assert.ok(b.raced>=last&&b.live,'one piece while the cracks run');last=b.raced;
    assert.ok(b.hit.distanceTo(hit)<.12,'pinned near where it struck');
  }
  assert.equal(s.stats.breaks,1);assert.ok(last>.8);
  assert.ok(s.clock-began>.04&&s.clock-began<.2,String(s.clock-began));
  // Pieces next to the blow leave faster than those on the far side.
  const parts=s.pool.filter(a=>a.live&&a.piece).map(a=>[a.p.distanceTo(b.hit),a.v.length()]).sort((x,y)=>x[0]-y[0]);
  assert.ok(parts.length>6);
  const mean=l=>l.reduce((n,[,v])=>n+v,0)/l.length, third=Math.floor(parts.length/3);
  assert.ok(mean(parts.slice(0,third))>mean(parts.slice(-third)));
});

test('paint collects in the dish at the bottom, stirs the pool without losing any and comes to rest',t=>{
  const {film}=rig(t), total=()=>film.depth.reduce((a,v)=>a+v,0), at=count*26*across;
  const seconds=n=>{for(let i=0;i<72*n;i++)film.update(1/72);};
  const middle=()=>film.sample(0,-(near+far)/2), pooled=()=>film.depth.slice(at).reduce((a,v)=>a+v,0);
  for(const [i,c] of [0xff2e88,0xffc80a,0x1c9bee,0x7a3cf0].entries())film.pour((i-1.5)*.18,-(count-1.5)*tread,900,c,.16);
  const before=total();
  let pushed=0,jump=0;
  for(let i=0,last=0;i<72*25;i++){film.update(1/72);pushed=Math.max(pushed,film.push);jump=Math.max(jump,Math.abs(film.push-last));last=film.push;}
  assert.ok(pooled()>.4*before,'most of it runs down');assert.ok(middle()>1.5,'deepest in the middle');
  assert.ok(pushed>.2,'it moves while paint arrives');assert.ok(jump<.03,'and never with a jerk: '+jump);
  assert.ok(Math.abs(total()-before)<before*.01);
  const seen=new Set();
  for(let k=at;k<film.depth.length;k++)if(film.depth[k]>1){const h={};new Color(film.colorOf(k)).getHSL(h);if(h.s>.35)seen.add(Math.floor(h.h*8));}
  assert.ok(seen.size>=3,'the colours stay apart: '+seen.size);
  seconds(90);
  assert.equal(film.push,0,'at rest');
  assert.ok(film.hue.every(c=>c.every(Number.isFinite)));
  film.wash(far);seconds(5);film.wash(null);
  assert.ok(middle()<.05,'the wash empties it');
});

test('everything on the rack can be smashed, drawn and washed without the game closing',async t=>{
  let seed=4242;const random=Math.random;
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);t.after(()=>{Math.random=random;});
  // The wall takes the player home when a game throws, so this drives the
  // whole game with its views, not just the simulation.
  const {app,frame,state}=create();await app.ready;
  const {origin:o,scale}=state.view;
  for(const type of stock){
    const from=[...state.targets[type]],drop=[o[0],o[1]+.5*scale,o[2]-.2*scale];
    frame(pinch(from));assert.deepEqual(state.held,[type]);
    for(let i=1;i<=20;i++)frame(pinch(from.map((v,k)=>v+(drop[k]-v)*i/20)));
    for(let i=0;i<12;i++)frame(pinch(drop));
    frame(open(drop));frame(null,72*5);
  }
  assert.ok(Object.values(state.counts.loose).filter(Boolean).length>3,JSON.stringify(state.counts.loose));
  assert.ok(state.stats.breaks>=stock.length-2,String(state.stats.breaks));
  frame(open(state.targets.wash),40);frame(null,72*8);
  assert.equal(state.stats.washes,1);
  app.dispose();
});

test('rubber balls hop to the bottom, coins on edge fall flat, ducks float with the current',t=>{
  const s=rig(t),{ball,coin,duck}=s.loads;
  let hop=0,edge=0;
  send(s,'ball-jar',0,3);send(s,'coin-jar',.2,4);
  run(s,14,()=>{for(let i=0;i<ball.count;i++)hop=Math.max(hop,ball.vel[3*i+1]);for(let i=0;i<coin.count;i++)if(coin.lean[i]===1)edge++;});
  assert.ok(hop>1.6&&hop<2.3,String(hop));
  let low=0;for(let i=0;i<ball.count;i++)if(-ball.pos[3*i+2]>near)low++;
  assert.ok(low>.8*ball.count,low+' of '+ball.count);
  assert.ok(edge>100,'some roll');assert.ok(coin.lean.every(v=>v===0),'and all lie down in the end');
  // A pool deep enough to float in.
  const {film}=s,middle=-(near+far)/2;
  for(let i=0;i<8;i++)film.pour((i%4-1.5)*.18,middle,1500,0x1c9bee,.2);
  send(s,'duck-jug',0,9);run(s,14);
  const wet=[];for(let i=0;i<duck.count;i++)if(duck.sink[i]===1)wet.push(i);
  assert.ok(wet.length>5,String(wet.length));
  for(let i=0;i<3;i++)film.pour(0,-near+.05,900,0xff2e88,.15);
  for(let i=0;i<6;i++)film.pour((i%3-1)*.2,-near+.3,1500,0xff2e88,.15);
  film.push=.8;const from=wet.map(i=>duck.pos[3*i]);run(s,2);
  assert.ok(wet.some((i,j)=>Math.abs(duck.pos[3*i]-from[j])>.02),'carried along');
});

test('slime goes down the steps in one lump, slows what rolls into it and washes away',t=>{
  const s=rig(t);send(s,'slime-jar',0,2);run(s,3);
  assert.equal(s.slimes.count,1);
  const b=s.slimes.list.find(a=>a.active);
  let longest=0;const start=b.at[0];
  run(s,8,()=>{longest=Math.max(longest,b.at.at(-1)-b.at[0]);for(let i=1;i<b.at.length;i++)assert.ok(b.at[i]>b.at[i-1]);});
  assert.ok(b.at[0]>start+1,'it keeps going');assert.ok(longest>.2&&longest<.6,'it stretches and holds together: '+longest);
  run(s,30);
  assert.ok(b.still>.3,'it comes to rest');
  const slimes=[1,2,3,4,5].map(i=>{send(s,'slime-jar',0,2);run(s,2.5);return s.slimes.count;});
  assert.ok(Math.max(...slimes)<=4);
  s.wash();run(s,4);assert.equal(s.slimes.count,0);
});

test('the golden bottle turns up on the rack after a while, and always ends in confetti',async t=>{
  let seed=7;const random=Math.random;
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);t.after(()=>{Math.random=random;});
  const {app,frame,state,group}=create();await app.ready;
  const {origin:o,scale}=state.view,room=group.getObjectByName('Room confetti');
  const send=type=>{
    const from=[...state.targets[type]],drop=[o[0],o[1]+.5*scale,o[2]-.2*scale];
    frame(null,50);frame(pinch(from));
    for(let i=1;i<=12;i++)frame(pinch(from.map((v,k)=>v+(drop[k]-v)*i/12)));
    for(let i=0;i<8;i++)frame(pinch(drop));
    frame(open(drop));
  };
  for(let i=0;i<golden.first;i++)send('balloon');
  frame(null,72*4);assert.equal(state.counts.confetti,0);
  send('paint-bottle-3');
  let rained=0;for(let i=0;i<72*16;i++){frame();rained=Math.max(rained,room.count);}
  assert.ok(state.counts.confetti>100,'it burst on the stairs');assert.ok(rained>100,'and rained into the room');
  frame(null,72*12);assert.ok(state.counts.confetti>100,'the paper stays');
  frame(open(state.targets.wash),40);frame(null,72*6);
  assert.equal(state.counts.confetti,0);
  send('paint-bottle-3');frame(null,72*14);assert.equal(state.counts.confetti,0,'plain paint again');
  app.dispose();
});

test('a pile at rest costs nothing to draw, and a pile that moves is drawn again',async t=>{
  let seed=99;const random=Math.random;
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);t.after(()=>{Math.random=random;});
  const {app,frame,group,state}=create();await app.ready;
  const {origin:o,scale}=state.view,from=[...state.targets['marble-jar']],drop=[o[0],o[1]+.5*scale,o[2]-.2*scale];
  frame(pinch(from));
  for(let i=1;i<=20;i++)frame(pinch(from.map((v,k)=>v+(drop[k]-v)*i/20)));
  frame(open(drop));
  const pile=group.getObjectByName('Loose marble').instanceMatrix, sent=()=>pile.version;
  const before=sent();
  frame(null,72*4);assert.ok(sent()>before,'drawn while they roll');
  frame(null,72*20);
  const still=sent();
  frame(null,72);assert.equal(sent(),still,'left alone once they lie still');
  assert.ok(state.counts.loose.marble>100);
  frame(open(state.targets.wash),40);frame(null,20);
  assert.ok(sent()>still,'the wash moves them again');
  frame(null,72*8);
  assert.equal(state.counts.loose.marble,0);
  app.dispose();
});

test('the wash button, grab, place and refill work with hands and through the SDK',async()=>{
  const created=[];
  const world={createTransformEntity(o){
    const tags=new Map(),e={o,tags,addComponent(k,v){tags.set(k,v);return e;},
      hasComponent:k=>tags.has(k),dispose(){e.freed=true;}};
    created.push(e);return e;
  }};
  const {app,state,group,head,frame}=create(world);await app.ready;
  assert.equal(created.filter(e=>e.tags.has(PokeInteractable)).length,1);
  // The paint in the second row can be taken too, each in a colour of its own.
  const back=Object.keys(state.targets).filter(k=>/^paint-bottle-([6-9]|1\d)$/.test(k));
  assert.ok(back.length>=4,String(back.length));
  assert.equal(created.filter(e=>e.tags.has(OneHandGrabbable)).length,stock.length+back.length);
  const targets=state.targets,cap=group.getObjectByName('wash'),rest=cap.position.z;
  assert.equal(Object.keys(targets).length,stock.length+back.length+1);
  head.position.set(.23,-.11,1.01);frame();
  assert.deepEqual(state.targets,targets);
  // Brushing it does nothing. Holding it washes once.
  frame(open(targets.wash),Math.floor(dwell*72*.6));frame(null,20);
  assert.equal(state.stats.washes,0);
  frame(open(targets.wash),60);
  assert.ok(cap.position.z<rest-.01);assert.equal(state.stats.washes,1);
  frame(null,30);assert.equal(cap.position.z,rest);
  // Pinch at the rack, carry over the ledge, let go.
  const a=targets.jug,at=state.view.origin,b=[at[0],at[1]+.2,.15];
  frame(open(a));frame(pinch(a));assert.deepEqual(state.held,['jug']);
  for(let i=1;i<=20;i++)frame(pinch(a.map((v,k)=>v+(b[k]-v)*i/20)));
  frame(pinch(b),15);frame(open(b));
  assert.equal(state.counts.waiting,1);assert.deepEqual(state.held,[]);
  // Tracking loss while holding drops nothing.
  frame(null,60);const sent=state.stats.sent;
  frame(open(a));frame(pinch(a));assert.deepEqual(state.held,['jug']);
  frame(null,13);assert.deepEqual(state.held,[]);assert.equal(state.counts.waiting,1);
  assert.equal(state.stats.sent,sent);
  app.dispose();assert.ok(created.every(e=>e.freed));
});
test('two hands carry one thing, pass it on, or hold one each',async()=>{
  const {app,state}=create();await app.ready;
  const at=(p,id,shut)=>{const h=shut?pinch(p):open(p);h.id=id;return h;};
  const step=(l,r,n=1)=>{for(let i=0;i<n;i++)app.update(1/72,0,[],[l,r]);};
  const slide=(from,to,make)=>{for(let i=1;i<=24;i++)make(from.map((v,k)=>v+(to[k]-v)*i/24));};
  const o=state.view.origin,S=state.view.scale,add=(p,x,y=0,z=0)=>[p[0]+x,p[1]+y,p[2]+z];
  const jug=[...state.targets['duck-jug']],off=[-.5,0,.5];
  // The left hand takes it, the right hand joins on the other side.
  step(at(jug,'left',true),at(off,'right'));
  assert.deepEqual(state.held,['duck-jug']);
  const side=add(jug,.1*S);
  step(at(jug,'left',true),at(side,'right'),2);step(at(jug,'left',true),at(side,'right',true),2);
  assert.deepEqual(state.held,['duck-jug','duck-jug']);
  assert.equal(state.stats.sent,0);
  // Carry it over the ledge. Letting go with one hand does not drop it.
  const over=[o[0],o[1]+.3,o[2]+.2*S];
  slide(jug,over,p=>step(at(p,'left',true),at(add(p,.1*S),'right',true)));
  step(at(over,'left'),at(add(over,.1*S),'right',true),30);
  assert.deepEqual(state.held,['duck-jug']);
  assert.equal(state.counts.waiting,0);
  // The first hand is free for something else meanwhile, of any kind.
  const ball=[...state.targets.balloon];
  step(at(ball,'left'),at(add(over,.1*S),'right',true),3);step(at(ball,'left',true),at(add(over,.1*S),'right',true),2);
  assert.deepEqual(state.held,['balloon','duck-jug']);
  step(at(ball,'left',true),at(add(over,.1*S),'right'),30);
  assert.equal(state.counts.waiting,1,'the jug stands on the ledge');
  assert.deepEqual(state.held,['balloon']);
  // Two of the same kind, one in each hand.
  step(at(ball,'left',true),at(off,'right'),50);
  step(at(add(ball,-.4),'left',true),at(ball,'right'),4);step(at(add(ball,-.4),'left',true),at(ball,'right',true),2);
  assert.deepEqual(state.held,['balloon','balloon']);
  app.dispose();
});

test('recurring late frames reduce detail and recovery restores it',async()=>{
  const session={frameRate:90};
  const {app,state}=create({renderer:{xr:{getSession:()=>session}}});
  await app.ready;
  const frames=(n,dt)=>{for(let i=0;i<n;i++)app.update(dt,0,[]);};
  frames(1,2/90);frames(29,1/90);
  assert.equal(state.motion.budget,1);
  frames(30,2/90);assert.ok(state.motion.budget<1);
  assert.equal(state.performance.late,31);
  session.frameRate=72;
  frames(90,1/72);assert.equal(state.motion.budget,1);
  app.dispose();
});

test('a steady body moves evenly on 72 and 90 Hz displays and solver poses stay untouched',t=>{
  for(const hz of [72,90]){
    const s=rig(t),b=s.spawn('paint-bottle',0,0,-1);
    s.engine.launch(b);b.v.set(0,0,-1);s.engine.velocity(b);
    s.update(1/hz);s.update(1/hz);
    let last=b.seen.z;
    for(let i=0;i<14;i++){
      s.update(1/hz);
      assert.ok(Math.abs(last-b.seen.z-1/hz)<.0004,String(last-b.seen.z));
      assert.ok(b.seen.z>=b.p.z);
      last=b.seen.z;
    }
  }
});
test('the sound graph starts, staggers smashes, falls back without files and cleans up',async()=>{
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
  const root=new Group(),L=layout(),listener={context,getInput:()=>({})};
  const sound=courtyardSound(root,()=>listener,L);await sound.ready;
  assert.equal(root.children.length,voiceCount+1,'and one voice kept for the big crash');
  assert.equal(starts.length,0,'silent until something is hit');
  assert.ok(delayBetween.fracture<=.025);
  for(let i=0;i<5;i++)sound.play('fracture',new Vector3(),.9);
  assert.equal(starts.length,5);
  sound.play('crash',new Vector3(),1);assert.equal(starts.length,5,'no stand-in for the big crash');
  for(const key of ['clink','candy','rattle','shake','egg','duck','coin','cash','spin','boing','thump','slime','fanfare','chime','pop','split','splash','snap','marble','thud','wood','slosh','skitter']){
    const n=starts.length;context.currentTime+=3;sound.play(key,new Vector3(),.5);
    assert.equal(starts.length,n+1,key);
    assert.ok(starts.at(-1)[1].getChannelData(0).some(v=>Math.abs(v)>.1),key);
  }
  const p=new Vector3(0,-.74,-1.6);
  context.currentTime+=3;sound.play('clink',p,.3);
  const expected=p.clone().applyMatrix4(L.matrix);
  assert.equal(root.children.filter(o=>o.position.distanceTo(expected)<1e-6).length,1);
  sound.dispose();assert.equal(root.children.length,0);assert.ok(nodes.every(n=>n.gone));
});
