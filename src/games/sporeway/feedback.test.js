import test from 'node:test';
import assert from 'node:assert/strict';
import { V,survey,turned } from './layout.js';
import { levels } from './levels.js';
import { random } from './craft.js';
import { simulation,advance } from './simulation.js';
import { center,height } from './berths.js';
import { safe,embark } from './journey.js';
import { connect,disconnect } from './track.js';
import { kinds,trouble } from './incidents.js';

const index=name=>levels.findIndex(d=>d.name===name);
const layout=(side,z1=3,y=.2)=>turned(survey(1.22,.74,V(0,y,1),{scanned:true,z1,floorY:-1.25},
  side===1?[{min:V(.2,-1,0),max:V(1,1,2)}]:[]));
function run(s,seconds,hands=[]){
  for(let i=0;i<seconds*45;i++)advance(s,1/45,hands);
}
// Wait for the boat's loop and the last pair of feet off the plank.
function landed(s){
  for(let i=0;i<60*45&&s.folk.some(a=>a.mode==='aboard'||a.mode==='plank');i++)advance(s,1/45);
  assert(s.phase==='crossing');
}
function separated(points,label){
  for(let i=1;i<points.length;i++)for(let j=0;j<i;j++)
    assert(points[i].distanceTo(points[j])>.070,label+' '+[i,j,points[i].distanceTo(points[j])]);
}
test('both leaves have floor space for the party, even after seeded drops',()=>{
  for(const side of [-1,1])for(const z1 of [.59,1.17,1.33,1.69,3])for(const [level,d] of levels.entries()){
    const seed=307+level*37+side,rand=random(seed),label=[d.name,z1,seed].join(' ');
    const s=simulation(layout(side,z1),undefined,level),l=s.layout;
    assert.equal(l.sign,side);
    assert(s.folk.length<=12&&s.folk.length<=d.count&&s.places.length===s.folk.length,label);
    if(z1===3)assert.equal(s.folk.length,d.count,label);
    if(d.name==='The Great Migration')assert.equal(new Set(s.folk.map(a=>a.type)).size,7);
    for(const p of s.places){
      assert.equal(p.y,l.y);
      assert(p.z>=l.depth-l.sill&&p.z<=l.depth&&l.w/2+.045+p.x>.22,label);
    }
    separated(s.places,label);
    separated(s.picnic.map(q=>q.p),label);
    landed(s);run(s,4);
    const waiting=()=>s.folk.filter(a=>a.mode==='walk'&&a.edge===s.track.entry);
    const hand=(p,active)=>[{id:'right',hand:true,active,shape:{palm:p,tip:p,normal:V(0,-1,0)}}];
    for(let k=0;k<3;k++){
      const crowd=waiting(),a=crowd[Math.floor(rand()*crowd.length)];
      if(!a)break;
      const at=V(-a.p.x,a.p.y+a.cap,l.depth-a.p.z);
      run(s,.06,hand(at,true));
      const back=rand()*.38;
      const to=V(-center(l,back)+(rand()-.5)*.22,height(l,back)+a.cap+.055,l.depth-l.sill+back);
      for(let i=1;i<=12;i++)advance(s,1/45,hand(at.clone().lerp(to,i/12),true));
      run(s,.4,hand(to,false));
    }
    run(s,6);
    separated(waiting().map(a=>a.p),label+' room');
    for(const a of s.folk)if(a.mode!=='done'){
      a.p.set(l.x+(rand()-.5)*.14,l.y,l.depth-rand()*l.sill);
      a.edge=s.track.exit;safe(s,a);
    }
    for(let i=0;i<900&&s.phase!=='wait';i++)advance(s,1/90);
    assert.equal(s.phase,'wait',label);
    separated(s.folk.map(a=>a.p),label+' home');
  }
});

test('look up, stroll, farewell and two seconds with the whole bank in view',()=>{
  for(const deep of [false,true])for(const count of [3,7,12]){
    const s=simulation(layout(-1));s.deep=deep;
    s.folk.length=count;embark(s);
    for(const a of s.folk){a.p.copy(s.track.exit.start);a.edge=s.track.exit;safe(s,a)}
    let opened,full,inside,wave=0,pointed=false,turned=false;
    for(let i=0;i<4200&&s.phase!=='next';i++){
      advance(s,1/90);
      if(s.phase==='open')opened??=i;
      if(s.phase==='enter'){
        full??=i;
        if(i-full<225)for(const a of s.folk){
          assert.equal(a.speed,0);
          pointed||=a.reach>.8;turned||=a.focus===s.eye;
        }
        if(s.folk[0].wave)wave++;
        for(const a of s.folk)assert(a.speed<=.251);
        if(s.folk.every(a=>a.inside))inside??=i;
      }
      if(s.phase==='close')assert(i-inside>=180);
    }
    const seconds=s.world.time-opened/90;
    assert.equal(s.phase,'next');
    assert(pointed&&turned&&wave>110&&inside);
    assert(seconds>=(count===12?15:10)&&seconds<=20,[count,deep,seconds].join());
  }
});

test('a seated log loses its support and lifting it restores the support',()=>{
  const s=simulation(layout(-1)),t=s.track,p=t.pieces[0],stand=t.stands[0];
  landed(s);connect(p,p.design);run(s,.25);
  assert(stand.up>.4&&stand.up<.6);
  run(s,.3);assert.equal(stand.up,0);
  disconnect(p);run(s,.2);assert.equal(stand.up,1);
});

test('each interruption offers help within 55 cm of either shoulder',()=>{
  for(const side of [-1,1])for(const y of [-.37,.35])for(const kind of Object.keys(kinds)){
    const level=index(kind==='slip'?'The Toadstool Turn':'The Fallen Log');
    const s=simulation(layout(side,3,y),undefined,level),l=s.layout;
    const t=s.trouble=trouble({trouble:kind,turn:+(y<0)});
    const shoulder=V(l.x-side*.33,l.y+.16,l.depth/2);
    landed(s);
    for(const p of s.track.pieces)connect(p,p.design);
    for(const f of s.track.wheels?.list??[]){f.angle=f.goal;f.speed=0;f.fixed=true}
    let frames=0;
    for(let i=0;i<45*40&&s.phase==='crossing';i++){
      advance(s,1/45);
      for(const a of t.lost)if(a.mode==='float'&&a.age>.55){
        const gap=(a.p.x-l.x)*t.dir;
        assert(gap>=.1&&gap<=.35&&a.p.distanceTo(shoulder)<=.55,kind+' drifting '+a.p.distanceTo(shoulder));
        assert(a.p.distanceTo(s.eye)>=.46,kind+' drifting near head');
      }
      if(frames>=12||t.mode==='wait'||t.mode==='done')continue;
      assert.equal(t.dir,-side,kind);
      let p;
      if(t.mode==='visit'&&['ladybirds','frost','honey'].includes(kind)){
        const target=kind==='ladybirds'?t.items.find(q=>q.landed):t.friends[0];
        if(!target||kind==='honey'&&!t.items[0].landed)continue;
        // Warm, rub or brush from the near side, within the actual contact radius.
        p=target.p.clone();p.x=l.x+t.dir*.101;p.y-=kind==='ladybirds'?.045:.062;
        assert(p.distanceTo(target.p)<(kind==='ladybirds'?.108:.13));
      }else if(kind==='fish'&&t.mode==='visit'){
        p=t.items.find(q=>q.scale>.5&&(q.p.x-l.x)*t.dir>.10)?.p;
      }else{
        const a=t.lost.find(a=>!a.inside&&['hang','taken','float'].includes(a.mode)&&
          (kind!=='slip'||a.mode==='float')&&(kind!=='jellyfish'||t.time>3.5));
        if(!a)continue;
        if(a.mode==='hang')assert(Math.sin(a.yaw)*t.dir>.9);
        p=a.p;
      }
      if(!p)continue;
      const off=(p.x-l.x)*t.dir;
      if(off<.1||off>.35)continue;
      assert(p.distanceTo(shoulder)<=.55,kind+' '+p.distanceTo(shoulder));
      assert(p.distanceTo(s.eye)>=.46,kind+' head');
      frames++;
    }
    assert.equal(frames,12,[kind,side,y].join());
  }
});
